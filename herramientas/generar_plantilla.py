#!/usr/bin/env python3
"""
Genera la plantilla Excel de carga masiva de productos de Omio Iluminación.

Uso:
    python3 herramientas/generar_plantilla.py

Escribe:
    omio-theme/assets/importador/plantilla-productos-omio.xlsx   (base que usa el panel)
    entregables/Plantilla-carga-productos-Omio.xlsx               (copia para la clienta)

IMPORTANTE: los encabezados de la hoja "Productos" son los que reconoce el
importador (omio-theme/inc/importador/class-omio-importer-columns.php). Si se
cambia un encabezado acá, hay que agregarlo como alias allá.

Las listas de la hoja "Opciones" son valores iniciales: cuando la plantilla se
descarga desde el panel (Productos → Importar productos), WordPress reescribe
esa hoja con las categorías, subcategorías y valores reales de la tienda.
"""

import os
import shutil

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA_TEMA = os.path.join(RAIZ, "omio-theme", "assets", "importador", "plantilla-productos-omio.xlsx")
SALIDA_ENTREGA = os.path.join(RAIZ, "entregables", "Plantilla-carga-productos-Omio.xlsx")

# Identidad Omio (functions.php → omio_defaults)
LUZ = "FFC72C"
NOCHE = "0B0C10"
PAPEL = "F2F0EA"
GRIS = "6B6B6B"
LINEA = "D9D5CA"
ZEBRA = "FAF8F3"
ERROR_FILL = "F8D7D3"

FUENTE = "Arial"
FILAS = 1000            # filas preparadas para cargar
FILA_AYUDA = 1
FILA_ENCABEZADO = 2
PRIMERA = 3
ULTIMA = PRIMERA + FILAS - 1

# ---------------------------------------------------------------------------
# Opciones iniciales (la tienda real las reemplaza al descargar desde el panel)
# ---------------------------------------------------------------------------
CATEGORIAS = [
    "Iluminación Industrial",
    "Iluminación Hogar",
    "Iluminación Deportiva",
    "Iluminación Solar",
    "Iluminación Vial",
    "Línea Industrial y Hogar",
]
SUBCATEGORIAS = [
    "Reflectores LED",
    "Campanas LED",
    "Reflectores solares",
    "Luminarias viales",
    "Luminarias viales solares",
    "Reflectores a batería",
]
POTENCIAS = ["10 W", "20 W", "30 W", "50 W", "60 W", "90 W", "100 W", "150 W", "200 W"]
COLORES_LUZ = ["Blanco frío", "Blanco neutro", "Blanco cálido"]
MATERIALES = ["Policarbonato", "Aluminio", "Aluminio y vidrio templado", "ABS"]
PROTECCION_IP = ["IP65", "IP66", "IP67", "IP68"]

# ---------------------------------------------------------------------------
# Columnas: (encabezado, obligatorio, ancho, ayuda corta, nota del encabezado)
# ---------------------------------------------------------------------------
COLUMNAS = [
    ("SKU", True, 16, "Código único",
     "Código único del artículo. No se puede repetir.\nSe respetan los ceros iniciales (ej. 00125).\nSin espacios.\nEs la llave para actualizar: si el SKU ya existe en la tienda, el producto se actualiza en vez de duplicarse."),
    ("Nombre del producto", True, 34, "Como se verá en la tienda",
     "Nombre visible en la tienda.\nEj.: Reflector LED 50 W policarbonato"),
    ("Categoría", True, 24, "Elegí de la lista",
     "Elegí una categoría de la lista desplegable."),
    ("Subcategoría", False, 22, "Lista o escribí una nueva",
     "Opcional. Podés elegir de la lista o escribir una nueva: si no existe, se crea dentro de la categoría elegida (lo vas a ver en la vista previa antes de confirmar)."),
    ("Precio de venta", True, 14, "Solo números",
     "Precio normal en pesos uruguayos (moneda de la tienda).\nSolo números, sin $ ni puntos de miles.\nEj.: 1250 o 1250,50"),
    ("Precio promocional", False, 14, "Menor al precio",
     "Opcional. Precio en oferta; debe ser menor al precio de venta.\nPara quitar una oferta que ya existe, escribí QUITAR."),
    ("Stock disponible", False, 12, "Unidades",
     "Opcional. Cantidad de unidades disponibles (número entero).\nSi lo dejás vacío, el artículo se vende sin control de stock."),
    ("Modelo (agrupa variantes)", False, 20, "Solo si tiene variantes",
     "Usalo SOLO cuando un mismo producto se vende en varias versiones (por ejemplo 50 W / 100 W / 150 W).\nEscribí el mismo código de modelo en todas las filas de ese producto: la tienda muestra un único producto con un selector.\nCada fila (variante) tiene su propio SKU, precio y stock.\nDejalo vacío para productos sin variantes."),
    ("Potencia", False, 12, "Ej.: 50 W",
     "Opcional. Elegí de la lista o escribí otra (ej. 75 W).\nEn productos con variantes, es una de las opciones que elige el cliente."),
    ("Color de luz", False, 16, "Frío / neutro / cálido",
     "Opcional. Temperatura de color de la luz.\nEn productos con variantes, es una de las opciones que elige el cliente."),
    ("Material", False, 18, "Ej.: Policarbonato",
     "Opcional. Material de la carcasa."),
    ("Protección IP", False, 13, "Ej.: IP67",
     "Opcional. Grado de protección contra polvo y agua."),
    ("Descripción corta", False, 40, "1 o 2 frases",
     "Opcional. Resumen que aparece junto al precio."),
    ("Descripción completa", False, 50, "Ficha completa",
     "Opcional. Descripción detallada del producto.\nPara hacer un salto de línea dentro de la celda: Alt + Enter (en Mac: Option + Enter)."),
    ("Imagen principal", False, 26, "Archivo o enlace",
     "Opcional. Lo más fácil: dejalo vacío y subí las fotos desde el panel (\"Subir fotos\") nombradas con el SKU: REF050.jpg, REF050-2.jpg...\nTambién podés poner el nombre de un archivo que ya esté en Medios o un enlace https://"),
    ("Imágenes adicionales", False, 30, "Separadas por coma",
     "Opcional. Varias imágenes separadas por coma.\nEj.: REF050-2.jpg, REF050-3.jpg"),
    ("Destacado", False, 11, "Sí / No",
     "Opcional. Sí = aparece como producto destacado. Si lo dejás vacío: No."),
    ("Estado", False, 11, "Activo / Inactivo",
     "Opcional. Activo = visible en la tienda. Inactivo = guardado pero oculto.\nSi lo dejás vacío en un producto nuevo: Activo."),
]
COL = {c[0]: get_column_letter(i + 1) for i, c in enumerate(COLUMNAS)}
ULTIMA_COL = get_column_letter(len(COLUMNAS))

# ---------------------------------------------------------------------------
# Ejemplos (catálogo Omio; precios de 10 W, 150 W y 200 W tomados del sitio)
# ---------------------------------------------------------------------------
EJEMPLOS = [
    ["REF010", "Reflector LED 10 W policarbonato", "Iluminación Hogar", "Reflectores LED", 592, None, 40, None, "10 W", "Blanco frío", "Policarbonato", "IP67",
     "Reflector compacto para entradas, balcones y carteles.", "Reflector LED de 10 W con carcasa de policarbonato y protección IP67: protegido contra el polvo y la inmersión temporal en agua. Ideal para entradas, balcones y carteles.", "REF010.jpg", "REF010-2.jpg, REF010-3.jpg", "No", "Activo"],
    ["REFPOLI-050", "Reflector LED de policarbonato", "Iluminación Industrial", "Reflectores LED", 1290, None, 25, "REFPOLI", "50 W", "Blanco frío", "Policarbonato", "IP67",
     "Línea profesional, apta para intemperie.", "Reflector LED de policarbonato para instaladores, obras e industria. Disponible en 50, 100, 150 y 200 W.", "", "", "Sí", "Activo"],
    ["REFPOLI-100", "Reflector LED de policarbonato", "Iluminación Industrial", "Reflectores LED", 2190, 1990, 18, "REFPOLI", "100 W", "Blanco frío", "Policarbonato", "IP67",
     None, None, None, None, None, None],
    ["REFPOLI-150", "Reflector LED de policarbonato", "Iluminación Industrial", "Reflectores LED", 3313, None, 12, "REFPOLI", "150 W", "Blanco frío", "Policarbonato", "IP67",
     None, None, None, None, None, None],
    ["REFPOLI-200", "Reflector LED de policarbonato", "Iluminación Industrial", "Reflectores LED", 4589, None, 8, "REFPOLI", "200 W", "Blanco frío", "Policarbonato", "IP67",
     None, None, None, None, None, None],
    ["UFO-100F", "Campana LED UFO galponera", "Iluminación Industrial", "Campanas LED", 3990, None, 10, "UFO", "100 W", "Blanco frío", "Aluminio", "IP67",
     "Campana LED para galpones, depósitos y talleres.", "Campana LED tipo UFO pensada para ambientes con humedad y polvo. Sustituye a las campanas tradicionales de la industria.", "", "", "Sí", "Activo"],
    ["UFO-100N", "Campana LED UFO galponera", "Iluminación Industrial", "Campanas LED", 3990, None, 6, "UFO", "100 W", "Blanco neutro", "Aluminio", "IP67",
     None, None, None, None, None, None],
    ["UFO-150F", "Campana LED UFO galponera", "Iluminación Industrial", "Campanas LED", 4890, None, 7, "UFO", "150 W", "Blanco frío", "Aluminio", "IP67",
     None, None, None, None, None, None],
    ["UFO-150N", "Campana LED UFO galponera", "Iluminación Industrial", "Campanas LED", 4890, None, 0, "UFO", "150 W", "Blanco neutro", "Aluminio", "IP67",
     None, None, None, None, None, None],
    ["00125", "Linterna reflector recargable", "Iluminación Solar", "Reflectores a batería", 1490, 1290, 30, None, None, None, "ABS", None,
     "Portátil y recargable.", "Linterna reflector LED recargable, portátil, para emergencias y trabajos al aire libre.", "", "", "No", "Inactivo"],
]
NOTAS_EJEMPLOS = {
    "REF010": "Producto simple (sin variantes): la columna Modelo queda vacía.",
    "REFPOLI-050": "Producto con 4 variantes de potencia: todas las filas llevan Modelo = REFPOLI. Las descripciones y fotos van en la primera fila.",
    "REFPOLI-100": "Variante con precio promocional (oferta).",
    "UFO-100F": "Producto con variantes de potencia Y color de luz (4 combinaciones).",
    "UFO-150N": "Variante agotada: stock 0.",
    "00125": "SKU con ceros iniciales: se conservan. Estado Inactivo: se guarda pero no se ve en la tienda.",
}

# ---------------------------------------------------------------------------
# Estilos
# ---------------------------------------------------------------------------
fino = Side(style="thin", color=LINEA)
BORDE = Border(left=fino, right=fino, top=fino, bottom=fino)


def f(size=10, bold=False, color=NOCHE, italic=False):
    return Font(name=FUENTE, size=size, bold=bold, color=color, italic=italic)


def relleno(color):
    return PatternFill("solid", start_color=color, end_color=color)


def es_texto(nombre):
    return nombre not in ("Precio de venta", "Precio promocional", "Stock disponible")


def formato_columna(nombre):
    if nombre in ("Precio de venta", "Precio promocional"):
        return "#,##0.00"
    if nombre == "Stock disponible":
        return "0"
    return "@"  # texto: conserva ceros iniciales en el SKU


def encabezados(ws, fila_ayuda=True):
    for i, (nombre, req, ancho, ayuda, nota) in enumerate(COLUMNAS, start=1):
        letra = get_column_letter(i)
        ws.column_dimensions[letra].width = ancho
        if fila_ayuda:
            c = ws.cell(row=FILA_AYUDA, column=i, value=("● OBLIGATORIO\n" if req else "Opcional\n") + ayuda)
            c.font = f(8, bold=req, color=NOCHE if req else GRIS)
            c.fill = relleno("FFE9A8" if req else "ECE9E1")
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = BORDE
        h = ws.cell(row=FILA_ENCABEZADO, column=i, value=nombre + (" *" if req else ""))
        h.font = f(10, bold=True, color=NOCHE if req else PAPEL)
        h.fill = relleno(LUZ if req else NOCHE)
        h.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        h.border = Border(left=fino, right=fino, top=fino, bottom=Side(style="medium", color=NOCHE))
        com = Comment(nota, "Omio")
        com.width = 320
        com.height = 160
        h.comment = com
    ws.row_dimensions[FILA_AYUDA].height = 30
    ws.row_dimensions[FILA_ENCABEZADO].height = 34


def lista(ws_opciones_col, cantidad):
    return f"Opciones!${ws_opciones_col}$2:${ws_opciones_col}${cantidad + 1}"


def validaciones(ws, primera, ultima):
    def add(dv, col):
        dv.add(f"{COL[col]}{primera}:{COL[col]}{ultima}")
        ws.add_data_validation(dv)

    sku = COL["SKU"]
    dv = DataValidation(
        type="custom",
        formula1=f'AND(LEN({sku}{primera})<=100,ISERROR(FIND(" ",{sku}{primera})),COUNTIF(${sku}${primera}:${sku}${ultima},{sku}{primera})=1)',
        allow_blank=True, showErrorMessage=True, errorStyle="stop",
        errorTitle="SKU no válido",
        error="El SKU no puede repetirse en la planilla ni tener espacios.",
        promptTitle="SKU", prompt="Código único. Sin espacios.", showInputMessage=True)
    add(dv, "SKU")

    dv = DataValidation(type="textLength", operator="lessThanOrEqual", formula1="200", allow_blank=True,
                        showErrorMessage=True, errorTitle="Nombre muy largo", error="Máximo 200 caracteres.")
    add(dv, "Nombre del producto")

    dv = DataValidation(type="list", formula1=lista("A", len(CATEGORIAS)), allow_blank=True,
                        showErrorMessage=True, errorStyle="stop", errorTitle="Categoría",
                        error="Elegí una categoría de la lista desplegable.")
    add(dv, "Categoría")

    dv = DataValidation(type="list", formula1=lista("B", len(SUBCATEGORIAS)), allow_blank=True,
                        showErrorMessage=True, errorStyle="information", errorTitle="Subcategoría nueva",
                        error="Esta subcategoría no está en la lista. Si continuás, se va a crear dentro de la categoría elegida.")
    add(dv, "Subcategoría")

    dv = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True,
                        showErrorMessage=True, errorTitle="Precio", error="Escribí solo el número, mayor a 0. Ej.: 1250")
    add(dv, "Precio de venta")

    pv, pp = COL["Precio de venta"], COL["Precio promocional"]
    dv = DataValidation(
        type="custom",
        formula1=f'OR(UPPER({pp}{primera})="QUITAR",AND(ISNUMBER({pp}{primera}),{pp}{primera}>0,OR({pv}{primera}="",{pp}{primera}<{pv}{primera})))',
        allow_blank=True, showErrorMessage=True, errorTitle="Precio promocional",
        error="Debe ser un número menor al precio de venta, o la palabra QUITAR.")
    add(dv, "Precio promocional")

    dv = DataValidation(type="whole", operator="greaterThanOrEqual", formula1="0", allow_blank=True,
                        showErrorMessage=True, errorTitle="Stock", error="Escribí un número entero (0 o más).")
    add(dv, "Stock disponible")

    for col, letra, cant in (("Potencia", "C", len(POTENCIAS)), ("Color de luz", "D", len(COLORES_LUZ)),
                             ("Material", "E", len(MATERIALES)), ("Protección IP", "F", len(PROTECCION_IP))):
        dv = DataValidation(type="list", formula1=lista(letra, cant), allow_blank=True,
                            showErrorMessage=True, errorStyle="information", errorTitle=col,
                            error="Este valor no está en la lista. Si es correcto, continuá.")
        add(dv, col)

    for col, opciones in (("Destacado", '"Sí,No"'), ("Estado", '"Activo,Inactivo"')):
        dv = DataValidation(type="list", formula1=opciones, allow_blank=True, showErrorMessage=True,
                            errorTitle=col, error="Elegí una opción de la lista.")
        add(dv, col)


def formato_filas(ws, primera, ultima):
    for i, (nombre, *_r) in enumerate(COLUMNAS, start=1):
        fmt = formato_columna(nombre)
        largo = nombre in ("Descripción corta", "Descripción completa", "Imágenes adicionales")
        for r in range(primera, ultima + 1):
            c = ws.cell(row=r, column=i)
            c.number_format = fmt
            c.font = f(10)
            c.alignment = Alignment(vertical="top", wrap_text=largo)


def formato_condicional(ws, primera, ultima):
    rango = f"A{primera}:{ULTIMA_COL}{ultima}"
    fila = f"$A{primera}:${ULTIMA_COL}{primera}"
    # Obligatorio vacío en una fila con datos (solo para filas que no son variantes secundarias)
    for nombre, req, *_r in COLUMNAS:
        if not req:
            continue
        letra = COL[nombre]
        cond = f"AND(COUNTA({fila})>0,{letra}{primera}=\"\")"
        if nombre in ("Nombre del producto", "Categoría"):
            # En variantes alcanza con la primera fila del modelo.
            m = COL["Modelo (agrupa variantes)"]
            cond = (f"AND(COUNTA({fila})>0,{letra}{primera}=\"\","
                    f"OR({m}{primera}=\"\",COUNTIF(${m}${primera - 1}:{m}{primera - 1},{m}{primera})=0))")
        ws.conditional_formatting.add(
            f"{letra}{primera}:{letra}{ultima}",
            FormulaRule(formula=[cond],
                        fill=relleno(ERROR_FILL), stopIfTrue=True))
    sku = COL["SKU"]
    ws.conditional_formatting.add(
        f"{sku}{primera}:{sku}{ultima}",
        FormulaRule(formula=[f'AND({sku}{primera}<>"",COUNTIF(${sku}${primera}:${sku}${ultima},{sku}{primera})>1)'],
                    fill=relleno("E8A39B"), font=Font(name=FUENTE, bold=True, color="7A1B12"), stopIfTrue=True))
    ws.conditional_formatting.add(
        rango, FormulaRule(formula=[f"MOD(ROW(),2)=0"], fill=relleno(ZEBRA)))


# ---------------------------------------------------------------------------
# Hojas
# ---------------------------------------------------------------------------
def hoja_instrucciones(wb):
    ws = wb.active
    ws.title = "Instrucciones"
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 3
    ws.column_dimensions["B"].width = 26
    ws.column_dimensions["C"].width = 17
    ws.column_dimensions["D"].width = 62
    ws.column_dimensions["E"].width = 30

    for r in range(1, 4):
        for c in range(1, 6):
            ws.cell(row=r, column=c).fill = relleno(NOCHE)
    ws["B2"] = "OMIO"
    ws["B2"].font = Font(name=FUENTE, size=24, bold=True, color=LUZ)
    ws["C2"] = "Carga masiva de productos"
    ws["C2"].font = Font(name=FUENTE, size=16, bold=True, color=PAPEL)
    ws["C3"] = "Iluminamos tu mundo · Plantilla para el panel de la tienda"
    ws["C3"].font = Font(name=FUENTE, size=9, color="BFBBB0")
    ws.row_dimensions[2].height = 34
    ws.row_dimensions[3].height = 18
    for c in range(1, 6):
        ws.cell(row=4, column=c).fill = relleno(LUZ)
    ws.row_dimensions[4].height = 4

    r = 6

    def titulo(texto):
        nonlocal r
        c = ws.cell(row=r, column=2, value=texto)
        c.font = f(13, bold=True)
        ws.cell(row=r, column=2).border = Border(bottom=Side(style="medium", color=LUZ))
        for col in (3, 4, 5):
            ws.cell(row=r, column=col).border = Border(bottom=Side(style="medium", color=LUZ))
        r += 2

    def parrafo(texto, num=None, alto=None, negrita=False):
        nonlocal r
        if num is not None:
            n = ws.cell(row=r, column=2, value=num)
            n.font = Font(name=FUENTE, size=11, bold=True, color=NOCHE)
            n.fill = relleno(LUZ)
            n.alignment = Alignment(horizontal="center", vertical="center")
        col = 3 if num is not None else 2
        ws.merge_cells(start_row=r, start_column=col, end_row=r, end_column=5)
        c = ws.cell(row=r, column=col, value=texto)
        c.font = f(10, bold=negrita)
        c.alignment = Alignment(wrap_text=True, vertical="center")
        lineas = max(1, len(texto) // (95 if num is not None else 120) + texto.count("\n") + 1)
        ws.row_dimensions[r].height = alto or max(18, 15 * lineas)
        r += 1

    titulo("Cómo cargar tus productos en 5 pasos")
    pasos = [
        "Completá la hoja «Productos»: una fila por artículo. Mirá la hoja «Ejemplos» si tenés dudas.",
        "Las columnas amarillas con * son obligatorias para productos nuevos. Las oscuras son opcionales.",
        "Guardá el archivo (Excel .xlsx). No cambies los nombres de las columnas ni de las hojas.",
        "En la tienda: Productos → Importar productos → «Subir planilla». Vas a ver una vista previa: nada se guarda hasta que confirmes.",
        "Subí las fotos en la misma pantalla («Subir fotos»), nombradas con el SKU: REF010.jpg, REF010-2.jpg, REF010-3.jpg.",
    ]
    for i, p in enumerate(pasos, start=1):
        parrafo(p, num=f"Paso {i}", alto=30)
        r += 0
    r += 1

    titulo("Reglas importantes")
    reglas = [
        "• El SKU es el código único de cada artículo. Si un SKU ya existe en la tienda, ese producto se ACTUALIZA (no se duplica). La vista previa te muestra qué cambia antes de confirmar.",
        "• Al actualizar, las celdas vacías NO borran nada: el dato actual se mantiene. Solo se cambia lo que escribas.",
        "• Para quitar una oferta, escribí QUITAR en «Precio promocional».",
        "• Los precios van en pesos uruguayos, solo con números (1250 o 1250,50). Sin el signo $.",
        "• Los SKU con ceros adelante (00125) se conservan tal cual: la columna ya está preparada como texto.",
        "• Si una celda se pone roja, falta un dato obligatorio o el SKU está repetido.",
        "• Podés cargar cientos de productos en un mismo archivo. Las filas con errores se informan y las demás se importan igual.",
    ]
    for t in reglas:
        parrafo(t)
    r += 1

    titulo("Productos con variantes (potencias o colores de luz)")
    parrafo("Cuando un mismo producto se vende en varias versiones (por ejemplo un reflector de 50 W, 100 W, 150 W y 200 W):")
    parrafo("1. Cargá una fila por cada versión, cada una con su propio SKU, precio y stock.")
    parrafo("2. Escribí el MISMO código en la columna «Modelo (agrupa variantes)» en todas esas filas (ej.: REFPOLI).")
    parrafo("3. Completá en cada fila la Potencia y/o el Color de luz que la diferencia.")
    parrafo("4. Nombre, categoría, descripciones y fotos generales alcanza con ponerlos en la primera fila.")
    parrafo("En la tienda se ve un solo producto con un selector para elegir la versión. Ver ejemplos REFPOLI y UFO en la hoja «Ejemplos».", negrita=True)
    r += 1

    titulo("Fotos")
    parrafo("La forma más fácil: nombrá cada foto con el SKU del producto y subilas todas juntas desde «Subir fotos».")
    parrafo("REF010.jpg → foto principal        REF010-2.jpg → segunda foto        REF010-3.jpg → tercera foto")
    parrafo("Formatos: JPG, PNG o WEBP. Antes de guardar, la pantalla te muestra a qué producto va cada foto.")
    r += 1

    titulo("Qué va en cada columna")
    for i, txt in enumerate(["Columna", "¿Obligatoria?", "Qué escribir", "Ejemplo"], start=2):
        c = ws.cell(row=r, column=i, value=txt)
        c.font = f(10, bold=True, color=PAPEL)
        c.fill = relleno(NOCHE)
        c.alignment = Alignment(vertical="center")
    ws.row_dimensions[r].height = 22
    r += 1
    ejemplo_de = dict(zip([c[0] for c in COLUMNAS], EJEMPLOS[1]))
    ejemplo_de["Precio promocional"] = 1990
    ejemplo_de["Descripción completa"] = "Reflector LED de policarbonato para instaladores…"
    ejemplo_de["Imagen principal"] = "REFPOLI-050.jpg (o vacío)"
    ejemplo_de["Imágenes adicionales"] = "REFPOLI-050-2.jpg, REFPOLI-050-3.jpg"
    for nombre, req, _a, _ay, nota in COLUMNAS:
        ws.cell(row=r, column=2, value=nombre).font = f(10, bold=True)
        o = ws.cell(row=r, column=3, value="Sí (productos nuevos)" if req else "No")
        o.font = f(9, bold=req, color=NOCHE if req else GRIS)
        if req:
            o.fill = relleno("FFE9A8")
        d = ws.cell(row=r, column=4, value=nota)
        d.font = f(9)
        d.alignment = Alignment(wrap_text=True, vertical="top")
        e = ws.cell(row=r, column=5, value=str(ejemplo_de.get(nombre) or ""))
        e.font = Font(name="Courier New", size=9, color=NOCHE)
        e.alignment = Alignment(wrap_text=True, vertical="top")
        for col in range(2, 6):
            ws.cell(row=r, column=col).border = BORDE
            ws.cell(row=r, column=col).alignment = Alignment(wrap_text=True, vertical="top")
        ws.row_dimensions[r].height = max(20, 13 * (nota.count("\n") + 1 + len(nota) // 70))
        r += 1
    r += 1
    parrafo("¿Dudas? En la vista previa del panel cada error indica la fila, la columna y qué corregir. También podés descargar el informe de errores en Excel.", negrita=True)
    ws.sheet_view.zoomScale = 110


def hoja_productos(wb):
    ws = wb.create_sheet("Productos")
    ws.sheet_properties.tabColor = LUZ
    encabezados(ws)
    formato_filas(ws, PRIMERA, ULTIMA)
    validaciones(ws, PRIMERA, ULTIMA)
    formato_condicional(ws, PRIMERA, ULTIMA)
    ws.freeze_panes = f"C{PRIMERA}"
    ws.auto_filter.ref = f"A{FILA_ENCABEZADO}:{ULTIMA_COL}{ULTIMA}"
    ws.sheet_view.zoomScale = 100
    return ws


def hoja_ejemplos(wb):
    ws = wb.create_sheet("Ejemplos")
    ws.sheet_properties.tabColor = "9C978A"
    encabezados(ws)
    ultima = PRIMERA + len(EJEMPLOS) - 1
    formato_filas(ws, PRIMERA, ultima)
    nota_col = len(COLUMNAS) + 2
    ws.column_dimensions[get_column_letter(nota_col)].width = 60
    t = ws.cell(row=FILA_ENCABEZADO, column=nota_col, value="Por qué está así (no se importa)")
    t.font = f(10, bold=True, color=GRIS)
    for r, fila in enumerate(EJEMPLOS, start=PRIMERA):
        for i, v in enumerate(fila, start=1):
            if v is not None:
                ws.cell(row=r, column=i, value=v)
        nota = NOTAS_EJEMPLOS.get(fila[0])
        if nota:
            c = ws.cell(row=r, column=nota_col, value=nota)
            c.font = f(9, italic=True, color=GRIS)
            c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.row_dimensions[r].height = 42
    formato_condicional(ws, PRIMERA, ultima)
    ws.freeze_panes = f"C{PRIMERA}"
    ws.auto_filter.ref = f"A{FILA_ENCABEZADO}:{ULTIMA_COL}{ultima}"
    aviso = ws.cell(row=ultima + 2, column=1,
                    value="Esta hoja es solo de referencia: el panel importa únicamente la hoja «Productos». Los precios son ilustrativos.")
    aviso.font = f(9, italic=True, color=GRIS)


def hoja_opciones(wb):
    ws = wb.create_sheet("Opciones")
    ws.sheet_properties.tabColor = NOCHE
    columnas = [
        ("Categorías", CATEGORIAS), ("Subcategorías", SUBCATEGORIAS), ("Potencia", POTENCIAS),
        ("Color de luz", COLORES_LUZ), ("Material", MATERIALES), ("Protección IP", PROTECCION_IP),
    ]
    for i, (titulo, valores) in enumerate(columnas, start=1):
        letra = get_column_letter(i)
        ws.column_dimensions[letra].width = 28
        c = ws.cell(row=1, column=i, value=titulo)
        c.font = f(10, bold=True, color=PAPEL)
        c.fill = relleno(NOCHE)
        for r, v in enumerate(valores, start=2):
            ws.cell(row=r, column=i, value=v).font = f(10)
    ws.freeze_panes = "A2"
    nota = ws.cell(row=1, column=8, value="Valores disponibles para las listas desplegables. Se actualizan solos al descargar la plantilla desde el panel.")
    nota.font = f(9, italic=True, color=GRIS)
    ws.protection.sheet = True  # solo lectura (sin contraseña)


def imprimir(ws, horizontal=False):
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = "landscape" if horizontal else "portrait"
    ws.print_options.horizontalCentered = True
    ws.page_margins.left = ws.page_margins.right = 0.4


def main():
    wb = Workbook()
    hoja_instrucciones(wb)
    hoja_productos(wb)
    hoja_ejemplos(wb)
    hoja_opciones(wb)
    imprimir(wb["Instrucciones"])
    for nombre in ("Productos", "Ejemplos"):
        imprimir(wb[nombre], horizontal=True)
        wb[nombre].print_title_rows = "2:2"
    imprimir(wb["Opciones"], horizontal=True)
    wb.active = 0
    wb.properties.title = "Plantilla de carga de productos — Omio Iluminación"
    wb.properties.creator = "Omio Iluminación"
    os.makedirs(os.path.dirname(SALIDA_TEMA), exist_ok=True)
    os.makedirs(os.path.dirname(SALIDA_ENTREGA), exist_ok=True)
    wb.save(SALIDA_TEMA)
    shutil.copyfile(SALIDA_TEMA, SALIDA_ENTREGA)
    print("OK", SALIDA_TEMA)
    print("OK", SALIDA_ENTREGA)


if __name__ == "__main__":
    main()
