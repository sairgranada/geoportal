# baja la serie diaria de cada estacion del Nevada Geodetic Laboratory y la guarda para el geoportal
# la recta de velocidad se calcula aqui con la velocidad de SARI de cada estacion
import json
import datetime
import urllib.request

URL = "https://geodesy.unr.edu/gps_timeseries/IGS20/tenv3/IGS20/"
CARPETA = "../data/series/"
INICIO = "2022-03-01"  # desde las primeras imagenes Sentinel-1

estaciones = json.load(open("../data/vector/estaciones.geojson"))["features"]


# fecha 2024-03-15 a año decimal
def anio_decimal(fecha):
    d = datetime.date.fromisoformat(fecha)
    inicio = datetime.date(d.year, 1, 1)
    fin = datetime.date(d.year + 1, 1, 1)
    return d.year + (d - inicio).days / (fin - inicio).days


for e in estaciones:
    p = e["properties"]
    nombre = p["nombre"]
    texto = urllib.request.urlopen(URL + nombre + ".tenv3").read().decode()
    lineas = texto.splitlines()[1:]

    fechas = []
    este = []
    norte = []
    vertical = []
    for linea in lineas:
        c = linea.split()
        fecha = datetime.datetime.strptime(c[1], "%y%b%d").strftime("%Y-%m-%d")
        if fecha < INICIO:
            continue
        fechas.append(fecha)
        este.append(float(c[7]) + float(c[8]))
        norte.append(float(c[9]) + float(c[10]))
        vertical.append(float(c[11]) + float(c[12]))

    # en mm desde el primer dia
    serie = {"fecha": fechas, "este": [], "norte": [], "vertical": []}
    for i in range(len(fechas)):
        serie["este"].append(round((este[i] - este[0]) * 1000, 1))
        serie["norte"].append(round((norte[i] - norte[0]) * 1000, 1))
        serie["vertical"].append(round((vertical[i] - vertical[0]) * 1000, 1))

    # recta con la velocidad de SARI que pasa por el centro de los datos
    # con menos de 100 dias no se pone
    if p["dias"] >= 100:
        x = []
        for f in fechas:
            x.append(anio_decimal(f))
        mx = sum(x) / len(x)
        recta = {"fecha": [fechas[0], fechas[-1]]}
        for comp in ["este", "norte", "vertical"]:
            my = sum(serie[comp]) / len(serie[comp])
            y0 = my + p[comp] * (x[0] - mx)
            y1 = my + p[comp] * (x[-1] - mx)
            recta[comp] = [round(y0, 1), round(y1, 1)]
        serie["recta"] = recta

    json.dump(serie, open(CARPETA + "gnss_" + nombre + ".json", "w"), separators=(",", ":"))
    print(nombre, len(fechas), "dias")
