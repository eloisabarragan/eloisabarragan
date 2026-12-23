<?php
// Datos existentes en la tienda de prueba: una categoría, un producto con oferta,
// un producto con variantes por talle y un producto en la papelera.
require __DIR__ . '/cargar.php';
$aros = wp_insert_term( 'Aros', 'product_cat' );
$an   = wp_insert_term( 'Anillos', 'product_cat' );
$p = new WC_Product_Simple();
$p->set_name( 'Aros argolla dorados' ); $p->set_sku( 'ARO001' ); $p->set_regular_price( '690' ); $p->set_sale_price( '600' );
$p->set_category_ids( array( $aros['term_id'] ) ); $p->set_manage_stock( true ); $p->set_stock_quantity( 5 ); $p->set_status( 'publish' ); $p->save();
$v = new WC_Product_Variable(); $v->set_name( 'Anillo existente' ); $v->set_sku( 'ANI-EX' ); $v->set_category_ids( array( $an['term_id'] ) );
$a = new WC_Product_Attribute(); $a->set_name( 'Talle o medida' ); $a->set_options( array( '14' ) ); $a->set_visible( true ); $a->set_variation( true );
$v->set_attributes( array( 'talle-o-medida' => $a ) ); $v->save();
$var = new WC_Product_Variation(); $var->set_parent_id( $v->get_id() ); $var->set_sku( 'ANI-EX-14' ); $var->set_regular_price( '1000' ); $var->set_attributes( array( 'talle-o-medida' => '14' ) ); $var->save();
WC_Product_Variable::sync( $v->get_id() );
$t = new WC_Product_Simple(); $t->set_name( 'Borrado' ); $t->set_sku( 'TRASH1' ); $t->set_regular_price( '10' ); $t->save(); wp_trash_post( $t->get_id() );
echo "setup ok\n";
