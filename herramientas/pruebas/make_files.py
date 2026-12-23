"""Genera planillas de prueba rellenando la plantilla real de Arosa (como lo haría la clienta)."""
import os
from openpyxl import load_workbook
TPL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'arosa-importador', 'assets', 'plantilla-productos-arosa.xlsx')
COLS = ['sku', 'name', 'cat', 'sub', 'price', 'promo', 'stock', 'model', 'color', 'talle', 'mat', 'dc', 'dl', 'img', 'gal', 'dest', 'est']

def R(**k):
    return [k.get(c) for c in COLS]

def fill(name, rows):
    wb = load_workbook(TPL); ws = wb['Productos']
    for r, row in enumerate(rows, start=3):
        for c, v in enumerate(row, start=1):
            if v is not None:
                ws.cell(row=r, column=c, value=v)
    wb.save(name)

fill('prueba1.xlsx', [
    R(sku='ARO001', price=750, stock=40, promo='QUITAR'),                                                        # 3 actualiza
    R(sku='00125', name='Pulsera esclava', cat='Pulseras', sub='Esclavas', price=980, promo=850, stock=12, color='plateado', talle='Ajustable', mat='Acero quirúrgico', est='Inactivo'),  # 4 nuevo, ceros
    R(sku='COL-COR-40', name='Collar corazón', cat='Collares', sub='Cadenas', price='1.290', stock=10, model='COL-COR', color='Dorado', talle='40cm', mat='Baño de oro 18k', dc='Corta', dl='Larga\nlínea 2', dest='Sí'),  # 5
    R(sku='COL-COR-45', price=1390, promo=1290, stock=8, model='COL-COR', color='Dorado', talle='45 cm', mat='Baño de oro 18k'),  # 6
    R(sku='COL-COR-50', price='1490,50', stock=5, model='COL-COR', color='Dorado', talle='50 CM', mat='Baño de oro 18k'),       # 7
    R(sku='ANI-LISO-14P', name='Anillo liso', cat='Anillos', sub='Solitarios', price=890, stock=6, model='ANI-LISO', color='Plateado', talle=14, mat='Acero quirúrgico'),  # 8
    R(sku='ANI-LISO-16P', price=890, stock=4, model='ANI-LISO', color='Plateado', talle=16, mat='Acero quirúrgico'),          # 9
    R(sku='ANI-LISO-14D', price=990, stock=3, model='ANI-LISO', color='Dorado', talle=14, mat='Acero quirúrgico'),            # 10
    R(sku='ANI-LISO-16D', price=990, stock=0, model='ANI-LISO', color='Dorado', talle=16, mat='Acero quirúrgico'),            # 11
    R(sku='NUEVO1', name='Sin precio', cat='Aros'),                                     # 12 error: falta precio
    R(sku='DUP1', name='Dup A', cat='Aros', price=100),                                 # 13 SKU repetido
    R(sku='DUP1', name='Dup B', cat='Aros', price=100),                                 # 14
    R(sku='BADP', name='Precio malo', cat='Aros', price='abc'),                         # 15 precio inválido
    R(sku='TYPO', name='Typo', cat='Arso', price=100),                                  # 16 categoría mal escrita
    R(sku='SALE', name='Oferta mal', cat='Aros', price=100, promo=150),                 # 17 oferta > precio
    R(sku='BAD-A', name='Grupo malo', cat='Aros', price=100, model='BADG', color='Dorado'),  # 18 se rechaza con el grupo
    R(sku='BAD-B', price=100, model='BADG'),                                            # 19 falta color
    R(sku='CON ESPACIO', name='x', cat='Aros', price=1),                                # 20 espacio
    R(sku='NEWCAT', name='Vincha perlas', cat='Accesorios para el pelo', price=500, img='noexiste.jpg'),  # 21 categoría nueva + imagen
    R(sku='ANI-EX-14', price=1100, model='ANI-EX'),                                     # 22 actualiza variante existente
    R(sku='ANI-EX-16', price=1100, stock=3, model='ANI-EX', talle='16'),                # 23 nueva variante en producto existente
    R(sku='TRASH1', name='x', cat='Aros', price=5),                                     # 24 SKU en papelera
    R(sku='X2', name='Destacado raro', cat='Aros', price=5, dest='quizás'),             # 25
    R(sku='STK', name='Stock malo', cat='Aros', price=5, stock=-3),                     # 26
])
fill('prueba3.xlsx', [R(sku='ANI-EX-16', price=1050, promo=990), R(sku='COL-COR', name='Collar corazón con dije', price=99),
                      R(sku='COL-COR-60', name='x', price=1590, model='COL-COR', color='Dorado', talle='60 cm')])
fill('prueba4.xlsx', [R(sku='X-1', name='Algo', cat='Aros', price=10, model='ARO001', color='Dorado')])
fill('rollback.xlsx', [R(sku='ROLL-1', name='Rollback', cat='Aros', price=10, model='ROLL', color='Dorado'), R(sku='ROLL-2', price=20, model='ROLL', color='Plateado')])
rows = []
for i in range(300):
    rows.append(R(sku=f'S{i:04d}', name=f'Aro modelo {i}', cat='Aros', sub='Trepadores', price=500 + i, stock=i % 7, color='Dorado', mat='Acero dorado'))
for m in range(100):
    for j, t in enumerate(['14', '16', '18']):
        rows.append(R(sku=f'M{m:03d}-{t}', name=f'Anillo {m}' if j == 0 else None, cat='Anillos' if j == 0 else None, price=900 + j * 50, stock=5, model=f'M{m:03d}', talle=t))
fill('grande.xlsx', rows)
wb = load_workbook(TPL); src = wb['Ejemplos']; dst = wb['Productos']
for r in range(3, 13):
    for c in range(1, 18):
        v = src.cell(row=r, column=c).value
        if v is not None:
            dst.cell(row=r, column=c, value=v)
wb.save('ejemplos.xlsx')
print('ok')
