// carga inicial de los datos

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
  // en celular el panel arranca cerrado para ver el mapa
  if (esCelular()) {
    document.getElementById("panel").classList.add("cerrado");
  }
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
