<?php
require_once get_template_directory() . '/inc/importador/bootstrap.php';
$file = $args[0]; $do = isset( $args[1] ) && 'run' === $args[1];
try {
	$plan = ( new Omio_Importer() )->analyze( $file, basename( $file ) );
} catch ( Exception $e ) { echo "EXCEPTION: ", $e->getMessage(), "\n"; return; }
echo json_encode( $plan['summary'] ), "\n";
foreach ( $plan['issues'] as $i ) { printf( "  [%s] fila %d %s / %s: %s\n", $i['level'], $i['row'], $i['sku'], $i['field'], $i['message'] ); }
foreach ( $plan['units'] as $u ) {
	printf( "UNIT %s %s %s rows=%s %s\n", $u['type'], $u['action'], $u['sku'], implode( ',', $u['rows'] ), $u['changes'] ? '{' . implode( '; ', $u['changes'] ) . '}' : '' );
	foreach ( isset( $u['variations'] ) ? $u['variations'] : array() as $v ) {
		printf( "    var %s %s %s %s\n", $v['action'], $v['row']['sku'], json_encode( $v['combo'], JSON_UNESCAPED_UNICODE ), ! empty( $v['changes'] ) ? implode( '; ', $v['changes'] ) : '' );
	}
}
echo "new terms: ", implode( ', ', $plan['new_terms'] ), "\n";
if ( $do ) {
	foreach ( $plan['units'] as $u ) {
		$r = Omio_Importer::run_unit( $u, true );
		printf( "RUN %s => %s %s %s\n", $u['sku'], $r['status'], $r['message'], implode( ' | ', $r['warnings'] ) );
	}
}
