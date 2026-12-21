// geovisor de la tesis: mapa, capas, fichas y consulta

const mapa = L.map("mapa", { zoomControl: false }).setView([6.1, -73.45], 9);
L.control.zoom({ position: "topright" }).addTo(mapa);
mapa.createPane("rasters").style.zIndex = 350;
mapa.createPane("zonas").style.zIndex = 450;

const fondos = {
  "Gris claro": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Esri", maxZoom: 16
  }),
  "Topográfico": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Esri"
  }),
  "Satélite": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Esri World Imagery"
  }),
  "Calles": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" })
};
fondos["Gris claro"].addTo(mapa);
L.control.layers(fondos, null, { position: "topright" }).addTo(mapa);

// nombres de pueblos y limites encima del gris y del satelite
mapa.createPane("nombres").style.zIndex = 600;
mapa.getPane("nombres").style.pointerEvents = "none";
const nombres = {
  "Gris claro": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
    pane: "nombres", maxZoom: 16
  }),
  "Satélite": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {
    pane: "nombres"
  })
};
nombres["Gris claro"].addTo(mapa);
mapa.on("baselayerchange", function (e) {
  mapa.removeLayer(nombres["Gris claro"]);
  mapa.removeLayer(nombres["Satélite"]);
  if (nombres[e.name]) {
    nombres[e.name].addTo(mapa);
  }
});
L.control.scale({ imperial: false, position: "bottomright" }).addTo(mapa);

let limites = {};
const capasMapa = {};
const valores = {};
let estaciones = [];
let zonasCriticas = [];
let fichas = {};
let cabeceras = [];
let insarSitios = {};
let lluvia = null;
const poligonosZona = {};
let stacksCubo = [];
const metas = {};

function coma(x) {
  return String(x).replace(".", ",");
}

// creación de capas

function leer(ruta) {
  return fetch(ruta).then(function (r) { return r.json(); });
}

function crearCapa(capa) {
  if (capa.tipo === "raster" || capa.tipo === "imagen") {
    const opciones = { opacity: 0.85, pane: "rasters" };
    capasMapa[capa.id] = L.imageOverlay("data/capas/" + capa.id + ".png", limites[capa.id], opciones);
    return Promise.resolve();
  }
  if (capa.tipo === "estaciones") {
    capasMapa[capa.id] = capaEstaciones();
    return Promise.resolve();
  }
  if (capa.tipo === "flechas") {
    capasMapa[capa.id] = capaFlechas();
    return Promise.resolve();
  }
  let archivo = capa.id;
  if (capa.tipo === "zonas") {
    archivo = "zonas";
  }
  return leer("data/vector/" + archivo + ".geojson").then(function (datos) {
    if (capa.tipo === "zonas") {
      capasMapa[capa.id] = capaZonas(datos, capa.id === "criticas");
    } else if (capa.tipo === "simma") {
      capasMapa[capa.id] = capaSimma(datos);
    } else if (capa.tipo === "geologia") {
      capasMapa[capa.id] = capaGeologia(datos);
    } else if (capa.tipo === "fallas") {
      capasMapa[capa.id] = L.geoJSON(datos, {
        style: { color: "#b30000", weight: 1.8 },
        onEachFeature: function (f, l) {
          l.bindPopup("<b>" + (f.properties.NombreFalla || "Falla sin nombre") + "</b><br>" + f.properties.Tipo);
        }
      });
    } else if (capa.tipo === "sismos") {
      capasMapa[capa.id] = capaSismos(datos);
    } else {
      capasMapa[capa.id] = capaBase(capa.id, datos);
    }
  });
}

function capaBase(id, datos) {
  return L.geoJSON(datos, { style: { color: "#000000", weight: 2, fill: false }, interactive: false });
}

function capaZonas(datos, soloCriticas) {
  return L.geoJSON(datos, {
    pane: "zonas",
    filter: function (f) {
      return !soloCriticas || f.properties.critica;
    },
    style: function (f) {
      const p = f.properties;
      const color = COLOR_VERIFICACION[p.verificacion] || "#9e9e9e";
      if (soloCriticas) {
        return { color: "#111111", weight: 2.8, fillColor: color, fillOpacity: 0.55 };
      }
      return { color: color, weight: 1, fillColor: color, fillOpacity: 0.45 };
    },
    onEachFeature: function (f, l) {
      const zona = f.properties.zona;
      if (!soloCriticas) {
        if (!poligonosZona[zona]) {
          poligonosZona[zona] = [];
        }
        poligonosZona[zona].push(l);
      }
      l.bindTooltip(zona, { sticky: true, className: "etiqueta-zona" });
      l.on("mouseover", function () { l.setStyle({ fillOpacity: 0.85 }); });
      l.on("mouseout", function () {
        let opacidad = 0.45;
        if (soloCriticas) {
          opacidad = 0.55;
        }
        l.setStyle({ fillOpacity: opacidad });
      });
      l.on("click", function (e) {
        L.DomEvent.stopPropagation(e);
        abrirZona(zona);
      });
    }
  });
}

function capaSimma(datos) {
  return L.geoJSON(datos, {
    pointToLayer: function (f, latlng) {
      const color = COLOR_SIMMA[f.properties.TIPO] || COLOR_SIMMA["Otros"];
      return L.circleMarker(latlng, { radius: 4.5, color: "#ffffff", weight: 1, fillColor: color, fillOpacity: 0.95 });
    },
    onEachFeature: function (f, l) {
      const p = f.properties;
      let tipo = p.TIPO;
      if (p.SUBTIPO) {
        tipo += ", " + p.SUBTIPO;
      }
      l.bindPopup("<b>SIMMA " + p.ID + "</b><br>" + tipo + "<br>InSAR: " + p.estado);
    }
  });
}

function capaGeologia(datos) {
  return L.geoJSON(datos, {
    style: function (f) {
      return { color: "#555555", weight: 0.6, fillColor: f.properties.color, fillOpacity: 0.7 };
    },
    onEachFeature: function (f, l) {
      const p = f.properties;
      l.bindPopup("<b>" + p.SimboloUC + "</b><br>" + p.Descripcion + "<br><i>" + p.Edad + "</i>");
    }
  });
}

function capaSismos(datos) {
  return L.geoJSON(datos, {
    pointToLayer: function (f, latlng) {
      return L.circleMarker(latlng, { radius: (f.properties.mag - 4) * 6, color: "#7a0177", weight: 1.2, fillColor: "#f768a1", fillOpacity: 0.5 });
    },
    onEachFeature: function (f, l) {
      const p = f.properties;
      l.bindPopup("<b>Sismo M " + coma(p.mag) + "</b><br>" + p.time.substring(0, 10) + "<br>Profundidad: " + coma(Math.round(p.depth)) + " km<br>" + p.place);
    }
  });
}

function iconoEstacion(interpretable) {
  let color = "#ffffff";
  if (interpretable) {
    color = "#93BF2C";
  }
  return L.divIcon({
    className: "",
    html: "<svg width='20' height='18'><polygon points='10,1 19,17 1,17' fill='" + color + "' stroke='#1b2a38' stroke-width='1.5'/></svg>",
    iconSize: [20, 18],
    iconAnchor: [10, 11]
  });
}

function capaEstaciones() {
  const grupo = L.layerGroup();
  estaciones.forEach(function (e) {
    const p = e.properties;
    const marca = L.marker([e.geometry.coordinates[1], e.geometry.coordinates[0]], { icon: iconoEstacion(p.interpretable), zIndexOffset: 1000 })
      .bindTooltip(p.nombre, { permanent: true, direction: "right", className: "etiqueta-estacion", offset: [7, 0] });
    marca.on("click", function () {
      abrirEstacion(p.nombre);
    });
    marca.addTo(grupo);
  });
  return grupo;
}

// flecha de velocidad horizontal: 1 mm/año = 0,01 grados
function capaFlechas() {
  const grupo = L.layerGroup();
  estaciones.forEach(function (e) {
    const p = e.properties;
    if (p.ve_placa === undefined) {
      return;
    }
    const lat = e.geometry.coordinates[1];
    const lon = e.geometry.coordinates[0];
    const lat2 = lat + p.vn_placa * 0.01;
    const lon2 = lon + p.ve_placa * 0.01;
    const angulo = Math.atan2(p.vn_placa, p.ve_placa);
    const punta = [
      [lat2, lon2],
      [lat2 - 0.025 * Math.sin(angulo - 0.4), lon2 - 0.025 * Math.cos(angulo - 0.4)],
      [lat2 - 0.025 * Math.sin(angulo + 0.4), lon2 - 0.025 * Math.cos(angulo + 0.4)]
    ];
    // las de registro corto van grises y punteadas
    let color = "#c0392b";
    let guiones = null;
    if (!p.interpretable) {
      color = "#7f8c8d";
      guiones = "5 4";
    }
    L.polyline([[lat, lon], [lat2, lon2]], { color: color, weight: 3, dashArray: guiones }).addTo(grupo);
    L.polygon(punta, { color: color, fillColor: color, fillOpacity: 1, weight: 1 }).addTo(grupo);
  });
  return grupo;
}

// panel de capas y leyenda

function armarPanel() {
  const panel = document.getElementById("vista-capas");
  GRUPOS.forEach(function (g, i) {
    const grupo = document.createElement("div");
    grupo.className = "grupo";
    if (i < 3) {
      grupo.classList.add("abierto");
    }
    const cabeza = document.createElement("div");
    cabeza.className = "cabeza-grupo";
    cabeza.innerHTML = "<span class='flecha'>▸</span>" + g.nombre;
    cabeza.addEventListener("click", function () {
      grupo.classList.toggle("abierto");
    });
    grupo.appendChild(cabeza);

    const lista = document.createElement("div");
    lista.className = "lista-capas";
    g.capas.forEach(function (c) {
      const fila = document.createElement("div");
      fila.className = "capa";
      let marcado = "";
      if (c.inicial) {
        marcado = " checked";
      }
      let html = "<div class='fila'><label><input type='checkbox' id='chk_" + c.id + "'" + marcado + "><span data-desc='" + (c.desc || "") + "'>" + c.nombre + "</span></label>";
      html += "<button class='mas' title='Opciones'>⋮</button></div>";
      html += "<div class='opciones'>";
      if (c.tipo === "raster" || c.tipo === "imagen") {
        html += "<label class='transparencia'>Opacidad <input type='range' id='op_" + c.id + "' min='0' max='100' value='" +
          Math.round(capasMapa[c.id].options.opacity * 100) + "'></label>";
      }
      if (c.nota) {
        html += "<p class='nota'><i>Nota.</i> " + c.nota + "</p>";
      }
      html += "</div>";
      fila.innerHTML = html;
      fila.querySelector(".mas").addEventListener("click", function () {
        fila.classList.toggle("expandida");
      });
      lista.appendChild(fila);
    });
    grupo.appendChild(lista);
    panel.appendChild(grupo);
  });

  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      document.getElementById("chk_" + c.id).addEventListener("change", function () {
        if (this.checked) {
          capasMapa[c.id].addTo(mapa);
          cargarValores(c);
          orden.unshift(c.id);
          aplicarOrden();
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

function textoLeyenda(capa) {
  const l = capa.leyenda;
  let html = "<div class='item-leyenda'><h4>" + capa.nombre + "</h4>";
  if (l.tipo === "rampa") {
    html += "<div class='rampa' style='background:linear-gradient(to right," + l.colores.join(",") + ")'></div>";
    html += "<div class='marcas'><span>" + l.min + "</span><span>" + (l.min + l.max) / 2 + "</span><span>" + l.max + "</span></div>";
    html += "<div class='unidad'>" + capa.unidad + "</div>";
  } else if (l.tipo === "clases") {
    l.clases.forEach(function (c) {
      if (c[0] === "borde") {
        html += "<div class='clase'><span class='cuadro borde'></span>" + c[1] + "</div>";
      } else {
        html += "<div class='clase'><span class='cuadro' style='background:" + c[0] + "'></span>" + c[1] + "</div>";
      }
    });
  } else if (l.tipo === "puntos") {
    l.clases.forEach(function (c) {
      html += "<div class='clase'><span class='circulo' style='background:" + c[1] + "'></span>" + c[0] + "</div>";
    });
  } else if (l.tipo === "estaciones") {
    html += "<div class='clase'><svg width='16' height='14'><polygon points='8,1 15,13 1,13' fill='#93BF2C' stroke='#1b2a38'/></svg>Registro de 2,5 años o más</div>";
    html += "<div class='clase'><svg width='16' height='14'><polygon points='8,1 15,13 1,13' fill='#ffffff' stroke='#1b2a38'/></svg>Registro corto</div>";
  } else if (l.tipo === "flecha") {
    html += "<div class='clase'><svg width='40' height='12'><line x1='2' y1='6' x2='32' y2='6' stroke='#c0392b' stroke-width='2.5'/><polygon points='38,6 30,1 30,11' fill='#c0392b'/></svg>5 mm/año, 2,5 años o más</div>";
    html += "<div class='clase'><svg width='40' height='12'><line x1='2' y1='6' x2='32' y2='6' stroke='#7f8c8d' stroke-width='2.5' stroke-dasharray='5 4'/><polygon points='38,6 30,1 30,11' fill='#7f8c8d'/></svg>Indicativa, registro corto</div>";
  } else if (l.tipo === "linea") {
    html += "<div class='clase'><span class='linea' style='border-color:" + l.color + "'></span></div>";
  } else if (l.tipo === "sismo") {
    html += "<div class='clase'><span class='circulo sismo'></span>Tamaño según la magnitud</div>";
  }
  if (capa.nota) {
    html += "<p class='nota'><i>Nota.</i> " + capa.nota + "</p>";
  }
  return html + "</div>";
}

// orden de las capas prendidas, la primera queda encima
let orden = [];

function buscarCapa(id) {
  let capa = null;
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      if (c.id === id) {
        capa = c;
      }
    });
  });
  return capa;
}

function aplicarOrden() {
  for (let i = orden.length - 1; i >= 0; i--) {
    const l = capasMapa[orden[i]];
    if (l.bringToFront) {
      l.bringToFront();
    }
  }
}

function mover(id, paso) {
  const i = orden.indexOf(id);
  const j = i + paso;
  if (j < 0 || j >= orden.length) {
    return;
  }
  orden[i] = orden[j];
  orden[j] = id;
  aplicarOrden();
  actualizarLeyenda();
}

function actualizarLeyenda() {
  const nuevo = [];
  orden.forEach(function (id) {
    if (mapa.hasLayer(capasMapa[id])) {
      nuevo.push(id);
    }
  });
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      if (mapa.hasLayer(capasMapa[c.id]) && nuevo.indexOf(c.id) === -1) {
        nuevo.unshift(c.id);
      }
    });
  });
  orden = nuevo;
  const caja = document.getElementById("vista-leyenda");
  caja.innerHTML = "";
  orden.forEach(function (id) {
    const c = buscarCapa(id);
    if (c.leyenda.tipo === "ninguna") {
      return;
    }
    const item = document.createElement("div");
    item.innerHTML = textoLeyenda(c).replace("<h4>", "<h4><span class='orden'><button title='Subir'>▲</button><button title='Bajar'>▼</button></span>");
    const botones = item.querySelectorAll(".orden button");
    botones[0].addEventListener("click", function () { mover(id, -1); });
    botones[1].addEventListener("click", function () { mover(id, 1); });
    caja.appendChild(item);
  });
}

// consulta de valores con clic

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
        valores[capa.id] = { datos: datos[0], ancho: imagen.getWidth(), alto: imagen.getHeight(), caja: imagen.getBoundingBox() };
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
        if (valor !== null && c.clases) {
          mostrar = c.clases[valor];
        } else if (valor !== null) {
          mostrar = coma(valor.toFixed(1)) + " " + c.unidad;
        }
        texto += "<tr><td>" + c.nombre + "</td><td>" + mostrar + "</td></tr>";
      }
    });
  });
  if (texto) {
    L.popup().setLatLng(evento.latlng)
      .setContent("<b>Consulta</b><table class='tabla'>" + texto + "</table>")
      .openOn(mapa);
  }
  abrirPunto(lat, lon, texto);
});

mapa.on("mousemove", function (e) {
  document.getElementById("coordenadas").textContent = "Lat " + coma(e.latlng.lat.toFixed(5)) + ", Lon " + coma(e.latlng.lng.toFixed(5));
});

function nombreStack(stack) {
  if (stack.indexOf("ASC") !== -1) {
    return "Ascendente";
  }
  return "Descendente " + stack.split("_").pop();
}

function colorStack(stack) {
  if (stack.indexOf("ASC") !== -1) {
    return NARANJA;
  }
  if (stack.indexOf("F567") !== -1) {
    return "#2F5597";
  }
  return AZUL;
}

let minis = [];

// mapas pequeños de la ficha de una zona
const MAPAS_FICHA = [
  { titulo: "Imagen satelital", fondo: "Satélite" },
  { titulo: "Ubicación en la cuenca", fondo: "Gris claro", ubicacion: true },
  { titulo: "Velocidad local descendente", capa: "local_desc" },
  { titulo: "Pendiente", capa: "pendiente" },
  { titulo: "Cobertura de la tierra", capa: "cobertura" },
  { titulo: "Amenaza por movimientos en masa", capa: "amenaza" }
];

function htmlMapasFicha() {
  let html = "<h4 class='subtitulo-ficha'>Mapas de la zona</h4><div class='mapas-ficha'>";
  MAPAS_FICHA.forEach(function (m, i) {
    let barra = "";
    if (m.capa) {
      const l = buscarCapa(m.capa).leyenda;
      if (l.tipo === "rampa") {
        barra = "<div class='rampa' style='background:linear-gradient(to right," + l.colores.join(",") + ")'></div>" +
          "<div class='marcas'><span>" + l.min + "</span><span>" + l.max + " " + buscarCapa(m.capa).unidad + "</span></div>";
      } else {
        barra = "<div class='clases-mini'>";
        l.clases.forEach(function (c) {
          barra += "<span><i style='background:" + c[0] + "'></i>" + c[1] + "</span>";
        });
        barra += "</div>";
      }
    }
    html += "<div class='mapa-ficha'><b>" + m.titulo + "</b><div class='mini' id='mini" + i + "'></div>" + barra + "</div>";
  });
  return html + "</div>";
}

function dibujarMapasFicha(capas) {
  const zona = L.featureGroup(capas).getBounds();
  MAPAS_FICHA.forEach(function (m, i) {
    const mini = L.map("mini" + i, { zoomControl: false, attributionControl: false, dragging: false,
      scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false });
    let fondo = fondos["Gris claro"]._url;
    if (m.fondo === "Satélite") {
      fondo = fondos["Satélite"]._url;
    }
    if (m.ubicacion) {
      mini.fitBounds(capasMapa.cuenca.getBounds());
    } else {
      mini.fitBounds(zona.pad(1.2), { maxZoom: 15 });
    }
    L.tileLayer(fondo, { maxZoom: 17 }).addTo(mini);
    if (m.ubicacion) {
      capasMapa.cuenca.toGeoJSON().features.forEach(function (f) {
        L.geoJSON(f, { style: { color: "#000000", weight: 1.2, fill: false } }).addTo(mini);
      });
      L.circleMarker(zona.getCenter(), { radius: 6, color: "#ffffff", weight: 2, fillColor: "#c0392b", fillOpacity: 1 }).addTo(mini);
    } else {
      if (m.capa) {
        L.imageOverlay("data/capas/" + m.capa + ".png", limites[m.capa], { opacity: 0.85 }).addTo(mini);
      }
      capas.forEach(function (c) {
        let color = "#ffff00";
        if (m.capa) {
          color = "#111111";
        }
        L.geoJSON(c.feature, { style: { color: color, weight: 2.2, fill: false } }).addTo(mini);
      });
    }
    minis.push(mini);
  });
}

function abrirDetalle(titulo, subtitulo, html) {
  minis.forEach(function (m) { m.remove(); });
  minis = [];
  document.getElementById("detalle").classList.remove("ficha-zona");
  document.getElementById("tituloDetalle").textContent = titulo;
  document.getElementById("subtituloDetalle").textContent = subtitulo;
  document.getElementById("datosDetalle").innerHTML = html;
  document.getElementById("notaGrafica").innerHTML = "";
  limpiarGraficas();
  document.getElementById("detalle").classList.remove("oculto");
}

// serie insar del cubo en cualquier punto
function seriesPunto(lat, lon) {
  const promesas = [];
  stacksCubo.forEach(function (stack) {
    const promesa = metaCubo(stack).then(function (m) {
      const col = Math.floor((lon - m.oeste) / m.paso);
      const fila = Math.floor((m.norte - lat) / m.paso);
      if (col < 0 || fila < 0 || col >= m.ancho || fila >= m.alto) {
        return null;
      }
      const bf = Math.floor(fila / m.bloque);
      const bc = Math.floor(col / m.bloque);
      return fetch("data/cubo/" + stack + "/b_" + bf + "_" + bc + ".bin").then(function (r) {
        if (!r.ok) {
          return null;
        }
        return r.arrayBuffer();
      }).then(function (buffer) {
        if (!buffer) {
          return null;
        }
        const datos = new Int16Array(buffer);
        const lado = m.bloque * m.bloque;
        const pos = (fila % m.bloque) * m.bloque + (col % m.bloque);
        const mm = [];
        let hay = false;
        for (let k = 0; k < m.fechas.length; k++) {
          const v = datos[k * lado + pos];
          if (v === -32768) {
            mm.push(null);
          } else {
            mm.push(v / m.escala);
            hay = true;
          }
        }
        if (!hay) {
          return null;
        }
        return { stack: stack, fecha: m.fechas, mm: mm };
      });
    });
    promesas.push(promesa);
  });
  return Promise.all(promesas).then(function (lista) {
    const series = [];
    lista.forEach(function (s) {
      if (s !== null) {
        series.push(s);
      }
    });
    return series;
  });
}

function metaCubo(stack) {
  if (!metas[stack]) {
    metas[stack] = leer("data/cubo/" + stack + "/meta.json");
  }
  return metas[stack];
}

function abrirPunto(lat, lon, texto) {
  if (stacksCubo.length === 0) {
    return;
  }
  seriesPunto(lat, lon).then(function (series) {
    if (series.length === 0) {
      return;
    }
    let html = "";
    if (texto) {
      html = "<table class='tabla'>" + texto + "</table>";
    }
    abrirDetalle("Punto", "Lat " + coma(lat.toFixed(5)) + ", Lon " + coma(lon.toFixed(5)), html);
    dibujarSeriesInsar(series);
    document.getElementById("notaGrafica").innerHTML = "<i>Nota.</i> Desplazamiento en la línea de vista de la celda de 220 m, referido a OAMU. Lluvia de CHIRPS (Funk et al., 2015).";
  });
}

function dibujarSeriesInsar(series) {
  const lineas = [];
  const datos = [];
  series.forEach(function (s) {
    const p = puntos(s.fecha, s.mm);
    datos.push(p);
    lineas.push(linea(nombreStack(s.stack), p, colorStack(s.stack), false));
  });
  const lluviaPuntos = puntos(lluvia.mes, lluvia.mm);
  const r = rango(datos);
  panel("Desplazamiento LOS (mm)", lineas, r);
  panel("Lluvia (mm/mes)", [barrasLluvia(lluviaPuntos)], r);
}

// ficha de una zona

function dato(nombre, valor) {
  return "<div class='dato'><span>" + nombre + "</span><b>" + valor + "</b></div>";
}

// boton del pdf de la ficha si ya está en anexos/fichas
function botonPdf(nombre) {
  const ruta = "anexos/fichas/" + nombre + ".pdf";
  fetch(ruta, { method: "HEAD" }).then(function (r) {
    if (r.ok) {
      const boton = document.createElement("a");
      boton.className = "boton";
      boton.href = ruta;
      boton.target = "_blank";
      boton.textContent = "Ver ficha en PDF";
      document.getElementById("datosDetalle").appendChild(boton);
    }
  });
}

function abrirZona(zona) {
  const capas = poligonosZona[zona];
  if (!capas) {
    return;
  }
  const grupo = L.featureGroup(capas);
  mapa.fitBounds(grupo.getBounds().pad(1), { maxZoom: 14 });

  const p = capas[0].feature.properties;
  let critica = null;
  zonasCriticas.forEach(function (z) {
    if (z.ZDA === zona) {
      critica = z;
    }
  });
  let html = "<div class='datos-clave'>";
  html += dato("Velocidad LOS", p.vel_los);
  html += dato("En la pendiente", p.vel_pend);
  html += dato("Área", p.area);
  html += dato("Amenaza", p.amenaza);
  html += "</div>";
  html += "<table class='tabla'>";
  html += "<tr><td>Verificación</td><td><span class='marca-color' style='background:" + COLOR_VERIFICACION[p.verificacion] + "'></span>" + p.verificacion + "</td></tr>";
  if (critica) {
    html += "<tr><td>Zona crítica</td><td>Sí, sector " + critica.sector + "</td></tr>";
  }
  html += "<tr><td>Tipo</td><td>" + p.tipo + "</td></tr>";
  html += "<tr><td>Calidad de la serie</td><td>" + p.calidad + "</td></tr>";
  html += "<tr><td>Pendiente e índice C</td><td>" + p.pendiente + "</td></tr>";
  html += "<tr><td>Unidad y cobertura</td><td>" + p.unidad + "</td></tr>";
  html += "<tr><td>Velocidad LOS ascendente</td><td>" + p.vel_asc + "</td></tr>";
  html += "<tr><td>Tendencia de la serie</td><td>" + p.tendencia + "</td></tr>";
  html += "<tr><td>Eventos SIMMA</td><td>" + p.eventos + "</td></tr>";
  html += "<tr><td>Polígonos</td><td>" + capas.length + "</td></tr>";
  html += "</table>";
  abrirDetalle("Zona " + zona, p.municipio + " (" + p.departamento + "), ladera al " + p.ladera_pdf.toLowerCase(), html + htmlMapasFicha());
  document.getElementById("detalle").classList.add("ficha-zona");
  dibujarMapasFicha(capas);
  botonPdf(zona);

  const texto = fichas[zona];
  fetch("data/series/zonas/" + zona + ".json").then(function (r) {
    if (!r.ok) {
      throw new Error("sin serie");
    }
    return r.json();
  }).then(function (s) {
    const series = [];
    Object.keys(s).forEach(function (stack) {
      series.push({ stack: stack, fecha: s[stack].fecha, mm: s[stack].mm });
    });
    dibujarSeriesInsar(series);
    document.getElementById("notaGrafica").innerHTML = "<i>Nota.</i> Desplazamiento medio de los píxeles confiables de la zona, referido a OAMU. Lluvia de CHIRPS (Funk et al., 2015).";
  }).catch(function () {
  }).then(function () {
    if (texto) {
      const caja = document.createElement("div");
      caja.className = "texto-ficha";
      caja.innerHTML = "<h4>Descripción</h4><p>" + texto.d + "</p><h4>Interpretación</h4><p>" + texto.i + "</p>";
      document.getElementById("graficas").appendChild(caja);
    }
  });
}

// ficha de una estación

function buscarEstacion(nombre) {
  let encontrada = null;
  estaciones.forEach(function (e) {
    if (e.properties.nombre === nombre) {
      encontrada = e;
    }
  });
  return encontrada;
}

function abrirEstacion(nombre) {
  const e = buscarEstacion(nombre);
  const p = e.properties;
  mapa.setView([e.geometry.coordinates[1], e.geometry.coordinates[0]], Math.max(mapa.getZoom(), 10));

  let html = "<div class='datos-clave'>";
  html += dato("Este", coma(p.este) + " ± " + coma(p.error_este));
  html += dato("Norte", coma(p.norte) + " ± " + coma(p.error_norte));
  html += dato("Vertical", coma(p.vertical) + " ± " + coma(p.error_vertical));
  html += "</div><p class='unidad-datos'>Velocidades en mm/año, marco IGS20</p>";
  html += "<div class='texto-ficha'><h4>Interpretación</h4><p>" + p.interpretacion + "</p></div>";
  if (p.lectura) {
    html += "<p><b>Lectura:</b> " + p.lectura + "</p>";
  }
  if (p.ve_placa !== undefined) {
    let tipo = "";
    if (!p.interpretable) {
      tipo = " (indicativa)";
    }
    html += "<p>Respecto a la placa Suramericana" + tipo + ": " + coma(p.ve_placa) + " mm/año al este y " + coma(p.vn_placa) + " mm/año al norte.</p>";
  }
  if (p.insar !== undefined) {
    html += "<table class='tabla'><tr><th colspan='2'>Geometría descendente</th></tr>";
    html += "<tr><td>GNSS relativo a OAMU</td><td>" + coma(p.gnss_los) + " mm/año</td></tr>";
    html += "<tr><td>InSAR</td><td>" + coma(p.insar) + " mm/año</td></tr>";
    html += "<tr><td>Diferencia</td><td>" + coma(p.dif) + " mm/año</td></tr></table>";
  }
  abrirDetalle("Estación GNSS " + nombre, "Registro de " + coma(p.anios) + " años (" + p.dias + " días)", html);
  botonPdf(nombre);

  fetch("data/series/gnss_" + nombre + ".json").then(function (r) {
    if (!r.ok) {
      throw new Error("sin serie");
    }
    return r.json();
  }).then(function (s) {
    const listas = [];
    const componentes = [["este", "Este (mm)", p.este], ["norte", "Norte (mm)", p.norte], ["vertical", "Vertical (mm)", p.vertical]];
    const insar = [];
    const ins = insarSitios[nombre];
    if (ins && ins.descendente) {
      insar.push(linea("InSAR descendente", puntos(ins.descendente.fecha, ins.descendente.mm), AZUL, false));
    }
    if (ins && ins.ascendente) {
      insar.push(linea("InSAR ascendente", puntos(ins.ascendente.fecha, ins.ascendente.mm), NARANJA, false));
    }
    componentes.forEach(function (c) {
      listas.push(puntos(s.fecha, s[c[0]]));
    });
    insar.forEach(function (i) { listas.push(i.data); });
    const r = rango(listas);
    componentes.forEach(function (c, i) {
      const datos = listas[i];
      panel(c[1], [
        dispersion("Posición diaria", datos, GRIS),
        linea("Velocidad " + coma(c[2]) + " mm/año", tendencia(datos, c[2]), ROJO, false)
      ], r);
    });
    if (insar.length > 0) {
      panel("LOS (mm)", insar, r);
    }
    document.getElementById("notaGrafica").innerHTML = "<i>Nota.</i> Posición diaria desde el primer día del registro (Nevada Geodetic Laboratory, 2026); la recta tiene la velocidad del modelo de SARI. InSAR en la línea de vista, referido a OAMU.";
  });
}

document.getElementById("cerrarDetalle").addEventListener("click", function () {
  document.getElementById("detalle").classList.add("oculto");
});

// listas, búsqueda y barra lateral

function tarjetaZona(lista, zona, detalle, valor) {
  const tarjeta = document.createElement("div");
  tarjeta.className = "tarjeta";
  tarjeta.dataset.texto = (zona + " " + detalle).toLowerCase();
  tarjeta.innerHTML = "<div><b>" + zona + "</b><span>" + detalle + "</span></div><em>" + valor + "</em>";
  tarjeta.addEventListener("click", function () { abrirZona(zona); });
  lista.appendChild(tarjeta);
}

function armarListas() {
  const lista = document.getElementById("listaCriticas");
  zonasCriticas.forEach(function (z) {
    tarjetaZona(lista, z.ZDA, z.municipio + ", sector " + z.sector, coma(z.velocidad_mm_anio));
  });
  const todas = document.getElementById("listaTodas");
  Object.keys(poligonosZona).sort().forEach(function (zona) {
    const p = poligonosZona[zona][0].feature.properties;
    tarjetaZona(todas, zona, p.municipio + ", " + p.verificacion.toLowerCase(), p.vel_los.replace(" mm/año", ""));
  });
  document.getElementById("cuentaCriticas").textContent = zonasCriticas.length;
  document.getElementById("cuentaTodas").textContent = Object.keys(poligonosZona).length;

  const listaEst = document.getElementById("listaEstaciones");
  estaciones.forEach(function (e) {
    const p = e.properties;
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta";
    let detalle = "Registro corto";
    if (p.interpretable) {
      detalle = "E " + coma(p.este) + ", N " + coma(p.norte) + ", U " + coma(p.vertical) + " mm/año";
    }
    tarjeta.innerHTML = "<div><b>" + p.nombre + "</b><span>" + detalle + "</span></div><em>" + coma(p.anios) + " años</em>";
    tarjeta.addEventListener("click", function () { abrirEstacion(p.nombre); });
    listaEst.appendChild(tarjeta);
  });

  const opciones = document.getElementById("opcionesBusqueda");
  Object.keys(poligonosZona).sort().forEach(function (z) {
    opciones.innerHTML += "<option value='" + z + "'>";
  });
  estaciones.forEach(function (e) {
    opciones.innerHTML += "<option value='" + e.properties.nombre + "'>";
  });
  cabeceras.forEach(function (c) {
    opciones.innerHTML += "<option value='" + c.properties.nombre + "'>";
  });
}

document.getElementById("filtroZonas").addEventListener("input", function () {
  const filtro = this.value.toLowerCase();
  document.querySelectorAll("#vista-zonas .tarjeta").forEach(function (t) {
    if (t.dataset.texto.indexOf(filtro) === -1) {
      t.style.display = "none";
    } else {
      t.style.display = "flex";
    }
  });
});

document.getElementById("buscar").addEventListener("change", function () {
  const texto = this.value.trim();
  if (poligonosZona[texto.toUpperCase()]) {
    abrirZona(texto.toUpperCase());
    return;
  }
  const est = buscarEstacion(texto.toUpperCase());
  if (est) {
    abrirEstacion(est.properties.nombre);
    return;
  }
  cabeceras.forEach(function (c) {
    if (c.properties.nombre.toLowerCase() === texto.toLowerCase()) {
      mapa.setView([c.geometry.coordinates[1], c.geometry.coordinates[0]], 13);
    }
  });
});

const titulos = { capas: "Capas", leyenda: "Leyenda", zonas: "Zonas de deformación", estaciones: "Estaciones GNSS",
  documento: "Anexos", info: "Acerca del geovisor" };

document.querySelectorAll(".pestana").forEach(function (p) {
  p.addEventListener("click", function () {
    document.querySelectorAll(".pestana").forEach(function (x) { x.classList.remove("activa"); });
    p.classList.add("activa");
    document.getElementById("listaCriticas").classList.add("oculto");
    document.getElementById("listaTodas").classList.add("oculto");
    if (p.dataset.lista === "criticas") {
      document.getElementById("listaCriticas").classList.remove("oculto");
    } else {
      document.getElementById("listaTodas").classList.remove("oculto");
    }
  });
});

// archivos que se suben a la carpeta anexos
function armarDocumento() {
  listarAnexos("anexos", document.getElementById("listaAnexos"));
}

function listarAnexos(ruta, caja) {
  fetch("https://api.github.com/repos/sairgranada/geoportal/contents/" + ruta).then(function (r) {
    if (!r.ok) {
      throw new Error("sin anexos");
    }
    return r.json();
  }).then(function (lista) {
    lista.forEach(function (a) {
      if (a.name.indexOf("README") === 0) {
        return;
      }
      if (a.type === "dir") {
        const grupo = document.createElement("div");
        grupo.innerHTML = "<h4>" + a.name.replace(/_/g, " ") + "</h4>";
        caja.appendChild(grupo);
        listarAnexos(a.path, grupo);
      } else {
        const fila = document.createElement("a");
        fila.className = "archivo";
        fila.href = a.path;
        fila.target = "_blank";
        fila.textContent = a.name.replace(/\.[^.]+$/, "").replace(/_/g, " ");
        caja.appendChild(fila);
      }
    });
  }).catch(function () {
  });
}

document.querySelectorAll(".herramienta").forEach(function (boton) {
  boton.addEventListener("click", function () {
    const panel = document.getElementById("panel");
    if (boton.classList.contains("activa") && !panel.classList.contains("cerrado")) {
      panel.classList.add("cerrado");
      return;
    }
    panel.classList.remove("cerrado");
    document.querySelectorAll(".herramienta").forEach(function (b) { b.classList.remove("activa"); });
    document.querySelectorAll(".vista").forEach(function (v) { v.classList.add("oculto"); });
    boton.classList.add("activa");
    document.getElementById("vista-" + boton.dataset.vista).classList.remove("oculto");
    document.getElementById("tituloPanel").textContent = titulos[boton.dataset.vista];
    setTimeout(function () { mapa.invalidateSize(); }, 250);
  });
});

document.getElementById("cerrarPanel").addEventListener("click", function () {
  document.getElementById("panel").classList.add("cerrado");
  setTimeout(function () { mapa.invalidateSize(); }, 250);
});


// carga inicial

Promise.all([
  leer("data/capas/limites.json"),
  leer("data/vector/estaciones.geojson"),
  leer("data/vector/zonas_criticas.json"),
  leer("data/vector/fichas.json"),
  leer("data/series/insar_sitios.json"),
  leer("data/series/lluvia_cuenca.json"),
  leer("data/vector/cabeceras.geojson")
]).then(function (res) {
  limites = res[0];
  estaciones = res[1].features;
  zonasCriticas = res[2];
  fichas = res[3];
  insarSitios = res[4];
  lluvia = res[5];
  cabeceras = res[6].features;
  const promesas = [];
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) { promesas.push(crearCapa(c)); });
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
  GRUPOS.forEach(function (g) {
    g.capas.forEach(function (c) {
      if (c.inicial) {
        orden.push(c.id);
      }
    });
  });
  aplicarOrden();
  mapa.fitBounds(capasMapa.cuenca.getBounds());
  mapa.setMaxBounds(capasMapa.cuenca.getBounds().pad(1));
  actualizarLeyenda();
  armarListas();
  armarDocumento();
  return leer("data/cubo/stacks.json").then(function (lista) {
    stacksCubo = lista;
  }).catch(function () {
  });
});
