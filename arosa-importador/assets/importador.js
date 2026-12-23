/**
 * Arosa · Importar productos (panel de administración).
 * Sin dependencias. Todo lo que se valida acá se vuelve a validar en el servidor.
 */
( function () {
	'use strict';

	var C = window.ArosaImport;
	if ( ! C ) {
		return;
	}

	var $ = function ( sel, root ) { return ( root || document ).querySelector( sel ); };
	var $$ = function ( sel, root ) { return Array.prototype.slice.call( ( root || document ).querySelectorAll( sel ) ); };

	function esc( s ) {
		return String( s === null || s === undefined ? '' : s ).replace( /[&<>"']/g, function ( c ) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ c ];
		} );
	}
	function plural( n, uno, varios ) { return n + ' ' + ( n === 1 ? uno : varios ); }
	function sizeMb( b ) { return ( b / 1048576 ).toFixed( 1 ).replace( '.', ',' ) + ' MB'; }

	function post( action, data ) {
		var fd = data instanceof FormData ? data : new FormData();
		if ( ! ( data instanceof FormData ) && data ) {
			Object.keys( data ).forEach( function ( k ) { fd.append( k, data[ k ] ); } );
		}
		fd.append( 'action', action );
		fd.append( 'nonce', C.nonce );
		return fetch( C.ajax, { method: 'POST', body: fd, credentials: 'same-origin' } )
			.then( function ( r ) {
				return r.json().catch( function () {
					throw new Error( r.status === 413 ? 'El archivo es demasiado pesado para el servidor.' : 'El servidor respondió con un error (' + r.status + '). Intentá de nuevo.' );
				} );
			} )
			.then( function ( j ) {
				if ( ! j || ! j.success ) {
					throw new Error( ( j && j.data && j.data.message ) || 'Ocurrió un error inesperado.' );
				}
				return j.data;
			} );
	}

	function showMsg( el, text, type ) {
		if ( ! text ) { el.hidden = true; el.innerHTML = ''; return; }
		el.className = 'arosa-imp__msg arosa-imp__msg--' + ( type || 'error' );
		el.innerHTML = '<p>' + esc( text ) + '</p>';
		el.hidden = false;
	}

	/* ---------------- Pestañas ---------------- */
	$$( '[data-arosa-tab]' ).forEach( function ( tab ) {
		tab.addEventListener( 'click', function ( e ) {
			e.preventDefault();
			var name = tab.getAttribute( 'data-arosa-tab' );
			$$( '[data-arosa-tab]' ).forEach( function ( t ) {
				var on = t === tab;
				t.classList.toggle( 'nav-tab-active', on );
				t.setAttribute( 'aria-selected', on ? 'true' : 'false' );
			} );
			$( '#arosa-tab-planilla' ).hidden = name !== 'planilla';
			$( '#arosa-tab-fotos' ).hidden = name !== 'fotos';
			if ( history.replaceState ) { history.replaceState( null, '', '#' + name ); }
		} );
	} );
	if ( location.hash === '#fotos' ) { $( '[data-arosa-tab="fotos"]' ).click(); }

	function dropZone( zone, input, onFiles ) {
		if ( ! zone ) { return; }
		[ 'dragenter', 'dragover' ].forEach( function ( ev ) {
			zone.addEventListener( ev, function ( e ) { e.preventDefault(); zone.classList.add( 'is-over' ); } );
		} );
		[ 'dragleave', 'drop' ].forEach( function ( ev ) {
			zone.addEventListener( ev, function ( e ) { e.preventDefault(); zone.classList.remove( 'is-over' ); } );
		} );
		zone.addEventListener( 'drop', function ( e ) {
			if ( e.dataTransfer && e.dataTransfer.files.length ) { onFiles( e.dataTransfer.files ); }
		} );
		input.addEventListener( 'change', function () { onFiles( input.files ); } );
	}

	/* =====================================================================
	 * PLANILLA
	 * =================================================================== */
	var form = $( '#arosa-imp-form' );
	var fileInput = $( '#arosa-imp-file' );
	var msg = $( '[data-arosa-msg]' );
	var btnAnalyze = $( '[data-arosa-analyze]' );
	var preview = $( '[data-arosa-preview]' );
	var progress = $( '[data-arosa-progress]' );
	var result = $( '[data-arosa-result]' );
	var btnRun = $( '[data-arosa-run]' );
	var chkUpdates = $( '[data-arosa-updates]' );
	var selected = null;
	var state = { token: null, preview: null, filter: 'all' };

	function pickFile( files ) {
		selected = null;
		showMsg( msg, '' );
		var f = files && files[ 0 ];
		if ( ! f ) { return; }
		if ( ! /\.xlsx$/i.test( f.name ) ) {
			var hint = /\.(xls|csv|ods|numbers)$/i.test( f.name ) ? ' Abrilo y usá «Guardar como» → «Libro de Excel (.xlsx)».' : '';
			showMsg( msg, 'El archivo «' + f.name + '» no es un Excel .xlsx.' + hint );
			btnAnalyze.disabled = true;
			return;
		}
		if ( f.size > C.maxUpload ) {
			showMsg( msg, 'El archivo pesa ' + sizeMb( f.size ) + ' y el máximo es ' + sizeMb( C.maxUpload ) + '.' );
			btnAnalyze.disabled = true;
			return;
		}
		selected = f;
		$( '[data-arosa-filename]' ).textContent = f.name;
		btnAnalyze.disabled = false;
	}
	dropZone( form, fileInput, pickFile );

	form.addEventListener( 'submit', function ( e ) {
		e.preventDefault();
		if ( ! selected ) { return; }
		var fd = new FormData();
		fd.append( 'planilla', selected, selected.name );
		btnAnalyze.disabled = true;
		btnAnalyze.textContent = 'Analizando…';
		preview.hidden = true;
		result.hidden = true;
		showMsg( msg, '' );
		post( 'arosa_import_analyze', fd )
			.then( function ( data ) {
				state.token = data.token;
				state.preview = data.preview;
				state.filter = 'all';
				renderPreview();
			} )
			.catch( function ( err ) { showMsg( msg, err.message ); } )
			.then( function () {
				btnAnalyze.disabled = ! selected;
				btnAnalyze.textContent = 'Ver vista previa';
			} );
	} );

	var ACTIONS = {
		create: [ 'Nuevo', 'new' ],
		update: [ 'Se actualiza', 'upd' ],
		nochange: [ 'Sin cambios', 'same' ],
		error: [ 'Con errores', 'err' ]
	};

	function badge( action ) {
		var a = ACTIONS[ action ] || [ action, 'same' ];
		return '<span class="arosa-imp__badge arosa-imp__badge--' + a[ 1 ] + '">' + esc( a[ 0 ] ) + '</span>';
	}

	function renderPreview() {
		var p = state.preview;
		var s = p.summary;
		$( '[data-arosa-preview-file]' ).textContent = p.file ? '· ' + p.file : '';
		$( '[data-arosa-report]' ).href = C.reportUrl + '&token=' + encodeURIComponent( state.token );

		$( '[data-arosa-stats]' ).innerHTML =
			stat( s.create, 'nuevos', 'new' ) +
			stat( s.update, 'a actualizar', 'upd' ) +
			stat( s.nochange, 'sin cambios', 'same' ) +
			stat( s.rejected_rows, s.rejected_rows === 1 ? 'fila rechazada' : 'filas rechazadas', 'err' ) +
			stat( s.warnings, s.warnings === 1 ? 'aviso' : 'avisos', 'warn' ) +
			'<p class="arosa-imp__stats-note">' + plural( s.rows, 'fila leída', 'filas leídas' ) +
			( s.variations ? ' · ' + plural( s.variations, 'variante', 'variantes' ) + ' en productos con modelo' : '' ) + '</p>';

		var nt = $( '[data-arosa-newterms]' );
		if ( p.new_terms.length ) {
			nt.innerHTML = '<strong>Se van a crear categorías nuevas:</strong> ' + p.new_terms.map( esc ).join( ', ' ) + '. Si alguna está mal escrita, corregila en la planilla y volvé a subirla.';
			nt.hidden = false;
		} else {
			nt.hidden = true;
		}

		var filters = [
			[ 'all', 'Todo' ], [ 'create', 'Nuevos (' + s.create + ')' ], [ 'update', 'A actualizar (' + s.update + ')' ],
			[ 'error', 'Con errores (' + s.rejected_rows + ')' ], [ 'warning', 'Avisos (' + s.warnings + ')' ], [ 'nochange', 'Sin cambios (' + s.nochange + ')' ]
		];
		$( '[data-arosa-filters]' ).innerHTML = filters.map( function ( f ) {
			return '<button type="button" class="button' + ( state.filter === f[ 0 ] ? ' is-active' : '' ) + '" data-filter="' + f[ 0 ] + '">' + esc( f[ 1 ] ) + '</button>';
		} ).join( '' );
		$$( '[data-filter]' ).forEach( function ( b ) {
			b.addEventListener( 'click', function () { state.filter = b.getAttribute( 'data-filter' ); renderPreview(); } );
		} );

		renderRows();

		// Confirmación
		var importable = s.create + s.update;
		var wrap = $( '[data-arosa-updates-wrap]' );
		if ( s.update > 0 ) {
			wrap.hidden = false;
			$( '[data-arosa-updates-text]' ).textContent = 'Confirmo que se actualicen ' + plural( s.update, 'producto existente', 'productos existentes' ) + ' con los cambios de la columna «Detalle».';
		} else {
			wrap.hidden = true;
		}
		chkUpdates.checked = false;
		updateRunButton();
		preview.hidden = false;
		preview.scrollIntoView( { behavior: 'smooth', block: 'start' } );
		if ( ! importable ) {
			$( '[data-arosa-run-note]' ).textContent = s.rejected_rows ? 'No hay productos para importar. Corregí los errores en la planilla y volvé a subirla.' : 'La tienda ya tiene todos estos datos: no hay nada para importar.';
		}
	}

	function stat( n, label, type ) {
		return '<div class="arosa-imp__stat arosa-imp__stat--' + type + '"><strong>' + n + '</strong><span>' + esc( label ) + '</span></div>';
	}

	function updateRunButton() {
		var s = state.preview.summary;
		var n = s.create + ( chkUpdates.checked ? s.update : 0 );
		btnRun.disabled = n === 0;
		btnRun.textContent = n ? 'Importar ' + plural( n, 'producto', 'productos' ) : 'Nada para importar';
		var note = [];
		if ( s.update && ! chkUpdates.checked ) {
			note.push( 'Los ' + s.update + ' productos existentes no se van a modificar si no marcás la confirmación.' );
		}
		if ( s.rejected_rows ) {
			note.push( 'Las filas con errores no se importan: descargá el informe, corregilas y volvé a subir la planilla.' );
		}
		$( '[data-arosa-run-note]' ).textContent = note.join( ' ' );
	}
	chkUpdates.addEventListener( 'change', updateRunButton );

	function renderRows() {
		var p = state.preview;
		var byRow = {};
		p.issues.forEach( function ( i ) { ( byRow[ i.row ] = byRow[ i.row ] || [] ).push( i ); } );
		var html = [];
		var used = {};
		var f = state.filter;

		// Problemas generales (sin fila)
		if ( byRow[ 0 ] && ( f === 'all' || f === 'warning' || f === 'error' ) ) {
			byRow[ 0 ].forEach( function ( i ) {
				html.push( '<tr class="is-' + i.level + '"><td>—</td><td></td><td>' + esc( i.field ) + '</td><td>' + badge( i.level === 'error' ? 'error' : 'nochange' ) + '</td><td>' + esc( i.message ) + '</td></tr>' );
			} );
		}

		function issuesHtml( rows ) {
			var out = '';
			rows.forEach( function ( r ) {
				( byRow[ r ] || [] ).forEach( function ( i ) {
					out += '<li class="is-' + i.level + '"><span class="dashicons ' + ( i.level === 'error' ? 'dashicons-dismiss' : 'dashicons-warning' ) + '" aria-hidden="true"></span><span><b>' + esc( i.field ) + ':</b> ' + esc( i.message ) + '</span></li>';
				} );
			} );
			return out ? '<ul class="arosa-imp__issues">' + out + '</ul>' : '';
		}
		function hasWarn( rows ) {
			return rows.some( function ( r ) { return ( byRow[ r ] || [] ).some( function ( i ) { return i.level === 'warning'; } ); } );
		}
		function changesHtml( list ) {
			return list && list.length ? '<ul class="arosa-imp__changes">' + list.map( function ( c ) { return '<li>' + esc( c ) + '</li>'; } ).join( '' ) + '</ul>' : '';
		}

		p.units.forEach( function ( u ) {
			u.rows.forEach( function ( r ) { used[ r ] = true; } );
			var show = f === 'all' || f === u.action || ( f === 'warning' && hasWarn( u.rows ) );
			if ( ! show ) { return; }
			var isVar = u.type === 'variable' && u.variations.length;
			var link = u.product_id ? ' <a href="' + C.editUrl + u.product_id + '" target="_blank" rel="noopener" class="arosa-imp__edit">ver</a>' : '';
			var info = [];
			if ( u.category ) { info.push( esc( u.category ) ); }
			if ( u.price ) { info.push( esc( u.price ) ); }
			if ( u.stock !== null && u.stock !== undefined ) { info.push( 'stock ' + esc( u.stock ) ); }
			if ( isVar ) { info.push( plural( u.variations.length, 'variante', 'variantes' ) ); }
			var detail = ( u.action === 'update' ? changesHtml( u.changes ) : '' ) + issuesHtml( isVar ? [] : u.rows );
			html.push( '<tr class="arosa-imp__unit"><td>' + esc( u.rows.length > 1 ? u.rows[ 0 ] + '–' + u.rows[ u.rows.length - 1 ] : u.rows[ 0 ] ) + '</td>' +
				'<td><code>' + esc( u.sku ) + '</code>' + ( isVar ? '<small>modelo</small>' : '' ) + '</td>' +
				'<td><strong>' + esc( u.name || '—' ) + '</strong>' + link + '<div class="arosa-imp__meta">' + info.join( ' · ' ) + '</div></td>' +
				'<td>' + badge( u.action ) + '</td><td>' + ( detail || ( u.action === 'create' ? '<span class="arosa-imp__muted">Se crea con los datos de la planilla.</span>' : '' ) ) + '</td></tr>' );
			if ( isVar ) {
				u.variations.forEach( function ( v ) {
					var vinfo = [ v.price, v.stock !== null && v.stock !== undefined ? 'stock ' + v.stock : '' ].filter( Boolean ).join( ' · ' );
					html.push( '<tr class="arosa-imp__var"><td>' + esc( v.row ) + '</td><td><code>' + esc( v.sku ) + '</code></td>' +
						'<td>↳ ' + esc( v.label ) + '<div class="arosa-imp__meta">' + esc( vinfo ) + '</div></td><td>' + badge( v.action ) + '</td>' +
						'<td>' + changesHtml( v.action === 'update' ? v.changes : [] ) + issuesHtml( [ v.row ] ) + '</td></tr>' );
				} );
			}
		} );

		// Filas rechazadas
		if ( f === 'all' || f === 'error' || f === 'warning' ) {
			Object.keys( byRow ).map( Number ).sort( function ( a, b ) { return a - b; } ).forEach( function ( r ) {
				if ( ! r || used[ r ] ) { return; }
				var list = byRow[ r ];
				var isErr = list.some( function ( i ) { return i.level === 'error'; } );
				if ( f === 'warning' && isErr ) { return; }
				html.push( '<tr class="is-error"><td>' + r + '</td><td><code>' + esc( list[ 0 ].sku || '—' ) + '</code></td><td></td><td>' + badge( isErr ? 'error' : 'nochange' ) + '</td><td>' + issuesHtml( [ r ] ) + '</td></tr>' );
			} );
		}
		$( '[data-arosa-rows]' ).innerHTML = html.length ? html.join( '' ) : '<tr><td colspan="5" class="arosa-imp__muted">No hay filas en este filtro.</td></tr>';
	}

	$( '[data-arosa-cancel]' ).addEventListener( 'click', function () {
		preview.hidden = true;
		state.token = null;
		fileInput.value = '';
		selected = null;
		btnAnalyze.disabled = true;
		$( '[data-arosa-filename]' ).textContent = 'Elegí el archivo o arrastralo acá';
		window.scrollTo( { top: 0, behavior: 'smooth' } );
	} );

	btnRun.addEventListener( 'click', function () {
		var s = state.preview.summary;
		var n = s.create + ( chkUpdates.checked ? s.update : 0 );
		if ( ! n ) { return; }
		var q = '¿Confirmás la importación?\n\n• ' + plural( s.create, 'producto nuevo', 'productos nuevos' ) +
			( chkUpdates.checked && s.update ? '\n• ' + plural( s.update, 'producto existente se actualiza', 'productos existentes se actualizan' ) : '' );
		if ( ! window.confirm( q ) ) { return; }
		preview.hidden = true;
		progress.hidden = false;
		form.classList.add( 'is-disabled' );
		btnAnalyze.disabled = true;
		window.onbeforeunload = function () { return 'La importación está en curso.'; };
		runBatch( 0, chkUpdates.checked ? 1 : 0 );
	} );

	function runBatch( offset, updates, retries ) {
		retries = retries || 0;
		post( 'arosa_import_run', { token: state.token, offset: offset, updates: updates } )
			.then( function ( d ) {
				var pct = d.total ? Math.round( d.done * 100 / d.total ) : 100;
				$( '[data-arosa-bar]' ).style.width = pct + '%';
				$( '.arosa-imp__bar' ).setAttribute( 'aria-valuenow', pct );
				$( '[data-arosa-progress-text]' ).textContent = d.done + ' de ' + d.total + ' productos procesados. No cierres esta página.';
				if ( d.finished ) {
					finish( d.summary );
				} else {
					runBatch( d.done, updates );
				}
			} )
			.catch( function ( err ) {
				if ( retries < 2 && /servidor|fetch|network/i.test( err.message ) ) {
					setTimeout( function () { runBatch( offset, updates, retries + 1 ); }, 2000 );
					return;
				}
				window.onbeforeunload = null;
				progress.hidden = true;
				showMsg( msg, err.message + ' Los productos ya procesados quedaron guardados; los demás no se modificaron.' );
				form.classList.remove( 'is-disabled' );
			} );
	}

	function finish( s ) {
		window.onbeforeunload = null;
		progress.hidden = true;
		form.classList.remove( 'is-disabled' );
		var ok = s.failed === 0 && s.rejected_rows === 0;
		var lists = '';
		if ( s.failures.length ) {
			lists += '<h3>No se pudieron guardar</h3><ul class="arosa-imp__issues">' + s.failures.map( function ( f ) {
				return '<li class="is-error"><span><b>Fila ' + esc( f.rows.join( ', ' ) ) + ' · ' + esc( f.sku ) + ':</b> ' + esc( f.message ) + '</span></li>';
			} ).join( '' ) + '</ul>';
		}
		if ( s.warnings.length ) {
			lists += '<h3>Avisos</h3><ul class="arosa-imp__issues">' + s.warnings.map( function ( f ) {
				return '<li class="is-warning"><span><b>Fila ' + esc( f.rows.join( ', ' ) ) + ' · ' + esc( f.sku ) + ':</b> ' + esc( f.message ) + '</span></li>';
			} ).join( '' ) + '</ul>';
		}
		result.innerHTML =
			'<div class="arosa-imp__done ' + ( ok ? 'is-ok' : 'is-partial' ) + '">' +
			'<h2>' + ( ok ? '¡Listo! La importación terminó.' : 'La importación terminó, con observaciones.' ) + '</h2>' +
			'<div class="arosa-imp__stats">' +
			stat( s.created, s.created === 1 ? 'creado' : 'creados', 'new' ) +
			stat( s.updated, s.updated === 1 ? 'actualizado' : 'actualizados', 'upd' ) +
			stat( s.unchanged, 'sin cambios', 'same' ) +
			( s.skipped ? stat( s.skipped, 'no actualizados (sin confirmar)', 'warn' ) : '' ) +
			stat( s.rejected_rows + s.failed, 'rechazados', 'err' ) +
			'</div>' + lists +
			'<p class="arosa-imp__actions">' +
			'<a class="button button-primary arosa-imp__btn" href="' + esc( C.productsUrl ) + '">Ver productos</a> ' +
			'<a class="button" href="' + esc( C.reportUrl + '&token=' + encodeURIComponent( state.token ) ) + '">Descargar informe</a> ' +
			'<a class="button" href="#fotos" data-goto-photos>Subir fotos</a>' +
			'</p></div>';
		result.hidden = false;
		var go = $( '[data-goto-photos]', result );
		go.addEventListener( 'click', function ( e ) { e.preventDefault(); $( '[data-arosa-tab="fotos"]' ).click(); } );
		fileInput.value = '';
		selected = null;
		$( '[data-arosa-filename]' ).textContent = 'Elegí el archivo o arrastralo acá';
		result.scrollIntoView( { behavior: 'smooth', block: 'start' } );
	}

	/* =====================================================================
	 * FOTOS
	 * =================================================================== */
	var photoInput = $( '#arosa-photos' );
	var photoMsg = $( '[data-arosa-photo-msg]' );
	var photoPreview = $( '[data-arosa-photo-preview]' );
	var btnPhotos = $( '[data-arosa-photo-run]' );
	var chkReplace = $( '[data-arosa-replace]' );
	var photos = [];
	var busy = false;

	function pickPhotos( files ) {
		showMsg( photoMsg, '' );
		var list = Array.prototype.slice.call( files || [] );
		if ( ! list.length ) { return; }
		if ( list.length > 1000 ) {
			showMsg( photoMsg, 'Elegí hasta 1000 fotos por vez.' );
			return;
		}
		var names = list.map( function ( f ) { return f.name; } );
		post( 'arosa_photos_check', { names: JSON.stringify( names ) } )
			.then( function ( d ) {
				photos = d.photos.map( function ( m, i ) {
					var file = list[ i ];
					var ext = ( file.name.split( '.' ).pop() || '' ).toLowerCase();
					if ( ! m.error && C.extensions.indexOf( ext ) === -1 ) {
						m.error = 'Formato no admitido. Usá JPG, PNG o WEBP.';
						m.label = m.error;
					}
					if ( ! m.error && file.size > C.photoMax ) {
						m.error = 'La foto pesa ' + sizeMb( file.size ) + ' (máximo ' + sizeMb( C.photoMax ) + ').';
						m.label = m.error;
					}
					m.fileObj = file;
					m.status = m.error ? 'error' : 'pending';
					return m;
				} );
				renderPhotos();
			} )
			.catch( function ( err ) { showMsg( photoMsg, err.message ); } );
	}
	if ( photoInput ) {
		dropZone( $( '[data-arosa-photo-drop]' ), photoInput, pickPhotos );
	}

	function renderPhotos() {
		var ok = photos.filter( function ( p ) { return ! p.error; } );
		var bad = photos.length - ok.length;
		var repl = ok.filter( function ( p ) { return p.replaces; } ).length;
		var skus = {};
		ok.forEach( function ( p ) { skus[ p.sku ] = 1; } );
		$( '[data-arosa-photo-stats]' ).innerHTML =
			stat( ok.length, ok.length === 1 ? 'foto lista' : 'fotos listas', 'new' ) +
			stat( Object.keys( skus ).length, 'productos', 'upd' ) +
			stat( repl, repl === 1 ? 'reemplaza otra' : 'reemplazan otras', 'warn' ) +
			stat( bad, bad === 1 ? 'no se puede asociar' : 'no se pueden asociar', 'err' );

		$( '[data-arosa-photo-rows]' ).innerHTML = photos.map( function ( p, i ) {
			var st = p.status === 'done' ? '<span class="arosa-imp__badge arosa-imp__badge--new">Subida</span> '
				: p.status === 'failed' ? '<span class="arosa-imp__badge arosa-imp__badge--err">Falló</span> '
				: p.status === 'uploading' ? '<span class="arosa-imp__badge arosa-imp__badge--upd">Subiendo…</span> ' : '';
			return '<tr class="' + ( p.error || p.status === 'failed' ? 'is-error' : '' ) + '"><td class="col-thumb"><img alt="" data-thumb="' + i + '"></td>' +
				'<td>' + esc( p.original ) + '</td><td><code>' + esc( p.error ? '' : p.sku ) + '</code></td>' +
				'<td>' + esc( p.product_name || '—' ) + '</td><td>' + st + esc( p.result || p.label ) + '</td></tr>';
		} ).join( '' );
		$$( '[data-thumb]' ).forEach( function ( img ) {
			var p = photos[ +img.getAttribute( 'data-thumb' ) ];
			if ( p.fileObj && /^image\//.test( p.fileObj.type ) && p.fileObj.size < 8 * 1048576 ) {
				p.url = p.url || URL.createObjectURL( p.fileObj );
				img.src = p.url;
			} else {
				img.remove();
			}
		} );

		var wrap = $( '[data-arosa-replace-wrap]' );
		wrap.hidden = repl === 0;
		$( '[data-arosa-replace-text]' ).textContent = 'Confirmo reemplazar ' + plural( repl, 'foto que ya existe', 'fotos que ya existen' ) + ' (las anteriores quedan en Medios).';
		updatePhotoButton();
		photoPreview.hidden = false;
	}

	function pendingPhotos() {
		return photos.filter( function ( p ) {
			return p.status === 'pending' && ( ! p.replaces || chkReplace.checked );
		} );
	}
	function updatePhotoButton() {
		var n = pendingPhotos().length;
		btnPhotos.disabled = n === 0 || busy;
		btnPhotos.textContent = n ? 'Subir ' + plural( n, 'foto', 'fotos' ) : 'No hay fotos para subir';
	}
	if ( chkReplace ) { chkReplace.addEventListener( 'change', updatePhotoButton ); }

	if ( btnPhotos ) {
		btnPhotos.addEventListener( 'click', function () {
			var queue = pendingPhotos();
			if ( ! queue.length ) { return; }
			busy = true;
			btnPhotos.disabled = true;
			window.onbeforeunload = function () { return 'Las fotos se están subiendo.'; };
			var done = 0;
			var failed = 0;
			( function next() {
				var p = queue.shift();
				if ( ! p ) {
					busy = false;
					window.onbeforeunload = null;
					renderPhotos();
					showMsg( photoMsg, failed ? ( done + ' fotos subidas, ' + failed + ' con error (ver la tabla).' ) : ( '¡Listo! ' + plural( done, 'foto subida', 'fotos subidas' ) + ' y asociada' + ( done === 1 ? '' : 's' ) + ' a sus productos.' ), failed ? 'error' : 'success' );
					updatePhotoButton();
					return;
				}
				p.status = 'uploading';
				renderPhotos();
				var fd = new FormData();
				fd.append( 'foto', p.fileObj, p.fileObj.name );
				post( 'arosa_photos_upload', fd )
					.then( function ( d ) { p.status = 'done'; p.result = d.label; done++; } )
					.catch( function ( err ) { p.status = 'failed'; p.result = err.message; failed++; } )
					.then( next );
			} )();
		} );
		$( '[data-arosa-photo-cancel]' ).addEventListener( 'click', function () {
			photos = [];
			photoPreview.hidden = true;
			photoInput.value = '';
			showMsg( photoMsg, '' );
		} );
	}
} )();
