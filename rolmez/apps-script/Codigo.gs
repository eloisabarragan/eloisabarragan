/* Rolmez · Pegar TODO este archivo en Extensiones → Apps Script (reemplazando lo que haya). Ver GUIA.md */

/* ============================================================================
   Rolmez · motor de la tienda (Google Apps Script)
   - Le entrega a la web el catálogo que está cargado en esta planilla.
   - Recibe los pedidos, los anota en la hoja "Pedidos" y descuenta stock.
   - Crea el cobro en Mercado Pago y marca el pedido como pagado.
   ========================================================================== */

var COLOR_MARCA = '#B46490';
var COLOR_SUAVE = '#FFE6EF';

/* ------------------------------ MENÚ ------------------------------------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🛍️ Rolmez')
    .addItem('1 · Instalar / reparar hojas', 'instalar')
    .addItem('2 · Conectar Mercado Pago', 'conectarMercadoPago')
    .addItem('3 · Ver enlace para la web', 'verEnlace')
    .addSeparator()
    .addItem('Actualizar la web ahora', 'actualizarWeb')
    .addItem('Desconectar Mercado Pago', 'desconectarMercadoPago')
    .addToUi();
}

/* Cada vez que se edita la planilla, la web toma los cambios al instante */
function onEdit() { borrarCache_(); }

function actualizarWeb() {
  borrarCache_();
  SpreadsheetApp.getActive().toast('Listo. Los cambios ya están en la web (recargá la página).', 'Rolmez', 5);
}

function verEnlace() {
  var ui = SpreadsheetApp.getUi(), url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  if (!url) {
    ui.alert('Todavía falta publicar', 'En el editor de Apps Script: Implementar → Nueva implementación → Aplicación web.\n\nEjecutar como: Yo.\nQuién tiene acceso: Cualquier persona.\n\nDespués volvé a este menú.', ui.ButtonSet.OK);
    return;
  }
  ui.alert('Enlace para la web', 'Copiá este enlace y pegalo en el archivo js/config.js de la web (API_URL):\n\n' + url.replace(/\/dev$/, '/exec'), ui.ButtonSet.OK);
}

function conectarMercadoPago() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Conectar Mercado Pago',
    'Pegá acá el "Access Token" de PRODUCCIÓN de tu cuenta de Mercado Pago.\n' +
    '(Mercado Pago → Tu negocio → Configuración → Credenciales. Empieza con APP_USR-)\n\n' +
    'Se guarda de forma privada: no queda escrito en la planilla ni se ve en la web.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var token = String(r.getResponseText() || '').trim();
  if (!token) return;
  var res = UrlFetchApp.fetch('https://api.mercadopago.com/users/me', { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    ui.alert('No se pudo conectar', 'Mercado Pago no reconoció ese Access Token. Revisá que lo hayas copiado completo.', ui.ButtonSet.OK);
    return;
  }
  var yo = JSON.parse(res.getContentText());
  PropertiesService.getScriptProperties().setProperty('MP_ACCESS_TOKEN', token);
  borrarCache_();
  ui.alert('¡Mercado Pago conectado! 🎉', 'Cuenta: ' + (yo.nickname || yo.email || yo.id) +
    (token.indexOf('TEST-') === 0 ? '\n\nOJO: es un token de PRUEBA. Los pagos no son reales.' : '') +
    '\n\nRevisá que en la hoja Configuración diga  mercadopago_activo = SI.', ui.ButtonSet.OK);
}

function desconectarMercadoPago() {
  PropertiesService.getScriptProperties().deleteProperty('MP_ACCESS_TOKEN');
  borrarCache_();
  SpreadsheetApp.getActive().toast('Mercado Pago desconectado. Ya no aparece como medio de pago.', 'Rolmez', 5);
}

/* --------------------------- INSTALACIÓN --------------------------------- */
function instalar() {
  var ss = SpreadsheetApp.getActive();
  var creadas = [];
  SEED.forEach(function (def, i) {
    var sh = ss.getSheetByName(def.nombre);
    if (!sh) {
      sh = ss.insertSheet(def.nombre, ss.getNumSheets());
      var datos = [def.encabezados].concat(def.filas);
      sh.getRange(1, 1, datos.length, def.encabezados.length).setValues(datos);
      formatear_(sh, def);
      creadas.push(def.nombre);
    } else if (def.nombre === 'Configuración') {
      // agrega las claves nuevas sin tocar lo que ya está cargado
      var actuales = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues().map(function (r) { return String(r[0]).trim(); });
      var faltan = def.filas.filter(function (f) { return f[0].charAt(0) !== '▸' && actuales.indexOf(f[0]) < 0; });
      if (faltan.length) sh.getRange(sh.getLastRow() + 1, 1, faltan.length, 3).setValues(faltan);
    } else {
      // agrega al final las columnas que falten
      var enc = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(RolmezCore.norm);
      def.encabezados.forEach(function (h) {
        if (enc.indexOf(RolmezCore.norm(h)) < 0) { sh.getRange(1, sh.getLastColumn() + 1).setValue(h).setFontWeight('bold'); }
      });
    }
  });
  ['Hoja 1', 'Hoja1', 'Sheet1'].forEach(function (n) {
    var s = ss.getSheetByName(n);
    if (s && s.getLastRow() === 0 && ss.getNumSheets() > 1) ss.deleteSheet(s);
  });
  borrarCache_();
  SpreadsheetApp.getUi().alert('Rolmez', creadas.length
    ? 'Se crearon las hojas: ' + creadas.join(', ') + '.\n\nYa podés empezar a cargar tus productos.'
    : 'Todo estaba en orden. No se borró ni se cambió ningún dato.', SpreadsheetApp.getUi().ButtonSet.OK);
}

function formatear_(sh, def) {
  var cols = def.encabezados.length, filas = Math.max(def.filas.length + 1, 2);
  var maxFilas = sh.getMaxRows();
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, cols).setBackground(COLOR_MARCA).setFontColor('#FFFFFF').setFontWeight('bold').setVerticalAlignment('middle');
  sh.setRowHeight(1, 36);
  sh.getRange(1, 1, maxFilas, cols).setFontFamily('Outfit').setVerticalAlignment('middle').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  (def.anchos || []).forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  if (sh.getMaxColumns() > cols) sh.deleteColumns(cols + 1, sh.getMaxColumns() - cols);
  sh.setTabColor(def.automatica ? '#3A2233' : COLOR_MARCA);

  var col = function (nombre) { return def.encabezados.indexOf(nombre) + 1; };
  Object.keys(def.notas || {}).forEach(function (h) { if (col(h)) sh.getRange(1, col(h)).setNote(def.notas[h]); });
  (def.siNo || []).forEach(function (h) {
    sh.getRange(2, col(h), maxFilas - 1, 1).setHorizontalAlignment('center')
      .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['SI', 'NO'], true).setAllowInvalid(true).build());
  });
  Object.keys(def.opciones || {}).forEach(function (h) {
    sh.getRange(2, col(h), maxFilas - 1, 1)
      .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(def.opciones[h], true).setAllowInvalid(true).build());
  });
  Object.keys(def.lista || {}).forEach(function (h) {
    var origen = SpreadsheetApp.getActive().getSheetByName(def.lista[h]);
    if (origen) sh.getRange(2, col(h), maxFilas - 1, 1)
      .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(origen.getRange('A2:A'), true).setAllowInvalid(true).build());
  });

  if (def.nombre === 'Configuración') {
    sh.getRange(2, 3, filas, 1).setFontColor('#8A7482').setFontStyle('italic');
    sh.getRange(2, 1, filas, 1).setFontFamily('Roboto Mono').setFontSize(9);
    sh.getRange(2, 2, filas, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP).setHorizontalAlignment('left');
    def.filas.forEach(function (f, i) {
      if (f[0].charAt(0) === '▸') sh.getRange(i + 2, 1, 1, 3).setBackground(COLOR_SUAVE).setFontWeight('bold').setFontStyle('normal').setFontFamily('Outfit').setFontSize(10).setFontColor('#3A2233');
    });
  }
  if (def.nombre === 'Pedidos') {
    sh.getRange(2, col('Teléfono'), maxFilas - 1, 1).setNumberFormat('@');
    sh.getRange(2, col('Fecha'), maxFilas - 1, 1).setNumberFormat('dd/mm/yyyy hh:mm');
    sh.hideColumns(col('Código interno'));
  }
  if (def.nombre === 'Cupones') sh.getRange(2, col('Vence'), maxFilas - 1, 1).setNumberFormat('dd/mm/yyyy');
}

/* ------------------------------ DATOS ------------------------------------ */
function leerTablas_() {
  var out = {};
  SpreadsheetApp.getActive().getSheets().forEach(function (sh) {
    var k = RolmezCore.norm(sh.getName());
    if (k === 'pedidos' || k === 'suscriptores') return; // datos privados: nunca salen de la planilla
    out[k] = sh.getDataRange().getValues();
  });
  return out;
}
function mpToken_() { return PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN') || ''; }

function catalogoJson_() {
  var cache = CacheService.getScriptCache();
  var n = cache.get('cat_n');
  if (n) {
    var claves = [];
    for (var i = 0; i < +n; i++) claves.push('cat_' + i);
    var partes = cache.getAll(claves), txt = '', ok = true;
    claves.forEach(function (k) { if (partes[k] == null) ok = false; else txt += partes[k]; });
    if (ok) return txt;
  }
  var cat = RolmezCore.buildCatalog(leerTablas_(), { mercadopago: !!mpToken_() });
  cat.ok = true;
  cat.actualizado = new Date().getTime();
  var json = JSON.stringify(cat);
  try {
    var trozos = {}, total = 0;
    for (var p = 0; p < json.length; p += 90000) trozos['cat_' + total++] = json.substr(p, 90000);
    trozos.cat_n = String(total);
    cache.putAll(trozos, 600);
  } catch (e) {}
  return json;
}
function borrarCache_() { try { CacheService.getScriptCache().remove('cat_n'); } catch (e) {} }

function responder_(obj) {
  return ContentService.createTextOutput(typeof obj === 'string' ? obj : JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------ API WEB ---------------------------------- */
function doGet(e) {
  try { return responder_(catalogoJson_()); }
  catch (err) { return responder_({ ok: false, error: 'No se pudo leer la planilla: ' + err.message }); }
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) {}
  try {
    var p = e.parameter || {};
    if (p.mp || body.type === 'payment' || body.topic || p.topic) return responder_(avisoMercadoPago_(body, p));
    switch (body.accion) {
      case 'pedido': return responder_(crearPedido_(body));
      case 'cupon': return responder_(RolmezCore.findCoupon(leerTablas_(), body.codigo, RolmezCore.num(body.subtotal), new Date()));
      case 'suscribir': return responder_(suscribir_(body));
      case 'estado': return responder_(estadoPedido_(body));
    }
    return responder_({ ok: false, error: 'Acción desconocida.' });
  } catch (err) {
    return responder_({ ok: false, error: 'Tuvimos un problema procesando el pedido. Probá de nuevo en un momento.', detalle: String(err && err.message) });
  }
}

/* ------------------------------ PEDIDOS ---------------------------------- */
function hoja_(nombre) {
  var sh = SpreadsheetApp.getActive().getSheetByName(nombre);
  if (!sh) throw new Error('Falta la hoja "' + nombre + '". Usá el menú Rolmez → Instalar / reparar hojas.');
  return sh;
}
function columnas_(sh) {
  var enc = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], m = {};
  enc.forEach(function (h, i) { m[RolmezCore.norm(h)] = i + 1; });
  return m;
}
/* Evita que un texto escrito por un cliente se interprete como fórmula */
function seguro_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max || 300);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function plata_(n, cfg) {
  var s = String(Math.round(n * 100) / 100).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return ((cfg && cfg.moneda_simbolo) || '$') + ' ' + s.join(',');
}

function crearPedido_(body) {
  if (RolmezCore.txt(body.sitio_web)) return { ok: true, numero: 'R-0000' }; // trampa para robots
  var T = RolmezCore.txt, token = mpToken_();
  if (RolmezCore.norm(body.pago) === 'mercadopago' && !token)
    return { ok: false, error: 'Mercado Pago no está disponible en este momento. Elegí otro medio de pago.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  var r, numero, codigo, cfg, c = body.cliente || {}, en = body.envio || {};
  try {
    var tablas = leerTablas_();
    cfg = RolmezCore.readConfig(tablas.configuracion);
    r = RolmezCore.computeOrder(tablas, body, new Date());
    if (!r.ok) return r;
    var falta = RolmezCore.validateCustomer(body, r);
    if (falta) return { ok: false, error: falta };

    var sh = hoja_('Pedidos'), col = columnas_(sh), ultima = sh.getLastRow(), mayor = 1000;
    if (ultima > 1) sh.getRange(2, col.pedido, ultima - 1, 1).getValues().forEach(function (f) {
      var n = parseInt(String(f[0]).replace(/\D/g, ''), 10);
      if (n > mayor) mayor = n;
    });
    numero = 'R-' + (mayor + 1);
    codigo = Utilities.getUuid().replace(/-/g, '');

    var productos = r.items.map(function (i) { return i.cantidad + ' × ' + i.nombre + (i.variante ? ' (' + i.variante + ')' : '') + ' — ' + plata_(i.total, cfg); }).join('\n');
    var descuentos = (r.cupon ? r.cupon.descuento : 0) - (r.ajuste ? r.ajuste.monto : 0);
    var direccion = r.envio.pideDireccion ? [T(en.direccion), T(en.ciudad), T(en.departamento)].filter(String).join(', ') : '';
    var pagoNombre = { transferencia: 'Transferencia', efectivo: 'Efectivo', mercadopago: 'Mercado Pago' }[r.pago];
    var valores = {
      pedido: numero, fecha: new Date(), estado: 'Nuevo', cliente: seguro_(c.nombre, 120), telefono: "'" + T(c.telefono).replace(/[^\d+ ()\-]/g, '').slice(0, 30),
      email: seguro_(c.email, 150), productos: productos, subtotal: r.subtotal, descuentos: descuentos, envio: r.envio.costo, total: r.total,
      pago: pagoNombre, estado_del_pago: 'Pendiente', entrega: r.envio.nombre, direccion: seguro_(direccion, 400), notas: seguro_(body.notas, 500),
      cupon: r.cupon ? r.cupon.codigo : '', id_mercado_pago: '', codigo_interno: codigo
    };
    var fila = [];
    for (var k in col) fila[col[k] - 1] = valores[k] === undefined ? '' : valores[k];
    for (var i = 0; i < fila.length; i++) if (fila[i] === undefined) fila[i] = '';
    sh.getRange(ultima + 1, 1, 1, fila.length).setValues([fila]);

    // descuenta stock
    var shP = hoja_('Productos'), colStock = columnas_(shP).stock;
    if (colStock) r.items.forEach(function (i) {
      if (i.stock == null) return;
      var celda = shP.getRange(i.fila, colStock), actual = RolmezCore.num(celda.getValue());
      celda.setValue(Math.max(0, actual - i.cantidad));
    });
    SpreadsheetApp.flush();
    borrarCache_();
  } finally { lock.releaseLock(); }

  var resp = {
    ok: true, numero: numero, codigo: codigo, pago: r.pago, total: r.total, subtotal: r.subtotal, cupon: r.cupon, ajuste: r.ajuste, envio: r.envio,
    items: r.items.map(function (i) { return { nombre: i.nombre, variante: i.variante, cantidad: i.cantidad, total: i.total }; })
  };
  if (r.pago === 'transferencia') resp.transferencia = {
    banco: T(cfg.transferencia_banco), tipo: T(cfg.transferencia_tipo_cuenta), cuenta: T(cfg.transferencia_cuenta),
    titular: T(cfg.transferencia_titular), instrucciones: T(cfg.transferencia_instrucciones)
  };
  if (r.pago === 'efectivo') resp.efectivo = { texto: T(cfg.efectivo_instrucciones) };
  if (r.pago === 'mercadopago') {
    try { resp.mp = { url: mpCrearCobro_(numero, codigo, r.total, c, cfg, body.origen, token) }; }
    catch (err) { resp.mp = { error: 'No pudimos abrir Mercado Pago. Tu pedido quedó registrado: escribinos y lo resolvemos.' }; console.error(err); }
  }
  try { avisarPorEmail_(resp, body, cfg, direccion); } catch (err) { console.error(err); }
  return resp;
}

function buscarPedido_(numero) {
  var sh = hoja_('Pedidos'), col = columnas_(sh), ultima = sh.getLastRow();
  if (ultima < 2) return null;
  var nums = sh.getRange(2, col.pedido, ultima - 1, 1).getValues();
  for (var i = nums.length - 1; i >= 0; i--) if (String(nums[i][0]) === String(numero)) {
    var fila = i + 2, v = sh.getRange(fila, 1, 1, sh.getLastColumn()).getValues()[0], o = { fila: fila, sh: sh, col: col };
    for (var k in col) o[k] = v[col[k] - 1];
    return o;
  }
  return null;
}

function estadoPedido_(body) {
  var p = buscarPedido_(RolmezCore.txt(body.numero));
  if (!p || !body.codigo || String(p.codigo_interno) !== String(body.codigo)) return { ok: false, error: 'No encontramos ese pedido.' };
  if (p.pago === 'Mercado Pago' && p.estado_del_pago !== 'Aprobado' && mpToken_()) {
    try { mpSincronizar_(p.pedido); p = buscarPedido_(p.pedido); } catch (err) { console.error(err); }
  }
  return { ok: true, numero: p.pedido, estado: p.estado, estadoPago: p.estado_del_pago, total: p.total, pago: p.pago };
}

function suscribir_(body) {
  var email = RolmezCore.txt(body.email).toLowerCase();
  if (RolmezCore.txt(body.sitio_web)) return { ok: true };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 150) return { ok: false, error: 'Revisá tu email.' };
  var sh = hoja_('Suscriptores'), ultima = sh.getLastRow();
  if (ultima > 1 && sh.getRange(2, 2, ultima - 1, 1).getValues().some(function (f) { return String(f[0]).toLowerCase() === email; })) return { ok: true };
  sh.appendRow([new Date(), seguro_(email)]);
  return { ok: true };
}

/* ----------------------------- MERCADO PAGO ------------------------------ */
function mpApi_(metodo, ruta, token, datos) {
  var op = { method: metodo, headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (datos) { op.contentType = 'application/json'; op.payload = JSON.stringify(datos); }
  var res = UrlFetchApp.fetch('https://api.mercadopago.com' + ruta, op);
  var cod = res.getResponseCode();
  if (cod < 200 || cod > 299) throw new Error('Mercado Pago respondió ' + cod + ': ' + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText());
}

function mpCrearCobro_(numero, codigo, total, cliente, cfg, origen, token) {
  var sitio = RolmezCore.txt(cfg.url_tienda) || RolmezCore.txt(origen);
  if (!/^https?:\/\/[^\s]+$/.test(sitio)) sitio = '';
  var pref = {
    items: [{ id: numero, title: 'Pedido ' + numero + ' · ' + (RolmezCore.txt(cfg.nombre_tienda) || 'Rolmez'), quantity: 1, unit_price: Number(total), currency_id: RolmezCore.txt(cfg.moneda_codigo) || 'UYU' }],
    payer: { name: RolmezCore.txt(cliente.nombre).slice(0, 100), email: RolmezCore.txt(cliente.email) },
    external_reference: numero,
    statement_descriptor: (RolmezCore.txt(cfg.nombre_tienda) || 'ROLMEZ').toUpperCase().slice(0, 16)
  };
  if (sitio) {
    var vuelta = sitio.split('#')[0] + (sitio.indexOf('?') > -1 ? '&' : '?') + 'pedido=' + encodeURIComponent(numero) + '&c=' + codigo;
    pref.back_urls = { success: vuelta, pending: vuelta, failure: vuelta };
    if (/^https:/.test(sitio)) pref.auto_return = 'approved';
  }
  var api = '';
  try { api = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  if (/\/exec$/.test(api)) pref.notification_url = api + '?mp=1';
  var res = mpApi_('post', '/checkout/preferences', token, pref);
  return token.indexOf('TEST-') === 0 ? (res.sandbox_init_point || res.init_point) : res.init_point;
}

var MP_ESTADOS = { approved: 'Aprobado', authorized: 'Aprobado', pending: 'Pendiente', in_process: 'Pendiente', in_mediation: 'Pendiente', rejected: 'Rechazado', cancelled: 'Rechazado', refunded: 'Devuelto', charged_back: 'Devuelto' };

function mpAnotarPago_(pago) {
  if (!pago || !pago.external_reference) return;
  var p = buscarPedido_(pago.external_reference);
  if (!p) return;
  var estado = MP_ESTADOS[pago.status] || 'Pendiente';
  if (estado === 'Aprobado' && Number(pago.transaction_amount) + 1 < Number(p.total)) estado = 'Pendiente'; // pagó menos de lo que correspondía
  if (p.estado_del_pago === 'Aprobado' && estado !== 'Devuelto') return; // ya estaba aprobado
  var antes = p.estado_del_pago;
  p.sh.getRange(p.fila, p.col.estado_del_pago).setValue(estado);
  p.sh.getRange(p.fila, p.col.id_mercado_pago).setValue(String(pago.id));
  if (estado === 'Aprobado') {
    if (p.estado === 'Nuevo') p.sh.getRange(p.fila, p.col.estado).setValue('Confirmado');
    if (antes !== 'Aprobado') try {
      var cfg = RolmezCore.readConfig(hoja_('Configuración').getDataRange().getValues());
      MailApp.sendEmail(RolmezCore.txt(cfg.email_avisos) || Session.getEffectiveUser().getEmail(),
        '✅ Pago aprobado · Pedido ' + p.pedido, 'Mercado Pago aprobó el pago del pedido ' + p.pedido + ' (' + p.cliente + ') por ' + plata_(p.total, cfg) + '.');
    } catch (err) { console.error(err); }
  }
}

function mpSincronizar_(numero) {
  var res = mpApi_('get', '/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + encodeURIComponent(numero), mpToken_());
  var lista = res.results || [];
  var aprobado = lista.filter(function (x) { return x.status === 'approved'; })[0];
  if (aprobado || lista[0]) mpAnotarPago_(aprobado || lista[0]);
}

/* Mercado Pago avisa acá cada vez que cambia un pago. El dato se vuelve a pedir a Mercado Pago, así nadie puede falsificarlo. */
function avisoMercadoPago_(body, p) {
  var token = mpToken_();
  var tipo = body.type || body.topic || p.type || p.topic;
  var id = (body.data && body.data.id) || p['data.id'] || p.id;
  if (!token || tipo !== 'payment' || !/^\d+$/.test(String(id))) return { ok: true };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { mpAnotarPago_(mpApi_('get', '/v1/payments/' + id, token)); } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ------------------------------- EMAILS ---------------------------------- */
function esc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function avisarPorEmail_(resp, body, cfg, direccion) {
  var tienda = RolmezCore.txt(cfg.nombre_tienda) || 'Rolmez', c = body.cliente || {};
  var filas = resp.items.map(function (i) {
    return '<tr><td style="padding:8px 0;border-bottom:1px solid #f3e3ea">' + i.cantidad + ' × ' + esc_(i.nombre) + (i.variante ? '<br><span style="color:#8a7482;font-size:13px">' + esc_(i.variante) + '</span>' : '') +
      '</td><td style="padding:8px 0;border-bottom:1px solid #f3e3ea;text-align:right;white-space:nowrap">' + plata_(i.total, cfg) + '</td></tr>';
  }).join('');
  var linea = function (a, b, fuerte) { return '<tr><td style="padding:4px 0' + (fuerte ? ';font-weight:bold;font-size:17px' : '') + '">' + a + '</td><td style="padding:4px 0;text-align:right' + (fuerte ? ';font-weight:bold;font-size:17px' : '') + '">' + b + '</td></tr>'; };
  var totales = linea('Subtotal', plata_(resp.subtotal, cfg)) +
    (resp.cupon && resp.cupon.descuento ? linea('Cupón ' + esc_(resp.cupon.codigo), '− ' + plata_(resp.cupon.descuento, cfg)) : '') +
    (resp.ajuste ? linea(esc_(resp.ajuste.etiqueta), (resp.ajuste.monto < 0 ? '− ' : '+ ') + plata_(Math.abs(resp.ajuste.monto), cfg)) : '') +
    linea('Entrega: ' + esc_(resp.envio.nombre), resp.envio.costo ? plata_(resp.envio.costo, cfg) : 'Gratis') +
    linea('Total', plata_(resp.total, cfg), true);
  var pago = { transferencia: 'Transferencia bancaria', efectivo: 'Efectivo', mercadopago: 'Mercado Pago' }[resp.pago];
  var extra = '';
  if (resp.transferencia) extra = '<p style="background:#fff3f8;padding:14px 16px;border-radius:12px"><b>Datos para la transferencia</b><br>' +
    [resp.transferencia.banco, resp.transferencia.tipo, resp.transferencia.cuenta, resp.transferencia.titular].filter(String).map(esc_).join('<br>') +
    '<br><br>' + esc_(resp.transferencia.instrucciones) + '</p>';
  if (resp.efectivo) extra = '<p style="background:#fff3f8;padding:14px 16px;border-radius:12px">' + esc_(resp.efectivo.texto) + '</p>';
  var cuerpo = function (intro) {
    return '<div style="font-family:Helvetica,Arial,sans-serif;color:#3a2233;max-width:560px;margin:auto;padding:24px">' +
      '<h2 style="color:#b46490;margin:0 0 4px">' + esc_(tienda) + '</h2><p style="margin:0 0 18px">' + intro + '</p>' +
      '<table style="width:100%;border-collapse:collapse">' + filas + '</table><table style="width:100%;border-collapse:collapse;margin-top:10px">' + totales + '</table>' +
      '<p><b>Pago:</b> ' + pago + '</p>' + extra +
      '<p style="color:#8a7482;font-size:13px">' + esc_(c.nombre) + ' · ' + esc_(c.telefono) + ' · ' + esc_(c.email) + (direccion ? '<br>' + esc_(direccion) : '') + (RolmezCore.txt(body.notas) ? '<br>Notas: ' + esc_(body.notas) : '') + '</p></div>';
  };
  var dueno = RolmezCore.txt(cfg.email_avisos) || Session.getEffectiveUser().getEmail();
  if (dueno) MailApp.sendEmail({ to: dueno, replyTo: RolmezCore.txt(c.email), subject: '🛍️ Pedido nuevo ' + resp.numero + ' · ' + plata_(resp.total, cfg) + ' · ' + pago, htmlBody: cuerpo('Entró un pedido nuevo: <b>' + resp.numero + '</b>. Ya está anotado en la hoja Pedidos.') });
  if (RolmezCore.txt(c.email)) MailApp.sendEmail({ to: RolmezCore.txt(c.email), name: tienda, replyTo: RolmezCore.txt(cfg.email) || dueno, subject: '¡Recibimos tu pedido ' + resp.numero + '! · ' + tienda, htmlBody: cuerpo('¡Gracias por tu compra, ' + esc_(RolmezCore.txt(c.nombre).split(' ')[0]) + '! Este es el resumen de tu pedido <b>' + resp.numero + '</b>.') });
}


/* ======================= LÓGICA COMPARTIDA CON LA WEB ======================= */
/* ============================================================================
   Rolmez · lógica compartida
   Este archivo corre en DOS lugares:
     1) en la web (modo demo, cuando todavía no se conectó la planilla)
     2) dentro de Google Apps Script (se copia tal cual dentro de Codigo.gs)
   Por eso no usa nada del navegador ni de Google: solo datos de entrada y salida.
   ========================================================================== */
var RolmezCore = (function () {
  'use strict';

  /* ---------- utilidades ---------- */
  function norm(s) {
    return String(s == null ? '' : s).trim().toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  function slug(s) { return norm(s).replace(/_/g, '-'); }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function yes(v) {
    if (v === true) return true;
    var s = norm(v);
    return s === 'si' || s === 's' || s === 'true' || s === 'x' || s === '1' || s === 'yes' || s === 'verdadero';
  }
  /* vacío = activo (para que una fila nueva aparezca sin tener que marcar nada) */
  function on(v) { return txt(v) === '' ? true : yes(v); }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[^0-9,.\-]/g, '');
    if (!s) return 0;
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }
  function round(n) { return Math.round(n); }

  /* Convierte una hoja (matriz de valores) en una lista de objetos usando la fila 1 como claves */
  function toObjects(values) {
    if (!values || values.length < 2) return [];
    var keys = values[0].map(norm);
    var out = [];
    for (var r = 1; r < values.length; r++) {
      var row = values[r], o = {}, empty = true;
      for (var c = 0; c < keys.length; c++) {
        if (!keys[c]) continue;
        var v = row[c];
        if (v !== '' && v != null) empty = false;
        o[keys[c]] = v == null ? '' : v;
      }
      if (!empty) { o._fila = r + 1; out.push(o); }
    }
    return out;
  }

  function readConfig(values) {
    var cfg = {};
    (values || []).forEach(function (row) {
      var k = txt(row[0]);
      if (!/^[a-z][a-z0-9_]*$/i.test(k)) return; // títulos de sección, filas vacías
      if (norm(k) === 'clave') return;
      cfg[norm(k)] = row[1] == null ? '' : row[1];
    });
    return cfg;
  }

  /* Acepta enlaces de Google Drive ("compartir → cualquier persona con el enlace") */
  function imageUrl(u) {
    u = txt(u);
    if (!u) return '';
    var m = u.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/) ||
            (/(drive|docs)\.google\.com/.test(u) && u.match(/[?&]id=([\w-]{10,})/));
    if (m) return 'https://lh3.googleusercontent.com/d/' + m[1] + '=w1200';
    return u;
  }
  function imageList(v) {
    return txt(v).split(/[\n|]+|,\s+|,(?=https?:)/).map(imageUrl).filter(Boolean);
  }

  /* "Color: Rosa, Lila | Tamaño: A5, A4"  →  [{nombre:'Color', opciones:['Rosa','Lila']}, ...] */
  function parseVariants(v) {
    return txt(v).split(/[\n|]+/).map(function (part) {
      var i = part.indexOf(':');
      if (i < 1) return null;
      var ops = part.slice(i + 1).split(',').map(txt).filter(Boolean);
      return ops.length ? { nombre: txt(part.slice(0, i)), opciones: ops } : null;
    }).filter(Boolean);
  }

  function parseDate(v) {
    if (!v) return null;
    if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v) ? null : v;
    var s = txt(v), m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) return new Date(+(m[3].length === 2 ? '20' + m[3] : m[3]), +m[2] - 1, +m[1]);
    var d = new Date(s);
    return isNaN(d) ? null : d;
  }

  /* ---------- productos ---------- */
  function products(tables) {
    var seen = {};
    return toObjects(tables.productos).filter(function (p) {
      return txt(p.nombre) && on(p.activo);
    }).map(function (p) {
      var precio = num(p.precio), oferta = num(p.precio_oferta);
      var id = txt(p.id) || slug(p.nombre);
      while (seen[id]) id += '-2';
      seen[id] = true;
      var stock = txt(p.stock) === '' ? null : Math.max(0, Math.floor(num(p.stock)));
      return {
        id: id,
        slug: slug(p.nombre),
        nombre: txt(p.nombre),
        categoria: txt(p.categoria),
        precio: precio,
        oferta: oferta > 0 && oferta < precio ? oferta : null,
        descripcion: txt(p.descripcion),
        imagenes: imageList(p.imagenes),
        variantes: parseVariants(p.variantes),
        stock: stock,
        nuevo: yes(p.nuevo),
        destacado: yes(p.destacado),
        etiqueta: txt(p.etiqueta),
        _fila: p._fila
      };
    });
  }
  function finalPrice(p) { return p.oferta != null ? p.oferta : p.precio; }

  /* ---------- catálogo público (lo que ve la web) ---------- */
  var PRIVADAS = ['transferencia_banco', 'transferencia_titular', 'transferencia_cuenta', 'transferencia_tipo_cuenta', 'email_avisos'];

  function buildCatalog(tables, opts) {
    opts = opts || {};
    var cfgAll = readConfig(tables.configuracion), cfg = {};
    Object.keys(cfgAll).forEach(function (k) { if (PRIVADAS.indexOf(k) < 0) cfg[k] = cfgAll[k]; });

    var prods = products(tables).map(function (p) { var c = {}; for (var k in p) if (k !== '_fila') c[k] = p[k]; return c; });

    var cats = toObjects(tables.categorias).filter(function (c) { return txt(c.nombre) && on(c.activo); })
      .map(function (c) { return { nombre: txt(c.nombre), slug: slug(c.nombre), imagen: imageUrl(c.imagen), descripcion: txt(c.descripcion), orden: num(c.orden) }; });
    // categorías usadas en productos pero no cargadas en la hoja "Categorías"
    prods.forEach(function (p) {
      if (p.categoria && !cats.some(function (c) { return c.slug === slug(p.categoria); }))
        cats.push({ nombre: p.categoria, slug: slug(p.categoria), imagen: (p.imagenes[0] || ''), descripcion: '', orden: 999 });
    });
    cats.sort(function (a, b) { return a.orden - b.orden; });
    cats.forEach(function (c) { c.cantidad = prods.filter(function (p) { return slug(p.categoria) === c.slug; }).length; });

    var banners = toObjects(tables.banners).filter(function (b) { return on(b.activo) && (txt(b.titulo) || txt(b.imagen)); })
      .map(function (b) {
        return { tipo: norm(b.tipo) === 'promo' ? 'promo' : 'principal', etiqueta: txt(b.etiqueta), titulo: txt(b.titulo), texto: txt(b.texto),
          boton: txt(b.boton), enlace: txt(b.enlace), imagen: imageUrl(b.imagen), color: txt(b.color_de_fondo) };
      });

    var envios = shippingOptions(tables);
    var pagos = {};
    if (yes(cfgAll.transferencia_activa)) pagos.transferencia = { descuento: num(cfgAll.transferencia_descuento) };
    if (yes(cfgAll.efectivo_activo)) pagos.efectivo = { texto: txt(cfgAll.efectivo_instrucciones) };
    if (yes(cfgAll.mercadopago_activo) && opts.mercadopago !== false) pagos.mercadopago = { recargo: num(cfgAll.mercadopago_recargo) };

    return {
      config: cfg,
      productos: prods,
      categorias: cats,
      banners: banners,
      envios: envios,
      pagos: pagos,
      preguntas: toObjects(tables.preguntas).filter(function (q) { return txt(q.pregunta) && on(q.activo); })
        .map(function (q) { return { pregunta: txt(q.pregunta), respuesta: txt(q.respuesta) }; }),
      opiniones: toObjects(tables.opiniones).filter(function (o) { return txt(o.texto) && on(o.activo); })
        .map(function (o) { return { nombre: txt(o.nombre), texto: txt(o.texto), estrellas: Math.min(5, Math.max(1, num(o.estrellas) || 5)) }; }),
      paginas: toObjects(tables.paginas).filter(function (p) { return txt(p.titulo) && on(p.activo); })
        .map(function (p) { return { slug: slug(p.titulo), titulo: txt(p.titulo), contenido: txt(p.contenido) }; }),
      hayCupones: toObjects(tables.cupones).some(function (c) { return txt(c.codigo) && on(c.activo); })
    };
  }

  function shippingOptions(tables) {
    return toObjects(tables.envios).filter(function (e) { return txt(e.nombre) && on(e.activo); })
      .map(function (e) {
        return { id: slug(e.nombre), nombre: txt(e.nombre), descripcion: txt(e.descripcion), costo: Math.max(0, num(e.costo)),
          gratisDesde: Math.max(0, num(e.gratis_desde)), pideDireccion: yes(e.pide_direccion), permiteEfectivo: yes(e.permite_efectivo) };
      });
  }

  /* ---------- cupones ---------- */
  function findCoupon(tables, code, subtotal, now) {
    code = norm(code);
    if (!code) return { ok: false, error: 'Ingresá un código.' };
    var c = toObjects(tables.cupones).filter(function (x) { return norm(x.codigo) === code && on(x.activo); })[0];
    if (!c) return { ok: false, error: 'Ese cupón no existe o ya no está activo.' };
    var vence = parseDate(c.vence);
    if (vence) { vence = new Date(vence.getFullYear(), vence.getMonth(), vence.getDate(), 23, 59, 59); if ((now || new Date()) > vence) return { ok: false, error: 'Ese cupón ya venció.' }; }
    var min = num(c.compra_minima);
    if (min > 0 && subtotal < min) return { ok: false, error: 'Este cupón aplica en compras desde $ ' + min + '.' };
    var tipo = norm(c.tipo), valor = num(c.valor), desc = 0, envioGratis = false;
    if (tipo.indexOf('envio') > -1) envioGratis = true;
    else if (tipo.indexOf('fijo') > -1 || tipo.indexOf('monto') > -1) desc = Math.min(subtotal, valor);
    else desc = round(subtotal * Math.min(100, Math.max(0, valor)) / 100);
    return { ok: true, codigo: txt(c.codigo).toUpperCase(), descuento: desc, envioGratis: envioGratis,
      detalle: envioGratis ? 'Envío gratis' : (tipo.indexOf('fijo') > -1 || tipo.indexOf('monto') > -1 ? '$ ' + valor + ' de descuento' : valor + '% de descuento') };
  }

  /* ---------- cálculo del pedido (siempre se recalcula con los precios de la planilla) ---------- */
  function computeOrder(tables, payload, now) {
    payload = payload || {};
    var cfg = readConfig(tables.configuracion);
    var prods = products(tables), byId = {};
    prods.forEach(function (p) { byId[p.id] = p; });

    var items = [], subtotal = 0, pedidas = {};
    var lista = Array.isArray(payload.items) ? payload.items : [];
    if (!lista.length) return fail('Tu carrito está vacío.');
    for (var i = 0; i < lista.length; i++) {
      var it = lista[i] || {}, p = byId[txt(it.id)];
      var cant = Math.floor(num(it.cantidad));
      if (!p) return fail('Uno de los productos de tu carrito ya no está disponible. Actualizá la página y volvé a intentar.');
      if (cant < 1 || cant > 999) return fail('Cantidad inválida para "' + p.nombre + '".');
      pedidas[p.id] = (pedidas[p.id] || 0) + cant;
      if (p.stock != null && pedidas[p.id] > p.stock)
        return fail(p.stock === 0 ? '"' + p.nombre + '" se agotó.' : 'Solo quedan ' + p.stock + ' unidades de "' + p.nombre + '".');
      var elegidas = [];
      for (var v = 0; v < p.variantes.length; v++) {
        var vr = p.variantes[v], op = txt((it.variantes || {})[vr.nombre]);
        if (vr.opciones.indexOf(op) < 0) return fail('Elegí ' + vr.nombre.toLowerCase() + ' para "' + p.nombre + '".');
        elegidas.push(vr.nombre + ': ' + op);
      }
      var precio = finalPrice(p);
      items.push({ id: p.id, nombre: p.nombre, variante: elegidas.join(' · '), cantidad: cant, precio: precio, total: precio * cant, fila: p._fila, stock: p.stock });
      subtotal += precio * cant;
    }

    var minimo = num(cfg.pedido_minimo);
    if (minimo > 0 && subtotal < minimo) return fail('El pedido mínimo es de $ ' + minimo + '.');

    var cupon = null;
    if (txt(payload.cupon)) {
      var c = findCoupon(tables, payload.cupon, subtotal, now);
      if (!c.ok) return fail(c.error);
      cupon = c;
    }
    var base = subtotal - (cupon ? cupon.descuento : 0);

    var envios = shippingOptions(tables);
    var envio = envios.filter(function (e) { return e.id === txt((payload.envio || {}).id); })[0];
    if (!envio) return fail('Elegí cómo querés recibir tu pedido.');
    var costoEnvio = envio.costo;
    if ((cupon && cupon.envioGratis) || (envio.gratisDesde > 0 && base >= envio.gratisDesde)) costoEnvio = 0;

    var pago = norm(payload.pago), ajuste = null;
    if (pago === 'transferencia' && yes(cfg.transferencia_activa)) {
      var d = num(cfg.transferencia_descuento);
      if (d > 0) ajuste = { etiqueta: d + '% OFF por transferencia', monto: -round(base * d / 100) };
    } else if (pago === 'efectivo' && yes(cfg.efectivo_activo)) {
      if (!envio.permiteEfectivo) return fail('El pago en efectivo no está disponible para "' + envio.nombre + '".');
    } else if (pago === 'mercadopago' && yes(cfg.mercadopago_activo)) {
      var r = num(cfg.mercadopago_recargo);
      if (r > 0) ajuste = { etiqueta: 'Recargo Mercado Pago (' + r + '%)', monto: round(base * r / 100) };
    } else return fail('Elegí un medio de pago.');

    var total = base + (ajuste ? ajuste.monto : 0) + costoEnvio;
    return {
      ok: true, items: items, subtotal: subtotal,
      cupon: cupon ? { codigo: cupon.codigo, descuento: cupon.descuento, detalle: cupon.detalle, envioGratis: cupon.envioGratis } : null,
      ajuste: ajuste,
      envio: { id: envio.id, nombre: envio.nombre, costo: costoEnvio, pideDireccion: envio.pideDireccion },
      pago: pago, total: Math.max(0, total)
    };
    function fail(msg) { return { ok: false, error: msg }; }
  }

  /* ---------- validación de los datos del cliente ---------- */
  function validateCustomer(payload, order) {
    var c = payload.cliente || {}, e = payload.envio || {};
    if (txt(c.nombre).length < 3) return 'Decinos tu nombre y apellido.';
    if (txt(c.telefono).replace(/\D/g, '').length < 8) return 'Revisá tu número de teléfono.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(txt(c.email))) return 'Revisá tu email.';
    if (order.envio.pideDireccion) {
      if (txt(e.direccion).length < 4) return 'Falta la dirección de entrega.';
      if (!txt(e.ciudad)) return 'Falta la ciudad o localidad.';
      if (!txt(e.departamento)) return 'Elegí el departamento.';
    }
    return '';
  }

  return {
    norm: norm, slug: slug, txt: txt, yes: yes, on: on, num: num, toObjects: toObjects, readConfig: readConfig,
    imageUrl: imageUrl, products: products, finalPrice: finalPrice, buildCatalog: buildCatalog,
    findCoupon: findCoupon, computeOrder: computeOrder, validateCustomer: validateCustomer
  };
})();

/* ======================= CONTENIDO INICIAL DE LAS HOJAS ======================= */
var SEED = [{"nombre":"Configuración","encabezados":["Clave","Valor","¿Para qué sirve?"],"anchos":[230,420,520],"filas":[["▸ MARCA","",""],["nombre_tienda","Rolmez","Nombre de la tienda. Aparece en la pestaña del navegador y en los mensajes."],["eslogan","Cositas lindas para alegrar tus días","Frase corta que acompaña a la marca."],["descripcion","Papelería, deco y regalos con mucho amor. Envíos a todo el Uruguay.","Texto que muestra Google y WhatsApp al compartir el enlace."],["logo_url","","Opcional. Enlace a otro logo (PNG/SVG). Vacío = logo de Rolmez."],["▸ COLORES Y LETRAS","",""],["color_principal","#B46490","Color de botones, precios y detalles."],["color_secundario","#FFB1CE","Color de acento (rosa claro)."],["color_fondo","#FFF9FB","Color de fondo de la web."],["color_texto","#3A2233","Color de los textos."],["fuente_titulos","Playfair Display","Cualquier fuente de Google Fonts (escribir el nombre exacto)."],["fuente_textos","Outfit","Cualquier fuente de Google Fonts (escribir el nombre exacto)."],["▸ CONTACTO","",""],["whatsapp","59899000000","Número con código de país, sin + ni espacios. Ej: 59899123456"],["email","hola@rolmez.uy","Email de contacto que se muestra en la web."],["instagram","rolmez","Usuario de Instagram, sin @. Vacío = no se muestra."],["facebook","","Enlace a la página de Facebook. Vacío = no se muestra."],["tiktok","","Usuario de TikTok, sin @. Vacío = no se muestra."],["direccion","Montevideo, Uruguay","Dirección o zona. Vacío = no se muestra."],["horario","Lunes a viernes de 10 a 18 h","Horario de atención."],["▸ BARRA DE ANUNCIOS (arriba de todo)","",""],["anuncios","Envíos a todo el Uruguay 🚚 | 10% OFF pagando por transferencia 💸 | Envío gratis en compras desde $ 2.500 ✨","Mensajes separados por  |  . Vacío = no se muestra la barra."],["▸ BENEFICIOS (tira debajo del banner)","",""],["beneficio_1","Envíos a todo el país | Recibí tu pedido en 24 a 72 h","Formato:  Título | Texto"],["beneficio_2","Pagá como quieras | Transferencia, efectivo o Mercado Pago","Formato:  Título | Texto"],["beneficio_3","Compra segura | Te acompañamos en todo el proceso","Formato:  Título | Texto"],["beneficio_4","Hecho con amor | Cada pedido se prepara a mano","Formato:  Título | Texto"],["▸ PÁGINA DE INICIO","",""],["titulo_categorias","Encontrá lo tuyo","Título de la sección de categorías."],["titulo_novedades","Recién llegados","Título de la sección de productos marcados como \"Nuevo\"."],["titulo_destacados","Los favoritos de Rolmez","Título de la sección de productos marcados como \"Destacado\"."],["titulo_sale","Oportunidades imperdibles","Título de la sección de productos con precio de oferta."],["nosotros_titulo","Un poquito de nuestra historia","Título del bloque \"Nosotros\"."],["nosotros_texto","Rolmez nació de las ganas de llenar de color los días comunes. Elegimos y diseñamos cada producto pensando en esos pequeños detalles que te sacan una sonrisa: el cuaderno que da ganas de estrenar, la taza del primer café, el regalo que no se olvida.\n\nSomos un emprendimiento uruguayo y cada pedido lo preparamos a mano, con mucho amor.","Texto del bloque \"Nosotros\". Dejá una línea en blanco para separar párrafos."],["nosotros_imagen","assets/demo/nosotros.svg","Enlace a la foto del bloque \"Nosotros\"."],["newsletter_titulo","¿Te avisamos cuando llegue algo nuevo?","Título del bloque para suscribirse."],["newsletter_texto","Dejanos tu email y enterate antes que nadie de lanzamientos y descuentos.","Texto del bloque para suscribirse. Los emails se guardan en la hoja \"Suscriptores\"."],["▸ MEDIOS DE PAGO","",""],["transferencia_activa","SI","SI / NO. Mostrar \"Transferencia bancaria\" como medio de pago."],["transferencia_descuento",10,"Porcentaje de descuento por pagar con transferencia. 0 = sin descuento."],["transferencia_banco","COMPLETAR · Banco","Solo se le muestra a quien termina un pedido."],["transferencia_tipo_cuenta","COMPLETAR · Caja de ahorro en pesos","Solo se le muestra a quien termina un pedido."],["transferencia_cuenta","COMPLETAR · Número de cuenta","Solo se le muestra a quien termina un pedido."],["transferencia_titular","COMPLETAR · Nombre del titular","Solo se le muestra a quien termina un pedido."],["transferencia_instrucciones","Hacé la transferencia por el total y envianos el comprobante por WhatsApp indicando tu número de pedido. Reservamos tu compra por 48 h.","Texto que ve el cliente al terminar un pedido con transferencia."],["efectivo_activo","SI","SI / NO. Mostrar \"Efectivo\" (solo en las entregas que lo permiten, ver hoja \"Envíos\")."],["efectivo_instrucciones","Pagás en efectivo al recibir o retirar tu pedido. Te escribimos por WhatsApp para coordinar.","Texto que ve el cliente al elegir efectivo."],["mercadopago_activo","SI","SI / NO. Además hay que conectar la cuenta desde el menú  🛍️ Rolmez → Conectar Mercado Pago."],["mercadopago_recargo",0,"Porcentaje de recargo por pagar con Mercado Pago. 0 = sin recargo."],["▸ PEDIDOS","",""],["email_avisos","","Email donde llega el aviso de cada pedido nuevo. Vacío = el email dueño de la planilla."],["url_tienda","","Dirección de la web publicada (ej: https://rolmez.uy). Mercado Pago vuelve acá después del pago."],["pedido_minimo",0,"Monto mínimo de compra. 0 = sin mínimo."],["moneda_simbolo","$","Símbolo que se muestra junto a los precios."],["moneda_codigo","UYU","Código de moneda para Mercado Pago (UYU = pesos uruguayos)."]]},{"nombre":"Productos","encabezados":["ID","Nombre","Categoría","Precio","Precio oferta","Descripción","Imágenes","Variantes","Stock","Nuevo","Destacado","Etiqueta","Activo"],"anchos":[90,260,170,90,110,380,320,240,70,80,100,130,80],"siNo":["Nuevo","Destacado","Activo"],"lista":{"Categoría":"Categorías"},"notas":{"ID":"Código único del producto (no repetir ni cambiar una vez publicado).","Precio oferta":"Opcional. Si es menor al precio, el producto aparece en SALE con el precio anterior tachado.","Imágenes":"Uno o más enlaces de imagen, uno por línea (Alt+Enter) o separados por  |  . Sirven enlaces de Google Drive compartidos como \"cualquier persona con el enlace\".","Variantes":"Opcional. Formato:  Color: Rosa, Lila | Tamaño: A5, A4","Stock":"Vacío = sin límite. Con número, se descuenta solo con cada pedido y al llegar a 0 aparece \"Agotado\".","Etiqueta":"Opcional. Texto corto sobre la foto. Ej: Edición limitada","Activo":"NO = oculta el producto sin borrarlo."},"filas":[["C01","Cuaderno Lunares Rosa A5","Cuadernos",690,"","Cuaderno espiralado tamaño A5 con tapa dura plastificada y 120 hojas de 90 g.\n\nIdeal para la facu, el trabajo o tu journal de todos los días.","assets/demo/cuaderno-rosa.svg\nassets/demo/cuaderno-lila.svg","Interior: Rayado, Liso, Punteado",14,"SI","SI","","SI"],["C02","Cuaderno Lunares Lila A5","Cuadernos",690,"","Cuaderno espiralado tamaño A5 con tapa dura plastificada y 120 hojas de 90 g.","assets/demo/cuaderno-lila.svg","Interior: Rayado, Liso, Punteado",9,"","","","SI"],["C03","Cuaderno Lunares Menta A4","Cuadernos",890,760,"Cuaderno espiralado tamaño A4, tapa dura y 150 hojas rayadas con margen.","assets/demo/cuaderno-menta.svg","Interior: Rayado, Cuadriculado",6,"","","","SI"],["L01","Libreta Flor Durazno","Libretas & Planners",450,"","Libreta de bolsillo con elástico, marcapáginas de cinta y 80 hojas lisas.","assets/demo/libreta-durazno.svg","",20,"SI","","","SI"],["L02","Libreta Flor Malva","Libretas & Planners",450,"","Libreta de bolsillo con elástico, marcapáginas de cinta y 80 hojas lisas.","assets/demo/libreta-malva.svg","",11,"","SI","","SI"],["P01","Planner Semanal Rosa","Libretas & Planners",590,"","Block semanal de 52 hojas para organizar tu semana, tus pendientes y tus hábitos. Sin fechas: lo empezás cuando quieras.","assets/demo/planner-semanal.svg","",18,"","SI","Más vendido","SI"],["P02","Planner Diario Lila","Libretas & Planners",590,490,"Block diario de 60 hojas con espacio para prioridades, agenda por hora y notas.","assets/demo/planner-diario.svg","",7,"","","","SI"],["K01","Cartuchera Nube Rosa","Cartucheras",520,"","Cartuchera acolchada con cierre metálico y dije de corazón. Entra todo lo que necesitás.","assets/demo/cartuchera-rosa.svg","",10,"SI","SI","","SI"],["K02","Cartuchera Nube Celeste","Cartucheras",520,"","Cartuchera acolchada con cierre metálico y dije de corazón.","assets/demo/cartuchera-celeste.svg","",8,"","","","SI"],["K03","Cartuchera Nube Manteca","Cartucheras",520,420,"Cartuchera acolchada con cierre metálico y dije de corazón.","assets/demo/cartuchera-manteca.svg","",3,"","","Últimas unidades","SI"],["E01","Resaltadores Pastel x3","Escritura",290,"","Set de 3 resaltadores en tonos pastel con punta biselada. No traspasan la hoja.","assets/demo/resaltadores-pastel.svg","",30,"","SI","","SI"],["E02","Resaltadores Candy x3","Escritura",290,240,"Set de 3 resaltadores en tonos cálidos con punta biselada.","assets/demo/resaltadores-candy.svg","",15,"","","","SI"],["E03","Lapiceras Corazón x3","Escritura",260,"","Set de 3 lapiceras de tinta gel negra, trazo 0.5 mm, con capuchón de corazón.","assets/demo/lapiceras-corazon.svg","",25,"SI","","","SI"],["E04","Lapiceras Gel Brisa x3","Escritura",260,"","Set de 3 lapiceras de tinta gel, trazo suave de 0.5 mm.","assets/demo/lapiceras-gel.svg","",0,"","","","SI"],["D01","Plancha de Stickers Love","Deco & Accesorios",150,"","Plancha de 14 stickers troquelados, resistentes al agua. Para tu compu, tu botella o tu agenda.","assets/demo/stickers-love.svg","","","SI","","","SI"],["D02","Plancha de Stickers Flores","Deco & Accesorios",150,"","Plancha de 14 stickers troquelados, resistentes al agua.","assets/demo/stickers-flores.svg","","","","","","SI"],["D03","Washi Tapes Pastel x3","Deco & Accesorios",320,"","Set de 3 cintas decorativas de papel de arroz. Se despegan sin dejar marca.","assets/demo/washi-pastel.svg","",12,"","SI","","SI"],["D04","Portalápices Corazón","Deco & Accesorios",480,"","Portalápices de cerámica esmaltada para ordenar tu escritorio con onda.","assets/demo/portalapices-lila.svg","",6,"","","","SI"],["D05","Lámina Atardecer 30x40","Deco & Accesorios",750,"","Lámina decorativa impresa en papel ilustración de 250 g. Se entrega sin marco.","assets/demo/lamina-atardecer.svg","Tamaño: 30x40, 40x50","","","","","SI"],["D06","Vela Aromática Vainilla","Deco & Accesorios",620,"","Vela de cera de soja en frasco de vidrio, aroma vainilla y coco. 30 horas de duración.","assets/demo/vela-vainilla.svg","",9,"SI","SI","Edición limitada","SI"],["T01","Taza Corazón Rosa","Tazas & Botellas",540,"","Taza de cerámica de 350 ml. Apta para microondas y lavavajillas.","assets/demo/taza-corazon.svg","",12,"","SI","","SI"],["T02","Taza Corazón Malva","Tazas & Botellas",540,460,"Taza de cerámica de 350 ml. Apta para microondas y lavavajillas.","assets/demo/taza-malva.svg","",5,"","","","SI"],["T03","Botella Térmica Menta","Tazas & Botellas",1190,"","Botella de acero inoxidable de 500 ml. Mantiene frío 24 h y caliente 12 h.","assets/demo/botella-menta.svg\nassets/demo/botella-durazno.svg","Color: Menta, Durazno",8,"SI","","","SI"],["T04","Tote Bag Corazón","Deco & Accesorios",680,"","Bolsa de lienzo resistente con estampa de corazón. 38 x 42 cm.","assets/demo/tote-rosa.svg","",10,"","SI","","SI"]]},{"nombre":"Categorías","encabezados":["Nombre","Imagen","Descripción","Orden","Activo"],"anchos":[220,320,420,80,80],"siNo":["Activo"],"notas":{"Nombre":"Tiene que estar escrito igual que en la columna \"Categoría\" de la hoja Productos.","Orden":"Número para ordenar: 1 aparece primero."},"filas":[["Cuadernos","assets/demo/cuaderno-rosa.svg","Para la facu, el trabajo o tu journal.",1,"SI"],["Libretas & Planners","assets/demo/planner-semanal.svg","Organizá tu semana con onda.",2,"SI"],["Cartucheras","assets/demo/cartuchera-celeste.svg","Todo en su lugar, siempre con vos.",3,"SI"],["Escritura","assets/demo/resaltadores-pastel.svg","Lapiceras, resaltadores y más.",4,"SI"],["Tazas & Botellas","assets/demo/taza-corazon.svg","Para el mate, el café y el agua.",5,"SI"],["Deco & Accesorios","assets/demo/vela-vainilla.svg","Detalles que cambian todo.",6,"SI"]]},{"nombre":"Banners","encabezados":["Tipo","Etiqueta","Título","Texto","Botón","Enlace","Imagen","Color de fondo","Activo"],"anchos":[110,170,300,380,150,220,320,130,80],"siNo":["Activo"],"opciones":{"Tipo":["Principal","Promo"]},"notas":{"Tipo":"Principal = banner grande que rota arriba.  Promo = los bloques del medio de la página (ideal 3).","Título":"Poné una palabra entre *asteriscos* para destacarla en cursiva y color.","Enlace":"A dónde lleva el botón. Ejemplos:  tienda  ·  sale  ·  novedades  ·  el nombre de una categoría  ·  un enlace completo https://…","Color de fondo":"Opcional. Código de color, ej: #FFE3EE"},"filas":[["Principal","Nueva colección","Cositas lindas para *alegrar* tus días","Papelería, deco y regalos pensados para que organizarte sea un mimo.","Ver la tienda","tienda","assets/demo/hero-1.svg","#FFE3EE","SI"],["Principal","Vuelta a clases","Todo para un escritorio *soñado*","Cuadernos, cartucheras y resaltadores en los colores más lindos.","Ver cuadernos","Cuadernos","assets/demo/hero-2.svg","#EBE3FA","SI"],["Principal","Para regalar","Regalos que se *recuerdan* siempre","Tazas, velas y detalles para sorprender a quien más querés.","Ver novedades","novedades","assets/demo/hero-3.svg","#FFE8D9","SI"],["Promo","Escritorio","Ordená con onda","","Ver más","Deco & Accesorios","assets/demo/promo-escritorio.svg","#DDF3EA","SI"],["Promo","Regalos","Mimos para regalar","","Ver más","Tazas & Botellas","assets/demo/promo-regalos.svg","#F1DCE8","SI"],["Promo","Hasta 20% OFF","Sale de temporada","","Ver ofertas","sale","assets/demo/promo-clases.svg","#DDEEFB","SI"]]},{"nombre":"Envíos","encabezados":["Nombre","Descripción","Costo","Gratis desde","Pide dirección","Permite efectivo","Activo"],"anchos":[260,420,90,120,130,140,80],"siNo":["Pide dirección","Permite efectivo","Activo"],"notas":{"Gratis desde":"Si la compra llega a este monto, este envío sale gratis. Vacío o 0 = nunca es gratis.","Pide dirección":"SI = el cliente tiene que completar dirección, ciudad y departamento.","Permite efectivo":"SI = con esta forma de entrega se puede pagar en efectivo."},"filas":[["Retiro en Montevideo","Coordinamos día y horario por WhatsApp.",0,"","NO","SI","SI"],["Envío en Montevideo","Cadetería a domicilio. Llega en 24 a 48 h hábiles.",190,2500,"SI","SI","SI"],["Envío al interior","Por agencia (DAC). Llega en 48 a 72 h hábiles.",260,2500,"SI","NO","SI"]]},{"nombre":"Cupones","encabezados":["Código","Tipo","Valor","Compra mínima","Vence","Activo"],"anchos":[170,150,90,130,120,80],"siNo":["Activo"],"opciones":{"Tipo":["Porcentaje","Monto fijo","Envío gratis"]},"notas":{"Valor":"Porcentaje: 10 = 10%.  Monto fijo: 200 = $ 200.  Envío gratis: dejar vacío.","Vence":"Opcional. Fecha hasta la que sirve el cupón (día/mes/año)."},"filas":[["HOLAROLMEZ","Porcentaje",10,"","","SI"],["ENVIOGRATIS","Envío gratis","",1500,"","SI"]]},{"nombre":"Preguntas","encabezados":["Pregunta","Respuesta","Activo"],"anchos":[360,640,80],"siNo":["Activo"],"filas":[["¿Hacen envíos a todo el país?","Sí. En Montevideo enviamos por cadetería y al interior por agencia. El costo se calcula al finalizar la compra.","SI"],["¿Cuáles son los medios de pago?","Podés pagar por transferencia bancaria, en efectivo al retirar o recibir (según la zona) y con Mercado Pago (tarjetas de crédito, débito y redes de cobranza).","SI"],["¿Cuánto demora mi pedido?","Preparamos los pedidos en 24 a 48 h hábiles una vez confirmado el pago. Después depende del envío que elijas.","SI"],["¿Puedo cambiar un producto?","Sí, tenés 15 días para hacer el cambio. El producto tiene que estar sin uso y en su empaque original. Escribinos por WhatsApp y lo coordinamos.","SI"],["¿Hacen ventas por mayor o regalos empresariales?","Sí. Escribinos por WhatsApp contándonos qué necesitás y te pasamos una propuesta.","SI"]]},{"nombre":"Opiniones","encabezados":["Nombre","Texto","Estrellas","Activo"],"anchos":[200,620,100,80],"siNo":["Activo"],"filas":[["Cliente de ejemplo 1","Texto de ejemplo: reemplazá estas opiniones por las de tus clientas reales.",5,"SI"],["Cliente de ejemplo 2","Texto de ejemplo: podés copiar acá los mensajes lindos que te dejan en Instagram.",5,"SI"],["Cliente de ejemplo 3","Texto de ejemplo: si borrás todas las filas, esta sección desaparece de la web.",5,"SI"]]},{"nombre":"Páginas","encabezados":["Título","Contenido","Activo"],"anchos":[240,760,80],"siNo":["Activo"],"notas":{"Contenido":"Texto de la página. Línea en blanco = nuevo párrafo.  \"## \" al inicio = subtítulo.  \"- \" al inicio = ítem de lista."},"filas":[["Envíos y cambios","## Envíos\nDespachamos los pedidos en 24 a 48 h hábiles una vez confirmado el pago.\n\n- Montevideo: cadetería a domicilio.\n- Interior: agencia, con retiro en sucursal o entrega a domicilio.\n- Retiro: coordinamos día y horario por WhatsApp.\n\n## Cambios\nTenés 15 días desde que recibís tu pedido para cambiarlo. El producto debe estar sin uso y en su empaque original.","SI"],["Términos y condiciones","TEXTO DE EJEMPLO. Reemplazá este contenido por los términos y condiciones de tu tienda.\n\n## Precios\nTodos los precios están expresados en pesos uruguayos e incluyen IVA.\n\n## Pedidos\nEl pedido se confirma una vez acreditado el pago.","SI"]]},{"nombre":"Pedidos","automatica":true,"encabezados":["Pedido","Fecha","Estado","Cliente","Teléfono","Email","Productos","Subtotal","Descuentos","Envío","Total","Pago","Estado del pago","Entrega","Dirección","Notas","Cupón","ID Mercado Pago","Código interno"],"anchos":[90,140,120,180,120,200,380,90,100,80,100,130,130,180,280,220,110,140,120],"opciones":{"Estado":["Nuevo","Confirmado","Preparando","Enviado","Entregado","Cancelado"],"Estado del pago":["Pendiente","Aprobado","Rechazado","Devuelto"]},"notas":{"Pedido":"Esta hoja se completa sola con cada compra. Podés cambiar \"Estado\" y \"Estado del pago\" a mano.","Código interno":"No borrar: lo usa la web para mostrarle el pedido al cliente."},"filas":[]},{"nombre":"Suscriptores","automatica":true,"encabezados":["Fecha","Email"],"anchos":[160,300],"filas":[]}];
