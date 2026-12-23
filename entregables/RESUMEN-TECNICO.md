# Arosa – Importar productos · Resumen técnico

## Qué es
Un **plugin de WordPress independiente** (`arosa-importador/`, instalable con `arosa-importador.zip`) que agrega
**Productos → Importar productos** al panel de WooCommerce. No depende del tema ni lo modifica, y no agrega nada
al frente de la tienda (solo se carga dentro del panel).

Requisitos: WordPress 6.0+, PHP 7.4+ (con `zip` y `xmlreader`, presentes en cualquier hosting estándar), WooCommerce 7+.
Sin Composer ni librerías externas. Si WooCommerce no está activo, el plugin no carga y muestra un aviso.

## Instalación (cuando lo apruebes)
1. Instalar y activar WooCommerce (la tienda todavía no existe).
2. Plugins → Añadir nuevo → Subir plugin → `arosa-importador.zip` → Activar.
3. Crear el usuario de la clienta con el rol **Gestor de la tienda** (tiene acceso al importador; no puede
   instalar plugins ni tocar el sitio).

## Planilla (`entregables/Plantilla-carga-productos-Arosa.xlsx`)
Hojas: Instrucciones · Productos · Ejemplos · Opciones (protegida, alimenta las listas).

| Columna | Oblig. | Se guarda en WooCommerce como |
|---|---|---|
| SKU | Sí | SKU (texto: conserva ceros iniciales). Llave para actualizar |
| Nombre del producto | Sí* | Nombre |
| Categoría / Subcategoría | Sí* / No | Categoría de producto (la subcategoría se crea como hija) |
| Precio de venta / Precio promocional | Sí* / No | Precio normal / rebajado (`QUITAR` borra la oferta) |
| Stock disponible | No | Gestión de stock + cantidad (0 = agotado; vacío = sin control) |
| Modelo (agrupa variantes) | No | Producto variable: el modelo es el SKU del padre, cada fila una variación |
| Color · Talle o medida · Material | No | Atributos (usa los globales `pa_*` si existen; si no, atributos del producto) |
| Descripción corta / completa | No | Extracto / contenido |
| Imagen principal / Imágenes adicionales | No | Imagen destacada / galería (archivo de Medios o URL) |
| Destacado / Estado | No | Destacado · Activo = publicado, Inactivo = borrador |

\* Obligatorio para productos nuevos. En actualizaciones solo se cambian las columnas con datos.

Moneda: la configurada en WooCommerce (no hay columna Moneda porque WooCommerce maneja una sola moneda
por tienda; una columna así no tendría dónde guardarse).

Validaciones en Excel: listas desplegables, SKU sin espacios y sin repetir (celda roja), precio > 0,
oferta menor al precio, stock entero ≥ 0, Sí/No, Activo/Inactivo, encabezados fijos y filtros.
Al descargar la plantilla desde el panel, la hoja Opciones se rellena con las categorías, colores, talles
y materiales reales de la tienda (`assets/opciones-iniciales.json` son los valores iniciales de joyería).

## Cómo funciona la importación
1. **Análisis (no escribe nada):** lee el .xlsx (lector propio con ZipArchive/XMLReader), valida cada fila en
   el servidor (además de la validación de Excel y del navegador), detecta SKU repetidos, categorías mal
   escritas (con sugerencia), SKU en la papelera, variantes incompletas; separa nuevos / a actualizar / sin
   cambios y muestra el detalle de cada cambio («Precio: $ 690 → $ 750»).
2. **Confirmación:** los productos existentes solo se modifican si se marca la casilla de confirmación.
3. **Importación por lotes** (5 productos por pedido, con reintentos) para no chocar con límites de tiempo del
   hosting. Cada producto (con todas sus variantes) se guarda dentro de una **transacción**: si algo falla, se
   revierte entero. Antes de guardar se vuelve a comprobar que nadie haya cambiado ese SKU entre medio, y un
   bloqueo impide dos importaciones a la vez.
4. **Resultado:** creados / actualizados / sin cambios / rechazados, e informe .xlsx (fila, SKU, campo, motivo).

Fotos: multi-subida; `ARO001.jpg` = principal, `ARO001-2.jpg`… = galería en orden, `SKU-de-variante.jpg` = foto
de esa variante. Muestra a qué producto va cada foto antes de subir y pide confirmación si reemplaza otra
(la anterior queda en Medios). JPG/PNG/WEBP, hasta 15 MB.

Seguridad: capacidad `edit_products` (Administrador y Gestor de la tienda), nonces en cada acción, planes de
importación guardados por usuario (transient de 2 h), salida escapada, solo .xlsx/imágenes.

## Pruebas realizadas (WordPress 6.7.1 + WooCommerce 9.4.3 local, tienda vacía; nunca en producción)
Scripts en `herramientas/pruebas/` (ver su README).

- **Planilla con 24 filas de casos reales y erróneos:** 4 creados, 2 actualizados, 12 filas rechazadas con su
  motivo. Verificado en la base: precios con punto/coma (`1.290` → 1290, `1490,50`), `QUITAR`, `00125` conserva
  ceros, `40cm` → `40 cm`, `plateado` → `Plateado`, stock 0 = agotado, Inactivo = borrador, categorías y
  subcategorías creadas desde cero, collar con 3 largos, anillo con talle × color (4 variaciones), nueva variante
  agregada a un producto existente.
- **Segunda subida del mismo archivo:** 0 nuevos, 6 sin cambios (no duplica).
- **Actualizar por SKU** una variante y un producto padre; modelo igual a un SKU → error claro.
- **Transacción:** fallo forzado en la 2.ª variante → no queda ni el producto ni ninguna variante.
- **Volumen:** 600 filas (300 simples + 100 anillos × 3 talles) en ~19 s; segunda pasada: 400 sin cambios.
- **Hoja «Ejemplos» copiada tal cual** y archivo re-guardado con LibreOffice: mismos resultados.
- **Navegador (Playwright):** el rol Cliente recibe 403 en la pantalla, en las acciones y en la descarga; el
  Gestor ve el menú; la plantilla descargada trae las categorías de la tienda; un .csv y un archivo falso se
  rechazan con mensaje claro; sin confirmar no se actualiza ningún existente; con confirmación sí; los informes
  se descargan; fotos: 8 asociadas, 2 rechazadas (SKU inexistente, .txt), reemplazo pide confirmación; la tienda
  sigue respondiendo.
- **Instalación desde el ZIP** con «Subir plugin»: activa y muestra la pantalla; sin WooCommerce muestra el aviso.

## Archivos
- `arosa-importador/` y `arosa-importador.zip` — el plugin.
- `herramientas/generar_plantilla.py` — genera la plantilla (base del plugin + copia para la clienta).
- `herramientas/pruebas/` — pruebas.
- `entregables/` — plantilla, instructivo PDF (fuente en `fuentes/`), mensaje de WhatsApp, capturas.

El tema `omio-theme` quedó exactamente como estaba antes de este trabajo.

## Pendiente de tu aprobación
Nada está publicado. Falta: instalar WooCommerce + el plugin en el WordPress de Arosa y crear el usuario de la clienta.
Si definen colores o logo de Arosa, se cambian en `herramientas/generar_plantilla.py`, `assets/importador.css` y
`entregables/fuentes/instructivo-clienta.html`.
