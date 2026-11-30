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
if (typeof module !== 'undefined' && module.exports) module.exports = RolmezCore;
