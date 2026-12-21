// graficas de series de tiempo con Chart.js, un panel por componente

const AZUL = "#4472C4";
const NARANJA = "#ED7D31";
const ROJO = "#C00000";
const GRIS = "rgba(140, 140, 140, 0.55)";
let graficas = [];

Chart.defaults.font.family = "Arial, Helvetica, sans-serif";
Chart.defaults.font.size = 11;
Chart.defaults.color = "#4a5561";

// fecha "2024-03-15" a año decimal
function anioDecimal(fecha) {
  const d = new Date(fecha);
  const inicio = new Date(d.getFullYear(), 0, 1);
  const fin = new Date(d.getFullYear() + 1, 0, 1);
  return d.getFullYear() + (d - inicio) / (fin - inicio);
}

function puntos(fechas, valores) {
  const lista = [];
  for (let i = 0; i < fechas.length; i++) {
    if (valores[i] !== null) {
      lista.push({ x: anioDecimal(fechas[i]), y: valores[i] });
    }
  }
  return lista;
}

function limpiarGraficas() {
  graficas.forEach(function (g) { g.destroy(); });
  graficas = [];
  document.getElementById("graficas").innerHTML = "";
}

// agrega un panel con su titulo y series
function panel(titulo, series, rangoX, pie) {
  const caja = document.createElement("div");
  caja.className = "panel-grafica";
  caja.innerHTML = "<canvas></canvas>";
  document.getElementById("graficas").appendChild(caja);
  const g = new Chart(caja.querySelector("canvas"), {
    data: { datasets: series },
    options: {
      animation: false,
      maintainAspectRatio: false,
      parsing: false,
      plugins: {
        title: { display: true, text: titulo, align: "start", color: "#3c3c3b", font: { size: 12, weight: "bold" },
          padding: { top: 2, bottom: 2 } },
        subtitle: { display: Boolean(pie), text: pie || "", position: "bottom", align: "end", color: "#3c3c3b",
          font: { size: 10.5 }, padding: { top: 4 } },
        legend: { position: "top", align: "end", labels: { usePointStyle: true, font: { size: 11 }, generateLabels: simbolos } },
        tooltip: {
          callbacks: {
            title: function (items) {
              return items[0].parsed.x.toFixed(2).replace(".", ",");
            },
            label: function (item) {
              if (item.dataset.textos) {
                return item.dataset.textos[item.dataIndex];
              }
              let nombre = item.dataset.label;
              if (nombre === "") {
                nombre = "mm";
              }
              return nombre + ": " + item.parsed.y.toFixed(1).replace(".", ",");
            }
          }
        }
      },
      scales: {
        x: {
          type: "linear", min: rangoX[0], max: rangoX[1],
          ticks: {
            stepSize: 1,
            callback: function (valor) { return valor; }
          },
          grid: { color: "#f0f2f4" },
          border: { display: false }
        },
        y: {
          grid: { color: "#e6e9ed" },
          border: { display: false },
          ticks: { callback: function (v) { return String(v).replace(".", ","); } }
        }
      }
    }
  });
  graficas.push(g);
}

// en la leyenda las series de linea salen con raya y las de puntos con punto
function simbolos(chart) {
  const todos = Chart.defaults.plugins.legend.labels.generateLabels(chart);
  const items = todos.filter(function (item) { return item.text !== ""; });
  items.forEach(function (item) {
    const serie = chart.data.datasets[item.datasetIndex];
    if (serie.type === "line") {
      item.pointStyle = "line";
      item.lineWidth = 2.5;
    } else if (serie.type === "bar") {
      item.pointStyle = "rect";
    } else {
      item.pointStyle = "circle";
    }
  });
  return items;
}

// igual que puntos pero deja los vacios para cortar la linea
function conVacios(fechas, valores) {
  const lista = [];
  for (let i = 0; i < fechas.length; i++) {
    lista.push({ x: anioDecimal(fechas[i]), y: valores[i] });
  }
  return lista;
}

function rango(listas) {
  let menor = 9999;
  let mayor = 0;
  listas.forEach(function (datos) {
    if (datos.length > 0) {
      menor = Math.min(menor, datos[0].x);
      mayor = Math.max(mayor, datos[datos.length - 1].x);
    }
  });
  return [Math.floor(menor), Math.ceil(mayor)];
}

function dispersion(nombre, datos, color) {
  return { type: "scatter", label: nombre, data: datos, backgroundColor: color, borderColor: color,
    pointRadius: 1.3, pointHoverRadius: 3 };
}

function linea(nombre, datos, color, punteada) {
  const serie = { type: "line", label: nombre, data: datos, borderColor: color, backgroundColor: color,
    pointRadius: 1.8, borderWidth: 1.6 };
  if (datos.length === 2) {
    serie.pointRadius = 0;
  }
  if (punteada) {
    serie.borderDash = [6, 4];
    serie.pointRadius = 0;
  }
  return serie;
}

function barrasLluvia(datos) {
  return { type: "bar", label: "Lluvia mensual de la cuenca", data: datos,
    backgroundColor: "rgba(68, 114, 196, 0.45)", barThickness: 4 };
}

// leyenda comun debajo de las graficas, como en las figuras del notebook
function leyendaComun(items) {
  const caja = document.createElement("div");
  caja.className = "leyenda-comun";
  let html = "";
  items.forEach(function (it) {
    html += "<span><i class='simbolo " + it[0] + "' style='--color:" + it[1] + "'></i>" + it[2] + "</span>";
  });
  caja.innerHTML = html;
  document.getElementById("graficas").appendChild(caja);
}
