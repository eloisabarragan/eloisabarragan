<?php
/**
 * Fotos por SKU: REF010.jpg → foto principal del producto REF010;
 * REF010-2.jpg, REF010-3.jpg → imágenes adicionales en ese orden.
 *
 * Las fotos se guardan en la biblioteca de Medios de WordPress (el mismo
 * almacenamiento que ya usa la tienda) y se asocian al producto.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Arosa_Photos {

	const EXTENSIONS = array( 'jpg', 'jpeg', 'png', 'webp', 'gif' );

	/**
	 * Interpreta un nombre de archivo y lo vincula con un producto.
	 *
	 * @return array sku, index, product_id, target_id, product_name, is_variation, error, replaces
	 */
	public static function match_file( $filename ) {
		$filename = wp_basename( (string) $filename );
		$out      = array(
			'file'         => $filename,
			'sku'          => '',
			'index'        => 0,
			'product_id'   => 0,
			'target_id'    => 0,
			'product_name' => '',
			'is_variation' => false,
			'replaces'     => false,
			'error'        => '',
		);
		$ext  = strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) );
		$base = trim( pathinfo( $filename, PATHINFO_FILENAME ) );
		if ( ! in_array( $ext, self::EXTENSIONS, true ) ) {
			$out['error'] = 'Formato no admitido. Usá JPG, PNG o WEBP.';
			return $out;
		}

		// 1) El nombre completo es un SKU (permite SKU con guiones, ej. ANI-PLATA-16).
		$product = Arosa_Importer_Store::product_by_sku( $base );
		$index   = 1;
		// 2) SKU + "-2", "_2", " (2)", " 2".
		if ( ! $product && preg_match( '/^(.+?)(?:[-_ ]\(?|\s*\()(\d{1,2})\)?$/', $base, $m ) ) {
			$product = Arosa_Importer_Store::product_by_sku( $m[1] );
			if ( $product ) {
				$base  = $m[1];
				$index = max( 1, (int) $m[2] );
			}
		}
		if ( ! $product ) {
			$out['sku']   = $base;
			$out['error'] = sprintf( 'No hay ningún producto con SKU «%s». Revisá el nombre del archivo o importá primero la planilla.', $base );
			return $out;
		}

		$out['sku']          = $product->get_sku();
		$out['index']        = $index;
		$out['target_id']    = $product->get_id();
		$out['is_variation'] = $product->is_type( 'variation' );
		$parent              = $out['is_variation'] ? wc_get_product( $product->get_parent_id() ) : $product;
		$out['product_id']   = $parent ? $parent->get_id() : $product->get_id();
		$out['product_name'] = $out['is_variation'] && $parent
			? $parent->get_name() . ' — ' . wc_get_formatted_variation( $product, true, false )
			: $product->get_name();
		if ( 1 === $index ) {
			$out['replaces'] = (bool) $product->get_image_id();
		} else {
			$out['replaces'] = (bool) self::gallery_slot( $parent, $out['sku'], $index );
		}
		return $out;
	}

	/** Etiqueta legible de lo que se hará. */
	public static function describe( array $m ) {
		if ( $m['error'] ) {
			return $m['error'];
		}
		if ( 1 === $m['index'] ) {
			$what = $m['is_variation'] ? 'Foto de la variante' : 'Foto principal';
		} else {
			$what = sprintf( 'Foto adicional n.º %d', $m['index'] );
		}
		return $what . ( $m['replaces'] ? ' (reemplaza la actual)' : '' );
	}

	/** Adjunto de la galería que ya ocupa esa posición (subido antes con este sistema). */
	private static function gallery_slot( WC_Product $parent, $sku, $index ) {
		foreach ( $parent->get_gallery_image_ids( 'edit' ) as $id ) {
			if ( strtolower( (string) get_post_meta( $id, '_arosa_photo_sku', true ) ) === strtolower( $sku ) && (int) get_post_meta( $id, '_arosa_photo_index', true ) === (int) $index ) {
				return (int) $id;
			}
		}
		return 0;
	}

	/**
	 * Guarda una foto subida (clave de $_FILES) y la asigna.
	 *
	 * @return array match + attachment_id
	 * @throws Exception Si no se puede guardar.
	 */
	public static function handle_upload( $file_key ) {
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';

		// phpcs:ignore WordPress.Security.NonceVerification -- verificado en el controlador.
		$original = isset( $_FILES[ $file_key ]['name'] ) ? sanitize_file_name( wp_unslash( $_FILES[ $file_key ]['name'] ) ) : '';
		$m        = self::match_file( $original );
		if ( $m['error'] ) {
			throw new Exception( $m['error'] );
		}

		$check = wp_check_filetype_and_ext( $_FILES[ $file_key ]['tmp_name'], $original ); // phpcs:ignore
		if ( empty( $check['type'] ) || 0 !== strpos( $check['type'], 'image/' ) ) {
			throw new Exception( 'El archivo no es una imagen válida.' );
		}

		$attachment_id = media_handle_upload( $file_key, $m['product_id'], array(
			'post_title' => $m['product_name'] . ( $m['index'] > 1 ? ' (' . $m['index'] . ')' : '' ),
		) );
		if ( is_wp_error( $attachment_id ) ) {
			throw new Exception( $attachment_id->get_error_message() );
		}
		update_post_meta( $attachment_id, '_arosa_photo_sku', $m['sku'] );
		update_post_meta( $attachment_id, '_arosa_photo_index', $m['index'] );
		update_post_meta( $attachment_id, '_arosa_original_filename', strtolower( $original ) );
		if ( ! get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ) ) {
			update_post_meta( $attachment_id, '_wp_attachment_image_alt', $m['product_name'] );
		}

		$target = wc_get_product( $m['target_id'] );
		$parent = wc_get_product( $m['product_id'] );
		if ( 1 === $m['index'] ) {
			$target->set_image_id( $attachment_id );
			$target->save();
			// Si la variante es la primera foto del producto, también la usa el producto.
			if ( $m['is_variation'] && $parent && ! $parent->get_image_id() ) {
				$parent->set_image_id( $attachment_id );
				$parent->save();
			}
		} else {
			$gallery = $parent->get_gallery_image_ids( 'edit' );
			$old     = self::gallery_slot( $parent, $m['sku'], $m['index'] );
			$gallery = array_values( array_diff( $gallery, array( $old ) ) );
			$gallery[] = $attachment_id;
			// Orden: primero las fotos cargadas a mano, luego las nuestras por número;
			// a igual número, las del producto antes que las de sus variantes.
			$parent_sku = strtolower( $parent->get_sku() );
			usort( $gallery, function ( $a, $b ) use ( $parent_sku ) {
				$ia = (int) get_post_meta( $a, '_arosa_photo_index', true );
				$ib = (int) get_post_meta( $b, '_arosa_photo_index', true );
				if ( ! $ia || ! $ib ) {
					return $ia ? 1 : ( $ib ? -1 : 0 );
				}
				if ( $ia !== $ib ) {
					return $ia - $ib;
				}
				$va = strtolower( (string) get_post_meta( $a, '_arosa_photo_sku', true ) ) === $parent_sku ? 0 : 1;
				$vb = strtolower( (string) get_post_meta( $b, '_arosa_photo_sku', true ) ) === $parent_sku ? 0 : 1;
				return $va - $vb;
			} );
			$parent->set_gallery_image_ids( $gallery );
			$parent->save();
		}
		$m['attachment_id'] = (int) $attachment_id;
		return $m;
	}
}
