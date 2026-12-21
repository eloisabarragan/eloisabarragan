<?php
/**
 * Pantalla «Productos → Importar productos» del panel de WordPress.
 *
 * Seguridad: todas las acciones exigen el permiso `edit_products` (Administrador
 * y Gestor de la tienda de WooCommerce), nonce válido, y la subida de fotos
 * además `upload_files`. Nada se guarda en productos hasta que se confirma.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Omio_Import_Admin {

	const CAP         = 'edit_products';
	const SLUG        = 'omio-importar';
	const NONCE       = 'omio_import';
	const BATCH       = 5;   // productos por petición
	const TTL         = 7200; // la vista previa vale 2 horas
	const PHOTO_MAX_MB = 15;

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 60 );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'admin_post_omio_import_template', array( __CLASS__, 'download_template' ) );
		add_action( 'admin_post_omio_import_report', array( __CLASS__, 'download_report' ) );
		add_action( 'wp_ajax_omio_import_analyze', array( __CLASS__, 'ajax_analyze' ) );
		add_action( 'wp_ajax_omio_import_run', array( __CLASS__, 'ajax_run' ) );
		add_action( 'wp_ajax_omio_photos_check', array( __CLASS__, 'ajax_photos_check' ) );
		add_action( 'wp_ajax_omio_photos_upload', array( __CLASS__, 'ajax_photos_upload' ) );
	}

	public static function menu() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			return;
		}
		add_submenu_page(
			'edit.php?post_type=product',
			__( 'Importar productos', 'omio' ),
			__( 'Importar productos', 'omio' ),
			self::CAP,
			self::SLUG,
			array( __CLASS__, 'render' )
		);
	}

	public static function page_url() {
		return admin_url( 'edit.php?post_type=product&page=' . self::SLUG );
	}

	public static function assets( $hook ) {
		if ( 'product_page_' . self::SLUG !== $hook ) {
			return;
		}
		$base = get_template_directory_uri() . '/assets/importador/';
		wp_enqueue_style( 'omio-importador', $base . 'importador.css', array(), OMIO_VERSION );
		wp_enqueue_script( 'omio-importador', $base . 'importador.js', array(), OMIO_VERSION, true );
		wp_localize_script( 'omio-importador', 'OmioImport', array(
			'ajax'        => admin_url( 'admin-ajax.php' ),
			'nonce'       => wp_create_nonce( self::NONCE ),
			'reportUrl'   => wp_nonce_url( admin_url( 'admin-post.php?action=omio_import_report' ), self::NONCE ),
			'productsUrl' => admin_url( 'edit.php?post_type=product' ),
			'editUrl'     => admin_url( 'post.php?action=edit&post=' ),
			'maxUpload'   => (int) wp_max_upload_size(),
			'photoMax'    => min( (int) wp_max_upload_size(), self::PHOTO_MAX_MB * MB_IN_BYTES ),
			'canUpload'   => current_user_can( 'upload_files' ),
			'extensions'  => Omio_Photos::EXTENSIONS,
		) );
	}

	public static function render() {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'No tenés permiso para importar productos.', 'omio' ) );
		}
		require __DIR__ . '/view-admin-page.php';
	}

	/* ------------------------------------------------------------------
	 * Seguridad y almacenamiento temporal
	 * --------------------------------------------------------------- */

	private static function guard( $cap = self::CAP ) {
		if ( ! current_user_can( $cap ) ) {
			wp_send_json_error( array( 'message' => 'No tenés permiso para hacer esta acción.' ), 403 );
		}
		if ( ! check_ajax_referer( self::NONCE, 'nonce', false ) ) {
			wp_send_json_error( array( 'message' => 'La sesión expiró. Recargá la página e intentá de nuevo.' ), 403 );
		}
	}

	private static function key( $token, $suffix = 'plan' ) {
		return 'omio_imp_' . $suffix . '_' . get_current_user_id() . '_' . preg_replace( '/[^A-Za-z0-9]/', '', (string) $token );
	}

	private static function get_plan( $token ) {
		$plan = get_transient( self::key( $token ) );
		return is_array( $plan ) ? $plan : null;
	}

	/* ------------------------------------------------------------------
	 * Plantilla
	 * --------------------------------------------------------------- */

	public static function download_template() {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'No tenés permiso para descargar la plantilla.', 'omio' ), 403 );
		}
		check_admin_referer( self::NONCE );

		$base = get_template_directory() . '/assets/importador/plantilla-productos-omio.xlsx';
		$tmp  = wp_tempnam( 'omio-plantilla' );
		try {
			list( $main, $sub ) = Omio_Importer_Store::category_lists();
			$defaults           = self::template_defaults();
			$merge              = function ( $live, $def ) {
				$all = array();
				foreach ( array_merge( $live, $def ) as $v ) {
					$all[ Omio_Importer_Columns::normalize( $v ) ] = $v;
				}
				return array_values( $all );
			};
			$columns = array(
				$main ? $main : $defaults[0],
				$merge( $sub, $defaults[1] ),
			);
			$labels = array_values( Omio_Importer_Columns::attributes() );
			foreach ( $labels as $i => $label ) {
				$columns[] = $merge( $defaults[ $i + 2 ], Omio_Importer_Store::attribute_values( $label ) );
			}
			Omio_Xlsx_Template::build( $base, $tmp, $columns );
		} catch ( Exception $e ) {
			// Si algo falla, se entrega la plantilla base sin actualizar.
			copy( $base, $tmp );
		}
		self::send_file( $tmp, 'Plantilla-carga-productos-Omio.xlsx' );
	}

	/** Valores iniciales (los mismos que trae la plantilla base). */
	private static function template_defaults() {
		return array(
			array( 'Iluminación Industrial', 'Iluminación Hogar', 'Iluminación Deportiva', 'Iluminación Solar', 'Iluminación Vial', 'Línea Industrial y Hogar' ),
			array( 'Reflectores LED', 'Campanas LED', 'Reflectores solares', 'Luminarias viales', 'Luminarias viales solares', 'Reflectores a batería' ),
			array( '10 W', '20 W', '30 W', '50 W', '60 W', '90 W', '100 W', '150 W', '200 W' ),
			array( 'Blanco frío', 'Blanco neutro', 'Blanco cálido' ),
			array( 'Policarbonato', 'Aluminio', 'Aluminio y vidrio templado', 'ABS' ),
			array( 'IP65', 'IP66', 'IP67', 'IP68' ),
		);
	}

	private static function send_file( $path, $name ) {
		nocache_headers();
		header( 'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' );
		header( 'Content-Disposition: attachment; filename="' . $name . '"' );
		header( 'Content-Length: ' . filesize( $path ) );
		readfile( $path ); // phpcs:ignore
		@unlink( $path ); // phpcs:ignore
		exit;
	}

	/* ------------------------------------------------------------------
	 * Análisis (vista previa)
	 * --------------------------------------------------------------- */

	public static function ajax_analyze() {
		self::guard();
		if ( empty( $_FILES['planilla'] ) || ! is_array( $_FILES['planilla'] ) ) {
			wp_send_json_error( array( 'message' => 'Elegí el archivo Excel completado.' ) );
		}
		$file = $_FILES['planilla']; // phpcs:ignore
		if ( UPLOAD_ERR_OK !== (int) $file['error'] ) {
			$msg = in_array( (int) $file['error'], array( UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE ), true )
				? sprintf( 'El archivo supera el máximo permitido por el servidor (%s).', size_format( wp_max_upload_size() ) )
				: 'No se pudo subir el archivo. Intentá de nuevo.';
			wp_send_json_error( array( 'message' => $msg ) );
		}
		$name = sanitize_file_name( wp_unslash( $file['name'] ) );
		$ext  = strtolower( pathinfo( $name, PATHINFO_EXTENSION ) );
		if ( 'xlsx' !== $ext ) {
			$hint = in_array( $ext, array( 'xls', 'csv', 'ods', 'numbers' ), true )
				? ' Abrilo y usá «Guardar como» → «Libro de Excel (.xlsx)».'
				: '';
			wp_send_json_error( array( 'message' => 'El archivo tiene que ser un Excel .xlsx.' . $hint ) );
		}
		$fh    = fopen( $file['tmp_name'], 'rb' ); // phpcs:ignore
		$magic = $fh ? fread( $fh, 4 ) : ''; // phpcs:ignore
		if ( $fh ) {
			fclose( $fh ); // phpcs:ignore
		}
		if ( "PK\x03\x04" !== $magic || ! is_uploaded_file( $file['tmp_name'] ) ) {
			wp_send_json_error( array( 'message' => 'El archivo no es un Excel válido. Guardalo como «Libro de Excel (.xlsx)».' ) );
		}

		wc_set_time_limit( 120 );
		try {
			$importer = new Omio_Importer();
			$plan     = $importer->analyze( $file['tmp_name'], $name );
		} catch ( Omio_Xlsx_Exception $e ) {
			wp_send_json_error( array( 'message' => $e->getMessage() ) );
		} catch ( Throwable $e ) {
			wp_send_json_error( array( 'message' => 'No se pudo leer la planilla: ' . wp_strip_all_tags( $e->getMessage() ) ) );
		}

		$token = wp_generate_password( 24, false, false );
		set_transient( self::key( $token ), $plan, self::TTL );
		wp_send_json_success( array(
			'token'   => $token,
			'preview' => self::preview_payload( $plan ),
		) );
	}

	/** Datos mínimos para dibujar la vista previa. */
	private static function preview_payload( array $plan ) {
		$units = array();
		foreach ( $plan['units'] as $u ) {
			$vars = array();
			if ( ! empty( $u['variations'] ) ) {
				foreach ( $u['variations'] as $v ) {
					$vars[] = array(
						'row'     => $v['row']['row'],
						'sku'     => $v['row']['sku'],
						'action'  => $v['action'],
						'label'   => implode( ' / ', array_filter( $v['combo'] ) ),
						'price'   => null !== $v['row']['regular_price'] ? Omio_Importer_Columns::format_price( $v['row']['regular_price'] ) : '',
						'stock'   => $v['row']['stock'],
						'changes' => isset( $v['changes'] ) ? $v['changes'] : array(),
					);
				}
			}
			$row     = isset( $u['row'] ) ? $u['row'] : null;
			$cats    = isset( $u['cats']['main'] ) ? $u['cats']['main'][1] . ( isset( $u['cats']['sub'] ) ? ' › ' . $u['cats']['sub'][1] : '' ) : '';
			$units[] = array(
				'type'       => $u['type'],
				'action'     => $u['action'],
				'sku'        => $u['sku'],
				'name'       => $u['name'],
				'rows'       => $u['rows'],
				'category'   => $cats,
				'price'      => $row && null !== $row['regular_price'] ? Omio_Importer_Columns::format_price( $row['regular_price'] ) : '',
				'stock'      => $row ? $row['stock'] : null,
				'product_id' => isset( $u['product_id'] ) ? (int) $u['product_id'] : 0,
				'changes'    => $u['changes'],
				'variations' => $vars,
			);
		}
		return array(
			'file'      => $plan['file'],
			'summary'   => $plan['summary'],
			'units'     => $units,
			'issues'    => $plan['issues'],
			'new_terms' => $plan['new_terms'],
		);
	}

	/* ------------------------------------------------------------------
	 * Importación por lotes
	 * --------------------------------------------------------------- */

	public static function ajax_run() {
		self::guard();
		$token  = isset( $_POST['token'] ) ? sanitize_text_field( wp_unslash( $_POST['token'] ) ) : '';
		$offset = isset( $_POST['offset'] ) ? absint( $_POST['offset'] ) : 0;
		$plan   = self::get_plan( $token );
		if ( ! $plan ) {
			wp_send_json_error( array( 'message' => 'La vista previa venció (dura 2 horas). Volvé a subir la planilla.' ) );
		}

		$res_key = self::key( $token, 'res' );
		$results = get_transient( $res_key );
		if ( 0 === $offset ) {
			if ( is_array( $results ) && ! empty( $results['started'] ) ) {
				wp_send_json_error( array( 'message' => 'Esta planilla ya se importó. Para volver a importarla, subila de nuevo.' ) );
			}
			$updates = ! empty( $_POST['updates'] );
			if ( $plan['summary']['update'] > 0 && ! $updates ) {
				// Sin confirmación explícita solo se crean productos nuevos.
				$updates = false;
			}
			$results = array(
				'started' => time(),
				'updates' => $updates,
				'items'   => array(),
				'done'    => 0,
			);
		} elseif ( ! is_array( $results ) || (int) $results['done'] !== $offset ) {
			wp_send_json_error( array( 'message' => 'La importación se interrumpió. Recargá la página para ver el estado.' ) );
		}

		// Un solo proceso de importación a la vez.
		$lock = 'omio_imp_lock';
		if ( get_transient( $lock ) && get_transient( $lock ) !== $token ) {
			wp_send_json_error( array( 'message' => 'Hay otra importación en curso. Esperá a que termine.' ) );
		}
		set_transient( $lock, $token, 120 );

		wc_set_time_limit( 300 );
		wp_defer_term_counting( true );
		$total = count( $plan['units'] );
		$start = microtime( true );
		$i     = $offset;
		while ( $i < $total && $i < $offset + self::BATCH && ( microtime( true ) - $start ) < 20 ) {
			$unit                         = $plan['units'][ $i ];
			$r                            = Omio_Importer::run_unit( $unit, $results['updates'] );
			$r['index']                   = $i;
			$results['items'][ $i ]       = $r;
			$i++;
		}
		wp_defer_term_counting( false );
		$results['done'] = $i;
		set_transient( $res_key, $results, self::TTL );

		$finished = $i >= $total;
		if ( $finished ) {
			delete_transient( $lock );
		}
		wp_send_json_success( array(
			'done'     => $i,
			'total'    => $total,
			'finished' => $finished,
			'summary'  => $finished ? self::final_summary( $plan, $results ) : null,
		) );
	}

	private static function final_summary( array $plan, array $results ) {
		$s = array(
			'created'       => 0,
			'updated'       => 0,
			'unchanged'     => 0,
			'skipped'       => 0,
			'failed'        => 0,
			'rejected_rows' => $plan['summary']['rejected_rows'],
			'failures'      => array(),
			'warnings'      => array(),
		);
		foreach ( $results['items'] as $i => $r ) {
			$unit = $plan['units'][ $i ];
			if ( 'skipped' === $r['status'] ) {
				$s[ 'nochange' === $unit['action'] ? 'unchanged' : 'skipped' ]++;
			} else {
				$s[ $r['status'] ]++;
			}
			if ( 'failed' === $r['status'] ) {
				$s['failures'][] = array( 'rows' => $unit['rows'], 'sku' => $unit['sku'], 'message' => $r['message'] );
			}
			foreach ( $r['warnings'] as $w ) {
				$s['warnings'][] = array( 'rows' => $unit['rows'], 'sku' => $unit['sku'], 'message' => $w );
			}
		}
		return $s;
	}

	/* ------------------------------------------------------------------
	 * Informe de errores
	 * --------------------------------------------------------------- */

	public static function download_report() {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'No tenés permiso.', 'omio' ), 403 );
		}
		check_admin_referer( self::NONCE );
		$token = isset( $_GET['token'] ) ? sanitize_text_field( wp_unslash( $_GET['token'] ) ) : '';
		$plan  = self::get_plan( $token );
		if ( ! $plan ) {
			wp_die( esc_html__( 'El informe venció. Volvé a subir la planilla.', 'omio' ) );
		}
		$results = get_transient( self::key( $token, 'res' ) );

		$rows = array();
		foreach ( $plan['issues'] as $i ) {
			$rows[] = array(
				$i['row'] ? $i['row'] : '—',
				$i['sku'],
				$i['field'],
				$i['message'],
				'error' === $i['level'] ? 'Error' : 'Aviso',
				'error' === $i['level'] ? 'Fila rechazada' : 'Se importa igual',
			);
		}
		if ( is_array( $results ) && ! empty( $results['items'] ) ) {
			foreach ( $results['items'] as $idx => $r ) {
				$unit = $plan['units'][ $idx ];
				if ( 'failed' === $r['status'] ) {
					$rows[] = array( implode( ', ', $unit['rows'] ), $unit['sku'], '—', $r['message'], 'Error', 'No se guardó (se deshizo)' );
				} elseif ( 'skipped' === $r['status'] && 'update' === $unit['action'] ) {
					$rows[] = array( implode( ', ', $unit['rows'] ), $unit['sku'], '—', $r['message'], 'Aviso', 'No se actualizó' );
				}
				foreach ( $r['warnings'] as $w ) {
					$rows[] = array( implode( ', ', $unit['rows'] ), $unit['sku'], 'Imagen', $w, 'Aviso', 'Producto guardado sin esa imagen' );
				}
			}
		}
		if ( ! $rows ) {
			$rows[] = array( '—', '', '', 'No se encontraron errores.', '', '' );
		}
		$tmp = wp_tempnam( 'omio-informe' );
		Omio_Xlsx_Writer::write( $tmp, 'Informe', array( 'Fila', 'SKU', 'Columna', 'Problema', 'Tipo', 'Resultado' ), $rows, array( 8, 16, 22, 80, 10, 26 ) );
		self::send_file( $tmp, 'Informe-importacion-' . gmdate( 'Y-m-d-His' ) . '.xlsx' );
	}

	/* ------------------------------------------------------------------
	 * Fotos
	 * --------------------------------------------------------------- */

	public static function ajax_photos_check() {
		self::guard( 'upload_files' );
		if ( ! current_user_can( self::CAP ) ) {
			wp_send_json_error( array( 'message' => 'No tenés permiso.' ), 403 );
		}
		$names = isset( $_POST['names'] ) ? json_decode( wp_unslash( $_POST['names'] ), true ) : array(); // phpcs:ignore
		if ( ! is_array( $names ) || count( $names ) > 1000 ) {
			wp_send_json_error( array( 'message' => 'Elegí entre 1 y 1000 fotos.' ) );
		}
		$out  = array();
		$seen = array();
		foreach ( $names as $name ) {
			$m             = Omio_Photos::match_file( sanitize_file_name( (string) $name ) );
			$m['original'] = (string) $name;
			if ( ! $m['error'] ) {
				$slot = strtolower( $m['sku'] ) . '#' . $m['index'];
				if ( isset( $seen[ $slot ] ) ) {
					$m['error']                   = sprintf( 'Hay dos fotos para la misma posición (%s): %s y %s. Dejá solo una.', $m['sku'] . ( $m['index'] > 1 ? '-' . $m['index'] : '' ), $out[ $seen[ $slot ] ]['original'], $name );
					$out[ $seen[ $slot ] ]['error'] = $m['error'];
				} else {
					$seen[ $slot ] = count( $out );
				}
			}
			$out[] = $m;
		}
		foreach ( $out as &$m ) {
			$m['label'] = Omio_Photos::describe( $m );
		}
		wp_send_json_success( array( 'photos' => $out ) );
	}

	public static function ajax_photos_upload() {
		self::guard( 'upload_files' );
		if ( ! current_user_can( self::CAP ) ) {
			wp_send_json_error( array( 'message' => 'No tenés permiso.' ), 403 );
		}
		if ( empty( $_FILES['foto'] ) || UPLOAD_ERR_OK !== (int) $_FILES['foto']['error'] ) { // phpcs:ignore
			wp_send_json_error( array( 'message' => 'No se pudo subir la foto (puede ser muy pesada).' ) );
		}
		if ( (int) $_FILES['foto']['size'] > self::PHOTO_MAX_MB * MB_IN_BYTES ) { // phpcs:ignore
			wp_send_json_error( array( 'message' => sprintf( 'La foto pesa más de %d MB.', self::PHOTO_MAX_MB ) ) );
		}
		try {
			$m = Omio_Photos::handle_upload( 'foto' );
			wp_send_json_success( array(
				'sku'   => $m['sku'],
				'label' => Omio_Photos::describe( array_merge( $m, array( 'replaces' => false ) ) ),
				'thumb' => wp_get_attachment_image_url( $m['attachment_id'], 'thumbnail' ),
			) );
		} catch ( Throwable $e ) {
			wp_send_json_error( array( 'message' => wp_strip_all_tags( $e->getMessage() ) ) );
		}
	}
}
