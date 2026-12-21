# cuadros de las planchas IGAC 1:100 000 que tocan la cuenca (30' de longitud por 20' de latitud)
import json

# plancha, nombre, esquina suroeste (lon, lat)
PLANCHAS = [
    [120, "Zapatoca", -73.5, 6 + 40 / 60],
    [135, "San Gil", -73.5, 6 + 20 / 60],
    [150, "Cimitarra", -74.0, 6.0],
    [151, "Charalá", -73.5, 6.0],
    [170, "Vélez", -74.0, 5 + 40 / 60],
    [171, "Duitama", -73.5, 5 + 40 / 60],
    [190, "Chiquinquirá", -74.0, 5 + 20 / 60],
    [191, "Tunja", -73.5, 5 + 20 / 60],
]

cuadros = []
for numero, nombre, lon, lat in PLANCHAS:
    lon2 = lon + 0.5
    lat2 = lat + 1 / 3
    archivo = "anexos/Apendice_D/Plancha_" + str(numero) + "_" + nombre.replace(" ", "_") + ".pdf"
    cuadros.append({
        "type": "Feature",
        "properties": {"plancha": numero, "nombre": nombre, "pdf": archivo},
        "geometry": {"type": "Polygon", "coordinates": [[[lon, lat], [lon2, lat], [lon2, lat2], [lon, lat2], [lon, lat]]]}
    })

json.dump({"type": "FeatureCollection", "features": cuadros}, open("../data/vector/planchas.geojson", "w"), ensure_ascii=False)
print(len(cuadros), "planchas")
