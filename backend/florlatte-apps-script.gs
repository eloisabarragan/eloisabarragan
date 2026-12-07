/**
 * FlorLatte — panel y "servidor" de la tienda, dentro de Google Sheets.
 *
 * Qué hace:
 *  - Hoja "Productos": la tienda muestra lo que hay acá (agregar, sacar, precios, stock y fotos).
 *  - Hoja "Pedidos": cada compra queda registrada con los datos del cliente y el estado del pago.
 *  - Hoja "Envios": zonas de envío y su precio (se suma al total que se cobra).
 *  - Hojas "Portada", "Textos", "Preguntas", "Suscripciones", "Arma tu ramo", "Tamaños", "Extras", "Ocasiones" y "Destacados": lo que se ve en
 *    esas partes de la web (flores con precio y colores, tamaños, extras de regalo, etc.).
 *  - Crea el pago en Mercado Pago (Checkout Pro) con el precio calculado acá, nunca el del navegador.
 *  - Cuando Mercado Pago aprueba un pago: descuenta el stock y manda un email a la florería
 *    y otro al cliente. Se procesa una sola vez aunque el aviso llegue repetido.
 *
 * Instalación: ver CONFIGURAR-TIENDA.md.
 */

const HOJA_PRODUCTOS = 'Productos';
const HOJA_PEDIDOS = 'Pedidos';
const HOJA_ENVIOS = 'Envios';
const COL_ENVIOS = ['zona', 'barrios', 'precio', 'activo'];
const HOJA_RAMO = 'Arma tu ramo', HOJA_TAMANOS = 'Tamaños', HOJA_EXTRAS = 'Extras', HOJA_OCASIONES = 'Ocasiones', HOJA_DESTACADOS = 'Destacados';
const COL_RAMO = ['flor', 'precio', 'colores', 'activo'];
const COL_TAMANOS = ['tamaño', 'detalle', 'aumento %', 'activo'];
const COL_EXTRAS = ['extra', 'precio', 'activo'];
const COL_OCASIONES = ['ocasion', 'foto', 'activo'];
const COL_DESTACADOS = ['titulo', 'texto', 'activo'];
const HOJA_PORTADA = 'Portada', COL_PORTADA = ['dato', 'valor'];
const HOJA_TEXTOS = 'Textos', HOJA_PREGUNTAS = 'Preguntas', HOJA_SUSCRIPCIONES = 'Suscripciones';
const HOJA_TODOS = 'Todos los textos', COL_TODOS = ['texto original', 'texto nuevo', 'en inglés', 'en portugués'];
const HOJA_SECCIONES = 'Secciones', COL_SECCIONES = ['sección', 'mostrar'];
const HOJA_AJUSTES = 'Ajustes';
const HOJA_RESENAS = 'Reseñas', COL_RESENAS = ['nombre', 'texto', 'producto', 'estrellas', 'activo'];
const HOJA_CUPONES = 'Cupones', COL_CUPONES = ['código', 'tipo', 'valor', 'activo'];
const HOJA_NEWSLETTER = 'Newsletter', COL_NEWSLETTER = ['email', 'fecha'];
const HOJA_SIGNIFICADOS = 'Significados', COL_SIGNIFICADOS = ['flor', 'color', 'significado', 'activo'];
const HOJA_PAPELES = 'Papeles', COL_PAPELES = ['papel', 'color', 'activo'];
const COL_PREGUNTAS = ['pregunta', 'respuesta', 'activo'];
const COL_SUSCRIPCIONES = ['plan', 'frecuencia', 'precio', 'incluye', 'destacado', 'activo'];
const COL_PRODUCTOS = ['id', 'nombre', 'categoria', 'precio', 'precio_anterior', 'stock', 'activo', 'descripcion', 'composicion', 'ocasiones', 'color', 'etiqueta', 'entrega_hoy', 'foto', 'orden', 'video'];
const COL_PEDIDOS = ['id', 'fecha', 'estado', 'pago', 'total', 'cliente', 'email', 'telefono', 'destinatario', 'tel_destinatario', 'tipo_entrega', 'fecha_entrega', 'franja', 'direccion', 'barrio', 'indicaciones', 'dedicatoria', 'firma', 'anonimo', 'productos', 'subtotal', 'descuento', 'cupon', 'envio', 'mp_pago_id', 'actualizado', 'items_json'];
const NOMBRE_TIENDA = 'FlorLatte';
const MP_API = 'https://api.mercadopago.com';
const PAYPAL_API = { live: 'https://api-m.paypal.com', prueba: 'https://api-m.sandbox.paypal.com' };
const PAYPAL_WEB = 'https://www.paypal.com/cgi-bin/webscr';
const PAYPAL_IPN = 'https://ipnpb.paypal.com/cgi-bin/webscr';

/* ---------------- Menú e instalación ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('FlorLatte')
    .addItem('Cargar token de Mercado Pago', 'cargarTokenMP')
    .addItem('Tipo de cambio de PayPal', 'cargarCambioPayPal')
    .addItem('Ver configuración', 'verConfiguracion')
    .addItem('Enviar email de prueba', 'emailDePrueba')
    .addItem('Quitar textos y condiciones de ejemplo', 'quitarEjemplos')
    .addSeparator()
    .addItem('Instalar o reparar hojas', 'instalar')
    .addToUi();
}

function instalar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('EMAIL_AVISOS')) props.setProperty('EMAIL_AVISOS', Session.getEffectiveUser().getEmail());

  let prod = ss.getSheetByName(HOJA_PRODUCTOS);
  if (!prod) prod = ss.insertSheet(HOJA_PRODUCTOS);
  if (prod.getLastRow() === 0) {
    prod.appendRow(COL_PRODUCTOS);
    if (SEMILLA.length) prod.getRange(2, 1, SEMILLA.length, SEMILLA[0].length).setValues(SEMILLA);
  }
  // Planillas que ya existían: se agregan al final las columnas nuevas (ej. "video") sin tocar nada más
  const cabProd = prod.getRange(1, 1, 1, Math.max(1, prod.getLastColumn())).getValues()[0].map(function (c) { return String(c).trim().toLowerCase(); });
  COL_PRODUCTOS.forEach(function (k) { if (cabProd.indexOf(k) < 0) { cabProd.push(k); prod.getRange(1, cabProd.length).setValue(k); } });
  formatear(prod, cabProd.length);
  const siNo = SpreadsheetApp.newDataValidation().requireValueInList(['sí', 'no'], true).setAllowInvalid(false).build();
  prod.getRange(2, COL_PRODUCTOS.indexOf('activo') + 1, 500, 1).setDataValidation(siNo);
  prod.getRange(2, COL_PRODUCTOS.indexOf('entrega_hoy') + 1, 500, 1).setDataValidation(siNo);

  let ped = ss.getSheetByName(HOJA_PEDIDOS);
  if (!ped) ped = ss.insertSheet(HOJA_PEDIDOS);
  if (ped.getLastRow() === 0) ped.appendRow(COL_PEDIDOS);
  formatear(ped, COL_PEDIDOS.length);
  ped.hideColumns(COL_PEDIDOS.indexOf('items_json') + 1);

  let env = ss.getSheetByName(HOJA_ENVIOS);
  if (!env) env = ss.insertSheet(HOJA_ENVIOS);
  if (env.getLastRow() === 0) {
    env.appendRow(COL_ENVIOS);
    if (SEMILLA_ENVIOS.length) env.getRange(2, 1, SEMILLA_ENVIOS.length, COL_ENVIOS.length).setValues(SEMILLA_ENVIOS);
  }
  formatear(env, COL_ENVIOS.length);
  env.getRange(2, COL_ENVIOS.indexOf('activo') + 1, 200, 1).setDataValidation(siNo);

  // Hojas de la web: se crean con lo que se ve hoy, y no se tocan si ya existen
  [[HOJA_RAMO, COL_RAMO, SEMILLA_RAMO], [HOJA_TAMANOS, COL_TAMANOS, SEMILLA_TAMANOS], [HOJA_EXTRAS, COL_EXTRAS, SEMILLA_EXTRAS],
   [HOJA_OCASIONES, COL_OCASIONES, SEMILLA_OCASIONES], [HOJA_DESTACADOS, COL_DESTACADOS, SEMILLA_DESTACADOS],
   [HOJA_PREGUNTAS, COL_PREGUNTAS, SEMILLA_PREGUNTAS], [HOJA_SUSCRIPCIONES, COL_SUSCRIPCIONES, SEMILLA_SUSCRIPCIONES]].forEach(function (x) {
    let h = ss.getSheetByName(x[0]);
    if (!h) h = ss.insertSheet(x[0]);
    if (h.getLastRow() === 0) {
      h.appendRow(x[1]);
      h.getRange(2, 1, x[2].length, x[1].length).setValues(x[2]);
    }
    formatear(h, x[1].length);
    h.getRange(2, x[1].indexOf('activo') + 1, 100, 1).setDataValidation(siNo);
  });
  let portada = ss.getSheetByName(HOJA_PORTADA);
  if (!portada) {
    portada = ss.insertSheet(HOJA_PORTADA, 0);
    portada.appendRow(COL_PORTADA);
    portada.getRange(2, 1, SEMILLA_PORTADA.length, 2).setValues(SEMILLA_PORTADA);
    portada.setColumnWidth(1, 160);
    portada.setColumnWidth(2, 520);
  }
  formatear(portada, COL_PORTADA.length);
  let textos = ss.getSheetByName(HOJA_TEXTOS);
  if (!textos) {
    textos = ss.insertSheet(HOJA_TEXTOS, 1);
    textos.appendRow(COL_PORTADA);
    textos.getRange(2, 1, SEMILLA_TEXTOS.length, 2).setValues(SEMILLA_TEXTOS);
    textos.setColumnWidth(1, 300);
    textos.setColumnWidth(2, 520);
  }
  formatear(textos, COL_PORTADA.length);
  // Ajustes (dato/valor), Secciones (mostrar sí/no) y Todos los textos de la web
  let aj = ss.getSheetByName(HOJA_AJUSTES);
  if (!aj) {
    aj = ss.insertSheet(HOJA_AJUSTES, 2);
    aj.appendRow(COL_PORTADA);
    aj.getRange(2, 1, SEMILLA_AJUSTES.length, 2).setValues(SEMILLA_AJUSTES);
    aj.setColumnWidth(1, 300); aj.setColumnWidth(2, 420);
  }
  formatear(aj, 2);
  let sec = ss.getSheetByName(HOJA_SECCIONES);
  if (!sec) {
    sec = ss.insertSheet(HOJA_SECCIONES, 3);
    sec.appendRow(COL_SECCIONES);
    sec.getRange(2, 1, SEMILLA_SECCIONES.length, 2).setValues(SEMILLA_SECCIONES);
    sec.setColumnWidth(1, 260);
  }
  formatear(sec, 2);
  sec.getRange(2, 2, 50, 1).setDataValidation(siNo);
  let todos = ss.getSheetByName(HOJA_TODOS);
  if (!todos) {
    todos = ss.insertSheet(HOJA_TODOS);
    todos.appendRow(COL_TODOS);
    todos.getRange(2, 1, SEMILLA_TODOS.length, COL_TODOS.length).setValues(SEMILLA_TODOS);
    [420, 420, 260, 260].forEach(function (w, i) { todos.setColumnWidth(i + 1, w); });
  }
  formatear(todos, COL_TODOS.length);
  [[HOJA_SIGNIFICADOS, COL_SIGNIFICADOS, SEMILLA_SIGNIFICADOS], [HOJA_PAPELES, COL_PAPELES, SEMILLA_PAPELES],
   [HOJA_RESENAS, COL_RESENAS, []], [HOJA_CUPONES, COL_CUPONES, []], [HOJA_NEWSLETTER, COL_NEWSLETTER, []]].forEach(function (x) {
    let h = ss.getSheetByName(x[0]);
    if (!h) h = ss.insertSheet(x[0]);
    if (h.getLastRow() === 0) {
      h.appendRow(x[1]);
      if (x[2].length) h.getRange(2, 1, x[2].length, x[1].length).setValues(x[2]);
    }
    formatear(h, x[1].length);
    if (x[1].indexOf('activo') >= 0) h.getRange(2, x[1].indexOf('activo') + 1, 100, 1).setDataValidation(siNo);
  });
  const tipos = SpreadsheetApp.newDataValidation().requireValueInList(['porcentaje', 'envío gratis'], true).setAllowInvalid(false).build();
  ss.getSheetByName(HOJA_CUPONES).getRange(2, 2, 100, 1).setDataValidation(tipos);
  // Planillas instaladas antes: se suman las filas nuevas (sin tocar las que ya están)
  [[aj, SEMILLA_AJUSTES], [sec, SEMILLA_SECCIONES]].forEach(function (x) {
    const h = x[0], ya = leerFilas(h).filas.map(function (f) { return normTxt(f[Object.keys(f)[1]]); });
    x[1].forEach(function (fila) { if (ya.indexOf(normTxt(fila[0])) < 0) { h.appendRow(fila); ya.push(normTxt(fila[0])); } });
  });
  quitarHoraLimite(ss);
  const destacado = ss.getSheetByName(HOJA_SUSCRIPCIONES);
  if (destacado) destacado.getRange(2, COL_SUSCRIPCIONES.indexOf('destacado') + 1, 100, 1).setDataValidation(siNo);

  console.log('Listo. Los avisos de compra llegan a: ' + props.getProperty('EMAIL_AVISOS'));
}

// Apaga o vacía SOLO lo que sigue igual al ejemplo que vino con la tienda.
// Lo que la florería ya escribió o cambió no se toca.
function quitarEjemplos() {
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Quitar ejemplos',
    'Se van a apagar los textos, condiciones y precios de EJEMPLO que nunca se cambiaron (destacados, avisos, preguntas, suscripciones, tamaños, extras y textos de entrega).\n\nLo que ustedes ya escribieron o modificaron NO se toca. ¿Seguimos?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let n = 0;
  const igual = function (a, b) { return normTxt(a) === normTxt(b); };
  // Hojas con columna "activo": se pone "no" en las filas idénticas al ejemplo
  [[HOJA_DESTACADOS, SEMILLA_DESTACADOS.filter(function (r) { return !/^pago seguro/i.test(r[0]); }), [0, 1]], [HOJA_PREGUNTAS, SEMILLA_PREGUNTAS, [0, 1]], [HOJA_SUSCRIPCIONES, SEMILLA_SUSCRIPCIONES, [0, 2, 3]],
   [HOJA_EXTRAS, SEMILLA_EXTRAS, [0, 1]], [HOJA_TAMANOS, SEMILLA_TAMANOS.slice(1), [0, 2]]].forEach(function (x) {
    const h = ss.getSheetByName(x[0]);
    if (!h || h.getLastRow() < 2) return;
    const datos = leerFilas(h), col = datos.cab.indexOf('activo');
    if (col < 0) return;
    datos.filas.forEach(function (f) {
      const fila = datos.cab.map(function (k) { return f[k]; });
      const esEjemplo = x[1].some(function (sem) { return x[2].every(function (i) { return igual(fila[i], sem[i]); }); });
      if (esEjemplo && estaActivo(fila[col])) { h.getRange(f._fila, col + 1).setValue('no'); n++; }
    });
  });
  // Hojas dato/valor: se vacía el valor si sigue igual al ejemplo
  const vaciar = { };
  vaciar[HOJA_PORTADA] = SEMILLA_PORTADA.filter(function (r) { return /^aviso/i.test(r[0]) && !/todos los d/i.test(r[1]); });
  vaciar[HOJA_TEXTOS] = SEMILLA_TEXTOS.filter(function (r) { return /^(cartel de entrega|entrega en la ficha|tarjeta en la ficha|cuidados \(ramos|garant)/i.test(normTxt(r[0])); });
  Object.keys(vaciar).forEach(function (nombre) {
    const h = ss.getSheetByName(nombre);
    if (!h || h.getLastRow() < 2) return;
    leerFilas(h).filas.forEach(function (f) {
      const sem = vaciar[nombre].filter(function (r) { return igual(r[0], f.dato) && igual(r[1], f.valor); })[0];
      if (sem && txt(f.valor)) { h.getRange(f._fila, 2).setValue(''); n++; }
    });
  });
  ui.alert('Listo: se quitaron ' + n + ' textos o condiciones de ejemplo.\n\nRevisen igual los precios de la hoja "Arma tu ramo": también eran de ejemplo.');
}

// Las entregas se coordinan con el cliente: se saca la hora límite y los textos de ejemplo que la nombran
// (solo filas idénticas a las que vinieron de fábrica; lo escrito por la florería no se toca)
function quitarHoraLimite(ss) {
  const igual = function (a, b) { return normTxt(a) === normTxt(b); };
  const aj = ss.getSheetByName(HOJA_AJUSTES);
  if (aj && aj.getLastRow() > 1) {
    leerFilas(aj).filas.filter(function (f) { return normTxt(f.dato).indexOf('hora limite') === 0; }).reverse()
      .forEach(function (f) { aj.deleteRow(f._fila); });
  }
  [[HOJA_DESTACADOS, ['Entrega en el día', 'Pedí antes de las 16:00']],
   [HOJA_PREGUNTAS, ['¿Hasta qué hora puedo pedir para que llegue hoy?', 'Los pedidos confirmados antes de las 16:00 se entregan el mismo día, todos los días de la semana, según disponibilidad.']]].forEach(function (x) {
    const h = ss.getSheetByName(x[0]);
    if (!h || h.getLastRow() < 2) return;
    const d = leerFilas(h), col = d.cab.indexOf('activo');
    if (col < 0) return;
    d.filas.forEach(function (f) {
      const fila = d.cab.map(function (k) { return f[k]; });
      if (igual(fila[0], x[1][0]) && igual(fila[1], x[1][1])) h.getRange(f._fila, col + 1).setValue('no');
    });
  });
  const por = ss.getSheetByName(HOJA_PORTADA);
  if (por && por.getLastRow() > 1) {
    leerFilas(por).filas.forEach(function (f) {
      if (/^aviso/i.test(String(f.dato)) && igual(f.valor, 'Pedí antes de las 16:00 y *llega hoy*')) por.getRange(f._fila, 2).setValue('');
    });
  }
}

function formatear(hoja, cols) {
  hoja.setFrozenRows(1);
  hoja.getRange(1, 1, 1, cols).setFontWeight('bold').setBackground('#f3e1df').setFontColor('#5a1f2b');
}

function cargarTokenMP() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Token de Mercado Pago',
    'Pegá el Access Token de Mercado Pago (empieza con APP_USR- o TEST-).\nSe guarda en el script, no en la planilla: nadie lo ve.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const t = r.getResponseText().trim();
  if (!/^(APP_USR|TEST)-[\w-]{20,}$/.test(t)) { ui.alert('Eso no parece un Access Token de Mercado Pago. Tiene que empezar con APP_USR- o TEST-. No se guardó nada.'); return; }
  PropertiesService.getScriptProperties().setProperty('MP_ACCESS_TOKEN', t);
  ui.alert('Listo: token guardado (' + (t.indexOf('TEST-') === 0 ? 'de PRUEBA' : 'de PRODUCCIÓN') + ').');
}

function cargarCambioPayPal() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Tipo de cambio de PayPal', 'PayPal cobra en dólares. ¿Cuántos pesos uruguayos es 1 dólar? (ahora: ' + configPayPal().rate + ')', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const rate = aNumero(r.getResponseText());
  if (!rate || rate < 1) { ui.alert('Tiene que ser un número, por ejemplo 40. No se guardó nada.'); return; }
  PropertiesService.getScriptProperties().setProperty('PAYPAL_CAMBIO', String(rate));
  ui.alert('Listo: 1 US$ = $' + rate + '.');
}

function verConfiguracion() {
  const p = PropertiesService.getScriptProperties();
  const t = p.getProperty('MP_ACCESS_TOKEN') || '';
  const pp = configPayPal();
  let url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  SpreadsheetApp.getUi().alert(
    'Mercado Pago: ' + (t ? (t.indexOf('TEST-') === 0 ? 'token de PRUEBA cargado' : 'token de PRODUCCIÓN cargado') + ' (…' + t.slice(-6) + ')' : 'SIN token (usá "Cargar token de Mercado Pago")') +
    '\n\nPayPal: ' + (payPalActivo() ? 'activo · cuenta ' + pp.merchant + ' · 1 US$ = $' + pp.rate : 'desactivado') +
    '\n\nLos avisos de compra llegan a: ' + (p.getProperty('EMAIL_AVISOS') || '(sin configurar)') +
    '\n\nDirección de la planilla para la tienda:\n' + (url || '(todavía no está implementada como aplicación web)'));
}

function emailDePrueba() {
  avisarTienda({ id: 'PRUEBA', fecha: ahora(), estado: 'prueba', pago: 'prueba', total: 0, cliente: 'Cliente de prueba', email: '', telefono: '099 000 000', productos: '1 × Ramo de prueba — $0' }, 'Email de prueba');
}

function ahora() { return Utilities.formatDate(new Date(), 'America/Montevideo', 'dd/MM/yyyy HH:mm'); }

/* ---------------- Aplicación web ---------------- */

function doGet(e) {
  try {
    const q = (e && e.parameter) || {};
    if (q.action === 'products') {
      const pp = configPayPal();
      const r = reglas();
      return salida({ products: leerProductos(), zones: leerZonas(), sizes: r.desdePlanilla.sizes ? r.sizes : null, addons: r.desdePlanilla.addons ? r.addons : null,
        builder: r.desdePlanilla.flowers ? { flowers: r.flowers, base: r.base } : null, occasions: leerOcasiones(), perks: leerDestacados(), hero: leerPortada(), texts: leerTextos(), faqs: leerPreguntas(),
        plans: r.desdePlanilla.plans ? r.plans : null, overrides: leerTodos(), sections: leerSecciones(), settings: leerAjustes(),
        reviews: leerResenas(), coupons: cuponesWeb(), meanings: leerSignificados(), wraps: r.desdePlanilla.wraps ? r.wraps : null, payments: { card: !!PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN'), paypal: payPalActivo(), rate: payPalActivo() ? pp.rate : null } });
    }
    if (q.action === 'coupon') {
      const cps = leerCupones() || TIENDA.config.coupons || {};
      const code = String(q.code || '').toUpperCase().replace(/\s+/g, '').slice(0, 30);
      return salida({ coupon: cps[code] || null });
    }
    if (q.action === 'order') {
      if (q.payment_id && /^\d+$/.test(q.payment_id)) { try { syncPago(q.payment_id); } catch (err) { console.error(err); } }
      if (q.paypal_token && /^[A-Z0-9]{8,40}$/.test(q.paypal_token)) { try { capturarPayPal(q.paypal_token, q.id); } catch (err) { console.error(err); } }
      return salida(estadoPedido(q.id));
    }
    return salida({ ok: true, tienda: NOMBRE_TIENDA });
  } catch (err) {
    return salida({ error: String(err && err.message || err) });
  }
}

function doPost(e) {
  try {
    const q = (e && e.parameter) || {};
    let body = {};
    try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { body = {}; }
    if (body.action === 'crearPedido') return salida(nuevoPedido(body));
    if (body.action === 'newsletter') return salida(sumarNewsletter(body.email));
    // Aviso de PayPal (IPN): se confirma con PayPal antes de creer nada
    if (q.txn_id && q.payment_status) {
      try { procesarIPN(e); } catch (err) { console.error(err); }
      return salida({ ok: true });
    }
    // Aviso de Mercado Pago (webhook): consultamos el pago a Mercado Pago antes de creer nada
    const tipo = body.type || body.topic || q.type || q.topic;
    const id = (body.data && body.data.id) || q['data.id'] || (tipo === 'payment' ? q.id : '');
    if (tipo === 'payment' && id) {
      try { syncPago(String(id)); } catch (err) { console.error(err); }
      return salida({ ok: true });
    }
    return salida({ ok: true, ignorado: true });
  } catch (err) {
    console.error(err);
    return salida({ error: 'No pudimos procesar el pedido. Intentá de nuevo en unos minutos.' });
  }
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------------- Datos ---------------- */

function hoja(nombre) {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!h) throw new Error('Falta la hoja "' + nombre + '". Usá el menú FlorLatte → Instalar o reparar hojas.');
  return h;
}

function leerFilas(h) {
  const valores = h.getDataRange().getValues();
  if (valores.length < 2) return { cab: valores[0] || [], filas: [] };
  const cab = valores[0].map(function (c) { return String(c).trim().toLowerCase(); });
  const filas = valores.slice(1).map(function (fila, i) {
    const o = { _fila: i + 2 };
    cab.forEach(function (k, j) { o[k] = fila[j]; });
    return o;
  });
  return { cab: cab, filas: filas };
}

function leerProductos() {
  return leerFilas(hoja(HOJA_PRODUCTOS)).filas
    .filter(function (p) { return String(p.id).trim() !== ''; })
    .map(function (p) {
      const o = {};
      COL_PRODUCTOS.forEach(function (k) { o[k] = p[k] instanceof Date ? p[k].toISOString() : (p[k] === undefined ? '' : p[k]); });
      return o;
    });
}

// Guarda los textos tal cual: evita que se interpreten como fórmula (=, +, -, @) y que
// teléfonos o fechas se conviertan en números (un 099… perdería el 0).
function seguro(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@]/.test(v) || /^[\d\s().\/:,-]+$/.test(v) ? "'" + v : v;
}

function buscarPedido(id) {
  const datos = leerFilas(hoja(HOJA_PEDIDOS));
  const fila = datos.filas.filter(function (f) { return String(f.id) === String(id); })[0];
  return fila ? { fila: fila, cab: datos.cab } : null;
}

function escribir(h, cab, numFila, cambios) {
  Object.keys(cambios).forEach(function (k) {
    const col = cab.indexOf(k);
    if (col >= 0) h.getRange(numFila, col + 1).setValue(seguro(cambios[k]));
  });
}

function crearPedido(o) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (buscarPedido(o.id)) return { ok: true, repetido: true };
    const fila = COL_PEDIDOS.map(function (k) {
      if (k === 'items_json') return JSON.stringify(o.items || []);
      return seguro(o[k] === undefined || o[k] === null ? '' : o[k]);
    });
    hoja(HOJA_PEDIDOS).appendRow(fila);
    if (o.pago === 'transferencia') {
      descontarStock(o.items || []);
      avisarTienda(o, 'Nuevo pedido por transferencia (confirmá el comprobante)');
      confirmarCliente(o);
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function actualizarPago(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const h = hoja(HOJA_PEDIDOS);
    const hit = buscarPedido(b.orderId);
    if (!hit) return { error: 'Pedido no encontrado: ' + b.orderId };
    const p = hit.fila;
    const actual = String(p.estado);
    const cuando = ahora();

    if (actual === 'pagado' && b.estado !== 'devuelto' && b.estado !== 'en disputa') return { ok: true, estado: actual };

    if (b.estado === 'pagado') {
      const esperado = Number(p.total) || 0;
      if (Number(b.amount) + 1 < esperado) {
        escribir(h, hit.cab, p._fila, { estado: 'revisar: monto distinto', mp_pago_id: b.paymentId, actualizado: cuando });
        avisarTienda(p, 'Revisar pago: Mercado Pago cobró ' + b.amount + ' y el pedido es de ' + esperado);
        return { ok: true, estado: 'revisar: monto distinto' };
      }
      escribir(h, hit.cab, p._fila, { estado: 'pagado', mp_pago_id: b.paymentId, actualizado: cuando });
      let items = [];
      try { items = JSON.parse(p.items_json || '[]'); } catch (e) { items = []; }
      descontarStock(items);
      p.estado = 'pagado';
      avisarTienda(p, 'Nuevo pedido pagado');
      confirmarCliente(p);
      return { ok: true, estado: 'pagado' };
    }

    // Un pago rechazado no pisa un pedido por transferencia ni uno ya resuelto
    if (actual === 'esperando transferencia') return { ok: true, estado: actual };
    escribir(h, hit.cab, p._fila, { estado: b.estado, mp_pago_id: b.paymentId, actualizado: cuando });
    if (b.estado === 'devuelto' || b.estado === 'en disputa') {
      p.estado = b.estado;
      avisarTienda(p, 'Atención: pago ' + b.estado + ' (revisá el stock a mano)');
    }
    return { ok: true, estado: b.estado };
  } finally {
    lock.releaseLock();
  }
}

function estadoPedido(id) {
  const hit = buscarPedido(id);
  if (!hit) return { error: 'Pedido no encontrado' };
  return { estado: String(hit.fila.estado), total: Number(hit.fila.total) || 0 };
}

function descontarStock(items) {
  const h = hoja(HOJA_PRODUCTOS);
  const datos = leerFilas(h);
  const colStock = datos.cab.indexOf('stock');
  if (colStock < 0) return;
  items.forEach(function (it) {
    if (it.kind !== 'product') return;
    const fila = datos.filas.filter(function (f) { return String(f.id).trim() === String(it.id); })[0];
    if (!fila || fila.stock === '' || fila.stock === null) return; // vacío = sin límite
    const actual = Number(fila.stock);
    if (isNaN(actual)) return;
    const nuevo = Math.max(0, actual - (Number(it.qty) || 0));
    h.getRange(fila._fila, colStock + 1).setValue(nuevo);
    fila.stock = nuevo;
  });
}

/* ---------------- Pedidos desde la tienda ---------------- */

function normTxt(s) { return String(s === undefined || s === null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase(); }
function aNumero(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const limpio = String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = Number(limpio);
  return limpio && isFinite(n) ? n : null;
}
function buscarId(lista, valor) {
  const v = normTxt(valor);
  if (!v) return null;
  const hit = lista.filter(function (x) { return normTxt(x.id) === v || normTxt(x.name) === v; })[0];
  return hit ? hit.id : null;
}

// Zonas de envío activas: [{ name, price, barrios: [...] }]
function leerZonas() {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA_ENVIOS);
  if (!h) return [];
  return leerFilas(h).filas.map(function (f) {
    return {
      name: String(f.zona === undefined ? '' : f.zona).trim(),
      barrios: String(f.barrios === undefined ? '' : f.barrios).split(/[,;\n]/).map(function (b) { return b.trim(); }).filter(String),
      price: aNumero(f.precio),
      active: !/^(no|false|0)$/.test(normTxt(f.activo))
    };
  }).filter(function (z) { return z.name && z.price !== null && z.price >= 0 && z.active; })
    .map(function (z) { return { name: z.name, price: z.price, barrios: z.barrios }; });
}

/* ---------------- Contenido editable de la web ---------------- */

// Filas de una hoja, o null si la hoja no existe o está vacía (entonces se usa lo de fábrica)
function leerHoja(nombre) {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!h || h.getLastRow() < 2) return null;
  return leerFilas(h).filas;
}
function estaActivo(v) { return !/^(no|false|0)$/.test(normTxt(v)); }
function slug(s) { return normTxt(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
function idUnico(base, usados) { let id = base || 'item', n = 2; while (usados[id]) id = base + '-' + n++; usados[id] = 1; return id; }

// Colores que se pueden escribir en la planilla (o un código como #f4a6b8)
const COLORES = {
  'rojo': '#b3122e', 'bordo': '#7a1f2b', 'rosa': '#f4a6b8', 'rosa claro': '#fbe7ea', 'rosado': '#f4a6b8', 'rosa palido': '#fbe7ea',
  'fucsia': '#e86a92', 'rosa fuerte': '#e86a92', 'magenta': '#c7365f', 'blanco': '#fdfbf6', 'crema': '#f4f1ea', 'marfil': '#f4f1ea',
  'durazno': '#f7b59a', 'salmon': '#ff7f6a', 'coral': '#ff7f6a', 'naranja': '#f08a24', 'amarillo': '#f5c518', 'lila': '#b7a6e0',
  'violeta': '#9a7fd1', 'morado': '#7b4fa0', 'celeste': '#8fb3e0', 'azul': '#5b7fc7', 'verde': '#7fb069', 'negro': '#2c2a2e',
  'kraft': '#d9c2a3', 'marron': '#a47551', 'beige': '#efe2d6', 'salvia': '#c9d8c5', 'gris': '#b9b4b0', 'dorado': '#c9a15b', 'rosa empolvado': '#f1d3d9'
};
function leerColores(v) {
  return String(v === undefined || v === null ? '' : v).split(/[,;\/\n]|\sy\s/).map(function (c) {
    const t = c.trim();
    if (/^#[0-9a-f]{6}$/i.test(t)) return t.toLowerCase();
    return COLORES[normTxt(t)] || null;
  }).filter(Boolean).slice(0, 6);
}
// Qué dibujo usa cada flor (las nuevas se dibujan como margarita)
const DIBUJOS = [['rosa', 'rose'], ['peon', 'peony'], ['tulip', 'tulip'], ['girasol', 'sunflower'], ['lili', 'lily'], ['lirio', 'lily'],
  ['hortensia', 'hydrangea'], ['margarita', 'daisy'], ['anemona', 'anemone'], ['clavel', 'carnation'], ['orquidea', 'orchid']];
function dibujoDe(nombre) {
  const n = normTxt(nombre);
  const hit = DIBUJOS.filter(function (d) { return n.indexOf(d[0]) === 0; })[0];
  return hit ? hit[1] : 'daisy';
}
function porcentaje(v) {
  let a = aNumero(v);
  if (a === null) return 0;
  if (typeof v === 'number' && Math.abs(a) > 0 && Math.abs(a) < 1) a = a * 100; // celda con formato %
  return Math.max(-90, Math.min(500, a));
}

// Precios de "Arma tu ramo", tamaños y extras: de la planilla si están, si no los de fábrica (TIENDA)
function reglas() {
  const r = { sizes: TIENDA.sizes, addons: TIENDA.addons, flowers: TIENDA.builderFlowers, base: TIENDA.builderBase, desdePlanilla: {} };
  const t = leerHoja(HOJA_TAMANOS);
  if (t) {
    const usados = {};
    const s = t.filter(function (f) { return txt(f['tamaño']) && estaActivo(f.activo); }).map(function (f) {
      const pct = porcentaje(f['aumento %']);
      return { id: idUnico(slug(f['tamaño']), usados), name: txt(f['tamaño'], 40), note: txt(f.detalle, 60), mult: Math.round((1 + pct / 100) * 1000) / 1000 };
    });
    if (s.length) { r.sizes = s; r.desdePlanilla.sizes = true; }
  }
  const e = leerHoja(HOJA_EXTRAS);
  if (e) {
    const usados = {};
    r.addons = e.filter(function (f) { const p = aNumero(f.precio); return txt(f.extra) && p !== null && p >= 0 && estaActivo(f.activo); })
      .map(function (f) { return { id: idUnico(slug(f.extra), usados), name: txt(f.extra, 80), price: Math.round(aNumero(f.precio)) }; });
    r.desdePlanilla.addons = true;
  }
  const b = leerHoja(HOJA_RAMO);
  if (b) {
    const usados = {}, fl = [];
    let base = r.base;
    b.forEach(function (f) {
      const nombre = txt(f.flor, 40), precio = aNumero(f.precio);
      if (!nombre || precio === null || precio < 0 || !estaActivo(f.activo)) return;
      if (normTxt(nombre).indexOf('armado') === 0) { base = Math.round(precio); return; }
      const dibujo = dibujoDe(nombre);
      const colores = leerColores(f.colores);
      fl.push({ type: idUnico(usados[dibujo] ? slug(nombre) : dibujo, usados), art: dibujo, name: nombre, price: Math.round(precio), colors: colores.length ? colores : ['#f4a6b8'] });
    });
    if (fl.length) { r.flowers = fl; r.base = base; r.desdePlanilla.flowers = true; }
  }
  r.wraps = TIENDA.wraps;
  const pa = leerHoja(HOJA_PAPELES);
  if (pa) {
    const usados = {};
    const w = pa.filter(function (f) { return txt(f.papel) && estaActivo(f.activo); }).map(function (f) {
      return { id: idUnico(slug(f.papel), usados), name: txt(f.papel, 40), hex: (leerColores(f.color)[0] || '#d9c2a3') };
    });
    if (w.length) { r.wraps = w; r.desdePlanilla.wraps = true; }
  }
  r.plans = TIENDA.plans;
  const su = leerHoja(HOJA_SUSCRIPCIONES);
  if (su) {
    const usados = {};
    r.plans = su.filter(function (f) { const p = aNumero(f.precio); return txt(f.plan) && p !== null && p > 0 && estaActivo(f.activo); }).map(function (f) {
      return {
        id: idUnico(slug(f.plan), usados), name: txt(f.plan, 40), freq: txt(f.frecuencia, 40), price: Math.round(aNumero(f.precio)),
        perks: String(f.incluye === undefined || f.incluye === null ? '' : f.incluye).split(/[,;\n]/).map(function (x) { return txt(x, 80); }).filter(String).slice(0, 8),
        featured: /^(si|sí|yes|1|true|x)$/.test(normTxt(f.destacado))
      };
    });
    r.desdePlanilla.plans = true;
  }
  return r;
}
function leerOcasiones() {
  const o = leerHoja(HOJA_OCASIONES);
  if (!o) return null;
  return o.filter(function (f) { return txt(f.ocasion) && estaActivo(f.activo); }).map(function (f) { return { name: txt(f.ocasion, 40), img: txt(f.foto, 500) }; });
}
// Banner de arriba: foto, textos, avisos de la franja superior y los 3 datos
function leerPortada() {
  const filas = leerHoja(HOJA_PORTADA);
  if (!filas) return null;
  const out = { avisos: [], datos: [] };
  filas.forEach(function (f) {
    const k = normTxt(f.dato), v = txt(f.valor, 500);
    if (!k) return;
    if (k.indexOf('aviso') === 0) { if (v) out.avisos.push(v.slice(0, 140)); return; }
    if (k.indexOf('dato') === 0) { if (v) out.datos.push(v.slice(0, 80)); return; }
    const clave = k.indexOf('foto') === 0 ? 'foto' : k.indexOf('frase chica') === 0 ? 'eyebrow' : k.indexOf('titulo') === 0 ? 'titulo'
      : k.indexOf('frase en cursiva') === 0 ? 'cursiva' : k.indexOf('texto') === 0 ? 'texto' : null;
    if (clave && v) out[clave] = v;
  });
  return out;
}
// Textos sueltos (dirección, carteles de entrega, textos de la ficha del producto)
const CLAVES_TEXTOS = [['direccion', 'address'], ['ciudad', 'city'], ['horario', 'hours'], ['link de google maps', 'mapsUrl'],
  ['cartel de entrega', 'cutoffPill'], ['entrega en la ficha (con', 'pmSameDay'], ['entrega en la ficha (sin', 'pmOther'],
  ['tarjeta en la ficha', 'pmCard'], ['cuidados (ramos', 'careFlowers'], ['cuidados (plantas', 'carePlants'],
  ['envio y entrega', 'shipInfo'], ['garantia', 'guarantee']];
function leerTextos() {
  const filas = leerHoja(HOJA_TEXTOS);
  if (!filas) return null;
  const out = {};
  filas.forEach(function (f) {
    const k = normTxt(f.dato);
    const hit = k && CLAVES_TEXTOS.filter(function (c) { return k.indexOf(c[0]) === 0; })[0];
    if (hit) out[hit[1]] = txtLargo(f.valor, 600);
  });
  return out;
}
function leerPreguntas() {
  const filas = leerHoja(HOJA_PREGUNTAS);
  if (!filas) return null;
  return filas.filter(function (f) { return txt(f.pregunta) && txtLargo(f.respuesta) && estaActivo(f.activo); })
    .map(function (f) { return { q: txt(f.pregunta, 200), a: txtLargo(f.respuesta, 1000) }; });
}
// "Todos los textos": cada texto de la web con su reemplazo (vacío = sin cambios; "(ocultar)" = no se muestra)
function leerTodos() {
  const filas = leerHoja(HOJA_TODOS);
  if (!filas) return null;
  return filas.map(function (f) {
    return { o: txtLargo(f['texto original'], 1000), es: txtLargo(f['texto nuevo'], 1000), en: txtLargo(f['en inglés'], 1000), pt: txtLargo(f['en portugués'], 1000) };
  }).filter(function (r) { return r.o && r.o.indexOf('▸') !== 0 && (r.es || r.en || r.pt); });
}
function leerSecciones() {
  const filas = leerHoja(HOJA_SECCIONES);
  if (!filas) return null;
  const out = {};
  filas.forEach(function (f) { const k = normTxt(f['sección']); if (k) out[k] = estaActivo(f.mostrar); });
  return out;
}
const CLAVES_AJUSTES = [['whatsapp', 'whatsapp'], ['mensaje de whatsapp', 'waMsg'], ['instagram', 'instagram'], ['email', 'email'], ['logo', 'logo'],
  ['nombre de la tienda', 'storeName'], ['color principal', 'colorMain'], ['color de acento', 'colorAccent'], ['color de fondo', 'colorBg'],
  ['hora limite', 'cutoffHour'], ['recargo', 'sameDayExtra'], ['cupon de bienvenida', 'welcomeCoupon'],
  ['asunto del mail', 'mailSubject'], ['mensaje del mail', 'mailIntro'], ['firma de los mails', 'mailSign']];
function leerAjustes() {
  const filas = leerHoja(HOJA_AJUSTES);
  if (!filas) return null;
  const out = {};
  filas.forEach(function (f) {
    const k = normTxt(f.dato);
    const hit = k && CLAVES_AJUSTES.filter(function (c) { return k.indexOf(c[0]) === 0; }).sort(function (a, b) { return b[0].length - a[0].length; })[0];
    if (hit) out[hit[1]] = txt(f.valor, 500);
  });
  return out;
}
// Recargo por entrega en el día: de la hoja Ajustes si está, si no el de fábrica
function recargoHoy() {
  const a = leerAjustes();
  const v = a && a.sameDayExtra !== undefined && a.sameDayExtra !== '' ? aNumero(a.sameDayExtra) : null;
  return v !== null && v >= 0 ? Math.round(v) : (TIENDA.config.sameDayExtra || 0);
}
function leerResenas() {
  const filas = leerHoja(HOJA_RESENAS);
  if (!filas) return null;
  return filas.filter(function (f) { return txt(f.nombre) && txtLargo(f.texto) && estaActivo(f.activo); }).map(function (f) {
    const e = aNumero(f.estrellas);
    return { name: txt(f.nombre, 60), text: txtLargo(f.texto, 600), product: txt(f.producto, 80), stars: e === null ? 5 : Math.max(1, Math.min(5, Math.round(e))) };
  });
}
// Cupones activos: { CODIGO: { type: 'percent' | 'shipping', value, label } } o null si no hay hoja
function leerCupones() {
  const filas = leerHoja(HOJA_CUPONES);
  if (!filas) return null;
  const out = {};
  filas.forEach(function (f) {
    const codigo = txt(f['código'], 30).toUpperCase().replace(/\s+/g, '');
    if (!codigo || !estaActivo(f.activo)) return;
    if (normTxt(f.tipo).indexOf('envio') === 0) { out[codigo] = { type: 'shipping', value: 0, label: 'Envío gratis' }; return; }
    const v = porcentaje(f.valor);
    if (v > 0 && v <= 100) out[codigo] = { type: 'percent', value: v, label: v + '% de descuento' };
  });
  return out;
}
// A la web solo le decimos SI hay cupones (para mostrar el casillero); los códigos se validan de a uno
function cuponesWeb() { const c = leerCupones(); return c === null ? null : Object.keys(c).length > 0; }
function leerSignificados() {
  const filas = leerHoja(HOJA_SIGNIFICADOS);
  if (!filas) return null;
  return filas.filter(function (f) { return txt(f.flor) && estaActivo(f.activo); }).map(function (f) {
    return { type: dibujoDe(f.flor), color: leerColores(f.color)[0] || '#f4a6b8', name: txt(f.flor, 60), text: txtLargo(f.significado, 300) };
  });
}
function sumarNewsletter(email) {
  const e = txt(email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return { error: 'Revisá tu email.' };
  const h = hoja(HOJA_NEWSLETTER);
  const ya = leerFilas(h).filas.some(function (f) { return normTxt(f.email) === e; });
  if (!ya) h.appendRow([e, ahora()]);
  return { ok: true };
}
function leerDestacados() {
  const d = leerHoja(HOJA_DESTACADOS);
  if (!d) return null;
  return d.filter(function (f) { return (txt(f.titulo) || txt(f.texto)) && estaActivo(f.activo); }).map(function (f) { return { title: txt(f.titulo, 60), text: txt(f.texto, 90) }; });
}

// Busca la zona por barrio (o por nombre de zona). Devuelve { zona, barrio } o null.
function buscarZona(zonas, valor) {
  const v = normTxt(valor);
  if (!v) return null;
  for (let i = 0; i < zonas.length; i++) {
    const b = zonas[i].barrios.filter(function (x) { return normTxt(x) === v; })[0];
    if (b) return { zona: zonas[i], barrio: b };
    if (normTxt(zonas[i].name) === v) return { zona: zonas[i], barrio: '' };
  }
  return null;
}

// Productos activos con precio, tal como los ve la tienda
function catalogo() {
  return leerProductos().map(function (r) {
    const stock = aNumero(r.stock);
    return {
      id: String(r.id).trim(),
      name: String(r.nombre || '').trim(),
      cat: buscarId(TIENDA.categories, r.categoria) || 'ramos',
      price: aNumero(r.precio),
      stock: stock === null ? null : Math.max(0, Math.floor(stock)),
      active: !/^(no|false|0)$/.test(normTxt(r.activo))
    };
  }).filter(function (p) { return p.id && p.name && p.price > 0 && p.active; });
}

function redondear10(v) { return Math.round(v / 10) * 10; }
function entero(v, min, max) { return Math.max(min, Math.min(max, Math.floor(Number(v) || 0))); }

// Mismas reglas que la web (floreria/js/app.js → totals()). Los precios salen de la planilla.
function calcular(items, cupon, metodo, zona, cat, zonas, fecha, R) {
  const C = TIENDA.config, errores = [], lineas = [], uso = {};
  R = R || reglas();
  if (!Array.isArray(items) || !items.length) errores.push('El carrito está vacío.');
  (items || []).forEach(function (it) {
    const qty = entero(it.qty, 1, 20);
    if (it.kind === 'product') {
      const p = cat.filter(function (x) { return x.id === it.id; })[0];
      if (!p) { errores.push('Uno de los productos ya no está disponible. Revisá tu carrito.'); return; }
      const size = p.cat === 'plantas' ? { name: '', mult: 1 } : (R.sizes.filter(function (s) { return s.id === it.size; })[0] || R.sizes[0]);
      const extras = (Array.isArray(it.addons) ? it.addons : []).map(function (a) { return R.addons.filter(function (x) { return x.id === a; })[0]; }).filter(Boolean);
      const unit = redondear10(p.price * size.mult) + extras.reduce(function (s, a) { return s + a.price; }, 0);
      uso[p.id] = (uso[p.id] || 0) + qty;
      const opts = [p.cat === 'plantas' ? null : size.name].concat(extras.map(function (a) { return '+ ' + a.name; })).filter(Boolean).join(' · ');
      lineas.push({ kind: 'product', id: p.id, name: p.name, opts: opts, qty: qty, unit: unit, total: unit * qty });
    } else if (it.kind === 'custom') {
      const b = it.build || {}, partes = [];
      let tallos = 0, suma = 0;
      R.flowers.forEach(function (f) {
        const n = b.items && b.items[f.type] ? entero(b.items[f.type].qty, 0, 30) : 0;
        if (!n) return;
        tallos += n; suma += n * f.price; partes.push(n + ' ' + f.name.toLowerCase());
      });
      const papel = R.wraps.filter(function (w) { return w.id === b.wrap; })[0] || R.wraps[0];
      if (tallos < 3) { errores.push('Tu ramo personalizado necesita al menos 3 tallos.'); return; }
      const unit = suma + R.base;
      lineas.push({ kind: 'custom', id: 'custom', name: 'Ramo de autor (armado por el cliente)', opts: partes.join(', ') + ' · papel ' + papel.name.toLowerCase(), qty: qty, unit: unit, total: unit * qty });
    } else if (it.kind === 'plan') {
      const pl = R.plans.filter(function (x) { return x.id === it.id; })[0];
      if (!pl) { errores.push('El plan de suscripción elegido no existe.'); return; }
      lineas.push({ kind: 'plan', id: pl.id, name: 'Suscripción ' + pl.name, opts: pl.freq + ' · primer envío', qty: 1, unit: pl.price, total: pl.price });
    } else {
      errores.push('Hay un producto que no reconocemos en el carrito.');
    }
  });
  Object.keys(uso).forEach(function (id) {
    const p = cat.filter(function (x) { return x.id === id; })[0];
    if (p.stock !== null && uso[id] > p.stock) errores.push(p.stock === 0 ? p.name + ' se agotó.' : 'De ' + p.name + ' solo quedan ' + p.stock + '.');
  });
  const subtotal = lineas.reduce(function (s, l) { return s + l.total; }, 0);
  const codigo = String(cupon || '').trim().toUpperCase();
  const cps = leerCupones() || C.coupons;
  const cp = codigo && cps[codigo] ? cps[codigo] : null;
  const descuento = cp && cp.type === 'percent' ? redondear10(subtotal * cp.value / 100) : 0;
  const m = metodo === 'pickup' ? 'pickup' : 'delivery';
  let envio = 0, zonaOk = null;
  if (m === 'delivery' && lineas.some(function (l) { return l.kind !== 'plan'; })) {
    zonaOk = buscarZona(zonas || [], zona);
    if (!zonaOk) errores.push('Elegí un barrio de envío válido.');
    const gratis = (C.freeShippingFrom > 0 && subtotal - descuento >= C.freeShippingFrom) || (cp && cp.type === 'shipping');
    const hoy = Utilities.formatDate(new Date(), 'America/Montevideo', 'yyyy-MM-dd');
    envio = gratis || !zonaOk ? 0 : zonaOk.zona.price + (fecha === hoy ? recargoHoy() : 0);
  }
  return { lineas: lineas, subtotal: subtotal, descuento: descuento, envio: envio, total: Math.max(0, subtotal - descuento + envio), cupon: cp ? codigo : '', metodo: m, zona: zonaOk ? (zonaOk.barrio ? zonaOk.barrio + ' (' + zonaOk.zona.name + ')' : zonaOk.zona.name) : '', errores: errores };
}

function txt(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200); }
function txtLargo(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max || 400); }

function nuevoPedido(b) {
  const c = b.customer || {}, d = b.delivery || {}, card = b.card || {};
  const pago = b.payment === 'transfer' ? 'transferencia' : b.payment === 'paypal' ? 'paypal' : 'mercadopago';
  const faltan = [];
  if (!txt(c.name)) faltan.push('tu nombre');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(txt(c.email))) faltan.push('un email válido');
  if (txt(c.phone).replace(/\D/g, '').length < 8) faltan.push('un celular de al menos 8 dígitos');
  if (!txt(c.rname)) faltan.push('el nombre de quien recibe');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(txt(d.date))) faltan.push('el día de entrega');
  if (d.method !== 'pickup' && !txt(d.address)) faltan.push('la dirección de entrega');
  // El horario es opcional: las entregas se coordinan con el cliente
  if (faltan.length) return { error: 'Falta completar ' + faltan.join(', ') + '.' };

  // Freno simple contra pedidos repetidos en masa: hasta 8 por email cada 10 minutos
  const cache = CacheService.getScriptCache(), clave = 'p:' + normTxt(c.email).slice(0, 200);
  const cuenta = Number(cache.get(clave) || 0);
  if (cuenta >= 8) return { error: 'Hiciste muchos pedidos seguidos. Esperá unos minutos o escribinos.' };
  cache.put(clave, String(cuenta + 1), 600);

  const tokenMP = PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN');
  if (pago === 'mercadopago' && !tokenMP) return { error: 'El pago con tarjeta todavía no está activado. Escribinos por WhatsApp para hacer tu pedido.' };
  if (pago === 'paypal' && !payPalActivo()) return { error: 'El pago con PayPal todavía no está activado. Elegí tarjeta o escribinos.' };

  const r = calcular(b.items, b.coupon, d.method, d.zone, catalogo(), leerZonas(), txt(d.date, 10));
  if (r.errores.length) return { error: r.errores.join(' '), code: 'stock' };

  const C = TIENDA.config;
  const etiquetaEntrega = r.metodo === 'pickup' ? 'Retiro en el local' : 'Envío a domicilio';
  const o = {
    id: 'FL-' + Date.now().toString(36).toUpperCase().slice(-4) + Utilities.getUuid().replace(/-/g, '').slice(0, 4).toUpperCase(),
    fecha: ahora(),
    estado: pago === 'transferencia' ? 'esperando transferencia' : 'pendiente de pago',
    pago: pago,
    total: r.total,
    cliente: txt(c.name), email: txt(c.email), telefono: txt(c.phone, 40),
    destinatario: txt(c.rname), tel_destinatario: txt(c.rphone, 40),
    tipo_entrega: etiquetaEntrega,
    fecha_entrega: txt(d.date, 10),
    franja: r.metodo === 'pickup' ? '' : (txt(d.slot, 20) || 'A coordinar'),
    direccion: r.metodo === 'pickup' ? '' : txt(d.address),
    barrio: r.zona,
    indicaciones: txtLargo(d.notes, 300),
    dedicatoria: txtLargo(card.message, 240),
    firma: card.anon ? '(anónimo)' : txt(card.sign, 80),
    anonimo: card.anon ? 'sí' : 'no',
    productos: r.lineas.map(function (l) { return l.qty + ' × ' + l.name + (l.opts ? ' (' + l.opts + ')' : '') + ' — ' + plata(l.total); }).join('\n'),
    subtotal: r.subtotal, descuento: r.descuento, cupon: r.cupon, envio: r.envio,
    mp_pago_id: '', actualizado: '',
    items: r.lineas.map(function (l) { return { kind: l.kind, id: l.id, qty: l.qty }; }),
    nota_pago: pago === 'transferencia' ? 'Transferí ' + plata(r.total) + ' a ' + C.bank.name + ', cuenta ' + C.bank.account + ', a nombre de ' + C.bank.holder + ', y mandanos el comprobante.' : ''
  };
  const origen = /^https?:\/\/[^\s\/?#]+$/.test(String(b.origin || '')) ? b.origin : '';
  if (pago !== 'transferencia' && !origen) return { error: 'No pudimos identificar la tienda. Recargá la página e intentá de nuevo.' };
  const pp = configPayPal();
  const usd = pago === 'paypal' ? (Math.round(o.total / pp.rate * 100) / 100).toFixed(2) : '';
  if (pago === 'paypal') o.mp_pago_id = 'PayPal pendiente · US$ ' + usd;
  crearPedido(o);
  if (pago === 'transferencia') return { id: o.id, total: o.total, status: o.estado, bank: C.bank };

  if (pago === 'paypal') {
    try {
      const url = pp.id && pp.secret ? crearOrdenPayPal(o, usd, origen, pp).url : linkPayPal(o, usd, origen, pp);
      return { id: o.id, total: o.total, usd: usd, init_point: url };
    } catch (err) {
      console.error(err);
      return { error: 'PayPal no respondió. Tu pedido quedó guardado: intentá de nuevo o pagá con tarjeta.' };
    }
  }
  try {
    const pref = crearPreferencia(o, origen, tokenMP);
    return { id: o.id, total: o.total, init_point: pref.init_point };
  } catch (err) {
    console.error(err);
    return { error: 'Mercado Pago no respondió. Tu pedido quedó guardado: intentá pagar de nuevo o elegí PayPal.' };
  }
}

/* ---------------- PayPal ---------------- */

function configPayPal() {
  const p = PropertiesService.getScriptProperties(), C = TIENDA.config;
  return {
    merchant: p.getProperty('PAYPAL_MERCHANT') || C.paypalMerchant || '',
    rate: Number(p.getProperty('PAYPAL_CAMBIO')) || C.paypalRate || 0,
    // Opcional: credenciales de API (si se cargan, se usa la integración por API en vez del botón clásico)
    id: p.getProperty('PAYPAL_CLIENT_ID') || '', secret: p.getProperty('PAYPAL_SECRET') || '', modo: p.getProperty('PAYPAL_MODO') === 'live' ? 'live' : 'prueba'
  };
}
function payPalActivo() { const c = configPayPal(); return !!((c.merchant || (c.id && c.secret)) && c.rate > 0); }

// Pago con la cuenta de PayPal de la tienda (ID de comerciante): no necesita claves
function linkPayPal(o, usd, origen, c) {
  const volver = origen + '/?pedido=' + encodeURIComponent(o.id) + '&pp=1';
  const q = {
    cmd: '_xclick', business: c.merchant, item_name: ('Pedido ' + NOMBRE_TIENDA + ' ' + o.id).slice(0, 127),
    invoice: o.id, custom: o.id, amount: usd, currency_code: 'USD', no_shipping: '1', no_note: '1', charset: 'utf-8',
    return: volver, cancel_return: volver + '&cancel=1', rm: '1', notify_url: ScriptApp.getService().getUrl(), email: o.email
  };
  return PAYPAL_WEB + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
}

// Aviso de pago de PayPal: lo devolvemos a PayPal para que confirme que es auténtico
function procesarIPN(e) {
  const raw = e.postData && e.postData.contents;
  if (!raw) return;
  const res = UrlFetchApp.fetch(PAYPAL_IPN, { method: 'post', payload: 'cmd=_notify-validate&' + raw, contentType: 'application/x-www-form-urlencoded', muteHttpExceptions: true });
  if (String(res.getContentText()).trim() !== 'VERIFIED') return;
  const q = e.parameter, c = configPayPal();
  const paraNosotros = [q.receiver_id, q.receiver_email, q.business].some(function (v) { return v && normTxt(v) === normTxt(c.merchant); });
  if (!paraNosotros || q.mc_currency !== 'USD') return;
  const ref = q.invoice || q.custom;
  const hit = buscarPedido(ref);
  if (!hit) return;
  const esperado = Number(String(hit.fila.mp_pago_id || '').replace(/^.*US\$\s*/, '')) || 0;
  const cobrado = Number(q.mc_gross) || 0;
  const st = String(q.payment_status);
  const estado = st === 'Completed' ? 'pagado' : st === 'Pending' ? 'pago pendiente' : (st === 'Refunded' || st === 'Reversed') ? 'devuelto' : 'pago rechazado';
  return actualizarPago({ orderId: ref, estado: estado, paymentId: 'PayPal ' + q.txn_id + ' · US$ ' + cobrado.toFixed(2), amount: cobrado + 0.01 >= esperado ? Number(hit.fila.total) : cobrado });
}

function tokenPayPal(c) {
  const cache = CacheService.getScriptCache(), clave = 'pptoken:' + c.modo;
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  const res = UrlFetchApp.fetch(PAYPAL_API[c.modo] + '/v1/oauth2/token', {
    method: 'post', muteHttpExceptions: true, payload: 'grant_type=client_credentials', contentType: 'application/x-www-form-urlencoded',
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(c.id + ':' + c.secret) }
  });
  const j = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300 || !j.access_token) throw new Error('PayPal no aceptó las credenciales (' + res.getResponseCode() + ').');
  cache.put(clave, j.access_token, Math.max(60, Math.min(21000, (j.expires_in || 600) - 120)));
  return j.access_token;
}

function llamarPayPal(ruta, metodo, datos, c, extra) {
  const res = UrlFetchApp.fetch(PAYPAL_API[c.modo] + ruta, {
    method: metodo, contentType: 'application/json', muteHttpExceptions: true,
    headers: Object.assign({ Authorization: 'Bearer ' + tokenPayPal(c) }, extra || {}),
    payload: datos ? JSON.stringify(datos) : undefined
  });
  let j = {};
  try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) { j = {}; }
  const code = res.getResponseCode();
  if (code >= 300) { const err = new Error('PayPal ' + code + ': ' + (j.name || '') + ' ' + (j.message || '')); err.status = code; err.body = j; throw err; }
  return j;
}

function crearOrdenPayPal(o, usd, origen, c) {
  const volver = origen + '/?pedido=' + encodeURIComponent(o.id) + '&pp=1';
  const j = llamarPayPal('/v2/checkout/orders', 'post', {
    intent: 'CAPTURE',
    purchase_units: [{ reference_id: o.id, custom_id: o.id, description: ('Pedido ' + NOMBRE_TIENDA + ' ' + o.id).slice(0, 127), amount: { currency_code: 'USD', value: usd } }],
    payment_source: { paypal: { experience_context: { brand_name: NOMBRE_TIENDA, user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING', return_url: volver, cancel_url: volver + '&cancel=1' } } }
  }, c, { 'PayPal-Request-Id': o.id });
  const link = (j.links || []).filter(function (l) { return l.rel === 'payer-action' || l.rel === 'approve'; })[0];
  if (!link) throw new Error('PayPal no devolvió el link de pago.');
  return { url: link.href, id: j.id };
}

// Cuando el cliente vuelve de PayPal: cobramos la orden y confirmamos el pedido
function capturarPayPal(token, pedidoId) {
  const c = configPayPal();
  if (!payPalActivo()) return;
  let j;
  try { j = llamarPayPal('/v2/checkout/orders/' + encodeURIComponent(token) + '/capture', 'post', {}, c, { 'PayPal-Request-Id': 'cap-' + token }); }
  catch (err) {
    if (err.status === 422 || err.status === 404) j = llamarPayPal('/v2/checkout/orders/' + encodeURIComponent(token), 'get', null, c);
    else throw err;
  }
  const u = (j.purchase_units || [])[0] || {};
  const ref = u.custom_id || u.reference_id || '';
  const cap = (((u.payments || {}).captures) || [])[0];
  if (!ref || String(ref) !== String(pedidoId) || !cap) return;
  const hit = buscarPedido(ref);
  if (!hit) return;
  const esperado = Number(String(hit.fila.mp_pago_id || '').replace(/^.*US\$\s*/, '')) || 0;
  const cobrado = Number(cap.amount && cap.amount.value) || 0;
  const estado = cap.status === 'COMPLETED' ? 'pagado' : cap.status === 'PENDING' ? 'pago pendiente' : 'pago rechazado';
  // El monto se compara en dólares; a actualizarPago le pasamos el total en pesos si coincide
  const ok = cap.amount && cap.amount.currency_code === 'USD' && cobrado + 0.01 >= esperado;
  return actualizarPago({ orderId: ref, estado: estado, paymentId: 'PayPal ' + cap.id + ' · US$ ' + cobrado.toFixed(2), amount: ok ? Number(hit.fila.total) : cobrado });
}

/* ---------------- Mercado Pago ---------------- */

function llamarMP(ruta, metodo, datos, token, extraHeaders) {
  const res = UrlFetchApp.fetch(MP_API + ruta, {
    method: metodo, contentType: 'application/json', muteHttpExceptions: true,
    headers: Object.assign({ Authorization: 'Bearer ' + token }, extraHeaders || {}),
    payload: datos ? JSON.stringify(datos) : undefined
  });
  const code = res.getResponseCode();
  let json = {};
  try { json = JSON.parse(res.getContentText() || '{}'); } catch (e) { json = {}; }
  if (code >= 300) { const err = new Error('Mercado Pago ' + code + ': ' + (json.message || json.error || '')); err.status = code; throw err; }
  return json;
}

function crearPreferencia(o, origen, token) {
  const volver = origen + '/?pedido=' + encodeURIComponent(o.id);
  return llamarMP('/checkout/preferences', 'post', {
    items: [{ id: o.id, title: 'Pedido ' + NOMBRE_TIENDA + ' ' + o.id, description: o.productos.slice(0, 250), quantity: 1, unit_price: o.total, currency_id: TIENDA.config.currency }],
    payer: { name: o.cliente, email: o.email },
    external_reference: o.id,
    notification_url: ScriptApp.getService().getUrl(),
    back_urls: { success: volver, pending: volver, failure: volver },
    auto_return: 'approved',
    statement_descriptor: NOMBRE_TIENDA.toUpperCase().slice(0, 13)
  }, token, { 'X-Idempotency-Key': o.id });
}

function estadoMP(status) {
  return ({ approved: 'pagado', authorized: 'pago pendiente', pending: 'pago pendiente', in_process: 'pago pendiente', in_mediation: 'en disputa', rejected: 'pago rechazado', cancelled: 'pago rechazado', refunded: 'devuelto', charged_back: 'devuelto' })[status] || 'pendiente de pago';
}

// Consulta el pago a Mercado Pago (no confiamos en el aviso) y actualiza el pedido
function syncPago(paymentId) {
  const token = PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN');
  if (!token) return;
  let p;
  try { p = llamarMP('/v1/payments/' + encodeURIComponent(paymentId), 'get', null, token); }
  catch (err) { if (err.status === 404) return; throw err; }
  if (!p.external_reference) return;
  return actualizarPago({ orderId: String(p.external_reference), estado: estadoMP(p.status), paymentId: String(p.id), amount: Number(p.transaction_amount) || 0 });
}

/* ---------------- Emails ---------------- */

function texto(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'America/Montevideo', v.getHours() || v.getMinutes() ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy');
  return v === undefined || v === null ? '' : String(v);
}
function esc(v) {
  return texto(v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function plata(v) { return '$' + String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function filaEmail(etiqueta, valor) {
  if (valor === '' || valor === undefined || valor === null) return '';
  return '<tr><td style="padding:6px 12px 6px 0;color:#7a6266;vertical-align:top;white-space:nowrap">' + esc(etiqueta) + '</td><td style="padding:6px 0;color:#3b1d23">' + esc(valor).replace(/\n/g, '<br>') + '</td></tr>';
}
function ajusteMail(clave, porDefecto) {
  let a = null;
  try { a = leerAjustes(); } catch (e) { a = null; }
  return a && a[clave] ? a[clave] : porDefecto;
}
function plantilla(titulo, intro, filasHtml) {
  return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#3b1d23">' +
    '<h2 style="font-family:Georgia,serif;font-weight:normal;color:#6b2433;margin:0 0 6px">' + esc(titulo) + '</h2>' +
    '<p style="margin:0 0 18px;color:#7a6266">' + intro + '</p>' +
    '<table style="border-collapse:collapse;font-size:14px;width:100%">' + filasHtml + '</table>' +
    '<p style="margin-top:24px;color:#b44a62;font-family:Georgia,serif;font-style:italic">' + esc(ajusteMail('mailSign', NOMBRE_TIENDA + ' · Donde laten las flores')) + '</p></div>';
}

function avisarTienda(p, asunto) {
  const para = PropertiesService.getScriptProperties().getProperty('EMAIL_AVISOS') || Session.getEffectiveUser().getEmail();
  const html = plantilla(asunto, 'Pedido <b>' + esc(p.id) + '</b> · ' + esc(p.fecha),
    filaEmail('Estado', p.estado) + filaEmail('Pago', p.pago) + filaEmail('Total', plata(p.total)) +
    filaEmail('Cliente', p.cliente) + filaEmail('Email', p.email) + filaEmail('Teléfono', p.telefono) +
    filaEmail('Recibe', p.destinatario) + filaEmail('Tel. de quien recibe', p.tel_destinatario) +
    filaEmail('Entrega', p.tipo_entrega) + filaEmail('Día', p.fecha_entrega) + filaEmail('Franja', p.franja) +
    filaEmail('Dirección', p.direccion) + filaEmail('Zona', p.barrio) + filaEmail('Indicaciones', p.indicaciones) +
    filaEmail('Dedicatoria', p.dedicatoria) + filaEmail('Firma', p.firma) +
    filaEmail('Productos', p.productos) + filaEmail('Subtotal', plata(p.subtotal)) +
    (Number(p.descuento) ? filaEmail('Descuento', '−' + plata(p.descuento) + (p.cupon ? ' (' + p.cupon + ')' : '')) : '') +
    filaEmail('Envío', Number(p.envio) ? plata(p.envio) : 'Gratis') + filaEmail('ID de pago Mercado Pago', p.mp_pago_id));
  const opts = { to: para, subject: '🌷 ' + asunto + ' · ' + p.id + ' · ' + plata(p.total), htmlBody: html, name: 'Tienda ' + NOMBRE_TIENDA };
  if (p.email) opts.replyTo = p.email;
  MailApp.sendEmail(opts);
}

function confirmarCliente(p) {
  if (!p.email) return;
  const transferencia = p.pago === 'transferencia';
  const intro = transferencia
    ? 'Recibimos tu pedido. ' + esc(p.nota_pago || 'Te mandamos los datos para transferir por WhatsApp.') + ' Apenas lo confirmemos empezamos a prepararlo.'
    : esc(ajusteMail('mailIntro', 'Recibimos tu pago y ya estamos preparando tus flores. Te avisamos cuando salgan a reparto.'));
  const html = plantilla('¡Gracias, ' + String(p.cliente).split(' ')[0] + '!', intro,
    filaEmail('Pedido', p.id) + filaEmail('Productos', p.productos) + filaEmail('Total', plata(p.total)) +
    filaEmail('Entrega', p.tipo_entrega) + filaEmail('Día', p.fecha_entrega) + filaEmail('Franja', p.franja) +
    filaEmail('Para', p.destinatario) + filaEmail('Dirección', [p.direccion, p.barrio].filter(String).join(' · ')));
  const para = PropertiesService.getScriptProperties().getProperty('EMAIL_AVISOS');
  const opts = { to: p.email, subject: ajusteMail('mailSubject', 'Tu pedido {pedido} en ' + NOMBRE_TIENDA).replace(/\{pedido\}/gi, p.id), htmlBody: html, name: NOMBRE_TIENDA };
  if (para) opts.replyTo = para;
  MailApp.sendEmail(opts);
}

/* ---------------- Reglas de precios (tamaños, extras, envíos, cupones) ---------------- */
// Se generan desde floreria/js/data.js. Si cambiás algo ahí, cambialo también acá.
// TIENDA_INICIO
const TIENDA = {
  "config": {
    "currency": "UYU",
    "freeShippingFrom": 0,
    "coupons": {},
    "bank": {
      "name": "A completar",
      "account": "A completar",
      "holder": "FlorLatte Plantas y Flores"
    },
    "sameDayExtra": 20,
    "paypalMerchant": "F88PST4RZJ858",
    "paypalRate": 40
  },
  "sizes": [
    {
      "id": "clasico",
      "name": "Clásico",
      "mult": 1
    },
    {
      "id": "deluxe",
      "name": "Deluxe",
      "mult": 1.35
    },
    {
      "id": "premium",
      "name": "Premium",
      "mult": 1.7
    }
  ],
  "addons": [
    {
      "id": "florero",
      "name": "Florero de vidrio soplado",
      "price": 890
    },
    {
      "id": "bombones",
      "name": "Bombones artesanales (12u)",
      "price": 650
    },
    {
      "id": "vela",
      "name": "Vela de soja · higo y cedro",
      "price": 720
    },
    {
      "id": "globo",
      "name": "Globo metalizado \"Te quiero\"",
      "price": 390
    },
    {
      "id": "osito",
      "name": "Osito de peluche",
      "price": 790
    }
  ],
  "builderFlowers": [
    {
      "type": "rose",
      "name": "Rosa",
      "price": 190
    },
    {
      "type": "peony",
      "name": "Peonía",
      "price": 420
    },
    {
      "type": "tulip",
      "name": "Tulipán",
      "price": 160
    },
    {
      "type": "sunflower",
      "name": "Girasol",
      "price": 210
    },
    {
      "type": "lily",
      "name": "Lilium",
      "price": 260
    },
    {
      "type": "hydrangea",
      "name": "Hortensia",
      "price": 340
    },
    {
      "type": "daisy",
      "name": "Margarita",
      "price": 90
    },
    {
      "type": "anemone",
      "name": "Anémona",
      "price": 180
    },
    {
      "type": "carnation",
      "name": "Clavel",
      "price": 110
    }
  ],
  "builderBase": 350,
  "wraps": [
    {
      "id": "kraft",
      "name": "Kraft"
    },
    {
      "id": "seda",
      "name": "Seda marfil"
    },
    {
      "id": "rosa",
      "name": "Rosa empolvado"
    },
    {
      "id": "salvia",
      "name": "Salvia"
    },
    {
      "id": "noche",
      "name": "Noche"
    }
  ],
  "plans": [
    {
      "id": "quincenal",
      "name": "Esencial",
      "freq": "Cada 15 días",
      "price": 1690
    },
    {
      "id": "semanal",
      "name": "Florista",
      "freq": "Cada semana",
      "price": 1490
    },
    {
      "id": "mensual",
      "name": "Detalle",
      "freq": "Una vez al mes",
      "price": 1890
    }
  ],
  "categories": [
    {
      "id": "ramos",
      "name": "Ramos"
    },
    {
      "id": "novias",
      "name": "Novias"
    },
    {
      "id": "rosas",
      "name": "Rosas"
    },
    {
      "id": "cajas",
      "name": "Cajas"
    },
    {
      "id": "floreros",
      "name": "En florero"
    },
    {
      "id": "plantas",
      "name": "Plantas"
    }
  ]
};
// TIENDA_FIN

/* ---------------- Zonas de envío iniciales (zona, precio, activo) ---------------- */
// ENVIOS_INICIO
const SEMILLA_ENVIOS = [
  ["Zona A", "Casabó, Pajas Blancas, La Paloma, Paso de la Arena, Punta Espinillo, Santiago Vázquez, Tres Ombúes, Victoria, Cerro, Villa del Cerro, Melilla", 260, "sí"],
  ["Zona B", "Colón, Abayubá, Cuchilla Pereyra, Conciliación, Lezica, Peñarol", 220, "sí"],
  ["Zona C", "Manga, Toledo Chico, Villa García, Punta de Rieles, Piedras Blancas", 260, "sí"],
  ["Zona D", "Barras de Carrasco, Carrasco, Carrasco Norte, Punta Gorda", 220, "sí"],
  ["Zona E", "Buceo, Pocitos Nuevo, Pocitos, Punta Carretas, Malvín, Malvín Norte, Parque Batlle, Villa Dolores", 150, "sí"],
  ["Zona F", "Barrio Sur, Centro, Ciudad Vieja, Cordón, Palermo, Parque Rodó, Villa Biarritz", 170, "sí"],
  ["Zona G", "Tres Cruces, Goes, La Blanqueada, Jacinto Vera, Reducto, La Comercial, Prado, Paso Molino, La Teja, Capurro, Aires Puros, Sayago, Belvedere", 180, "sí"],
  ["Zona H", "Atahualpa, Brazo Oriental, Casavalle, Las Acacias, Cerrito de la Victoria, Villa Española", 200, "sí"],
  ["Zona I", "Jardines del Hipódromo, Maroñas, Curva de Maroñas, Flor de Maroñas, Unión", 200, "sí"],
  ["Zona J", "Pando, Ciudad de la Costa", 340, "sí"],
  ["Centro de Las Piedras", "Centro de Las Piedras", 120, "sí"],
  ["Las Piedras", "Las Piedras", 180, "sí"],
  ["La Paz", "La Paz", 220, "sí"],
  ["18 de Mayo", "18 de Mayo", 220, "sí"],
  ["Progreso", "Progreso", 380, "sí"]
];
// ENVIOS_FIN

/* ---------------- Contenido inicial de la web (lo carga "Instalar o reparar hojas" si la hoja no existe) ---------------- */
const SEMILLA_RAMO = [
  ["Rosa", 190, "rojo, rosa, blanco, durazno", "sí"],
  ["Peonía", 420, "rosa, rosa claro, magenta", "sí"],
  ["Tulipán", 160, "coral, amarillo, blanco, violeta", "sí"],
  ["Girasol", 210, "amarillo", "sí"],
  ["Lilium", 260, "blanco, rosa", "sí"],
  ["Hortensia", 340, "celeste, lila, crema", "sí"],
  ["Margarita", 90, "blanco", "sí"],
  ["Anémona", 180, "blanco, fucsia", "sí"],
  ["Clavel", 110, "fucsia, naranja, rojo", "sí"],
  ["Armado (papel y eucalipto)", 350, "", "sí"]
];
const SEMILLA_TAMANOS = [
  ["Clásico", "Tal como en la foto", 0, "sí"],
  ["Deluxe", "+40% de flores", 35, "sí"],
  ["Premium", "El doble de impacto", 70, "sí"]
];
const SEMILLA_EXTRAS = [
  ["Florero de vidrio soplado", 890, "sí"],
  ["Bombones artesanales (12u)", 650, "sí"],
  ["Vela de soja · higo y cedro", 720, "sí"],
  ["Globo metalizado \"Te quiero\"", 390, "sí"],
  ["Osito de peluche", 790, "sí"]
];
const SEMILLA_OCASIONES = [
  ["Bodas", "", "sí"], ["Amor", "", "sí"], ["Cumpleaños", "", "sí"], ["Aniversario", "", "sí"],
  ["Nacimiento", "", "sí"], ["Gracias", "", "sí"], ["Condolencias", "", "sí"], ["Porque sí", "", "sí"]
];
const SEMILLA_PORTADA = [
  ["Foto", ""],
  ["Frase chica", "Atelier botánico · Las Piedras"],
  ["Título", "Donde *laten* las flores."],
  ["Frase en cursiva", "Nos encanta acompañarte"],
  ["Texto", "Ramos, plantas y flores armados a mano en nuestro espacio. Elegí, escribí tu dedicatoria y lo llevamos a quien más querés."],
  ["Aviso 1", "Envíos a domicilio o *retiro sin costo* en el atelier"],
  ["Aviso 2", "Coordinamos *cada entrega* con vos"],
  ["Aviso 3", "Entregas *todos los días*, también domingos"],
  ["Aviso 4", "Tarjeta con dedicatoria *de regalo* en cada pedido"],
  ["Dato 1", "Floristería / & vivero"],
  ["Dato 2", "Novias / ramos a medida"],
  ["Dato 3", "Hecho a mano / con amor en nuestro espacio"]
];
const SEMILLA_TEXTOS = [
  ["Dirección del local", "Av. Instrucciones del Año XVII 472, Las Piedras"],
  ["Ciudad", "Las Piedras, Canelones, Uruguay"],
  ["Horario", ""],
  ["Link de Google Maps", "https://maps.app.goo.gl/9gU6WRop4YNqKrVt9"],
  ["Cartel de entrega (debajo de los botones de la portada)", "automático"],
  ["Entrega en la ficha (con entrega en el día)", "automático"],
  ["Entrega en la ficha (sin entrega en el día)", "Entrega en 24 a 48 h"],
  ["Tarjeta en la ficha", "Tarjeta con dedicatoria incluida"],
  ["Cuidados (ramos)", "Cortá 2 cm de los tallos en diagonal, cambiá el agua cada dos días y alejá el ramo del sol directo y la fruta madura. Así dura hasta 10 días."],
  ["Cuidados (plantas)", "Ubicala con luz indirecta y regá cuando el sustrato esté seco al tacto. Evitá el sol directo del mediodía."],
  ["Envío y entrega", "Envío a domicilio con costo según tu barrio: lo ves al elegirlo en el checkout, antes de pagar. También podés retirar sin costo en nuestro local."],
  ["Garantía de frescura", "Si algo no llega perfecto, mandanos una foto dentro de las 48 h y lo reponemos sin costo."]
];
const SEMILLA_PREGUNTAS = [
  ["¿Hacen ramos de novia?", "Sí, es una de nuestras especialidades. Escribinos con al menos 3 semanas de anticipación: coordinamos una charla para conocer tu vestido, tu paleta y tu estilo, y diseñamos el ramo a tu medida.", "sí"],
  ["¿Cómo se coordina la entrega?", "Después de tu compra te escribimos por WhatsApp para acordar el día y el horario de entrega.", "sí"],
  ["¿Cuánto cuesta el envío?", "Depende del barrio: lo elegís en el checkout y ves el costo antes de pagar. Si la entrega es en el día se suman $20. También podés retirar sin costo en nuestro local.", "sí"],
  ["¿Puedo elegir la fecha y el horario de entrega?", "Sí. En el checkout elegís el día (hasta 10 días adelante) y una franja horaria de 3 horas.", "sí"],
  ["¿Las flores pueden ser distintas a la foto?", "Trabajamos con flor fresca de estación. Si alguna variedad no está disponible la reemplazamos por otra de igual o mayor valor, respetando la paleta.", "sí"],
  ["¿Qué pasa si el destinatario no está?", "Te avisamos por WhatsApp y coordinamos una segunda entrega sin costo, o lo dejamos con portería si nos autorizás.", "sí"],
  ["¿Cuánto duran las flores?", "Garantizamos 7 días de frescura. Si algo no está bien, mandanos una foto en las primeras 48 horas y lo reponemos.", "sí"]
];
const SEMILLA_SUSCRIPCIONES = [
  ["Esencial", "Cada 15 días", 1690, "Ramo de estación mediano, Envío incluido, Pausá cuando quieras", "no", "sí"],
  ["Florista", "Cada semana", 1490, "Ramo de estación grande, Envío incluido, Florero de regalo en el 1er envío", "sí", "sí"],
  ["Detalle", "Una vez al mes", 1890, "Ramo de autor premium, Envío incluido, Tarjeta personalizada", "no", "sí"]
];
const SEMILLA_AJUSTES = [
  ["Nombre de la tienda", "FlorLatte"],
  ["WhatsApp", "+598 97 204 598"],
  ["Mensaje de WhatsApp", "¡Hola FlorLatte! Quiero hacer un pedido 🌷"],
  ["Instagram", "florlatte.uy"],
  ["Email", ""],
  ["Logo (link de la foto)", ""],
  ["Color principal (botones y franjas)", "#6b2433"],
  ["Color de acento (detalles)", "#b44a62"],
  ["Color de fondo", "#f6efe9"],
  ["Recargo por entrega en el día ($)", 20],
  ["Cupón de bienvenida (código de la hoja Cupones; vacío = sin cupón)", ""],
  ["Asunto del mail al cliente ({pedido} = número de pedido)", "Tu pedido {pedido} en FlorLatte"],
  ["Mensaje del mail al cliente", "Recibimos tu pago y ya estamos preparando tus flores. Te avisamos cuando salgan a reparto."],
  ["Firma de los mails", "FlorLatte · Donde laten las flores"]
];
const SEMILLA_SECCIONES = [
  ["Franja de avisos", "sí"], ["Portada", "sí"], ["Destacados", "sí"], ["Ocasiones", "sí"], ["Tienda", "sí"],
  ["Arma tu ramo", "sí"], ["Suscripciones", "sí"], ["Significado de las flores", "sí"], ["El local", "sí"],
  ["Preguntas frecuentes", "sí"], ["Botón de WhatsApp", "sí"], ["Reseñas", "no"], ["Newsletter", "no"]
];
const SEMILLA_SIGNIFICADOS = [
  ["Rosa roja", "rojo", "Amor apasionado y admiración profunda.", "sí"],
  ["Girasol", "amarillo", "Alegría, lealtad y buena energía.", "sí"],
  ["Peonía", "rosa", "Prosperidad, romance y matrimonio feliz.", "sí"],
  ["Lilium blanco", "blanco", "Pureza, paz y acompañamiento.", "sí"],
  ["Tulipán", "coral", "Amor perfecto y nuevos comienzos.", "sí"],
  ["Hortensia", "celeste", "Gratitud sincera y comprensión.", "sí"]
];
const SEMILLA_PAPELES = [
  ["Kraft", "#d9c2a3", "sí"], ["Seda marfil", "#f5efe6", "sí"], ["Rosa empolvado", "#f1d3d9", "sí"], ["Salvia", "#c9d8c5", "sí"], ["Noche", "#2c2a2e", "sí"]
];
const SEMILLA_TODOS = [
  ["▸ Encabezado, navegación y generales","","",""],
  ["Saltar a la tienda","","",""],
  ["Novedades","","",""],
  ["Abrir menú","","",""],
  ["FlorLatte, inicio","","",""],
  ["Principal","","",""],
  ["Tienda","","",""],
  ["Ocasiones","","",""],
  ["Armá tu ramo","","",""],
  ["Suscripción","","",""],
  ["Atelier","","",""],
  ["Ayuda","","",""],
  ["Buscar","","",""],
  ["Cambiar tema","","",""],
  ["Usar tema oscuro","","",""],
  ["Usar tema claro","","",""],
  ["Favoritos","","",""],
  ["Carrito","","",""],
  ["Idioma","","",""],
  ["Menú","","",""],
  ["Cerrar","","",""],
  ["Cerrar menú","","",""],
  ["Cerrar carrito","","",""],
  ["Cerrar favoritos","","",""],
  ["Cerrar búsqueda","","",""],
  ["Cerrar filtros","","",""],
  ["Cerrar checkout","","",""],
  ["Volver arriba","","",""],
  ["Escribinos por WhatsApp","","",""],
  ["Lenguaje de las flores","","",""],
  ["Nuestro atelier","","",""],
  ["▸ Anuncios y portada","","",""],
  ["Envíos a domicilio o","","",""],
  ["retiro sin costo","","",""],
  ["en el atelier","","",""],
  ["Pedí antes de las {n}:{n} y","","",""],
  ["llega hoy","","",""],
  ["Usá","","",""],
  ["y obtené {n}% off","","",""],
  ["Tarjeta con dedicatoria","","",""],
  ["de regalo","","",""],
  ["en cada pedido","","",""],
  ["Atelier botánico · Las Piedras","","",""],
  ["Donde <em>laten</em> las flores.","","",""],
  ["Nos encanta acompañarte","","",""],
  ["Ramos, plantas y flores armados a mano en nuestro espacio. Elegí, escribí tu dedicatoria y lo llevamos a quien más querés.","","",""],
  ["Comprar flores","","",""],
  ["Pedí en las próximas","","",""],
  ["{n} h {n} min","","",""],
  ["{n} min","","",""],
  ["y llega hoy","","",""],
  ["Pedí ahora y llega","","",""],
  ["mañana a primera hora","","",""],
  ["Floristería","","",""],
  ["& vivero","","",""],
  ["Novias","","",""],
  ["ramos a medida","","",""],
  ["Hecho a mano","","",""],
  ["con amor en nuestro espacio","","",""],
  ["FlorLatte, donde laten las flores. Nos encanta acompañarte.","","",""],
  ["▸ Beneficios","","",""],
  ["Beneficios","","",""],
  ["Entrega en el día","","",""],
  ["Pedí antes de las {n}:{n}","","",""],
  ["Frescura {n} días","","",""],
  ["O te lo reponemos","","",""],
  ["Tarjeta gratis","","",""],
  ["Con tu dedicatoria","","",""],
  ["Pago seguro","","",""],
  ["Tarjetas y Mercado Pago","","",""],
  ["▸ Ocasiones","","",""],
  ["Para cada momento","","",""],
  ["Comprá por","","",""],
  ["ocasión","","",""],
  ["Bodas","","",""],
  ["Amor","","",""],
  ["Cumpleaños","","",""],
  ["Aniversario","","",""],
  ["Nacimiento","","",""],
  ["Gracias","","",""],
  ["Condolencias","","",""],
  ["Porque sí","","",""],
  ["▸ Tienda y filtros","","",""],
  ["Nuestra","","",""],
  ["colección","","",""],
  ["Categorías","","",""],
  ["Todo","","",""],
  ["Ramos","","",""],
  ["Rosas","","",""],
  ["Cajas","","",""],
  ["En florero","","",""],
  ["Plantas","","",""],
  ["Filtros","","",""],
  ["Ocasión","","",""],
  ["Color","","",""],
  ["Rojo","","",""],
  ["Rosa","","",""],
  ["Blanco","","",""],
  ["Amarillo","","",""],
  ["Naranja","","",""],
  ["Lila","","",""],
  ["Azul","","",""],
  ["Verde","","",""],
  ["Mix","","",""],
  ["Precio máximo","","",""],
  ["Solo entrega hoy","","",""],
  ["Solo ofertas","","",""],
  ["Limpiar filtros","","",""],
  ["Ordenar","","",""],
  ["Destacados","","",""],
  ["Menor precio","","",""],
  ["Mayor precio","","",""],
  ["Mejor valorados","","",""],
  ["A–Z","","",""],
  ["{n} productos","","",""],
  ["{n} producto","","",""],
  ["Hasta","","",""],
  ["Entrega hoy","","",""],
  ["Ofertas","","",""],
  ["Quitar filtro","","",""],
  ["No encontramos flores con esos filtros.","","",""],
  ["Probá quitar alguno o","","",""],
  ["ver todo el catálogo","","",""],
  ["Vistos recientemente","","",""],
  ["Agregar","","",""],
  ["Vista rápida","","",""],
  ["Ver","","",""],
  ["Agregar a favoritos","","",""],
  ["Quitar de favoritos","","",""],
  ["Llega hoy","","",""],
  ["Quedan {n}","","",""],
  ["¡Quedan {n}!","","",""],
  ["Agotado","","",""],
  ["{n} de {n}","","",""],
  ["{n} estrellas","","",""],
  ["Más vendido","","",""],
  ["Nuevo","","",""],
  ["A medida","","",""],
  ["Edición limitada","","",""],
  ["Favorito del florista","","",""],
  ["▸ Ficha de producto","","",""],
  ["Tocá para hacer zoom","","",""],
  ["Vista {n}","","",""],
  ["{n} · {n} reseñas","","",""],
  ["Tamaño","","",""],
  ["Clásico","","",""],
  ["Deluxe","","",""],
  ["Premium","","",""],
  ["Tal como en la foto","","",""],
  ["+{n}% de flores","","",""],
  ["El doble de impacto","","",""],
  ["Completá el regalo","","",""],
  ["opcional","","",""],
  ["Florero de vidrio soplado","","",""],
  ["Bombones artesanales ({n}u)","","",""],
  ["Vela de soja · higo y cedro","","",""],
  ["Globo metalizado \"Te quiero\"","","",""],
  ["Osito de peluche","","",""],
  ["Menos","","",""],
  ["Más","","",""],
  ["Agregar · {$}","","",""],
  ["Ya está todo en tu carrito","","",""],
  ["Ahorrás {$}","","",""],
  ["Pedilo ahora y","","",""],
  ["Llega","","",""],
  ["mañana","","",""],
  ["a primera hora","","",""],
  ["Entrega en {n} a {n} h","","",""],
  ["Tarjeta con dedicatoria incluida","","",""],
  ["¡Últimas {n} unidades!","","",""],
  ["Agotado por ahora. Escribinos y te avisamos cuando vuelva.","","",""],
  ["Cuidados","","",""],
  ["Cortá {n} cm de los tallos en diagonal, cambiá el agua cada dos días y alejá el ramo del sol directo y la fruta madura. Así dura hasta {n} días.","","",""],
  ["Ubicala con luz indirecta y regá cuando el sustrato esté seco al tacto. Evitá el sol directo del mediodía.","","",""],
  ["Envío y entrega","","",""],
  ["Envío a domicilio con costo según tu barrio: lo ves al elegirlo en el checkout, antes de pagar. Retiro sin costo en Av. Instrucciones del Año XVII {n}, Las Piedras.","","",""],
  ["Garantía de frescura","","",""],
  ["Si algo no llega perfecto, mandanos una foto dentro de las {n} h y lo reponemos sin costo.","","",""],
  ["▸ Favoritos, carrito y avisos","","",""],
  ["Guardado en favoritos","","",""],
  ["Todavía no guardaste nada","","",""],
  ["Tocá el corazón en cualquier producto para guardarlo acá.","","",""],
  ["Explorar la tienda","","",""],
  ["Agregar al carrito","","",""],
  ["Quitar","","",""],
  ["Agregado al carrito","","",""],
  ["Ver carrito","","",""],
  ["Tu carrito","","",""],
  ["Tu carrito está vacío","","",""],
  ["Llenalo de flores: tenemos ramos desde {$}","","",""],
  ["Ver la tienda","","",""],
  ["Cantidad","","",""],
  ["Quitar uno","","",""],
  ["Agregar uno","","",""],
  ["Eliminar","","",""],
  ["Producto eliminado","","",""],
  ["Deshacer","","",""],
  ["Sumá un detalle","","",""],
  ["Código de descuento","","",""],
  ["Aplicar","","",""],
  ["Cupón","","",""],
  ["aplicado · {n}% de descuento","","",""],
  ["aplicado · Envío gratis","","",""],
  ["Cupón aplicado","","",""],
  ["{n}% de descuento","","",""],
  ["{n}% de bienvenida","","",""],
  ["Envío gratis","","",""],
  ["Subtotal","","",""],
  ["Descuento","","",""],
  ["Envío","","",""],
  ["Se calcula según tu barrio","","",""],
  ["Total","","",""],
  ["Finalizar compra","","",""],
  ["Producto agotado","","",""],
  ["No hay más stock","","",""],
  ["▸ Búsqueda","","",""],
  ["No encontramos","","",""],
  [". Probá con \"rosas\", \"plantas\" o una ocasión como \"cumpleaños\".","","",""],
  ["El código","","",""],
  ["no existe o ya venció. Revisá que esté bien escrito.","","",""],
  ["Buscá rosas, girasoles, cumpleaños…","","",""],
  ["Populares:","","",""],
  ["Girasoles","","",""],
  ["Peonías","","",""],
  ["Caja","","",""],
  ["▸ Armá tu ramo","","",""],
  ["Diseñalo vos","","",""],
  ["Armá tu","","",""],
  ["ramo","","",""],
  ["Elegí tallo por tallo y mirá cómo queda en tiempo real. Nuestros floristas lo arman tal cual.","","",""],
  ["Flores","","",""],
  ["Papel","","",""],
  ["{n} tallos","","",""],
  ["{n} tallo","","",""],
  ["{$} c/u","","",""],
  ["Peonía","","",""],
  ["Tulipán","","",""],
  ["Girasol","","",""],
  ["Lilium","","",""],
  ["Hortensia","","",""],
  ["Margarita","","",""],
  ["Anémona","","",""],
  ["Clavel","","",""],
  ["Kraft","","",""],
  ["Seda marfil","","",""],
  ["Rosa empolvado","","",""],
  ["Salvia","","",""],
  ["Noche","","",""],
  ["Sorprendeme","","",""],
  ["Elegí al menos {n} tallos","","",""],
  ["Sumá flores para ver tu ramo","","",""],
  ["{n} tallos · se arma con eucalipto y papel kraft","","",""],
  ["{n} tallos · se arma con eucalipto y papel seda marfil","","",""],
  ["{n} tallos · se arma con eucalipto y papel rosa empolvado","","",""],
  ["{n} tallos · se arma con eucalipto y papel salvia","","",""],
  ["{n} tallos · se arma con eucalipto y papel noche","","",""],
  ["Tu ramo de autor","","",""],
  ["Tu ramo está en el carrito","","",""],
  ["Lo armamos tal cual lo diseñaste","","",""],
  ["Tu ramo personalizado","","",""],
  ["{n} tulipán","","",""],
  ["{n} hortensia","","",""],
  ["{n} clavel","","",""],
  ["papel rosa empolvado","","",""],
  ["papel noche","","",""],
  ["▸ Suscripción","","",""],
  ["Flores frescas,","","",""],
  ["siempre","","",""],
  ["Un ramo de estación diseñado por nuestros floristas, en tu puerta con la frecuencia que elijas. Sin permanencia.","","",""],
  ["El más elegido","","",""],
  ["Cada {n} días","","",""],
  ["Cada semana","","",""],
  ["Una vez al mes","","",""],
  ["Esencial","","",""],
  ["Florista","","",""],
  ["Detalle","","",""],
  ["por envío","","",""],
  ["Ramo de estación mediano","","",""],
  ["Ramo de estación grande","","",""],
  ["Ramo de autor premium","","",""],
  ["Envío incluido","","",""],
  ["Pausá cuando quieras","","",""],
  ["Florero de regalo en el {n}er envío","","",""],
  ["{n}% off en la tienda","","",""],
  ["Tarjeta personalizada","","",""],
  ["Suscribirme","","",""],
  ["Suscripción agregada","","",""],
  ["primer envío","","",""],
  ["cada {n} días","","",""],
  ["cada semana","","",""],
  ["una vez al mes","","",""],
  ["▸ Significados","","",""],
  ["El lenguaje de las flores","","",""],
  ["¿Qué <em>dice</em> cada flor?","","",""],
  ["Desde la época victoriana, cada flor tiene un mensaje. Tocá una para descubrirlo.","","",""],
  ["Rosa roja","","",""],
  ["Amor apasionado y admiración profunda.","","",""],
  ["Alegría, lealtad y buena energía.","","",""],
  ["Prosperidad, romance y matrimonio feliz.","","",""],
  ["Lilium blanco","","",""],
  ["Pureza, paz y acompañamiento.","","",""],
  ["Amor perfecto y nuevos comienzos.","","",""],
  ["Gratitud sincera y comprensión.","","",""],
  ["▸ Reseñas","","",""],
  ["Clientes","","",""],
  ["Lo que","","",""],
  ["nos dicen","","",""],
  ["Anterior","","",""],
  ["Siguiente","","",""],
  ["Compró","","",""],
  ["Plan Florista","","",""],
  ["“Pedí a las {n} y a las {n} ya estaban en la oficina de mi mamá. Las rosas duraron casi dos semanas.”","","",""],
  ["“Armé mi propio ramo con peonías y tulipanes y llegó idéntico a la vista previa. Impecable.”","","",""],
  ["“La suscripción semanal me cambió la casa. Cada viernes es una sorpresa distinta.”","","",""],
  ["“Atención por WhatsApp rapidísima. Me ayudaron a elegir para un aniversario y fue un éxito.”","","",""],
  ["“La caja es preciosa y la reutilicé. El seguimiento del pedido en tiempo real es un golazo.”","","",""],
  ["▸ Atelier","","",""],
  ["Nuestro espacio","","",""],
  ["Visitá nuestro","","",""],
  ["atelier","","",""],
  ["Somos floristería y vivero. Vení a elegir tus plantas, encargar el ramo de tu boda o simplemente a oler las flores de la semana.","","",""],
  ["Floristería & vivero","","",""],
  ["Plantas, flores de estación y ramos de novia a medida","","",""],
  ["Cómo llegar","","",""],
  ["Florero con peonías, tulipanes y orquídeas","","",""],
  ["Horario","","",""],
  ["▸ Preguntas frecuentes","","",""],
  ["Preguntas","","",""],
  ["frecuentes","","",""],
  ["¿No encontrás lo que buscás? Escribinos por WhatsApp y te respondemos en minutos.","","",""],
  ["¿Hacen ramos de novia?","","",""],
  ["Sí, es una de nuestras especialidades. Escribinos con al menos {n} semanas de anticipación: coordinamos una charla para conocer tu vestido, tu paleta y tu estilo, y diseñamos el ramo a medida. También hacemos boutonnieres y decoración floral.","","",""],
  ["¿Hasta qué hora puedo pedir para que llegue hoy?","","",""],
  ["Los pedidos confirmados antes de las {n}:{n} se entregan el mismo día, de lunes a sábado, según disponibilidad.","","",""],
  ["¿Cuánto cuesta el envío?","","",""],
  ["Depende del barrio: lo elegís en el checkout y ves el costo antes de pagar. Si la entrega es en el día se suman {$} También podés retirar sin costo en nuestro local.","","",""],
  ["¿Puedo elegir la fecha y el horario de entrega?","","",""],
  ["Sí. En el checkout elegís el día (hasta {n} días adelante) y una franja horaria de {n} horas.","","",""],
  ["¿Las flores pueden ser distintas a la foto?","","",""],
  ["Trabajamos con flor fresca de estación. Si alguna variedad no está disponible la reemplazamos por otra de igual o mayor valor, respetando la paleta.","","",""],
  ["¿Qué pasa si el destinatario no está?","","",""],
  ["Te avisamos por WhatsApp y coordinamos una segunda entrega sin costo, o lo dejamos con portería si nos autorizás.","","",""],
  ["¿Cuánto duran las flores?","","",""],
  ["Garantizamos {n} días de frescura. Si algo no está bien, mandanos una foto en las primeras {n} horas y lo reponemos.","","",""],
  ["▸ Newsletter y pie","","",""],
  ["{n}% off en tu primera compra","","",""],
  ["Sumate al club FlorLatte: novedades de temporada, cuidados y descuentos exclusivos.","","",""],
  ["Tu email","","",""],
  ["tu@email.com","","",""],
  ["Quiero mi {n}%","","",""],
  ["Revisá tu email","","",""],
  ["Escribilo con el formato nombre@dominio.com","","",""],
  ["¡Bienvenida al club!","","",""],
  ["Tu código: BIENVENIDA{n} ({n}% off)","","",""],
  ["Atelier botánico. Floristería & vivero en Las Piedras. Hecho con amor en nuestro espacio.","","",""],
  ["Instagram de FlorLatte","","",""],
  ["Threads de FlorLatte","","",""],
  ["Envíos y entregas","","",""],
  ["Cuidado de tus flores","","",""],
  ["Cambios y garantía","","",""],
  ["Preguntas frecuentes","","",""],
  ["Visitanos","","",""],
  ["Las Piedras, Canelones, Uruguay","","",""],
  ["FlorLatte Plantas y Flores. Todos los derechos reservados.","","",""],
  ["Medios de pago","","",""],
  ["Transferencia","","",""],
  ["▸ Pop-up de bienvenida","","",""],
  ["Bienvenida","","",""],
  ["Tu primer ramo con","","",""],
  ["{n}% off","","",""],
  ["Usá este código en el checkout. Vale para toda la tienda.","","",""],
  ["Empezar a comprar","","",""],
  ["▸ Checkout","","",""],
  ["Tus datos","","",""],
  ["Entrega","","",""],
  ["Dedicatoria","","",""],
  ["Pago","","",""],
  ["¿Quién envía y quién recibe?","","",""],
  ["Te mandamos la confirmación y el seguimiento por email y WhatsApp.","","",""],
  ["Nombre y apellido","","",""],
  ["Email","","",""],
  ["Celular","","",""],
  ["Quién recibe","","",""],
  ["Nombre del destinatario","","",""],
  ["Celular del destinatario","","",""],
  ["(opcional)","","",""],
  ["Solo lo usamos si no encontramos la dirección.","","",""],
  ["Completá este campo.","","",""],
  ["Ingresá un email válido, por ejemplo ana@email.com.","","",""],
  ["Ingresá un celular de al menos {n} dígitos.","","",""],
  ["Seguir comprando","","",""],
  ["Continuar","","",""],
  ["Volver","","",""],
  ["¿Cuándo y dónde?","","",""],
  ["Entregamos de lunes a sábado. Los domingos el taller descansa.","","",""],
  ["Día de entrega","","",""],
  ["Hoy","","",""],
  ["Forma de entrega","","",""],
  ["Envío a domicilio","","",""],
  ["El costo depende de tu barrio · entrega en el día +{$}","","",""],
  ["El costo depende de tu barrio","","",""],
  ["Por ahora no tenemos envíos online: escribinos por WhatsApp","","",""],
  ["Retiro en el local","","",""],
  ["Gratis","","",""],
  ["Barrio de entrega","","",""],
  ["¿En qué barrio entregamos?","","",""],
  ["Elegí el barrio…","","",""],
  ["Elegí el barrio de entrega.","","",""],
  ["Si la entrega es para hoy se suman {$} ¿Tu barrio no está? Escribinos por WhatsApp y lo coordinamos.","","",""],
  ["Franja horaria","","",""],
  ["Elegí una franja horaria para continuar.","","",""],
  ["Dirección","","",""],
  ["Calle, número y apartamento","","",""],
  ["Calle {n}, apto {n}","","",""],
  ["Indicaciones para el repartidor","","",""],
  ["Timbre {n}, dejar en portería si no está…","","",""],
  ["Envío:","","",""],
  ["Gratis (retiro)","","",""],
  ["elegí tu barrio","","",""],
  ["Envío (retiro)","","",""],
  ["Según barrio","","",""],
  ["Escribí tu dedicatoria","","",""],
  ["La imprimimos en papel de algodón y va en un sobre cerrado.","","",""],
  ["Diseño de tarjeta","","",""],
  ["Clásica","","",""],
  ["Botánica","","",""],
  ["Celebración","","",""],
  ["Mensaje","","",""],
  ["Escribí algo lindo…","","",""],
  ["Ideas: tocá una para usarla","","",""],
  ["Feliz cumpleaños, que este…","","",""],
  ["Gracias por estar siempre.","","",""],
  ["Te quiero hoy y todos los …","","",""],
  ["Mucha fuerza. Te abrazo a …","","",""],
  ["¡Bienvenido al mundo, chiq…","","",""],
  ["Firma","","",""],
  ["Con amor, Ana","","",""],
  ["Enviar como anónimo","","",""],
  ["Vista previa","","",""],
  ["Tu mensaje aparece acá…","","",""],
  ["Alguien que te quiere","","",""],
  ["De","","",""],
  ["Tu firma","","",""],
  ["Elegí cómo querés pagar.","","",""],
  ["Medio de pago","","",""],
  ["Tarjetas de crédito y débito, saldo de Mercado Pago, Abitab o RedPagos","","",""],
  ["Recomendado","","",""],
  ["Transferencia bancaria","","",""],
  ["Te mostramos los datos al confirmar. Preparamos tu pedido cuando recibimos el comprobante.","","",""],
  ["Vas a pagar en el sitio seguro de Mercado Pago. Nosotros nunca vemos los datos de tu tarjeta.","","",""],
  ["Te mandamos la confirmación por email con los datos para transferir.","","",""],
  ["Pagar {$} con Mercado Pago","","",""],
  ["Confirmar pedido · {$}","","",""],
  ["Procesando…","","",""],
  ["Tu pedido","","",""],
  ["Pago protegido · Garantía de frescura {n} días","","",""],
  ["Vista previa sin servidor:","","",""],
  ["el pago se simula. Publicada en Netlify, este paso te lleva a Mercado Pago.","","",""],
  ["Procesando tu pago…","","",""],
  ["No cierres esta ventana.","","",""],
  ["Te llevamos a Mercado Pago…","","",""],
  ["Cuando termines de pagar volvés automáticamente a la tienda.","","",""],
  ["Confirmando tu pago…","","",""],
  ["Estamos verificando el pago con Mercado Pago.","","",""],
  ["No pudimos conectarnos. Revisá tu conexión a internet e intentá de nuevo.","","",""],
  ["La tienda todavía no está conectada a la planilla. Escribinos para hacer tu pedido.","","",""],
  ["No pudimos crear tu pedido. Intentá de nuevo en unos minutos.","","",""],
  ["Entregamos todos los días, también los domingos.","","",""],
  ["Tarjeta","","",""],
  ["Crédito o débito, a través de Mercado Pago. También saldo de Mercado Pago, Abitab o RedPagos.","","",""],
  ["PayPal","","",""],
  ["Pagás en dólares con tu cuenta PayPal o tarjeta internacional.","","",""],
  ["Vas a pagar en el sitio seguro de PayPal. Tipo de cambio: {n} US$ = {$}","","",""],
  ["Pagar US{$} con PayPal","","",""],
  ["Pagar {$} con tarjeta","","",""],
  ["Te llevamos a PayPal…","","",""],
  ["Estamos verificando el pago con PayPal.","","",""],
  ["El pago con tarjeta todavía no está activado. Escribinos por WhatsApp para hacer tu pedido.","","",""],
  ["El pago con PayPal todavía no está activado. Elegí tarjeta o escribinos.","","",""],
  ["PayPal no respondió. Tu pedido quedó guardado: intentá de nuevo o pagá con tarjeta.","","",""],
  ["Mercado Pago no respondió. Tu pedido quedó guardado: intentá pagar de nuevo o elegí PayPal.","","",""],
  ["Los pedidos confirmados antes de las {n}:{n} se entregan el mismo día, todos los días de la semana, según disponibilidad.","","",""],
  ["No se hizo ningún cobro. Tu carrito sigue guardado: podés intentar de nuevo.","","",""],
  ["Estamos esperando la confirmación del pago. Si pagaste en Abitab o RedPagos puede demorar unas horas. Te avisamos por email apenas se acredite.","","",""],
  ["Entregas","","",""],
  ["todos los días","","",""],
  [", también domingos","","",""],
  ["▸ Resultado","","",""],
  ["¡Gracias,","","",""],
  ["! Tu pedido","","",""],
  ["está en marcha","","",""],
  ["¡Listo! Tu pedido","","",""],
  ["quedó reservado","","",""],
  ["Tu pago","","",""],
  ["está en proceso","","",""],
  ["El pago","","",""],
  ["no se completó","","",""],
  ["Pedido","","",""],
  ["Te enviamos la confirmación a","","",""],
  [". Te avisamos cuando salga a reparto.","","",""],
  ["Transferí el total y mandanos el comprobante. Apenas lo confirmemos empezamos a preparar tus flores.","","",""],
  ["Si pagaste en Abitab o RedPagos puede demorar unas horas. Te avisamos por email cuando se acredite.","","",""],
  ["No se hizo ningún cobro. Tu carrito sigue guardado: podés intentar de nuevo o elegir transferencia.","","",""],
  ["Pagado","","",""],
  ["En preparación","","",""],
  ["En camino","","",""],
  ["Entregado","","",""],
  ["Banco","","",""],
  ["Cuenta","","",""],
  ["Titular","","",""],
  ["Importe","","",""],
  ["Referencia","","",""],
  ["A completar","","",""],
  ["Para","","",""],
  ["Sin mensaje","","",""],
  ["retiro en el local","","",""],
  ["Intentar de nuevo","","",""],
  ["Volver a la tienda","","",""],
  ["▸ Errores que devuelve la planilla","","",""],
  ["El carrito está vacío.","","",""],
  ["Uno de los productos ya no está disponible. Revisá tu carrito.","","",""],
  ["Tu ramo personalizado necesita al menos {n} tallos.","","",""],
  ["Elegí un barrio de envío válido.","","",""],
  ["Hiciste muchos pedidos seguidos. Esperá unos minutos o escribinos.","","",""],
  ["El pago con Mercado Pago todavía no está activado. Elegí transferencia o escribinos.","","",""],
  ["No pudimos identificar la tienda. Recargá la página e intentá de nuevo.","","",""],
  ["Mercado Pago no respondió. Tu pedido quedó guardado: intentá pagar de nuevo o elegí transferencia.","","",""],
  ["No pudimos procesar el pedido. Intentá de nuevo en unos minutos.","","",""],
  ["▸ Productos del catálogo","","",""],
  ["Ramo de Novia Rosé","","",""],
  ["Rosas rosa pálido, lisianthus y eucalipto, atado a mano con cinta de raso. Lo diseñamos junto a vos según tu vestido y tu estilo.","","",""],
  ["rosas · lisianthus · eucalipto · cinta de raso","","",""],
  ["Ramo de Novia Lilium","","",""],
  ["Lilium y rosas blancas con verdes de estación. Clásico, luminoso y con un perfume suave que acompaña todo el día.","","",""],
  ["lilium · rosas blancas · ruscus","","",""],
  ["Ramo de Novia Orquídeas","","",""],
  ["Orquídeas, tulipanes y paniculata en tonos blush. Delicado y distinto, inspirado en nuestro logo.","","",""],
  ["orquídeas · tulipanes · paniculata · eucalipto","","",""],
  ["Rosas Eternas","","",""],
  ["Doce rosas rojas de tallo largo, envueltas en papel kraft con lazo de raso verde botella. El clásico que nunca falla.","","",""],
  ["{n} rosas Freedom · eucalipto · gypsophila","","",""],
  ["Jardín de Peonías","","",""],
  ["Peonías Sarah Bernhardt en su punto justo de apertura, con eucalipto plateado. Temporada limitada.","","",""],
  ["{n} peonías · {n} rosas spray · eucalipto baby blue","","",""],
  ["Sol de Mañana","","",""],
  ["Girasoles y margaritas que levantan cualquier día. Ideal para cumpleaños y felicitaciones.","","",""],
  ["{n} girasoles · {n} margaritas · follaje de estación","","",""],
  ["Blanco Sereno","","",""],
  ["Lilium y rosas blancas en una composición sobria y luminosa, para acompañar con respeto.","","",""],
  ["{n} lilium · {n} rosas blancas · ruscus","","",""],
  ["Caja Rosé","","",""],
  ["Sombrerera de terciopelo con rosas en tonos blush. Lista para regalar, no necesita florero.","","",""],
  ["{n} rosas · gypsophila · caja reutilizable","","",""],
  ["Tulipanes de Ámsterdam","","",""],
  ["Tulipanes importados en una paleta alegre de coral, rosa y blanco. Se siguen abriendo en casa.","","",""],
  ["{n} tulipanes holandeses","","",""],
  ["Lavanda & Miel","","",""],
  ["Lavanda perfumada con margaritas crema. Un ramo campestre que aromatiza toda la casa.","","",""],
  ["lavanda fresca · margaritas · paniculata","","",""],
  ["Orquídea Phalaenopsis","","",""],
  ["Orquídea de dos varas en maceta de cerámica. Florece durante meses con riego semanal.","","",""],
  ["{n} varas · maceta de cerámica {n}cm","","",""],
  ["Monstera Deliciosa","","",""],
  ["La planta de interior favorita: hojas grandes y caladas en maceta de terracota.","","",""],
  ["planta de {n}cm · maceta de terracota {n}cm","","",""],
  ["Hortensias Azules","","",""],
  ["Hortensias de estación en florero de vidrio. Volumen y frescura en una pieza lista para exhibir.","","",""],
  ["{n} hortensias · florero incluido","","",""],
  ["Bienvenido Bebé","","",""],
  ["Caja en tonos pastel para celebrar la llegada. Incluye tarjeta de bienvenida ilustrada.","","",""],
  ["hortensias · rosas spray · margaritas","","",""],
  ["Pasión Infinita","","",""],
  ["Veinticuatro rosas rojas Explorer en caja negra de terciopelo. Para los momentos que se recuerdan.","","",""],
  ["{n} rosas Explorer · caja de terciopelo","","",""],
  ["Atardecer Toscano","","",""],
  ["Rosas durazno, claveles coral y ranúnculos naranja. Cálido, vibrante y con mucho movimiento.","","",""],
  ["{n} rosas · {n} claveles · {n} ranúnculos","","",""],
  ["Jardín Silvestre","","",""],
  ["Anémonas, margaritas y lavanda como recién cortadas del campo. Cada ramo es distinto.","","",""],
  ["anémonas · margaritas · lavanda · follaje silvestre","","",""],
  ["Trío de Suculentas","","",""],
  ["Tres suculentas en una maceta de cerámica blanca. Casi no necesitan cuidados.","","",""],
  ["{n} suculentas · maceta {n}cm","","",""],
  ["Sansevieria","","",""],
  ["Purifica el aire y tolera la poca luz. La planta perfecta para oficinas y principiantes.","","",""],
  ["planta de {n}cm · maceta {n}cm","","",""],
  ["Lirios Rosados","","",""],
  ["Lilium rosados de perfume intenso en florero de vidrio, con rosas spray y verdes.","","",""],
  ["{n} lilium · rosas spray · florero","","",""],
  ["Mini Gracias","","",""],
  ["Un detalle chiquito con un mensaje enorme. Margaritas y paniculata en papel de seda.","","",""],
  ["{n} margaritas · paniculata","","",""],
  ["Docena Blush","","",""],
  ["Doce rosas rosa pálido con eucalipto. Romántico, delicado y moderno.","","",""],
  ["{n} rosas Pink Mondial · eucalipto","","",""],
  ["Caja Arcoíris","","",""],
  ["Una explosión de color: girasoles, claveles, rosas y hortensias en caja kraft.","","",""],
  ["{n} tallos variados · caja kraft","","",""],
  ["Arreglo floral","","",""],
  ["Ramo de peonías y rosas","","",""],
  ["Ramo de autor (armado por el cliente)","","",""]
];

const SEMILLA_DESTACADOS = [
  ["Entrega coordinada", "Acordamos día y horario con vos", "sí"],
  ["Frescura 7 días", "O te lo reponemos", "sí"],
  ["Tarjeta gratis", "Con tu dedicatoria", "sí"],
  ["Pago seguro", "Tarjetas y Mercado Pago", "sí"]
];

/* ---------------- Productos iniciales (los carga "Instalar") ---------------- */
// SEMILLA_INICIO
const SEMILLA = [
  ["novia-rose","Ramo de Novia Rosé","Novias",4900,"","","sí","Rosas rosa pálido, lisianthus y eucalipto, atado a mano con cinta de raso. Lo diseñamos junto a vos según tu vestido y tu estilo.","rosas · lisianthus · eucalipto · cinta de raso","Bodas","Rosa","A medida","no","",1],
  ["novia-blanca","Ramo de Novia Lilium","Novias",5200,"","","sí","Lilium y rosas blancas con verdes de estación. Clásico, luminoso y con un perfume suave que acompaña todo el día.","lilium · rosas blancas · ruscus","Bodas","Blanco","","no","",2],
  ["novia-orquideas","Ramo de Novia Orquídeas","Novias",5900,"","","sí","Orquídeas, tulipanes y paniculata en tonos blush. Delicado y distinto, inspirado en nuestro logo.","orquídeas · tulipanes · paniculata · eucalipto","Bodas","Rosa","Nuevo","no","",3],
  ["rosas-eternas","Rosas Eternas","Rosas",2890,"",24,"sí","Doce rosas rojas de tallo largo, envueltas en papel kraft con lazo de raso verde botella. El clásico que nunca falla.","12 rosas Freedom · eucalipto · gypsophila","Amor, Aniversario","Rojo","Más vendido","sí","",4],
  ["jardin-peonias","Jardín de Peonías","Ramos",3990,"",6,"sí","Peonías Sarah Bernhardt en su punto justo de apertura, con eucalipto plateado. Temporada limitada.","7 peonías · 3 rosas spray · eucalipto baby blue","Aniversario, Amor, Porque sí","Rosa","Nuevo","sí","",5],
  ["sol-de-manana","Sol de Mañana","Ramos",2190,"",30,"sí","Girasoles y margaritas que levantan cualquier día. Ideal para cumpleaños y felicitaciones.","5 girasoles · 8 margaritas · follaje de estación","Cumpleaños, Gracias, Porque sí","Amarillo","","sí","",6],
  ["blanco-sereno","Blanco Sereno","Ramos",3290,"",14,"sí","Lilium y rosas blancas en una composición sobria y luminosa, para acompañar con respeto.","4 lilium · 8 rosas blancas · ruscus","Condolencias, Gracias","Blanco","","sí","",7],
  ["caja-rose","Caja Rosé","Cajas",3490,"",9,"sí","Sombrerera de terciopelo con rosas en tonos blush. Lista para regalar, no necesita florero.","18 rosas · gypsophila · caja reutilizable","Amor, Aniversario, Cumpleaños","Rosa","Más vendido","sí","",8],
  ["tulipanes-amsterdam","Tulipanes de Ámsterdam","Ramos",2590,2990,18,"sí","Tulipanes importados en una paleta alegre de coral, rosa y blanco. Se siguen abriendo en casa.","15 tulipanes holandeses","Porque sí, Cumpleaños","Mix","-13%","sí","",9],
  ["lavanda-miel","Lavanda & Miel","Ramos",1990,"",21,"sí","Lavanda perfumada con margaritas crema. Un ramo campestre que aromatiza toda la casa.","lavanda fresca · margaritas · paniculata","Gracias, Porque sí","Lila","","sí","",10],
  ["orquidea-phalaenopsis","Orquídea Phalaenopsis","Plantas",2790,"",11,"sí","Orquídea de dos varas en maceta de cerámica. Florece durante meses con riego semanal.","2 varas · maceta de cerámica 14cm","Gracias, Nacimiento, Porque sí","Rosa","","sí","",11],
  ["monstera","Monstera Deliciosa","Plantas",2490,"",8,"sí","La planta de interior favorita: hojas grandes y caladas en maceta de terracota.","planta de 60cm · maceta de terracota 20cm","Porque sí, Gracias","Verde","","no","",12],
  ["hortensias-azules","Hortensias Azules","En florero",3190,"",12,"sí","Hortensias de estación en florero de vidrio. Volumen y frescura en una pieza lista para exhibir.","5 hortensias · florero incluido","Nacimiento, Gracias, Porque sí","Azul","","sí","",13],
  ["bienvenido-bebe","Bienvenido Bebé","Cajas",2690,"",10,"sí","Caja en tonos pastel para celebrar la llegada. Incluye tarjeta de bienvenida ilustrada.","hortensias · rosas spray · margaritas","Nacimiento","Azul","","sí","",14],
  ["pasion-infinita","Pasión Infinita","Cajas",5490,"",3,"sí","Veinticuatro rosas rojas Explorer en caja negra de terciopelo. Para los momentos que se recuerdan.","24 rosas Explorer · caja de terciopelo","Amor, Aniversario","Rojo","Edición limitada","sí","",15],
  ["atardecer-toscano","Atardecer Toscano","Ramos",2790,"",16,"sí","Rosas durazno, claveles coral y ranúnculos naranja. Cálido, vibrante y con mucho movimiento.","6 rosas · 5 claveles · 4 ranúnculos","Cumpleaños, Porque sí","Naranja","","sí","",16],
  ["jardin-silvestre","Jardín Silvestre","Ramos",2390,"",13,"sí","Anémonas, margaritas y lavanda como recién cortadas del campo. Cada ramo es distinto.","anémonas · margaritas · lavanda · follaje silvestre","Porque sí, Gracias, Cumpleaños","Mix","Favorito del florista","sí","",17],
  ["trio-suculentas","Trío de Suculentas","Plantas",1290,"",40,"sí","Tres suculentas en una maceta de cerámica blanca. Casi no necesitan cuidados.","3 suculentas · maceta 16cm","Gracias, Porque sí","Verde","","sí","",18],
  ["sansevieria","Sansevieria","Plantas",1890,"",15,"sí","Purifica el aire y tolera la poca luz. La planta perfecta para oficinas y principiantes.","planta de 50cm · maceta 18cm","Porque sí","Verde","","no","",19],
  ["lirios-rosados","Lirios Rosados","En florero",2990,"",9,"sí","Lilium rosados de perfume intenso en florero de vidrio, con rosas spray y verdes.","5 lilium · rosas spray · florero","Cumpleaños, Aniversario","Rosa","","sí","",20],
  ["mini-gracias","Mini Gracias","Ramos",1290,"",50,"sí","Un detalle chiquito con un mensaje enorme. Margaritas y paniculata en papel de seda.","10 margaritas · paniculata","Gracias, Porque sí","Blanco","","sí","",21],
  ["docena-blush","Docena Blush","Rosas",2890,"",19,"sí","Doce rosas rosa pálido con eucalipto. Romántico, delicado y moderno.","12 rosas Pink Mondial · eucalipto","Amor, Cumpleaños, Aniversario","Rosa","","sí","",22],
  ["caja-arcoiris","Caja Arcoíris","Cajas",3790,"",7,"sí","Una explosión de color: girasoles, claveles, rosas y hortensias en caja kraft.","20 tallos variados · caja kraft","Cumpleaños, Porque sí","Mix","Nuevo","sí","",23]
];
// SEMILLA_FIN
