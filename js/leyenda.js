// panel de capas, leyenda y orden de las capas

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
