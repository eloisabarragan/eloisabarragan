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
