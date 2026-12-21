<?php
foreach ( array( 'REF010', '00125', 'REFPOLI', 'UFO', 'NEWCAT', 'EXVAR' ) as $sku ) {
	$p = wc_get_product( wc_get_product_id_by_sku( $sku ) );
	if ( ! $p ) { echo "$sku: NO EXISTE\n"; continue; }
	$cats = wp_list_pluck( array_map( 'get_term', $p->get_category_ids() ), 'name' );
	printf( "%s [%s] %s | status=%s featured=%s | reg=%s sale=%s stock=%s(%s) | cats=%s | attrs=%s\n", $sku, $p->get_type(), $p->get_name(), $p->get_status(), $p->get_featured() ? 'y' : 'n', $p->get_regular_price(), $p->get_sale_price(), var_export( $p->get_stock_quantity(), true ), $p->get_stock_status(), implode( ',', $cats ),
		implode( '; ', array_map( function ( $a ) { return $a->get_name() . '=' . implode( '/', $a->get_options() ) . ( $a->get_variation() ? '(var)' : '' ); }, $p->get_attributes() ) ) );
	if ( $p->is_type( 'variable' ) ) {
		echo "   price range: ", $p->get_variation_price( 'min' ), " - ", $p->get_variation_price( 'max' ), "\n";
		foreach ( $p->get_children() as $c ) { $v = wc_get_product( $c ); printf( "   - %s %s reg=%s sale=%s stock=%s %s\n", $v->get_sku(), json_encode( $v->get_attributes(), JSON_UNESCAPED_UNICODE ), $v->get_regular_price(), $v->get_sale_price(), $v->get_stock_quantity(), $v->get_stock_status() ); }
	}
	if ( 'REFPOLI' === $sku ) { echo "   short=", $p->get_short_description(), " | desc=", json_encode( $p->get_description(), JSON_UNESCAPED_UNICODE ), "\n"; }
}
echo "Total productos+variantes: ", count( get_posts( array( 'post_type' => array( 'product', 'product_variation' ), 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids' ) ) ), "\n";
