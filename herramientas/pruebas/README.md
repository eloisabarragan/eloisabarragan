# Pruebas del plugin «Arosa – Importar productos»

Se ejecutan contra un WordPress local de prueba (nunca contra producción) con WooCommerce
y el plugin `arosa-importador` activo, partiendo de una tienda vacía.

```bash
# 1. Generar planillas de prueba (rellenan la plantilla real del plugin)
mkdir -p salida && cd salida && python3 ../make_files.py && cd ..
# 2. Datos existentes de la tienda de prueba (2 categorías, producto con oferta, producto con variantes, papelera)
wp eval-file setup.php
# 3. Analizar (y con "run", importar) una planilla
wp eval-file run.php salida/prueba1.xlsx run
wp eval-file verify.php ARO001 00125 COL-COR ANI-LISO ANI-EX
# 4. Transacción: un fallo forzado a mitad de un producto con variantes no deja nada guardado
wp eval-file rollback.php salida/rollback.xlsx
# 5. Prueba de navegador (Playwright): permisos, vista previa, importación, informe y fotos.
#    Usuarios: gestor/gestor (Gestor de la tienda) y cliente/cliente (Cliente).
#    Fotos de prueba en salida/fotos/ y un salida/falso.xlsx (texto con extensión .xlsx).
WP_URL=http://localhost:8080 node e2e.js
```

Casos cubiertos por `prueba1.xlsx`: actualización por SKU (precio, stock, QUITAR oferta), SKU con ceros
iniciales, categorías y subcategorías nuevas, productos con variantes (largo, y talle × color), precios con
punto/coma, «40cm» → «40 cm», faltantes obligatorios, SKU repetido, precio inválido, categoría mal escrita
(sugerencia), oferta mayor al precio, grupo con una variante inválida (se rechaza completo), SKU con espacios,
imagen inexistente, nueva variante en un producto existente, SKU en la papelera, valores inválidos en
Destacado y Stock. `prueba3.xlsx`/`prueba4.xlsx`: actualizar una variante o el producto padre por SKU,
modelo igual a un SKU. `grande.xlsx`: 600 filas (300 simples + 100 productos × 3 talles).
