// lista de capas del geoportal, agrupadas por tema

const PALETA_VELOCIDAD = ["#B2001A", "#FF0000", "#FF8C00", "#FFFF00", "#33CC33", "#00CCFF", "#0050FF", "#000096"];

const NOTA_INSAR = "Elaborado con imágenes de Copernicus Sentinel-1 (2022-2026), procesadas en HyP3 (Hogenson et al., 2026) y MintPy (Yunjun et al., 2019).";

const GRUPOS = [
  {
    nombre: "Deformación InSAR",
    capas: [
      { id: "vel_desc", nombre: "Velocidad LOS descendente", tipo: "raster", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 }, nota: NOTA_INSAR, inicial: true },
      { id: "std_desc", nombre: "Incertidumbre de la velocidad", tipo: "raster", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: ["#ffffcc", "#fd8d3c", "#800026"], min: 0, max: 10 }, nota: NOTA_INSAR },
      { id: "local_desc", nombre: "Velocidad local descendente", tipo: "raster", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Velocidad LOS menos la componente regional. " + NOTA_INSAR },
      { id: "local_asc", nombre: "Velocidad local ascendente", tipo: "raster", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Geometría de apoyo, 24 fechas desde mayo de 2025. " + NOTA_INSAR },
      { id: "este", nombre: "Componente este", tipo: "raster", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Descomposición de las dos geometrías; positivo hacia el este. " + NOTA_INSAR },
      { id: "vertical", nombre: "Componente vertical", tipo: "raster", escala: 10, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: PALETA_VELOCIDAD, min: -40, max: 40 },
        nota: "Descomposición de las dos geometrías; positivo hacia arriba. " + NOTA_INSAR }
    ]
  },
  {
    nombre: "GNSS",
    capas: [
      { id: "estaciones", nombre: "Estaciones GNSS", tipo: "estaciones", inicial: true,
        leyenda: { tipo: "simbolo" },
        nota: "Elaborado con datos del Nevada Geodetic Laboratory (2026), siguiendo a SARI (Santamaría-Gómez, 2019)." },
      { id: "flechas", nombre: "Velocidad horizontal respecto a la placa", tipo: "flechas",
        leyenda: { tipo: "flecha" },
        nota: "Placa Suramericana en ITRF2020-PMM (Altamimi et al., 2023). Solo estaciones con más de 2,5 años de registro." }
    ]
  },
  {
    nombre: "Susceptibilidad y condicionantes",
    capas: [
      { id: "suscep", nombre: "Susceptibilidad a movimientos en masa", tipo: "raster", escala: 1, unidad: "",
        leyenda: { tipo: "clases", clases: [["#38A800", "Baja"], ["#FFFF00", "Media"], ["#FF8C00", "Alta"], ["#E60000", "Muy alta"]] },
        nota: "Razón de frecuencia (Lee y Pradhan, 2007) con las zonas de deformación activa (Barra et al., 2017)." },
      { id: "cobertura", nombre: "Cobertura de la tierra", tipo: "imagen",
        leyenda: { tipo: "clases", clases: [["#006400", "Bosque"], ["#ffbb22", "Arbustos"], ["#ffff4c", "Herbazal y pastos"],
          ["#f096ff", "Cultivos"], ["#fa0000", "Construido"], ["#b4b4b4", "Suelo desnudo"], ["#0064c8", "Agua"], ["#0096a0", "Humedal"]] },
        nota: "ESA WorldCover 10 m 2021 (Zanaga et al., 2022)." }
    ]
  },
  {
    nombre: "Clima",
    capas: [
      { id: "lluvia", nombre: "Lluvia media anual 2023 a 2025", tipo: "raster", escala: 1, unidad: "mm/año",
        leyenda: { tipo: "rampa", colores: ["#f7fbff", "#6baed6", "#08306b"], min: 700, max: 4200 },
        nota: "Elaborado con datos de CHIRPS (Funk et al., 2015)." }
    ]
  },
  {
    nombre: "Cartografía base",
    capas: [
      { id: "cuenca", nombre: "Cuenca media y baja del río Suárez", tipo: "vector", inicial: true,
        leyenda: { tipo: "linea", color: "#000000" }, nota: "CAR (2021)." },
      { id: "drenajes", nombre: "Drenajes", tipo: "vector", inicial: true,
        leyenda: { tipo: "linea", color: "#3a86c8" }, nota: "" },
      { id: "cabeceras", nombre: "Cabeceras municipales", tipo: "vector", inicial: true,
        leyenda: { tipo: "punto" }, nota: "GeoNames (2026)." },
      { id: "departamentos", nombre: "Límite departamental", tipo: "vector", inicial: true,
        leyenda: { tipo: "linea", color: "#8c6bb1" }, nota: "Natural Earth (2022)." },
      { id: "sombras", nombre: "Relieve sombreado", tipo: "imagen", inicial: true,
        leyenda: { tipo: "ninguna" }, nota: "Copernicus GLO-90 (European Space Agency, 2024)." }
    ]
  }
];
