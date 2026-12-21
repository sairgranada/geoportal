// mapa base, capas y su simbologia

const mapa = L.map("mapa", { zoomControl: false }).setView([6.1, -73.45], 9);
L.control.zoom({ position: "topright" }).addTo(mapa);
// los popups se corren para no quedar debajo del boton del mapa base
L.Popup.prototype.options.autoPanPaddingTopLeft = L.point(10, 70);
L.Popup.prototype.options.autoPanPaddingBottomRight = L.point(10, 20);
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

// pantalla de celular
function esCelular() {
  return window.innerWidth <= 700;
}

// numero con decimales fijos y coma
function fijo(x, n) {
  return x.toFixed(n).replace(".", ",");
}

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
    } else if (capa.tipo === "planchas") {
      capasMapa[capa.id] = capaPlanchas(datos);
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

// cuadros de las planchas, al tocar uno sale el boton para abrir su pdf
function capaPlanchas(datos) {
  return L.geoJSON(datos, {
    style: { color: "#5b7f12", weight: 2, fillColor: "#93BF2C", fillOpacity: 0.05 },
    onEachFeature: function (f, l) {
      const p = f.properties;
      l.bindTooltip(String(p.plancha), { permanent: true, direction: "center", className: "etiqueta-plancha" });
      l.bindPopup("<b>Plancha " + p.plancha + " " + p.nombre + "</b><br>Deformación superficial, escala 1:100 000<br><a class='boton' href='" + p.pdf + "' target='_blank'>Ver plancha</a>");
      l.on("mouseover", function () { l.setStyle({ fillOpacity: 0.25 }); });
      l.on("mouseout", function () { l.setStyle({ fillOpacity: 0.05 }); });
    }
  });
}

function capaGeologia(datos) {
  return L.geoJSON(datos, {
    style: function (f) {
      return { color: "#666666", weight: 0.5, fillColor: f.properties.color, fillOpacity: 0.75 };
    },
    onEachFeature: function (f, l) {
      const p = f.properties;
      l.bindPopup("<b>" + p.codigo + "</b> " + p.nombre + "<br>" + p.roca);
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
