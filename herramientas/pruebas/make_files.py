from openpyxl import load_workbook
import os
TPL=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','omio-theme','assets','importador','plantilla-productos-omio.xlsx')
H=['SKU','Nombre','Cat','Sub','Precio','Promo','Stock','Modelo','Pot','Color','Mat','IP','DC','DL','Img','Gal','Dest','Estado']
def fill(name, rows):
    wb=load_workbook(TPL); ws=wb['Productos']
    for r,row in enumerate(rows, start=3):
        for c,v in enumerate(row, start=1):
            if v is not None: ws.cell(row=r,column=c,value=v)
    wb.save(name)
def R(sku,name=None,cat=None,sub=None,price=None,promo=None,stock=None,model=None,pot=None,color=None,mat=None,ip=None,dc=None,dl=None,img=None,gal=None,dest=None,est=None):
    return [sku,name,cat,sub,price,promo,stock,model,pot,color,mat,ip,dc,dl,img,gal,dest,est]
rows=[
 R('REF010',price=650,stock=40,promo='QUITAR'),                                                    #3 update simple
 R('00125','Linterna reflector recargable','Iluminación Solar','Reflectores a batería',1490,1290,30,mat='ABS',dc='Portátil',dest='No',est='Inactivo'), #4 new w/ new sub
 R('REFPOLI-050','Reflector LED de policarbonato','Iluminación Industrial','Reflectores LED','1.290',None,25,'REFPOLI','50 W','Blanco frío','Policarbonato','IP67','Corta','Larga\nlinea 2',dest='Sí',est='Activo'), #5
 R('REFPOLI-100',None,None,None,2190,1990,18,'REFPOLI','100w','Blanco frío','Policarbonato','IP67'),  #6 name inherited, 100w normalized
 R('REFPOLI-150',None,None,None,'3313,50',None,12,'REFPOLI','150 W','Blanco frío','Policarbonato','IP67'), #7
 R('UFO-100F','Campana LED UFO','Iluminación Industrial','Campanas LED',3990,None,10,'UFO','100 W','Blanco frío','Aluminio','IP67'), #8
 R('UFO-100N',None,None,None,3990,None,6,'UFO','100 W','Blanco neutro','Aluminio','IP67'), #9
 R('UFO-150F',None,None,None,4890,None,7,'UFO','150 W','Blanco frío','Aluminio','IP67'), #10
 R('UFO-150N',None,None,None,4890,None,0,'UFO','150 W','Blanco neutro','Aluminio','IP67'), #11
 R('NUEVO1','Sin precio','Iluminación Hogar'),                                                     #12 err missing price
 R('DUP1','Dup A','Iluminación Hogar',price=100),                                                  #13 dup
 R('DUP1','Dup B','Iluminación Hogar',price=100),                                                  #14 dup
 R('BADP','Precio malo','Iluminación Hogar',price='abc'),                                          #15 err price
 R('TYPO','Typo','Iluminacion Industrail',price=100),                                              #16 err typo cat
 R('SALE','Oferta mal','Iluminación Hogar',price=100,promo=150),                                   #17 err sale
 R('BAD-A','Grupo malo','Iluminación Hogar',price=100,model='BADG',pot='10 W'),                    #18 ok but group rejected
 R('BAD-B',None,None,price=100,model='BADG'),                                                      #19 err missing attr
 R('CON ESPACIO','x','Iluminación Hogar',price=1),                                                 #20 err space
 R('NEWCAT','Producto oferta','Ofertas',price=500,img='noexiste.jpg'),                             #21 warn new cat + img
 R('EXVAR-50',price=1100,model='EXVAR'),                                                           #22 update existing variation
 R('EXVAR-100',price=1800,stock=3,model='EXVAR',pot='100 W'),                                      #23 new variation on existing parent
 R('TRASH1','x','Iluminación Hogar',price=5),                                                      #24 err trashed
 R('REF010X','Estado raro','Iluminación Hogar',price=5,dest='quizás',est='publicado'),             #25 err destacado
 R('STK','Stock malo','Iluminación Hogar',price=5,stock=-3),                                       #26 err stock
]
fill('prueba1.xlsx', rows)
# Segunda pasada idéntica: todo debería quedar "sin cambios"
# Archivo 3: actualización por SKU de variante sin modelo + SKU de padre
fill('prueba3.xlsx',[R('EXVAR-100',price=1750,promo=1700), R('REFPOLI',name='Reflector LED de policarbonato IP67',price=99), R('REFPOLI-200','Nueva var',None,None,4589,None,8,'REFPOLI','200 W','Blanco frío')])
# Archivo con modelo == SKU de un simple existente
fill('prueba4.xlsx',[R('X-1','Algo','Iluminación Hogar',price=10,model='REF010',pot='10 W')])
print('ok')
