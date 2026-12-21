# Pruebas del importador

Se ejecutan contra un WordPress local de prueba (nunca contra producción) con WooCommerce
y el tema `omio-theme` activo.

```bash
# 1. Generar planillas de prueba (en una carpeta "salida")
mkdir -p salida && cd salida && python3 ../make_files.py && python3 ../make2.py && cd ..
# 2. Datos existentes de la tienda de prueba (categorías, producto simple, producto con variantes, papelera)
wp eval-file setup.php
# 3. Analizar (y con "run", importar) una planilla
wp eval-file run.php salida/prueba1.xlsx run
wp eval-file verify.php
# 4. Transacción: un fallo forzado a mitad de un producto con variantes no deja nada guardado
wp eval-file rollback.php salida/rollback.xlsx
# 5. Prueba de navegador (Playwright): permisos, vista previa, importación, informe y fotos.
#    Usuarios: gestor/gestor (Gestor de la tienda) y cliente/cliente (Cliente). Fotos de prueba en salida/fotos/.
WP_URL=http://localhost:8080 node e2e.js
```

Casos cubiertos por `prueba1.xlsx`: actualización por SKU (precio, stock, QUITAR oferta), SKU con ceros
iniciales, subcategoría nueva, productos con variantes (potencia y potencia × color), precios con
punto/coma, faltantes obligatorios, SKU repetido, precio inválido, categoría mal escrita (sugerencia),
oferta mayor al precio, grupo con una variante inválida (se rechaza completo), SKU con espacios,
categoría nueva, imagen inexistente, nueva variante en un producto existente, SKU en la papelera,
valores inválidos en Destacado y Stock.
