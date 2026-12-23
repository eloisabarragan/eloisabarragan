<?php
/**
 * Alianzas institucionales: cinta de logos que se desplaza en el pie de todas
 * las páginas. Se administran en el escritorio, menú "Alianzas":
 * título = nombre, Imagen destacada = logo, Orden = posición en la cinta.
 *
 * @package Cervantes
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		register_post_type(
			'cerv_alianza',
			array(
				'labels'        => array(
					'name'                  => 'Alianzas',
					'singular_name'         => 'Alianza',
					'add_new'               => 'Agregar alianza',
					'add_new_item'          => 'Agregar alianza',
					'edit_item'             => 'Editar alianza',
					'all_items'             => 'Todas las alianzas',
					'not_found'             => 'No hay alianzas cargadas.',
					'featured_image'        => 'Logo',
					'set_featured_image'    => 'Elegir logo',
					'remove_featured_image' => 'Quitar logo',
					'use_featured_image'    => 'Usar como logo',
				),
				'description'   => 'Logos que pasan en la cinta del pie de página.',
				'public'        => false,
				'show_ui'       => true,
				'show_in_menu'  => true,
				'menu_position' => 25,
				'menu_icon'     => 'dashicons-awards',
				'supports'      => array( 'title', 'thumbnail', 'page-attributes' ),
			)
		);
	}
);

add_filter(
	'enter_title_here',
	function ( $texto, $post ) {
		return 'cerv_alianza' === $post->post_type ? 'Nombre de la institución' : $texto;
	},
	10,
	2
);

add_action(
	'add_meta_boxes_cerv_alianza',
	function () {
		add_meta_box(
			'cerv_alianza_datos',
			'Datos de la alianza',
			function ( $post ) {
				wp_nonce_field( 'cerv_alianza', 'cerv_alianza_nonce' );
				?>
				<p><label for="cerv_ali_area"><strong>Área</strong> (se muestra solo si la alianza no tiene logo)</label><br>
				<input type="text" id="cerv_ali_area" name="cerv_ali_area" class="widefat" value="<?php echo esc_attr( get_post_meta( $post->ID, '_cerv_area', true ) ); ?>" placeholder="Ej.: Inglés internacional"></p>
				<p><label for="cerv_ali_url"><strong>Enlace</strong> (opcional: la web de la institución)</label><br>
				<input type="url" id="cerv_ali_url" name="cerv_ali_url" class="widefat" value="<?php echo esc_attr( get_post_meta( $post->ID, '_cerv_url', true ) ); ?>" placeholder="https://"></p>
				<p class="description">El logo se carga en el cuadro <strong>Logo</strong> (columna derecha). Mejor en PNG con fondo transparente.<br>
				La posición en la cinta se cambia en <strong>Atributos → Orden</strong> (números más bajos van primero).<br>
				Para sacar una alianza de la web, mandala a la papelera o pasala a borrador.</p>
				<?php
			},
			'cerv_alianza',
			'normal',
			'high'
		);
	}
);

add_action(
	'save_post_cerv_alianza',
	function ( $post_id ) {
		if ( ! isset( $_POST['cerv_alianza_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['cerv_alianza_nonce'] ), 'cerv_alianza' ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		update_post_meta( $post_id, '_cerv_area', sanitize_text_field( wp_unslash( $_POST['cerv_ali_area'] ?? '' ) ) );
		update_post_meta( $post_id, '_cerv_url', esc_url_raw( wp_unslash( $_POST['cerv_ali_url'] ?? '' ) ) );
	}
);

// Columnas del listado: logo y orden.
add_filter(
	'manage_cerv_alianza_posts_columns',
	function ( $cols ) {
		return array(
			'cb'          => $cols['cb'],
			'cerv_logo'   => 'Logo',
			'title'       => 'Nombre',
			'cerv_orden'  => 'Orden',
		);
	}
);
add_action(
	'manage_cerv_alianza_posts_custom_column',
	function ( $col, $post_id ) {
		if ( 'cerv_logo' === $col ) {
			echo has_post_thumbnail( $post_id ) ? get_the_post_thumbnail( $post_id, array( 90, 50 ), array( 'style' => 'max-height:44px;width:auto' ) ) : '<em>sin logo</em>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		} elseif ( 'cerv_orden' === $col ) {
			echo (int) get_post_field( 'menu_order', $post_id );
		}
	},
	10,
	2
);
add_action(
	'pre_get_posts',
	function ( $q ) {
		if ( is_admin() && $q->is_main_query() && 'cerv_alianza' === $q->get( 'post_type' ) && ! $q->get( 'orderby' ) ) {
			$q->set( 'orderby', array( 'menu_order' => 'ASC', 'date' => 'ASC' ) );
		}
	}
);

/**
 * HTML de la cinta (misma estructura que la versión estática).
 */
function cervantes_alianzas_html() {
	$alianzas = get_posts(
		array(
			'post_type'      => 'cerv_alianza',
			'post_status'    => 'publish',
			'posts_per_page' => 50,
			'orderby'        => array( 'menu_order' => 'ASC', 'date' => 'ASC' ),
		)
	);
	if ( ! $alianzas ) {
		return '';
	}
	$items = '';
	foreach ( $alianzas as $a ) {
		$nombre = get_the_title( $a );
		$logo   = get_the_post_thumbnail_url( $a, 'medium' );
		$url    = get_post_meta( $a->ID, '_cerv_url', true );
		$dentro = $logo
			? '<img src="' . esc_url( $logo ) . '" alt="' . esc_attr( $nombre ) . '" loading="lazy">'
			: '<span class="cf-ali-txt"><strong>' . esc_html( $nombre ) . '</strong><small>' . esc_html( get_post_meta( $a->ID, '_cerv_area', true ) ) . '</small></span>';
		$items .= $url
			? '<li class="cf-ali"><a href="' . esc_url( $url ) . '" title="' . esc_attr( $nombre ) . '" target="_blank" rel="noopener">' . $dentro . '</a></li>'
			: '<li class="cf-ali"><span title="' . esc_attr( $nombre ) . '">' . $dentro . '</span></li>';
	}
	$veces = max( 1, (int) ceil( 8 / count( $alianzas ) ) );
	$items = str_repeat( $items, $veces );
	return '<div class="cf-marquee" style="--ali-dur:' . ( count( $alianzas ) * $veces * 5 ) . 's"><div class="cf-marquee-pista">' .
		'<ul class="cf-ali-lista">' . $items . '</ul>' .
		'<ul class="cf-ali-lista" aria-hidden="true">' . str_replace( '<a ', '<a tabindex="-1" ', $items ) . '</ul>' .
		'</div></div>';
}

/**
 * Carga las alianzas iniciales (solo si todavía no hay ninguna).
 */
function cervantes_instalar_alianzas() {
	if ( get_posts( array( 'post_type' => 'cerv_alianza', 'post_status' => 'any', 'posts_per_page' => 1, 'fields' => 'ids' ) ) ) {
		return;
	}
	$mapa  = get_option( 'cervantes_imagenes', array() );
	$orden = 0;
	foreach ( cervantes_json( 'alianzas.json' ) as $a ) {
		$orden += 10;
		$id     = wp_insert_post(
			array(
				'post_type'   => 'cerv_alianza',
				'post_status' => 'publish',
				'post_title'  => $a['nombre'],
				'menu_order'  => $orden,
				'meta_input'  => array(
					'_cerv_area' => $a['area'],
					'_cerv_url'  => $a['url'],
				),
			)
		);
		if ( $id && ! is_wp_error( $id ) && $a['logo'] && ! empty( $mapa[ $a['logo'] ] ) ) {
			set_post_thumbnail( $id, $mapa[ $a['logo'] ] );
		}
	}
}
