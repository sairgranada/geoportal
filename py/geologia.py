# geologia 1:25 000 del POMCA del rio Suarez (CAR, 2018) con los colores de la carta cronoestratigrafica
# entra el geojson que se saco de la geodatabase del POMCA en el notebook 4
import json

ENTRADA = "../../Tesis_InSAR_Rio_Suarez/03_resultados/geologia_pomca.geojson"

NOMBRE = {
    "E1b": "Formación Bogotá",
    "E1c": "Formación Cacho",
    "E2r": "Formación Regadera",
    "Jar": "Formación Arcabuco",
    "Jg": "Formación Girón",
    "Jlm": "Formación Montebel",
    "Jru": "Formación Rusia",
    "KTg": "Formación Guaduas",
    "Kg1": "Formación Labor y Tierna",
    "Kg2": "Formación Plaeners",
    "Kic": "Formación Cumbre",
    "Kip": "Formación Paja",
    "Kir": "Formación Rosablanca",
    "Kiri": "Formación Ritoque",
    "Kis": "Formación Simití",
    "Kit": "Formación Tablazo",
    "Kita": "Formación Tambor",
    "Ksch": "Formación Churuvita",
    "Kscn": "Formación Conejo",
    "Ksf": "Formación Frontera",
    "Kss": "Formación Simijaca",
    "Qa": "abanico aluvial",
    "Qal": "aluvión",
    "Qc": "depósito coluvial",
    "Qfl": "depósito fluviotorrencial",
    "Qt": "terraza aluvial",
    "Qtr": "travertino",
    "TrJp": "Formación Palermo",
}

ROCA = {
    "E1b": "areniscas cuarzosas con lodolitas",
    "E1c": "areniscas cuarzosas de grano grueso",
    "E2r": "areniscas friables con arcillolitas",
    "Jar": "areniscas cuarzosas con niveles de lodolitas rojizas",
    "Jg": "areniscas conglomeráticas y conglomerados",
    "Jlm": "arcillas laminadas rojizas y areniscas arcillosas",
    "Jru": "conglomerados, areniscas conglomeráticas y lodolitas",
    "KTg": "lodolitas negras con areniscas y mantos de carbón",
    "Kg1": "lodolitas negras con intercalaciones de areniscas cuarzosas",
    "Kg2": "chert, shales y arcillas caoliníticas con areniscas",
    "Kic": "areniscas cuarzosas en la base y shales negros hacia el tope",
    "Kip": "areniscas cuarzosas intercaladas con shales negros",
    "Kir": "calizas y arcillolitas calcáreas con lutitas negras",
    "Kiri": "limolitas arenosas y lutitas con areniscas delgadas",
    "Kis": "shales negros con intercalaciones de areniscas cuarzosas y calizas arenosas",
    "Kit": "calizas, shales negros y areniscas cuarzosas",
    "Kita": "areniscas cuarzosas con intercalaciones de limolitas",
    "Ksch": "areniscas cuarzosas, shales negros y calizas",
    "Kscn": "shales grises oscuros intercalados con areniscas cuarzosas",
    "Ksf": "limolitas silíceas, chert y lutitas negras",
    "Kss": "lutitas y limolitas negras con areniscas delgadas",
    "Qa": "arcillas y arenas",
    "Qal": "arcillas y arenas",
    "Qc": "bloques y guijarros en matriz arenosa",
    "Qfl": "arenas y gravas",
    "Qt": "arenas y gravas",
    "Qtr": "roca carbonatada porosa",
    "TrJp": "areniscas cuarzosas rojas y verdes",
}

# color por edad (CGMW)
COLOR = {
    "E1b": "#FDA75F",
    "E1c": "#FDA75F",
    "E2r": "#FDB46C",
    "Jar": "#B3E3EE",
    "Jg": "#B3E3EE",
    "Jlm": "#80CFD8",
    "Jru": "#80CFD8",
    "KTg": "#F2FA8C",
    "Kg1": "#E6F47F",
    "Kg2": "#E6F47F",
    "Kic": "#99D36A",
    "Kip": "#B3DF7F",
    "Kir": "#A6D975",
    "Kiri": "#99D36A",
    "Kis": "#CCEA97",
    "Kit": "#BFE48A",
    "Kita": "#8CCD60",
    "Ksch": "#B3DE53",
    "Kscn": "#CCE968",
    "Ksf": "#BFE35D",
    "Kss": "#BFE35D",
    "Qa": "#FFF2AE",
    "Qal": "#FEF2E0",
    "Qc": "#FFF2AE",
    "Qfl": "#FEF2E0",
    "Qt": "#FEF2E0",
    "Qtr": "#FFF2AE",
    "TrJp": "#BD8CC3",
}

datos = json.load(open(ENTRADA))
unidades = []
for f in datos["features"]:
    codigo = f["properties"]["NOMENCLAT"]
    f["properties"] = {"codigo": codigo, "nombre": NOMBRE[codigo], "roca": ROCA[codigo], "color": COLOR[codigo]}
    unidades.append(f)

json.dump({"type": "FeatureCollection", "features": unidades}, open("../data/vector/geologia.geojson", "w"), ensure_ascii=False)
print(len(unidades), "unidades")
