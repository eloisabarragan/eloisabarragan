<?php
/**
 * Lectura y escritura mínima de archivos .xlsx (Office Open XML) sin librerías
 * externas: solo ZipArchive + XMLReader/DOM, que vienen con PHP en cualquier
 * hosting de WordPress.
 *
 * - Arosa_Xlsx_Reader: lee una hoja como matriz de textos.
 * - Arosa_Xlsx_Writer: escribe un libro simple (informe de errores).
 * - Arosa_Xlsx_Template: actualiza la hoja "Opciones" de la plantilla base
 *   con las categorías y valores reales de la tienda.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Arosa_Xlsx_Exception extends Exception {}

/** Utilidades compartidas. */
class Arosa_Xlsx_Package {

	/** Devuelve [ nombre de hoja => ruta interna del XML ]. */
	public static function sheet_paths( ZipArchive $zip ) {
		$workbook = $zip->getFromName( 'xl/workbook.xml' );
		$rels     = $zip->getFromName( 'xl/_rels/workbook.xml.rels' );
		if ( false === $workbook || false === $rels ) {
			throw new Arosa_Xlsx_Exception( 'El archivo no es un libro de Excel válido (.xlsx).' );
		}

		$targets = array();
		$rdoc    = self::dom( $rels );
		foreach ( $rdoc->getElementsByTagName( 'Relationship' ) as $rel ) {
			$target = $rel->getAttribute( 'Target' );
			if ( 0 === strpos( $target, '/' ) ) {
				$target = ltrim( $target, '/' );
			} else {
				$target = 'xl/' . $target;
			}
			$targets[ $rel->getAttribute( 'Id' ) ] = $target;
		}

		$sheets = array();
		$wdoc   = self::dom( $workbook );
		foreach ( $wdoc->getElementsByTagName( 'sheet' ) as $sheet ) {
			$rid = $sheet->getAttributeNS( 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id' );
			if ( isset( $targets[ $rid ] ) ) {
				$sheets[ $sheet->getAttribute( 'name' ) ] = $targets[ $rid ];
			}
		}
		return $sheets;
	}

	public static function dom( $xml ) {
		$doc = new DOMDocument();
		// LIBXML_NONET: nunca resolver entidades externas.
		if ( ! @$doc->loadXML( $xml, LIBXML_NONET | LIBXML_COMPACT ) ) { // phpcs:ignore
			throw new Arosa_Xlsx_Exception( 'El archivo está dañado o no es un Excel válido.' );
		}
		return $doc;
	}

	/** "C12" → 2 (base 0). */
	public static function col_index( $ref ) {
		$letters = preg_replace( '/[^A-Z]/', '', strtoupper( $ref ) );
		$n       = 0;
		$len     = strlen( $letters );
		for ( $i = 0; $i < $len; $i++ ) {
			$n = $n * 26 + ( ord( $letters[ $i ] ) - 64 );
		}
		return $n - 1;
	}

	/** 2 → "C" (base 0). */
	public static function col_letter( $index ) {
		$index++;
		$s = '';
		while ( $index > 0 ) {
			$m     = ( $index - 1 ) % 26;
			$s     = chr( 65 + $m ) . $s;
			$index = intdiv( $index - $m - 1, 26 );
		}
		return $s;
	}

	public static function esc( $text ) {
		// Quita caracteres de control no válidos en XML.
		$text = preg_replace( '/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}]/u', '', (string) $text );
		return htmlspecialchars( $text, ENT_XML1 | ENT_QUOTES, 'UTF-8' );
	}
}

class Arosa_Xlsx_Reader {

	private $zip;
	private $shared = array();
	private $sheets = array();

	public function __construct( $path ) {
		if ( ! class_exists( 'ZipArchive' ) ) {
			throw new Arosa_Xlsx_Exception( 'El servidor no tiene habilitada la extensión ZIP de PHP, necesaria para leer archivos Excel. Pedile al hosting que la active.' );
		}
		$this->zip = new ZipArchive();
		if ( true !== $this->zip->open( $path ) ) {
			throw new Arosa_Xlsx_Exception( 'No se pudo abrir el archivo. Asegurate de guardarlo como «Libro de Excel (.xlsx)».' );
		}
		$this->sheets = Arosa_Xlsx_Package::sheet_paths( $this->zip );
		$this->load_shared_strings();
	}

	public function __destruct() {
		if ( $this->zip ) {
			$this->zip->close();
		}
	}

	public function sheet_names() {
		return array_keys( $this->sheets );
	}

	private function load_shared_strings() {
		$xml = $this->zip->getFromName( 'xl/sharedStrings.xml' );
		if ( false === $xml ) {
			return;
		}
		$reader = new XMLReader();
		$reader->XML( $xml, null, LIBXML_NONET );
		while ( $reader->read() ) {
			if ( XMLReader::ELEMENT === $reader->nodeType && 'si' === $reader->localName ) {
				$node           = $reader->expand();
				$this->shared[] = $this->text_of( $node );
			}
		}
		$reader->close();
	}

	/** Texto de un <si> / <is>: concatena <t>, ignorando la fonética (<rPh>). */
	private function text_of( DOMNode $node ) {
		$text = '';
		foreach ( $node->childNodes as $child ) {
			if ( XML_ELEMENT_NODE !== $child->nodeType ) {
				continue;
			}
			if ( 't' === $child->localName ) {
				$text .= $child->textContent;
			} elseif ( 'r' === $child->localName ) {
				foreach ( $child->childNodes as $rc ) {
					if ( XML_ELEMENT_NODE === $rc->nodeType && 't' === $rc->localName ) {
						$text .= $rc->textContent;
					}
				}
			}
		}
		return $text;
	}

	/**
	 * Lee una hoja completa. Devuelve [ número de fila (base 1) => [ col => texto ] ].
	 *
	 * @param string $name     Nombre de la hoja.
	 * @param int    $max_rows Límite de seguridad.
	 */
	public function rows( $name, $max_rows = 20000 ) {
		if ( ! isset( $this->sheets[ $name ] ) ) {
			throw new Arosa_Xlsx_Exception( sprintf( 'No se encontró la hoja «%s».', $name ) );
		}
		$xml = $this->zip->getFromName( $this->sheets[ $name ] );
		if ( false === $xml ) {
			throw new Arosa_Xlsx_Exception( 'La hoja está vacía o dañada.' );
		}

		$rows   = array();
		$reader = new XMLReader();
		$reader->XML( $xml, null, LIBXML_NONET | LIBXML_PARSEHUGE );
		$row_num = 0;
		while ( $reader->read() ) {
			if ( XMLReader::ELEMENT !== $reader->nodeType ) {
				continue;
			}
			if ( 'row' === $reader->localName ) {
				$r       = $reader->getAttribute( 'r' );
				$row_num = $r ? (int) $r : $row_num + 1;
				if ( $row_num > $max_rows ) {
					throw new Arosa_Xlsx_Exception( sprintf( 'La planilla supera el máximo de %d filas. Dividila en varios archivos.', $max_rows ) );
				}
				$col = -1;
				continue;
			}
			if ( 'c' !== $reader->localName ) {
				continue;
			}
			$ref  = $reader->getAttribute( 'r' );
			$type = $reader->getAttribute( 't' );
			$col  = $ref ? Arosa_Xlsx_Package::col_index( $ref ) : $col + 1;
			$node = $reader->expand();
			$val  = null;
			if ( 'inlineStr' === $type ) {
				foreach ( $node->childNodes as $child ) {
					if ( XML_ELEMENT_NODE === $child->nodeType && 'is' === $child->localName ) {
						$val = $this->text_of( $child );
					}
				}
			} else {
				$v = null;
				foreach ( $node->childNodes as $child ) {
					if ( XML_ELEMENT_NODE === $child->nodeType && 'v' === $child->localName ) {
						$v = $child->textContent;
					}
				}
				if ( null !== $v ) {
					if ( 's' === $type ) {
						$val = isset( $this->shared[ (int) $v ] ) ? $this->shared[ (int) $v ] : '';
					} elseif ( 'b' === $type ) {
						$val = '1' === $v ? 'Sí' : 'No';
					} elseif ( 'e' === $type ) {
						$val = '';
					} elseif ( 'str' === $type ) {
						$val = $v;
					} else {
						$val = self::number_to_text( $v );
					}
				}
			}
			if ( null !== $val && '' !== $val ) {
				$rows[ $row_num ][ $col ] = $val;
			}
			// No se usa next(): read() recorre los hijos ya expandidos (<v>, <is>),
			// que se ignoran, y así no se saltea la celda siguiente.
		}
		$reader->close();
		return $rows;
	}

	/** Convierte el número crudo de Excel en texto limpio (evita 1290.0000000001). */
	public static function number_to_text( $raw ) {
		if ( ! is_numeric( $raw ) ) {
			return $raw;
		}
		if ( preg_match( '/^-?\d+$/', $raw ) ) {
			return $raw;
		}
		$f = (float) $raw;
		if ( abs( $f ) >= 1e15 ) {
			return number_format( $f, 0, '.', '' );
		}
		$s = rtrim( rtrim( sprintf( '%.6F', round( $f, 6 ) ), '0' ), '.' );
		return '-0' === $s ? '0' : $s;
	}
}

/** Escritor de un libro de una hoja con encabezado destacado. */
class Arosa_Xlsx_Writer {

	/**
	 * @param string $path    Ruta de destino.
	 * @param string $sheet   Nombre de la hoja.
	 * @param array  $header  Encabezados.
	 * @param array  $rows    Filas (arrays de valores escalares).
	 * @param array  $widths  Anchos de columna.
	 */
	public static function write( $path, $sheet, array $header, array $rows, array $widths = array() ) {
		if ( ! class_exists( 'ZipArchive' ) ) {
			throw new Arosa_Xlsx_Exception( 'El servidor no tiene habilitada la extensión ZIP de PHP.' );
		}
		$zip = new ZipArchive();
		if ( true !== $zip->open( $path, ZipArchive::CREATE | ZipArchive::OVERWRITE ) ) {
			throw new Arosa_Xlsx_Exception( 'No se pudo crear el archivo.' );
		}
		$ncols = count( $header );
		$last  = Arosa_Xlsx_Package::col_letter( $ncols - 1 );
		$total = count( $rows ) + 1;

		$cols = '';
		foreach ( $header as $i => $h ) {
			$w     = isset( $widths[ $i ] ) ? (float) $widths[ $i ] : 18;
			$cols .= '<col min="' . ( $i + 1 ) . '" max="' . ( $i + 1 ) . '" width="' . $w . '" customWidth="1"/>';
		}

		$data = self::row_xml( 1, $header, 1 );
		$r    = 2;
		foreach ( $rows as $row ) {
			$data .= self::row_xml( $r, array_values( $row ), 2 );
			$r++;
		}

		$sheet_xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
			. '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
			. '<sheetFormatPr defaultRowHeight="15"/>'
			. '<cols>' . $cols . '</cols>'
			. '<sheetData>' . $data . '</sheetData>'
			. '<autoFilter ref="A1:' . $last . $total . '"/>'
			. '</worksheet>';

		$styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
			. '<fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FF0B0C10"/><name val="Arial"/></font></fonts>'
			. '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
			. '<fill><patternFill patternType="solid"><fgColor rgb="FFFFC72C"/><bgColor indexed="64"/></patternFill></fill></fills>'
			. '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
			. '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
			. '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
			. '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
			. '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>'
			. '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
			. '</styleSheet>';

		$zip->addFromString( '[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
			. '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
			. '<Default Extension="xml" ContentType="application/xml"/>'
			. '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
			. '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
			. '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
			. '</Types>' );
		$zip->addFromString( '_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
			. '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
			. '</Relationships>' );
		$zip->addFromString( 'xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
			. '<sheets><sheet name="' . Arosa_Xlsx_Package::esc( $sheet ) . '" sheetId="1" r:id="rId1"/></sheets>'
			. '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' . Arosa_Xlsx_Package::esc( $sheet ) . '\'!$A$1:$' . $last . '$' . $total . '</definedName></definedNames>'
			. '</workbook>' );
		$zip->addFromString( 'xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
			. '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
			. '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
			. '</Relationships>' );
		$zip->addFromString( 'xl/styles.xml', $styles );
		$zip->addFromString( 'xl/worksheets/sheet1.xml', $sheet_xml );
		$zip->close();
	}

	private static function row_xml( $r, array $values, $style ) {
		$xml = '<row r="' . $r . '">';
		foreach ( $values as $i => $v ) {
			$ref = Arosa_Xlsx_Package::col_letter( $i ) . $r;
			if ( is_int( $v ) || is_float( $v ) ) {
				$xml .= '<c r="' . $ref . '" s="' . ( 1 === $style ? 1 : 0 ) . '"><v>' . $v . '</v></c>';
			} else {
				$xml .= '<c r="' . $ref . '" s="' . $style . '" t="inlineStr"><is><t xml:space="preserve">' . Arosa_Xlsx_Package::esc( $v ) . '</t></is></c>';
			}
		}
		return $xml . '</row>';
	}
}

/** Actualiza la plantilla base con las opciones reales de la tienda. */
class Arosa_Xlsx_Template {

	/**
	 * @param string $source  Plantilla base.
	 * @param string $dest    Copia a generar.
	 * @param array  $columns Listas para la hoja "Opciones": [ [ valores col A ], [ col B ], ... ].
	 */
	public static function build( $source, $dest, array $columns ) {
		if ( ! copy( $source, $dest ) ) {
			throw new Arosa_Xlsx_Exception( 'No se pudo preparar la plantilla.' );
		}
		$zip = new ZipArchive();
		if ( true !== $zip->open( $dest ) ) {
			throw new Arosa_Xlsx_Exception( 'No se pudo abrir la plantilla base.' );
		}
		$sheets = Arosa_Xlsx_Package::sheet_paths( $zip );
		if ( ! isset( $sheets['Opciones'], $sheets['Productos'] ) ) {
			$zip->close();
			throw new Arosa_Xlsx_Exception( 'La plantilla base no tiene las hojas esperadas.' );
		}

		// 1) Reescribir los valores de "Opciones" (se conserva la fila de títulos y su estilo).
		$doc  = Arosa_Xlsx_Package::dom( $zip->getFromName( $sheets['Opciones'] ) );
		$ns   = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
		$data = $doc->getElementsByTagNameNS( $ns, 'sheetData' )->item( 0 );
		$style = '0';
		$remove = array();
		foreach ( $data->getElementsByTagNameNS( $ns, 'row' ) as $row ) {
			if ( (int) $row->getAttribute( 'r' ) >= 2 ) {
				if ( '0' === $style ) {
					$first = $row->getElementsByTagNameNS( $ns, 'c' )->item( 0 );
					if ( $first && $first->hasAttribute( 's' ) ) {
						$style = $first->getAttribute( 's' );
					}
				}
				$remove[] = $row;
			}
		}
		foreach ( $remove as $row ) {
			$data->removeChild( $row );
		}
		$max = 0;
		foreach ( $columns as $values ) {
			$max = max( $max, count( $values ) );
		}
		for ( $i = 0; $i < $max; $i++ ) {
			$r   = $i + 2;
			$row = $doc->createElementNS( $ns, 'row' );
			$row->setAttribute( 'r', (string) $r );
			foreach ( $columns as $c => $values ) {
				if ( ! isset( $values[ $i ] ) || '' === $values[ $i ] ) {
					continue;
				}
				$cell = $doc->createElementNS( $ns, 'c' );
				$cell->setAttribute( 'r', Arosa_Xlsx_Package::col_letter( $c ) . $r );
				$cell->setAttribute( 's', $style );
				$cell->setAttribute( 't', 'inlineStr' );
				$is = $doc->createElementNS( $ns, 'is' );
				$t  = $doc->createElementNS( $ns, 't' );
				$t->appendChild( $doc->createTextNode( (string) $values[ $i ] ) );
				$is->appendChild( $t );
				$cell->appendChild( $is );
				$row->appendChild( $cell );
			}
			$data->appendChild( $row );
		}
		$dim = $doc->getElementsByTagNameNS( $ns, 'dimension' )->item( 0 );
		if ( $dim ) {
			$dim->setAttribute( 'ref', 'A1:H' . max( 2, $max + 1 ) );
		}
		$zip->addFromString( $sheets['Opciones'], $doc->saveXML() );

		// 2) Ajustar los rangos de las listas desplegables de "Productos".
		$xml = $zip->getFromName( $sheets['Productos'] );
		$xml = preg_replace_callback(
			'/Opciones!\$([A-Z])\$2:\$\1\$(\d+)/',
			function ( $m ) use ( $columns ) {
				$idx   = Arosa_Xlsx_Package::col_index( $m[1] );
				$count = isset( $columns[ $idx ] ) ? max( 1, count( $columns[ $idx ] ) ) : (int) $m[2] - 1;
				return 'Opciones!$' . $m[1] . '$2:$' . $m[1] . '$' . ( $count + 1 );
			},
			$xml
		);
		$zip->addFromString( $sheets['Productos'], $xml );
		$zip->close();
	}
}
