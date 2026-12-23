=== Arosa – Importar productos ===
Requires at least: 6.0
Requires PHP: 7.4
Requires Plugins: woocommerce

Carga y actualización masiva de productos de WooCommerce desde Excel, con fotos asociadas por SKU.

== Instalación ==
1. Instalar y activar WooCommerce.
2. Plugins → Añadir nuevo → Subir plugin → arosa-importador.zip → Activar.
3. Aparece «Productos → Importar productos» (Administrador y Gestor de la tienda).

== Qué hace ==
* Descarga de la plantilla Excel con las categorías y valores reales de la tienda.
* Vista previa antes de guardar: nuevos, a actualizar, sin cambios, errores y avisos.
* Actualiza por SKU sin duplicar; los productos existentes solo cambian si se confirma.
* Productos con variantes (Color, Talle o medida, Material) agrupados por «Modelo».
* Cada producto se guarda en una transacción: si algo falla, no queda a medias.
* Informe de errores descargable (fila, SKU, campo, motivo) y resumen final.
* Fotos por SKU: ARO001.jpg (principal), ARO001-2.jpg, ARO001-3.jpg (galería), SKU de variante = foto de la variante.

No agrega nada al frente de la tienda ni modifica el tema.

== Desinstalación ==
Desactivar y borrar el plugin. Los productos y fotos importados quedan en WooCommerce.
