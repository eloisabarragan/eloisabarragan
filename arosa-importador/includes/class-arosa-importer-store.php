<?php
/**
 * Acceso a la estructura real de WooCommerce: productos por SKU, categorías,
 * atributos e imágenes de la biblioteca de medios.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Arosa_Importer_Store {

	/* ------------------------------------------------------------------
	 * Productos
	 * --------------------------------------------------------------- */

	/** @return WC_Product|null  Producto o variación con ese SKU (no incluye papelera). */
	public static function product_by_sku( $sku ) {
		if ( '' === $sku ) {
			return null;
		}
		$id = wc_get_product_id_by_sku( $sku );
		if ( ! $id ) {
			return null;
		}
		$product = wc_get_product( $id );
		return $product ? $product : null;
	}

	/** ¿Hay un producto en la papelera con este SKU? (WooCommerce no deja reutilizarlo). */
	public static function trashed_sku( $sku ) {
		global $wpdb;
		return (int) $wpdb->get_var( $wpdb->prepare(
			"SELECT p.ID FROM {$wpdb->posts} p INNER JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_sku'
			 WHERE p.post_status = 'trash' AND p.post_type IN ( 'product', 'product_variation' ) AND m.meta_value = %s LIMIT 1",
			$sku
		) );
	}

	/* ------------------------------------------------------------------
	 * Categorías (product_cat)
	 * --------------------------------------------------------------- */

	private static $terms = null;

	/** Todas las categorías de producto, cacheadas por petición. */
	public static function categories() {
		if ( null === self::$terms ) {
			$terms       = get_terms( array( 'taxonomy' => 'product_cat', 'hide_empty' => false ) );
			self::$terms = is_wp_error( $terms ) ? array() : $terms;
		}
		return self::$terms;
	}

	public static function reset_cache() {
		self::$terms = null;
	}

	/** Busca una categoría por nombre o slug dentro de un padre (0 = principal). */
	public static function find_category( $name, $parent = 0 ) {
		$norm = Arosa_Importer_Columns::normalize( $name );
		$slug = sanitize_title( $name );
		foreach ( self::categories() as $term ) {
			if ( (int) $term->parent !== (int) $parent ) {
				continue;
			}
			if ( Arosa_Importer_Columns::normalize( html_entity_decode( $term->name ) ) === $norm || $term->slug === $slug ) {
				return $term;
			}
		}
		return null;
	}

	/** Categoría con nombre parecido (para sugerir ante un posible error de tipeo). */
	public static function similar_category( $name, $parent = 0 ) {
		$norm = Arosa_Importer_Columns::normalize( $name );
		$best = null;
		$dist = 3;
		foreach ( self::categories() as $term ) {
			if ( (int) $term->parent !== (int) $parent ) {
				continue;
			}
			$d = levenshtein( $norm, Arosa_Importer_Columns::normalize( html_entity_decode( $term->name ) ) );
			if ( $d < $dist ) {
				$dist = $d;
				$best = $term;
			}
		}
		return $best;
	}

	/** Devuelve el ID de la categoría, creándola si no existe. */
	public static function ensure_category( $name, $parent = 0 ) {
		$term = self::find_category( $name, $parent );
		if ( $term ) {
			return (int) $term->term_id;
		}
		$res = wp_insert_term( $name, 'product_cat', array( 'parent' => (int) $parent ) );
		if ( is_wp_error( $res ) ) {
			if ( isset( $res->error_data['term_exists'] ) ) {
				return (int) $res->error_data['term_exists'];
			}
			throw new Exception( sprintf( 'No se pudo crear la categoría «%s»: %s', $name, $res->get_error_message() ) );
		}
		self::reset_cache();
		return (int) $res['term_id'];
	}

	/** Nombres para las listas de la plantilla. */
	public static function category_lists() {
		$default = (int) get_option( 'default_product_cat', 0 );
		$main    = array();
		$sub     = array();
		foreach ( self::categories() as $term ) {
			if ( (int) $term->term_id === $default ) {
				continue;
			}
			$name = html_entity_decode( $term->name );
			if ( 0 === (int) $term->parent ) {
				$main[] = $name;
			} else {
				$sub[] = $name;
			}
		}
		$main = array_values( array_unique( $main ) );
		$sub  = array_values( array_unique( $sub ) );
		natcasesort( $main );
		natcasesort( $sub );
		return array( array_values( $main ), array_values( $sub ) );
	}

	/* ------------------------------------------------------------------
	 * Atributos
	 * --------------------------------------------------------------- */

	/**
	 * Si la tienda ya tiene un atributo global con esa etiqueta (Productos →
	 * Atributos), se usa ese (taxonomía pa_*), así funcionan los filtros. Si no,
	 * se usa un atributo propio del producto, sin tocar la configuración global.
	 *
	 * @return string  Taxonomía (pa_xxx) o '' si no hay atributo global.
	 */
	public static function global_attribute( $label ) {
		$norm = Arosa_Importer_Columns::normalize( $label );
		foreach ( wc_get_attribute_taxonomies() as $tax ) {
			if ( Arosa_Importer_Columns::normalize( $tax->attribute_label ) === $norm || $tax->attribute_name === sanitize_title( $label ) ) {
				return wc_attribute_taxonomy_name( $tax->attribute_name );
			}
		}
		return '';
	}

	/** Valores actuales de los atributos globales (para las listas de la plantilla). */
	public static function attribute_values( $label ) {
		$tax = self::global_attribute( $label );
		if ( ! $tax || ! taxonomy_exists( $tax ) ) {
			return array();
		}
		$terms = get_terms( array( 'taxonomy' => $tax, 'hide_empty' => false, 'fields' => 'names' ) );
		return is_wp_error( $terms ) ? array() : array_map( 'html_entity_decode', $terms );
	}

	/** Término de un atributo global (lo crea si falta). @return WP_Term */
	public static function ensure_attribute_term( $taxonomy, $value ) {
		$term = get_term_by( 'name', $value, $taxonomy );
		if ( ! $term ) {
			$term = get_term_by( 'slug', sanitize_title( $value ), $taxonomy );
		}
		if ( $term ) {
			return $term;
		}
		$res = wp_insert_term( $value, $taxonomy );
		if ( is_wp_error( $res ) ) {
			if ( isset( $res->error_data['term_exists'] ) ) {
				return get_term( (int) $res->error_data['term_exists'], $taxonomy );
			}
			throw new Exception( sprintf( 'No se pudo crear el valor «%s»: %s', $value, $res->get_error_message() ) );
		}
		return get_term( (int) $res['term_id'], $taxonomy );
	}

	/** Valor actual (texto) de un atributo en un producto o variación. */
	public static function current_attribute( WC_Product $product, $label ) {
		$tax = self::global_attribute( $label );
		if ( $product->is_type( 'variation' ) ) {
			$key = $tax ? $tax : sanitize_title( $label );
			$val = $product->get_attribute( $key );
			return (string) $val;
		}
		return (string) $product->get_attribute( $tax ? $tax : $label );
	}

	/* ------------------------------------------------------------------
	 * Imágenes
	 * --------------------------------------------------------------- */

	public static function is_url( $value ) {
		return (bool) preg_match( '#^https?://#i', $value );
	}

	/** Busca en Medios un archivo por su nombre (ej. REF010.jpg). @return int ID o 0. */
	public static function attachment_by_filename( $filename ) {
		global $wpdb;
		$filename = wp_basename( $filename );
		if ( '' === $filename ) {
			return 0;
		}
		$id = (int) $wpdb->get_var( $wpdb->prepare(
			"SELECT p.ID FROM {$wpdb->posts} p INNER JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_wp_attached_file'
			 WHERE p.post_type = 'attachment' AND ( m.meta_value = %s OR m.meta_value LIKE %s ) ORDER BY p.ID DESC LIMIT 1",
			$filename,
			'%/' . $wpdb->esc_like( $filename )
		) );
		if ( $id ) {
			return $id;
		}
		// Archivos subidos con «Subir fotos» guardan el nombre original.
		return (int) $wpdb->get_var( $wpdb->prepare(
			"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_arosa_original_filename' AND meta_value = %s ORDER BY post_id DESC LIMIT 1",
			strtolower( $filename )
		) );
	}

	/** Imagen ya descargada antes desde la misma URL. */
	public static function attachment_by_source_url( $url ) {
		global $wpdb;
		return (int) $wpdb->get_var( $wpdb->prepare(
			"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_arosa_source_url' AND meta_value = %s ORDER BY post_id DESC LIMIT 1",
			$url
		) );
	}

	/**
	 * Resuelve una referencia de imagen (nombre de archivo o URL) a un ID de adjunto.
	 *
	 * @param string $ref        Nombre o URL.
	 * @param int    $product_id Producto al que se asocia (si se descarga).
	 * @param array  $created    IDs de adjuntos creados (para deshacer si falla).
	 * @return int
	 * @throws Exception Si no se puede obtener.
	 */
	public static function resolve_image( $ref, $product_id, array &$created ) {
		if ( ! self::is_url( $ref ) ) {
			$id = self::attachment_by_filename( $ref );
			if ( ! $id ) {
				throw new Exception( sprintf( 'La imagen «%s» no está en la biblioteca de Medios: el producto se guardó sin ella. Subila desde la pestaña «Fotos» con el nombre del SKU.', $ref ) );
			}
			return $id;
		}
		$id = self::attachment_by_source_url( $ref );
		if ( $id && get_post( $id ) ) {
			return $id;
		}
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$id = media_sideload_image( esc_url_raw( $ref ), $product_id, null, 'id' );
		if ( is_wp_error( $id ) ) {
			throw new Exception( sprintf( 'No se pudo descargar la imagen %s (%s).', $ref, $id->get_error_message() ) );
		}
		update_post_meta( $id, '_arosa_source_url', $ref );
		$created[] = (int) $id;
		return (int) $id;
	}
}
