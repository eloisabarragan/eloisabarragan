<?php
/**
 * Importador masivo de productos desde la plantilla Excel.
 *
 * Etapa 1 — analyze(): lee el archivo, valida cada fila, agrupa variantes y
 *   compara con la tienda. No escribe nada en productos: devuelve un "plan".
 * Etapa 2 — run_unit(): ejecuta una unidad del plan (un producto con todas
 *   sus variantes) dentro de una transacción. Si algo falla, esa unidad se
 *   deshace completa y se informa; nunca queda un producto a medias.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Arosa_Importer {

	const MAX_ROWS = 5000;

	/** @var array Problemas detectados: row, sku, field, message, level (error|warning). */
	private $issues = array();

	/** @var array Filas rechazadas: [ fila => true ]. */
	private $rejected = array();

	/** @var array Categorías nuevas que se crearían. */
	private $new_terms = array();

	/* ==================================================================
	 * ETAPA 1: ANÁLISIS
	 * ================================================================ */

	/**
	 * @param string $path      Ruta del .xlsx subido.
	 * @param string $file_name Nombre original (para mostrar).
	 * @return array Plan.
	 * @throws Arosa_Xlsx_Exception Si el archivo no se puede leer.
	 */
	public function analyze( $path, $file_name = '' ) {
		$reader = new Arosa_Xlsx_Reader( $path );
		$names  = $reader->sheet_names();

		$candidates = in_array( 'Productos', $names, true ) ? array( 'Productos' ) : array_values( array_diff( $names, array( 'Instrucciones', 'Ejemplos', 'Opciones' ) ) );
		$rows       = array();
		$header     = array( 0, array(), array() );
		foreach ( $candidates as $sheet ) {
			$rows   = $reader->rows( $sheet, self::MAX_ROWS + 20 );
			$header = Arosa_Importer_Columns::map_header( $rows );
			if ( $header[0] ) {
				break;
			}
		}
		list( $header_row, $map, $ignored ) = $header;
		if ( ! $header_row ) {
			throw new Arosa_Xlsx_Exception( 'No encontramos la columna «SKU» en la hoja «Productos». Usá la plantilla descargada desde esta pantalla y no cambies los nombres de las columnas.' );
		}
		foreach ( $ignored as $col_name ) {
			$this->issue( 0, '', $col_name, 'Esta columna no se reconoce y se va a ignorar.', 'warning' );
		}
		foreach ( array( 'name', 'category', 'regular_price' ) as $needed ) {
			if ( ! in_array( $needed, $map, true ) ) {
				$this->issue( 0, '', Arosa_Importer_Columns::label( $needed ), 'Falta esta columna en la planilla: solo se podrán actualizar productos existentes.', 'warning' );
			}
		}

		// --- Filas de datos ---
		$parsed = array();
		foreach ( $rows as $num => $cells ) {
			if ( $num <= $header_row ) {
				continue;
			}
			$data = array();
			foreach ( $map as $col => $key ) {
				$data[ $key ] = isset( $cells[ $col ] ) ? Arosa_Importer_Columns::clean( $cells[ $col ] ) : '';
			}
			if ( '' === implode( '', $data ) ) {
				continue; // fila vacía
			}
			$parsed[ $num ] = $this->parse_row( $num, $data );
		}

		if ( count( $parsed ) > self::MAX_ROWS ) {
			throw new Arosa_Xlsx_Exception( sprintf( 'La planilla tiene %d filas con datos. El máximo por archivo es %d: dividila en varios archivos.', count( $parsed ), self::MAX_ROWS ) );
		}
		if ( ! $parsed ) {
			throw new Arosa_Xlsx_Exception( 'La hoja «Productos» no tiene filas con datos.' );
		}

		$this->check_duplicates( $parsed );

		// --- Agrupar: productos simples y modelos con variantes ---
		$groups = array();
		foreach ( $parsed as $num => $row ) {
			$key              = '' !== $row['model'] ? 'm:' . strtolower( $row['model'] ) : 's:' . $num;
			$groups[ $key ][] = $row;
		}

		$skus_in_file = array();
		foreach ( $parsed as $row ) {
			if ( '' !== $row['sku'] ) {
				$skus_in_file[ strtolower( $row['sku'] ) ] = $row['row'];
			}
		}

		$units = array();
		foreach ( $groups as $key => $group_rows ) {
			$unit = 0 === strpos( $key, 'm:' )
				? $this->plan_group( $group_rows, $skus_in_file )
				: $this->plan_single( $group_rows[0] );
			if ( $unit ) {
				$units[] = $unit;
			}
		}

		// Un grupo con una fila con errores se rechaza completo (sin importaciones parciales).
		foreach ( $units as $i => $unit ) {
			$bad = array_filter( $unit['rows'], array( $this, 'is_rejected' ) );
			if ( $bad ) {
				foreach ( $unit['rows'] as $r ) {
					if ( ! $this->is_rejected( $r ) ) {
						$this->issue( $r, $this->sku_of( $unit, $r ), 'Modelo', sprintf( 'No se importa porque otra variante del modelo «%s» tiene errores (fila %s). Corregí esa fila y volvé a subir el archivo.', $unit['model'], implode( ', ', $bad ) ) );
					}
				}
				unset( $units[ $i ] );
			}
		}
		$units = array_values( $units );

		return $this->build_plan( $units, $parsed, $file_name );
	}

	/** Valida y convierte los valores de una fila. */
	private function parse_row( $num, array $d ) {
		$get = function ( $k ) use ( $d ) {
			return isset( $d[ $k ] ) ? $d[ $k ] : '';
		};

		$row = array(
			'row'               => $num,
			'sku'               => $get( 'sku' ),
			'name'              => wp_strip_all_tags( $get( 'name' ) ),
			'category'          => $get( 'category' ),
			'subcategory'       => $get( 'subcategory' ),
			'regular_price'     => null,
			'sale_price'        => null,
			'stock'             => null,
			'model'             => $get( 'model' ),
			'attrs'             => array(),
			'short_description' => $get( 'short_description' ),
			'description'       => $get( 'description' ),
			'image'             => $get( 'image' ),
			'gallery'           => Arosa_Importer_Columns::split_list( $get( 'gallery' ) ),
			'featured'          => null,
			'status'            => null,
		);
		$sku = $row['sku'];

		// SKU
		if ( '' === $sku ) {
			$this->issue( $num, '', 'SKU', 'Falta el SKU. Cada fila necesita un código único.' );
		} elseif ( preg_match( '/\s/u', $sku ) ) {
			$this->issue( $num, $sku, 'SKU', 'El SKU no puede tener espacios.' );
		} elseif ( mb_strlen( $sku ) > 100 ) {
			$this->issue( $num, $sku, 'SKU', 'El SKU es demasiado largo (máximo 100 caracteres).' );
		} elseif ( preg_match( '#[\\\\/:*?"<>|]#', $sku ) ) {
			$this->issue( $num, $sku, 'SKU', 'Este SKU tiene caracteres que no pueden usarse en nombres de archivo (/ \\ : * ? " < > |): sus fotos no se van a poder asociar automáticamente.', 'warning' );
		}

		// Modelo
		if ( '' !== $row['model'] && preg_match( '/\s/u', $row['model'] ) ) {
			$this->issue( $num, $sku, 'Modelo (agrupa variantes)', 'El código de modelo no puede tener espacios.' );
		}

		if ( mb_strlen( $row['name'] ) > 200 ) {
			$this->issue( $num, $sku, 'Nombre del producto', 'El nombre es demasiado largo (máximo 200 caracteres).' );
		}

		// Precios
		$raw = $get( 'regular_price' );
		if ( '' !== $raw ) {
			$p = Arosa_Importer_Columns::parse_price( $raw );
			if ( null === $p || $p <= 0 ) {
				$this->issue( $num, $sku, 'Precio de venta', sprintf( '«%s» no es un precio válido. Escribí solo el número, por ejemplo 1250 o 1250,50.', $raw ) );
			} else {
				$row['regular_price'] = $p;
			}
		}
		$raw = $get( 'sale_price' );
		if ( '' !== $raw ) {
			if ( 'quitar' === Arosa_Importer_Columns::normalize( $raw ) ) {
				$row['sale_price'] = 'remove';
			} else {
				$p = Arosa_Importer_Columns::parse_price( $raw );
				if ( null === $p || $p <= 0 ) {
					$this->issue( $num, $sku, 'Precio promocional', sprintf( '«%s» no es un precio válido. Escribí un número o QUITAR para sacar la oferta.', $raw ) );
				} else {
					$row['sale_price'] = $p;
				}
			}
		}

		// Stock
		$raw = $get( 'stock' );
		$st  = Arosa_Importer_Columns::parse_stock( $raw );
		if ( false === $st ) {
			$this->issue( $num, $sku, 'Stock disponible', sprintf( '«%s» no es una cantidad válida. Escribí un número entero, 0 o mayor.', $raw ) );
		} else {
			$row['stock'] = $st;
		}

		// Atributos
		foreach ( Arosa_Importer_Columns::attributes() as $key => $label ) {
			$v = trim( preg_replace( '/\s+/u', ' ', $get( $key ) ) );
			if ( '' === $v ) {
				continue;
			}
			if ( mb_strlen( $v ) > 100 ) {
				$this->issue( $num, $sku, $label, 'El valor es demasiado largo (máximo 100 caracteres).' );
				continue;
			}
			if ( 'attr_talle' === $key && preg_match( '/^(\d+(?:[.,]\d+)?)\s*cm$/i', $v, $m ) ) {
				$v = str_replace( '.', ',', $m[1] ) . ' cm'; // 45cm / 45 CM → 45 cm
			}
			if ( 'attr_talle' === $key && in_array( Arosa_Importer_Columns::normalize( $v ), array( 'unico', 'talle unico' ), true ) ) {
				$v = 'Único';
			}
			if ( preg_match( '/^\p{Ll}/u', $v ) ) {
				$v = mb_strtoupper( mb_substr( $v, 0, 1 ) ) . mb_substr( $v, 1 ); // dorado → Dorado
			}
			$row['attrs'][ $key ] = $v;
		}

		// Destacado / Estado
		$raw = $get( 'featured' );
		if ( '' !== $raw ) {
			$row['featured'] = Arosa_Importer_Columns::parse_yes_no( $raw );
			if ( null === $row['featured'] ) {
				$this->issue( $num, $sku, 'Destacado', sprintf( '«%s» no es válido. Usá Sí o No.', $raw ) );
			}
		}
		$raw = $get( 'status' );
		if ( '' !== $raw ) {
			$row['status'] = Arosa_Importer_Columns::parse_status( $raw );
			if ( null === $row['status'] ) {
				$this->issue( $num, $sku, 'Estado', sprintf( '«%s» no es válido. Usá Activo o Inactivo.', $raw ) );
			}
		}

		// Imágenes: solo se verifica que existan; se asignan al importar.
		foreach ( array_merge( array( $row['image'] ), $row['gallery'] ) as $i => $ref ) {
			if ( '' === $ref ) {
				continue;
			}
			$field = 0 === $i ? 'Imagen principal' : 'Imágenes adicionales';
			if ( Arosa_Importer_Store::is_url( $ref ) ) {
				if ( ! wp_http_validate_url( $ref ) ) {
					$this->issue( $num, $sku, $field, sprintf( 'El enlace %s no es válido.', $ref ), 'warning' );
				}
			} elseif ( ! Arosa_Importer_Store::attachment_by_filename( $ref ) ) {
				$this->issue( $num, $sku, $field, sprintf( 'La imagen «%s» todavía no está en la tienda. El producto se importa igual: después subila con «Subir fotos».', $ref ), 'warning' );
			}
		}

		return $row;
	}

	private function check_duplicates( array $parsed ) {
		$seen = array();
		foreach ( $parsed as $row ) {
			if ( '' !== $row['sku'] ) {
				$seen[ strtolower( $row['sku'] ) ][] = $row['row'];
			}
		}
		foreach ( $seen as $rows ) {
			if ( count( $rows ) < 2 ) {
				continue;
			}
			foreach ( $rows as $r ) {
				$others = array_diff( $rows, array( $r ) );
				$this->issue( $r, $parsed[ $r ]['sku'], 'SKU', sprintf( 'SKU repetido: también está en la fila %s. Cada artículo necesita un SKU distinto.', implode( ', ', $others ) ) );
			}
		}
	}

	/* ------------------------------------------------------------------
	 * Producto sin variantes (o actualización directa por SKU)
	 * --------------------------------------------------------------- */
	private function plan_single( array $row ) {
		$num = $row['row'];
		$sku = $row['sku'];
		if ( '' === $sku || $this->is_rejected( $num ) ) {
			return null;
		}

		$existing = Arosa_Importer_Store::product_by_sku( $sku );

		// Nuevo producto simple
		if ( ! $existing ) {
			if ( Arosa_Importer_Store::trashed_sku( $sku ) ) {
				$this->issue( $num, $sku, 'SKU', 'Hay un producto en la papelera con este SKU. Restauralo o vacía la papelera de Productos antes de importar.' );
				return null;
			}
			$this->require_new( $row, true );
			$this->check_sale( $row, $row['regular_price'] );
			$cats = $this->resolve_categories( $row, $row, true );
			if ( $this->is_rejected( $num ) ) {
				return null;
			}
			return array(
				'type'    => 'simple',
				'action'  => 'create',
				'sku'     => $sku,
				'model'   => '',
				'name'    => $row['name'],
				'rows'    => array( $num ),
				'row'     => $row,
				'cats'    => $cats,
				'changes' => array(),
			);
		}

		$type = $existing->get_type();

		// SKU de una variante existente: actualiza esa variante.
		if ( 'variation' === $type ) {
			$parent = wc_get_product( $existing->get_parent_id() );
			foreach ( array( 'name', 'category', 'subcategory', 'short_description', 'description', 'gallery' ) as $k ) {
				if ( ! empty( $row[ $k ] ) ) {
					$this->issue( $num, $sku, Arosa_Importer_Columns::label( $k ), sprintf( 'Este SKU es una variante de «%s»: este dato se ignora. Para cambiarlo, usá el código de modelo%s.', $parent ? $parent->get_name() : '', $parent && $parent->get_sku() ? ' (' . $parent->get_sku() . ')' : '' ), 'warning' );
				}
			}
			$this->check_sale( $row, null !== $row['regular_price'] ? $row['regular_price'] : $existing->get_regular_price( 'edit' ) );
			if ( $row['attrs'] ) {
				$this->issue( $num, $sku, 'Color / Talle o medida', 'En una actualización por SKU de variante, los atributos se ignoran. Para cambiarlos, completá también la columna Modelo.', 'warning' );
				$row['attrs'] = array();
			}
			if ( $this->is_rejected( $num ) ) {
				return null;
			}
			$changes = $this->diff_variation( $existing, $row );
			return array(
				'type'       => 'variation',
				'action'     => $changes ? 'update' : 'nochange',
				'sku'        => $sku,
				'model'      => $parent ? $parent->get_sku() : '',
				'name'       => ( $parent ? $parent->get_name() : '' ) . ' — ' . wc_get_formatted_variation( $existing, true, false ),
				'product_id' => $existing->get_id(),
				'rows'       => array( $num ),
				'row'        => $row,
				'changes'    => $changes,
			);
		}

		// SKU de un producto con variantes: actualiza los datos generales.
		if ( 'variable' === $type ) {
			foreach ( array( 'regular_price', 'sale_price', 'stock' ) as $k ) {
				if ( null !== $row[ $k ] ) {
					$this->issue( $num, $sku, Arosa_Importer_Columns::label( $k ), 'Este SKU es un producto con variantes: el precio y el stock se cargan en cada variante (con su propio SKU). Este dato se ignora.', 'warning' );
					$row[ $k ] = null;
				}
			}
			$cats = $this->resolve_categories( $row, $row, false );
			if ( $this->is_rejected( $num ) ) {
				return null;
			}
			$parent_data = $this->parent_data( array( $row ) );
			$changes     = $this->diff_parent( $existing, $parent_data, $cats, array() );
			return array(
				'type'       => 'variable',
				'action'     => $changes ? 'update' : 'nochange',
				'sku'        => $sku,
				'model'      => $sku,
				'name'       => $existing->get_name(),
				'product_id' => $existing->get_id(),
				'rows'       => array( $num ),
				'parent'     => $parent_data,
				'cats'       => $cats,
				'var_attrs'  => array(),
				'const_attrs'=> array(),
				'variations' => array(),
				'changes'    => $changes,
			);
		}

		if ( 'simple' !== $type ) {
			$this->issue( $num, $sku, 'SKU', sprintf( 'Ya existe un producto con este SKU de un tipo que el importador no modifica (%s). Editalo a mano desde Productos.', $type ) );
			return null;
		}

		// Actualización de producto simple
		$this->check_sale( $row, null !== $row['regular_price'] ? $row['regular_price'] : $existing->get_regular_price( 'edit' ) );
		$cats = $this->resolve_categories( $row, $row, false );
		if ( $this->is_rejected( $num ) ) {
			return null;
		}
		$changes = $this->diff_simple( $existing, $row, $cats );
		return array(
			'type'       => 'simple',
			'action'     => $changes ? 'update' : 'nochange',
			'sku'        => $sku,
			'model'      => '',
			'name'       => $existing->get_name(),
			'product_id' => $existing->get_id(),
			'rows'       => array( $num ),
			'row'        => $row,
			'cats'       => $cats,
			'changes'    => $changes,
		);
	}

	/* ------------------------------------------------------------------
	 * Modelo con variantes
	 * --------------------------------------------------------------- */
	private function plan_group( array $rows, array $skus_in_file ) {
		$model = $rows[0]['model'];
		$nums  = wp_list_pluck( $rows, 'row' );
		$first = $rows[0]['row'];

		$unit = array(
			'type'       => 'variable',
			'action'     => 'create',
			'sku'        => $model,
			'model'      => $model,
			'name'       => '',
			'product_id' => 0,
			'rows'       => $nums,
			'variations' => array(),
			'changes'    => array(),
		);

		// El código de modelo pasa a ser el SKU del producto "padre".
		if ( isset( $skus_in_file[ strtolower( $model ) ] ) ) {
			$this->issue( $first, $rows[0]['sku'], 'Modelo (agrupa variantes)', sprintf( 'El código de modelo «%s» es igual al SKU de la fila %d. El modelo tiene que ser un código distinto a los SKU de sus variantes.', $model, $skus_in_file[ strtolower( $model ) ] ) );
			return $unit;
		}

		$parent = Arosa_Importer_Store::product_by_sku( $model );
		if ( $parent && ! $parent->is_type( 'variable' ) ) {
			$this->issue( $first, $rows[0]['sku'], 'Modelo (agrupa variantes)', sprintf( 'Ya existe un producto «%s» con el código %s y no tiene variantes. Usá otro código de modelo.', $parent->get_name(), $model ) );
			return $unit;
		}
		if ( ! $parent && Arosa_Importer_Store::trashed_sku( $model ) ) {
			$this->issue( $first, $rows[0]['sku'], 'Modelo (agrupa variantes)', 'Hay un producto en la papelera con este código de modelo. Restauralo o vacía la papelera antes de importar.' );
			return $unit;
		}
		if ( $parent ) {
			$unit['action']     = 'update';
			$unit['product_id'] = $parent->get_id();
		}

		$parent_data  = $this->parent_data( $rows );
		$unit['name'] = '' !== $parent_data['name'] ? $parent_data['name'] : ( $parent ? $parent->get_name() : '' );

		if ( ! $parent ) {
			if ( '' === $parent_data['name'] ) {
				$this->issue( $first, $rows[0]['sku'], 'Nombre del producto', 'Falta el nombre del producto (alcanza con escribirlo en la primera fila del modelo).' );
			}
			if ( '' === $parent_data['category'] ) {
				$this->issue( $first, $rows[0]['sku'], 'Categoría', 'Falta la categoría (alcanza con escribirla en la primera fila del modelo).' );
			}
		}
		$cats = $this->resolve_categories( $parent_data, $rows[0], ! $parent );

		// --- ¿Qué atributos forman las variantes? ---
		$labels   = Arosa_Importer_Columns::attributes();
		$distinct = array();
		foreach ( $rows as $row ) {
			foreach ( $row['attrs'] as $k => $v ) {
				$distinct[ $k ][ Arosa_Importer_Columns::normalize( $v ) ] = $v;
			}
		}
		$var_attrs = array();
		foreach ( $distinct as $k => $vals ) {
			if ( count( $vals ) > 1 ) {
				$var_attrs[] = $k;
			}
		}
		$existing_vars = array(); // [ id => [ attr_key => valor ] ]
		if ( $parent ) {
			foreach ( $parent->get_attributes() as $attr ) {
				if ( ! $attr->get_variation() ) {
					continue;
				}
				$key = $this->attr_key_from_name( $attr->get_name() );
				if ( $key && ! in_array( $key, $var_attrs, true ) ) {
					$var_attrs[] = $key;
				} elseif ( ! $key ) {
					$unit['foreign_var_attr'] = wc_attribute_label( $attr->get_name(), $parent );
				}
			}
			foreach ( $parent->get_children() as $child_id ) {
				$child = wc_get_product( $child_id );
				if ( ! $child ) {
					continue;
				}
				$combo = array();
				foreach ( $var_attrs as $k ) {
					$combo[ $k ] = Arosa_Importer_Store::current_attribute( $child, $labels[ $k ] );
				}
				$existing_vars[ $child_id ] = $combo;
			}
		}
		if ( ! $var_attrs ) {
			// Una sola fila o todas iguales: se usan talle / color si están.
			foreach ( array( 'attr_talle', 'attr_color', 'attr_material' ) as $k ) {
				if ( isset( $distinct[ $k ] ) ) {
					$var_attrs[] = $k;
					break;
				}
			}
		}
		if ( ! $var_attrs ) {
			foreach ( $rows as $row ) {
				$this->issue( $row['row'], $row['sku'], 'Modelo (agrupa variantes)', 'Las variantes de un modelo tienen que diferenciarse por Color, Talle o medida o Material. Completá esas columnas o dejá vacío el Modelo si es un producto sin variantes.' );
			}
			return $unit;
		}
		$const_attrs = array();
		foreach ( $distinct as $k => $vals ) {
			if ( ! in_array( $k, $var_attrs, true ) ) {
				$const_attrs[ $k ] = reset( $vals );
			}
		}

		// --- Cada variante ---
		$combos = array();
		foreach ( $rows as $row ) {
			$num = $row['row'];
			if ( $this->is_rejected( $num ) || '' === $row['sku'] ) {
				continue;
			}
			$existing = Arosa_Importer_Store::product_by_sku( $row['sku'] );
			$var      = array(
				'row'    => $row,
				'action' => 'create',
				'id'     => 0,
			);
			if ( $existing ) {
				if ( ! $existing->is_type( 'variation' ) ) {
					$this->issue( $num, $row['sku'], 'SKU', sprintf( 'Este SKU ya existe como producto independiente («%s»). No se puede convertir en variante: usá otro SKU.', $existing->get_name() ) );
					continue;
				}
				if ( ! $parent || (int) $existing->get_parent_id() !== (int) $parent->get_id() ) {
					$owner = wc_get_product( $existing->get_parent_id() );
					$this->issue( $num, $row['sku'], 'SKU', sprintf( 'Este SKU ya es una variante de otro producto («%s», modelo %s).', $owner ? $owner->get_name() : '?', $owner ? $owner->get_sku() : '?' ) );
					continue;
				}
				$var['action'] = 'update';
				$var['id']     = $existing->get_id();
			} elseif ( Arosa_Importer_Store::trashed_sku( $row['sku'] ) ) {
				$this->issue( $num, $row['sku'], 'SKU', 'Hay un producto en la papelera con este SKU. Restauralo o vacía la papelera antes de importar.' );
				continue;
			}

			if ( 'create' === $var['action'] ) {
				if ( ! empty( $unit['foreign_var_attr'] ) ) {
					$this->issue( $num, $row['sku'], 'Modelo (agrupa variantes)', sprintf( 'Este producto tiene variantes por «%s», que no está en la plantilla. Agregá esta variante a mano desde Productos.', $unit['foreign_var_attr'] ) );
					continue;
				}
				if ( null === $row['regular_price'] ) {
					$this->issue( $num, $row['sku'], 'Precio de venta', 'Falta el precio de venta de esta variante.' );
				}
			}
			$regular = null !== $row['regular_price'] ? $row['regular_price'] : ( $existing ? $existing->get_regular_price( 'edit' ) : null );
			$this->check_sale( $row, $regular );

			// Combinación de atributos (valor de la fila o, si está vacío, el actual).
			$combo = array();
			foreach ( $var_attrs as $k ) {
				$v = isset( $row['attrs'][ $k ] ) ? $row['attrs'][ $k ] : '';
				if ( '' === $v && $existing && isset( $existing_vars[ $existing->get_id() ][ $k ] ) ) {
					$v = $existing_vars[ $existing->get_id() ][ $k ];
				}
				if ( '' === $v ) {
					$this->issue( $num, $row['sku'], $labels[ $k ], sprintf( 'Falta «%s»: es lo que diferencia a esta variante de las demás del modelo %s.', $labels[ $k ], $model ) );
				}
				$combo[ $k ] = $v;
			}
			$combo_key = Arosa_Importer_Columns::normalize( implode( '|', $combo ) );
			if ( isset( $combos[ $combo_key ] ) ) {
				$this->issue( $num, $row['sku'], $labels[ $var_attrs[0] ], sprintf( 'Hay dos variantes iguales (%s) en el modelo %s: filas %d y %d.', implode( ' / ', array_filter( $combo ) ), $model, $combos[ $combo_key ], $num ) );
			}
			$combos[ $combo_key ] = $num;
			foreach ( $existing_vars as $vid => $ecombo ) {
				if ( $var['id'] === $vid ) {
					continue;
				}
				if ( Arosa_Importer_Columns::normalize( implode( '|', $ecombo ) ) === $combo_key ) {
					$other = wc_get_product( $vid );
					$this->issue( $num, $row['sku'], $labels[ $var_attrs[0] ], sprintf( 'Ya existe una variante %s en este producto (SKU %s).', implode( ' / ', array_filter( $combo ) ), $other ? $other->get_sku() : $vid ) );
				}
			}
			$var['combo'] = $combo;
			if ( $existing ) {
				$var['changes'] = $this->diff_variation( $existing, $row, $combo, $labels );
				if ( ! $var['changes'] ) {
					$var['action'] = 'nochange';
				}
			}
			$unit['variations'][] = $var;
		}

		$unit['parent']      = $parent_data;
		$unit['cats']        = $cats;
		$unit['var_attrs']   = $var_attrs;
		$unit['const_attrs'] = $const_attrs;
		if ( $parent ) {
			$unit['changes'] = $this->diff_parent( $parent, $parent_data, $cats, $const_attrs );
			$pending         = array_filter( $unit['variations'], function ( $v ) {
				return 'nochange' !== $v['action'];
			} );
			if ( ! $unit['changes'] && ! $pending ) {
				$unit['action'] = 'nochange';
			}
		}
		return $unit;
	}

	/** Datos generales del modelo: primer valor no vacío; avisa si hay contradicciones. */
	private function parent_data( array $rows ) {
		$fields = array( 'name', 'category', 'subcategory', 'short_description', 'description', 'featured', 'status' );
		$data   = array_fill_keys( $fields, '' );
		$data['featured'] = null;
		$data['status']   = null;
		$from             = array();
		foreach ( $rows as $row ) {
			foreach ( $fields as $f ) {
				$v = $row[ $f ];
				if ( null === $v || '' === $v ) {
					continue;
				}
				if ( null === $data[ $f ] || '' === $data[ $f ] ) {
					$data[ $f ] = $v;
					$from[ $f ] = $row['row'];
				} elseif ( $data[ $f ] !== $v && count( $rows ) > 1 ) {
					$this->issue( $row['row'], $row['sku'], Arosa_Importer_Columns::label( $f ), sprintf( 'Las variantes de un mismo modelo comparten este dato: se usa el de la fila %d y este se ignora.', $from[ $f ] ), 'warning' );
				}
			}
		}
		// Imagen principal del producto = la de la primera fila que la tenga. Galería = todas.
		$data['image']   = '';
		$data['gallery'] = array();
		foreach ( $rows as $row ) {
			if ( '' === $data['image'] && '' !== $row['image'] ) {
				$data['image'] = $row['image'];
			}
			foreach ( $row['gallery'] as $g ) {
				if ( ! in_array( $g, $data['gallery'], true ) ) {
					$data['gallery'][] = $g;
				}
			}
		}
		return $data;
	}

	/** Campos obligatorios para crear un producto. */
	private function require_new( array $row, $needs_price ) {
		$num = $row['row'];
		if ( '' === $row['name'] ) {
			$this->issue( $num, $row['sku'], 'Nombre del producto', 'Falta el nombre del producto (obligatorio para productos nuevos).' );
		}
		if ( '' === $row['category'] ) {
			$this->issue( $num, $row['sku'], 'Categoría', 'Falta la categoría (obligatoria para productos nuevos).' );
		}
		if ( $needs_price && null === $row['regular_price'] ) {
			$this->issue( $num, $row['sku'], 'Precio de venta', 'Falta el precio de venta (obligatorio para productos nuevos).' );
		}
	}

	private function check_sale( array $row, $regular ) {
		if ( is_float( $row['sale_price'] ) && '' !== $regular && null !== $regular && $row['sale_price'] >= (float) $regular ) {
			$this->issue( $row['row'], $row['sku'], 'Precio promocional', sprintf( 'El precio promocional (%s) tiene que ser menor al precio de venta (%s).', Arosa_Importer_Columns::format_price( $row['sale_price'] ), Arosa_Importer_Columns::format_price( $regular ) ) );
		}
	}

	/**
	 * Resuelve Categoría / Subcategoría.
	 *
	 * @return array [ 'main' => [id|0, nombre, nueva?], 'sub' => [...] ] o vacío si no se indicó.
	 */
	private function resolve_categories( array $data, array $row, $is_new ) {
		$out = array();
		$num = $row['row'];
		$sku = $row['sku'];
		$cat = $data['category'];
		$sub = $data['subcategory'];
		if ( '' === $cat ) {
			if ( '' !== $sub ) {
				$this->issue( $num, $sku, 'Subcategoría', 'Para indicar la subcategoría, completá también la categoría.' );
			}
			return $out;
		}

		$term = Arosa_Importer_Store::find_category( $cat, 0 );
		if ( ! $term ) {
			// ¿Escribió una subcategoría existente en la columna Categoría?
			foreach ( Arosa_Importer_Store::categories() as $t ) {
				if ( Arosa_Importer_Columns::normalize( html_entity_decode( $t->name ) ) === Arosa_Importer_Columns::normalize( $cat ) ) {
					$term = $t;
					break;
				}
			}
		}
		if ( $term ) {
			$out['main'] = array( (int) $term->term_id, html_entity_decode( $term->name ), false, 0 );
		} else {
			$similar = Arosa_Importer_Store::similar_category( $cat, 0 );
			if ( $similar ) {
				$this->issue( $num, $sku, 'Categoría', sprintf( 'La categoría «%s» no existe. ¿Quisiste decir «%s»? Elegila de la lista desplegable.', $cat, html_entity_decode( $similar->name ) ) );
				return $out;
			}
			$out['main'] = array( 0, $cat, true, 0 );
			$key         = 'c:' . Arosa_Importer_Columns::normalize( $cat );
			if ( ! isset( $this->new_terms[ $key ] ) ) { // se avisa una sola vez por categoría
				$this->new_terms[ $key ] = $cat;
				$this->issue( $num, $sku, 'Categoría', sprintf( 'La categoría «%s» no existe en la tienda: se va a crear.', $cat ), 'warning' );
			}
		}

		if ( '' !== $sub ) {
			$parent_id = $out['main'][0];
			$sterm     = $parent_id ? Arosa_Importer_Store::find_category( $sub, $parent_id ) : null;
			if ( $sterm ) {
				$out['sub'] = array( (int) $sterm->term_id, html_entity_decode( $sterm->name ), false, $parent_id );
			} else {
				$similar = $parent_id ? Arosa_Importer_Store::similar_category( $sub, $parent_id ) : null;
				if ( $similar && Arosa_Importer_Columns::normalize( $similar->name ) !== Arosa_Importer_Columns::normalize( $sub ) ) {
					$this->issue( $num, $sku, 'Subcategoría', sprintf( 'La subcategoría «%s» no existe dentro de «%s». ¿Quisiste decir «%s»?', $sub, $out['main'][1], html_entity_decode( $similar->name ) ) );
					return $out;
				}
				$out['sub'] = array( 0, $sub, true, $parent_id );
				$key        = 's:' . Arosa_Importer_Columns::normalize( $out['main'][1] . '>' . $sub );
				if ( ! isset( $this->new_terms[ $key ] ) ) {
					$this->new_terms[ $key ] = $out['main'][1] . ' › ' . $sub;
					$this->issue( $num, $sku, 'Subcategoría', sprintf( 'La subcategoría «%s» no existe dentro de «%s»: se va a crear.', $sub, $out['main'][1] ), 'warning' );
				}
			}
		}
		return $out;
	}

	/** "pa_color" / "color" → "attr_color". */
	private function attr_key_from_name( $name ) {
		foreach ( Arosa_Importer_Columns::attributes() as $key => $label ) {
			$tax = Arosa_Importer_Store::global_attribute( $label );
			if ( ( $tax && $tax === $name ) || sanitize_title( $label ) === sanitize_title( $name ) || Arosa_Importer_Columns::normalize( $label ) === Arosa_Importer_Columns::normalize( $name ) ) {
				return $key;
			}
		}
		return '';
	}

	/* ------------------------------------------------------------------
	 * Comparación (vista previa de los cambios)
	 * --------------------------------------------------------------- */

	private function diff_simple( WC_Product $p, array $row, array $cats ) {
		$c = array();
		if ( '' !== $row['name'] && $row['name'] !== $p->get_name( 'edit' ) ) {
			$c[] = sprintf( 'Nombre: «%s» → «%s»', $p->get_name( 'edit' ), $row['name'] );
		}
		$c = array_merge( $c, $this->diff_prices_stock( $p, $row ) );
		$c = array_merge( $c, $this->diff_common( $p, $row, $cats ) );
		foreach ( $row['attrs'] as $k => $v ) {
			$label = Arosa_Importer_Columns::attributes()[ $k ];
			$cur   = Arosa_Importer_Store::current_attribute( $p, $label );
			if ( Arosa_Importer_Columns::normalize( $cur ) !== Arosa_Importer_Columns::normalize( $v ) ) {
				$c[] = sprintf( '%s: %s → %s', $label, '' === $cur ? '—' : $cur, $v );
			}
		}
		return $c;
	}

	private function diff_variation( WC_Product $v, array $row, array $combo = array(), array $labels = array() ) {
		$c = $this->diff_prices_stock( $v, $row );
		if ( '' !== $row['image'] ) {
			$c[] = 'Imagen de la variante';
		}
		foreach ( $combo as $k => $val ) {
			$cur = Arosa_Importer_Store::current_attribute( $v, $labels[ $k ] );
			if ( Arosa_Importer_Columns::normalize( $cur ) !== Arosa_Importer_Columns::normalize( $val ) ) {
				$c[] = sprintf( '%s: %s → %s', $labels[ $k ], '' === $cur ? '—' : $cur, $val );
			}
		}
		return $c;
	}

	private function diff_parent( WC_Product $p, array $data, array $cats, array $const_attrs ) {
		$c = array();
		if ( '' !== $data['name'] && $data['name'] !== $p->get_name( 'edit' ) ) {
			$c[] = sprintf( 'Nombre: «%s» → «%s»', $p->get_name( 'edit' ), $data['name'] );
		}
		$c = array_merge( $c, $this->diff_common( $p, $data, $cats ) );
		foreach ( $const_attrs as $k => $v ) {
			$label = Arosa_Importer_Columns::attributes()[ $k ];
			$cur   = Arosa_Importer_Store::current_attribute( $p, $label );
			if ( Arosa_Importer_Columns::normalize( $cur ) !== Arosa_Importer_Columns::normalize( $v ) ) {
				$c[] = sprintf( '%s: %s → %s', $label, '' === $cur ? '—' : $cur, $v );
			}
		}
		return $c;
	}

	private function diff_prices_stock( WC_Product $p, array $row ) {
		$c   = array();
		$cur = $p->get_regular_price( 'edit' );
		if ( null !== $row['regular_price'] && ( '' === $cur || abs( (float) $cur - $row['regular_price'] ) > 0.001 ) ) {
			$c[] = sprintf( 'Precio: %s → %s', Arosa_Importer_Columns::format_price( $cur ), Arosa_Importer_Columns::format_price( $row['regular_price'] ) );
		}
		$cur = $p->get_sale_price( 'edit' );
		if ( 'remove' === $row['sale_price'] && '' !== $cur ) {
			$c[] = sprintf( 'Se quita la oferta de %s', Arosa_Importer_Columns::format_price( $cur ) );
		} elseif ( is_float( $row['sale_price'] ) && ( '' === $cur || abs( (float) $cur - $row['sale_price'] ) > 0.001 ) ) {
			$c[] = sprintf( 'Precio promocional: %s → %s', Arosa_Importer_Columns::format_price( $cur ), Arosa_Importer_Columns::format_price( $row['sale_price'] ) );
		}
		if ( null !== $row['stock'] ) {
			$managed = $p->get_manage_stock( 'edit' ) && 'parent' !== $p->get_manage_stock();
			$qty     = $managed ? (int) $p->get_stock_quantity( 'edit' ) : null;
			if ( ! $managed || $qty !== $row['stock'] ) {
				$c[] = sprintf( 'Stock: %s → %d', $managed ? $qty : 'sin control', $row['stock'] );
			}
		}
		return $c;
	}

	private function diff_common( WC_Product $p, array $data, array $cats ) {
		$c = array();
		if ( ! empty( $cats['main'] ) ) {
			$want = array( $cats['main'][1] );
			if ( ! empty( $cats['sub'] ) ) {
				$want[] = $cats['sub'][1];
			}
			$have = array();
			foreach ( $p->get_category_ids( 'edit' ) as $id ) {
				$t = get_term( $id, 'product_cat' );
				if ( $t && ! is_wp_error( $t ) ) {
					$have[] = html_entity_decode( $t->name );
				}
			}
			$norm = function ( $list ) {
				$list = array_map( array( 'Arosa_Importer_Columns', 'normalize' ), $list );
				sort( $list );
				return $list;
			};
			if ( $norm( $want ) !== $norm( $have ) ) {
				$c[] = sprintf( 'Categorías: %s → %s', $have ? implode( ', ', $have ) : '—', implode( ', ', $want ) );
			}
		}
		if ( '' !== $data['short_description'] && trim( $data['short_description'] ) !== trim( $p->get_short_description( 'edit' ) ) ) {
			$c[] = 'Descripción corta';
		}
		if ( '' !== $data['description'] && trim( $data['description'] ) !== trim( $p->get_description( 'edit' ) ) ) {
			$c[] = 'Descripción completa';
		}
		if ( null !== $data['featured'] && (bool) $data['featured'] !== $p->get_featured( 'edit' ) ) {
			$c[] = $data['featured'] ? 'Pasa a ser destacado' : 'Deja de ser destacado';
		}
		if ( null !== $data['status'] && $data['status'] !== $p->get_status( 'edit' ) ) {
			$c[] = 'publish' === $data['status'] ? 'Estado: Inactivo → Activo' : 'Estado: Activo → Inactivo';
		}
		if ( '' !== $data['image'] ) {
			$is_url = Arosa_Importer_Store::is_url( $data['image'] );
			$id     = $is_url ? Arosa_Importer_Store::attachment_by_source_url( $data['image'] ) : Arosa_Importer_Store::attachment_by_filename( $data['image'] );
			// Un archivo que no está en Medios ya se avisó y no cambia nada.
			if ( ( $is_url && ! $id ) || ( $id && (int) $id !== (int) $p->get_image_id( 'edit' ) ) ) {
				$c[] = 'Imagen principal';
			}
		}
		if ( $data['gallery'] ) {
			$ids = array();
			foreach ( $data['gallery'] as $g ) {
				$ids[] = Arosa_Importer_Store::is_url( $g ) ? Arosa_Importer_Store::attachment_by_source_url( $g ) : Arosa_Importer_Store::attachment_by_filename( $g );
			}
			$pending_url = false; // enlace que todavía no se descargó
			foreach ( $data['gallery'] as $i => $g ) {
				if ( ! $ids[ $i ] && Arosa_Importer_Store::is_url( $g ) ) {
					$pending_url = true;
				}
			}
			$known   = array_values( array_map( 'intval', array_filter( $ids ) ) );
			$current = array_map( 'intval', $p->get_gallery_image_ids( 'edit' ) );
			if ( $pending_url || ( $known && $known !== $current ) ) {
				$c[] = 'Imágenes adicionales';
			}
		}
		return $c;
	}

	/* ------------------------------------------------------------------
	 * Plan y resumen
	 * --------------------------------------------------------------- */

	private function build_plan( array $units, array $parsed, $file_name ) {
		$summary = array(
			'rows'          => count( $parsed ),
			'create'        => 0,
			'update'        => 0,
			'nochange'      => 0,
			'rejected_rows' => count( $this->rejected ),
			'variations'    => 0,
			'errors'        => 0,
			'warnings'      => 0,
		);
		foreach ( $units as $u ) {
			$summary[ $u['action'] ]++;
			if ( 'variable' === $u['type'] ) {
				$summary['variations'] += count( $u['variations'] );
			}
		}
		foreach ( $this->issues as $i ) {
			$summary[ 'error' === $i['level'] ? 'errors' : 'warnings' ]++;
		}
		usort( $this->issues, function ( $a, $b ) {
			return $a['row'] === $b['row'] ? strcmp( $a['level'], $b['level'] ) : $a['row'] - $b['row'];
		} );
		return array(
			'file'      => sanitize_file_name( $file_name ),
			'created'   => time(),
			'units'     => $units,
			'issues'    => $this->issues,
			'rejected'  => array_keys( $this->rejected ),
			'new_terms' => array_values( $this->new_terms ),
			'summary'   => $summary,
		);
	}

	private function issue( $row, $sku, $field, $message, $level = 'error' ) {
		$this->issues[] = array(
			'row'     => (int) $row,
			'sku'     => (string) $sku,
			'field'   => (string) $field,
			'message' => (string) $message,
			'level'   => $level,
		);
		if ( 'error' === $level && $row ) {
			$this->rejected[ (int) $row ] = true;
		}
	}

	private function is_rejected( $row ) {
		return isset( $this->rejected[ (int) $row ] );
	}

	private function sku_of( array $unit, $row ) {
		foreach ( isset( $unit['variations'] ) ? $unit['variations'] : array() as $v ) {
			if ( $v['row']['row'] === $row ) {
				return $v['row']['sku'];
			}
		}
		return $unit['sku'];
	}

	/* ==================================================================
	 * ETAPA 2: EJECUCIÓN
	 * ================================================================ */

	/**
	 * Ejecuta una unidad del plan dentro de una transacción.
	 *
	 * @return array [ 'status' => created|updated|skipped|failed, 'product_id', 'message', 'warnings' => [] ]
	 */
	public static function run_unit( array $unit, $allow_updates ) {
		global $wpdb;
		$result = array(
			'status'     => 'skipped',
			'product_id' => 0,
			'message'    => '',
			'warnings'   => array(),
		);

		if ( 'nochange' === $unit['action'] ) {
			$result['message'] = 'Sin cambios.';
			return $result;
		}
		if ( 'update' === $unit['action'] && ! $allow_updates ) {
			$result['message'] = 'No se actualizó: la actualización de productos existentes no fue confirmada.';
			return $result;
		}

		$created_media = array();
		$images        = self::prepare_images( $unit, $created_media, $result['warnings'] );

		$wpdb->query( 'START TRANSACTION' ); // phpcs:ignore
		try {
			self::assert_still_valid( $unit );
			if ( 'variable' === $unit['type'] ) {
				$id = self::save_variable( $unit, $images );
			} elseif ( 'variation' === $unit['type'] ) {
				$id = self::save_variation_only( $unit, $images );
			} else {
				$id = self::save_simple( $unit, $images );
			}
			$wpdb->query( 'COMMIT' ); // phpcs:ignore
			$result['status']     = 'create' === $unit['action'] ? 'created' : 'updated';
			$result['product_id'] = $id;
			foreach ( $created_media as $mid ) {
				if ( ! wp_get_post_parent_id( $mid ) ) {
					wp_update_post( array( 'ID' => $mid, 'post_parent' => $id ) );
				}
			}
		} catch ( Throwable $e ) {
			$wpdb->query( 'ROLLBACK' ); // phpcs:ignore
			foreach ( $created_media as $mid ) {
				wp_delete_attachment( $mid, true );
			}
			Arosa_Importer_Store::reset_cache();
			if ( function_exists( 'wp_cache_flush_group' ) ) {
				wp_cache_flush_group( 'products' );
			}
			$result['status']  = 'failed';
			$result['message'] = self::friendly_error( $e );
		}
		if ( function_exists( 'wc_delete_product_transients' ) && $result['product_id'] ) {
			wc_delete_product_transients( $result['product_id'] );
		}
		return $result;
	}

	private static function friendly_error( Throwable $e ) {
		$msg = $e->getMessage();
		if ( $e instanceof WC_Data_Exception && 'product_invalid_sku' === $e->getErrorCode() ) {
			return 'El SKU ya está en uso por otro producto (puede haberse creado mientras tanto). Volvé a subir la planilla.';
		}
		return 'No se pudo guardar: ' . wp_strip_all_tags( $msg );
	}

	/** Entre la vista previa y la confirmación la tienda pudo cambiar: se vuelve a verificar. */
	private static function assert_still_valid( array $unit ) {
		$check = function ( $sku, $expect_id ) {
			$id = (int) wc_get_product_id_by_sku( $sku );
			if ( $expect_id && $id !== (int) $expect_id ) {
				throw new Exception( sprintf( 'El producto con SKU %s cambió desde la vista previa. Volvé a subir la planilla.', $sku ) );
			}
			if ( ! $expect_id && $id ) {
				throw new Exception( sprintf( 'El SKU %s se creó en la tienda después de la vista previa. Volvé a subir la planilla.', $sku ) );
			}
		};
		if ( 'variable' === $unit['type'] ) {
			$check( $unit['sku'], 'create' === $unit['action'] ? 0 : $unit['product_id'] );
			foreach ( $unit['variations'] as $v ) {
				$check( $v['row']['sku'], $v['id'] );
			}
		} else {
			$check( $unit['sku'], 'create' === $unit['action'] ? 0 : $unit['product_id'] );
		}
	}

	/** Resuelve/descarga las imágenes antes de abrir la transacción. */
	private static function prepare_images( array $unit, array &$created, array &$warnings ) {
		$resolve = function ( $ref ) use ( &$created, &$warnings, $unit ) {
			if ( '' === $ref ) {
				return 0;
			}
			try {
				return Arosa_Importer_Store::resolve_image( $ref, isset( $unit['product_id'] ) ? (int) $unit['product_id'] : 0, $created );
			} catch ( Exception $e ) {
				$warnings[] = $e->getMessage();
				return 0;
			}
		};
		$data = isset( $unit['parent'] ) ? $unit['parent'] : ( isset( $unit['row'] ) ? $unit['row'] : array() );
		$out  = array(
			'image'      => isset( $data['image'] ) ? $resolve( $data['image'] ) : 0,
			'gallery'    => array(),
			'variations' => array(),
		);
		if ( ! empty( $data['gallery'] ) ) {
			foreach ( $data['gallery'] as $g ) {
				$id = $resolve( $g );
				if ( $id ) {
					$out['gallery'][] = $id;
				}
			}
		}
		if ( ! empty( $unit['variations'] ) ) {
			foreach ( $unit['variations'] as $i => $v ) {
				$out['variations'][ $i ] = $resolve( $v['row']['image'] );
			}
		}
		return $out;
	}

	private static function categories_for( array $cats ) {
		if ( empty( $cats['main'] ) ) {
			return null;
		}
		$main = $cats['main'][0] ? $cats['main'][0] : Arosa_Importer_Store::ensure_category( $cats['main'][1], 0 );
		$ids  = array( $main );
		if ( ! empty( $cats['sub'] ) ) {
			$ids[] = $cats['sub'][0] ? $cats['sub'][0] : Arosa_Importer_Store::ensure_category( $cats['sub'][1], $main );
		}
		return $ids;
	}

	/** Campos comunes de producto simple / variable. */
	private static function apply_common( WC_Product $p, array $data, array $cats, array $images, $is_new ) {
		if ( '' !== $data['name'] ) {
			$p->set_name( $data['name'] );
		}
		$ids = self::categories_for( $cats );
		if ( null !== $ids ) {
			$p->set_category_ids( $ids );
		}
		if ( '' !== $data['short_description'] ) {
			$p->set_short_description( wp_kses_post( $data['short_description'] ) );
		}
		if ( '' !== $data['description'] ) {
			$p->set_description( wp_kses_post( $data['description'] ) );
		}
		if ( null !== $data['featured'] ) {
			$p->set_featured( (bool) $data['featured'] );
		}
		if ( null !== $data['status'] ) {
			$p->set_status( $data['status'] );
		} elseif ( $is_new ) {
			$p->set_status( 'publish' );
		}
		if ( $images['image'] ) {
			$p->set_image_id( $images['image'] );
		}
		if ( $images['gallery'] ) {
			$p->set_gallery_image_ids( $images['gallery'] );
		}
	}

	private static function apply_price_stock( WC_Product $p, array $row ) {
		if ( null !== $row['regular_price'] ) {
			$p->set_regular_price( wc_format_decimal( $row['regular_price'] ) );
		}
		if ( 'remove' === $row['sale_price'] ) {
			$p->set_sale_price( '' );
			$p->set_date_on_sale_from( null );
			$p->set_date_on_sale_to( null );
		} elseif ( is_float( $row['sale_price'] ) ) {
			$p->set_sale_price( wc_format_decimal( $row['sale_price'] ) );
		}
		if ( null !== $row['stock'] ) {
			$p->set_manage_stock( true );
			$p->set_stock_quantity( $row['stock'] );
			$p->set_stock_status( $row['stock'] > 0 ? 'instock' : 'outofstock' );
		}
	}

	/**
	 * Construye un WC_Product_Attribute conservando lo que ya tenía el producto.
	 *
	 * @param array $values Valores (texto).
	 * @param bool  $merge  Agregar a los existentes (variantes) o reemplazar.
	 */
	private static function build_attribute( $label, array $values, $variation, $existing, $position ) {
		$tax  = Arosa_Importer_Store::global_attribute( $label );
		$attr = new WC_Product_Attribute();
		if ( $tax ) {
			$ids = $existing && $variation ? $existing->get_options() : array();
			foreach ( $values as $v ) {
				$term  = Arosa_Importer_Store::ensure_attribute_term( $tax, $v );
				$ids[] = (int) $term->term_id;
			}
			$attr->set_id( wc_attribute_taxonomy_id_by_name( $tax ) );
			$attr->set_name( $tax );
			$attr->set_options( array_values( array_unique( array_map( 'intval', $ids ) ) ) );
		} else {
			$opts = $existing && $variation ? $existing->get_options() : array();
			foreach ( $values as $v ) {
				$found = false;
				foreach ( $opts as $o ) {
					if ( Arosa_Importer_Columns::normalize( $o ) === Arosa_Importer_Columns::normalize( $v ) ) {
						$found = true;
					}
				}
				if ( ! $found ) {
					$opts[] = $v;
				}
			}
			$attr->set_id( 0 );
			$attr->set_name( $existing ? $existing->get_name() : $label );
			$attr->set_options( array_values( $opts ) );
		}
		$attr->set_position( $existing ? $existing->get_position() : $position );
		$attr->set_visible( true );
		$attr->set_variation( (bool) $variation );
		return $attr;
	}

	/** Busca entre los atributos actuales el que corresponde a una etiqueta. */
	private static function find_existing_attribute( array $attributes, $label ) {
		$tax = Arosa_Importer_Store::global_attribute( $label );
		foreach ( $attributes as $key => $attr ) {
			if ( ( $tax && $attr->get_name() === $tax ) || sanitize_title( $attr->get_name() ) === sanitize_title( $label ) ) {
				return array( $key, $attr );
			}
		}
		return array( null, null );
	}

	/** Valor que se guarda en la variante para un atributo: slug (global) o texto (propio). */
	private static function variation_value( $label, $value, WC_Product_Attribute $attr ) {
		if ( $attr->is_taxonomy() ) {
			$term = Arosa_Importer_Store::ensure_attribute_term( $attr->get_name(), $value );
			return array( $attr->get_name(), $term->slug );
		}
		foreach ( $attr->get_options() as $o ) {
			if ( Arosa_Importer_Columns::normalize( $o ) === Arosa_Importer_Columns::normalize( $value ) ) {
				$value = $o;
			}
		}
		return array( sanitize_title( $attr->get_name() ), $value );
	}

	private static function save_simple( array $unit, array $images ) {
		$row    = $unit['row'];
		$is_new = 'create' === $unit['action'];
		$p      = $is_new ? new WC_Product_Simple() : wc_get_product( $unit['product_id'] );
		if ( ! $p || ! $p->is_type( 'simple' ) ) {
			throw new Exception( 'El producto ya no existe.' );
		}
		if ( $is_new ) {
			$p->set_sku( $row['sku'] );
		}
		self::apply_common( $p, $row, $unit['cats'], $images, $is_new );
		self::apply_price_stock( $p, $row );

		$attributes = $p->get_attributes( 'edit' );
		$labels     = Arosa_Importer_Columns::attributes();
		$pos        = count( $attributes );
		foreach ( $row['attrs'] as $k => $v ) {
			list( $key, $existing ) = self::find_existing_attribute( $attributes, $labels[ $k ] );
			$attr                   = self::build_attribute( $labels[ $k ], array( $v ), false, $existing, $pos++ );
			$attributes[ $key ? $key : sanitize_title( $attr->get_name() ) ] = $attr;
		}
		$p->set_attributes( $attributes );
		$p->save();
		return $p->get_id();
	}

	private static function save_variation_only( array $unit, array $images ) {
		$v = wc_get_product( $unit['product_id'] );
		if ( ! $v || ! $v->is_type( 'variation' ) ) {
			throw new Exception( 'La variante ya no existe.' );
		}
		self::apply_price_stock( $v, $unit['row'] );
		if ( $images['image'] ) {
			$v->set_image_id( $images['image'] );
		}
		$v->save();
		WC_Product_Variable::sync( $v->get_parent_id() );
		return $v->get_parent_id();
	}

	private static function save_variable( array $unit, array $images ) {
		$is_new = 'create' === $unit['action'];
		$p      = $is_new ? new WC_Product_Variable() : wc_get_product( $unit['product_id'] );
		if ( ! $p || ! $p->is_type( 'variable' ) ) {
			throw new Exception( 'El producto ya no existe.' );
		}
		if ( $is_new ) {
			$p->set_sku( $unit['sku'] );
		}
		self::apply_common( $p, $unit['parent'], $unit['cats'], $images, $is_new );

		// Atributos del producto.
		$labels     = Arosa_Importer_Columns::attributes();
		$attributes = $p->get_attributes( 'edit' );
		$pos        = count( $attributes );
		$var_objs   = array();
		foreach ( $unit['var_attrs'] as $k ) {
			$values = array();
			foreach ( $unit['variations'] as $v ) {
				if ( '' !== $v['combo'][ $k ] ) {
					$values[] = $v['combo'][ $k ];
				}
			}
			list( $key, $existing ) = self::find_existing_attribute( $attributes, $labels[ $k ] );
			$attr                   = self::build_attribute( $labels[ $k ], $values, true, $existing, $pos++ );
			$akey                   = $key ? $key : sanitize_title( $attr->get_name() );
			$attributes[ $akey ]    = $attr;
			$var_objs[ $k ]         = $attr;
		}
		foreach ( $unit['const_attrs'] as $k => $v ) {
			list( $key, $existing ) = self::find_existing_attribute( $attributes, $labels[ $k ] );
			$attr                   = self::build_attribute( $labels[ $k ], array( $v ), false, $existing, $pos++ );
			$attributes[ $key ? $key : sanitize_title( $attr->get_name() ) ] = $attr;
		}
		$p->set_attributes( $attributes );
		$p->save();
		$parent_id = $p->get_id();

		// Variantes.
		foreach ( $unit['variations'] as $i => $v ) {
			if ( 'nochange' === $v['action'] ) {
				continue;
			}
			$row = $v['row'];
			if ( 'create' === $v['action'] ) {
				$var = new WC_Product_Variation();
				$var->set_parent_id( $parent_id );
				$var->set_sku( $row['sku'] );
				$var->set_status( 'publish' );
			} else {
				$var = wc_get_product( $v['id'] );
				if ( ! $var ) {
					throw new Exception( sprintf( 'La variante %s ya no existe.', $row['sku'] ) );
				}
			}
			$var_attributes = $var->get_attributes( 'edit' );
			foreach ( $v['combo'] as $k => $value ) {
				if ( '' === $value ) {
					continue;
				}
				list( $akey, $aval )      = self::variation_value( $labels[ $k ], $value, $var_objs[ $k ] );
				$var_attributes[ $akey ] = $aval;
			}
			$var->set_attributes( $var_attributes );
			self::apply_price_stock( $var, $row );
			if ( ! empty( $images['variations'][ $i ] ) ) {
				$var->set_image_id( $images['variations'][ $i ] );
			}
			$var->save();
		}

		WC_Product_Variable::sync( $parent_id );
		return $parent_id;
	}
}
