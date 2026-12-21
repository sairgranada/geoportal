# baja la serie diaria de cada estacion del Nevada Geodetic Laboratory y la guarda para el geoportal
# con el modelo de tendencia y ciclos de cada componente
import csv
import io
import json
import math
import datetime
import urllib.request

import numpy as np

URL = "https://geodesy.unr.edu/gps_timeseries/IGS20/tenv3/IGS20/"
CARPETA = "../data/series/"

TESIS = "https://raw.githubusercontent.com/sairgranada/deformacion-insar-gnss-rio-suarez/main/"
INICIO_IMAGENES = "2022-03-14"
FIN_IMAGENES = "2025-12-31"
COMP = {"Este": "este", "Norte": "norte", "Vertical": "vertical"}

estaciones = json.load(open("../data/vector/estaciones.geojson"))["features"]
insar = json.load(open(CARPETA + "insar_sitios.json"))


# lee un csv de los resultados de los notebooks de la tesis
def leer_csv(ruta):
    texto = urllib.request.urlopen(TESIS + ruta).read().decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(texto)))


# distancia en km entre dos puntos
def distancia(lat1, lon1, lat2, lon2):
    a = math.radians(lat1)
    b = math.radians(lat2)
    d = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(d))


# linea suave como en el notebook 3: mediana movil y luego promedio de 3, cortada en huecos de mas de 30 dias
def suavizar(x, y, ventana):
    n = len(y)
    mediana = []
    for i in range(n):
        a = max(0, i - ventana // 2)
        b = min(n, i + ventana // 2 + 1)
        mediana.append(float(np.median(y[a:b])))
    suave = []
    for i in range(n):
        a = max(0, i - 1)
        b = min(n, i + 2)
        suave.append(round(sum(mediana[a:b]) / (b - a), 1))
    valores = []
    posiciones = []
    for i in range(n):
        if i > 0 and x[i] - x[i - 1] > 30 / 365.25:
            valores.append(None)
            posiciones.append(i)
        valores.append(suave[i])
        posiciones.append(i)
    return posiciones, valores


# recta de pendiente v con el intercepto de la mediana, como en el notebook 3
def recta(x, y, v):
    resto = [y[i] - v * (x[i] - x[0]) for i in range(len(x))]
    b = float(np.median(resto))
    return [round(b, 1), round(b + v * (x[-1] - x[0]), 1)]


# numero con dos decimales, o None si la celda esta vacia
def numero(texto):
    if texto == "" or texto == "nan":
        return None
    return round(float(texto), 2)


# velocidades del notebook 2 (SARI y MIDAS)
velocidades = {}
for f in leer_csv("03_resultados/gnss/velocidades_gnss.csv"):
    velocidades.setdefault(f["estacion"], {})[COMP[f["componente"]]] = [
        numero(f["velocidad"]), numero(f["error"]), numero(f["midas"]), numero(f["error_midas"])]

# angulos y velocidad relativa a OAMU de las estaciones de la validacion (notebook 3)
validacion = {}
for f in leer_csv("03_resultados/integracion/gnss_vs_insar_los.csv"):
    if f["Geometría"] == "Descendente":
        validacion[f["Estación"]] = f

# saltos que el modelo del notebook 2 dejo en cada componente
saltos = {}
for f in leer_csv("03_resultados/gnss/saltos_modelo_gnss.csv"):
    saltos.setdefault(f["estacion"], []).append([COMP[f["componente"]], float(f["t"]), float(f["amplitud_mm"])])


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
        fechas.append(fecha)
        este.append(float(c[7]) + float(c[8]))
        norte.append(float(c[9]) + float(c[10]))
        vertical.append(float(c[11]) + float(c[12]))

    # solo el registro que se uso en la tesis (los ultimos anios de cada estacion)
    ultimo = datetime.date.fromisoformat(fechas[-1])
    inicio = (ultimo - datetime.timedelta(days=p["anios"] * 365.25)).isoformat()
    quedan = []
    for i in range(len(fechas)):
        if fechas[i] >= inicio:
            quedan.append(i)
    fechas = [fechas[i] for i in quedan]
    este = [este[i] for i in quedan]
    norte = [norte[i] for i in quedan]
    vertical = [vertical[i] for i in quedan]

    # quita los dias con saltos raros (antena o mala solucion)
    # se usa 10 veces la desviacion absoluta mediana de cada componente
    raros = []
    for comp in [este, norte, vertical]:
        mediana = sorted(comp)[len(comp) // 2]
        desv = sorted([abs(v - mediana) for v in comp])[len(comp) // 2]
        malos = []
        for i in range(len(comp)):
            if abs(comp[i] - mediana) > 10 * desv:
                malos.append(i)
        raros.append(malos)
    quitar = set(raros[0] + raros[1] + raros[2])
    fechas = [fechas[i] for i in range(len(fechas)) if i not in quitar]
    este = [este[i] for i in range(len(este)) if i not in quitar]
    norte = [norte[i] for i in range(len(norte)) if i not in quitar]
    vertical = [vertical[i] for i in range(len(vertical)) if i not in quitar]

    # en mm desde el primer dia
    serie = {"fecha": fechas, "este": [], "norte": [], "vertical": []}
    for i in range(len(fechas)):
        serie["este"].append(round((este[i] - este[0]) * 1000, 1))
        serie["norte"].append(round((norte[i] - norte[0]) * 1000, 1))
        serie["vertical"].append(round((vertical[i] - vertical[0]) * 1000, 1))

    # modelo con tendencia y ciclos anual y semestral, como en el notebook 2
    # con menos de 100 dias no se pone
    if p["dias"] >= 100:
        x = []
        for f in fechas:
            x.append(anio_decimal(f))
        modelo = {"fecha": []}
        for comp in ["este", "norte", "vertical"]:
            filas = []
            for t in x:
                w = 2 * math.pi * t
                filas.append([1, t - x[0], math.sin(w), math.cos(w), math.sin(2 * w), math.cos(2 * w)])
            coef = np.linalg.lstsq(np.array(filas), np.array(serie[comp]), rcond=None)[0]
            ajuste = np.array(filas) @ coef
            modelo["v_" + comp] = round(float(coef[1]), 1)
            valores = []
            fechas_modelo = []
            for i in range(0, len(x), 3):
                # se corta la linea donde faltan datos
                if i > 0 and x[i] - x[i - 3] > 60 / 365:
                    valores.append(None)
                    fechas_modelo.append(fechas[i])
                valores.append(round(float(ajuste[i]), 1))
                fechas_modelo.append(fechas[i])
            modelo[comp] = valores
            modelo["fecha"] = fechas_modelo
        serie["modelo"] = modelo

    if nombre in velocidades:
        serie["velocidad"] = velocidades[nombre]

    # sismos dentro del radio de influencia del NGL, como en el notebook 2
    lat = e["geometry"]["coordinates"][1]
    lon = e["geometry"]["coordinates"][0]
    serie["sismos"] = []
    try:
        catalogo = leer_csv("01_datos/gnss/sismos_usgs_" + nombre + ".csv")
    except OSError:
        catalogo = []
    for f in catalogo:
        if f["mag"] == "" or f["time"][:10] < fechas[0] or f["time"][:10] > fechas[-1]:
            continue
        mag = float(f["mag"])
        dist = distancia(lat, lon, float(f["latitude"]), float(f["longitude"]))
        if mag >= 5.0 and dist <= 10 ** (0.5 * mag - 0.79):
            serie["sismos"].append({"fecha": f["time"][:10], "mag": mag, "dist": round(dist), "lugar": f["place"]})

    # serie en la linea de vista para las estaciones de la validacion (figura de InSAR y GNSS del notebook 3)
    if nombre in validacion and nombre in insar and nombre != "OAMU":
        val = validacion[nombre]
        inc = math.radians(float(val["Incidencia (°)"]))
        az = math.radians(float(val["Azimut (°)"]))
        los = {}
        # InSAR del sitio hasta diciembre de 2025
        s_in = insar[nombre]["descendente"]
        xi = []
        yi = []
        fi = []
        for f, v in zip(s_in["fecha"], s_in["mm"]):
            if v is not None and f <= FIN_IMAGENES:
                fi.append(f)
                xi.append(anio_decimal(f))
                yi.append(v)
        vi = float(np.polyfit(xi, yi, 1)[0])
        pos, suave = suavizar(xi, yi, 5)
        los["insar"] = {"fecha": fi, "mm": yi, "fecha_suave": [fi[k] for k in pos], "suave": suave,
                        "v": round(vi, 1), "recta": recta(xi, yi, vi)}
        # GNSS proyectado a la linea de vista, sin los saltos del modelo y en cero al inicio
        inicio = (datetime.date.fromisoformat(fi[0]) - datetime.timedelta(days=15)).isoformat()
        fin = (datetime.date.fromisoformat(fi[-1]) + datetime.timedelta(days=15)).isoformat()
        xg = []
        yg = []
        fg = []
        for i in range(len(fechas)):
            if inicio <= fechas[i] <= fin:
                t = anio_decimal(fechas[i])
                comp = {"este": serie["este"][i], "norte": serie["norte"][i], "vertical": serie["vertical"][i]}
                for c, ts, amp in saltos.get(nombre, []):
                    if t >= ts:
                        comp[c] -= amp
                d = (-comp["este"] * math.sin(inc) * math.sin(az) + comp["norte"] * math.sin(inc) * math.cos(az)
                     + comp["vertical"] * math.cos(inc))
                fg.append(fechas[i])
                xg.append(t)
                yg.append(d)
        if len(yg) >= 20:
            primero = float(np.median(yg[:10]))
            yg = [round(v - primero, 1) for v in yg]
            vg = float(val["GNSS relativo a OAMU (mm/año)"])
            pos, med = suavizar(xg, yg, 15)
            los["gnss"] = {"fecha": fg, "mm": yg, "fecha_suave": [fg[k] for k in pos], "suave": med,
                           "v": round(vg, 1), "recta": recta(xg, yg, vg)}
        serie["los"] = los

    json.dump(serie, open(CARPETA + "gnss_" + nombre + ".json", "w"), separators=(",", ":"))
    print(nombre, len(fechas), "dias,", len(quitar), "quitados")
