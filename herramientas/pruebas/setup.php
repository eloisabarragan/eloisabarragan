<?php
foreach ( array( 'Iluminación Industrial', 'Iluminación Hogar', 'Iluminación Deportiva', 'Iluminación Solar', 'Iluminación Vial', 'Línea Industrial y Hogar' ) as $n ) {
	if ( ! term_exists( $n, 'product_cat' ) ) { wp_insert_term( $n, 'product_cat' ); }
}
$ind = get_term_by( 'name', 'Iluminación Industrial', 'product_cat' );
if ( ! term_exists( 'Reflectores LED', 'product_cat', $ind->term_id ) ) { wp_insert_term( 'Reflectores LED', 'product_cat', array( 'parent' => $ind->term_id ) ); }
$hog = get_term_by( 'name', 'Iluminación Hogar', 'product_cat' );

// Producto simple existente con oferta
$p = new WC_Product_Simple();
$p->set_name( 'Reflector LED 10 W policarbonato' );
$p->set_sku( 'REF010' );
$p->set_regular_price( '592' );
$p->set_sale_price( '550' );
$p->set_category_ids( array( $hog->term_id ) );
$p->set_manage_stock( true ); $p->set_stock_quantity( 5 );
$p->set_status( 'publish' );
$p->save();

// Producto con variantes existente (atributo propio Potencia)
$v = new WC_Product_Variable();
$v->set_name( 'Reflector existente' );
$v->set_sku( 'EXVAR' );
$v->set_category_ids( array( $ind->term_id ) );
$a = new WC_Product_Attribute(); $a->set_name( 'Potencia' ); $a->set_options( array( '50 W' ) ); $a->set_visible( true ); $a->set_variation( true );
$v->set_attributes( array( 'potencia' => $a ) );
$v->save();
$var = new WC_Product_Variation(); $var->set_parent_id( $v->get_id() ); $var->set_sku( 'EXVAR-50' ); $var->set_regular_price( '1000' ); $var->set_attributes( array( 'potencia' => '50 W' ) ); $var->save();
WC_Product_Variable::sync( $v->get_id() );

// Producto en la papelera
$t = new WC_Product_Simple(); $t->set_name( 'Borrado' ); $t->set_sku( 'TRASH1' ); $t->set_regular_price( '10' ); $t->save(); wp_trash_post( $t->get_id() );
echo "setup ok\n";
