<?php
/**
 * Vista: Productos → Importar productos.
 *
 * @var string $template_url
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$template_url = wp_nonce_url( admin_url( 'admin-post.php?action=arosa_import_template' ), Arosa_Import_Admin::NONCE );
$max_upload   = size_format( wp_max_upload_size() );
?>
<div class="wrap arosa-imp">
	<h1 class="arosa-imp__title"><?php esc_html_e( 'Importar productos', 'arosa-importador' ); ?></h1>
	<p class="arosa-imp__lead"><?php esc_html_e( 'Cargá o actualizá cientos de productos desde una planilla de Excel y asociá las fotos automáticamente por SKU. Antes de guardar vas a ver una vista previa: nada cambia en la tienda hasta que confirmes.', 'arosa-importador' ); ?></p>

	<nav class="nav-tab-wrapper arosa-imp__tabs" role="tablist">
		<a href="#planilla" class="nav-tab nav-tab-active" role="tab" aria-selected="true" data-arosa-tab="planilla"><?php esc_html_e( '1. Planilla de productos', 'arosa-importador' ); ?></a>
		<a href="#fotos" class="nav-tab" role="tab" aria-selected="false" data-arosa-tab="fotos"><?php esc_html_e( '2. Fotos', 'arosa-importador' ); ?></a>
	</nav>

	<!-- =================== PLANILLA =================== -->
	<section class="arosa-imp__panel" id="arosa-tab-planilla" role="tabpanel">

		<div class="arosa-imp__steps">
			<div class="arosa-imp__card">
				<span class="arosa-imp__num">1</span>
				<h2><?php esc_html_e( 'Descargá la plantilla', 'arosa-importador' ); ?></h2>
				<p><?php esc_html_e( 'Trae instrucciones, ejemplos y listas desplegables con las categorías actuales de la tienda.', 'arosa-importador' ); ?></p>
				<a class="button button-primary arosa-imp__btn" href="<?php echo esc_url( $template_url ); ?>">
					<span class="dashicons dashicons-download" aria-hidden="true"></span>
					<?php esc_html_e( 'Descargar plantilla Excel', 'arosa-importador' ); ?>
				</a>
			</div>

			<div class="arosa-imp__card">
				<span class="arosa-imp__num">2</span>
				<h2><?php esc_html_e( 'Subí la planilla completada', 'arosa-importador' ); ?></h2>
				<form id="arosa-imp-form" class="arosa-imp__drop" data-arosa-drop>
					<input type="file" id="arosa-imp-file" name="planilla" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="arosa-imp__file">
					<label for="arosa-imp-file">
						<span class="dashicons dashicons-media-spreadsheet" aria-hidden="true"></span>
						<strong data-arosa-filename><?php esc_html_e( 'Elegí el archivo o arrastralo acá', 'arosa-importador' ); ?></strong>
						<small><?php printf( esc_html__( 'Excel .xlsx · máximo %s', 'arosa-importador' ), esc_html( $max_upload ) ); ?></small>
					</label>
					<button type="submit" class="button button-primary arosa-imp__btn" disabled data-arosa-analyze>
						<?php esc_html_e( 'Ver vista previa', 'arosa-importador' ); ?>
					</button>
				</form>
			</div>
		</div>

		<div class="arosa-imp__msg" data-arosa-msg hidden role="alert"></div>

		<!-- Vista previa -->
		<div class="arosa-imp__preview" data-arosa-preview hidden>
			<div class="arosa-imp__head">
				<h2><?php esc_html_e( 'Vista previa', 'arosa-importador' ); ?> <span class="arosa-imp__file-name" data-arosa-preview-file></span></h2>
				<a class="button" href="#" data-arosa-report><span class="dashicons dashicons-media-spreadsheet" aria-hidden="true"></span> <?php esc_html_e( 'Descargar informe de errores', 'arosa-importador' ); ?></a>
			</div>
			<div class="arosa-imp__stats" data-arosa-stats></div>
			<div class="arosa-imp__notice" data-arosa-newterms hidden></div>

			<div class="arosa-imp__filters" role="group" aria-label="<?php esc_attr_e( 'Filtrar', 'arosa-importador' ); ?>" data-arosa-filters></div>
			<div class="arosa-imp__table-wrap">
				<table class="widefat striped arosa-imp__table">
					<thead>
						<tr>
							<th class="col-row"><?php esc_html_e( 'Fila', 'arosa-importador' ); ?></th>
							<th class="col-sku"><?php esc_html_e( 'SKU', 'arosa-importador' ); ?></th>
							<th><?php esc_html_e( 'Producto', 'arosa-importador' ); ?></th>
							<th class="col-act"><?php esc_html_e( 'Qué va a pasar', 'arosa-importador' ); ?></th>
							<th><?php esc_html_e( 'Detalle', 'arosa-importador' ); ?></th>
						</tr>
					</thead>
					<tbody data-arosa-rows></tbody>
				</table>
			</div>

			<div class="arosa-imp__confirm" data-arosa-confirm>
				<label class="arosa-imp__check" data-arosa-updates-wrap hidden>
					<input type="checkbox" data-arosa-updates>
					<span data-arosa-updates-text></span>
				</label>
				<div class="arosa-imp__actions">
					<button type="button" class="button button-primary button-hero arosa-imp__btn" data-arosa-run disabled></button>
					<button type="button" class="button button-link" data-arosa-cancel><?php esc_html_e( 'Cancelar', 'arosa-importador' ); ?></button>
				</div>
				<p class="description" data-arosa-run-note></p>
			</div>
		</div>

		<!-- Progreso y resultado -->
		<div class="arosa-imp__progress" data-arosa-progress hidden>
			<h2 data-arosa-progress-title><?php esc_html_e( 'Importando…', 'arosa-importador' ); ?></h2>
			<div class="arosa-imp__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-arosa-bar></span></div>
			<p data-arosa-progress-text><?php esc_html_e( 'No cierres esta página hasta que termine.', 'arosa-importador' ); ?></p>
		</div>
		<div class="arosa-imp__result" data-arosa-result hidden></div>
	</section>

	<!-- =================== FOTOS =================== -->
	<section class="arosa-imp__panel" id="arosa-tab-fotos" role="tabpanel" hidden>
		<div class="arosa-imp__card arosa-imp__card--wide">
			<h2><?php esc_html_e( 'Subí las fotos nombradas con el SKU', 'arosa-importador' ); ?></h2>
			<p><?php esc_html_e( 'Se asocian solas a cada producto según el nombre del archivo:', 'arosa-importador' ); ?></p>
			<ul class="arosa-imp__examples">
				<li><code>ARO001.jpg</code> → <?php esc_html_e( 'foto principal del producto con SKU ARO001', 'arosa-importador' ); ?></li>
				<li><code>ARO001-2.jpg</code> → <?php esc_html_e( 'segunda foto', 'arosa-importador' ); ?></li>
				<li><code>ARO001-3.jpg</code> → <?php esc_html_e( 'tercera foto', 'arosa-importador' ); ?></li>
			</ul>
			<p class="description"><?php esc_html_e( 'Si el SKU es de una variante (por ejemplo ANI-PLATA-16.jpg), la foto se muestra al elegir esa variante. Importá primero la planilla: los productos tienen que existir.', 'arosa-importador' ); ?></p>
			<?php if ( ! current_user_can( 'upload_files' ) ) : ?>
				<div class="notice notice-warning inline"><p><?php esc_html_e( 'Tu usuario no tiene permiso para subir archivos.', 'arosa-importador' ); ?></p></div>
			<?php else : ?>
				<div class="arosa-imp__drop arosa-imp__drop--photos" data-arosa-photo-drop>
					<input type="file" id="arosa-photos" multiple accept="image/jpeg,image/png,image/webp,image/gif" class="arosa-imp__file">
					<label for="arosa-photos">
						<span class="dashicons dashicons-format-gallery" aria-hidden="true"></span>
						<strong><?php esc_html_e( 'Elegí las fotos o arrastralas acá', 'arosa-importador' ); ?></strong>
						<small><?php esc_html_e( 'Podés seleccionar muchas a la vez · JPG, PNG o WEBP', 'arosa-importador' ); ?></small>
					</label>
				</div>
			<?php endif; ?>
		</div>

		<div class="arosa-imp__msg" data-arosa-photo-msg hidden role="alert"></div>

		<div class="arosa-imp__preview" data-arosa-photo-preview hidden>
			<div class="arosa-imp__stats" data-arosa-photo-stats></div>
			<div class="arosa-imp__table-wrap">
				<table class="widefat striped arosa-imp__table">
					<thead>
						<tr>
							<th class="col-thumb"></th>
							<th><?php esc_html_e( 'Archivo', 'arosa-importador' ); ?></th>
							<th class="col-sku"><?php esc_html_e( 'SKU', 'arosa-importador' ); ?></th>
							<th><?php esc_html_e( 'Producto', 'arosa-importador' ); ?></th>
							<th><?php esc_html_e( 'Qué va a pasar', 'arosa-importador' ); ?></th>
						</tr>
					</thead>
					<tbody data-arosa-photo-rows></tbody>
				</table>
			</div>
			<div class="arosa-imp__confirm">
				<label class="arosa-imp__check" data-arosa-replace-wrap hidden>
					<input type="checkbox" data-arosa-replace>
					<span data-arosa-replace-text></span>
				</label>
				<div class="arosa-imp__actions">
					<button type="button" class="button button-primary button-hero arosa-imp__btn" data-arosa-photo-run disabled></button>
					<button type="button" class="button button-link" data-arosa-photo-cancel><?php esc_html_e( 'Cancelar', 'arosa-importador' ); ?></button>
				</div>
			</div>
		</div>
	</section>
</div>
