<?php
/**
 * Columnas de la plantilla y conversión de valores.
 *
 * Los encabezados se reconocen por nombre (sin importar mayúsculas, tildes,
 * asteriscos ni el orden de las columnas), así una columna movida o renombrada
 * levemente no rompe la importación.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Omio_Importer_Columns {

	/** clave interna => [ etiqueta, alias normalizados ] */
	public static function definitions() {
		return array(
			'sku'               => array( 'SKU', array( 'sku', 'codigo', 'codigo sku', 'codigo del articulo' ) ),
			'name'              => array( 'Nombre del producto', array( 'nombre del producto', 'nombre', 'producto' ) ),
			'category'          => array( 'Categoría', array( 'categoria' ) ),
			'subcategory'       => array( 'Subcategoría', array( 'subcategoria' ) ),
			'regular_price'     => array( 'Precio de venta', array( 'precio de venta', 'precio', 'precio normal' ) ),
			'sale_price'        => array( 'Precio promocional', array( 'precio promocional', 'precio de oferta', 'oferta', 'precio rebajado' ) ),
			'stock'             => array( 'Stock disponible', array( 'stock disponible', 'stock', 'cantidad' ) ),
			'model'             => array( 'Modelo (agrupa variantes)', array( 'modelo (agrupa variantes)', 'modelo', 'variantes', 'grupo de variantes', 'modelo agrupa variantes' ) ),
			'attr_potencia'     => array( 'Potencia', array( 'potencia', 'talle o medida', 'medida' ) ),
			'attr_color_luz'    => array( 'Color de luz', array( 'color de luz', 'color', 'temperatura de color' ) ),
			'attr_material'     => array( 'Material', array( 'material' ) ),
			'attr_proteccion'   => array( 'Protección IP', array( 'proteccion ip', 'ip', 'grado ip' ) ),
			'short_description' => array( 'Descripción corta', array( 'descripcion corta', 'resumen' ) ),
			'description'       => array( 'Descripción completa', array( 'descripcion completa', 'descripcion', 'descripcion larga' ) ),
			'image'             => array( 'Imagen principal', array( 'imagen principal', 'imagen', 'foto principal', 'foto' ) ),
			'gallery'           => array( 'Imágenes adicionales', array( 'imagenes adicionales', 'galeria', 'fotos adicionales' ) ),
			'featured'          => array( 'Destacado', array( 'destacado', 'producto destacado' ) ),
			'status'            => array( 'Estado', array( 'estado' ) ),
		);
	}

	/** Atributos de producto: clave => etiqueta visible en la tienda. */
	public static function attributes() {
		return array(
			'attr_potencia'   => 'Potencia',
			'attr_color_luz'  => 'Color de luz',
			'attr_material'   => 'Material',
			'attr_proteccion' => 'Protección IP',
		);
	}

	public static function label( $key ) {
		$d = self::definitions();
		return isset( $d[ $key ] ) ? $d[ $key ][0] : $key;
	}

	/** "Categoría *" → "categoria". */
	public static function normalize( $text ) {
		$text = str_replace( array( '*', '●' ), '', (string) $text );
		$text = remove_accents( $text );
		$text = strtolower( trim( preg_replace( '/\s+/u', ' ', $text ) ) );
		return $text;
	}

	/**
	 * Busca la fila de encabezados en las primeras filas y arma el mapa.
	 *
	 * @return array [ fila del encabezado, [ col => clave ], [ encabezados ignorados ] ]
	 */
	public static function map_header( array $rows ) {
		$aliases = array();
		foreach ( self::definitions() as $key => $def ) {
			foreach ( $def[1] as $alias ) {
				$aliases[ $alias ] = $key;
			}
		}
		$checked = 0;
		foreach ( $rows as $num => $cells ) {
			if ( ++$checked > 10 ) {
				break;
			}
			$map     = array();
			$ignored = array();
			foreach ( $cells as $col => $value ) {
				$norm = self::normalize( $value );
				if ( isset( $aliases[ $norm ] ) && ! in_array( $aliases[ $norm ], $map, true ) ) {
					$map[ $col ] = $aliases[ $norm ];
				} elseif ( '' !== $norm ) {
					$ignored[] = trim( $value );
				}
			}
			if ( in_array( 'sku', $map, true ) && count( $map ) >= 2 ) {
				return array( $num, $map, $ignored );
			}
		}
		return array( 0, array(), array() );
	}

	/** Limpia un texto de celda. */
	public static function clean( $value ) {
		$value = str_replace( array( "\r\n", "\r", "\xC2\xA0" ), array( "\n", "\n", ' ' ), (string) $value );
		return trim( $value );
	}

	/**
	 * Convierte un precio escrito de cualquier forma a número.
	 * Acepta 1250 · 1250,50 · 1.250 · $ 1.250,50 · 1,250.50
	 *
	 * @return float|null  null si no es un número válido.
	 */
	public static function parse_price( $value ) {
		$v = preg_replace( '/[^\d,.\-]/', '', (string) $value );
		if ( '' === $v || '-' === $v || substr_count( $v, '-' ) > 0 ) {
			return null;
		}
		$last_dot   = strrpos( $v, '.' );
		$last_comma = strrpos( $v, ',' );
		if ( false !== $last_dot && false !== $last_comma ) {
			$dec = $last_dot > $last_comma ? '.' : ',';
			$tho = '.' === $dec ? ',' : '.';
			$v   = str_replace( $tho, '', $v );
			$v   = str_replace( $dec, '.', $v );
		} elseif ( false !== $last_comma ) {
			// Solo coma: decimal (1250,50) salvo patrón de miles (1,250 / 12,500,000).
			if ( preg_match( '/^\d{1,3}(,\d{3})+$/', $v ) && substr_count( $v, ',' ) > 1 ) {
				$v = str_replace( ',', '', $v );
			} else {
				$v = str_replace( ',', '.', $v );
			}
		} elseif ( false !== $last_dot ) {
			// Solo punto: miles en formato uruguayo (1.250 / 12.500.000) o decimal (1250.5).
			if ( preg_match( '/^\d{1,3}(\.\d{3})+$/', $v ) ) {
				$v = str_replace( '.', '', $v );
			}
		}
		if ( ! is_numeric( $v ) || substr_count( $v, '.' ) > 1 ) {
			return null;
		}
		return round( (float) $v, 2 );
	}

	/** @return int|null|false  int válido, null vacío, false inválido. */
	public static function parse_stock( $value ) {
		if ( '' === $value ) {
			return null;
		}
		$v = str_replace( array( ' ', '.' ), '', $value );
		if ( preg_match( '/^\d+(,0+)?$/', $v ) ) {
			return (int) $v;
		}
		if ( is_numeric( $value ) && (float) $value >= 0 && floor( (float) $value ) == (float) $value ) { // phpcs:ignore
			return (int) $value;
		}
		return false;
	}

	/** @return bool|null  null si no se reconoce. */
	public static function parse_yes_no( $value ) {
		$v = self::normalize( $value );
		if ( in_array( $v, array( 'si', 's', 'yes', 'y', '1', 'x', 'verdadero', 'true', 'destacado' ), true ) ) {
			return true;
		}
		if ( in_array( $v, array( 'no', 'n', '0', 'falso', 'false' ), true ) ) {
			return false;
		}
		return null;
	}

	/** @return string|null  'publish' | 'draft' | null si no se reconoce. */
	public static function parse_status( $value ) {
		$v = self::normalize( $value );
		if ( in_array( $v, array( 'activo', 'activa', 'publicado', 'publicada', 'visible', 'si' ), true ) ) {
			return 'publish';
		}
		if ( in_array( $v, array( 'inactivo', 'inactiva', 'borrador', 'oculto', 'oculta', 'no' ), true ) ) {
			return 'draft';
		}
		return null;
	}

	/** Lista separada por comas, punto y coma o saltos de línea. */
	public static function split_list( $value ) {
		$parts = preg_split( '/[,;\n|]+/', (string) $value );
		return array_values( array_filter( array_map( 'trim', $parts ), 'strlen' ) );
	}

	public static function format_price( $value ) {
		if ( '' === $value || null === $value ) {
			return '—';
		}
		$f = (float) $value;
		return '$ ' . number_format( $f, floor( $f ) == $f ? 0 : 2, ',', '.' ); // phpcs:ignore
	}
}
