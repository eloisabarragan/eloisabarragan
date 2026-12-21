<?php
require_once get_template_directory() . '/inc/importador/bootstrap.php';
// Atributo global "Potencia" existente → debe usarse pa_potencia.
if ( ! wc_attribute_taxonomy_id_by_name( 'potencia' ) ) {
	wc_create_attribute( array( 'name' => 'Potencia', 'slug' => 'potencia' ) );
	register_taxonomy( 'pa_potencia', array( 'product' ) );
	delete_transient( 'wc_attribute_taxonomies' ); WC_Cache_Helper::invalidate_cache_group( 'woocommerce-attributes' );
}
$plan = ( new Omio_Importer() )->analyze( $args[0], 'x' );
foreach ( $plan['units'] as $u ) {
	if ( 'ROLL' === $u['sku'] ) {
		// Fallo forzado al guardar la 2.ª variante.
		$n = 0;
		add_action( 'woocommerce_new_product_variation', function () use ( &$n ) { if ( ++$n === 2 ) { throw new Exception( 'fallo simulado' ); } } );
	}
	$r = Omio_Importer::run_unit( $u, true );
	printf( "%s => %s %s\n", $u['sku'], $r['status'], $r['message'] );
	remove_all_actions( 'woocommerce_new_product_variation' );
}
foreach ( array( 'ROLL', 'ROLL-1', 'ROLL-2', 'GLOB', 'GLOB-1' ) as $s ) { echo "$s existe? ", wc_get_product_id_by_sku( $s ) ? 'SÍ' : 'no', "\n"; }
global $wpdb; echo "Huérfanos ROLL en posts: ", $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_title LIKE 'Rollback%'" ), "\n";
$g = wc_get_product( wc_get_product_id_by_sku( 'GLOB' ) );
foreach ( $g->get_attributes() as $a ) { echo "GLOB attr ", $a->get_name(), " taxonomy=", $a->is_taxonomy() ? 'sí' : 'no', " opts=", implode( ',', $a->get_slugs() ), "\n"; }
foreach ( $g->get_children() as $c ) { echo "  var ", json_encode( wc_get_product( $c )->get_attributes() ), "\n"; }
