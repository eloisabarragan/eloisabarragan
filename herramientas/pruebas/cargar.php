<?php
// Carga las clases del plugin (en «wp eval» no se está en el panel).
if ( ! class_exists( 'Arosa_Importer' ) ) {
	foreach ( array( 'xlsx', 'importer-columns', 'importer-store', 'importer', 'photos', 'import-admin' ) as $f ) {
		require_once WP_PLUGIN_DIR . '/arosa-importador/includes/class-arosa-' . $f . '.php';
	}
}
