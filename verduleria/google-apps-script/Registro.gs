/**
 * Registro de pedidos y socios de Huerta Orgánica.
 *
 * Va pegado en el editor de Apps Script de una planilla del negocio (Extensiones → Apps
 * Script). Crea ahí las pestañas "Pedidos" y "Socios", que NO tienen que estar publicadas. La web le avisa cada pedido y cada alta al Club, y este
 * código:
 *   1. lo anota en la pestaña "Pedidos" o "Socios" de esa planilla,
 *   2. manda un mail de aviso a la dueña de la planilla (aunque lo instale otra persona),
 *   3. le responde a la web si un teléfono es de un socio al día (envío gratis).
 *
 * Puesta en marcha: ver GUIA-DEL-REGISTRO.md.
 */

var HOJA_PEDIDOS = 'Pedidos';
var HOJA_SOCIOS = 'Socios';
var COLUMNAS_PEDIDOS = ['Fecha', 'N.º de pedido', 'Estado', 'Nombre', 'Teléfono', 'Entrega', 'Para cuándo', 'Pago', 'Productos', 'Subtotal', 'Envío', 'Total', 'Socio del Club', 'Aclaraciones', 'Etiqueta'];
var COLUMNAS_SOCIOS = ['Fecha de alta', 'Estado', 'Pago hasta', 'Nombre', 'Teléfono', 'Dirección', 'Pago'];
var ESTADOS_PEDIDO = ['Nuevo', 'En preparación', 'En camino', 'Entregado', 'Cancelado'];
var ESTADOS_SOCIO = ['Pendiente de pago', 'Activa', 'Cancelada'];

/** Correr UNA vez desde el editor (botón Ejecutar) para crear las pestañas y dar los permisos. */
function configurar() {
  prepararHoja_(HOJA_PEDIDOS, COLUMNAS_PEDIDOS, 3, ESTADOS_PEDIDO);
  prepararHoja_(HOJA_SOCIOS, COLUMNAS_SOCIOS, 2, ESTADOS_SOCIO);
  MailApp.getRemainingDailyQuota(); // pide el permiso para mandar los mails de aviso
}

function prepararHoja_(nombre, columnas, columnaEstado, estados) {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var hoja = libro.getSheetByName(nombre) || libro.insertSheet(nombre);
  if (hoja.getLastRow() === 0) {
    hoja.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold').setBackground('#4a7332').setFontColor('#ffffff');
    hoja.setFrozenRows(1);
    var regla = SpreadsheetApp.newDataValidation().requireValueInList(estados, true).build();
    hoja.getRange(2, columnaEstado, hoja.getMaxRows() - 1, 1).setDataValidation(regla);
  }
  return hoja;
}

/** La web manda acá los pedidos y las altas al Club. */
function doPost(e) {
  try {
    var datos = JSON.parse(e.postData.contents);
    if (datos.sitio) return responder_({ ok: true }); // campo trampa: lo llenan los robots, no las personas
    if (datos.tipo === 'pedido') registrarPedido_(datos);
    else if (datos.tipo === 'club') registrarSocio_(datos);
    else return responder_({ ok: false });
    return responder_({ ok: true });
  } catch (error) {
    console.error(error);
    return responder_({ ok: false });
  }
}

/** La web pregunta acá si un teléfono es de un socio: …/exec?telefono=099123456 */
function doGet(e) {
  var telefono = claveTelefono_(e && e.parameter && e.parameter.telefono);
  return responder_({ socio: telefono.length >= 6 && esSocio_(telefono) });
}

function registrarPedido_(d) {
  var productos = (d.productos || []).slice(0, 100).map(function (p) {
    return texto_(p.cantidad, 30) + ' de ' + texto_(p.nombre, 60) + ': $ ' + numero_(p.importe);
  });
  var fila = [new Date(), texto_(d.numero, 20), 'Nuevo', texto_(d.nombre, 80), texto_(d.telefono, 25), texto_(d.entrega, 200), texto_(d.cuando, 80), texto_(d.pago, 60), productos.join('\n'), numero_(d.subtotal), numero_(d.envio), numero_(d.total), d.socio ? 'Sí' : 'No', texto_(d.aclaraciones, 300)];
  var etiqueta = enlaceEtiqueta_(d, fila, productos.length ? d.productos.slice(0, 100) : []);
  fila.push(etiqueta);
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
  ]);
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
  var fila = [new Date(), 'Pendiente de pago', '', texto_(d.nombre, 80), texto_(d.telefono, 25), texto_(d.direccion, 200), texto_(d.pago, 60)];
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

function numero_(valor) {
  var n = Math.round(Number(valor));
  return isFinite(n) && n >= 0 && n < 100000000 ? n : 0;
}

function responder_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
