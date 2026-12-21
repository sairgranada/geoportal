// listas, busqueda, barra lateral y apendices

// para buscar sin importar tildes ni mayusculas
function sinTildes(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function tarjetaZona(lista, zona, detalle, valor) {
  const tarjeta = document.createElement("div");
  tarjeta.className = "tarjeta";
  tarjeta.dataset.texto = sinTildes(zona + " " + detalle);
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
  cabeceras.forEach(function (c) {
    opciones.innerHTML += "<option value='" + c.properties.nombre + "'>";
  });
}

document.getElementById("filtroZonas").addEventListener("input", function () {
  const filtro = sinTildes(this.value);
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
  cabeceras.forEach(function (c) {
    if (sinTildes(c.properties.nombre) === sinTildes(texto)) {
      mapa.setView([c.geometry.coordinates[1], c.geometry.coordinates[0]], 13);
    }
  });
});

const titulos = { capas: "Capas", leyenda: "Leyenda", zonas: "Zonas de deformación", estaciones: "Estaciones GNSS",
  documento: "Apéndices del documento", info: "Acerca del geovisor" };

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

// archivos que se suben a la carpeta anexos, cada subcarpeta es un apendice
const APENDICES = {
  Apendice_B: "Apéndice B. Mapa de velocidad InSAR y zonas críticas de deformación",
  Apendice_D: "Apéndice D. Planchas a escala 1:100 000 de la deformación superficial"
};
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
      // las fichas se abren desde cada zona y cada estacion
      if (a.name.indexOf("README") === 0 || a.name === "fichas") {
        return;
      }
      if (a.type === "dir") {
        const grupo = document.createElement("div");
        let titulo = a.name.replace(/_/g, " ");
        if (APENDICES[a.name]) {
          titulo = APENDICES[a.name];
        }
        grupo.innerHTML = "<h4>" + titulo + "</h4>";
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
