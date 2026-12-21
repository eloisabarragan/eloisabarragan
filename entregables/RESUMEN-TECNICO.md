# Importación masiva de productos — Resumen técnico

Tema `omio-theme` 1.0.0 → **1.1.0**. Sin publicar en producción: los cambios quedan en la rama de desarrollo hasta su aprobación.

## 1. Análisis del proyecto

- La tienda es **WordPress + WooCommerce** con el tema a medida `omio-theme`. No hay base de datos ni panel propio en el repositorio: el modelo de datos es el de WooCommerce (`product`, `product_variation`, taxonomía `product_cat`, atributos y biblioteca de Medios).
- Categorías que usa el tema (README / `front-page.php`): Iluminación Industrial, Hogar, Deportiva, Solar, Vial y Línea Industrial y Hogar.
- Las especificaciones del catálogo (potencia en W, blanco frío/neutro/cálido, policarbonato/aluminio, IP67) definieron los atributos de la plantilla.
- La moneda es única por tienda en WooCommerce (pesos uruguayos), así que **no hay columna «Moneda»**: los precios se cargan en la moneda de la tienda y así lo explica la plantilla.

### Cómo se adaptaron los campos pedidos

| Pedido | En la plantilla | Destino en WooCommerce |
|---|---|---|
| SKU | SKU * (texto, conserva ceros) | `_sku` (llave de actualización) |
| Nombre | Nombre del producto * | título |
| Categoría / Subcategoría | Categoría * (lista) / Subcategoría (lista o nueva) | `product_cat` padre / hija |
| Descripción corta / completa | ídem | extracto / contenido (`wp_kses_post`) |
| Precio de venta / promocional | ídem (`QUITAR` borra la oferta) | `regular_price` / `sale_price` |
| Moneda | — (única por tienda) | ajuste de WooCommerce |
| Stock | Stock disponible (vacío = sin control) | `manage_stock` + `stock_quantity` |
| Color | **Color de luz** (frío / neutro / cálido) | atributo |
| Talle o medida | **Potencia** (10 W … 200 W) | atributo |
| Material | Material | atributo |
| — (propio del rubro) | Protección IP | atributo |
| Variantes | **Modelo (agrupa variantes)** | producto variable + variaciones |
| Imagen principal / adicionales | nombre de archivo o enlace | imagen destacada / galería |
| Destacado | Sí / No | `featured` |
| Estado | Activo / Inactivo | `publish` / `draft` |

Atributos: si la tienda ya tiene un atributo global con ese nombre (Productos → Atributos, ej. `pa_potencia`) se usa ese, así funcionan los filtros; si no, se crea como atributo propio del producto, sin tocar la configuración global.

## 2. Plantilla Excel

`entregables/Plantilla-carga-productos-Omio.xlsx` (misma base en `omio-theme/assets/importador/`), generada por `herramientas/generar_plantilla.py`.

- Hojas: **Instrucciones** (5 pasos, reglas, variantes, fotos, qué va en cada columna), **Productos** (1000 filas preparadas), **Ejemplos** (10 filas reales del catálogo: simple, variantes por potencia, potencia × color, oferta, agotado, SKU con ceros, inactivo) y **Opciones** (listas, protegida).
- Encabezados obligatorios en amarillo de marca (#FFC72C) con `*`, opcionales en negro Omio (#0B0C10). Fila superior con «OBLIGATORIO/Opcional» y una ayuda corta, y una nota en cada encabezado.
- Listas desplegables: Categoría (estricta), Subcategoría, Potencia, Color de luz, Material, IP (sugeridas, permiten valores nuevos con aviso), Destacado y Estado.
- Validaciones: SKU sin espacios y sin repetir, precio > 0, oferta menor al precio o `QUITAR`, stock entero ≥ 0, largo del nombre.
- Formato condicional: obligatorio vacío y SKU repetido en rojo; filas alternadas.
- Encabezados fijos (y SKU + Nombre fijos al desplazar a la derecha), filtros, SKU con formato texto, impresión a una página de ancho.
- **Plantilla actualizada**: al descargarla desde el panel, WordPress reescribe la hoja «Opciones» con las categorías, subcategorías y valores de atributos reales de la tienda y ajusta los rangos de las listas.

## 3. Importación en el panel

**Productos → Importar productos** (solo se carga en el panel: `is_admin()`).

Flujo: descargar plantilla → subir .xlsx → **vista previa** → confirmar → importación por lotes con barra de progreso → resumen e informe.

- **Vista previa** (no escribe nada): contadores de nuevos / a actualizar / sin cambios / filas rechazadas / avisos; filtros; para cada actualización, la lista de cambios («Precio: $ 592 → $ 650», «Se quita la oferta», «Stock: 5 → 40», categorías, estado, etc.); variantes agrupadas debajo de su modelo; aviso de categorías que se van a crear.
- **Errores detectados**: falta de obligatorios, SKU repetido (en el archivo), SKU con espacios, precio/stock/Sí-No/Estado inválidos, oferta ≥ precio, categoría mal escrita (con sugerencia «¿Quisiste decir…?»), variantes sin atributo que las distinga o duplicadas, modelo igual a un SKU, SKU que pertenece a otro producto o a una variante de otro modelo, SKU en la papelera, columnas desconocidas.
- **Nuevos vs. existentes** por SKU, sin duplicar. Celdas vacías = no se modifica. Un SKU de variante sin modelo actualiza esa variante (precio/stock); un SKU de producto con variantes actualiza sus datos generales.
- **Confirmación**: los productos existentes solo se modifican si se marca «Confirmo que se actualicen N productos existentes» (y un diálogo final). Sin esa casilla solo se crean los nuevos.
- **Sin importaciones parciales inconsistentes**: si una variante de un modelo tiene error, se rechaza el modelo entero; cada producto (padre + variantes) se guarda dentro de una **transacción** (`START TRANSACTION`/`ROLLBACK`): ante cualquier fallo se deshace completo y se eliminan las imágenes descargadas para él. Antes de guardar se vuelve a verificar que la tienda no haya cambiado desde la vista previa. Un solo proceso de importación a la vez (bloqueo).
- **Informe de errores** (.xlsx): Fila, SKU, Columna, Problema, Tipo (Error/Aviso) y Resultado; disponible en la vista previa y al final (incluye fallos y avisos de la ejecución).
- **Resumen final**: creados, actualizados, sin cambios, no actualizados (sin confirmar) y rechazados.
- Lectura de .xlsx propia (ZipArchive + XMLReader, sin Composer ni librerías externas, sin resolver entidades externas). Acepta archivos guardados con Excel, LibreOffice o Google Sheets; reconoce los encabezados por nombre (sin importar orden, tildes, mayúsculas ni `*`). Precios en formatos `1250`, `1250,50`, `1.250`, `$ 1.250,50`. Potencia `50`/`50w` → `50 W`. Máximo 5000 filas por archivo.

## 4. Fotos por SKU

Pestaña **2. Fotos**: se seleccionan o arrastran muchas fotos a la vez.

- `ARO001.jpg` → foto principal; `ARO001-2.jpg`, `ARO001-3.jpg` → galería en ese orden (también `_2` o ` (2)`). Primero se prueba el nombre completo como SKU, así funcionan SKU con guiones (`REFPOLI-050.jpg`). Mayúsculas/minúsculas indistintas.
- Si el SKU es de una variante, la foto queda como imagen de esa variante.
- Vista previa antes de subir (miniatura, SKU, producto, qué va a pasar) con errores claros (SKU inexistente, formato, dos fotos para la misma posición, peso). Reemplazar una foto existente exige confirmación; la anterior queda en Medios.
- Se suben de a una (evita límites del servidor) a la **biblioteca de Medios** de WordPress, el mismo almacenamiento actual, asociadas al producto y con texto alternativo.

## 5. Seguridad y compatibilidad

- Permisos: `edit_products` (Administrador y Gestor de la tienda) en página, AJAX y descargas; `upload_files` además para fotos. Nonces en todas las acciones. Vistas previas guardadas por usuario (transients de 2 h).
- Validación en el navegador (tipo y peso de archivo, nombres de fotos, confirmaciones) y **siempre** de nuevo en el servidor (extensión, firma ZIP, `is_uploaded_file`, tipo real de imagen).
- Sin cambios en el front ni en el diseño de la tienda: el único cambio fuera de `inc/importador/` y `assets/importador/` es la carga condicional en `functions.php` y la versión 1.1.0.
- Compatible con PHP 7.4+ y WordPress 6.0+ (requisitos que ya declara el tema). Requiere la extensión ZIP de PHP (estándar en hostings).

## 6. Pruebas ejecutadas

Entorno local aislado: WordPress 6.7.1 + WooCommerce 9.4.3 + MariaDB + PHP 8.3, tema activo. Scripts en `herramientas/pruebas/`.

| Prueba | Resultado |
|---|---|
| Planilla con 24 filas (6 válidas, 12 con errores a propósito, avisos) | 4 creados, 2 actualizados, 12 filas rechazadas con el motivo correcto |
| Datos guardados (precios con coma/punto, `QUITAR`, ceros iniciales, stock 0 → agotado, estado inactivo, destacado, descripciones, categoría › subcategoría, atributos, variantes potencia × color, rango de precios del variable) | Correcto |
| Reimportar la misma planilla | 0 nuevos, 6 «sin cambios»: no duplica |
| Actualización por SKU de variante y por SKU del modelo; modelo igual a un SKU simple existente | Correcto / rechazado con mensaje |
| Fallo forzado al guardar la 2.ª variante de un modelo | Se deshace todo (ni padre ni variantes quedan) |
| Atributo global existente (`pa_potencia`) | Se usa la taxonomía global y sus términos |
| 600 filas (300 simples + 100 modelos × 3 variantes) | 400 productos y 300 variantes en ~19 s, subcategoría nueva creada una sola vez |
| Archivo guardado de nuevo con LibreOffice | Mismo resultado |
| Archivo que no es Excel / CSV / planilla vacía | Mensajes claros, nada se importa |
| Navegador (Playwright): menú, descarga de plantilla con categorías reales, vista previa, filtros, informe, importación sin y con confirmación de actualizaciones, resumen | Correcto, sin errores de JavaScript propios |
| Permisos: usuario Cliente | 403 en la página, en AJAX y en la descarga |
| Fotos: 9 archivos (principal, galería, variante, `.JPG`, `.png`, SKU inexistente, `.txt`) | 7 asociadas, 2 rechazadas con motivo; reemplazo exige confirmación; orden de galería correcto |
| Ficha de producto y búsqueda en la tienda | Se ven con el diseño del tema, sin cambios |

## 7. Para publicar (cuando lo apruebes)

1. Backup de la base de datos y de `wp-content/uploads`.
2. Apariencia → Temas → Añadir nuevo → Subir `omio-theme.zip` → «Reemplazar el actual por el subido».
3. Probar con 2–3 productos (Productos → Importar productos) antes de la carga completa.

Limitaciones conocidas: un producto de tipo agrupado o externo no se modifica (se informa); las variantes por atributos que no están en la plantilla no se crean desde Excel; las imágenes por enlace dependen de que el sitio de origen permita la descarga.
