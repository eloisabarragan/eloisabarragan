from openpyxl import load_workbook
import os
TPL=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','omio-theme','assets','importador','plantilla-productos-omio.xlsx')
def fill(name, rows):
    wb=load_workbook(TPL); ws=wb['Productos']
    for r,row in enumerate(rows, start=3):
        for c,v in enumerate(row, start=1):
            if v is not None: ws.cell(row=r,column=c,value=v)
    wb.save(name)
e=[None]*18
def R(**k):
    m=['sku','name','cat','sub','price','promo','stock','model','pot','color']
    row=list(e); 
    for i,n in enumerate(m):
        if n in k: row[i]=k[n]
    return row
fill('rollback.xlsx',[R(sku='ROLL-1',name='Rollback test',cat='Iluminación Hogar',price=10,model='ROLL',pot='10 W'),R(sku='ROLL-2',price=20,model='ROLL',pot='20 W'),
                      R(sku='GLOB-1',name='Global attr',cat='Iluminación Hogar',price=10,model='GLOB',pot='10 W'),R(sku='GLOB-2',price=20,model='GLOB',pot='20 W')])
# 600 filas: 300 simples + 100 modelos x 3 variantes
rows=[]
for i in range(300): rows.append(R(sku=f'S{i:04d}',name=f'Producto simple {i}',cat='Iluminación Vial',sub='Luminarias viales',price=1000+i,stock=i%7))
for m in range(100):
    for j,w in enumerate(['50 W','100 W','150 W']):
        rows.append(R(sku=f'M{m:03d}-{j}',name=f'Modelo {m}' if j==0 else None,cat='Iluminación Deportiva' if j==0 else None,price=2000+j*500,stock=5,model=f'M{m:03d}',pot=w))
fill('grande.xlsx',rows)
# Hoja de ejemplos copiada a Productos
wb=load_workbook(TPL); src=wb['Ejemplos']; dst=wb['Productos']
for r in range(3,13):
    for c in range(1,19):
        v=src.cell(row=r,column=c).value
        if v is not None: dst.cell(row=r,column=c,value=v)
wb.save('ejemplos.xlsx')
print('ok')
