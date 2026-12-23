<?php
// Un fallo forzado al guardar la 2.ª variante no debe dejar nada guardado.
require __DIR__ . '/cargar.php';
$plan = ( new Arosa_Importer() )->analyze( $args[0], 'x' );
foreach ( $plan['units'] as $u ) {
	if ( 'ROLL' === $u['sku'] ) {
		$n = 0;
		add_action( 'woocommerce_new_product_variation', function () use ( &$n ) { if ( ++$n === 2 ) { throw new Exception( 'fallo simulado' ); } } );
	}
	$r = Arosa_Importer::run_unit( $u, true );
	printf( "%s => %s %s\n", $u['sku'], $r['status'], $r['message'] );
	remove_all_actions( 'woocommerce_new_product_variation' );
}
foreach ( array( 'ROLL', 'ROLL-1', 'ROLL-2' ) as $s ) { echo "$s existe? ", wc_get_product_id_by_sku( $s ) ? 'SÍ' : 'no', "\n"; }
