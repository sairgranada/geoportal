// valores de las capas con clic y serie insar de cualquier punto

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
  // en celular se cierra el panel para ver lo que se toco
  if (esCelular()) {
    document.getElementById("panel").classList.add("cerrado");
  }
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
