# series InSAR para el geovisor: cubo por punto y serie de cada zona
# correr al final del notebook 01, en el mismo kernel
import json
import shutil
import urllib.request

SALIDA = RESULTADOS_DIR / "geoportal"
PASO = 0.002  # grados, unos 220 m
BLOQUE = 64

if SALIDA.exists():
    shutil.rmtree(SALIDA)
(SALIDA / "cubo").mkdir(parents=True)
(SALIDA / "series" / "zonas").mkdir(parents=True)

url = "https://sairgranada.github.io/geoportal/data/vector/zonas.geojson"
zonas = gpd.read_file(urllib.request.urlopen(url))
nombres = sorted(zonas["zona"].unique())
series_zonas = {}

oeste, sur, este, norte = gdf_area.to_crs(4326).total_bounds
ancho = int(np.ceil((este - oeste) / PASO))
alto = int(np.ceil((norte - sur) / PASO))
grilla = from_origin(oeste, norte, PASO, PASO)

stacks = []
for job in JOBS:
    if not (MINTPY_ROOT / job / "velocity.h5").exists():
        continue
    archivo = serie_final(MINTPY_ROOT / job)
    confiable = mascara_stack(job)
    referencia = serie_referencia(job)
    with h5py.File(archivo, "r") as f:
        attrs = {}
        for k, v in f.attrs.items():
            if isinstance(v, bytes):
                attrs[k] = v.decode()
            else:
                attrs[k] = str(v)
        fechas = fechas_h5(f["date"][()])
        fechas = [str(d)[:4] + "-" + str(d)[4:6] + "-" + str(d)[6:8] for d in fechas]
        transform, epsg = georef(attrs)

        # etiqueta de zona en cada pixel del stack
        etiquetas = np.zeros(confiable.shape, dtype=np.int32)
        for i, nombre in enumerate(nombres):
            geom = zonas[zonas["zona"] == nombre].to_crs(epsg).geometry
            dentro = ~geometry_mask(geom, out_shape=confiable.shape, transform=transform)
            etiquetas[dentro & confiable] = i + 1
        n_px = np.bincount(etiquetas.ravel(), minlength=len(nombres) + 1)

        n = len(fechas)
        cubo = np.full((n, alto, ancho), -32768, dtype=np.int16)
        medias = np.zeros((n, len(nombres) + 1))
        primera = None
        for k in range(n):
            capa = np.where(confiable, f["timeseries"][k] * 1000 - referencia[k], np.nan)
            if primera is None:
                primera = capa.copy()
            capa = capa - primera
            # promedio por zona
            valido = np.isfinite(capa) & (etiquetas > 0)
            suma = np.bincount(etiquetas[valido], weights=capa[valido], minlength=len(nombres) + 1)
            cuenta = np.bincount(etiquetas[valido], minlength=len(nombres) + 1)
            medias[k] = suma / np.maximum(cuenta, 1)
            # capa en grados
            destino = np.full((alto, ancho), np.nan, dtype=np.float32)
            reproject(capa.astype(np.float32), destino, src_transform=transform, src_crs=f"EPSG:{epsg}",
                      dst_transform=grilla, dst_crs=4326, resampling=Resampling.average,
                      src_nodata=np.nan, dst_nodata=np.nan)
            cubo[k] = np.where(np.isfinite(destino), np.round(destino * 10), -32768)

    # bloques del cubo
    carpeta = SALIDA / "cubo" / job
    carpeta.mkdir()
    bloques = 0
    for fila in range(0, alto, BLOQUE):
        for col in range(0, ancho, BLOQUE):
            parte = np.full((n, BLOQUE, BLOQUE), -32768, dtype=np.int16)
            trozo = cubo[:, fila:fila + BLOQUE, col:col + BLOQUE]
            parte[:, :trozo.shape[1], :trozo.shape[2]] = trozo
            if (parte != -32768).any():
                parte.tofile(carpeta / f"b_{fila // BLOQUE}_{col // BLOQUE}.bin")
                bloques += 1
    meta = {"fechas": fechas, "oeste": oeste, "norte": norte, "paso": PASO,
            "ancho": ancho, "alto": alto, "bloque": BLOQUE, "escala": 10}
    json.dump(meta, open(carpeta / "meta.json", "w"))
    stacks.append(job)

    for i, nombre in enumerate(nombres):
        if n_px[i + 1] >= 3:
            serie = {"fecha": fechas, "mm": [round(float(v), 1) for v in medias[:, i + 1]]}
            series_zonas.setdefault(nombre, {})[job] = serie
    print(job, n, "fechas,", bloques, "bloques")

json.dump(stacks, open(SALIDA / "cubo" / "stacks.json", "w"))
for nombre, serie in series_zonas.items():
    json.dump(serie, open(SALIDA / "series" / "zonas" / f"{nombre}.json", "w"))
print(len(series_zonas), "zonas con serie")

shutil.make_archive(str(RESULTADOS_DIR / "geoportal_insar"), "zip", SALIDA)
print("listo:", RESULTADOS_DIR / "geoportal_insar.zip")
