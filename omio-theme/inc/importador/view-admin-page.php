<?php
/**
 * Vista: Productos → Importar productos.
 *
 * @var string $template_url
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$template_url = wp_nonce_url( admin_url( 'admin-post.php?action=omio_import_template' ), Omio_Import_Admin::NONCE );
$max_upload   = size_format( wp_max_upload_size() );
?>
<div class="wrap omio-imp">
	<h1 class="omio-imp__title"><?php esc_html_e( 'Importar productos', 'omio' ); ?></h1>
	<p class="omio-imp__lead"><?php esc_html_e( 'Cargá o actualizá cientos de productos desde una planilla de Excel y asociá las fotos automáticamente por SKU. Antes de guardar vas a ver una vista previa: nada cambia en la tienda hasta que confirmes.', 'omio' ); ?></p>

	<nav class="nav-tab-wrapper omio-imp__tabs" role="tablist">
		<a href="#planilla" class="nav-tab nav-tab-active" role="tab" aria-selected="true" data-omio-tab="planilla"><?php esc_html_e( '1. Planilla de productos', 'omio' ); ?></a>
		<a href="#fotos" class="nav-tab" role="tab" aria-selected="false" data-omio-tab="fotos"><?php esc_html_e( '2. Fotos', 'omio' ); ?></a>
	</nav>

	<!-- =================== PLANILLA =================== -->
	<section class="omio-imp__panel" id="omio-tab-planilla" role="tabpanel">

		<div class="omio-imp__steps">
			<div class="omio-imp__card">
				<span class="omio-imp__num">1</span>
				<h2><?php esc_html_e( 'Descargá la plantilla', 'omio' ); ?></h2>
				<p><?php esc_html_e( 'Trae instrucciones, ejemplos y listas desplegables con las categorías actuales de la tienda.', 'omio' ); ?></p>
				<a class="button button-primary omio-imp__btn" href="<?php echo esc_url( $template_url ); ?>">
					<span class="dashicons dashicons-download" aria-hidden="true"></span>
					<?php esc_html_e( 'Descargar plantilla Excel', 'omio' ); ?>
				</a>
			</div>

			<div class="omio-imp__card">
				<span class="omio-imp__num">2</span>
				<h2><?php esc_html_e( 'Subí la planilla completada', 'omio' ); ?></h2>
				<form id="omio-imp-form" class="omio-imp__drop" data-omio-drop>
					<input type="file" id="omio-imp-file" name="planilla" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="omio-imp__file">
					<label for="omio-imp-file">
						<span class="dashicons dashicons-media-spreadsheet" aria-hidden="true"></span>
						<strong data-omio-filename><?php esc_html_e( 'Elegí el archivo o arrastralo acá', 'omio' ); ?></strong>
						<small><?php printf( esc_html__( 'Excel .xlsx · máximo %s', 'omio' ), esc_html( $max_upload ) ); ?></small>
					</label>
					<button type="submit" class="button button-primary omio-imp__btn" disabled data-omio-analyze>
						<?php esc_html_e( 'Ver vista previa', 'omio' ); ?>
					</button>
				</form>
			</div>
		</div>

		<div class="omio-imp__msg" data-omio-msg hidden role="alert"></div>

		<!-- Vista previa -->
		<div class="omio-imp__preview" data-omio-preview hidden>
			<div class="omio-imp__head">
				<h2><?php esc_html_e( 'Vista previa', 'omio' ); ?> <span class="omio-imp__file-name" data-omio-preview-file></span></h2>
				<a class="button" href="#" data-omio-report><span class="dashicons dashicons-media-spreadsheet" aria-hidden="true"></span> <?php esc_html_e( 'Descargar informe de errores', 'omio' ); ?></a>
			</div>
			<div class="omio-imp__stats" data-omio-stats></div>
			<div class="omio-imp__notice" data-omio-newterms hidden></div>

			<div class="omio-imp__filters" role="group" aria-label="<?php esc_attr_e( 'Filtrar', 'omio' ); ?>" data-omio-filters></div>
			<div class="omio-imp__table-wrap">
				<table class="widefat striped omio-imp__table">
					<thead>
						<tr>
							<th class="col-row"><?php esc_html_e( 'Fila', 'omio' ); ?></th>
							<th class="col-sku"><?php esc_html_e( 'SKU', 'omio' ); ?></th>
							<th><?php esc_html_e( 'Producto', 'omio' ); ?></th>
							<th class="col-act"><?php esc_html_e( 'Qué va a pasar', 'omio' ); ?></th>
							<th><?php esc_html_e( 'Detalle', 'omio' ); ?></th>
						</tr>
					</thead>
					<tbody data-omio-rows></tbody>
				</table>
			</div>

			<div class="omio-imp__confirm" data-omio-confirm>
				<label class="omio-imp__check" data-omio-updates-wrap hidden>
					<input type="checkbox" data-omio-updates>
					<span data-omio-updates-text></span>
				</label>
				<div class="omio-imp__actions">
					<button type="button" class="button button-primary button-hero omio-imp__btn" data-omio-run disabled></button>
					<button type="button" class="button button-link" data-omio-cancel><?php esc_html_e( 'Cancelar', 'omio' ); ?></button>
				</div>
				<p class="description" data-omio-run-note></p>
			</div>
		</div>

		<!-- Progreso y resultado -->
		<div class="omio-imp__progress" data-omio-progress hidden>
			<h2 data-omio-progress-title><?php esc_html_e( 'Importando…', 'omio' ); ?></h2>
			<div class="omio-imp__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-omio-bar></span></div>
			<p data-omio-progress-text><?php esc_html_e( 'No cierres esta página hasta que termine.', 'omio' ); ?></p>
		</div>
		<div class="omio-imp__result" data-omio-result hidden></div>
	</section>

	<!-- =================== FOTOS =================== -->
	<section class="omio-imp__panel" id="omio-tab-fotos" role="tabpanel" hidden>
		<div class="omio-imp__card omio-imp__card--wide">
			<h2><?php esc_html_e( 'Subí las fotos nombradas con el SKU', 'omio' ); ?></h2>
			<p><?php esc_html_e( 'Se asocian solas a cada producto según el nombre del archivo:', 'omio' ); ?></p>
			<ul class="omio-imp__examples">
				<li><code>ARO001.jpg</code> → <?php esc_html_e( 'foto principal del producto con SKU ARO001', 'omio' ); ?></li>
				<li><code>ARO001-2.jpg</code> → <?php esc_html_e( 'segunda foto', 'omio' ); ?></li>
				<li><code>ARO001-3.jpg</code> → <?php esc_html_e( 'tercera foto', 'omio' ); ?></li>
			</ul>
			<p class="description"><?php esc_html_e( 'Si el SKU es de una variante (por ejemplo REFPOLI-100.jpg), la foto se muestra al elegir esa variante. Importá primero la planilla: los productos tienen que existir.', 'omio' ); ?></p>
			<?php if ( ! current_user_can( 'upload_files' ) ) : ?>
				<div class="notice notice-warning inline"><p><?php esc_html_e( 'Tu usuario no tiene permiso para subir archivos.', 'omio' ); ?></p></div>
			<?php else : ?>
				<div class="omio-imp__drop omio-imp__drop--photos" data-omio-photo-drop>
					<input type="file" id="omio-photos" multiple accept="image/jpeg,image/png,image/webp,image/gif" class="omio-imp__file">
					<label for="omio-photos">
						<span class="dashicons dashicons-format-gallery" aria-hidden="true"></span>
						<strong><?php esc_html_e( 'Elegí las fotos o arrastralas acá', 'omio' ); ?></strong>
						<small><?php esc_html_e( 'Podés seleccionar muchas a la vez · JPG, PNG o WEBP', 'omio' ); ?></small>
					</label>
				</div>
			<?php endif; ?>
		</div>

		<div class="omio-imp__msg" data-omio-photo-msg hidden role="alert"></div>

		<div class="omio-imp__preview" data-omio-photo-preview hidden>
			<div class="omio-imp__stats" data-omio-photo-stats></div>
			<div class="omio-imp__table-wrap">
				<table class="widefat striped omio-imp__table">
					<thead>
						<tr>
							<th class="col-thumb"></th>
							<th><?php esc_html_e( 'Archivo', 'omio' ); ?></th>
							<th class="col-sku"><?php esc_html_e( 'SKU', 'omio' ); ?></th>
							<th><?php esc_html_e( 'Producto', 'omio' ); ?></th>
							<th><?php esc_html_e( 'Qué va a pasar', 'omio' ); ?></th>
						</tr>
					</thead>
					<tbody data-omio-photo-rows></tbody>
				</table>
			</div>
			<div class="omio-imp__confirm">
				<label class="omio-imp__check" data-omio-replace-wrap hidden>
					<input type="checkbox" data-omio-replace>
					<span data-omio-replace-text></span>
				</label>
				<div class="omio-imp__actions">
					<button type="button" class="button button-primary button-hero omio-imp__btn" data-omio-photo-run disabled></button>
					<button type="button" class="button button-link" data-omio-photo-cancel><?php esc_html_e( 'Cancelar', 'omio' ); ?></button>
				</div>
			</div>
		</div>
	</section>
</div>
