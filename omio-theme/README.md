# Tema WordPress — Omio Iluminación

## Instalación
1. WordPress → Apariencia → Temas → Añadir nuevo → Subir tema → `omio-theme.zip` → Activar.
2. Instalá/activá **WooCommerce** (la portada muestra los productos más vendidos automáticamente).
3. Ajustes → Lectura → "Una página estática" y elegí cualquier página como portada (el tema usa `front-page.php`).
4. Apariencia → Personalizar → **Omio**: colores de marca, tipografías (nombres de Google Fonts), textos de portada, contacto y redes.
5. Apariencia → Personalizar → Identidad del sitio: subí el logo oficial.
6. Apariencia → Menús: asigná un menú a "Menú principal" (si no, se usa uno por defecto).

## Categorías de WooCommerce que enlaza la portada (slugs)
`iluminacion-industrial`, `iluminacion-hogar`, `iluminacion-deportiva`, `iluminacion-solar`, `iluminacion-vial`, `linea-industrial-y-hogar`.
Si un slug no existe, el enlace va a la tienda. Las páginas `/linea-industrial-intemperie/` y `/linea-profesional/` se enlazan tal cual.

## Importar productos desde Excel (desde la versión 1.1.0)
Panel → **Productos → Importar productos** (Administrador y Gestor de la tienda).

1. **Descargar plantilla Excel**: incluye instrucciones, ejemplos y listas desplegables con las categorías reales de la tienda.
2. **Subir la planilla** completada: se muestra una vista previa (nuevos, a actualizar, sin cambios, errores). Nada se guarda hasta confirmar; actualizar productos existentes requiere una confirmación aparte.
3. **Fotos**: subir muchas a la vez nombradas con el SKU (`ARO001.jpg`, `ARO001-2.jpg`, `ARO001-3.jpg`).

- El SKU es la llave: si existe, el producto se actualiza (las celdas vacías no borran datos).
- Variantes: filas con el mismo valor en «Modelo (agrupa variantes)» forman un producto variable; el modelo es el SKU del producto padre.
- Cada producto (con todas sus variantes) se guarda dentro de una transacción: si algo falla, se deshace completo.
- Código: `inc/importador/` (solo se carga en el panel) y `assets/importador/`.
- La plantilla base se genera con `python3 herramientas/generar_plantilla.py` (en la raíz del repositorio). Si se cambia un encabezado, agregarlo como alias en `inc/importador/class-omio-importer-columns.php`.
- Requiere la extensión ZIP de PHP (habitual en cualquier hosting).
