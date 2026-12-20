// geoportal de la tesis: mapa, capas, consulta de valores y fichas

const mapa = L.map("mapa", { zoomControl: true }).setView([6.1, -73.45], 9);
mapa.createPane("sombras").style.zIndex = 250;
mapa.createPane("rasters").style.zIndex = 350;

const fondos = {
  "Claro": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Esri", maxZoom: 16
  }),
  "Topográfico": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Esri"
  }),
  "Calles": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }),
  "Satélite": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Esri World Imagery"
  })
};
fondos["Claro"].addTo(mapa);
L.control.layers(fondos, null, { collapsed: true, position: "topright" }).addTo(mapa);
L.control.scale({ imperial: false, position: "bottomleft" }).addTo(mapa);

let limites = {};
const capasMapa = {};
const valores = {};
let estacionesDatos = [];

// leyenda dentro del mapa
const leyenda = L.control({ position: "bottomright" });
leyenda.onAdd = function () {
  this.caja = L.DomUtil.create("div", "leyenda");
  L.DomEvent.disableScrollPropagation(this.caja);
  return this.caja;
};
leyenda.addTo(mapa);

function textoLeyenda(capa) {
  const l = capa.leyenda;
  let html = "<div class='item'><b>" + capa.nombre + "</b>";
  if (l.tipo === "rampa") {
    html += "<div class='rampa' style='background:linear-gradient(to right," + l.colores.join(",") + ")'></div>";
    html += "<div class='marcas'><span>" + l.min + "</span><span>" + (l.min + l.max) / 2 + "</span><span>" + l.max + "</span></div>";
    html += "<div class='unidad'>" + capa.unidad + "</div>";
  } else if (l.tipo === "clases") {
    l.clases.forEach(function (c) {
      html += "<div class='clase'><span style='background:" + c[0] + "'></span>" + c[1] + "</div>";
    });
  } else if (l.tipo === "simbolo") {
    html += "<div class='clase'><svg width='16' height='14'><polygon points='8,1 15,13 1,13' fill='#93BF2C' stroke='#333'/></svg>Registro de 2,5 años o más</div>";
    html += "<div class='clase'><svg width='16' height='14'><polygon points='8,1 15,13 1,13' fill='#ffffff' stroke='#333'/></svg>Registro corto</div>";
  } else if (l.tipo === "flecha") {
    html += "<div class='clase'><svg width='40' height='12'><line x1='2' y1='6' x2='32' y2='6' stroke='#c0392b' stroke-width='2.5'/><polygon points='38,6 30,1 30,11' fill='#c0392b'/></svg>5 mm/año</div>";
  } else if (l.tipo === "linea") {
    html += "<div class='clase'><span class='linea' style='border-color:" + l.color + "'></span></div>";
  } else if (l.tipo === "punto") {
    html += "<div class='clase'><span class='punto'></span>Cabecera</div>";
  }
  if (capa.nota) {
    html += "<div class='nota'><i>Nota.</i> " + capa.nota + "</div>";
  }
  return html + "</div>";
}

function actualizarLeyenda() {
  let html = "";
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      if (mapa.hasLayer(capasMapa[c.id]) && c.leyenda.tipo !== "ninguna") {
        html += textoLeyenda(c);
      }
    });
  });
  leyenda.caja.innerHTML = html;
  leyenda.caja.style.display = html ? "block" : "none";
}

// creación de cada capa
function crearCapa(capa) {
  if (capa.tipo === "raster" || capa.tipo === "imagen") {
    const opciones = { opacity: 0.85, pane: "rasters" };
    if (capa.id === "sombras") {
      opciones.opacity = 0.6;
      opciones.pane = "sombras";
    }
    capasMapa[capa.id] = L.imageOverlay("data/capas/" + capa.id + ".png", limites[capa.id], opciones);
    return Promise.resolve();
  }
  if (capa.tipo === "estaciones") {
    capasMapa[capa.id] = L.layerGroup();
    estacionesDatos.forEach(function (e) {
      const p = e.properties;
      let color = "#ffffff";
      if (p.interpretable) {
        color = "#93BF2C";
      }
      const icono = L.divIcon({
        className: "",
        html: "<svg width='18' height='16'><polygon points='9,1 17,15 1,15' fill='" + color + "' stroke='#333' stroke-width='1.3'/></svg>",
        iconSize: [18, 16],
        iconAnchor: [9, 10]
      });
      L.marker([e.geometry.coordinates[1], e.geometry.coordinates[0]], { icon: icono })
        .bindTooltip(p.nombre, { permanent: true, direction: "right", className: "etiqueta-estacion", offset: [6, 0] })
        .bindPopup(textoEstacion(p))
        .addTo(capasMapa[capa.id]);
    });
    return Promise.resolve();
  }
  if (capa.tipo === "flechas") {
    capasMapa[capa.id] = L.layerGroup();
    estacionesDatos.forEach(function (e) {
      const p = e.properties;
      if (p.interpretable && p.ve_placa !== undefined) {
        dibujarFlecha(e.geometry.coordinates[1], e.geometry.coordinates[0], p.ve_placa, p.vn_placa).addTo(capasMapa[capa.id]);
      }
    });
    return Promise.resolve();
  }
  // capas vectoriales
  return fetch("data/vector/" + capa.id + ".geojson")
    .then(function (r) { return r.json(); })
    .then(function (datos) {
      let estilo = { color: "#000000", weight: 2, fill: false };
      if (capa.id === "drenajes") {
        estilo = function (f) {
          let grosor = 1;
          if (f.properties.area_km2 > 1000) {
            grosor = 2.2;
          }
          return { color: "#3a86c8", weight: grosor, opacity: 0.9 };
        };
      }
      if (capa.id === "departamentos") {
        estilo = { color: "#8c6bb1", weight: 1.5, dashArray: "6 4" };
      }
      capasMapa[capa.id] = L.geoJSON(datos, {
        style: estilo,
        pointToLayer: function (f, latlng) {
          return L.circleMarker(latlng, { radius: 3, color: "#333", weight: 1, fillColor: "#ffffff", fillOpacity: 1, className: "pueblo" })
            .bindTooltip(f.properties.nombre, { permanent: true, direction: "top", className: "etiqueta-pueblo" });
        }
      });
    });
}

// flecha de velocidad horizontal: 1 mm/año = 0,01 grados
function dibujarFlecha(lat, lon, ve, vn) {
  const escala = 0.01;
  const lat2 = lat + vn * escala;
  const lon2 = lon + ve * escala;
  const angulo = Math.atan2(vn, ve);
  const largo = 0.025;
  const punta = [
    [lat2, lon2],
    [lat2 - largo * Math.sin(angulo - 0.4), lon2 - largo * Math.cos(angulo - 0.4)],
    [lat2 - largo * Math.sin(angulo + 0.4), lon2 - largo * Math.cos(angulo + 0.4)]
  ];
  const grupo = L.layerGroup();
  L.polyline([[lat, lon], [lat2, lon2]], { color: "#c0392b", weight: 3 }).addTo(grupo);
  L.polygon(punta, { color: "#c0392b", fillColor: "#c0392b", fillOpacity: 1, weight: 1 }).addTo(grupo);
  return grupo;
}

function coma(x) {
  return String(x).replace(".", ",");
}

function textoEstacion(p) {
  let texto = "<b>Estación " + p.nombre + "</b><br>Registro: " + coma(p.anios) + " años (" + p.dias + " días)";
  if (p.interpretable) {
    texto += "<table class='tabla'><tr><th>Componente</th><th>mm/año</th></tr>";
    texto += "<tr><td>Este</td><td>" + coma(p.este) + " ± " + coma(p.error_este) + "</td></tr>";
    texto += "<tr><td>Norte</td><td>" + coma(p.norte) + " ± " + coma(p.error_norte) + "</td></tr>";
    texto += "<tr><td>Vertical</td><td>" + coma(p.vertical) + " ± " + coma(p.error_vertical) + "</td></tr></table>";
    if (p.ve_placa !== undefined) {
      texto += "Respecto a la placa: " + coma(p.ve_placa) + " este, " + coma(p.vn_placa) + " norte";
    }
  } else {
    texto += "<br>Registro corto: la velocidad no se interpreta";
  }
  if (p.insar !== undefined) {
    texto += "<br><br><b>Geometría descendente (LOS)</b><br>GNSS relativo a OAMU: " + coma(p.gnss_los) + " mm/año";
    texto += "<br>InSAR: " + coma(p.insar) + " mm/año<br>Diferencia: " + coma(p.dif) + " mm/año";
  }
  return texto;
}

// panel de capas
function armarPanel() {
  const panel = document.getElementById("vista-capas");
  GRUPOS.forEach(function (g, i) {
    const grupo = document.createElement("details");
    grupo.open = i < 2;
    grupo.innerHTML = "<summary>" + g.nombre + "</summary>";
    g.capas.forEach(function (c) {
      const fila = document.createElement("div");
      fila.className = "capa";
      let marcado = "";
      if (c.inicial) {
        marcado = " checked";
      }
      fila.innerHTML = "<label><input type='checkbox' id='chk_" + c.id + "'" + marcado + "> " + c.nombre + "</label>";
      if (c.tipo === "raster" || c.tipo === "imagen") {
        fila.innerHTML += "<input type='range' class='opacidad' id='op_" + c.id + "' min='0' max='100' value='" +
          Math.round(capasMapa[c.id].options.opacity * 100) + "'>";
      }
      grupo.appendChild(fila);
    });
    panel.appendChild(grupo);
  });

  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      document.getElementById("chk_" + c.id).addEventListener("change", function () {
        if (this.checked) {
          capasMapa[c.id].addTo(mapa);
          cargarValores(c);
        } else {
          mapa.removeLayer(capasMapa[c.id]);
        }
        actualizarLeyenda();
      });
      const barra = document.getElementById("op_" + c.id);
      if (barra) {
        barra.addEventListener("input", function () {
          capasMapa[c.id].setOpacity(this.value / 100);
        });
      }
    });
  });
}

// valores de las capas raster para la consulta con clic (GeoTIFF en EPSG:4326)
function cargarValores(capa) {
  if (capa.tipo !== "raster" || valores[capa.id]) {
    return;
  }
  valores[capa.id] = "cargando";
  fetch("data/valores/" + capa.id + ".tif")
    .then(function (r) { return r.arrayBuffer(); })
    .then(function (buffer) { return GeoTIFF.fromArrayBuffer(buffer); })
    .then(function (tif) { return tif.getImage(); })
    .then(function (imagen) {
      return imagen.readRasters().then(function (datos) {
        valores[capa.id] = {
          datos: datos[0],
          ancho: imagen.getWidth(),
          alto: imagen.getHeight(),
          caja: imagen.getBoundingBox()
        };
      });
    });
}

function valorEn(capa, lat, lon) {
  const v = valores[capa.id];
  if (!v || v === "cargando") {
    return null;
  }
  const col = Math.floor((lon - v.caja[0]) / (v.caja[2] - v.caja[0]) * v.ancho);
  const fila = Math.floor((v.caja[3] - lat) / (v.caja[3] - v.caja[1]) * v.alto);
  if (col < 0 || fila < 0 || col >= v.ancho || fila >= v.alto) {
    return null;
  }
  const dato = v.datos[fila * v.ancho + col];
  if (dato === -32768) {
    return null;
  }
  return dato / capa.escala;
}

mapa.on("click", function (evento) {
  const lat = evento.latlng.lat;
  const lon = evento.latlng.lng;
  let texto = "";
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      if (c.tipo === "raster" && mapa.hasLayer(capasMapa[c.id])) {
        const valor = valorEn(c, lat, lon);
        let mostrar = "sin dato";
        if (valor !== null && c.id === "suscep") {
          mostrar = ["", "Baja", "Media", "Alta", "Muy alta"][valor];
        } else if (valor !== null) {
          mostrar = coma(valor.toFixed(1)) + " " + c.unidad;
        }
        texto += "<tr><td>" + c.nombre + "</td><td>" + mostrar + "</td></tr>";
      }
    });
  });
  if (texto) {
    const coords = coma(lat.toFixed(4)) + "; " + coma(lon.toFixed(4));
    L.popup().setLatLng(evento.latlng)
      .setContent("<b>Consulta</b><br>" + coords + "<table class='tabla'>" + texto + "</table>")
      .openOn(mapa);
  }
});

// zonas criticas
let zonas = [];

function mostrarZonas(filtro) {
  const lista = document.getElementById("listaZonas");
  lista.innerHTML = "";
  zonas.forEach(function (z, i) {
    const texto = (z.ZDA + " " + z.municipio + " " + z.sector).toLowerCase();
    if (filtro && texto.indexOf(filtro.toLowerCase()) === -1) {
      return;
    }
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta";
    tarjeta.innerHTML = "<b>" + z.ZDA + "</b> " + z.municipio + "<br><span>" + z.tipo + ", " + coma(z.velocidad_mm_anio) + " mm/año</span>";
    tarjeta.addEventListener("click", function () {
      abrirFicha(i);
    });
    lista.appendChild(tarjeta);
  });
}

function abrirFicha(i) {
  const z = zonas[i];
  let html = "<p class='rotulo'><b>Ficha " + z.ZDA + "</b></p>";
  html += "<p class='rotulo'><i>Zona crítica del sector " + z.sector + ", municipio de " + z.municipio + "</i></p>";
  html += "<img src='data/fichas/" + z.ZDA + ".png' alt='Ficha " + z.ZDA + "' onerror=\"this.style.display='none'\">";
  html += "<table class='tabla'>";
  html += "<tr><td>Sector</td><td>" + z.sector + "</td></tr>";
  html += "<tr><td>Municipio</td><td>" + z.municipio + "</td></tr>";
  html += "<tr><td>Área</td><td>" + coma(z.area_ha) + " ha</td></tr>";
  html += "<tr><td>Velocidad LOS</td><td>" + coma(z.velocidad_mm_anio) + " mm/año</td></tr>";
  html += "<tr><td>Desplazamiento a diciembre de 2025</td><td>" + coma(z.acumulado_dic2025_mm) + " mm</td></tr>";
  html += "<tr><td>Tipo de movimiento</td><td>" + z.tipo + "</td></tr>";
  html += "<tr><td>Unidad geológica</td><td>" + z.unidad_geologica + "</td></tr>";
  html += "<tr><td>Cobertura</td><td>" + z.cobertura + "</td></tr>";
  html += "<tr><td>Amenaza</td><td>" + z.amenaza + "</td></tr>";
  html += "</table>";
  html += "<p class='nota'><i>Nota.</i> Velocidad de la geometría descendente, referida a OAMU. Positivo: acercamiento al satélite.</p>";
  document.getElementById("contenidoFicha").innerHTML = html;
  document.getElementById("ficha").classList.remove("oculto");
}

document.getElementById("buscarZona").addEventListener("input", function () {
  mostrarZonas(this.value);
});

document.getElementById("cerrarFicha").addEventListener("click", function () {
  document.getElementById("ficha").classList.add("oculto");
});

// lista de estaciones
function mostrarEstaciones() {
  const lista = document.getElementById("listaEstaciones");
  estacionesDatos.forEach(function (e) {
    const p = e.properties;
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta";
    let detalle = "registro corto";
    if (p.interpretable) {
      detalle = "este " + coma(p.este) + ", norte " + coma(p.norte) + ", vertical " + coma(p.vertical) + " mm/año";
    }
    tarjeta.innerHTML = "<b>" + p.nombre + "</b> " + coma(p.anios) + " años<br><span>" + detalle + "</span>";
    tarjeta.addEventListener("click", function () {
      mapa.setView([e.geometry.coordinates[1], e.geometry.coordinates[0]], 12);
    });
    lista.appendChild(tarjeta);
  });
}

// pestañas y ventanas
document.querySelectorAll(".pestana").forEach(function (boton) {
  boton.addEventListener("click", function () {
    document.querySelectorAll(".pestana").forEach(function (b) { b.classList.remove("activa"); });
    document.querySelectorAll(".vista").forEach(function (v) { v.classList.add("oculto"); });
    boton.classList.add("activa");
    document.getElementById("vista-" + boton.dataset.vista).classList.remove("oculto");
  });
});

document.getElementById("btnAyuda").addEventListener("click", function () {
  document.getElementById("modalAyuda").classList.remove("oculto");
});

document.getElementById("btnReferencias").addEventListener("click", function () {
  document.getElementById("modalReferencias").classList.remove("oculto");
});

document.querySelectorAll(".modal").forEach(function (m) {
  m.addEventListener("click", function (e) {
    if (e.target === m || e.target.classList.contains("cerrar")) {
      m.classList.add("oculto");
    }
  });
});

// etiquetas de pueblos solo con zoom cercano
mapa.on("zoomend", function () {
  document.getElementById("mapa").classList.toggle("lejos", mapa.getZoom() < 10);
});
document.getElementById("mapa").classList.add("lejos");

// carga inicial
Promise.all([
  fetch("data/capas/limites.json").then(function (r) { return r.json(); }),
  fetch("data/vector/estaciones.geojson").then(function (r) { return r.json(); }),
  fetch("data/vector/zonas_criticas.json").then(function (r) { return r.json(); })
]).then(function (res) {
  limites = res[0];
  estacionesDatos = res[1].features;
  zonas = res[2];
  const promesas = [];
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      promesas.push(crearCapa(c));
    });
  });
  return Promise.all(promesas);
}).then(function () {
  armarPanel();
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      if (c.inicial) {
        capasMapa[c.id].addTo(mapa);
        cargarValores(c);
      }
    });
  });
  capasMapa.cabeceras.bringToFront();
  mapa.fitBounds(capasMapa.cuenca.getBounds());
  mapa.setMaxBounds(limites.sombras);
  mapa.setMinZoom(mapa.getZoom() - 1);
  actualizarLeyenda();
  mostrarZonas("");
  mostrarEstaciones();
});
