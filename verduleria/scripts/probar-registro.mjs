// Prueba del registro (google-apps-script/Registro.gs) con Google y Mercado Pago simulados.
// Uso: node scripts/probar-registro.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../google-apps-script/Registro.gs', import.meta.url), 'utf8');
const T = {
  Productos: [['Nombre', 'Categoría', 'Precio', 'Se vende por', 'Se pide de a', 'Foto', 'Destacado', 'Orgánico', 'A la venta'], ['Tomate perita', 'Verduras', 95, 'kg', 0.5, '', 'Sí', 'No', 'Sí'], ['Combo del mes', 'Combos', 750, 'combo', 1, '', 'Sí', 'No', 'Sí'], ['Rúcula', 'Verduras', 80, 'atado', 1, '', 'No', 'No', 'No']],
  Ajustes: [['Dato', 'Valor'], ['Costo de envío', 90], ['Envío gratis desde', 1000]],
  // planilla instalada antes del cobro: Pedidos con 15 columnas
  Pedidos: [['Fecha', 'N.º de pedido', 'Estado', 'Nombre', 'Teléfono', 'Entrega', 'Para cuándo', 'Pago', 'Productos', 'Subtotal', 'Envío', 'Total', 'Socio del Club', 'Aclaraciones', 'Etiqueta']],
  Socios: [['Fecha de alta', 'Estado', 'Pago hasta', 'Nombre', 'Teléfono', 'Dirección', 'Pago'], [new Date(), 'Activa', '', 'Socia', '098 765 432', 'x', 'Transferencia']],
};
const fmt = () => ({ setFontWeight: () => fmt(), setBackground: () => fmt(), setFontColor: () => fmt() });
const hoja = (n) => T[n] && ({
  getLastRow: () => T[n].length, getLastColumn: () => T[n][0].length, getMaxRows: () => 1000, setFrozenRows() {}, appendRow: (f) => T[n].push(f),
  getDataRange: () => ({ getValues: () => T[n] }),
  getRange: (r, c, nr = 1, nc = 1) => ({
    getValues: () => T[n].slice(r - 1, r - 1 + nr).map((f) => { const o = f.slice(c - 1, c - 1 + nc); while (o.length < nc) o.push(''); return o; }),
    setValues: (v) => { v.forEach((f, i) => f.forEach((x, j) => { (T[n][r - 1 + i] ||= [])[c - 1 + j] = x; })); return fmt(); },
    setValue: (v) => { T[n][r - 1][c - 1] = v; }, setDataValidation() {}, setNumberFormat() {},
  }),
});
const props = {}; const mails = []; const mp = { pagos: {}, pedidos: [] };
const g = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: hoja, insertSheet: hoja, getOwner: () => ({ getEmail: () => 'duenia@example.com' }) }), newDataValidation: () => ({ requireValueInList: () => ({ build: () => ({}) }) }) },
  MailApp: { sendEmail: (a, s, b) => mails.push({ a, s, b }), getRemainingDailyQuota() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x@example.com' }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ContentService: { createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }), MimeType: { JSON: 1 } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => (props[k] = v), deleteProperty: (k) => delete props[k] }) },
  Utilities: { base64EncodeWebSafe: (s) => Buffer.from(s, 'utf8').toString('base64url'), Charset: { UTF_8: 1 } },
  UrlFetchApp: { getRequest() {}, fetch: (url, o) => {
    if (!/^Bearer TOKEN-SECRETO$/.test(o.headers.Authorization)) return { getResponseCode: () => 401, getContentText: () => '{}' };
    if (url.endsWith('/checkout/preferences')) { const b = JSON.parse(o.payload); mp.pedidos.push(b); return { getResponseCode: () => 201, getContentText: () => JSON.stringify({ init_point: 'https://www.mercadopago.com.uy/checkout/v1/redirect?pref_id=1' }) }; }
    const id = url.split('/').pop(); return mp.pagos[id] ? { getResponseCode: () => 200, getContentText: () => JSON.stringify(mp.pagos[id]) } : { getResponseCode: () => 404, getContentText: () => '{}' };
  } },
  console: { error() {} },
};
const api = new Function(...Object.keys(g), src + ';return {doPost,doGet,configurar};')(...Object.values(g));
const post = (o, parameter = {}) => api.doPost({ parameter, postData: { contents: JSON.stringify(o) } });
const get = (parameter) => api.doGet({ parameter });
const REG = 'https://script.google.com/macros/s/AKfycbx/exec';
const pedido = (extra = {}) => ({ tipo: 'pedido', web: 'https://huerta.netlify.app', registro: REG, cobrar: 'mercadopago', numero: 'P-1203-1111', nombre: 'Ana', telefono: '099 111 222', entrega: 'Calle 1', cuando: 'Lo antes posible', pago: 'Débito, crédito o Mercado Pago', productos: [{ cantidad: '1,5 kg', cantidadNumero: 1.5, nombre: 'Tomate perita', importe: 1 }, { cantidad: '1 combo', cantidadNumero: 1, nombre: 'combo del mes', importe: 1 }], subtotal: 2, envio: 0, total: 2, socio: false, aclaraciones: '', ...extra });
const ok = (cond, msg) => console.log((cond ? 'OK   ' : 'FALLA') + ' ' + msg);

api.configurar();
ok(T.Pedidos[0].length === 16 && T.Pedidos[0][15] === 'Estado del pago', 'agrega la columna "Estado del pago" a una planilla ya instalada');
ok(get({ estado: '1' }).mercadopago === false, 'sin token informa que Mercado Pago no está conectado');
let r = post(pedido({ numero: 'P-1203-0001' }));
ok(r.ok && r.pago === '' && T.Pedidos[1][11] === 2, 'sin token no cobra: anota el pedido como siempre');
props.MP_ACCESS_TOKEN = 'TOKEN-SECRETO';
ok(get({ estado: '1' }).mercadopago === true, 'con token informa que Mercado Pago está conectado');

r = post(pedido());
const fila = T.Pedidos[2]; const pref = mp.pedidos[0];
ok(r.pago.startsWith('https://www.mercadopago.com.uy/'), 'devuelve el enlace de pago');
ok(fila[9] === 893 && fila[10] === 90 && fila[11] === 983, `recalcula con precios de la planilla: subtotal ${fila[9]}, envío ${fila[10]}, total ${fila[11]} (el navegador mandó 2)`);
ok(pref.items[0].unit_price === 983 && pref.items[0].currency_id === 'UYU' && pref.external_reference === 'P-1203-1111', 'cobra el total recalculado, en UYU, con el número de pedido');
ok(pref.back_urls.success === 'https://huerta.netlify.app/?pago=P-1203-1111' && pref.notification_url === REG, 'vuelve a la tienda y avisa al registro');
ok(fila[15] === 'Esperando el pago (Mercado Pago)', 'queda "Esperando el pago"');

r = post(pedido({ numero: 'P-1203-2222', telefono: '+598 98 765 432' }));
ok(T.Pedidos[3][10] === 0 && T.Pedidos[3][12] === 'Sí', 'a un socio no le cobra envío');
r = post(pedido({ numero: 'P-1203-3333', productos: [{ cantidad: '1 atado', cantidadNumero: 1, nombre: 'Rúcula', importe: 80 }] }));
ok(r.ok && r.pago === '' && T.Pedidos[4][15] === '', 'producto fuera de venta: no cobra online y el pedido queda anotado');
r = post(pedido({ numero: 'P-1203-4444', productos: [{ cantidad: 'x', cantidadNumero: -3, nombre: 'Tomate perita', importe: 1 }] }));
ok(r.pago === '', 'cantidad inválida: no cobra');
r = post(pedido({ numero: 'P-1203-5555', pago: 'Efectivo al recibir', cobrar: undefined }));
ok(r.pago === '' && T.Pedidos[6][11] === 2 && mp.pedidos.length === 2, 'efectivo o transferencia: no toca Mercado Pago');

const antes = mails.length;
mp.pagos['777'] = { status: 'approved', external_reference: 'P-1203-1111', transaction_amount: 983, currency_id: 'UYU' };
post({ type: 'payment', data: { id: 777 } });
ok(T.Pedidos[2][15] === 'Pagado (Mercado Pago, pago 777)' && mails.length === antes + 1 && mails.at(-1).s.startsWith('Pago recibido P-1203-1111'), 'aviso de Mercado Pago: marca Pagado y manda mail');
post({ type: 'payment', data: { id: 777 } });
ok(mails.length === antes + 1, 'un aviso repetido no manda otro mail');
mp.pagos['888'] = { status: 'approved', external_reference: 'P-1203-2222', transaction_amount: 5, currency_id: 'UYU' };
api.doPost({ parameter: { topic: 'payment', id: '888' }, postData: { contents: '' } });
ok(String(T.Pedidos[3][15]).startsWith('REVISAR'), 'pago por menos del total: no lo da por pagado y pide revisar');
mp.pagos['889'] = { status: 'approved', external_reference: 'P-1203-2222', transaction_amount: 893, currency_id: 'UYU' };
ok(get({ pago: 'P-1203-9999', payment_id: '889' }).pagado === false, 'no acepta un pago de otro pedido');
ok(get({ pago: 'P-1203-2222', payment_id: '889' }).pagado === true && T.Pedidos[3][15].startsWith('Pagado'), 'al volver de pagar, la tienda confirma el pago');
post({ type: 'payment', data: { id: 123456 } });
ok(true, 'un aviso de un pago inexistente no rompe nada');
ok(get({ telefono: '098765432' }).socio === true, 'la consulta de socios sigue funcionando');
ok(!JSON.stringify(T).includes('TOKEN-SECRETO') && !mails.some((m) => m.b.includes('TOKEN-SECRETO')), 'el token no aparece en la planilla ni en los mails');
