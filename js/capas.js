// capas del geoportal agrupadas por tema

const PALETA_VELOCIDAD = ["#B2001A", "#FF0000", "#FF8C00", "#FFFF00", "#33CC33", "#00CCFF", "#0050FF", "#000096"];
const NOTA_INSAR = "Elaborado con imágenes de Copernicus Sentinel-1 (2022-2026), procesadas en HyP3 (Hogenson et al., 2026) y MintPy (Yunjun et al., 2019).";
const CLASES_AMENAZA = [["#38A800", "Baja"], ["#FFFF00", "Media"], ["#FF8C00", "Alta"], ["#E60000", "Muy alta"]];

const COLOR_VERIFICACION = {
  "Aprobada": "#7f0000",
  "Aprobada sin evidencia visual": "#e34a33",
  "Dudosa": "#fdbb84",
  "Descartada": "#9e9e9e"
};

const COLOR_SIMMA = {
  "Deslizamiento": "#d7301f",
  "Caida": "#6a51a3",
  "Reptación": "#fd8d3c",
  "Flujo": "#2171b5",
  "Otros": "#636363"
};

const GRUPOS = [
  {
    nombre: "Zonas de deformación activa",
    capas: [
      { id: "cuenca", nombre: "Cuenca media y baja del río Suárez", tipo: "vector", desc: "Área de estudio", inicial: true,
        leyenda: { tipo: "linea", color: "#000000" }, nota: "CAR (2021)." },
      { id: "criticas", nombre: "Zonas críticas del documento", tipo: "zonas", inicial: true,
        desc: "Las 36 zonas priorizadas por velocidad, calidad de la serie y amenaza",
        leyenda: { tipo: "clases", clases: [["borde", "Zona crítica"]] },
        nota: "Priorizadas por velocidad local, calidad de la serie, amenaza y elementos expuestos." },
      { id: "zonas", nombre: "Todas las zonas", tipo: "zonas", inicial: true,
        desc: "Las 414 zonas con velocidad local mayor a 20 mm/año, cada una con su ficha",
        leyenda: { tipo: "clases", clases: [[COLOR_VERIFICACION["Aprobada"], "Aprobada"], [COLOR_VERIFICACION["Aprobada sin evidencia visual"], "Aprobada sin evidencia visual"],
          [COLOR_VERIFICACION["Dudosa"], "Dudosa"], [COLOR_VERIFICACION["Descartada"], "Descartada"]] },
        nota: "Umbral de 20 mm/año sobre la velocidad local (Barra et al., 2017) y verificación visual en imágenes." }
    ]
  },
  {
    nombre: "Planchas de deformación superficial",
    capas: [
      { id: "planchas", nombre: "Planchas a escala 1:100 000 (Apéndice D)", tipo: "planchas", desc: "Clic en un cuadro para abrir la plancha de deformación superficial",
        leyenda: { tipo: "linea", color: "#5b7f12" },
        nota: "Planchas de la deformación superficial sobre el corte de planchas 1:100 000 del IGAC que cubre la cuenca (Apéndice D)." }
    ]
  },
  {
    nombre: "Deformación InSAR",
    capas: [
      { id: "vel_desc", nombre: "Velocidad LOS descendente", tipo: "raster", desc: "Velocidad media en la línea de vista, órbita 69, 2022 a 2026", escala: 10, unidad: "mm/año", inicial: true,
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 }, nota: NOTA_INSAR },
      { id: "std_desc", nombre: "Incertidumbre de la velocidad", tipo: "raster", desc: "Error estándar de la velocidad descendente", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: ["#ffffcc", "#fd8d3c", "#800026"], min: 0, max: 10 }, nota: NOTA_INSAR },
      { id: "local_desc", nombre: "Velocidad local descendente", tipo: "raster", desc: "Velocidad sin la componente regional, base para delimitar las zonas", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Velocidad LOS menos la componente regional. " + NOTA_INSAR },
      { id: "local_asc", nombre: "Velocidad local ascendente", tipo: "raster", desc: "Velocidad local de la órbita 77, solo 24 fechas", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Geometría de apoyo, 24 fechas desde mayo de 2025. " + NOTA_INSAR },
      { id: "este", nombre: "Componente este", tipo: "raster", desc: "Movimiento este y oeste de las dos geometrías combinadas", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Descomposición de las dos geometrías; positivo hacia el este. " + NOTA_INSAR },
      { id: "vertical", nombre: "Componente vertical", tipo: "raster", desc: "Movimiento vertical de las dos geometrías combinadas", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Descomposición de las dos geometrías; positivo hacia arriba. " + NOTA_INSAR }
    ]
  },
  {
    nombre: "GNSS",
    capas: [
      { id: "estaciones", nombre: "Estaciones GNSS", tipo: "estaciones", desc: "12 estaciones de operación continua; clic para su serie", inicial: true,
        leyenda: { tipo: "estaciones" },
        nota: "Elaborado con datos del Nevada Geodetic Laboratory (2026), siguiendo a SARI (Santamaría-Gómez, 2019)." },
      { id: "flechas", nombre: "Velocidad horizontal respecto a la placa", tipo: "flechas", desc: "Velocidad horizontal de las estaciones con registro largo",
        leyenda: { tipo: "flecha" },
        nota: "Placa Suramericana en ITRF2020-PMM (Altamimi et al., 2023). Con menos de 2,5 años de registro la velocidad es indicativa (Blewitt y Lavallée, 2002); FLRN y PAT4 no se muestran." }
    ]
  },
  {
    nombre: "Amenaza y movimientos en masa",
    capas: [
      { id: "simma", nombre: "Movimientos en masa del SIMMA", tipo: "simma", desc: "Movimientos en masa inventariados por el SGC",
        leyenda: { tipo: "puntos", clases: Object.entries(COLOR_SIMMA) },
        nota: "Servicio Geológico Colombiano (2026)." },
      { id: "amenaza", nombre: "Amenaza por movimientos en masa", tipo: "raster", desc: "Zonificación de amenaza del SGC a escala 1:100 000", escala: 1, unidad: "",
        clases: ["", "Baja", "Media", "Alta", "Muy alta"],
        leyenda: { tipo: "clases", clases: CLASES_AMENAZA },
        nota: "Escala 1:100 000 (Servicio Geológico Colombiano, 2017)." },
      { id: "suscep", nombre: "Susceptibilidad por razón de frecuencia", tipo: "raster", desc: "Susceptibilidad calculada con las zonas de deformación", escala: 1, unidad: "",
        clases: ["", "Baja", "Media", "Alta", "Muy alta"],
        leyenda: { tipo: "clases", clases: CLASES_AMENAZA },
        nota: "Razón de frecuencia (Lee y Pradhan, 2007) con las zonas de deformación activa." }
    ]
  },
  {
    nombre: "Geología y sismicidad",
    capas: [
      { id: "geologia", nombre: "Unidades geológicas", tipo: "geologia", desc: "Geología 1:25.000 del POMCA del río Medio y Bajo Suárez",
        leyenda: { tipo: "clases", clases: [["#FEF2E0", "Qal aluvión"], ["#FEF2E0", "Qfl depósito fluviotorrencial"], ["#FEF2E0", "Qt terraza aluvial"], ["#FFF2AE", "Qa abanico aluvial"], ["#FFF2AE", "Qc depósito coluvial"], ["#FFF2AE", "Qtr travertino"], ["#FDB46C", "E2r Formación Regadera"], ["#FDA75F", "E1b Formación Bogotá"], ["#FDA75F", "E1c Formación Cacho"], ["#F2FA8C", "KTg Formación Guaduas"], ["#E6F47F", "Kg1 Formación Labor y Tierna"], ["#E6F47F", "Kg2 Formación Plaeners"], ["#CCE968", "Kscn Formación Conejo"], ["#BFE35D", "Kss Formación Simijaca"], ["#BFE35D", "Ksf Formación Frontera"], ["#B3DE53", "Ksch Formación Churuvita"], ["#CCEA97", "Kis Formación Simití"], ["#BFE48A", "Kit Formación Tablazo"], ["#B3DF7F", "Kip Formación Paja"], ["#A6D975", "Kir Formación Rosablanca"], ["#99D36A", "Kiri Formación Ritoque"], ["#99D36A", "Kic Formación Cumbre"], ["#8CCD60", "Kita Formación Tambor"], ["#B3E3EE", "Jar Formación Arcabuco"], ["#B3E3EE", "Jg Formación Girón"], ["#80CFD8", "Jru Formación Rusia"], ["#80CFD8", "Jlm Formación Montebel"], ["#BD8CC3", "TrJp Formación Palermo"]] },
        nota: "POMCA del río Medio y Bajo Suárez (CAR, 2018), con los colores de la escala cronoestratigráfica que usa el Servicio Geológico Colombiano." },
      { id: "fallas", nombre: "Fallas", tipo: "fallas", desc: "Trazos de falla del SGC",
        leyenda: { tipo: "linea", color: "#b30000" },
        nota: "Servicio Geológico Colombiano (2023)." },
      { id: "sismos", nombre: "Sismos de magnitud 4,5 o más", tipo: "sismos", desc: "Sismos de magnitud 4,5 o más a menos de 200 km",
        leyenda: { tipo: "sismo" },
        nota: "A menos de 200 km, catálogo ANSS (U.S. Geological Survey, 2017)." }
    ]
  },
  {
    nombre: "Terreno",
    capas: [
      { id: "pendiente", nombre: "Pendiente", tipo: "raster", escala: 10, unidad: "°",
        desc: "Pendiente del terreno calculada del Copernicus DEM a 80 m",
        leyenda: { tipo: "rampa", colores: ["#ffffcc", "#fed976", "#fd8d3c", "#e31a1c", "#800026"], min: 0, max: 45 },
        nota: "Calculada del Copernicus DEM (European Space Agency, 2024)." },
      { id: "aspecto", nombre: "Orientación de las laderas", tipo: "raster", escala: 1, unidad: "°",
        desc: "Hacia dónde mira cada ladera, en grados desde el norte",
        leyenda: { tipo: "clases", clases: [["#e41a1c", "N"], ["#ff7f00", "NE"], ["#ffd92f", "E"], ["#4daf4a", "SE"],
          ["#1b9e77", "S"], ["#377eb8", "SW"], ["#984ea3", "W"], ["#f781bf", "NW"]] },
        nota: "Calculada del Copernicus DEM (European Space Agency, 2024)." },
      { id: "elevacion", nombre: "Elevación", tipo: "raster", escala: 1, unidad: "m s. n. m.",
        desc: "Altura del terreno del Copernicus DEM",
        leyenda: { tipo: "rampa", colores: ["#5aa05a", "#b5d38b", "#f4e7a1", "#d9a066", "#a0623a", "#e8e0d8"], min: 200, max: 3600 },
        nota: "Copernicus DEM (European Space Agency, 2024)." }
    ]
  },
  {
    nombre: "Calidad del radar",
    capas: [
      { id: "coherencia", nombre: "Coherencia temporal", tipo: "raster", escala: 100, unidad: "",
        desc: "Qué tan confiable es la serie de cada píxel, de 0 a 1",
        leyenda: { tipo: "rampa", colores: ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"], min: 0, max: 1 },
        nota: "Geometría descendente. " + NOTA_INSAR },
      { id: "distorsion_desc", nombre: "Distorsión geométrica descendente", tipo: "raster", escala: 1, unidad: "",
        desc: "Escorzo, inversión y sombra por el relieve en la órbita 69",
        clases: ["Favorable", "Escorzo", "Inversión (layover)", "Sombra"],
        leyenda: { tipo: "clases", clases: [["#F2F2F2", "Favorable"], ["#FFC000", "Escorzo"], ["#C00000", "Inversión (layover)"], ["#4472C4", "Sombra"]] },
        nota: "Clasificación de Notti et al. (2014)." },
      { id: "distorsion_asce", nombre: "Distorsión geométrica ascendente", tipo: "raster", escala: 1, unidad: "",
        desc: "Escorzo, inversión y sombra por el relieve en la órbita 77",
        clases: ["Favorable", "Escorzo", "Inversión (layover)", "Sombra"],
        leyenda: { tipo: "clases", clases: [["#F2F2F2", "Favorable"], ["#FFC000", "Escorzo"], ["#C00000", "Inversión (layover)"], ["#4472C4", "Sombra"]] },
        nota: "Clasificación de Notti et al. (2014)." },
      { id: "sensib_desc", nombre: "Sensibilidad descendente", tipo: "raster", escala: 1, unidad: "",
        desc: "Cuánto del movimiento ladera abajo alcanza a ver la órbita 69",
        clases: ["Sin dato", "Baja", "Media", "Alta"],
        leyenda: { tipo: "clases", clases: [["#BFBFBF", "Sin dato"], ["#C00000", "Baja, |C| < 0,3"], ["#FFC000", "Media, 0,3 a 0,6"], ["#4472C4", "Alta, |C| ≥ 0,6"]] },
        nota: "Índice C de Notti et al. (2014)." },
      { id: "sensib_asce", nombre: "Sensibilidad ascendente", tipo: "raster", escala: 1, unidad: "",
        desc: "Cuánto del movimiento ladera abajo alcanza a ver la órbita 77",
        clases: ["Sin dato", "Baja", "Media", "Alta"],
        leyenda: { tipo: "clases", clases: [["#BFBFBF", "Sin dato"], ["#C00000", "Baja, |C| < 0,3"], ["#FFC000", "Media, 0,3 a 0,6"], ["#4472C4", "Alta, |C| ≥ 0,6"]] },
        nota: "Índice C de Notti et al. (2014)." }
    ]
  },
  {
    nombre: "Condicionantes y clima",
    capas: [
      { id: "cobertura", nombre: "Cobertura de la tierra", tipo: "imagen", desc: "Cobertura de la tierra de ESA WorldCover",
        leyenda: { tipo: "clases", clases: [["#006400", "Bosque"], ["#ffbb22", "Arbustos"], ["#ffff4c", "Herbazal y pastos"],
          ["#f096ff", "Cultivos"], ["#fa0000", "Construido"], ["#b4b4b4", "Suelo desnudo"], ["#0064c8", "Agua"], ["#0096a0", "Humedal"]] },
        nota: "ESA WorldCover 10 m 2021 (Zanaga et al., 2022)." },
      { id: "lluvia", nombre: "Lluvia media anual 2023 a 2025", tipo: "raster", desc: "Lluvia media anual de CHIRPS", escala: 1, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: ["#f7fbff", "#6baed6", "#08306b"], min: 700, max: 4200 },
        nota: "Elaborado con datos de CHIRPS (Funk et al., 2015)." }
    ]
  }
];
