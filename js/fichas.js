// fichas de las zonas y de las estaciones gnss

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

// ficha de una zona

function dato(nombre, valor) {
  return "<div class='dato'><span>" + nombre + "</span><b>" + valor + "</b></div>";
}

// boton del pdf de la ficha si ya está en anexos/fichas (apendices a y c)
function botonPdf(nombre) {
  let apendice = "C";
  if (nombre.indexOf("ZDA") !== 0) {
    apendice = "A";
  }
  const ruta = "anexos/fichas/" + nombre + ".pdf";
  fetch(ruta, { method: "HEAD" }).then(function (r) {
    if (r.ok) {
      const boton = document.createElement("a");
      boton.className = "boton";
      boton.href = ruta;
      boton.target = "_blank";
      boton.textContent = "Ver ficha en PDF (Apéndice " + apendice + ")";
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
      const series = [dispersion("Posición diaria", datos, GRIS)];
      if (s.recta) {
        series.push(linea("Velocidad " + coma(c[2]) + " mm/año", puntos(s.recta.fecha, s.recta[c[0]]), ROJO, false));
      }
      panel(c[1], series, r);
    });
    if (insar.length > 0) {
      panel("LOS (mm)", insar, r);
    }
    let recta = "; la recta tiene la velocidad del modelo de SARI";
    if (!s.recta) {
      recta = "";
    }
    document.getElementById("notaGrafica").innerHTML = "<i>Nota.</i> Posición diaria desde el primer día del registro (Nevada Geodetic Laboratory, 2026)" + recta + ". InSAR en la línea de vista, referido a OAMU.";
  });
}

document.getElementById("cerrarDetalle").addEventListener("click", function () {
  document.getElementById("detalle").classList.add("oculto");
});
