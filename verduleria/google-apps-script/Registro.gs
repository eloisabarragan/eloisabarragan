/**
 * Registro de pedidos y socios de Huerta Orgánica.
 *
 * Va pegado en el editor de Apps Script de una planilla del negocio (Extensiones → Apps
 * Script). Crea ahí las pestañas "Pedidos" y "Socios", que NO tienen que estar publicadas. La web le avisa cada pedido y cada alta al Club, y este
 * código:
 *   1. lo anota en la pestaña "Pedidos" o "Socios" de esa planilla,
 *   2. manda un mail de aviso a la dueña de la planilla (aunque lo instale otra persona),
 *   3. le responde a la web si un teléfono es de un socio al día (envío gratis),
 *   4. cobra con Mercado Pago: arma el pago por el total del pedido y, cuando Mercado Pago
 *      avisa que se acreditó, marca el pedido como pagado.
 *
 * El Access Token de Mercado Pago NO va en este código ni en la planilla: se guarda en
 * Configuración del proyecto → Propiedades de la secuencia de comandos, con el nombre
 * MP_ACCESS_TOKEN.
 *
 * Puesta en marcha: ver GUIA-DEL-REGISTRO.md.
 */

var HOJA_PEDIDOS = 'Pedidos';
var HOJA_SOCIOS = 'Socios';
var COLUMNAS_PEDIDOS = ['Fecha', 'N.º de pedido', 'Estado', 'Nombre', 'Teléfono', 'Entrega', 'Para cuándo', 'Pago', 'Productos', 'Subtotal', 'Envío', 'Total', 'Socio del Club', 'Aclaraciones', 'Etiqueta', 'Estado del pago'];
var MONEDA = 'UYU';
var COLUMNAS_SOCIOS = ['Fecha de alta', 'Estado', 'Pago hasta', 'Nombre', 'Teléfono', 'Dirección', 'Pago'];
var ESTADOS_PEDIDO = ['Nuevo', 'En preparación', 'En camino', 'Entregado', 'Cancelado'];
var ESTADOS_SOCIO = ['Pendiente de pago', 'Activa', 'Cancelada'];

/** Correr UNA vez desde el editor (botón Ejecutar) para crear las pestañas y dar los permisos. */
function configurar() {
  prepararHoja_(HOJA_PEDIDOS, COLUMNAS_PEDIDOS, 3, ESTADOS_PEDIDO);
  prepararHoja_(HOJA_SOCIOS, COLUMNAS_SOCIOS, 2, ESTADOS_SOCIO);
  MailApp.getRemainingDailyQuota(); // pide el permiso para mandar los mails de aviso
  UrlFetchApp.getRequest('https://api.mercadopago.com/'); // y el permiso para hablar con Mercado Pago
}

function prepararHoja_(nombre, columnas, columnaEstado, estados) {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var hoja = libro.getSheetByName(nombre) || libro.insertSheet(nombre);
  if (hoja.getLastRow() === 0) {
    hoja.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold').setBackground('#4a7332').setFontColor('#ffffff');
    hoja.setFrozenRows(1);
    var regla = SpreadsheetApp.newDataValidation().requireValueInList(estados, true).build();
    hoja.getRange(2, columnaEstado, hoja.getMaxRows() - 1, 1).setDataValidation(regla);
  } else if (hoja.getLastColumn() < columnas.length) {
    // La planilla ya existía con menos columnas: agregamos los títulos que faltan.
    var desde = hoja.getLastColumn() + 1;
    hoja.getRange(1, desde, 1, columnas.length - desde + 1).setValues([columnas.slice(desde - 1)]).setFontWeight('bold').setBackground('#4a7332').setFontColor('#ffffff');
  }
  // Los teléfonos se guardan como texto, para que no pierdan el cero inicial.
  hoja.getRange(2, 5, hoja.getMaxRows() - 1, 1).setNumberFormat('@');
  return hoja;
}

/** La web manda acá los pedidos y las altas al Club. Mercado Pago avisa acá los pagos. */
function doPost(e) {
  try {
    var parametros = (e && e.parameter) || {};
    var datos = {};
    try { datos = JSON.parse(e.postData.contents); } catch (sinCuerpo) { /* Mercado Pago a veces avisa solo por la dirección */ }

    // Aviso de pago de Mercado Pago.
    var idPago = (datos.type === 'payment' && datos.data && datos.data.id) || (parametros.topic === 'payment' && parametros.id) || (parametros.type === 'payment' && parametros['data.id']);
    if (idPago) {
      confirmarPago_(String(idPago), null);
      return responder_({ ok: true });
    }

    if (datos.sitio) return responder_({ ok: true }); // campo trampa: lo llenan los robots, no las personas
    if (datos.tipo === 'pedido') return responder_(registrarPedido_(datos));
    if (datos.tipo === 'club') {
      registrarSocio_(datos);
      return responder_({ ok: true });
    }
    return responder_({ ok: false });
  } catch (error) {
    console.error(error);
    return responder_({ ok: false });
  }
}

/**
 * La web consulta acá:
 *   …/exec?telefono=099123456            ¿es socio del Club?
 *   …/exec?estado=1                      ¿está conectado Mercado Pago?
 *   …/exec?pago=P-1203-4821&payment_id=… al volver de pagar, para confirmar el pago enseguida
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.estado) return responder_({ mercadopago: !!token_() });
  if (p.pago && /^\d{1,20}$/.test(String(p.payment_id || ''))) {
    return responder_({ pagado: confirmarPago_(String(p.payment_id), String(p.pago)) });
  }
  var telefono = claveTelefono_(p.telefono);
  return responder_({ socio: telefono.length >= 6 && esSocio_(telefono) });
}

function registrarPedido_(d) {
  var productos = (d.productos || []).slice(0, 100).map(function (p) {
    return texto_(p.cantidad, 30) + ' de ' + texto_(p.nombre, 60) + ': $ ' + numero_(p.importe);
  });
  var fila = [new Date(), texto_(d.numero, 20), 'Nuevo', texto_(d.nombre, 80), telefono_(d.telefono), texto_(d.entrega, 200), texto_(d.cuando, 80), texto_(d.pago, 60), productos.join('\n'), numero_(d.subtotal), numero_(d.envio), numero_(d.total), d.socio ? 'Sí' : 'No', texto_(d.aclaraciones, 300)];

  // Pago con Mercado Pago: el total lo calcula este código con los precios de la planilla,
  // no con lo que manda el navegador.
  var cobro = null;
  if (d.cobrar === 'mercadopago' && token_() && /^P-\d{4}-\d{4}$/.test(fila[1])) {
    cobro = calcularCobro_(d);
    if (cobro) {
      fila[9] = cobro.subtotal;
      fila[10] = cobro.envio;
      fila[11] = cobro.total;
      fila[12] = cobro.socio ? 'Sí' : 'No';
    }
  }
  var etiqueta = enlaceEtiqueta_(d, fila, productos.length ? d.productos.slice(0, 100) : []);
  fila.push(etiqueta);
  var enlaceDePago = cobro ? crearPago_(d, fila) : '';
  fila.push(enlaceDePago ? 'Esperando el pago (Mercado Pago)' : '');
  agregarFila_(prepararHoja_(HOJA_PEDIDOS, COLUMNAS_PEDIDOS, 3, ESTADOS_PEDIDO), fila);
  avisar_('Pedido nuevo ' + fila[1] + ' · ' + fila[3] + ' · $ ' + fila[11], [
    'Pedido ' + fila[1],
    '',
    'Nombre: ' + fila[3],
    'Teléfono: ' + fila[4],
    'Entrega: ' + fila[5],
    'Para cuándo: ' + fila[6],
    'Pago: ' + fila[7],
    fila[12] === 'Sí' ? 'Socio del Club Huerta (envío gratis)' : '',
    fila[13] ? 'Aclaraciones: ' + fila[13] : '',
    '',
    'Productos:',
    productos.join('\n'),
    '',
    'Subtotal: $ ' + fila[9],
    'Envío: $ ' + fila[10],
    'TOTAL: $ ' + fila[11],
    '',
    etiqueta ? 'Imprimir etiqueta: ' + etiqueta : '',
    enlaceDePago ? 'PAGO: el cliente fue a pagar con Mercado Pago. Te llega otro mail cuando se acredite.' : '',
  ]);
  return { ok: true, pago: enlaceDePago };
}

// ---------- Mercado Pago ----------

function token_() {
  return PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN') || '';
}

function mercadoPago_(metodo, ruta, cuerpo) {
  var opciones = { method: metodo, headers: { Authorization: 'Bearer ' + token_() }, muteHttpExceptions: true };
  if (cuerpo) {
    opciones.contentType = 'application/json';
    opciones.payload = JSON.stringify(cuerpo);
  }
  var respuesta = UrlFetchApp.fetch('https://api.mercadopago.com' + ruta, opciones);
  if (respuesta.getResponseCode() >= 300) throw new Error('Mercado Pago respondió ' + respuesta.getResponseCode() + ': ' + respuesta.getContentText().slice(0, 300));
  return JSON.parse(respuesta.getContentText());
}

/**
 * Recalcula el pedido con los precios de la pestaña Productos y los ajustes de envío.
 * Devuelve null si falta la pestaña o algún producto no se encuentra: en ese caso no se
 * cobra online y el pedido sigue por WhatsApp.
 */
function calcularCobro_(d) {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var hoja = libro.getSheetByName('Productos');
  if (!hoja || hoja.getLastRow() < 2) return null;
  var tabla = hoja.getDataRange().getValues();
  var titulos = tabla[0].map(limpio_);
  var col = function (nombre) { for (var i = 0; i < titulos.length; i++) if (titulos[i].indexOf(nombre) === 0) return i; return -1; };
  var cNombre = col('nombre'), cPrecio = col('precio'), cVenta = col('a la venta');
  if (cNombre < 0 || cPrecio < 0) return null;
  var precios = {};
  tabla.slice(1).forEach(function (f) {
    var enVenta = cVenta < 0 || limpio_(f[cVenta]) !== 'no';
    var precio = Math.round(Number(f[cPrecio]));
    if (f[cNombre] && enVenta && precio > 0) precios[limpio_(f[cNombre])] = precio;
  });

  var subtotal = 0;
  var lista = (d.productos || []).slice(0, 100);
  if (!lista.length) return null;
  for (var i = 0; i < lista.length; i++) {
    var precio = precios[limpio_(lista[i].nombre)];
    var cantidad = Number(lista[i].cantidadNumero);
    if (!precio || !(cantidad > 0) || cantidad > 50) return null;
    subtotal += Math.round(precio * cantidad);
  }

  var ajustes = {};
  var hojaAjustes = libro.getSheetByName('Ajustes');
  if (hojaAjustes) hojaAjustes.getDataRange().getValues().forEach(function (f) { ajustes[limpio_(f[0])] = f[1]; });
  var costoEnvio = Math.round(Number(ajustes['costo de envio']));
  var gratisDesde = Math.round(Number(ajustes['envio gratis desde']));
  if (!(costoEnvio >= 0) || !(gratisDesde >= 0)) return null;
  var socio = esSocio_(claveTelefono_(d.telefono));
  var envio = d.retiro === true || socio || subtotal >= gratisDesde ? 0 : costoEnvio;
  return { subtotal: subtotal, envio: envio, total: subtotal + envio, socio: socio };
}

/** Crea el pago en Mercado Pago y devuelve el enlace para pagar ('' si no se pudo). */
function crearPago_(d, fila) {
  try {
    var web = PropertiesService.getScriptProperties().getProperty('web') || '';
    var registro = String(d.registro || '');
    if (!web || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(registro)) return '';
    var vuelta = web + '/?pago=' + encodeURIComponent(fila[1]);
    var preferencia = mercadoPago_('post', '/checkout/preferences', {
      items: [{ title: 'Pedido ' + fila[1] + ' - Huerta Orgánica', quantity: 1, unit_price: fila[11], currency_id: MONEDA }],
      external_reference: fila[1],
      back_urls: { success: vuelta, pending: vuelta, failure: vuelta },
      auto_return: 'approved',
      notification_url: registro,
    });
    return /^https:\/\/[\w.-]*mercadopago\.[\w.]+\//.test(preferencia.init_point || '') ? preferencia.init_point : '';
  } catch (error) {
    console.error('No se pudo crear el pago: ' + error);
    return '';
  }
}

/**
 * Le pregunta a Mercado Pago por un pago (no confía en el aviso) y, si está aprobado y el
 * monto alcanza, marca el pedido como pagado. Devuelve true si el pedido queda pagado.
 */
function confirmarPago_(idPago, numeroEsperado) {
  if (!token_() || !/^\d{1,20}$/.test(idPago)) return false;
  var pago = mercadoPago_('get', '/v1/payments/' + idPago, null);
  var numero = String(pago.external_reference || '');
  if (numeroEsperado && numero !== numeroEsperado) return false;
  var hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA_PEDIDOS);
  if (!hoja || hoja.getLastRow() < 2) return false;

  var candado = LockService.getScriptLock();
  candado.waitLock(20000);
  try {
    var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, COLUMNAS_PEDIDOS.length).getValues();
    for (var i = filas.length - 1; i >= 0; i--) {
      if (String(filas[i][1]) !== numero) continue;
      var celda = hoja.getRange(i + 2, COLUMNAS_PEDIDOS.length);
      if (String(filas[i][15]).indexOf('Pagado') === 0) return true; // ya estaba anotado
      if (pago.status === 'approved') {
        if (Number(pago.transaction_amount) < Number(filas[i][11]) || pago.currency_id !== MONEDA) {
          celda.setValue('REVISAR: llegó un pago de $ ' + pago.transaction_amount + ' que no coincide con el total');
          return false;
        }
        celda.setValue('Pagado (Mercado Pago, pago ' + idPago + ')');
        avisar_('Pago recibido ' + numero + ' · $ ' + filas[i][11], ['Mercado Pago acreditó el pago del pedido ' + numero + '.', '', 'Cliente: ' + filas[i][3], 'Total: $ ' + filas[i][11], 'Número de pago: ' + idPago]);
        return true;
      }
      if (pago.status === 'rejected' || pago.status === 'cancelled') celda.setValue('Pago rechazado (Mercado Pago)');
      return false;
    }
  } finally {
    candado.releaseLock();
  }
  return false;
}

/**
 * Para diagnosticar: elegir esta función en el editor y tocar Ejecutar. Intenta crear un
 * cobro de prueba de $ 10 (nadie lo paga) y muestra en el registro de ejecución qué
 * contestó Mercado Pago. No muestra el token.
 */
function probarMercadoPago() {
  if (!token_()) return console.log('Falta cargar la propiedad MP_ACCESS_TOKEN.');
  console.log('El token empieza con "' + token_().slice(0, 8) + '" y tiene ' + token_().length + ' caracteres.');
  try {
    var prueba = mercadoPago_('post', '/checkout/preferences', {
      items: [{ title: 'Prueba de conexión - Huerta Orgánica', quantity: 1, unit_price: 10, currency_id: MONEDA }],
      external_reference: 'PRUEBA',
    });
    console.log('Mercado Pago respondió bien. Enlace de pago de prueba: ' + prueba.init_point);
  } catch (error) {
    console.log('Mercado Pago rechazó el pedido: ' + error.message);
  }
}

function limpio_(valor) {
  return String(valor == null ? '' : valor).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

/**
 * Enlace a la etiqueta para imprimir, en la web de la tienda. Los datos van dentro del enlace.
 * La dirección de la web se toma del primer pedido que llega y queda guardada, así un pedido
 * falso no puede hacer que el enlace apunte a otro sitio. Para cambiarla, correr olvidarWeb().
 */
function enlaceEtiqueta_(d, fila, productos) {
  var propiedades = PropertiesService.getScriptProperties();
  var web = propiedades.getProperty('web');
  if (!web) {
    web = String(d.web || '');
    if (!/^https:\/\/[a-z0-9.-]+$/.test(web)) return '';
    propiedades.setProperty('web', web);
  }
  var datos = {
    numero: fila[1], nombre: String(fila[3]).replace(/^'/, ''), telefono: fila[4], entrega: fila[5], cuando: fila[6], pago: fila[7],
    productos: productos.map(function (p) { return { cantidad: texto_(p.cantidad, 30), nombre: texto_(p.nombre, 60) }; }),
    total: fila[11], socio: fila[12] === 'Sí', aclaraciones: fila[13],
  };
  var codigo = Utilities.base64EncodeWebSafe(JSON.stringify(datos), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return web + '/etiqueta#' + codigo;
}

/** Correr desde el editor si la tienda cambia de dirección (por ejemplo, al estrenar dominio). */
function olvidarWeb() {
  PropertiesService.getScriptProperties().deleteProperty('web');
}

function registrarSocio_(d) {
  var fila = [new Date(), 'Pendiente de pago', '', texto_(d.nombre, 80), telefono_(d.telefono), texto_(d.direccion, 200), texto_(d.pago, 60)];
  agregarFila_(prepararHoja_(HOJA_SOCIOS, COLUMNAS_SOCIOS, 2, ESTADOS_SOCIO), fila);
  avisar_('Alta al Club Huerta · ' + fila[3], [
    'Nueva solicitud para el Club Huerta',
    '',
    'Nombre: ' + fila[3],
    'Teléfono: ' + fila[4],
    'Dirección: ' + fila[5],
    'Pago: ' + fila[6],
    '',
    'Cuando recibas el pago, en la pestaña Socios poné el Estado en "Activa" y la fecha en "Pago hasta".',
  ]);
}

/** Es socio quien figura como "Activa" y con "Pago hasta" vacío o sin vencer. */
function esSocio_(telefono) {
  var hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA_SOCIOS);
  if (!hoja || hoja.getLastRow() < 2) return false;
  var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, COLUMNAS_SOCIOS.length).getValues();
  var hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return filas.some(function (fila) {
    if (String(fila[1]).trim() !== 'Activa' || claveTelefono_(fila[4]) !== telefono) return false;
    return !fila[2] || !(fila[2] instanceof Date) || fila[2] >= hoy;
  });
}

function agregarFila_(hoja, fila) {
  var candado = LockService.getScriptLock();
  candado.waitLock(20000); // dos pedidos al mismo tiempo no se pisan
  try {
    hoja.appendRow(fila);
  } finally {
    candado.releaseLock();
  }
}

function avisar_(asunto, lineas) {
  try {
    var cuerpo = lineas.filter(function (l, i) { return l !== '' || lineas[i - 1] !== ''; }).join('\n');
    MailApp.sendEmail(destinatario_(), asunto, cuerpo);
  } catch (error) {
    console.error('No se pudo mandar el mail de aviso: ' + error); // el pedido ya quedó anotado
  }
}

/** Los avisos van a la dueña de la planilla (el negocio), la instale quien la instale. */
function destinatario_() {
  var duenio = SpreadsheetApp.getActiveSpreadsheet().getOwner();
  return duenio ? duenio.getEmail() : Session.getEffectiveUser().getEmail();
}

/** "+598 99 123 456", "099123456" y "99 123 456" son el mismo teléfono. */
function claveTelefono_(valor) {
  return String(valor || '').replace(/\D/g, '').replace(/^598/, '').replace(/^0+/, '');
}

/** Texto recortado y sin fórmulas: lo que escribe un cliente nunca se ejecuta en la planilla. */
function texto_(valor, maximo) {
  var t = String(valor == null ? '' : valor).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, maximo);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

/** Un teléfono solo puede tener números, espacios y los signos + ( ) -. */
function telefono_(valor) {
  return String(valor == null ? '' : valor).replace(/[^\d\s+()-]/g, '').trim().slice(0, 25);
}

function numero_(valor) {
  var n = Math.round(Number(valor));
  return isFinite(n) && n >= 0 && n < 100000000 ? n : 0;
}

function responder_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
