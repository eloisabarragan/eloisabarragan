<?php
/**
 * Plugin Name:       Arosa – Importar productos
 * Description:       Carga y actualización masiva de productos desde Excel, con vista previa, informe de errores y fotos asociadas por SKU. Agrega «Productos → Importar productos» al panel.
 * Version:           1.0.0
 * Author:            Arosa
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 * WC requires at least: 7.0
 * License:           GPL-2.0-or-later
 * Text Domain:       arosa-importador
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'AROSA_IMP_VERSION', '1.0.0' );
define( 'AROSA_IMP_DIR', plugin_dir_path( __FILE__ ) );
define( 'AROSA_IMP_URL', plugin_dir_url( __FILE__ ) );

// Compatible con el almacenamiento de pedidos de WooCommerce (no toca pedidos).
add_action( 'before_woocommerce_init', function () {
	if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
		\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
	}
} );

// Solo se carga en el panel: no agrega nada al front de la tienda.
if ( is_admin() ) {
	add_action( 'plugins_loaded', function () {
		if ( ! class_exists( 'WooCommerce' ) ) {
			add_action( 'admin_notices', function () {
				if ( current_user_can( 'activate_plugins' ) ) {
					echo '<div class="notice notice-warning"><p><strong>Arosa – Importar productos</strong> necesita WooCommerce. Instalalo y activalo desde Plugins → Añadir nuevo.</p></div>';
				}
			} );
			return;
		}
		require_once AROSA_IMP_DIR . 'includes/class-arosa-xlsx.php';
		require_once AROSA_IMP_DIR . 'includes/class-arosa-importer-columns.php';
		require_once AROSA_IMP_DIR . 'includes/class-arosa-importer-store.php';
		require_once AROSA_IMP_DIR . 'includes/class-arosa-importer.php';
		require_once AROSA_IMP_DIR . 'includes/class-arosa-photos.php';
		require_once AROSA_IMP_DIR . 'includes/class-arosa-import-admin.php';
		Arosa_Import_Admin::init();
	} );
}
