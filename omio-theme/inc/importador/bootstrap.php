<?php
/**
 * Importación masiva de productos (Productos → Importar productos).
 *
 * Solo se carga dentro del panel de administración: no agrega nada al
 * front de la tienda ni modifica su diseño.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-omio-xlsx.php';
require_once __DIR__ . '/class-omio-importer-columns.php';
require_once __DIR__ . '/class-omio-importer-store.php';
require_once __DIR__ . '/class-omio-importer.php';
require_once __DIR__ . '/class-omio-photos.php';
require_once __DIR__ . '/class-omio-import-admin.php';

Omio_Import_Admin::init();
