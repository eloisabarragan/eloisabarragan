/* ============================================================================
   Rolmez · tienda online
   Todo el contenido (productos, textos, colores, envíos, pagos) llega desde la
   planilla de Google Sheets. Este archivo solo lo dibuja.
   ========================================================================== */
(function () {
  'use strict';

  var C = window.RolmezCore;
  var API = String((window.ROLMEZ_CONFIG || {}).API_URL || '').trim();
  var DEMO = !API;

  /* ------------------------------ utilidades ------------------------------ */
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function safeUrl(u) { u = String(u || '').trim(); return /^\s*(javascript|data|vbscript):/i.test(u) ? '' : u; }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('rolmez_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('rolmez_' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function money(n) {
    var sym = (cat && cat.config.moneda_simbolo) || '$';
    return sym + ' ' + Number(n || 0).toLocaleString('es-UY', { maximumFractionDigits: 2 });
  }
  function em(text) { // *palabra* → cursiva de color; si no hay asteriscos, destaca la última palabra
    var t = esc(text);
    if (/\*[^*]+\*/.test(t)) return t.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return t.replace(/(\S+)\s*$/, '<em>$1</em>');
  }
  function paragraphs(text) { return String(text || '').split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function prose(text) {
    var out = '', list = [];
    var flush = function () { if (list.length) { out += '<ul>' + list.join('') + '</ul>'; list = []; } };
    String(text || '').split(/\n/).forEach(function (l) {
      l = l.trim();
      if (/^[-•]\s+/.test(l)) { list.push('<li>' + esc(l.replace(/^[-•]\s+/, '')) + '</li>'); return; }
      flush();
      if (/^##\s+/.test(l)) out += '<h2>' + esc(l.replace(/^##\s+/, '')) + '</h2>';
      else if (l) out += '<p>' + esc(l) + '</p>';
    });
    flush();
    return out;
  }

  var I = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    heart: '<path d="M12 20.5C5 15.5 3 12 3 8.8 3 6 5.2 4 7.8 4c1.7 0 3.2.9 4.2 2.3C13 4.9 14.5 4 16.2 4 18.8 4 21 6 21 8.8c0 3.2-2 6.7-9 11.7z"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
    card: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M7 15h3"/>',
    shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3z"/><path d="m9 12 2 2 4-4"/>',
    home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
    shop: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7.5 8.500000000000002 6 8.5-6"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    insta: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".6"/>',
    fb: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
    tiktok: '<path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.600000000000001 2 4.2 4.5 4.5"/>',
    share: '<path d="M12 15V4m-4 4 4-4 4 4M5 13v6h14v-6"/>',
    wa: '<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>'
  };
  function ico(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + I[n] + '</svg>'; }

  /* ------------------------------ estado ---------------------------------- */
  var cat = null;
  var cart = store.get('carrito', []);
  var favs = store.get('favoritos', []);
  var coupon = store.get('cupon', null);
  var form = store.get('datos', {});
  var app = $('#app');
  var heroTimer = null;

  function prod(id) { return cat.productos.filter(function (p) { return p.id === id; })[0]; }
  function price(p) { return p.oferta != null ? p.oferta : p.precio; }
  function pct(p) { return Math.round((1 - p.oferta / p.precio) * 100); }
  function img(p) { return safeUrl(p.imagenes[0]) || ''; }
  function wa(text) { var n = String(cat.config.whatsapp || '').replace(/\D/g, ''); return n ? 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '') : ''; }
  function tienda() { return cat.config.nombre_tienda || 'Rolmez'; }

  /* A dónde lleva un "Enlace" escrito en la planilla */
  function linkTo(v) {
    var k = C.slug(v || '');
    if (!k || k === 'tienda' || k === 'productos') return '#/tienda';
    if (k === 'sale' || k === 'ofertas') return '#/tienda?f=sale';
    if (k === 'novedades' || k === 'nuevo' || k === 'new-in') return '#/tienda?f=nuevo';
    if (/^(https?:|mailto:|tel:|#)/i.test(String(v).trim())) return safeUrl(v);
    if (cat.categorias.some(function (c) { return c.slug === k; })) return '#/tienda?cat=' + k;
    if (cat.paginas.some(function (p) { return p.slug === k; })) return '#/p/' + k;
    if (['nosotros', 'preguntas', 'contacto', 'favoritos'].indexOf(k) > -1) return '#/' + k;
    return '#/tienda?q=' + encodeURIComponent(v);
  }

  /* ------------------------------ servidor -------------------------------- */
  function api(data) {
    if (DEMO) return new Promise(function (res) { setTimeout(function () { res(demoApi(data)); }, 500); });
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); });
  }
  /* En modo demo la web hace las mismas cuentas que haría la planilla, pero no guarda nada */
  function demoApi(d) {
    var T = window.ROLMEZ_SEED;
    if (d.accion === 'cupon') return C.findCoupon(T, d.codigo, d.subtotal, new Date());
    if (d.accion === 'suscribir') return { ok: true };
    if (d.accion === 'estado') return { ok: true, estadoPago: 'Pendiente', demo: true };
    if (d.accion === 'pedido') {
      var r = C.computeOrder(T, d, new Date());
      if (!r.ok) return r;
      var falta = C.validateCustomer(d, r);
      if (falta) return { ok: false, error: falta };
      var cfg = C.readConfig(T.configuracion);
      var resp = { ok: true, demo: true, numero: 'R-DEMO', codigo: 'demo', pago: r.pago, total: r.total, subtotal: r.subtotal, cupon: r.cupon, ajuste: r.ajuste, envio: r.envio,
        items: r.items.map(function (i) { return { nombre: i.nombre, variante: i.variante, cantidad: i.cantidad, total: i.total }; }) };
      if (r.pago === 'transferencia') resp.transferencia = { banco: cfg.transferencia_banco, tipo: cfg.transferencia_tipo_cuenta, cuenta: cfg.transferencia_cuenta, titular: cfg.transferencia_titular, instrucciones: cfg.transferencia_instrucciones };
      if (r.pago === 'efectivo') resp.efectivo = { texto: cfg.efectivo_instrucciones };
      return resp;
    }
    return { ok: false, error: 'Acción desconocida.' };
  }

  /* ------------------------------ tema ------------------------------------ */
  function applyTheme() {
    var c = cat.config, root = document.documentElement.style;
    var color = function (v) { return /^#[0-9a-f]{3,8}$/i.test(String(v).trim()) ? String(v).trim() : ''; };
    [['--primary', c.color_principal], ['--accent', c.color_secundario], ['--bg', c.color_fondo], ['--ink', c.color_texto]].forEach(function (p) {
      if (color(p[1])) root.setProperty(p[0], color(p[1]));
    });
    var fonts = [];
    [['--f-title', c.fuente_titulos, 'Playfair Display', 'Georgia, serif'], ['--f-text', c.fuente_textos, 'Outfit', 'system-ui, sans-serif']].forEach(function (f) {
      var name = String(f[1] || '').trim();
      if (!name || !/^[\w ]+$/.test(name)) return;
      root.setProperty(f[0], '"' + name + '", ' + f[3]);
      if (name !== f[2]) fonts.push(name.replace(/ /g, '+') + ':400,400i,500,600,700');
    });
    if (fonts.length && !$('#gfonts')) {
      var l = document.createElement('link');
      l.id = 'gfonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css?family=' + fonts.join('|') + '&display=swap';
      document.head.appendChild(l);
    }
    var bg = color(c.color_fondo);
    if (bg) $('meta[name=theme-color]').setAttribute('content', bg);
    if (safeUrl(c.logo_url)) $('#logo').src = C.imageUrl(c.logo_url);
  }

  /* ------------------------------ marco fijo ------------------------------ */
  function renderChrome() {
    var c = cat.config;
    // barra de anuncios
    var msgs = String(c.anuncios || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    var bar = $('#anuncios');
    bar.hidden = !msgs.length;
    if (msgs.length) {
      var row = msgs.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('');
      while (row.length < 1200) row += row;
      bar.innerHTML = '<div class="anuncios__track"><div>' + row + '</div><div aria-hidden="true">' + row + '</div></div>';
      $$('.anuncios__track > div', bar).forEach(function (d) { d.style.display = 'inline-flex'; });
      // velocidad constante y cómoda de leer (unos 22 px por segundo), sin importar cuántos mensajes haya
      var ancho = $('.anuncios__track > div', bar).offsetWidth;
      if (ancho) $('.anuncios__track', bar).style.animationDuration = Math.round(ancho / 22) + 's';
    }
    // navegación
    var haySale = cat.productos.some(function (p) { return p.oferta != null; });
    var hayNuevo = cat.productos.some(function (p) { return p.nuevo; });
    $('#nav').innerHTML =
      '<div class="nav__drop"><button type="button" aria-haspopup="true">Tienda ' + ico('chev') + '</button><div class="nav__panel"><ul>' +
      '<li><a href="#/tienda"><img src="' + esc(img(cat.productos[0] || { imagenes: [] })) + '" alt=""><span>Todos los productos</span><small>' + cat.productos.length + '</small></a></li>' +
      cat.categorias.map(function (k) { return '<li><a href="#/tienda?cat=' + k.slug + '"><img src="' + esc(safeUrl(k.imagen)) + '" alt="" loading="lazy"><span>' + esc(k.nombre) + '</span><small>' + k.cantidad + '</small></a></li>'; }).join('') +
      '</ul></div></div>' +
      (hayNuevo ? '<a href="#/tienda?f=nuevo">Novedades</a>' : '') +
      (haySale ? '<a class="sale" href="#/tienda?f=sale">Sale</a>' : '') +
      '<a href="#/nosotros">Nosotros</a><a href="#/contacto">Contacto</a>';
    $('.header__menu').innerHTML = ico('menu');
    $('#tools').innerHTML =
      '<button class="icon-btn" data-action="search" aria-label="Buscar">' + ico('search') + '</button>' +
      '<a class="icon-btn only-desk" href="#/favoritos" aria-label="Favoritos">' + ico('heart') + '<span class="badge-n" data-fav-n hidden></span></a>' +
      '<button class="icon-btn" data-action="cart" aria-label="Abrir carrito">' + ico('bag') + '<span class="badge-n" data-cart-n hidden></span></button>';
    // menú móvil
    $('#menu').innerHTML =
      '<div class="drawer__head"><img src="' + esc($('#logo').src) + '" alt="' + esc(tienda()) + '" style="height:38px;width:auto"><button class="icon-btn" data-action="close-all" aria-label="Cerrar">' + ico('x') + '</button></div>' +
      '<div class="drawer__body menu-links">' +
      '<a href="#/tienda">Todos los productos ' + ico('arrow') + '</a>' +
      (hayNuevo ? '<a href="#/tienda?f=nuevo">Novedades ' + ico('arrow') + '</a>' : '') +
      (haySale ? '<a href="#/tienda?f=sale" style="color:var(--primary)">Sale ' + ico('arrow') + '</a>' : '') +
      '<h3>Categorías</h3><div class="sub">' + cat.categorias.map(function (k) { return '<a href="#/tienda?cat=' + k.slug + '">' + esc(k.nombre) + '<small>' + k.cantidad + '</small></a>'; }).join('') + '</div>' +
      '<h3>Rolmez</h3><div class="sub"><a href="#/nosotros">Nosotros</a><a href="#/preguntas">Preguntas frecuentes</a>' +
      cat.paginas.map(function (p) { return '<a href="#/p/' + p.slug + '">' + esc(p.titulo) + '</a>'; }).join('') + '<a href="#/contacto">Contacto</a></div></div>';
    // barra inferior (celular)
    $('#tabbar').innerHTML =
      '<a href="#/" data-tab="">' + ico('home') + 'Inicio</a><a href="#/tienda" data-tab="tienda">' + ico('shop') + 'Tienda</a>' +
      '<button data-action="search">' + ico('search') + 'Buscar</button>' +
      '<a href="#/favoritos" data-tab="favoritos">' + ico('heart') + 'Favoritos<span class="badge-n" data-fav-n hidden></span></a>' +
      '<button data-action="cart">' + ico('bag') + 'Carrito<span class="badge-n" data-cart-n hidden></span></button>';
    // pie
    var social = '';
    if (c.instagram) social += '<a href="https://instagram.com/' + esc(String(c.instagram).replace(/^@/, '')) + '" target="_blank" rel="noopener" aria-label="Instagram">' + ico('insta') + '</a>';
    if (safeUrl(c.facebook)) social += '<a href="' + esc(safeUrl(c.facebook)) + '" target="_blank" rel="noopener" aria-label="Facebook">' + ico('fb') + '</a>';
    if (c.tiktok) social += '<a href="https://tiktok.com/@' + esc(String(c.tiktok).replace(/^@/, '')) + '" target="_blank" rel="noopener" aria-label="TikTok">' + ico('tiktok') + '</a>';
    if (wa()) social += '<a href="' + esc(wa('¡Hola ' + tienda() + '!')) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ico('wa') + '</a>';
    var pays = [];
    if (cat.pagos.transferencia) pays.push('Transferencia');
    if (cat.pagos.efectivo) pays.push('Efectivo');
    if (cat.pagos.mercadopago) pays.push('Mercado Pago');
    $('#footer').innerHTML = '<div class="footer__in">' +
      '<div><img class="footer__logo" src="' + (safeUrl(c.logo_url) ? esc(C.imageUrl(c.logo_url)) : 'assets/logo-claro.svg') + '" alt="' + esc(tienda()) + '"><p>' + esc(c.descripcion || c.eslogan || '') + '</p><div class="social">' + social + '</div></div>' +
      '<div><h4>Tienda</h4><ul><li><a href="#/tienda">Todos los productos</a></li>' + cat.categorias.slice(0, 5).map(function (k) { return '<li><a href="#/tienda?cat=' + k.slug + '">' + esc(k.nombre) + '</a></li>'; }).join('') + '</ul></div>' +
      '<div><h4>Ayuda</h4><ul>' + (cat.preguntas.length ? '<li><a href="#/preguntas">Preguntas frecuentes</a></li>' : '') +
      cat.paginas.map(function (p) { return '<li><a href="#/p/' + p.slug + '">' + esc(p.titulo) + '</a></li>'; }).join('') + '<li><a href="#/nosotros">Nosotros</a></li><li><a href="#/contacto">Contacto</a></li></ul></div>' +
      '<div><h4>Contacto</h4><ul>' +
      (wa() ? '<li><a href="' + esc(wa()) + '" target="_blank" rel="noopener">WhatsApp +' + esc(String(c.whatsapp).replace(/\D/g, '')) + '</a></li>' : '') +
      (c.email ? '<li><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a></li>' : '') +
      (c.direccion ? '<li>' + esc(c.direccion) + '</li>' : '') + (c.horario ? '<li>' + esc(c.horario) + '</li>' : '') + '</ul></div>' +
      '<div class="footer__bar"><span>© ' + new Date().getFullYear() + ' ' + esc(tienda()) + ' · Hecho con ♥ en Uruguay</span><div class="pays">' + pays.map(function (p) { return '<span>' + p + '</span>'; }).join('') + '</div></div></div>';
    // botón de WhatsApp y aviso de demo
    $$('.wa, .demo').forEach(function (n) { n.remove(); });
    if (wa()) document.body.insertAdjacentHTML('beforeend', '<a class="wa" href="' + esc(wa('¡Hola ' + tienda() + '! Tengo una consulta 😊')) + '" target="_blank" rel="noopener" aria-label="Escribinos por WhatsApp">' + ico('wa') + '</a>');
    if (DEMO && !sessionStorage.getItem('rolmez_demo_x')) document.body.insertAdjacentHTML('beforeend', '<div class="demo"><span><b>Modo demo</b> · productos de ejemplo</span><button data-action="demo-x" aria-label="Cerrar aviso">×</button></div>');
    document.title = tienda() + (c.eslogan ? ' · ' + c.eslogan : '');
    badges();
    renderCart();
  }

  function badges() {
    var n = cart.reduce(function (a, l) { return a + l.cantidad; }, 0);
    $$('[data-cart-n]').forEach(function (b) { b.textContent = n; b.hidden = !n; });
    $$('[data-fav-n]').forEach(function (b) { b.textContent = favs.length; b.hidden = !favs.length; });
  }

  /* ------------------------------ piezas ---------------------------------- */
  function card(p) {
    var out = p.stock === 0, sale = p.oferta != null;
    var tags = (out ? '<span class="tag tag--out">Agotado</span>' : '') + (sale ? '<span class="tag tag--sale">−' + pct(p) + '%</span>' : '') +
      (p.nuevo ? '<span class="tag tag--new">Nuevo</span>' : '') + (p.etiqueta ? '<span class="tag">' + esc(p.etiqueta) + '</span>' : '');
    var href = '#/producto/' + encodeURIComponent(p.id);
    var second = safeUrl(p.imagenes[1]);
    return '<article class="card' + (out ? ' is-out' : '') + '">' +
      '<a class="card__media" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + esc(img(p)) + '" alt="" loading="lazy" decoding="async">' + (second ? '<img src="' + esc(second) + '" alt="" loading="lazy" decoding="async">' : '') + '</a>' +
      '<div class="tags">' + tags + '</div>' +
      '<button class="fav' + (favs.indexOf(p.id) > -1 ? ' is-on' : '') + '" data-action="fav" data-id="' + esc(p.id) + '" aria-label="Guardar en favoritos" aria-pressed="' + (favs.indexOf(p.id) > -1) + '">' + ico('heart') + '</button>' +
      (out ? '' : p.variantes.length
        ? '<a class="card__add" href="' + href + '">' + ico('plus') + '<span>Elegir opciones</span></a>'
        : '<button class="card__add" data-action="add" data-id="' + esc(p.id) + '" aria-label="Agregar ' + esc(p.nombre) + ' al carrito">' + ico('bag') + '<span>Agregar</span></button>') +
      '<div class="card__body"><span class="card__cat">' + esc(p.categoria) + '</span><a class="card__name" href="' + href + '">' + esc(p.nombre) + '</a>' + priceHtml(p) + '</div></article>';
  }
  function priceHtml(p) {
    return '<div class="price">' + (p.oferta != null ? '<span class="now">' + money(p.oferta) + '</span><s>' + money(p.precio) + '</s>' : '<span>' + money(p.precio) + '</span>') + '</div>';
  }
  function head(eyebrow, title, href, linkText, rail) {
    return '<div class="head reveal"><div><div class="eyebrow">' + esc(eyebrow) + '</div><h2 class="title">' + em(title) + '</h2></div>' +
      (rail ? '<div class="rail-nav"><button data-action="rail" data-d="-1" aria-label="Anterior">' + ico('left') + '</button><button data-action="rail" data-d="1" aria-label="Siguiente">' + ico('arrow') + '</button></div>'
        : href ? '<a class="link" href="' + href + '"><span>' + esc(linkText || 'Ver todo') + '</span>' + ico('arrow') + '</a>' : '') + '</div>';
  }
  function empty(icon, title, text, cta) {
    return '<div class="empty"><div class="empty__i">' + ico(icon) + '</div><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p>' + (cta || '<a class="btn" href="#/tienda">Ver la tienda</a>') + '</div>';
  }
  function crumbs(list) {
    return '<nav class="crumbs" aria-label="Estás en"><a href="#/">Inicio</a>' + list.map(function (c) { return '<span>' + (c[1] ? '<a href="' + c[1] + '">' + esc(c[0]) + '</a>' : esc(c[0])) + '</span>'; }).join('') + '</nav>';
  }

  /* ------------------------------ inicio ---------------------------------- */
  function vHome() {
    var c = cat.config, P = cat.productos;
    var nuevos = P.filter(function (p) { return p.nuevo; });
    var dest = P.filter(function (p) { return p.destacado; });
    var sale = P.filter(function (p) { return p.oferta != null; });
    var heros = cat.banners.filter(function (b) { return b.tipo === 'principal'; });
    var promos = cat.banners.filter(function (b) { return b.tipo === 'promo'; }).slice(0, 3);
    if (!heros.length) heros = [{ etiqueta: tienda(), titulo: c.eslogan || tienda(), texto: c.descripcion, boton: 'Ver la tienda', enlace: 'tienda', imagen: img(P[0] || { imagenes: [] }) }];

    var seal = esc((tienda() + ' ✦ hecho con amor ✦ ').toUpperCase());
    var h = '<section class="hero" aria-roledescription="carrusel"><div class="hero__box">' + heros.map(function (b, i) {
      var T = i ? 'h2' : 'h1';
      return '<div class="hero__slide' + (i ? '' : ' is-on') + '"' + (/^#[0-9a-f]{3,8}$/i.test(b.color) ? ' style="--slide:' + b.color + '"' : '') + '>' +
        '<div class="hero__txt">' + (b.etiqueta ? '<span class="pill">' + esc(b.etiqueta) + '</span>' : '<span></span>') + '<' + T + '>' + em(b.titulo) + '</' + T + '>' +
        '<p>' + esc(b.texto) + '</p><div class="hero__cta"><a class="btn" href="' + esc(linkTo(b.enlace)) + '">' + esc(b.boton || 'Ver más') + ico('arrow') + '</a>' +
        (i === 0 && sale.length ? '<a class="btn btn--light" href="#/tienda?f=sale">Ver ofertas</a>' : '') + '</div></div>' +
        '<div class="hero__img">' + (safeUrl(b.imagen) ? '<img src="' + esc(safeUrl(b.imagen)) + '" alt=""' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + '>' : '') + '</div></div>';
    }).join('') +
      '<svg class="hero__seal" viewBox="0 0 100 100" aria-hidden="true"><defs><path id="seal" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0"/></defs><text><textPath href="#seal" textLength="232">' + seal + '</textPath></text><path transform="translate(50 51) scale(.9)" fill="currentColor" d="M0 9C-8 3-10-1-10-4.5-10-7.5-7.6-10-4.6-10-2.7-10-1-9 0-7.4 1-9 2.7-10 4.6-10 7.6-10 10-7.5 10-4.5 10-1 8 3 0 9z"/></svg>' +
      (heros.length > 1 ? '<div class="hero__nav">' + heros.map(function (b, i) { return '<button class="hero__dot' + (i ? '' : ' is-on') + '" data-action="hero" data-i="' + i + '" aria-label="Ver banner ' + (i + 1) + '"></button>'; }).join('') + '</div>' +
        '<div class="hero__arrows"><button data-action="hero" data-i="prev" aria-label="Banner anterior">' + ico('left') + '</button><button data-action="hero" data-i="next" aria-label="Banner siguiente">' + ico('arrow') + '</button></div>' : '') +
      '</div></section>';

    var perkIcons = ['truck', 'card', 'shield', 'heart'];
    var perks = [1, 2, 3, 4].map(function (n) { return String(c['beneficio_' + n] || '').split('|'); }).filter(function (p) { return p[0].trim(); });
    if (perks.length) h += '<div class="wrap"><ul class="perks reveal" style="--n:' + perks.length + '">' + perks.map(function (p, i) {
      return '<li class="perk"><span class="perk__i">' + ico(perkIcons[i]) + '</span><div><b>' + esc(p[0].trim()) + '</b><span>' + esc((p[1] || '').trim()) + '</span></div></li>';
    }).join('') + '</ul></div>';

    if (cat.categorias.length) h += '<section class="section wrap">' + head('Categorías', c.titulo_categorias || 'Encontrá lo tuyo', '#/tienda', 'Ver todo') +
      '<div class="cats reveal">' + cat.categorias.map(function (k) {
        return '<a class="cat" href="#/tienda?cat=' + k.slug + '"><div class="cat__img"><img src="' + esc(safeUrl(k.imagen)) + '" alt="" loading="lazy"></div><b>' + esc(k.nombre) + '</b><small>' + k.cantidad + (k.cantidad === 1 ? ' producto' : ' productos') + '</small></a>';
      }).join('') + '</div></section>';

    if (nuevos.length) h += '<section class="section section--tight wrap">' + head('Novedades', c.titulo_novedades || 'Recién llegados', '', '', nuevos.length > 4) +
      '<div class="rail reveal">' + nuevos.map(card).join('') + '</div></section>';

    if (promos.length) h += '<section class="section wrap"><div class="bento bento--' + promos.length + ' reveal">' + promos.map(function (b) {
      return '<a class="promo" href="' + esc(linkTo(b.enlace)) + '"' + (/^#[0-9a-f]{3,8}$/i.test(b.color) ? ' style="--slide:' + b.color + '"' : '') + '>' +
        (safeUrl(b.imagen) ? '<img src="' + esc(safeUrl(b.imagen)) + '" alt="" loading="lazy">' : '') +
        '<div>' + (b.etiqueta ? '<span class="pill">' + esc(b.etiqueta) + '</span>' : '') + '<h3>' + esc(b.titulo) + '</h3><span class="link">' + esc(b.boton || 'Ver más') + ico('arrow') + '</span></div></a>';
    }).join('') + '</div></section>';

    if (dest.length) h += '<section class="section section--tight wrap">' + head('Los más elegidos', c.titulo_destacados || 'Nuestros favoritos', '#/tienda', 'Ver toda la tienda') +
      '<div class="grid reveal">' + dest.slice(0, 8).map(card).join('') + '</div></section>';

    if (sale.length) h += '<section class="section band"><div class="wrap">' + head('Sale', c.titulo_sale || 'Oportunidades imperdibles', '', '', true) +
      '<div class="rail reveal">' + sale.map(card).join('') + '</div></div></section>';

    h += aboutBlock(false) + quotesBlock();

    h += '<section class="section section--tight wrap"><div class="news reveal"><div><div class="eyebrow">Newsletter</div><h2 class="title">' + em(c.newsletter_titulo || 'Enterate primero') + '</h2><p>' + esc(c.newsletter_texto || '') + '</p></div>' +
      '<form data-form="news" novalidate><input type="email" name="email" placeholder="tu@email.com" aria-label="Tu email" required><input class="hp" type="text" name="sitio_web" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Suscribirme</button></form></div></section>';
    return h;
  }

  function aboutBlock(full) {
    var c = cat.config;
    if (!c.nosotros_texto) return '';
    return '<section class="section wrap"><div class="about"><div class="about__img reveal">' + (safeUrl(c.nosotros_imagen) ? '<img src="' + esc(C.imageUrl(c.nosotros_imagen)) + '" alt="" loading="lazy">' : '') + '</div>' +
      '<div class="reveal"><div class="eyebrow">Nosotros</div>' + (full ? '<h1 class="title">' : '<h2 class="title">') + em(c.nosotros_titulo || 'Nuestra historia') + (full ? '</h1>' : '</h2>') + paragraphs(c.nosotros_texto) +
      '<div class="about__cta">' + (c.instagram ? '<a class="btn" href="https://instagram.com/' + esc(String(c.instagram).replace(/^@/, '')) + '" target="_blank" rel="noopener">' + ico('insta') + 'Seguinos en Instagram</a>' : '') +
      '<a class="btn btn--ghost" href="#/tienda">Ver la tienda</a></div></div></div></section>';
  }
  function quotesBlock() {
    if (!cat.opiniones.length) return '';
    return '<section class="section section--tight wrap">' + head('Opiniones', 'Lo que dicen de nosotras') + '<div class="quotes reveal">' + cat.opiniones.slice(0, 6).map(function (o) {
      return '<figure class="quote" style="margin:0"><div class="stars" aria-label="' + o.estrellas + ' de 5 estrellas">' + '★★★★★'.slice(0, o.estrellas) + '</div><p>“' + esc(o.texto) + '”</p><b data-i="' + esc((o.nombre || '♥').charAt(0).toUpperCase()) + '">' + esc(o.nombre) + '</b></figure>';
    }).join('') + '</div></section>';
  }

  /* ------------------------------ tienda ---------------------------------- */
  function vShop(q) {
    var list = cat.productos.slice(), title = 'Toda la tienda', desc = '', trail = [['Tienda']];
    var k = q.cat && cat.categorias.filter(function (c) { return c.slug === q.cat; })[0];
    if (k) { list = list.filter(function (p) { return C.slug(p.categoria) === k.slug; }); title = k.nombre; desc = k.descripcion; trail = [['Tienda', '#/tienda'], [k.nombre]]; }
    if (q.f === 'sale') { list = list.filter(function (p) { return p.oferta != null; }); if (!k) { title = 'Sale'; trail = [['Tienda', '#/tienda'], ['Sale']]; } }
    if (q.f === 'nuevo') { list = list.filter(function (p) { return p.nuevo; }); if (!k) { title = 'Novedades'; trail = [['Tienda', '#/tienda'], ['Novedades']]; } }
    if (q.q) {
      var words = C.norm(q.q).split('_').filter(Boolean);
      list = list.filter(function (p) { var t = C.norm(p.nombre + ' ' + p.categoria + ' ' + p.descripcion + ' ' + p.etiqueta); return words.every(function (w) { return t.indexOf(w) > -1; }); });
      title = 'Resultados para “' + q.q + '”'; trail = [['Tienda', '#/tienda'], ['Búsqueda']];
    }
    var orden = q.orden || 'rel';
    if (orden === 'menor') list.sort(function (a, b) { return price(a) - price(b); });
    if (orden === 'mayor') list.sort(function (a, b) { return price(b) - price(a); });
    if (orden === 'az') list.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    if (orden === 'rel') list.sort(function (a, b) { return (a.stock === 0) - (b.stock === 0); });

    var url = function (o) {
      var n = { cat: q.cat, f: q.f, q: q.q, orden: q.orden };
      for (var key in o) n[key] = o[key];
      var s = Object.keys(n).filter(function (key) { return n[key]; }).map(function (key) { return key + '=' + encodeURIComponent(n[key]); }).join('&');
      return '#/tienda' + (s ? '?' + s : '');
    };
    var chip = function (label, href, on) { return '<a class="chip' + (on ? ' is-on' : '') + '" href="' + href + '">' + esc(label) + '</a>'; };
    var haySale = cat.productos.some(function (p) { return p.oferta != null; }), hayNuevo = cat.productos.some(function (p) { return p.nuevo; });
    return '<div class="wrap"><header class="page-head">' + crumbs(trail) + '<h1 class="title">' + (q.q ? esc(title) : em(title)) + '</h1>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</header>' +
      '<div class="chips">' + chip('Todo', url({ cat: '', q: '' }), !q.cat) + cat.categorias.map(function (c) { return chip(c.nombre, url({ cat: c.slug, q: '' }), q.cat === c.slug); }).join('') + '</div>' +
      '<div class="toolbar"><div class="chips" style="margin:0;padding:0">' + (hayNuevo ? chip('✦ Nuevos', url({ f: q.f === 'nuevo' ? '' : 'nuevo' }), q.f === 'nuevo') : '') + (haySale ? chip('% Sale', url({ f: q.f === 'sale' ? '' : 'sale' }), q.f === 'sale') : '') + '</div>' +
      '<div style="display:flex;align-items:center;gap:12px"><span class="only-desk">' + list.length + (list.length === 1 ? ' producto' : ' productos') + '</span>' +
      '<select class="select" data-sort aria-label="Ordenar productos">' + [['rel', 'Destacados'], ['menor', 'Menor precio'], ['mayor', 'Mayor precio'], ['az', 'A → Z']].map(function (o) { return '<option value="' + o[0] + '"' + (orden === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
      (list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : empty('search', 'No encontramos nada', 'Probá con otra palabra o mirá todo lo que tenemos en la tienda.', '<a class="btn" href="#/tienda">Ver todos los productos</a>')) + '</div>';
  }

  /* ------------------------------ producto -------------------------------- */
  function vProduct(id) {
    var p = prod(id);
    if (!p) return '<div class="wrap">' + empty('search', 'Este producto ya no está', 'Puede que se haya agotado o cambiado de nombre.') + '</div>';
    var out = p.stock === 0, sale = p.oferta != null, k = C.slug(p.categoria);
    var tags = (sale ? '<span class="tag tag--sale">−' + pct(p) + '%</span>' : '') + (p.nuevo ? '<span class="tag tag--new">Nuevo</span>' : '') + (p.etiqueta ? '<span class="tag">' + esc(p.etiqueta) + '</span>' : '');
    var imgs = p.imagenes.map(safeUrl).filter(Boolean);
    var t = cat.pagos.transferencia && cat.pagos.transferencia.descuento > 0 ? cat.pagos.transferencia.descuento : 0;
    var stock = out ? '<p class="stock stock--out">Sin stock por ahora</p>' : p.stock != null && p.stock <= 5 ? '<p class="stock stock--low">¡Quedan solo ' + p.stock + '!</p>' : '<p class="stock">Disponible · listo para enviar</p>';
    var related = cat.productos.filter(function (x) { return x.id !== p.id && C.slug(x.categoria) === k; }).concat(cat.productos.filter(function (x) { return x.id !== p.id && C.slug(x.categoria) !== k && x.destacado; })).slice(0, 4);
    var consulta = wa('¡Hola! Quiero consultar por "' + p.nombre + '" 😊');

    return '<div class="wrap">' + '<div style="padding-top:22px">' + crumbs([['Tienda', '#/tienda'], [p.categoria, '#/tienda?cat=' + k], [p.nombre]]) + '</div>' +
      '<div class="pdp" data-pdp="' + esc(p.id) + '"><div class="gallery' + (imgs.length < 2 ? ' gallery--one' : '') + '">' +
      (imgs.length > 1 ? '<div class="gallery__thumbs">' + imgs.map(function (u, i) { return '<button' + (i ? '' : ' class="is-on"') + ' data-action="thumb" data-src="' + esc(u) + '" aria-label="Ver foto ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>' : '') +
      '<div class="gallery__main"><img id="pdp-img" src="' + esc(imgs[0] || '') + '" alt="' + esc(p.nombre) + '"><div class="tags">' + tags + '</div>' +
      '<button class="fav' + (favs.indexOf(p.id) > -1 ? ' is-on' : '') + '" data-action="fav" data-id="' + esc(p.id) + '" aria-label="Guardar en favoritos">' + ico('heart') + '</button></div></div>' +
      '<div class="pdp__info"><a class="card__cat" href="#/tienda?cat=' + k + '">' + esc(p.categoria) + '</a><h1>' + esc(p.nombre) + '</h1>' + priceHtml(p) +
      (t ? '<div class="hint">' + ico('card') + '<span><b>' + money(Math.round(price(p) * (1 - t / 100))) + '</b> pagando por transferencia (' + t + '% OFF)</span></div>' : '') +
      p.variantes.map(function (v, vi) {
        return '<div class="opt"><span class="opt__l">' + esc(v.nombre) + '</span><div class="pills" role="radiogroup" aria-label="' + esc(v.nombre) + '">' + v.opciones.map(function (o, oi) {
          return '<label><input type="radio" name="v' + vi + '" data-var="' + esc(v.nombre) + '" value="' + esc(o) + '"' + (oi ? '' : ' checked') + '><span>' + esc(o) + '</span></label>';
        }).join('') + '</div></div>';
      }).join('') +
      (out ? '<div class="buy">' + (consulta ? '<a class="btn btn--wa" href="' + esc(wa('¡Hola! ¿Cuándo vuelve a entrar "' + p.nombre + '"?')) + '" target="_blank" rel="noopener">' + ico('wa') + 'Avisame cuando vuelva</a>' : '<button class="btn" disabled>Agotado</button>') + '</div>'
        : '<div class="buy"><div class="qty"><button data-action="pqty" data-d="-1" aria-label="Menos">−</button><b id="pdp-qty" aria-live="polite">1</b><button data-action="pqty" data-d="1" aria-label="Más">+</button></div>' +
          '<button class="btn" data-action="add-pdp">' + ico('bag') + 'Agregar al carrito</button></div>') + stock +
      (p.descripcion ? '<div class="desc">' + paragraphs(p.descripcion) + '</div>' : '') +
      '<div class="acc">' +
      '<details><summary>Envíos y retiros</summary><div class="acc__b"><ul>' + cat.envios.map(function (e) {
        return '<li><span>' + esc(e.nombre) + '<small>' + esc(e.descripcion) + (e.gratisDesde ? ' Gratis desde ' + money(e.gratisDesde) + '.' : '') + '</small></span><b>' + (e.costo ? money(e.costo) : 'Gratis') + '</b></li>';
      }).join('') + '</ul></div></details>' +
      '<details><summary>Medios de pago</summary><div class="acc__b"><ul>' +
      (cat.pagos.transferencia ? '<li><span>Transferencia bancaria' + (t ? '<small>' + t + '% de descuento</small>' : '') + '</span></li>' : '') +
      (cat.pagos.efectivo ? '<li><span>Efectivo<small>Al retirar o recibir, según la entrega que elijas</small></span></li>' : '') +
      (cat.pagos.mercadopago ? '<li><span>Mercado Pago<small>Tarjetas de crédito, débito y redes de cobranza</small></span></li>' : '') + '</ul></div></details></div>' +
      '<div class="share">' + (consulta ? '<a class="link" href="' + esc(consulta) + '" target="_blank" rel="noopener">' + ico('wa') + 'Consultar por WhatsApp</a>' : '') +
      '<button class="link" data-action="share" data-title="' + esc(p.nombre) + '">' + ico('share') + 'Compartir</button></div></div></div></div>' +
      (related.length ? '<section class="section wrap">' + head('También te puede gustar', 'Combinalo con', '#/tienda?cat=' + k, 'Ver más') + '<div class="grid">' + related.map(card).join('') + '</div></section>' : '');
  }

  /* ------------------------------ carrito --------------------------------- */
  function lines() {
    return cart.map(function (l) { var p = prod(l.id); return p ? { l: l, p: p, total: price(p) * l.cantidad, variante: Object.keys(l.variantes || {}).map(function (k) { return k + ': ' + l.variantes[k]; }).join(' · ') } : null; }).filter(Boolean);
  }
  function subtotal() { return lines().reduce(function (a, x) { return a + x.total; }, 0); }
  function saveCart() { store.set('carrito', cart); badges(); renderCart(); if (location.hash.indexOf('#/checkout') === 0) refreshCheckout(); }
  function addToCart(id, variantes, qty) {
    var p = prod(id);
    if (!p || p.stock === 0) return;
    var key = id + '|' + JSON.stringify(variantes || {});
    var line = cart.filter(function (l) { return l.key === key; })[0];
    var enCarrito = cart.filter(function (l) { return l.id === id; }).reduce(function (a, l) { return a + l.cantidad; }, 0);
    if (p.stock != null && enCarrito + qty > p.stock) { qty = p.stock - enCarrito; if (qty < 1) { toast('Ya tenés todo el stock disponible en tu carrito', 'bag'); return; } }
    if (line) line.cantidad += qty; else cart.push({ key: key, id: id, variantes: variantes || {}, cantidad: qty });
    saveCart();
    toast('Agregado al carrito', 'check');
    open('cart');
  }
  function freeFrom() { var v = cat.envios.map(function (e) { return e.gratisDesde; }).filter(function (n) { return n > 0; }); return v.length ? Math.min.apply(null, v) : 0; }

  function renderCart() {
    var L = lines(), sub = subtotal(), free = freeFrom(), el = $('#cart');
    var bar = '';
    if (free && L.length) {
      var falta = free - sub;
      bar = '<div class="ship-bar" style="--p:' + Math.min(100, Math.round(sub / free * 100)) + '%">' + (falta > 0 ? 'Te faltan <b>' + money(falta) + '</b> para el <b>envío gratis</b> 🚚' : '<b>¡Tenés envío gratis!</b> 🎉') + '<i></i></div>';
    }
    el.innerHTML = '<div class="drawer__head"><h2>Tu carrito' + (L.length ? ' <small style="font:400 15px var(--f-text);color:var(--muted)">(' + cart.reduce(function (a, l) { return a + l.cantidad; }, 0) + ')</small>' : '') + '</h2><button class="icon-btn" data-action="close-all" aria-label="Cerrar carrito">' + ico('x') + '</button></div>' +
      (L.length ? '<div class="drawer__body">' + bar + L.map(function (x) {
        return '<div class="line"><a class="line__img" href="#/producto/' + encodeURIComponent(x.p.id) + '"><img src="' + esc(img(x.p)) + '" alt=""></a>' +
          '<div><a class="line__name" href="#/producto/' + encodeURIComponent(x.p.id) + '">' + esc(x.p.nombre) + '</a><small>' + esc(x.variante || money(price(x.p)) + ' c/u') + '</small>' +
          '<div class="qty qty--s"><button data-action="qty" data-key="' + esc(x.l.key) + '" data-d="-1" aria-label="Menos">−</button><b>' + x.l.cantidad + '</b><button data-action="qty" data-key="' + esc(x.l.key) + '" data-d="1" aria-label="Más">+</button></div></div>' +
          '<div class="line__r">' + money(x.total) + '<button class="line__x" data-action="remove" data-key="' + esc(x.l.key) + '">Quitar</button></div></div>';
      }).join('') + '</div><div class="drawer__foot"><div class="sum sum--total" style="border:0;padding:0;margin:0"><span>Subtotal</span><b>' + money(sub) + '</b></div>' +
        '<a class="btn btn--block" href="#/checkout">Finalizar compra' + ico('arrow') + '</a><p class="note">El envío y los descuentos se calculan en el siguiente paso.</p></div>'
        : '<div class="drawer__body">' + empty('bag', 'Tu carrito está vacío', 'Sumá esas cositas lindas que te gustaron.', '<a class="btn" href="#/tienda">Ir a la tienda</a>') + '</div>');
  }

  /* ------------------------------ checkout -------------------------------- */
  var DEPTOS = ['Montevideo', 'Canelones', 'Maldonado', 'Artigas', 'Cerro Largo', 'Colonia', 'Durazno', 'Flores', 'Florida', 'Lavalleja', 'Paysandú', 'Río Negro', 'Rivera', 'Rocha', 'Salto', 'San José', 'Soriano', 'Tacuarembó', 'Treinta y Tres'];

  function pickEnvio() { return cat.envios.filter(function (e) { return e.id === form.envio; })[0] || cat.envios[0]; }
  function pagosDisponibles(envio) {
    var list = [];
    if (cat.pagos.mercadopago) list.push({ id: 'mercadopago', nombre: 'Mercado Pago', texto: 'Tarjetas de crédito, débito y redes de cobranza.' + (cat.pagos.mercadopago.recargo ? ' Recargo del ' + cat.pagos.mercadopago.recargo + '%.' : ''), ok: true });
    if (cat.pagos.transferencia) list.push({ id: 'transferencia', nombre: 'Transferencia bancaria', texto: 'Te mostramos los datos de la cuenta al confirmar el pedido.', off: cat.pagos.transferencia.descuento, ok: true });
    if (cat.pagos.efectivo) list.push({ id: 'efectivo', nombre: 'Efectivo', texto: envio && envio.permiteEfectivo ? (cat.pagos.efectivo.texto || 'Pagás al recibir o retirar tu pedido.') : 'No disponible para esta forma de entrega.', ok: !!(envio && envio.permiteEfectivo) });
    return list;
  }
  function pickPago(envio) {
    var list = pagosDisponibles(envio).filter(function (p) { return p.ok; });
    return list.filter(function (p) { return p.id === form.pago; })[0] || list[0];
  }
  function totals() {
    var sub = subtotal(), envio = pickEnvio(), pago = pickPago(envio);
    var cup = coupon && coupon.subtotal === sub ? coupon : null;
    var base = sub - (cup ? cup.descuento : 0), ajuste = null;
    if (pago && pago.id === 'transferencia' && cat.pagos.transferencia.descuento > 0) ajuste = { etiqueta: cat.pagos.transferencia.descuento + '% OFF por transferencia', monto: -Math.round(base * cat.pagos.transferencia.descuento / 100) };
    if (pago && pago.id === 'mercadopago' && cat.pagos.mercadopago.recargo > 0) ajuste = { etiqueta: 'Recargo Mercado Pago', monto: Math.round(base * cat.pagos.mercadopago.recargo / 100) };
    var costo = envio ? envio.costo : 0;
    if (envio && ((cup && cup.envioGratis) || (envio.gratisDesde > 0 && base >= envio.gratisDesde))) costo = 0;
    return { sub: sub, cup: cup, ajuste: ajuste, envio: envio, pago: pago, costo: costo, total: Math.max(0, base + (ajuste ? ajuste.monto : 0) + costo) };
  }

  function vCheckout() {
    if (!lines().length) return '<div class="wrap">' + empty('bag', 'Tu carrito está vacío', 'Agregá productos para poder finalizar la compra.') + '</div>';
    var f = function (name, label, type, extra, full) {
      return '<div class="field' + (full ? ' field--full' : '') + '"><label for="f-' + name + '">' + label + '</label><input class="input" id="f-' + name + '" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(form[name] || '') + '" ' + (extra || '') + '></div>';
    };
    return '<div class="wrap"><header class="page-head">' + crumbs([['Carrito'], ['Finalizar compra']]) + '<h1 class="title">Finalizar <em>compra</em></h1></header>' +
      '<form class="co" data-form="checkout" novalidate><div>' +
      '<section class="step"><h2><i>1</i>Tus datos</h2><div class="fields">' +
      f('nombre', 'Nombre y apellido', 'text', 'autocomplete="name" required', true) +
      f('telefono', 'Teléfono / WhatsApp', 'tel', 'autocomplete="tel" inputmode="tel" placeholder="099 123 456" required') +
      f('email', 'Email', 'email', 'autocomplete="email" placeholder="tu@email.com" required') +
      '<input class="hp" type="text" name="sitio_web" tabindex="-1" autocomplete="off" aria-hidden="true"></div></section>' +
      '<section class="step"><h2><i>2</i>Entrega</h2><div class="radios" id="co-envios"></div>' +
      '<div class="fields" id="co-dir" style="margin-top:16px">' + f('direccion', 'Dirección <i>(calle, número, apto)</i>', 'text', 'autocomplete="street-address"', true) + f('ciudad', 'Ciudad / localidad', 'text', 'autocomplete="address-level2"') +
      '<div class="field"><label for="f-departamento">Departamento</label><select class="input" id="f-departamento" name="departamento"><option value="">Elegí…</option>' + DEPTOS.map(function (d) { return '<option' + (form.departamento === d ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></div></div></section>' +
      '<section class="step"><h2><i>3</i>Pago</h2><div class="radios" id="co-pagos"></div></section>' +
      '<section class="step"><h2><i>4</i>¿Algo que debamos saber?</h2><div class="field"><label for="f-notas">Notas del pedido <i>(opcional)</i></label><textarea class="input" id="f-notas" name="notas" placeholder="Ej: es para regalo, horario de entrega…" maxlength="500">' + esc(form.notas || '') + '</textarea></div></section>' +
      '</div><aside class="summary" id="co-resumen"></aside></form></div>';
  }

  function refreshCheckout() {
    if (!$('#co-resumen')) return;
    if (!lines().length) { route(); return; }
    var t = totals();
    form.envio = t.envio ? t.envio.id : ''; form.pago = t.pago ? t.pago.id : '';
    $('#co-envios').innerHTML = cat.envios.map(function (e) {
      var gratis = e.costo === 0 || (e.id === t.envio.id && t.costo === 0) || (e.gratisDesde > 0 && t.sub - (t.cup ? t.cup.descuento : 0) >= e.gratisDesde) || (t.cup && t.cup.envioGratis);
      return '<label class="radio"><input type="radio" name="envio" value="' + esc(e.id) + '"' + (e.id === t.envio.id ? ' checked' : '') + '><span><b>' + esc(e.nombre) + '</b><small>' + esc(e.descripcion) + (e.gratisDesde && !gratis ? ' Gratis desde ' + money(e.gratisDesde) + '.' : '') + '</small></span><em' + (gratis ? ' class="free">Gratis' : '>' + money(e.costo)) + '</em></label>';
    }).join('');
    $('#co-dir').hidden = !(t.envio && t.envio.pideDireccion);
    $('#co-pagos').innerHTML = pagosDisponibles(t.envio).map(function (p) {
      return '<label class="radio"><input type="radio" name="pago" value="' + p.id + '"' + (t.pago && p.id === t.pago.id ? ' checked' : '') + (p.ok ? '' : ' disabled') + '><span><b>' + p.nombre + (p.off ? '<span class="off">' + p.off + '% OFF</span>' : '') + '</b><small>' + esc(p.texto) + '</small></span></label>';
    }).join('') || '<p class="msg">Todavía no hay medios de pago configurados.</p>';

    $('#co-resumen').innerHTML = '<h2>Tu pedido</h2><div>' + lines().map(function (x) {
      return '<div class="line"><div class="line__img"><img src="' + esc(img(x.p)) + '" alt=""></div><div><span class="line__name">' + esc(x.p.nombre) + '</span><small>' + x.l.cantidad + ' × ' + money(price(x.p)) + (x.variante ? ' · ' + esc(x.variante) : '') + '</small></div><div class="line__r">' + money(x.total) + '</div></div>';
    }).join('') + '</div>' +
      (cat.hayCupones ? (t.cup ? '<div class="coupon__ok"><span>🎟️ <b>' + esc(t.cup.codigo) + '</b> · ' + esc(t.cup.detalle) + '</span><button type="button" class="line__x" data-action="coupon-x">Quitar</button></div>'
        : '<div class="coupon"><input class="input" id="f-cupon" placeholder="¿Tenés un cupón?" aria-label="Código de cupón" autocomplete="off"><button type="button" class="btn btn--dark btn--s" data-action="coupon" style="min-height:46px">Aplicar</button></div><div id="co-cupon-msg"></div>') : '') +
      '<div class="sum"><span>Subtotal</span><span>' + money(t.sub) + '</span></div>' +
      (t.cup && t.cup.descuento ? '<div class="sum"><span>Cupón ' + esc(t.cup.codigo) + '</span><span class="neg">− ' + money(t.cup.descuento) + '</span></div>' : '') +
      (t.ajuste ? '<div class="sum"><span>' + esc(t.ajuste.etiqueta) + '</span><span' + (t.ajuste.monto < 0 ? ' class="neg">− ' : '>+ ') + money(Math.abs(t.ajuste.monto)) + '</span></div>' : '') +
      '<div class="sum"><span>Envío</span><span' + (t.costo ? '>' + money(t.costo) : ' class="neg">Gratis') + '</span></div>' +
      '<div class="sum sum--total"><span>Total</span><b>' + money(t.total) + '</b></div><div id="co-msg"></div>' +
      '<button class="btn btn--block" type="submit">' + (t.pago && t.pago.id === 'mercadopago' ? 'Pagar con Mercado Pago' : 'Confirmar pedido') + ico('arrow') + '</button>' +
      '<p class="note">' + ico('shield').replace('class="ico"', 'class="ico" style="display:inline;width:15px;height:15px;vertical-align:-3px"') + ' Compra protegida. Tus datos solo se usan para este pedido.</p>';
    // si el carrito cambió, el cupón se vuelve a validar con el nuevo subtotal
    if (coupon && coupon.subtotal !== t.sub) applyCoupon(coupon.codigo, true);
  }

  function applyCoupon(code, silent) {
    var sub = subtotal(), btn = $('[data-action="coupon"]');
    if (btn) btn.classList.add('is-loading');
    api({ accion: 'cupon', codigo: code, subtotal: sub }).then(function (r) {
      if (r.ok) { coupon = { codigo: r.codigo, descuento: r.descuento, envioGratis: r.envioGratis, detalle: r.detalle, subtotal: sub }; if (!silent) toast('Cupón aplicado 🎉', 'check'); }
      else { coupon = null; }
      store.set('cupon', coupon);
      refreshCheckout();
      if (!r.ok && !silent && $('#co-cupon-msg')) $('#co-cupon-msg').innerHTML = '<p class="msg">' + esc(r.error || 'No pudimos validar el cupón.') + '</p>';
    }).catch(function () { if (btn) btn.classList.remove('is-loading'); if (!silent && $('#co-cupon-msg')) $('#co-cupon-msg').innerHTML = '<p class="msg">No pudimos validar el cupón. Revisá tu conexión.</p>'; });
  }

  function submitOrder(formEl) {
    var t = totals(), btn = $('button[type=submit]', formEl), msg = $('#co-msg');
    var payload = {
      accion: 'pedido',
      items: cart.map(function (l) { return { id: l.id, cantidad: l.cantidad, variantes: l.variantes }; }),
      cliente: { nombre: form.nombre, telefono: form.telefono, email: form.email },
      envio: { id: form.envio, direccion: form.direccion, ciudad: form.ciudad, departamento: form.departamento },
      pago: form.pago, cupon: t.cup ? t.cup.codigo : '', notas: form.notas, sitio_web: formEl.sitio_web.value,
      origen: location.origin + location.pathname
    };
    $$('.is-bad', formEl).forEach(function (n) { n.classList.remove('is-bad'); });
    var falta = !t.pago ? 'Elegí un medio de pago.' : C.validateCustomer(payload, { envio: { pideDireccion: t.envio.pideDireccion } });
    if (falta) {
      msg.innerHTML = '<p class="msg">' + esc(falta) + '</p>';
      var campo = /nombre/.test(falta) ? 'nombre' : /tel/.test(falta) ? 'telefono' : /email/.test(falta) ? 'email' : /direcci/.test(falta) ? 'direccion' : /ciudad/.test(falta) ? 'ciudad' : /departamento/.test(falta) ? 'departamento' : '';
      if (campo) { var el = formEl[campo]; el.classList.add('is-bad'); el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return;
    }
    msg.innerHTML = ''; btn.classList.add('is-loading');
    api(payload).then(function (r) {
      if (!r.ok) { btn.classList.remove('is-loading'); msg.innerHTML = '<p class="msg">' + esc(r.error || 'No pudimos registrar tu pedido. Probá de nuevo.') + '</p>'; return; }
      r.cliente = payload.cliente;
      store.set('pedido', r);
      cart = []; coupon = null; store.set('cupon', null); store.set('carrito', cart); badges(); renderCart();
      if (r.mp && r.mp.url) { location.href = r.mp.url; return; }
      location.hash = '#/pedido/' + encodeURIComponent(r.numero);
    }).catch(function () {
      btn.classList.remove('is-loading');
      msg.innerHTML = '<p class="msg">No pudimos conectar. Revisá tu conexión y probá de nuevo: tu carrito sigue guardado.</p>';
    });
  }

  /* ------------------------------ pedido listo ---------------------------- */
  function vOrder(numero) {
    var o = store.get('pedido', null);
    if (!o || o.numero !== numero) return '<div class="wrap">' + empty('bag', 'No encontramos ese pedido', 'Si ya hiciste tu compra, revisá el email de confirmación o escribinos.') + '</div>';
    var nombre = String((o.cliente || {}).nombre || '').split(' ')[0];
    var kv = function (label, value) { return value ? '<div class="kv"><span><small>' + label + '</small>' + esc(value) + '</span><button data-action="copy" data-text="' + esc(value) + '">Copiar</button></div>' : ''; };
    var pago = '', estado = 'ok', titulo = '¡Gracias' + (nombre ? ', ' + esc(nombre) : '') + '!', sub = 'Recibimos tu pedido y ya lo estamos preparando con mucho amor.';
    var msgWa = 'Hola! Soy ' + ((o.cliente || {}).nombre || '') + '. Hice el pedido ' + o.numero + ' por ' + money(o.total) + '.';
    if (o.pago === 'transferencia' && o.transferencia) {
      var tr = o.transferencia;
      pago = '<div class="box"><h2>Datos para la transferencia</h2>' + kv('Banco', tr.banco) + kv('Tipo de cuenta', tr.tipo) + kv('Número de cuenta', tr.cuenta) + kv('Titular', tr.titular) + kv('Importe', money(o.total)) +
        (tr.instrucciones ? '<p style="color:var(--muted);margin-top:6px">' + esc(tr.instrucciones) + '</p>' : '') + '</div>';
      sub = 'Tu pedido quedó reservado. Solo falta hacer la transferencia.'; msgWa += ' Te envío el comprobante de la transferencia.';
    } else if (o.pago === 'efectivo') {
      pago = '<div class="box"><h2>Pago en efectivo</h2><p>' + esc((o.efectivo || {}).texto || 'Pagás al recibir o retirar tu pedido.') + '</p></div>';
    } else if (o.pago === 'mercadopago') {
      estado = 'wait'; titulo = 'Estamos confirmando tu pago'; sub = 'Esto puede demorar unos segundos.';
      pago = '<div class="box" id="mp-box"><h2>Mercado Pago</h2><p id="mp-txt">' + (o.demo ? 'Modo demo: en la tienda real, acá se abre Mercado Pago para pagar con tarjeta.' : 'Consultando el estado del pago…') + '</p>' +
        (o.mp && o.mp.url ? '<a class="btn btn--s" id="mp-pay" href="' + esc(safeUrl(o.mp.url)) + '" hidden>Pagar ahora con Mercado Pago</a>' : '') +
        (o.mp && o.mp.error ? '<p class="msg">' + esc(o.mp.error) + '</p>' : '') + '</div>';
    }
    return '<div class="wrap"><div class="done"><div class="done__ok' + (estado === 'wait' ? ' done__ok--wait' : '') + '" id="done-ico">' + ico(estado === 'wait' ? 'clock' : 'check') + '</div>' +
      '<h1 id="done-t">' + titulo + '</h1><p id="done-s">' + sub + '</p><span class="done__n">Pedido ' + esc(o.numero) + '</span>' + pago +
      (!o.items ? '' : '<div class="box"><h2>Resumen</h2>' + o.items.map(function (i) { return '<div class="sum"><span>' + i.cantidad + ' × ' + esc(i.nombre) + (i.variante ? ' <small style="color:var(--muted)">(' + esc(i.variante) + ')</small>' : '') + '</span><span>' + money(i.total) + '</span></div>'; }).join('') +
      '<div class="sum" style="border-top:1px solid var(--line);padding-top:10px"><span>Subtotal</span><span>' + money(o.subtotal) + '</span></div>' +
        (o.cupon && o.cupon.descuento ? '<div class="sum"><span>Cupón ' + esc(o.cupon.codigo) + '</span><span class="neg">− ' + money(o.cupon.descuento) + '</span></div>' : '') +
        (o.ajuste ? '<div class="sum"><span>' + esc(o.ajuste.etiqueta) + '</span><span' + (o.ajuste.monto < 0 ? ' class="neg">− ' : '>+ ') + money(Math.abs(o.ajuste.monto)) + '</span></div>' : '') +
        '<div class="sum"><span>' + esc(o.envio.nombre) + '</span><span' + (o.envio.costo ? '>' + money(o.envio.costo) : ' class="neg">Gratis') + '</span></div>' +
      '<div class="sum sum--total"><span>Total</span><b>' + money(o.total) + '</b></div></div>') +
      '<div class="done__cta">' + (wa() ? '<a class="btn btn--wa" href="' + esc(wa(msgWa)) + '" target="_blank" rel="noopener">' + ico('wa') + (o.pago === 'transferencia' ? 'Enviar comprobante' : 'Escribirnos por WhatsApp') + '</a>' : '') +
      '<a class="btn btn--ghost" href="#/tienda">Seguir mirando</a></div>' +
      (o.demo ? '<p class="note" style="margin-top:18px">Modo demo: este pedido no se guardó en ningún lado.</p>' : '<p class="note" style="margin-top:18px">Te enviamos el detalle por email.</p>') + '</div></div>';
  }

  function checkPayment(numero, tries) {
    var o = store.get('pedido', null);
    if (!o || o.numero !== numero || o.pago !== 'mercadopago' || o.demo || !$('#mp-box')) return;
    api({ accion: 'estado', numero: o.numero, codigo: o.codigo }).then(function (r) {
      if (!$('#mp-box') || !r.ok) return;
      var icoEl = $('#done-ico'), set = function (cls, icon, t, s, txt, pay) {
        icoEl.className = 'done__ok' + cls; icoEl.innerHTML = ico(icon); $('#done-t').textContent = t; $('#done-s').textContent = s; $('#mp-txt').textContent = txt;
        if ($('#mp-pay')) $('#mp-pay').hidden = !pay;
      };
      if (r.estadoPago === 'Aprobado') set('', 'check', '¡Pago aprobado!', 'Ya estamos preparando tu pedido con mucho amor.', 'Recibimos tu pago correctamente. ¡Gracias!', false);
      else if (r.estadoPago === 'Rechazado') set(' done__ok--bad', 'x', 'El pago no se completó', 'Tu pedido quedó guardado: podés intentar de nuevo.', 'Mercado Pago no aprobó el pago. Podés volver a intentarlo o escribirnos para pagar de otra forma.', true);
      else if (tries > 0) setTimeout(function () { checkPayment(numero, tries - 1); }, 4000);
      else set(' done__ok--wait', 'clock', 'Tu pedido está registrado', 'Todavía no vemos el pago acreditado.', 'Si ya pagaste, en unos minutos se confirma solo y te avisamos por email. Si no llegaste a pagar, podés hacerlo ahora.', true);
    }).catch(function () {});
  }

  /* ------------------------------ otras páginas --------------------------- */
  function vFavs() {
    var list = cat.productos.filter(function (p) { return favs.indexOf(p.id) > -1; });
    return '<div class="wrap"><header class="page-head">' + crumbs([['Favoritos']]) + '<h1 class="title">Tus <em>favoritos</em></h1></header>' +
      (list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : empty('heart', 'Todavía no guardaste nada', 'Tocá el corazón de los productos que te gusten para tenerlos siempre a mano.')) + '</div>';
  }
  function vFaq() {
    return '<div class="wrap"><header class="page-head">' + crumbs([['Preguntas frecuentes']]) + '<h1 class="title">Preguntas <em>frecuentes</em></h1></header><div class="acc acc--faq prose" style="max-width:860px">' +
      cat.preguntas.map(function (q) { return '<details><summary>' + esc(q.pregunta) + '</summary><div class="acc__b">' + paragraphs(q.respuesta) + '</div></details>'; }).join('') + '</div>' +
      (wa() ? '<p style="margin-top:30px">¿No encontraste lo que buscabas? <a class="link" href="' + esc(wa('¡Hola! Tengo una consulta 😊')) + '" target="_blank" rel="noopener">Escribinos por WhatsApp' + ico('arrow') + '</a></p>' : '') + '</div>';
  }
  function vPage(slug) {
    var p = cat.paginas.filter(function (x) { return x.slug === slug; })[0];
    if (!p) return '<div class="wrap">' + empty('search', 'No encontramos esa página', 'Puede que el enlace haya cambiado.') + '</div>';
    return '<div class="wrap"><header class="page-head">' + crumbs([[p.titulo]]) + '<h1 class="title">' + em(p.titulo) + '</h1></header><div class="prose">' + prose(p.contenido) + '</div></div>';
  }
  function vContact() {
    var c = cat.config;
    return '<div class="wrap"><header class="page-head">' + crumbs([['Contacto']]) + '<h1 class="title">Hablemos, nos <em>encanta</em></h1><p>Escribinos por el canal que te quede más cómodo. Respondemos lo antes posible.</p></header><div class="contact" style="margin-top:10px">' +
      (wa() ? '<a href="' + esc(wa('¡Hola ' + tienda() + '!')) + '" target="_blank" rel="noopener">' + ico('wa') + '<b>WhatsApp</b><small>+' + esc(String(c.whatsapp).replace(/\D/g, '')) + '</small></a>' : '') +
      (c.email ? '<a href="mailto:' + esc(c.email) + '">' + ico('mail') + '<b>Email</b><small>' + esc(c.email) + '</small></a>' : '') +
      (c.instagram ? '<a href="https://instagram.com/' + esc(String(c.instagram).replace(/^@/, '')) + '" target="_blank" rel="noopener">' + ico('insta') + '<b>Instagram</b><small>@' + esc(String(c.instagram).replace(/^@/, '')) + '</small></a>' : '') +
      (c.direccion ? '<div>' + ico('pin') + '<b>Dónde estamos</b><small>' + esc(c.direccion) + '</small></div>' : '') +
      (c.horario ? '<div>' + ico('clock') + '<b>Horario</b><small>' + esc(c.horario) + '</small></div>' : '') + '</div></div>';
  }

  /* ------------------------------ rutas ----------------------------------- */
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?'), q = {};
    var path = (i > -1 ? h.slice(0, i) : h).split('/').map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } });
    if (i > -1) h.slice(i + 1).split('&').forEach(function (kv) { var p = kv.split('='); try { q[p[0]] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); } catch (e) {} });
    return { path: path, q: q };
  }
  function route() {
    if (!cat) return;
    var r = parseHash(), a = r.path[0], html, title = '';
    closeAll();
    clearInterval(heroTimer);
    if (!a) html = vHome();
    else if (a === 'tienda') { html = vShop(r.q); title = 'Tienda'; }
    else if (a === 'producto') { html = vProduct(r.path[1]); var p = prod(r.path[1]); title = p ? p.nombre : 'Producto'; }
    else if (a === 'checkout') { html = vCheckout(); title = 'Finalizar compra'; }
    else if (a === 'pedido') { html = vOrder(r.path[1]); title = 'Tu pedido'; }
    else if (a === 'favoritos') { html = vFavs(); title = 'Favoritos'; }
    else if (a === 'preguntas') { html = vFaq(); title = 'Preguntas frecuentes'; }
    else if (a === 'nosotros') { html = aboutBlock(true) + quotesBlock(); title = 'Nosotros'; }
    else if (a === 'contacto') { html = vContact(); title = 'Contacto'; }
    else if (a === 'p') { html = vPage(r.path[1]); var pg = cat.paginas.filter(function (x) { return x.slug === r.path[1]; })[0]; title = pg ? pg.titulo : ''; }
    else html = '<div class="wrap">' + empty('search', 'No encontramos esa página', 'Puede que el enlace haya cambiado.') + '</div>';
    app.innerHTML = html;
    document.title = (title ? title + ' · ' : '') + tienda() + (!title && cat.config.eslogan ? ' · ' + cat.config.eslogan : '');
    $$('[data-tab]').forEach(function (t) { t.classList.toggle('is-active', t.getAttribute('data-tab') === (a || '')); });
    if (a === 'checkout') refreshCheckout();
    if (a === 'pedido') checkPayment(r.path[1], 5);
    if (!a) startHero();
    observe();
    if (route.last !== location.hash.split('?')[0] || a !== 'tienda') window.scrollTo(0, 0);
    route.last = location.hash.split('?')[0];
  }

  /* ------------------------------ efectos --------------------------------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  function observe() { $$('.reveal').forEach(function (n) { if (io) io.observe(n); else n.classList.add('is-in'); }); }

  function heroGo(i) {
    var s = $$('.hero__slide'), d = $$('.hero__dot');
    if (s.length < 2) return;
    var cur = s.findIndex(function (x) { return x.classList.contains('is-on'); });
    var n = i === 'next' ? cur + 1 : i === 'prev' ? cur - 1 : +i;
    n = (n + s.length) % s.length;
    s.forEach(function (x, k) { x.classList.toggle('is-on', k === n); });
    d.forEach(function (x, k) { x.classList.toggle('is-on', k === n); });
  }
  function startHero() {
    clearInterval(heroTimer);
    if ($$('.hero__slide').length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    heroTimer = setInterval(function () { if (!document.hidden && !$('.hero__box:hover')) heroGo('next'); }, 6500);
    var box = $('.hero__box'), x0 = null;
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) { heroGo(dx < 0 ? 'next' : 'prev'); startHero(); } x0 = null; }, { passive: true });
  }

  function toast(text, icon) {
    var t = document.createElement('div');
    t.className = 'toast'; t.innerHTML = ico(icon || 'check') + '<span>' + esc(text) + '</span>';
    $('#toasts').appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); setTimeout(function () { t.remove(); }, 320); }, 2400);
  }

  var lastFocus = null;
  function open(which) {
    closeAll(true);
    lastFocus = document.activeElement;
    var el = $('#' + which);
    el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false');
    $('#overlay').hidden = false; document.body.classList.add('locked');
    if (which === 'search') { renderSearch(''); setTimeout(function () { $('#search input').focus(); }, 80); }
    else setTimeout(function () { var b = $('button, a', el); if (b) b.focus({ preventScroll: true }); }, 80);
  }
  function closeAll(keepFocus) {
    var was = $('.drawer.is-open, .search.is-open');
    $$('.drawer, .search').forEach(function (d) { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); });
    $('#overlay').hidden = true; document.body.classList.remove('locked');
    if (was && keepFocus !== true && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function renderSearch(term) {
    var el = $('#search');
    if (!$('.search__in', el)) el.innerHTML = '<div class="search__in"><form class="search__bar" data-form="search" role="search">' + ico('search') + '<input type="search" name="q" placeholder="¿Qué estás buscando?" aria-label="Buscar productos" autocomplete="off"><button type="button" class="icon-btn" data-action="close-all" aria-label="Cerrar búsqueda">' + ico('x') + '</button></form><div id="search-res"></div></div>';
    var words = C.norm(term).split('_').filter(Boolean), res = $('#search-res');
    if (!words.length) {
      res.innerHTML = '<div class="search__hint"><span>Populares:</span>' + cat.categorias.slice(0, 6).map(function (k) { return '<a class="chip" href="#/tienda?cat=' + k.slug + '">' + esc(k.nombre) + '</a>'; }).join('') + '</div>';
      return;
    }
    var list = cat.productos.filter(function (p) { var t = C.norm(p.nombre + ' ' + p.categoria + ' ' + p.etiqueta); return words.every(function (w) { return t.indexOf(w) > -1; }); });
    res.innerHTML = list.length ? '<div class="search__res">' + list.slice(0, 6).map(function (p) {
      return '<a href="#/producto/' + encodeURIComponent(p.id) + '"><img src="' + esc(img(p)) + '" alt=""><span><b>' + esc(p.nombre) + '</b><small>' + money(price(p)) + '</small></span></a>';
    }).join('') + '</div>' + (list.length > 6 ? '<div class="search__hint"><a class="link" href="#/tienda?q=' + encodeURIComponent(term) + '">Ver los ' + list.length + ' resultados' + ico('arrow') + '</a></div>' : '')
      : '<div class="search__hint">No encontramos productos para “' + esc(term) + '”.</div>';
  }

  /* ------------------------------ eventos --------------------------------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-action]');
    if (!b) return;
    var a = b.getAttribute('data-action'), id = b.getAttribute('data-id');
    if (a === 'menu' || a === 'cart' || a === 'search') open(a);
    else if (a === 'close-all') closeAll();
    else if (a === 'demo-x') { try { sessionStorage.setItem('rolmez_demo_x', '1'); } catch (err) {} b.parentNode.remove(); }
    else if (a === 'add') addToCart(id, {}, 1);
    else if (a === 'fav') {
      var i = favs.indexOf(id);
      if (i > -1) favs.splice(i, 1); else { favs.push(id); toast('Guardado en favoritos', 'heart'); }
      store.set('favoritos', favs); badges();
      $$('.fav[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]').forEach(function (f) { f.classList.toggle('is-on', i < 0); f.setAttribute('aria-pressed', i < 0); });
      if (i > -1 && location.hash.indexOf('#/favoritos') === 0) route();
    }
    else if (a === 'qty' || a === 'remove') {
      var key = b.getAttribute('data-key'), line = cart.filter(function (l) { return l.key === key; })[0];
      if (!line) return;
      var p = prod(line.id), d = a === 'remove' ? -line.cantidad : +b.getAttribute('data-d');
      var total = cart.filter(function (l) { return l.id === line.id; }).reduce(function (s, l) { return s + l.cantidad; }, 0);
      if (d > 0 && p && p.stock != null && total + d > p.stock) { toast('No hay más stock de este producto', 'bag'); return; }
      line.cantidad += d;
      if (line.cantidad < 1) cart = cart.filter(function (l) { return l !== line; });
      saveCart();
    }
    else if (a === 'rail') { var rail = $('.rail', b.closest('section')); rail.scrollBy({ left: +b.getAttribute('data-d') * rail.clientWidth * 0.8, behavior: 'smooth' }); }
    else if (a === 'hero') { heroGo(b.getAttribute('data-i')); startHero(); }
    else if (a === 'thumb') { $('#pdp-img').src = b.getAttribute('data-src'); $$('.gallery__thumbs button').forEach(function (t) { t.classList.toggle('is-on', t === b); }); }
    else if (a === 'pqty') {
      var q = $('#pdp-qty'), pp = prod($('[data-pdp]').getAttribute('data-pdp')), n = Math.max(1, +q.textContent + +b.getAttribute('data-d'));
      if (pp.stock != null) n = Math.min(n, pp.stock);
      q.textContent = n;
    }
    else if (a === 'add-pdp') {
      var box = $('[data-pdp]'), vars = {};
      $$('input[data-var]:checked', box).forEach(function (r) { vars[r.getAttribute('data-var')] = r.value; });
      addToCart(box.getAttribute('data-pdp'), vars, +$('#pdp-qty').textContent);
    }
    else if (a === 'coupon') { var code = $('#f-cupon').value.trim(); if (code) applyCoupon(code); else $('#f-cupon').focus(); }
    else if (a === 'coupon-x') { coupon = null; store.set('cupon', null); refreshCheckout(); }
    else if (a === 'copy') { copy(b.getAttribute('data-text')); b.textContent = '¡Copiado!'; setTimeout(function () { b.textContent = 'Copiar'; }, 1600); }
    else if (a === 'share') {
      if (navigator.share) navigator.share({ title: b.getAttribute('data-title'), url: location.href }).catch(function () {});
      else { copy(location.href); toast('Enlace copiado', 'check'); }
    }
  });
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(function () {});
    else { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) {} t.remove(); }
  }

  document.addEventListener('submit', function (e) {
    var f = e.target, kind = f.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    if (kind === 'search') { var term = f.q.value.trim(); if (term) location.hash = '#/tienda?q=' + encodeURIComponent(term); closeAll(true); }
    else if (kind === 'checkout') submitOrder(f);
    else if (kind === 'news') {
      var btn = $('button', f), email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { toast('Revisá tu email', 'mail'); f.email.focus(); return; }
      btn.classList.add('is-loading');
      api({ accion: 'suscribir', email: email, sitio_web: f.sitio_web.value }).then(function (r) {
        btn.classList.remove('is-loading');
        if (r.ok) { f.reset(); toast('¡Listo! Ya estás en la lista 💌', 'check'); } else toast(r.error || 'No pudimos anotarte', 'mail');
      }).catch(function () { btn.classList.remove('is-loading'); toast('No pudimos conectar. Probá de nuevo.', 'mail'); });
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.closest('[data-form="search"]')) renderSearch(t.value);
    else if (t.closest('[data-form="checkout"]') && t.name && t.name !== 'sitio_web' && t.type !== 'radio') { form[t.name] = t.value; store.set('datos', form); t.classList.remove('is-bad'); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-sort')) { var r = parseHash(); r.q.orden = t.value === 'rel' ? '' : t.value; location.hash = '#/tienda?' + Object.keys(r.q).filter(function (k) { return r.q[k]; }).map(function (k) { return k + '=' + encodeURIComponent(r.q[k]); }).join('&'); }
    else if (t.closest('[data-form="checkout"]') && (t.name === 'envio' || t.name === 'pago' || t.name === 'departamento')) { form[t.name] = t.value; store.set('datos', form); if (t.name !== 'departamento') refreshCheckout(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  window.addEventListener('hashchange', route);
  window.addEventListener('scroll', function () { $('#header').classList.toggle('is-stuck', window.scrollY > 8); }, { passive: true });

  /* ------------------------------ arranque -------------------------------- */
  function setCatalog(c) {
    cat = c;
    cart = cart.filter(function (l) { return prod(l.id); });
    favs = favs.filter(function (id) { return prod(id); });
    applyTheme();
    renderChrome();
    if (location.hash.indexOf('#/checkout') === 0 && $('#co-resumen')) refreshCheckout(); else route();
  }
  function same(a, b) { var s = function (x) { var o = {}; for (var k in x) if (k !== 'actualizado') o[k] = x[k]; return JSON.stringify(o); }; return s(a) === s(b); }

  function boot() {
    // vuelta desde Mercado Pago:  ?pedido=R-1001&c=…
    var m = location.search.match(/[?&]pedido=([^&]+)/);
    if (m) {
      var numero = decodeURIComponent(m[1]), cod = (location.search.match(/[?&]c=([^&]+)/) || [])[1];
      var o = store.get('pedido', null);
      if ((!o || o.numero !== numero) && cod) store.set('pedido', { numero: numero, codigo: cod, pago: 'mercadopago', total: 0 });
      history.replaceState(null, '', location.pathname + '#/pedido/' + encodeURIComponent(numero));
    }
    if (DEMO) { setCatalog(C.buildCatalog(window.ROLMEZ_SEED)); return; }
    var cached = store.get('catalogo', null);
    if (cached && cached.productos) setCatalog(cached);
    fetch(API).then(function (r) { return r.json(); }).then(function (fresh) {
      if (!fresh || !fresh.ok) throw new Error((fresh && fresh.error) || 'sin datos');
      store.set('catalogo', fresh);
      if (!cat || !same(cat, fresh)) setCatalog(fresh);
    }).catch(function () {
      if (!cat) app.innerHTML = '<div class="wrap"><div class="empty"><div class="empty__i">' + ico('heart') + '</div><h2>Estamos acomodando la tienda</h2><p>No pudimos cargar los productos. Probá de nuevo en unos segundos.</p><button class="btn" onclick="location.reload()">Reintentar</button></div></div>';
    });
  }
  boot();
})();
