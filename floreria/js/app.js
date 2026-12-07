/* FlorLatte — lógica de la tienda (sin dependencias). */
(function () {
  'use strict';
  const D = window.FLORLATTE, C = D.config, A = window.FlorArt;
  const $ = (s, r = document) => r.querySelector(s);
  const LOC = () => (window.FL_I18N ? window.FL_I18N.locale : 'es');
  const FEAT = Object.assign({ suscripcion: true, resenas: true, newsletter: true }, (window.FLORLATTE.config || {}).features || {});
  // Cupones: los de la hoja "Cupones" se validan contra la planilla (los códigos no se publican en la web)
  const hasCoupons = () => window.FLORLATTE.config.couponsOn === true || Object.keys(window.FLORLATTE.config.coupons || {}).length > 0;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- Utilidades ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('florlatte:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('florlatte:' + k, JSON.stringify(v)); } catch (e) { /* almacenamiento no disponible */ } }
  };
  const usd = v => (state.payments.rate ? (Math.round(v / state.payments.rate * 100) / 100).toFixed(2) : '–');
  const money = v => '$' + String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const byId = id => D.products.find(p => p.id === id);
  const catName = id => (D.categories.find(c => c.id === id) || {}).name || '';
  const occName = id => (D.occasions.find(c => c.id === id) || {}).name || '';
  const stars = r => '★★★★★'.slice(0, Math.round(r)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(r));
  const round10 = v => Math.round(v / 10) * 10;
  const TX = {};
  const isAuto = v => v === undefined || /^autom[aá]tico$/i.test(String(v).trim());

  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    heart: '<path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.4 3.8 3.8 6.9C19 15.6 12 20 12 20Z"/>',
    bag: '<path d="M5 8h14l-1.2 12H6.2L5 8Z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19 13 11"/>',
    credit: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    card: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M12 7v13M3 11h18M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>',
    shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', up: '<path d="m5 15 7-7 7 7"/>', down: '<path d="m5 9 7 7 7-7"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    sparkle: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/><path d="M19 16c.2 1.4.9 2.1 2.3 2.3-1.4.2-2.1.9-2.3 2.3-.2-1.4-.9-2.1-2.3-2.3 1.4-.2 2.1-.9 2.3-2.3Z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>',
    zap: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/>',
    store: '<path d="M4 9h16l-1-4H5L4 9Zm0 0v11h16V9M9 20v-6h6v6"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".8" fill="currentColor"/>',
    facebook: '<path d="M14 21v-8h3l.5-3.5H14V7.8c0-1 .3-1.8 1.8-1.8h1.8V3c-.3 0-1.4-.1-2.7-.1-2.7 0-4.4 1.6-4.4 4.6v2H7.5V13h3v8"/>',
    threads: '<path d="M16.5 11.3c-.1-2.6-1.6-4.1-4.1-4.1-1.6 0-2.9.7-3.6 1.9M7 15.5c.8 2.3 2.8 3.5 5.2 3.5 3.3 0 5.5-2 5.5-4.8 0-2.6-2-4.1-5-4.1-2.2 0-3.6 1-3.6 2.5 0 1.3 1.1 2.2 2.6 2.2 2.4 0 3.6-1.8 3.6-4.6"/><circle cx="12" cy="12" r="9.5"/>',
    music: '<path d="M14 4v10.5a3.5 3.5 0 1 1-2-3.2V4h2Zm0 0c.5 2.4 2.2 4 5 4.3"/>',
    whatsapp: '!<path d="M12 2.2A9.7 9.7 0 0 0 3.6 16.8L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7c-1.5 0-3-.4-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 2.9 2.9 0 0 0-.9 2.2 5.1 5.1 0 0 0 1 2.7 11.6 11.6 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.2l-.4-.2Z"/>'
  };
  function icon(name) {
    const d = ICONS[name] || '';
    if (d[0] === '!') return `<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d.slice(1)}</svg>`;
    return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  }
  function hydrateIcons(root = document) {
    $$('[data-icon]', root).forEach(el => { if (!el.dataset.iconDone) { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)); el.dataset.iconDone = '1'; } });
  }

  /* Foto del producto: acepta links de Google Drive ("cualquier persona con el enlace") */
  function photoUrl(url) {
    const m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/.exec(url);
    return m ? `https://lh3.googleusercontent.com/d/${m[1]}=w1000` : url;
  }
  /* Video del producto: YouTube, Instagram, TikTok, Google Drive o un archivo .mp4 */
  function videoHTML(url, title) {
    let m;
    const frame = src => `<iframe src="${esc(src)}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    if ((m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{6,})/.exec(url))) return frame(`https://www.youtube.com/embed/${m[1]}`);
    if ((m = /instagram\.com\/(?:reel|p)\/([\w-]+)/.exec(url))) return frame(`https://www.instagram.com/p/${m[1]}/embed`);
    if ((m = /tiktok\.com\/.*video\/(\d+)/.exec(url))) return frame(`https://www.tiktok.com/embed/v2/${m[1]}`);
    if ((m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/.exec(url))) return frame(`https://drive.google.com/file/d/${m[1]}/preview`);
    return `<video src="${esc(url)}" controls playsinline preload="metadata"></video>`;
  }
  /* Ilustración para productos nuevos de la planilla que todavía no tienen foto */
  function defaultArt(p) {
    const hex = (D.colors.find(c => c.id === p.color) || {}).hex;
    const palette = !hex || hex.startsWith('conic') ? ['#f6c9d1', '#fbf3ee', '#e7b6c0', '#f5c518'] : [hex, A.shade(hex, 0.25), A.shade(hex, -0.12)];
    const kind = { plantas: 'pot', cajas: 'box', floreros: 'vase' }[p.cat] || 'bouquet';
    let seed = 0; for (const ch of p.id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    return { kind, flowers: kind === 'pot' ? ['monstera'] : ['rose', 'peony', 'rose'], palette, wrap: kind === 'pot' ? '#c66b3d' : kind === 'box' ? '#2c2a2e' : '#efe2d6', ribbon: '#6b2433', bg: '#f3ebe4', count: 11, seed: seed + 1, eucalyptus: true };
  }
  /* Ilustración del producto (o foto real si se cargó `img`) */
  function artFor(p, o = {}) {
    if (!p) return A.art({ bg: '#f3ebe4' });
    if (p.img && !o.variant) return `<img src="${esc(photoUrl(p.img))}" alt="${esc(p.name)}" loading="lazy">`;
    const base = p.art || defaultArt(p);
    const mult = o.mult || 1;
    return A.art(Object.assign({}, base, {
      label: p.name,
      seed: (base.seed || 1) + (o.variant || 0) * 37,
      count: base.count ? Math.round(base.count * mult) : undefined
    }));
  }
  function itemArt(item) {
    if (item.kind === 'product') return artFor(byId(item.id) || LOCAL.find(x => x.id === item.id), { mult: (D.sizes.find(s => s.id === item.size) || {}).mult || 1 });
    return A.art(item.art);
  }

  /* ---------- Estado ---------- */
  const state = {
    cart: store.get('cart', []),
    wish: store.get('wish', []),
    recent: store.get('recent', []),
    coupon: store.get('coupon', null),
    zones: (C.zones || []).slice(),
    payments: { card: true, paypal: false, rate: null },
    f: { cat: 'all', occasions: new Set(), colors: new Set(), maxPrice: null, sameDay: false, offer: false, sort: 'featured' }
  };
  const LOCAL = D.products.slice(); // catálogo de respaldo (ilustraciones de adorno)
  const localArt = id => artFor(LOCAL.find(p => p.id === id));
  state.cart = state.cart.filter(i => (i.kind !== 'product' || byId(i.id)) && (i.kind !== 'custom' || i.build));
  state.wish = state.wish.filter(byId);

  /* Stock: null = sin límite */
  const inCart = id => state.cart.reduce((n, i) => n + (i.kind === 'product' && i.id === id ? i.qty : 0), 0);
  const left = p => p.stock == null ? Infinity : Math.max(0, p.stock - inCart(p.id));
  const soldOut = p => p.stock === 0;
  const isLow = p => p.stock != null && p.stock > 0 && p.stock <= (C.lowStockFrom || 3);
  const starsHTML = p => FEAT.resenas && p.rating ? `<span class="stars" aria-label="${p.rating} de 5">${stars(p.rating)}</span><span class="rev-n">(${p.reviews})</span>` : '';

  /* ---------- Toasts ---------- */
  function toast(title, text, opts = {}) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = (opts.art ? `<span class="mini__art">${opts.art}</span>` : icon(opts.icon || 'check')) +
      `<div><strong>${esc(title)}</strong>${text ? `<span>${esc(text)}</span>` : ''}</div>` +
      (opts.action ? `<button type="button">${esc(opts.action)}</button>` : '');
    if (opts.action) t.querySelector('button').addEventListener('click', () => { opts.onAction(); remove(); });
    $('#toasts').appendChild(t);
    const remove = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
    setTimeout(remove, opts.ms || 3800);
  }

  /* ---------- Capas (drawers, modales) ---------- */
  let lastFocus = null;
  const scrim = $('#scrim');
  function lock() { document.body.classList.add('locked'); }
  function unlockIfIdle() {
    const anyOpen = $$('.drawer.open, .filters.open').length || $$('.modal:not([hidden]), .search:not([hidden]), .checkout:not([hidden])').length;
    if (!anyOpen) { document.body.classList.remove('locked'); scrim.hidden = true; }
  }
  function openDrawer(id) {
    closeLayers();
    lastFocus = document.activeElement;
    const el = $('#' + id);
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    scrim.hidden = false; lock();
    setTimeout(() => { const b = el.querySelector('[data-close]'); b && b.focus(); }, 60);
  }
  function closeLayers() {
    $$('.drawer.open').forEach(d => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); });
    $('#filters').classList.remove('open');
    ['productModal', 'welcome'].forEach(id => { $('#' + id).hidden = true; });
    $('#search').hidden = true;
    scrim.hidden = true;
    unlockIfIdle();
    if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }
  function openModal(id) {
    closeLayers();
    lastFocus = document.activeElement;
    $('#' + id).hidden = false; lock();
    setTimeout(() => { const b = $('#' + id).querySelector('[data-close], button'); b && b.focus(); }, 60);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeLayers(); return; }
    if (e.target === scrim || e.target.classList.contains('modal')) closeLayers();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('#checkout').hidden && $('#search').hidden) { closeCheckout(); return; }
    closeLayers();
  });

  /* ---------- Anuncios, contador de entrega ---------- */
  const cutoffTxt = () => String(C.sameDayCutoffHour).padStart(2, '0') + ':00';
  function initAnnounce() {
    const msgs = [
      C.freeShippingFrom > 0 ? `Envío gratis en compras desde <b>${money(C.freeShippingFrom)}</b>` : 'Envíos a domicilio o <b>retiro sin costo</b> en el atelier',
      C.coordinated ? 'Coordinamos <b>cada entrega</b> con vos' : `Pedí antes de las ${cutoffTxt()} y <b>llega hoy</b>`,
      'Entregas <b>todos los días</b>, también domingos',
      'Tarjeta con dedicatoria <b>de regalo</b> en cada pedido'
    ];
    setAnnounce(msgs);
    const track = $('#announce');
    let i = 0;
    setInterval(() => {
      const items = $$('.announce__item', track);
      if (items.length < 2) return;
      if (i >= items.length || !items[i].classList.contains('on')) i = Math.max(0, items.findIndex(x => x.classList.contains('on')));
      items[i].classList.remove('on'); items[i].classList.add('out');
      const prev = items[i];
      setTimeout(() => prev.classList.remove('out'), 600);
      i = (i + 1) % items.length;
      items[i].classList.add('on');
    }, 4200);
  }
  function setAnnounce(msgs) {
    const bar = $('#announce').closest('.announce');
    if (bar) bar.hidden = !msgs.length;
    $('#announce').innerHTML = msgs.map((m, i) => `<p class="announce__item${i ? '' : ' on'}">${m}</p>`).join('');
  }
  // Texto de la planilla: *palabra* se muestra resaltada
  const rich = (t, tag) => esc(t).replace(/\*([^*]+)\*/g, `<${tag}>$1</${tag}>`);
  // Si algún texto dice "antes de las 14:00", la entrega en el día se corta a esa hora
  function cutoffFrom(texts) {
    if (C.coordinated) return false;
    const m = texts.map(t => /antes de las (\d{1,2})/i.exec(t)).find(Boolean);
    if (m && !C.cutoffFromSettings && +m[1] >= 6 && +m[1] <= 22 && +m[1] !== C.sameDayCutoffHour) { C.sameDayCutoffHour = +m[1]; renderCutoff(); return true; }
    return false;
  }
  function renderHero(h) {
    const hero = $('.hero'); if (!hero || !h) return;
    const set = (sel, html) => { const el = $(sel, hero); if (el && html) el.innerHTML = html; };
    set('.eyebrow', h.eyebrow && esc(h.eyebrow));
    set('.hero__title', h.titulo && rich(h.titulo, 'em'));
    set('.hero__script', h.cursiva && esc(h.cursiva));
    set('.hero__lead', h.texto && esc(h.texto));
    if (h.foto) { const img = $('.hero__frame img', hero); if (img) { img.src = photoUrl(h.foto); img.alt = 'FlorLatte'; } }
    if (Array.isArray(h.datos)) {
      const ul = $('.hero__stats', hero);
      ul.hidden = !h.datos.length;
      ul.innerHTML = h.datos.map(d => { const [a, b = ''] = d.split('/'); return `<li><strong>${esc(a.trim())}</strong><span>${esc(b.trim())}</span></li>`; }).join('');
    }
    if (Array.isArray(h.avisos)) { cutoffFrom(h.avisos); setAnnounce(h.avisos.map(a => rich(a, 'b'))); }
  }
  // Entregas coordinadas con el cliente: no hay hora límite ni cuenta regresiva
  function sameDayInfo(now = new Date()) {
    if (C.coordinated) return { open: true, ms: Infinity };
    const cutoff = new Date(now); cutoff.setHours(C.sameDayCutoffHour, 0, 0, 0);
    const open = now < cutoff;
    return { open, ms: cutoff - now };
  }
  function renderCutoff() {
    const { open, ms } = sameDayInfo();
    const el = $('#cutoff');
    el.hidden = TX.cutoffPill === '' || (C.coordinated && isAuto(TX.cutoffPill));
    if (C.coordinated && isAuto(TX.cutoffPill)) return;
    if (!isAuto(TX.cutoffPill)) { if (TX.cutoffPill) el.innerHTML = `<span class="pulse"></span>${rich(TX.cutoffPill, 'strong')}`; return; }
    if (open) {
      const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4);
      el.innerHTML = `<span class="pulse"></span>Pedí en las próximas <strong>${h ? h + ' h ' : ''}${m} min</strong> y llega hoy`;
    } else {
      el.innerHTML = `<span class="pulse"></span>Pedí ahora y llega <strong>mañana a primera hora</strong>`;
    }
  }

  /* ---------- Hero ---------- */
  function initHero() {
    if ($('#heroArt')) $('#heroArt').innerHTML = A.art({ flowers: ['peony', 'rose', 'rose', 'anemone'], palette: ['#f4a6b8', '#e86a92', '#c2335c', '#fbf3ee'], wrap: '#efe2d6', ribbon: '#1f3b2d', bg: '#f7dfe6', count: 14, seed: 77, eucalyptus: true, label: 'Ramo de peonías y rosas' });
    const colors = ['#e7b6c0', '#f4d3d8', '#c98a98', '#fbeef0'];
    $('#petals').innerHTML = Array.from({ length: 14 }, (_, i) =>
      `<span class="petal" style="left:${(i * 7.3 + 3) % 100}%;background:${colors[i % 4]};animation-duration:${7 + (i % 5) * 1.6}s;animation-delay:${-i * 1.1}s;--dx:${(i % 2 ? 1 : -1) * (40 + i * 6)}px;transform:scale(${0.6 + (i % 3) * 0.25})"></span>`).join('');
  }

  /* ---------- Ocasiones y categorías ---------- */
  function renderOccasions() {
    const sec = $('#occasions').closest('section');
    if (sec) sec.hidden = !D.occasions.length;
    $('#occasions').innerHTML = D.occasions.map(o =>
      `<button class="occasion${state.f.occasions.has(o.id) && state.f.occasions.size === 1 ? ' active' : ''}" data-occ="${esc(o.id)}"><span class="occasion__art">${o.img ? `<img src="${esc(photoUrl(o.img))}" alt="" loading="lazy">` : A.art(Object.assign({ label: o.name }, o.art || OCC_ART))}</span>${esc(o.name)}</button>`).join('');
  }
  const OCC_ART = { flowers: ['peony', 'rose', 'daisy'], palette: ['#f4a6b8', '#fbf3ee', '#e7b6c0'], bg: '#f3ebe4', count: 6, seed: 29 };

  /* ---------- Destacados (los 4 cartelitos de arriba) ---------- */
  const PERK_ICONS = ['truck', 'leaf', 'card', 'shield', 'gift', 'sparkle', 'clock', 'zap'];
  function renderPerks(list) {
    const box = $('.perks__inner'); if (!box) return;
    box.closest('.perks').hidden = !list.length;
    box.style.gridTemplateColumns = list.length && list.length < 4 && innerWidth > 900 ? `repeat(${list.length}, 1fr)` : '';
    box.innerHTML = list.map((k, i) => `<div class="perk"><span data-icon="${PERK_ICONS[i % PERK_ICONS.length]}"></span><div><strong>${esc(k.title)}</strong><span>${esc(k.text)}</span></div></div>`).join('');
    hydrateIcons(box);
    // Si un destacado dice "antes de las 14:00", la entrega en el día se corta a esa hora
    if (cutoffFrom(list.map(k => k.text + ' ' + k.title))) {
      $$('.announce__item').forEach(el => { if (/antes de las|before|antes das/i.test(el.textContent)) el.innerHTML = `Pedí antes de las ${cutoffTxt()} y <b>llega hoy</b>`; });
    }
  }
  $('#occasions').addEventListener('click', e => {
    const b = e.target.closest('[data-occ]'); if (!b) return;
    const id = b.dataset.occ;
    const only = state.f.occasions.size === 1 && state.f.occasions.has(id);
    state.f.occasions = only ? new Set() : new Set([id]);
    state.f.cat = 'all';
    renderAllShop();
    renderOccasions();
    if (!only) $('#tienda').scrollIntoView({ behavior: 'smooth' });
  });
  function renderCats() {
    const cats = [{ id: 'all', name: 'Todo' }].concat(D.categories);
    $('#cats').innerHTML = cats.map(c => `<button class="chip" role="tab" aria-selected="${state.f.cat === c.id}" data-cat="${c.id}">${c.name}</button>`).join('');
  }
  $('#cats').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    state.f.cat = b.dataset.cat; renderAllShop();
  });
  $$('.footer [data-cat]').forEach(a => a.addEventListener('click', () => { state.f.cat = a.dataset.cat; renderAllShop(); }));

  /* ---------- Filtros ---------- */
  function renderFilters() {
    $('#fOccasions').innerHTML = D.occasions.map(o => {
      const n = D.products.filter(p => p.occasions.includes(o.id)).length;
      return `<label class="check"><input type="checkbox" value="${o.id}" ${state.f.occasions.has(o.id) ? 'checked' : ''}>${o.name}<span class="n">${n}</span></label>`;
    }).join('');
    $('#fColors').innerHTML = D.colors.map(c => `<button class="swatch" style="background:${c.hex}" aria-label="${c.name}" title="${c.name}" aria-pressed="${state.f.colors.has(c.id)}" data-color="${c.id}"></button>`).join('');
    // El rango del filtro de precio sigue a los productos (sin tope: se ven todos)
    const prices = D.products.map(p => p.price).filter(v => v > 0);
    const cap = Math.max(1000, Math.ceil(Math.max(0, ...prices) / 100) * 100);
    $('#fPrice').min = Math.min(cap - 100, Math.floor(Math.min(cap, ...prices) / 100) * 100);
    $('#fPrice').max = cap;
    $('#fPrice').value = state.f.maxPrice ?? cap;
    $('#priceOut').textContent = money(state.f.maxPrice ?? cap);
    $('#fSameDay').checked = state.f.sameDay;
    $('#fOffer').checked = state.f.offer;
    $('#sort').value = state.f.sort;
  }
  $('#fOccasions').addEventListener('change', e => {
    const v = e.target.value; e.target.checked ? state.f.occasions.add(v) : state.f.occasions.delete(v);
    renderGrid(); renderOccasions(); renderActiveFilters();
  });
  $('#fColors').addEventListener('click', e => {
    const b = e.target.closest('[data-color]'); if (!b) return;
    const v = b.dataset.color; state.f.colors.has(v) ? state.f.colors.delete(v) : state.f.colors.add(v);
    b.setAttribute('aria-pressed', state.f.colors.has(v)); renderGrid(); renderActiveFilters();
  });
  $('#fPrice').addEventListener('input', e => { const v = +e.target.value; state.f.maxPrice = v >= +e.target.max ? null : v; $('#priceOut').textContent = money(v); renderGrid(); renderActiveFilters(); });
  $('#fSameDay').addEventListener('change', e => { state.f.sameDay = e.target.checked; renderGrid(); renderActiveFilters(); });
  $('#fOffer').addEventListener('change', e => { state.f.offer = e.target.checked; renderGrid(); renderActiveFilters(); });
  $('#sort').addEventListener('change', e => { state.f.sort = e.target.value; renderGrid(); });
  function clearFilters() {
    Object.assign(state.f, { cat: 'all', occasions: new Set(), colors: new Set(), maxPrice: null, sameDay: false, offer: false });
    renderAllShop(); renderOccasions();
  }
  $('#clearFilters').addEventListener('click', clearFilters);
  $('#emptyClear').addEventListener('click', clearFilters);
  $('#filtersBtn').addEventListener('click', () => { closeLayers(); $('#filters').classList.add('open'); scrim.hidden = false; lock(); });
  $('#filtersClose').addEventListener('click', closeLayers);

  function renderActiveFilters() {
    const chips = [];
    state.f.occasions.forEach(id => chips.push([`occ:${id}`, occName(id)]));
    state.f.colors.forEach(id => chips.push([`col:${id}`, D.colors.find(c => c.id === id).name]));
    if (state.f.maxPrice != null) chips.push(['price', 'Hasta ' + money(state.f.maxPrice)]);
    if (state.f.sameDay) chips.push(['sameDay', 'Entrega hoy']);
    if (state.f.offer) chips.push(['offer', 'Ofertas']);
    $('#activeFilters').innerHTML = chips.map(([k, l]) => `<button class="chip chip--sm" data-rm="${k}" aria-label="Quitar filtro ${esc(l)}">${esc(l)}${icon('close')}</button>`).join('');
  }
  $('#activeFilters').addEventListener('click', e => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    const [k, v] = b.dataset.rm.split(':');
    if (k === 'occ') state.f.occasions.delete(v);
    if (k === 'col') state.f.colors.delete(v);
    if (k === 'price') state.f.maxPrice = null;
    if (k === 'sameDay') state.f.sameDay = false;
    if (k === 'offer') state.f.offer = false;
    renderAllShop(); renderOccasions();
  });

  function filtered() {
    const f = state.f;
    let list = D.products.filter(p =>
      (f.cat === 'all' || p.cat === f.cat) &&
      (!f.occasions.size || p.occasions.some(o => f.occasions.has(o))) &&
      (!f.colors.size || f.colors.has(p.color)) &&
      (f.maxPrice == null || p.price <= f.maxPrice) &&
      (!f.sameDay || p.sameDay) &&
      (!f.offer || p.oldPrice));
    const sorters = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
      name: (a, b) => a.name.localeCompare(b.name, 'es')
    };
    if (sorters[f.sort]) list = list.slice().sort(sorters[f.sort]);
    return list;
  }

  /* ---------- Grilla ---------- */
  function cardHTML(p, i) {
    const fav = state.wish.includes(p.id);
    const badge = soldOut(p) ? '<span class="badge badge--out">Agotado</span>' : p.badge ? `<span class="badge${p.oldPrice ? ' badge--sale' : ''}">${esc(p.badge)}</span>` : '';
    return `<article class="card${soldOut(p) ? ' card--out' : ''}" style="animation-delay:${Math.min(i, 8) * 45}ms">
      <div class="card__media" data-open="${p.id}" role="button" tabindex="0" aria-label="Ver ${esc(p.name)}">
        ${badge}${artFor(p)}
        <div class="card__quick">
          ${soldOut(p) ? `<button class="btn btn--primary" disabled>Agotado</button>` : `<button class="btn btn--primary" data-add="${p.id}">${icon('bag')}Agregar</button>`}
          <button class="btn btn--ghost" data-open="${p.id}" aria-label="Vista rápida">${icon('search')}</button>
        </div>
      </div>
      <button class="fav" data-fav="${p.id}" aria-pressed="${fav}" aria-label="${fav ? 'Quitar de' : 'Agregar a'} favoritos">${icon('heart')}</button>
      <div class="card__body">
        <div class="card__row"><h3 class="card__name" data-open="${p.id}">${esc(p.name)}</h3><span class="price">${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ''}${money(p.price)}</span></div>
        <div class="card__meta">${starsHTML(p)}${p.sameDay && !C.coordinated && !soldOut(p) ? `<span class="tag-today">${icon('zap')}Llega hoy</span>` : ''}${isLow(p) ? `<span class="low">Quedan ${p.stock}</span>` : ''}</div>
      </div>
    </article>`;
  }
  function renderGrid() {
    const list = filtered();
    $('#grid').innerHTML = list.map(cardHTML).join('');
    $('#empty').hidden = list.length > 0;
    $('#resultCount').textContent = `${list.length} ${list.length === 1 ? 'producto' : 'productos'}`;
  }
  function renderAllShop() { renderCats(); renderFilters(); renderActiveFilters(); renderGrid(); }

  // Delegación para tarjetas, favoritos y agregados en toda la página
  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { e.stopPropagation(); quickAdd(add.dataset.add); return; }
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.stopPropagation(); toggleWish(fav.dataset.fav, fav); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openProduct(open.dataset.open); }
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card__media[data-open]')) { e.preventDefault(); openProduct(e.target.dataset.open); }
  });

  /* ---------- Favoritos ---------- */
  function toggleWish(id, btn) {
    const i = state.wish.indexOf(id);
    if (i >= 0) state.wish.splice(i, 1); else state.wish.unshift(id);
    store.set('wish', state.wish);
    const on = state.wish.includes(id);
    $$(`[data-fav="${id}"]`).forEach(b => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Quitar de' : 'Agregar a') + ' favoritos'); });
    if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
    if (on) toast('Guardado en favoritos', byId(id).name, { art: artFor(byId(id)), action: 'Ver', onAction: () => openDrawer('wishlist') });
    renderWish(); updateCounts('wish');
  }
  function renderWish() {
    const body = $('#wishBody');
    if (!state.wish.length) {
      body.innerHTML = `<div class="drawer-empty"><span class="mini__art">${localArt('jardin-peonias')}</span><strong>Todavía no guardaste nada</strong><p>Tocá el corazón en cualquier producto para guardarlo acá.</p><a href="#tienda" class="btn btn--primary" data-close>Explorar la tienda</a></div>`;
      return;
    }
    body.innerHTML = state.wish.map(id => {
      const p = byId(id);
      return `<div class="line-item"><span class="line-item__art" data-open="${p.id}">${artFor(p)}</span><div class="line-item__info">
        <div class="line-item__top"><strong>${esc(p.name)}</strong><span class="price">${money(p.price)}</span></div>
        <span class="line-item__opts">${catName(p.cat)}${soldOut(p) ? ' · Agotado' : ''}</span>
        <div class="line-item__bottom">${soldOut(p) ? '<span></span>' : `<button class="btn btn--primary btn--sm" data-add="${p.id}">Agregar al carrito</button>`}<button class="remove" data-fav="${p.id}">Quitar</button></div>
      </div></div>`;
    }).join('');
  }

  /* ---------- Vistos recientemente ---------- */
  function pushRecent(id) {
    state.recent = [id].concat(state.recent.filter(x => x !== id)).slice(0, 8);
    store.set('recent', state.recent); renderRecent();
  }
  function renderRecent() {
    const list = state.recent.map(byId).filter(Boolean);
    $('#recentWrap').hidden = !list.length;
    $('#recent').innerHTML = list.map(p => `<button class="mini" data-open="${p.id}"><span class="mini__art">${artFor(p)}</span><div><strong>${esc(p.name)}</strong><span>${money(p.price)}</span></div></button>`).join('');
  }

  /* ---------- Carrito ---------- */
  function saveCart() { store.set('cart', state.cart); store.set('coupon', state.coupon); renderCart(); updateCounts('cart'); }
  function addToCart(item) {
    const existing = state.cart.find(i => i.key === item.key);
    if (existing) existing.qty += item.qty; else state.cart.push(item);
    saveCart();
  }
  function productItem(p, sizeId, addons = [], qty = 1) {
    const size = p.cat === 'plantas' ? { id: D.sizes[0].id, name: '', mult: 1 } : (D.sizes.find(s => s.id === sizeId) || D.sizes[0]);
    sizeId = size.id;
    addons = addons.filter(a => D.addons.some(x => x.id === a));
    const addonObjs = addons.map(a => D.addons.find(x => x.id === a));
    const unit = round10(p.price * size.mult) + addonObjs.reduce((s, a) => s + a.price, 0);
    const opts = [size.name || null].concat(addonObjs.map(a => '+ ' + a.name)).filter(Boolean).join(' · ');
    return { key: [p.id, sizeId].concat(addons.slice().sort()).join('|'), kind: 'product', id: p.id, name: p.name, size: sizeId, addons, unit, qty, opts };
  }
  function noStock(p) {
    toast(soldOut(p) ? 'Producto agotado' : 'No hay más stock', soldOut(p) ? p.name : `Ya tenés en el carrito todas las unidades de ${p.name}.`, { icon: 'info' });
  }
  function quickAdd(id) {
    const p = byId(id);
    if (!p) return;
    if (left(p) < 1) return noStock(p);
    addToCart(productItem(p));
    toast('Agregado al carrito', p.name, { art: artFor(p), action: 'Ver carrito', onAction: () => openDrawer('cart') });
  }
  /* Envío: a domicilio con precio por zona (hoja "Envios" de la planilla) o retiro sin costo */
  // El cliente elige su barrio; cada barrio pertenece a una zona con su precio
  const zoneByName = name => { const v = normTxt(name); return v ? state.zones.find(z => (z.barrios || []).some(b => normTxt(b) === v) || normTxt(z.name) === v) : null; };
  const barrioOptions = () => {
    const seen = new Set(), out = [];
    state.zones.forEach(z => ((z.barrios && z.barrios.length) ? z.barrios : [z.name]).forEach(b => { const k = normTxt(b); if (k && !seen.has(k)) { seen.add(k); out.push({ name: b, zone: z }); } }));
    return out.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  };
  const isTodayIso = iso => { const d = new Date(); d.setHours(0, 0, 0, 0); return iso === d.toISOString().slice(0, 10); };
  const freeShipping = (subtotal, discount, cp) => (C.freeShippingFrom > 0 && subtotal - discount >= C.freeShippingFrom) || (cp && cp.type === 'shipping');
  function totals(method = 'delivery', zone = null, date = null) {
    const subtotal = state.cart.reduce((s, i) => s + i.unit * i.qty, 0);
    const cp = state.coupon && C.coupons[state.coupon];
    const discount = cp && cp.type === 'percent' ? round10(subtotal * cp.value / 100) : 0;
    const needsShipping = state.cart.some(i => i.kind !== 'plan');
    const z = zone ? zoneByName(zone) : null;
    let shipping = 0, shippingKnown = true;
    if (needsShipping && method === 'delivery') {
      if (freeShipping(subtotal, discount, cp)) shipping = 0;
      else if (z) shipping = z.price + (date && isTodayIso(date) ? (C.sameDayExtra || 0) : 0);
      else shippingKnown = false;
    }
    return { subtotal, discount, shipping, shippingKnown, total: Math.max(0, subtotal - discount + shipping), count: state.cart.reduce((s, i) => s + i.qty, 0) };
  }
  async function applyCoupon(code, msgEl) {
    code = (code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) return false;
    if (!C.coupons[code] && C.couponsOn && API && !DEMO) {
      try { const r = await planilla({ action: 'coupon', code }); if (r && r.coupon) C.coupons[code] = r.coupon; } catch (e) { /* sin conexión: se avisa abajo */ }
    }
    if (C.coupons[code]) {
      state.coupon = code; saveCart();
      toast('Cupón aplicado', C.coupons[code].label, { icon: 'gift' });
      return true;
    }
    if (msgEl) { msgEl.innerHTML = `El código <b data-no-i18n>${esc(code)}</b> no existe o ya venció. Revisá que esté bien escrito.`; msgEl.className = 'coupon-msg err'; }
    return false;
  }
  function couponBlock(id) {
    if (!hasCoupons()) return '';
    if (state.coupon && !C.coupons[state.coupon]) state.coupon = null;
    if (state.coupon) return `<div class="coupon-msg ok">${icon('check')} Cupón <b>${state.coupon}</b> aplicado · ${C.coupons[state.coupon].label} <button class="remove" data-rmcoupon>Quitar</button></div>`;
    return `<form class="coupon" data-coupon><label class="visually-hidden" for="${id}">Código de descuento</label><input id="${id}" placeholder="Código de descuento" autocomplete="off"><button class="btn btn--ghost btn--sm" type="submit">Aplicar</button></form><p class="coupon-msg" aria-live="polite"></p>`;
  }
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-coupon]'); if (!f) return;
    e.preventDefault();
    const ok = await applyCoupon(f.querySelector('input').value, f.nextElementSibling);
    if (ok) renderCart();
    if (ok && !$('#checkout').hidden) renderCheckout();
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-rmcoupon]')) { state.coupon = null; saveCart(); if (!$('#checkout').hidden) renderCheckout(); }
  });

  function renderCart() {
    const t = totals();
    $('#cartHeadCount').textContent = t.count ? `(${t.count})` : '';
    const prog = $('#shipProgress');
    if (C.freeShippingFrom > 0 && state.cart.some(i => i.kind !== 'plan')) {
      const left = C.freeShippingFrom - (t.subtotal - t.discount);
      const pct = Math.min(100, (t.subtotal - t.discount) / C.freeShippingFrom * 100);
      prog.innerHTML = (left > 0 ? `Te faltan <b>${money(left)}</b> para el <b>envío gratis</b>` : `${icon('check')} ¡Tenés <b>envío gratis</b>!`) + `<div class="bar"><i style="width:${pct}%"></i></div>`;
    } else prog.innerHTML = '';

    const body = $('#cartBody'), foot = $('#cartFoot');
    if (!state.cart.length) {
      body.innerHTML = `<div class="drawer-empty"><span class="mini__art">${localArt('sol-de-manana')}</span><strong>Tu carrito está vacío</strong><p>Llenalo de flores: tenemos ramos desde ${money(Math.min(...D.products.map(p => p.price)))}.</p><a href="#tienda" class="btn btn--primary" data-close>Ver la tienda</a></div>`;
      foot.hidden = true; return;
    }
    foot.hidden = false;
    const upsell = ['mini-gracias', 'trio-suculentas', 'lavanda-miel'].map(byId).filter(p => p && !soldOut(p) && !state.cart.some(i => i.id === p.id)).slice(0, 2);
    body.innerHTML = state.cart.map((i, idx) => `
      <div class="line-item"><span class="line-item__art">${itemArt(i)}</span><div class="line-item__info">
        <div class="line-item__top"><strong>${esc(i.name)}</strong><span class="price">${money(i.unit * i.qty)}</span></div>
        ${i.opts ? `<span class="line-item__opts">${esc(i.opts)}</span>` : ''}
        <div class="line-item__bottom">
          <div class="qty"><button data-q="${idx}" data-d="-1" aria-label="Quitar uno">${icon('minus')}</button><output aria-label="Cantidad">${i.qty}</output><button data-q="${idx}" data-d="1" aria-label="Agregar uno">${icon('plus')}</button></div>
          <button class="remove" data-rm-item="${idx}">Eliminar</button>
        </div>
      </div></div>`).join('') +
      (upsell.length ? `<div class="upsell"><h4>Sumá un detalle</h4><div class="upsell__row">${upsell.map(p => `<div class="upsell__item"><span class="mini__art">${artFor(p)}</span><div><strong>${esc(p.name)}</strong>${money(p.price)}</div><button class="btn btn--ghost btn--sm" data-add="${p.id}">${icon('plus')}</button></div>`).join('')}</div></div>` : '');
    foot.innerHTML = couponBlock('cartCoupon') + `
      <div class="totals">
        <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
        ${t.discount ? `<div class="discount"><span>Descuento</span><span>−${money(t.discount)}</span></div>` : ''}
        <div><span>Envío</span><span class="muted">Se calcula según tu barrio</span></div>
        <div class="grand"><span>Total</span><span>${money(t.total)}</span></div>
      </div>
      <button class="btn btn--primary btn--lg btn--block" id="goCheckout">${icon('lock')}Finalizar compra</button>`;
    $('#goCheckout').addEventListener('click', openCheckout);
  }
  $('#cartBody').addEventListener('click', e => {
    const q = e.target.closest('[data-q]');
    if (q) {
      const it = state.cart[+q.dataset.q];
      const prod = it.kind === 'product' && byId(it.id);
      if (+q.dataset.d > 0 && prod && left(prod) < 1) return noStock(prod);
      it.qty += +q.dataset.d;
      if (it.qty < 1) state.cart.splice(+q.dataset.q, 1);
      saveCart(); return;
    }
    const rm = e.target.closest('[data-rm-item]');
    if (rm) {
      const [removed] = state.cart.splice(+rm.dataset.rmItem, 1); saveCart();
      toast('Producto eliminado', removed.name, { icon: 'close', action: 'Deshacer', onAction: () => { state.cart.push(removed); saveCart(); } });
    }
  });

  function updateCounts(which) {
    const set = (el, n) => {
      const prev = +el.textContent; el.textContent = n; el.classList.toggle('on', n > 0);
      if (n > prev) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    };
    if (!which || which === 'cart') set($('#cartCount'), totals().count);
    if (!which || which === 'wish') set($('#wishCount'), state.wish.length);
  }

  /* ---------- Ficha de producto ---------- */
  const acc = (title, txt, def) => { const t = txt === undefined ? def : txt; return t ? `<details><summary>${title} ${icon('plus')}</summary><p>${esc(t)}</p></details>` : ''; };
  function openProduct(id) {
    const p = byId(id); if (!p) return;
    pushRecent(id);
    let size = D.sizes[0].id, qty = 1, view = 0;
    const addons = new Set();
    const isPlant = p.cat === 'plantas';
    const panel = $('#pmPanel');
    const fav = state.wish.includes(p.id);
    panel.innerHTML = `
      <button class="icon-btn modal__x" data-close aria-label="Cerrar">${icon('close')}</button>
      <div class="pm__gallery">
        <div class="pm__main" id="pmMain" title="Tocá para hacer zoom"></div>
        <div class="pm__thumbs" id="pmThumbs"></div>
      </div>
      <div class="pm__info">
        <div><p class="eyebrow">${catName(p.cat)} · ${p.occasions.map(occName).join(', ')}</p><h2 id="pmTitle">${esc(p.name)}</h2></div>
        ${FEAT.resenas && p.rating ? `<div class="pm__rating"><span class="stars">${stars(p.rating)}</span>${p.rating.toFixed(1).replace('.', ',')} · ${p.reviews} reseñas</div>` : ''}
        <div class="pm__price" id="pmPrice"></div>
        <p class="pm__desc">${esc(p.desc)}</p>
        <p class="pm__stems">${esc(p.stems)}</p>
        ${isPlant || D.sizes.length < 2 ? '' : `<div><p class="opt-title"><span>Tamaño</span></p><div class="sizes" id="pmSizes">${D.sizes.map(s => `<button class="size" data-size="${s.id}" aria-pressed="${s.id === size}"><strong>${esc(s.name)}</strong><span>${esc(s.note || '')}</span><em>${money(round10(p.price * s.mult))}</em></button>`).join('')}</div></div>`}
        <div${D.addons.length ? '' : ' hidden'}><p class="opt-title"><span>Completá el regalo</span><span>opcional</span></p><div class="addons" id="pmAddons">${D.addons.map(a => `<label class="addon"><span class="check"><input type="checkbox" value="${esc(a.id)}"></span>${esc(a.name)}<span>+${money(a.price)}</span></label>`).join('')}</div></div>
        <div class="pm__buy">
          <div class="qty"><button data-pq="-1" aria-label="Menos">${icon('minus')}</button><output id="pmQty">1</output><button data-pq="1" aria-label="Más">${icon('plus')}</button></div>
          <button class="btn btn--primary" id="pmAdd"></button>
          <button class="fav" data-fav="${p.id}" aria-pressed="${fav}" aria-label="${fav ? 'Quitar de' : 'Agregar a'} favoritos">${icon('heart')}</button>
        </div>
        <div class="pm__notes">
          ${p.sameDay || C.coordinated
            ? (isAuto(TX.pmSameDay) && C.coordinated ? `<div>${icon('zap')}<span>Coordinamos <b>día y horario</b> de entrega con vos</span></div>` : isAuto(TX.pmSameDay) ? `<div>${icon('zap')}<span>${sameDayInfo().open ? 'Pedilo ahora y <b>llega hoy</b>' : 'Llega <b>mañana</b> a primera hora'}</span></div>` : TX.pmSameDay ? `<div>${icon('zap')}<span>${rich(TX.pmSameDay, 'b')}</span></div>` : '')
            : (TX.pmOther === undefined ? `<div>${icon('truck')}<span>Entrega en 24 a 48 h</span></div>` : TX.pmOther ? `<div>${icon('truck')}<span>${rich(TX.pmOther, 'b')}</span></div>` : '')}
          ${TX.pmCard === undefined ? `<div>${icon('card')}<span>Tarjeta con dedicatoria incluida</span></div>` : TX.pmCard ? `<div>${icon('card')}<span>${rich(TX.pmCard, 'b')}</span></div>` : ''}
          ${soldOut(p) ? `<div>${icon('info')}<span class="low">Agotado por ahora. Escribinos y te avisamos cuando vuelva.</span></div>` : isLow(p) ? `<div>${icon('info')}<span class="low">¡Últimas ${p.stock} unidades!</span></div>` : ''}
        </div>
        <div class="pm__acc">
          ${acc('Cuidados', isPlant ? TX.carePlants : TX.careFlowers, isPlant ? 'Ubicala con luz indirecta y regá cuando el sustrato esté seco al tacto. Evitá el sol directo del mediodía.' : 'Cortá 2 cm de los tallos en diagonal, cambiá el agua cada dos días y alejá el ramo del sol directo y la fruta madura. Así dura hasta 10 días.')}
          ${acc('Envío y entrega', TX.shipInfo, `Envío a domicilio con costo según tu barrio: lo ves al elegirlo en el checkout, antes de pagar. Retiro sin costo en ${C.address}.`)}
          ${acc('Garantía de frescura', TX.guarantee, 'Si algo no llega perfecto, mandanos una foto dentro de las 48 h y lo reponemos sin costo.')}
        </div>
      </div>`;
    const mult = () => isPlant ? 1 : (D.sizes.find(s => s.id === size) || D.sizes[0]).mult;
    const unit = () => round10(p.price * mult()) + Array.from(addons).reduce((s, a) => s + D.addons.find(x => x.id === a).price, 0);
    function paint() {
      const photos = p.imgs && p.imgs.length ? p.imgs : null;
      const vids = p.vids || [];
      const nPics = photos ? photos.length : (vids.length ? 1 : 3);
      const shot = v => v >= nPics ? null : photos ? `<img src="${esc(photoUrl(photos[v]))}" alt="${esc(p.name)} · foto ${v + 1}" loading="lazy">` : artFor(p, { mult: mult(), variant: v });
      const views = Array.from({ length: nPics + vids.length }, (_, v) => v);
      const key = view + '|' + (photos || view >= nPics ? '' : mult());
      if ($('#pmMain').dataset.k !== key) {
        $('#pmMain').dataset.k = key;
        $('#pmMain').classList.toggle('pm__main--video', view >= nPics);
        $('#pmMain').innerHTML = view >= nPics ? videoHTML(vids[view - nPics], p.name) : shot(view);
      }
      $('#pmThumbs').hidden = views.length < 2;
      $('#pmThumbs').innerHTML = views.map(v => v >= nPics
        ? `<button class="pm__thumb pm__thumb--video" data-view="${v}" aria-pressed="${v === view}" aria-label="Video ${v - nPics + 1}"><span>▶</span></button>`
        : `<button class="pm__thumb" data-view="${v}" aria-pressed="${v === view}" aria-label="Foto ${v + 1}">${shot(v)}</button>`).join('');
      $('#pmPrice').innerHTML = `${money(unit())}${p.oldPrice && size === D.sizes[0].id ? `<s>${money(p.oldPrice)}</s><span class="save">Ahorrás ${money(p.oldPrice - p.price)}</span>` : ''}`;
      $('#pmAdd').disabled = left(p) < 1;
      $('#pmAdd').innerHTML = soldOut(p) ? 'Agotado' : left(p) < 1 ? 'Ya está todo en tu carrito' : `${icon('bag')}Agregar · ${money(unit() * qty)}`;
      $('#pmQty').textContent = qty;
    }
    panel.onclick = e => {
      const s = e.target.closest('[data-size]');
      if (s) { size = s.dataset.size; $$('#pmSizes [data-size]').forEach(b => b.setAttribute('aria-pressed', b === s)); paint(); return; }
      const v = e.target.closest('[data-view]');
      if (v) { view = +v.dataset.view; paint(); return; }
      const q = e.target.closest('[data-pq]');
      if (q) { qty = Math.max(1, Math.min(20, left(p), qty + +q.dataset.pq)); paint(); return; }
      if (e.target.closest('#pmMain') && !$('#pmMain').classList.contains('pm__main--video')) $('#pmMain').classList.toggle('zoom');
    };
    $('#pmAddons').onchange = e => { e.target.checked ? addons.add(e.target.value) : addons.delete(e.target.value); paint(); };
    $('#pmAdd').onclick = () => {
      if (left(p) < qty) return noStock(p);
      addToCart(productItem(p, size, Array.from(addons), qty));
      openDrawer('cart');
    };
    paint();
    openModal('productModal');
  }

  /* ---------- Búsqueda ---------- */
  function openSearch() {
    closeLayers(); lastFocus = document.activeElement;
    $('#search').hidden = false; lock();
    const tags = ['Rosas', 'Girasoles', 'Peonías', 'Cumpleaños', 'Plantas', 'Caja'];
    $('#searchSuggest').innerHTML = `<p>Populares:</p>` + tags.map(t => `<button class="chip chip--sm" data-q="${t}">${t}</button>`).join('');
    $('#searchInput').value = ''; renderSearch('');
    setTimeout(() => $('#searchInput').focus(), 50);
  }
  function renderSearch(q) {
    const nq = norm(q.trim());
    const res = $('#searchResults');
    if (!nq) { res.innerHTML = ''; return; }
    const hits = D.products.filter(p => norm([p.name, p.desc, p.stems, catName(p.cat), p.occasions.map(occName).join(' ')].join(' ')).includes(nq));
    if (!hits.length) { res.innerHTML = `<p class="muted" style="padding:10px">No encontramos <b data-no-i18n>${esc(q)}</b>. Probá con "rosas", "plantas" o una ocasión como "cumpleaños".</p>`; return; }
    const mark = name => {
      const i = norm(name).indexOf(nq);
      return i < 0 ? esc(name) : esc(name.slice(0, i)) + '<mark>' + esc(name.slice(i, i + nq.length)) + '</mark>' + esc(name.slice(i + nq.length));
    };
    res.innerHTML = hits.map(p => `<button class="result" data-open="${p.id}"><span class="mini__art">${artFor(p)}</span><div><strong>${mark(p.name)}</strong><span>${catName(p.cat)} · ${esc(p.stems)}</span></div><span class="price">${money(p.price)}</span></button>`).join('');
  }
  $('#searchBtn').addEventListener('click', openSearch);
  $('#searchInput').addEventListener('input', e => renderSearch(e.target.value));
  $('#searchSuggest').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; $('#searchInput').value = b.dataset.q; renderSearch(b.dataset.q); });
  document.addEventListener('keydown', e => {
    if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !e.target.matches('input, textarea, select')) { e.preventDefault(); openSearch(); }
  });

  /* ---------- Armá tu ramo ---------- */
  const builder = store.get('builder', null) || {
    wrap: 'kraft',
    items: { rose: { qty: 5, color: '#f4a6b8' }, peony: { qty: 2, color: '#f4a6b8' }, daisy: { qty: 3, color: '#ffffff' } }
  };
  function syncBuilder() {
    D.builderFlowers.forEach(f => {
      const it = builder.items[f.type];
      if (!it) builder.items[f.type] = { qty: 0, color: f.colors[0] };
      else if (!f.colors.includes(it.color)) it.color = f.colors[0];
    });
    if (!D.wraps.some(w => w.id === builder.wrap)) builder.wrap = D.wraps[0].id;
  }
  syncBuilder();
  const drawOf = f => f.art || f.type;
  function builderStems() {
    const stems = [];
    D.builderFlowers.forEach(f => { const it = builder.items[f.type]; for (let i = 0; i < it.qty; i++) stems.push({ type: drawOf(f), color: it.color }); });
    // intercalar para que el ramo se vea mezclado
    for (let i = stems.length - 1; i > 0; i--) { const j = (i * 7 + 3) % (i + 1); [stems[i], stems[j]] = [stems[j], stems[i]]; }
    return stems;
  }
  function builderPrice() { return D.builderFlowers.reduce((s, f) => s + f.price * builder.items[f.type].qty, 0) + (D.builderBase ?? 350); }
  function builderArtCfg() {
    const wrap = D.wraps.find(w => w.id === builder.wrap);
    const stems = builderStems();
    return { stems: stems.length ? stems : [{ type: 'rose', color: '#e7dfe2' }], wrap: wrap.hex, ribbon: builder.wrap === 'noche' ? '#c9a15b' : '#1f3b2d', bg: '#f3e9ec', seed: 4242, eucalyptus: true, label: 'Tu ramo personalizado' };
  }
  function renderBuilder() {
    store.set('builder', builder);
    const count = builderStems().length;
    $('#builderArt').innerHTML = A.art(builderArtCfg());
    $('#builderHint').textContent = count ? `${count} tallos · se arma con eucalipto y papel ${D.wraps.find(w => w.id === builder.wrap).name.toLowerCase()}` : 'Sumá flores para ver tu ramo';
    $('#stemCount').textContent = `${count} ${count === 1 ? 'tallo' : 'tallos'}`;
    $('#builderTotal').textContent = money(count ? builderPrice() : 0);
    $('#builderAdd').disabled = count < 3;
    $('#builderAdd').textContent = count < 3 ? 'Elegí al menos 3 tallos' : 'Agregar al carrito';
    $('#stems').innerHTML = D.builderFlowers.map(f => {
      const it = builder.items[f.type];
      return `<div class="stem${it.qty ? ' has' : ''}" data-i18n-ctx="flor">
        <span class="stem__icon">${miniFlower(drawOf(f), it.color)}</span>
        <div class="stem__info"><strong>${esc(f.name)} <span>${money(f.price)} c/u</span></strong>
          ${f.colors.length > 1 ? `<div class="stem__colors">${f.colors.map(c => `<button class="dot" style="background:${c}" data-bcolor="${f.type}" data-c="${c}" aria-pressed="${c === it.color}" aria-label="Color ${c}"></button>`).join('')}</div>` : ''}
        </div>
        <div class="qty"><button data-bq="${f.type}" data-d="-1" aria-label="Quitar ${f.name}">${icon('minus')}</button><output>${it.qty}</output><button data-bq="${f.type}" data-d="1" aria-label="Agregar ${f.name}">${icon('plus')}</button></div>
      </div>`;
    }).join('');
    $('#wraps').innerHTML = D.wraps.map(w => `<button class="wrap-opt" data-wrap="${w.id}" aria-pressed="${w.id === builder.wrap}"><span style="background:${w.hex}"></span>${w.name}</button>`).join('');
  }
  function miniFlower(type, color) { return A.flower(type, color); }
  $('#stems').addEventListener('click', e => {
    const q = e.target.closest('[data-bq]');
    if (q) { const it = builder.items[q.dataset.bq]; it.qty = Math.max(0, Math.min(30, it.qty + +q.dataset.d)); renderBuilder(); return; }
    const c = e.target.closest('[data-bcolor]');
    if (c) { const it = builder.items[c.dataset.bcolor]; it.color = c.dataset.c; if (!it.qty) it.qty = 1; renderBuilder(); }
  });
  $('#wraps').addEventListener('click', e => { const b = e.target.closest('[data-wrap]'); if (b) { builder.wrap = b.dataset.wrap; renderBuilder(); } });
  $('#builderRandom').addEventListener('click', () => {
    const pickN = () => Math.random() < 0.45 ? 0 : 1 + Math.floor(Math.random() * 5);
    D.builderFlowers.forEach(f => { builder.items[f.type] = { qty: pickN(), color: f.colors[Math.floor(Math.random() * f.colors.length)] }; });
    if (builderStems().length < 5) builder.items[D.builderFlowers[0].type].qty += 5;
    builder.wrap = D.wraps[Math.floor(Math.random() * D.wraps.length)].id;
    renderBuilder();
  });
  $('#builderAdd').addEventListener('click', () => {
    const desc = D.builderFlowers.filter(f => builder.items[f.type].qty).map(f => `${builder.items[f.type].qty} ${f.name.toLowerCase()}`).join(', ');
    const cfg = builderArtCfg();
    const build = { wrap: builder.wrap, items: JSON.parse(JSON.stringify(builder.items)) };
    addToCart({ key: 'custom-' + Date.now(), kind: 'custom', id: 'custom', name: 'Tu ramo de autor', unit: builderPrice(), qty: 1, opts: desc + ' · papel ' + D.wraps.find(w => w.id === builder.wrap).name.toLowerCase(), art: cfg, build });
    toast('Tu ramo está en el carrito', 'Lo armamos tal cual lo diseñaste', { art: A.art(cfg), action: 'Ver carrito', onAction: () => openDrawer('cart') });
  });

  /* ---------- Suscripción ---------- */
  function renderPlans() {
    const sec = $('#suscripcion'); if (sec && FEAT.suscripcion) sec.hidden = !D.plans.length;
    $('#plans').innerHTML = D.plans.map(pl => `
      <article class="plan${pl.featured ? ' plan--featured' : ''}">
        ${pl.featured ? '<span class="plan__tag">El más elegido</span>' : ''}
        <div><p class="plan__freq">${esc(pl.freq)}</p><h3>${esc(pl.name)}</h3></div>
        <p class="plan__price">${money(pl.price)}<small>por envío</small></p>
        <ul>${pl.perks.map(k => `<li>${icon('check')}${esc(k)}</li>`).join('')}</ul>
        <button class="btn ${pl.featured ? 'btn--primary' : 'btn--ghost'} btn--block" data-plan="${esc(pl.id)}">Suscribirme</button>
      </article>`).join('');
  }
  $('#plans').addEventListener('click', e => {
    const b = e.target.closest('[data-plan]'); if (!b) return;
    const pl = D.plans.find(x => x.id === b.dataset.plan);
    const art = { flowers: ['peony', 'tulip', 'anemone', 'rose'], palette: ['#f4a6b8', '#ff7f6a', '#fdfbf6', '#9a7fd1'], bg: '#eef0e2', wrap: '#e9dfd2', count: 11, seed: 3131 };
    addToCart({ key: 'plan-' + pl.id, kind: 'plan', id: pl.id, name: 'Suscripción ' + pl.name, unit: pl.price, qty: 1, opts: pl.freq + ' · primer envío', art });
    if (state.cart.find(i => i.key === 'plan-' + pl.id).qty > 1) { state.cart.find(i => i.key === 'plan-' + pl.id).qty = 1; saveCart(); }
    toast('Suscripción agregada', `${pl.name} · ${pl.freq.toLowerCase()}`, { art: A.art(art), action: 'Ver carrito', onAction: () => openDrawer('cart') });
  });

  /* ---------- Significados ---------- */
  function renderMeanings() {
    $('#meanings').innerHTML = D.meanings.map((m, i) => `<button class="meaning" role="listitem" data-m="${i}" aria-pressed="${i === 0}" aria-label="${esc(m.name)}">${miniFlower(m.type, m.color)}</button>`).join('');
    if (D.meanings.length) showMeaning(0); else $('#meaningCard').innerHTML = '';
  }
  function showMeaning(i) {
    const m = D.meanings[i];
    $('#meaningCard').innerHTML = `<strong>${esc(m.name)}</strong><p>${esc(m.text)}</p>`;
    $$('#meanings .meaning').forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  }
  $('#meanings').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) showMeaning(+b.dataset.m); });

  /* ---------- Reseñas ---------- */
  let revTimer = null;
  function renderReviews() {
    if (!D.testimonials || !D.testimonials.length) { $('#reviews').innerHTML = ''; return; }
    $('#reviews').innerHTML = D.testimonials.map(t => `
      <figure class="review"><span class="stars" aria-label="${t.stars} estrellas">${stars(t.stars)}</span>
        <blockquote>“${esc(t.text)}”</blockquote>
        <footer><span class="avatar">${esc(t.name[0])}</span><div><strong>${esc(t.name)}</strong>${t.product ? `<span>Compró ${esc(t.product)}</span>` : ''}</div></footer>
      </figure>`).join('');
    const r = $('#reviews');
    const step = dir => { const w = r.querySelector('.review').offsetWidth + 20; const max = r.scrollWidth - r.clientWidth; r.scrollTo({ left: dir > 0 && r.scrollLeft >= max - 4 ? 0 : r.scrollLeft + dir * w }); };
    $('#revPrev').onclick = () => step(-1);
    $('#revNext').onclick = () => step(1);
    r.onpointerenter = () => { r.dataset.paused = '1'; };
    r.onpointerleave = () => { r.dataset.paused = ''; };
    clearInterval(revTimer);
    revTimer = setInterval(() => { if (!r.dataset.paused && !document.hidden && $('#checkout').hidden && r.querySelector('.review')) step(1); }, 6500);
  }

  /* ---------- FAQ, footer, newsletter ---------- */
  function renderFaq() {
    const sec = $('#faq').closest('section'); if (sec) sec.hidden = !D.faqs.length;
    $('#faq').innerHTML = D.faqs.map((f, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(f.q)}${icon('plus')}</summary><p>${esc(f.a)}</p></details>`).join('');
  }
  function renderFooter() {
    const wa = C.whatsapp.replace(/\D/g, '');
    $('#footerContact').innerHTML = [
      `<li>${icon('pin')}<span>${esc(C.address)}<br>${esc(C.city)}</span></li>`,
      C.hours ? `<li>${icon('clock')}<span>${esc(C.hours)}</span></li>` : '',
      C.whatsapp ? `<li>${icon('phone')}<span>${esc(C.whatsapp)}</span></li>` : '',
      C.email ? `<li>${icon('mail')}<span>${esc(C.email)}</span></li>` : '',
      `<li>${icon('instagram')}<a href="https://www.instagram.com/${esc(C.instagram)}/" target="_blank" rel="noopener">@${esc(C.instagram)}</a></li>`
    ].join('');
    if (wa) $('#whatsapp').href = `https://wa.me/${wa}?text=${encodeURIComponent(C.waMsg || `¡Hola ${C.storeName}! Quiero hacer un pedido 🌷`)}`;
    else $('#whatsapp').hidden = true;
    $('#year').textContent = new Date().getFullYear();
  }
  function renderAtelier() {
    $('#atelierArt').innerHTML = A.art({ kind: 'vase', flowers: ['peony', 'tulip', 'orchid', 'rose'], palette: ['#f6c9d1', '#fbf3ee', '#f2c7d3', '#e7b6c0'], wrap: '#e6eef2', bg: '#efe4da', count: 10, seed: 515, label: 'Florero con peonías, tulipanes y orquídeas' });
    $('#atelierInfo').innerHTML = [
      `<li>${icon('pin')}<span><strong>${esc(C.address)}</strong>${esc(C.city)}</span></li>`,
      C.hours ? `<li>${icon('clock')}<span><strong>Horario</strong>${esc(C.hours)}</span></li>` : '',
      `<li>${icon('leaf')}<span><strong>Floristería &amp; vivero</strong>Plantas, flores de estación y ramos de novia a medida</span></li>`
    ].join('');
    $('#mapsLink').href = C.mapsUrl || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(C.address + ', ' + C.city);
  }
  // Cupón de bienvenida: el código que ponga la florería en Ajustes (tiene que existir en la hoja Cupones)
  const welcome = { code: '', label: '', pct: 0 };
  function setWelcome(code, cp) {
    Object.assign(welcome, { code: code || '', label: cp ? cp.label : '', pct: cp && cp.type === 'percent' ? cp.value : 0 });
    if (cp) C.coupons[code] = cp;
    const title = $('.newsletter__title'), btn = $('#newsForm button');
    if (title) title.textContent = welcome.pct ? `${welcome.pct}% off en tu primera compra` : welcome.code ? `${welcome.label} en tu primera compra` : 'Sumate al club FlorLatte';
    if (btn) btn.textContent = welcome.pct ? `Quiero mi ${welcome.pct}%` : 'Suscribirme';
    const wt = $('#welcomeTitle');
    if (wt && welcome.code) wt.innerHTML = `Tu primer ramo con <em>${esc(welcome.pct ? welcome.pct + '% off' : welcome.label)}</em>`;
    const wc = $('#welcomeCode');
    if (wc && welcome.code) wc.innerHTML = `${esc(welcome.code)} <span data-icon="copy"></span>`;
    hydrateIcons();
  }
  $('#newsForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#newsEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { toast('Revisá tu email', 'Escribilo con el formato nombre@dominio.com', { icon: 'info' }); $('#newsEmail').focus(); return; }
    $('#newsEmail').value = '';
    store.set('welcomed', true);
    if (API && !DEMO) planilla(null, { action: 'newsletter', email: v }).catch(() => {});
    if (welcome.code) toast('¡Bienvenida al club!', `Tu código: ${welcome.code} (${welcome.label})`, { icon: 'gift', ms: 7000, action: 'Aplicar', onAction: () => applyCoupon(welcome.code) });
    else toast('¡Gracias por sumarte!', 'Te vamos a escribir con las novedades.', { icon: 'gift' });
  });

  /* ---------- Pop-up de bienvenida ---------- */
  function maybeWelcome() {
    if (!FEAT.newsletter || !welcome.code) return;
    if (store.get('welcomed', false)) return;
    if (document.body.classList.contains('locked')) { setTimeout(maybeWelcome, 8000); return; }
    store.set('welcomed', true);
    $('#welcomeArt').innerHTML = A.art({ kind: 'box', flowers: ['rose', 'peony'], palette: ['#f4a6b8', '#e86a92', '#f7c4cf'], wrap: '#2c2a2e', ribbon: '#e8c39e', bg: '#f6e3e7', count: 14, seed: 999 });
    openModal('welcome');
  }
  $('#welcomeCode').addEventListener('click', () => {
    if (!welcome.code) return closeLayers();
    applyCoupon(welcome.code);
    if (navigator.clipboard) navigator.clipboard.writeText(welcome.code).catch(() => {});
    closeLayers();
  });

  /* ---------- Checkout ---------- */
  const STEPS = ['Tus datos', 'Entrega', 'Dedicatoria', 'Pago'];
  const co = Object.assign({ step: 0, name: '', email: '', phone: '', rname: '', rphone: '', method: 'delivery', zone: '', date: null, slot: null, address: '', notes: '', cardStyle: 'clasica', message: '', sign: '', anon: false, pay: 'mp' }, store.get('co', {}));
  co.step = 0;
  if (co.pay !== 'paypal') co.pay = 'mp';
  if (co.method !== 'pickup') co.method = 'delivery';
  const coTotals = () => totals(co.method, co.zone, co.date);
  // Abierta como archivo desde la computadora: el pago se simula para poder recorrer la tienda.
  const DEMO = location.protocol === 'file:';
  const API = C.sheetsUrl;
  // Llamadas a la planilla (Apps Script). POST como texto plano para que el navegador no la bloquee.
  async function planilla(params, body) {
    const url = API + (params ? '?' + new URLSearchParams(params) : '');
    const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) } : {});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  const saveCo = () => { const { step, ...rest } = co; store.set('co', rest); };

  function openCheckout() {
    if (!state.cart.length) return;
    closeLayers();
    co.step = 0;
    $('#checkout').hidden = false; lock();
    renderCheckout();
  }
  function closeCheckout() { $('#checkout').hidden = true; unlockIfIdle(); }
  $('#checkoutClose').addEventListener('click', closeCheckout);

  function deliveryDays() {
    const out = [], now = new Date(), info = sameDayInfo(now);
    for (let i = 0; i < 10; i++) {
      const d = new Date(now); d.setDate(now.getDate() + i); d.setHours(0, 0, 0, 0);
      const closed = i === 0 && !info.open;
      out.push({ iso: d.toISOString().slice(0, 10), d, closed, today: i === 0 });
    }
    return out;
  }
  const SLOTS = [['09:00', '12:00'], ['12:00', '15:00'], ['15:00', '18:00'], ['18:00', '21:00']];
  function slotDisabled(slot, day) {
    if (!day || !day.today) return false;
    return +slot[1].slice(0, 2) <= new Date().getHours() + 2;
  }

  function field(id, label, opts = {}) {
    const v = co[id] != null ? co[id] : '';
    const req = opts.req !== false;
    const control = opts.textarea
      ? `<textarea id="co-${id}" data-k="${id}" maxlength="${opts.max || 400}" ${req ? 'data-req' : ''} placeholder="${opts.ph || ''}">${esc(v)}</textarea>`
      : `<input id="co-${id}" data-k="${id}" type="${opts.type || 'text'}" value="${esc(v)}" ${req ? 'data-req' : ''} ${opts.ac ? `autocomplete="${opts.ac}"` : ''} ${opts.mode ? `inputmode="${opts.mode}"` : ''} placeholder="${opts.ph || ''}">`;
    return `<div class="field"><label for="co-${id}">${label}${req ? '' : ' <span class="muted">(opcional)</span>'}</label>${control}<span class="err">${opts.err || 'Completá este campo.'}</span>${opts.hint ? `<span class="hint">${opts.hint}</span>` : ''}</div>`;
  }

  function stepHTML() {
    if (co.step === 0) return `
      <h2 class="co-title">¿Quién envía y quién recibe?</h2>
      <p class="co-sub">Te mandamos la confirmación y el seguimiento por email y WhatsApp.</p>
      <fieldset class="fieldset"><legend>Tus datos</legend>
        ${field('name', 'Nombre y apellido', { ac: 'name', ph: 'Ana Pereira' })}
        <div class="row">${field('email', 'Email', { type: 'email', ac: 'email', ph: 'ana@email.com', err: 'Ingresá un email válido, por ejemplo ana@email.com.' })}${field('phone', 'Celular', { type: 'tel', ac: 'tel', mode: 'tel', ph: '099 123 456', err: 'Ingresá un celular de al menos 8 dígitos.' })}</div>
      </fieldset>
      <fieldset class="fieldset"><legend>Quién recibe</legend>
        <div class="row">${field('rname', 'Nombre del destinatario', { ph: 'Sofía' })}${field('rphone', 'Celular del destinatario', { type: 'tel', mode: 'tel', ph: '098 765 432', req: false, hint: 'Solo lo usamos si no encontramos la dirección.' })}</div>
      </fieldset>`;

    if (co.step === 1) {
      const days = deliveryDays();
      if (!days.some(d => d.iso === co.date && !d.closed)) { co.date = (days.find(d => !d.closed) || {}).iso; co.slot = null; }
      const day = days.find(d => d.iso === co.date);
      if (co.zone && !zoneByName(co.zone)) co.zone = '';
      const t = coTotals();
      const freeShip = co.method === 'delivery' && t.shippingKnown && t.shipping === 0;
      const zonesOk = state.zones.length > 0;
      const wd = d => d.toLocaleDateString(LOC(), { weekday: 'short' }).replace('.', '');
      const mo = d => d.toLocaleDateString(LOC(), { month: 'short' }).replace('.', '');
      return `
      <h2 class="co-title">¿Cuándo y dónde?</h2>
      <p class="co-sub">Entregamos todos los días, también los domingos.</p>
      <fieldset class="fieldset"><legend>Día de entrega</legend>
        <div class="dates">${days.map(d => `<button type="button" class="date" data-date="${d.iso}" aria-pressed="${d.iso === co.date}" ${d.closed ? 'disabled' : ''}><small>${d.today ? 'Hoy' : wd(d.d)}</small><strong>${d.d.getDate()}</strong><small>${mo(d.d)}</small></button>`).join('')}</div>
      </fieldset>
      <fieldset class="fieldset"><legend>Forma de entrega</legend>
        <div class="options">
          <label class="option"><input type="radio" name="method" value="delivery" ${co.method === 'delivery' ? 'checked' : ''} ${zonesOk ? '' : 'disabled'}><div><strong>Envío a domicilio</strong><span>${zonesOk ? 'El costo depende de tu barrio' + (C.sameDayExtra ? ` · entrega en el día +${money(C.sameDayExtra)}` : '') : 'Por ahora no tenemos envíos online: escribinos por WhatsApp'}</span></div><b>${co.method === 'delivery' && t.shippingKnown ? (t.shipping ? money(t.shipping) : 'Gratis') : ''}</b></label>
          <label class="option"><input type="radio" name="method" value="pickup" ${co.method === 'pickup' ? 'checked' : ''}><div><strong>Retiro en el local</strong><span>${esc(C.address)}</span></div><b>Gratis</b></label>
        </div>
      </fieldset>
      ${co.method === 'delivery' ? `<fieldset class="fieldset"><legend>Barrio de entrega</legend>
        <div class="field"><label for="co-zone">¿En qué barrio entregamos?</label>
          <select id="co-zone"><option value="">Elegí el barrio…</option>${barrioOptions().map(o => `<option value="${esc(o.name)}" ${normTxt(o.name) === normTxt(co.zone) ? 'selected' : ''}>${esc(o.name)} · ${freeShip ? 'Gratis' : money(o.zone.price)}</option>`).join('')}</select>
          <span class="err">Elegí el barrio de entrega.</span><span class="hint">${C.sameDayExtra ? `Si la entrega es para hoy se suman ${money(C.sameDayExtra)}. ` : ''}¿Tu barrio no está? Escribinos por WhatsApp y lo coordinamos.</span></div>
      </fieldset>
      <fieldset class="fieldset"><legend>${C.coordinated ? 'Horario preferido (opcional)' : 'Franja horaria'}</legend>${C.coordinated ? '<p class="hint">Después de la compra te escribimos para coordinar el día y el horario de entrega.</p>' : ''}
        <div class="slots">${SLOTS.map(s => { const k = s.join('–'); const dis = slotDisabled(s, day); if (dis && co.slot === k) co.slot = null; return `<button type="button" class="slot" data-slot="${k}" aria-pressed="${co.slot === k}" ${dis ? 'disabled' : ''}>${k}</button>`; }).join('')}</div>
        <p class="coupon-msg err" id="slotErr" hidden>Elegí una franja horaria para continuar.</p>
      </fieldset>` : ''}
      ${co.method !== 'pickup' ? `<fieldset class="fieldset"><legend>Dirección</legend>
        ${field('address', 'Calle, número y apartamento', { ac: 'street-address', ph: 'Calle 1234, apto 2' })}
        ${field('notes', 'Indicaciones para el repartidor', { req: false, textarea: true, max: 200, ph: 'Timbre 301, dejar en portería si no está…' })}
      </fieldset>` : ''}
      <p class="muted">Envío: <b>${co.method === 'pickup' ? 'Gratis (retiro)' : t.shippingKnown ? (t.shipping ? money(t.shipping) : 'Gratis') : 'elegí tu barrio'}</b></p>`;
    }

    if (co.step === 2) {
      const ideas = ['Feliz cumpleaños, que este año florezca todo lo que soñás.', 'Gracias por estar siempre.', 'Te quiero hoy y todos los días.', 'Mucha fuerza. Te abrazo a la distancia.', '¡Bienvenido al mundo, chiquito!'];
      return `
      <h2 class="co-title">Escribí tu dedicatoria</h2>
      <p class="co-sub">La imprimimos en papel de algodón y va en un sobre cerrado.</p>
      <div class="row" style="align-items:start">
        <div class="fieldset" style="margin:0">
          <div><p class="opt-title"><span>Diseño de tarjeta</span></p>
            <div class="card-designs">${[['clasica', 'Clásica', '#fbf7f1'], ['botanica', 'Botánica', '#e7efe6'], ['celebra', 'Celebración', '#fde3e9']].map(([id, n, c]) => `<button type="button" class="card-design" data-style="${id}" aria-pressed="${co.cardStyle === id}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>
          </div>
          ${field('message', 'Mensaje', { textarea: true, max: 220, req: false, ph: 'Escribí algo lindo…', hint: `<span>Ideas: tocá una para usarla</span><span id="msgCount">${co.message.length}/220</span>` })}
          <div class="msg-ideas">${ideas.map(t => `<button type="button" class="chip chip--sm" data-idea="${esc(t)}">${esc(t.length > 28 ? t.slice(0, 26) + '…' : t)}</button>`).join('')}</div>
          ${field('sign', 'Firma', { req: false, ph: 'Con amor, Ana' })}
          <label class="switch"><input type="checkbox" id="co-anon" ${co.anon ? 'checked' : ''}><span class="switch__ui"></span>Enviar como anónimo</label>
        </div>
        <div><p class="opt-title"><span>Vista previa</span></p><div class="gift-card gift-card--${co.cardStyle}" id="giftCard"></div></div>
      </div>`;
    }

    if (co.step === 3) {
      return `
      <h2 class="co-title">Pago</h2>
      <p class="co-sub">Elegí cómo querés pagar.</p>
      ${DEMO ? `<div class="demo-note">${icon('info')}<span><b>Vista previa sin servidor:</b> el pago se simula. Publicada en Netlify, este paso te lleva a Mercado Pago.</span></div>` : ''}
      <fieldset class="fieldset"><legend>Medio de pago</legend>
        <div class="options">
          <label class="option"><input type="radio" name="pay" value="mp" ${co.pay === 'mp' ? 'checked' : ''}><div><strong>Tarjeta</strong><span>Crédito o débito, a través de Mercado Pago. También saldo de Mercado Pago, Abitab o RedPagos.</span></div><b class="pay-badge">Recomendado</b></label>
          ${state.payments.paypal ? `<label class="option"><input type="radio" name="pay" value="paypal" ${co.pay === 'paypal' ? 'checked' : ''}><div><strong>PayPal</strong><span>Pagás en dólares con tu cuenta PayPal o tarjeta internacional.</span></div><b>US$ ${usd(coTotals().total)}</b></label>` : ''}
        </div>
      </fieldset>
      <p class="secure secure--left">${icon('lock')}${co.pay === 'paypal' ? `Vas a pagar en el sitio seguro de PayPal. Tipo de cambio: 1 US$ = ${money(state.payments.rate)}.` : 'Vas a pagar en el sitio seguro de Mercado Pago. Nosotros nunca vemos los datos de tu tarjeta.'}</p>
      <p class="coupon-msg err" id="payErr" role="alert" hidden></p>`;
    }
    return '';
  }

  function summaryHTML() {
    const t = coTotals();
    return `<aside class="summary">
      <h3>Tu pedido</h3>
      <div class="summary__items">${state.cart.map(i => `<div class="summary__item"><span class="mini__art">${itemArt(i)}<b>${i.qty}</b></span><div><strong>${esc(i.name)}</strong>${i.opts ? `<span>${esc(i.opts)}</span>` : ''}</div><span>${money(i.unit * i.qty)}</span></div>`).join('')}</div>
      ${couponBlock('coCoupon')}
      <div class="totals">
        <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
        ${t.discount ? `<div class="discount"><span>Descuento ${state.coupon}</span><span>−${money(t.discount)}</span></div>` : ''}
        <div><span>Envío${co.method === 'pickup' ? ' (retiro)' : co.zone && t.shippingKnown ? ` · ${esc(co.zone)}` : ''}</span><span>${co.method === 'pickup' ? 'Gratis' : t.shippingKnown ? (t.shipping ? money(t.shipping) : 'Gratis') : 'Según barrio'}</span></div>
        <div class="grand"><span>Total</span><span>${money(t.total)}</span></div>
      </div>
      <p class="secure">${icon('lock')}Pago protegido · Garantía de frescura 7 días</p>
    </aside>`;
  }

  function renderCheckout() {
    if (co.step > 3) return;
    $('#steps').innerHTML = STEPS.map((s, i) => `<li class="${i < co.step ? 'done' : i === co.step ? 'current' : ''}"><span>${s}</span></li>`).join('');
    const t = coTotals();
    $('#checkoutInner').innerHTML = `<form class="checkout__main" id="coForm" novalidate>
      ${stepHTML()}
      <div class="co-nav">
        ${co.step ? `<button type="button" class="btn btn--ghost" id="coBack">${icon('left')}Volver</button>` : `<button type="button" class="btn btn--ghost" id="coBack">${icon('left')}Seguir comprando</button>`}
        <button type="submit" class="btn btn--primary btn--lg" id="coSubmit">${co.step === 3 ? (co.pay === 'paypal' ? `${icon('lock')}Pagar US$ ${usd(t.total)} con PayPal` : `${icon('lock')}Pagar ${money(t.total)} con tarjeta`) : 'Continuar'}</button>
      </div>
    </form>${summaryHTML()}`;
    bindCheckout();
  }

  function bindCheckout() {
    const form = $('#coForm');
    form.addEventListener('input', e => {
      const k = e.target.dataset.k;
      if (k) { co[k] = e.target.value; saveCo(); e.target.closest('.field').classList.remove('invalid'); }
      if (k === 'message' || k === 'sign') paintGiftCard();
    });
    $('#coBack').onclick = () => { if (co.step) { co.step--; renderCheckout(); window.scrollTo(0, 0); $('#checkout').scrollTo(0, 0); } else closeCheckout(); };
    form.addEventListener('submit', e => { e.preventDefault(); next(); });

    if (co.step === 1) {
      form.addEventListener('click', e => {
        const d = e.target.closest('[data-date]'); if (d) { co.date = d.dataset.date; renderCheckout(); return; }
        const s = e.target.closest('[data-slot]'); if (s) { co.slot = s.dataset.slot; $$('[data-slot]').forEach(b => b.setAttribute('aria-pressed', b === s)); $('#slotErr').hidden = true; saveCo(); }
      });
      form.addEventListener('change', e => {
        if (e.target.name === 'method') { co.method = e.target.value; saveCo(); renderCheckout(); }
        if (e.target.id === 'co-zone') { co.zone = e.target.value; saveCo(); renderCheckout(); }
      });
    }
    if (co.step === 2) {
      paintGiftCard();
      form.addEventListener('click', e => {
        const s = e.target.closest('[data-style]');
        if (s) { co.cardStyle = s.dataset.style; $$('[data-style]').forEach(b => b.setAttribute('aria-pressed', b === s)); paintGiftCard(); saveCo(); }
        const i = e.target.closest('[data-idea]');
        if (i) { co.message = i.dataset.idea; $('#co-message').value = co.message; paintGiftCard(); saveCo(); }
      });
      $('#co-anon').addEventListener('change', e => { co.anon = e.target.checked; paintGiftCard(); saveCo(); });
    }
    if (co.step === 3) {
      form.addEventListener('change', e => { if (e.target.name === 'pay') { co.pay = e.target.value; saveCo(); renderCheckout(); } });
    }
  }

  function paintGiftCard() {
    const g = $('#giftCard'); if (!g) return;
    g.className = 'gift-card gift-card--' + co.cardStyle;
    $('#msgCount') && ($('#msgCount').textContent = `${co.message.length}/220`);
    g.innerHTML = `<span class="gift-card__logo">${esc(C.storeName)}</span><p class="gift-card__msg">${co.message ? `<span data-no-i18n>${esc(co.message)}</span>` : 'Tu mensaje aparece acá…'}</p><p class="gift-card__sign">${co.anon ? 'Alguien que te quiere' : co.sign ? `<span data-no-i18n>${esc(co.sign)}</span>` : co.name ? `<span>De</span> <span data-no-i18n>${esc(co.name.split(' ')[0])}</span>` : 'Tu firma'}</p>`;
  }

  function validate() {
    let ok = true;
    const bad = el => { el.closest('.field').classList.add('invalid'); if (ok) el.focus(); ok = false; };
    $$('#coForm [data-req]').forEach(el => {
      const v = el.value.trim();
      if (!v) return bad(el);
      if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return bad(el);
      if (el.id === 'co-phone' && v.replace(/\D/g, '').length < 8) return bad(el);
    });
    if (co.step === 1 && co.method === 'delivery') {
      if (!zoneByName(co.zone)) { const z = $('#co-zone'); z.closest('.field').classList.add('invalid'); if (ok) z.focus(); ok = false; }
      if (!co.slot && !C.coordinated) { $('#slotErr').hidden = false; ok = false; }
    }
    return ok;
  }

  function orderPayload() {
    return {
      items: state.cart.map(i => ({ kind: i.kind, id: i.id, size: i.size, addons: i.addons, qty: i.qty, build: i.build })),
      coupon: state.coupon,
      customer: { name: co.name, email: co.email, phone: co.phone, rname: co.rname, rphone: co.rphone },
      delivery: { method: co.method, zone: co.zone, date: co.date, slot: co.slot, address: co.address, notes: co.notes },
      card: { style: co.cardStyle, message: co.message, sign: co.sign, anon: co.anon },
      payment: co.pay
    };
  }
  function processing(title, text) {
    $('#checkoutInner').innerHTML = `<div class="processing" style="grid-column:1/-1"><div class="spinner"></div><h2 class="co-title">${title}</h2><p class="muted">${text}</p></div>`;
  }
  function payError(msg) {
    const el = $('#payErr'); if (!el) return;
    el.textContent = msg; el.hidden = false;
    const b = $('#coSubmit'); if (b) b.disabled = false;
  }

  async function next() {
    if (!validate()) return;
    if (co.step < 3) { co.step++; saveCo(); renderCheckout(); $('#checkout').scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (DEMO) {
      processing('Procesando tu pago…', 'No cierres esta ventana.');
      const total = coTotals().total;
      setTimeout(() => showResult({ id: 'FL-DEMO', status: co.pay === 'transfer' ? 'esperando transferencia' : 'pagado', total }), 1500);
      return;
    }
    if (!API) return payError('La tienda todavía no está conectada a la planilla. Escribinos para hacer tu pedido.');
    $('#coSubmit').disabled = true;
    $('#coSubmit').textContent = 'Procesando…';
    let data;
    try {
      data = await planilla(null, Object.assign({ action: 'crearPedido', origin: location.origin }, orderPayload()));
    } catch (e) {
      renderCheckout();
      return payError('No pudimos conectarnos. Revisá tu conexión a internet e intentá de nuevo.');
    }
    if (!data || data.error) {
      if (data && data.code === 'stock') loadRemoteProducts();
      renderCheckout();
      return payError((data && data.error) || 'No pudimos crear tu pedido. Intentá de nuevo en unos minutos.');
    }
    store.set('lastOrder', { id: data.id, total: data.total, pay: co.pay });
    if (data.init_point) {
      processing(co.pay === 'paypal' ? 'Te llevamos a PayPal…' : 'Te llevamos a Mercado Pago…', 'Cuando termines de pagar volvés automáticamente a la tienda.');
      location.href = data.init_point;
      return;
    }
    showResult({ id: data.id, status: data.status, total: data.total, bank: data.bank });
  }

  function whenText() {
    const day = deliveryDays().find(d => d.iso === co.date);
    const when = day ? (day.today ? 'Hoy' : day.d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })) : (co.date || '');
    return co.method === 'pickup' ? `${when}, retiro en el local` : `${when}, ${co.slot || 'horario a coordinar'}`;
  }

  // Pantalla final según el estado del pedido (también al volver de Mercado Pago)
  function showResult(o) {
    co.step = 4;
    $('#checkout').hidden = false; lock();
    const paid = o.status === 'pagado';
    const transfer = o.status === 'esperando transferencia';
    const pending = o.status === 'pago pendiente';
    const failed = !paid && !transfer && !pending;
    $('#steps').innerHTML = STEPS.map((s, i) => `<li class="${failed && i === 3 ? 'current' : 'done'}"><span>${s}</span></li>`).join('');
    const bank = o.bank || C.bank;
    const head = paid ? `¡Gracias, ${esc(co.name.split(' ')[0] || '')}! Tu pedido <em>está en marcha</em>`
      : transfer ? `¡Listo! Tu pedido <em>quedó reservado</em>`
      : pending ? `Tu pago <em>está en proceso</em>`
      : `El pago <em>no se completó</em>`;
    const sub = paid ? `Te enviamos la confirmación a <b>${esc(co.email)}</b>. Te avisamos cuando salga a reparto.`
      : transfer ? `Transferí el total y mandanos el comprobante. Apenas lo confirmemos empezamos a preparar tus flores.`
      : pending ? `Estamos esperando la confirmación del pago. Si pagaste en Abitab o RedPagos puede demorar unas horas. Te avisamos por email apenas se acredite.`
      : `No se hizo ningún cobro. Tu carrito sigue guardado: podés intentar de nuevo.`;
    $('#checkoutInner').innerHTML = `<div class="success">
      <span class="success__icon${failed ? ' success__icon--warn' : ''}">${icon(failed ? 'info' : paid ? 'check' : 'clock')}</span>
      <h2>${head}</h2>
      ${o.id ? `<p class="order-no">Pedido ${esc(o.id)}</p>` : ''}
      <p class="muted">${sub}</p>
      ${paid ? `<ol class="track"><li class="done"><i>${icon('check')}</i>Pagado</li><li class="now"><i></i>En preparación</li><li><i></i>En camino</li><li><i></i>Entregado</li></ol>` : ''}
      ${transfer ? `<div class="pay-alt" style="width:100%;text-align:left"><dl><dt>Banco</dt><dd>${esc(bank.name)}</dd><dt>Cuenta</dt><dd>${esc(bank.account)}</dd><dt>Titular</dt><dd>${esc(bank.holder)}</dd><dt>Importe</dt><dd>${money(o.total)}</dd><dt>Referencia</dt><dd>${esc(o.id)}</dd></dl></div>` : ''}
      ${failed ? '' : `<div class="success__box">
        <div><span>Para</span><span>${esc(co.rname)}</span></div>
        <div><span>Entrega</span><span>${esc(whenText())}</span></div>
        ${co.method !== 'pickup' ? `<div><span>Dirección</span><span>${esc(co.address)} · ${esc(co.zone)}</span></div>` : ''}
        <div><span>Dedicatoria</span><span>${co.message ? '“' + esc(co.message) + '”' : 'Sin mensaje'}</span></div>
        <div><span>Total</span><span><b>${money(o.total)}</b></span></div>
      </div>`}
      ${failed ? `<div class="hero__ctas" style="justify-content:center"><button class="btn btn--primary btn--lg" id="coRetry">Intentar de nuevo</button><button class="btn btn--ghost btn--lg" id="coDone">Volver a la tienda</button></div>`
        : `<button class="btn btn--primary btn--lg" id="coDone">Volver a la tienda</button>`}
    </div>`;
    if (!failed) {
      if (paid) confetti();
      state.cart = []; state.coupon = null; saveCart();
      co.message = ''; co.sign = ''; co.anon = false; saveCo();
      store.set('lastOrder', null);
      loadRemoteProducts();
    }
    $('#coDone').onclick = closeCheckout;
    if ($('#coRetry')) $('#coRetry').onclick = () => { co.step = 1; renderCheckout(); };
  }

  // Vuelta desde Mercado Pago: /?pedido=FL-XXXX&payment_id=...&status=...
  async function handleReturn() {
    const q = new URLSearchParams(location.search);
    const id = q.get('pedido');
    if (!id) return;
    history.replaceState(null, '', location.pathname + location.hash);
    $('#checkout').hidden = false; lock();
    $('#steps').innerHTML = STEPS.map(s => `<li class="done"><span>${s}</span></li>`).join('');
    processing('Confirmando tu pago…', 'Estamos verificando el pago con Mercado Pago.');
    const pid = q.get('payment_id') || q.get('collection_id');
    const ppToken = q.get('pp') && !q.get('cancel') ? q.get('token') : null;
    if (q.get('pp')) processing('Confirmando tu pago…', 'Estamos verificando el pago con PayPal.');
    let result = null;
    const tries = q.get('pp') ? 10 : 6; // el aviso de PayPal puede tardar unos segundos
    for (let i = 0; i < tries; i++) {
      if (q.get('pp') && q.get('cancel')) break; // canceló en PayPal
      try {
        const extra = ppToken ? { paypal_token: ppToken } : pid && pid !== 'null' ? { payment_id: pid } : {};
        const st = await planilla(Object.assign({ action: 'order', id }, extra));
        if (st && st.estado) result = { status: st.estado, total: st.total };
      } catch (e) { /* reintenta */ }
      if (result && result.status && result.status !== 'pendiente de pago') break;
      if (q.get('status') === 'null' || q.get('collection_status') === 'null') break; // volvió sin pagar
      await new Promise(res => setTimeout(res, 2000));
    }
    const mpStatus = q.get('collection_status') || q.get('status');
    const status = result && result.status && result.status !== 'pendiente de pago' ? result.status
      : (q.get('pp') && !q.get('cancel')) || mpStatus === 'pending' || mpStatus === 'in_process' ? 'pago pendiente' : 'pago rechazado';
    showResult({ id, status, total: result ? result.total : (store.get('lastOrder', {}) || {}).total || 0 });
  }

  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = ['#c2335c', '#f4a6b8', '#f5c518', '#3d7d55', '#ff7f6a', '#9a7fd1'];
    box.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-delay:${Math.random() * 0.8}s;animation-duration:${2.4 + Math.random() * 1.6}s;--dx:${(Math.random() - 0.5) * 260}px"></i>`).join('');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 5000);
  }

  /* ---------- Tema ---------- */
  function initTheme() {
    const btn = $('#themeBtn');
    const saved = store.get('theme', null);
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    const paint = () => { btn.innerHTML = icon(isDark() ? 'sun' : 'moon'); btn.setAttribute('aria-label', isDark() ? 'Usar tema claro' : 'Usar tema oscuro'); };
    btn.addEventListener('click', () => { const t = isDark() ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', t); store.set('theme', t); paint(); });
    paint();
  }

  /* ---------- Header, scroll ---------- */
  function initScroll() {
    const header = $('#header'), top = $('#toTop');
    const onScroll = () => { header.classList.toggle('scrolled', scrollY > 10); top.classList.toggle('on', scrollY > 900); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    top.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
    if ('IntersectionObserver' in window) {
      const links = $$('.nav a');
      const io = new IntersectionObserver(entries => entries.forEach(en => {
        if (en.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
      }), { rootMargin: '-45% 0px -50% 0px' });
      ['tienda', 'ocasiones', 'arma-tu-ramo', 'suscripcion', 'preguntas'].forEach(id => io.observe($('#' + id)));
    }
    $$('.mobile-nav a').forEach(a => a.addEventListener('click', closeLayers));
    // salir con el mouse por arriba: mostrar bienvenida (escritorio)
    document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY <= 0) maybeWelcome(); });
  }

  /* ---------- Productos desde la planilla ---------- */
  const normTxt = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const isYes = v => v === true || /^(si|yes|true|1|x)$/.test(normTxt(v));
  const isNo = v => v === false || /^(no|false|0)$/.test(normTxt(v));
  function toNumber(v) {
    if (v === '' || v == null) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const clean = String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const n = Number(clean);
    return clean && Number.isFinite(n) ? n : null;
  }
  // Acepta el id ("ramos") o el nombre visible ("Ramos") que se escribe en la planilla
  const lookup = (list, value) => { const v = normTxt(value); const hit = v && list.find(x => normTxt(x.id) === v || normTxt(x.name) === v); return hit ? hit.id : null; };
  // Google Sheets convierte "-13%" en el número -0.13: lo volvemos a mostrar como porcentaje
  const badgeText = v => typeof v === 'number' ? (Math.abs(v) <= 1 ? `${Math.round(v * 100)}%` : String(v)) : (String(v ?? '').trim() || null);
  function normalizeRow(row) {
    const r = normalizeRow0(row);
    const links = s => String(s ?? '').split(/[\s,;]+/).map(x => x.trim()).filter(x => /^https?:\/\//i.test(x));
    const isVid = u => /youtu\.?be|instagram\.com\/(reel|p)\/|tiktok\.com|\.(mp4|webm|mov)(\?|$)/i.test(u);
    r.vids = r.imgs.filter(isVid).concat(links(row.video)).slice(0, 4);
    r.imgs = r.imgs.filter(u => !isVid(u));
    r.img = r.imgs[0] || null;
    return r;
  }
  function normalizeRow0(row) {
    const id = String(row.id ?? '').trim();
    const stock = toNumber(row.stock);
    const local = LOCAL.find(p => p.id === id) || {};
    return {
      id,
      name: String(row.nombre ?? '').trim(),
      cat: lookup(D.categories, row.categoria) || local.cat || 'ramos',
      price: toNumber(row.precio),
      oldPrice: toNumber(row.precio_anterior) || null,
      stock: stock == null ? null : Math.max(0, Math.floor(stock)),
      active: !isNo(row.activo),
      desc: String(row.descripcion ?? '').trim(),
      stems: String(row.composicion ?? '').trim(),
      occasions: String(row.ocasiones ?? '').split(/[,;]/).map(o => lookup(D.occasions, o)).filter(Boolean),
      color: lookup(D.colors, row.color) || local.color || 'mix',
      badge: badgeText(row.etiqueta),
      sameDay: row.entrega_hoy === '' || row.entrega_hoy == null ? true : isYes(row.entrega_hoy),
      imgs: String(row.foto ?? '').split(/[\s,;]+/).map(x => x.trim()).filter(x => /^(https?:\/\/|\/|img\/)/i.test(x)).slice(0, 8),
      order: toNumber(row.orden) ?? 999
    };
  }
  // Tamaños, extras, flores de "Armá tu ramo", ocasiones y destacados que vienen de la planilla
  function applySheetContent({ sizes, addons, bld, occasions, perks, texts, faqs, plans }) {
    if (texts && typeof texts === 'object') {
      Object.keys(texts).forEach(k => { TX[k] = String(texts[k] ?? '').trim(); });
      ['address', 'city', 'mapsUrl'].forEach(k => { if (TX[k]) C[k] = TX[k]; });
      if (TX.hours !== undefined) C.hours = TX.hours;
      renderFooter(); renderAtelier(); renderCutoff();
    }
    if (Array.isArray(faqs)) { D.faqs = faqs.filter(f => f && f.q && f.a); renderFaq(); }
    if (Array.isArray(plans)) {
      D.plans = plans.filter(x => x && x.id && x.price > 0).map(x => Object.assign({ perks: [] }, x));
      state.cart = state.cart.filter(i => i.kind !== 'plan' || D.plans.some(x => x.id === i.id));
      renderPlans();
    }
    if (Array.isArray(sizes) && sizes.length) D.sizes = sizes.filter(x => x && x.id && x.mult > 0);
    if (Array.isArray(addons)) D.addons = addons.filter(x => x && x.id && x.price >= 0);
    if (bld && Array.isArray(bld.flowers) && bld.flowers.length) {
      D.builderFlowers = bld.flowers.filter(f => f && f.type && f.colors && f.colors.length);
      D.builderBase = Number(bld.base) || 0;
      syncBuilder(); renderBuilder();
    }
    if (Array.isArray(occasions)) {
      const used = new Set();
      D.occasions = occasions.filter(o => o && o.name).map(o => {
        const def = LOCAL_OCC.find(x => normTxt(x.name) === normTxt(o.name) || normTxt(x.id) === normTxt(o.name));
        let id = def ? def.id : normTxt(o.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ocasion';
        while (used.has(id)) id += '-2';
        used.add(id);
        return { id, name: o.name, img: o.img || '', art: def ? def.art : null };
      });
      state.f.occasions.forEach(id => { if (!used.has(id)) state.f.occasions.delete(id); });
      renderOccasions();
    }
    if (Array.isArray(perks)) renderPerks(perks.filter(k => k && (k.title || k.text)));
    // Los productos del carrito se recalculan con los precios nuevos
    state.cart.forEach(i => { if (i.kind === 'product') { const p = byId(i.id); if (p) Object.assign(i, productItem(p, i.size, i.addons || [], i.qty), { key: i.key }); } });
    state.cart = state.cart.filter(i => i.kind !== 'custom' || !i.build || Object.keys(i.build.items || {}).every(t => !i.build.items[t].qty || D.builderFlowers.some(f => f.type === t)));
    state.cart.forEach(i => { if (i.kind === 'custom' && i.build) i.unit = D.builderFlowers.reduce((s, f) => s + f.price * ((i.build.items[f.type] || {}).qty || 0), 0) + (D.builderBase ?? 350); });
  }
  const LOCAL_OCC = D.occasions.slice();
  const hide = sel => $$(sel).forEach(el => { (el.closest('.footer li') || el).hidden = true; });
  // Hoja "Ajustes": contacto, logo, colores y reglas de entrega en el día
  function applySettings(a) {
    const has = k => a[k] !== undefined && String(a[k]).trim() !== '';
    ['whatsapp', 'instagram', 'storeName'].forEach(k => { if (has(k)) C[k] = String(a[k]).trim(); });
    if (a.whatsapp !== undefined) C.whatsapp = String(a.whatsapp).trim();
    if (a.email !== undefined) C.email = String(a.email).trim();
    if (has('waMsg')) C.waMsg = String(a.waMsg).trim();
    const h = Number(a.cutoffHour);
    if (!C.coordinated && has('cutoffHour') && h >= 0 && h <= 23) { C.sameDayCutoffHour = Math.floor(h); C.cutoffFromSettings = true; }
    const x = Number(String(a.sameDayExtra ?? '').replace(/[^\d.]/g, ''));
    if (has('sameDayExtra') && x >= 0) C.sameDayExtra = Math.round(x);
    if (has('logo')) {
      const src = photoUrl(String(a.logo).trim());
      $$('.logo__img').forEach(img => { img.src = src; });
      const hero = $('.hero__frame img'); if (hero && /logo-florlatte/.test(hero.getAttribute('src'))) hero.src = src;
      $$('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(l => { l.href = src; });
    }
    if (has('storeName')) $$('.logo__word').forEach(el => { el.textContent = C.storeName; });
    const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim() : null;
    const vars = [];
    if (hex(a.colorMain)) vars.push(`--green:${hex(a.colorMain)}`, `--band:${A.shade(hex(a.colorMain), -0.12)}`, `--band-line:${A.shade(hex(a.colorMain), 0.12)}`);
    if (hex(a.colorAccent)) vars.push(`--accent:${hex(a.colorAccent)}`);
    if (hex(a.colorBg)) vars.push(`--bg:${hex(a.colorBg)}`);
    let st = $('#sheetColors');
    if (!st) { st = document.createElement('style'); st.id = 'sheetColors'; document.head.appendChild(st); }
    const css = vars.join(';');
    st.textContent = css ? `@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){${css}}} :root[data-theme="light"]{${css}}` : '';
    renderFooter(); renderAtelier(); renderCutoff();
  }
  // Hoja "Secciones": se puede ocultar cualquier parte de la página (y su link del menú)
  const SECTION_SEL = {
    'franja de avisos': '.announce', 'portada': '.hero', 'destacados': '.perks', 'ocasiones': '#ocasiones', 'tienda': '#tienda',
    'arma tu ramo': '#arma-tu-ramo', 'suscripciones': '#suscripcion', 'significado de las flores': '#significados',
    'el local': '#atelier', 'preguntas frecuentes': '#preguntas', 'boton de whatsapp': '#whatsapp'
  };
  function applySections(map, has = {}) {
    // Reseñas y Newsletter vienen apagadas de fábrica: se prenden con "sí" (reseñas, solo si hay alguna cargada)
    const on = (sel, yes) => $$(sel).forEach(el => { el.hidden = !yes; el.style.display = yes ? '' : 'none'; });
    if ('resenas' in map) on('.section--reviews', map.resenas && has.reviews);
    if ('newsletter' in map) { FEAT.newsletter = !!map.newsletter; on('.newsletter', map.newsletter); }
    Object.keys(map).forEach(k => {
      const sel = SECTION_SEL[normTxt(k)];
      if (!sel || map[k]) return;
      $$(sel).forEach(el => { el.hidden = true; el.style.display = 'none'; });
      if (sel.startsWith('#')) $$(`a[href="${sel}"]`).forEach(a => { (a.closest('.footer li') || a).hidden = true; });
    });
  }
  async function loadRemoteProducts() {
    if (DEMO || !API) return;
    try {
      const { products: rows, zones, payments, sizes, addons, builder: bld, occasions, perks, hero, texts, faqs, plans, overrides, sections, settings, reviews, coupons, meanings, wraps } = await planilla({ action: 'products' });
      if (settings) applySettings(settings);
      if (coupons !== undefined && coupons !== null) { C.couponsOn = !!coupons; C.coupons = {}; }
      if (settings && settings.welcomeCoupon && C.couponsOn) {
        const code = String(settings.welcomeCoupon).trim().toUpperCase().replace(/\s+/g, '');
        planilla({ action: 'coupon', code }).then(r => { if (r && r.coupon) { setWelcome(code, r.coupon); renderCart(); } }).catch(() => {});
      }
      if (Array.isArray(reviews)) { D.testimonials = reviews; renderReviews(); }
      if (Array.isArray(meanings) && meanings.length) { D.meanings = meanings; renderMeanings(); }
      else if (Array.isArray(meanings)) { D.meanings = []; hide('#significados, a[href="#significados"]'); }
      if (Array.isArray(wraps) && wraps.length) { D.wraps = wraps; if (!wraps.some(w => w.id === builder.wrap)) builder.wrap = wraps[0].id; renderBuilder(); }
      applySheetContent({ sizes, addons, bld, occasions, perks, texts, faqs, plans });
      if (hero) renderHero(hero);
      if (sections) applySections(sections, { reviews: Array.isArray(reviews) && reviews.length > 0 });
      if (Array.isArray(overrides) && window.FL_I18N && window.FL_I18N.setOverrides) window.FL_I18N.setOverrides(overrides);
      if (payments) { state.payments = Object.assign({ card: true, paypal: false, rate: null }, payments); if (!state.payments.paypal && co.pay === 'paypal') co.pay = 'mp'; }
      if (Array.isArray(zones) && zones.length) state.zones = zones.filter(z => z && z.name && z.price >= 0);
      const products = (rows || []).map(normalizeRow).filter(p => p.id && p.name && p.price > 0 && p.active).sort((a, b) => a.order - b.order);
      if (!products.length) return;
      D.products = products.map(p => {
        const local = LOCAL.find(x => x.id === p.id) || {};
        return Object.assign({ occasions: [], rating: local.rating || null, reviews: local.reviews || 0, art: local.art || null }, p);
      });
      state.cart = state.cart.filter(i => i.kind !== 'product' || byId(i.id));
      state.cart.forEach(i => { if (i.kind === 'product') { const p = byId(i.id); i.name = p.name; Object.assign(i, productItem(p, i.size, i.addons || [], i.qty), { key: i.key }); } });
      state.wish = state.wish.filter(byId);
      saveCart(); renderAllShop(); renderOccasions(); renderRecent(); renderWish(); updateCounts();
    } catch (e) {
      console.warn('Se muestra el catálogo de respaldo:', e.message);
    }
  }

  /* ---------- Idioma ---------- */
  function initLang() {
    const sel = $('#langSel');
    if (!sel || !window.FL_I18N) { if (sel) sel.closest('.lang').hidden = true; return; }
    sel.value = window.FL_I18N.lang;
    sel.addEventListener('change', () => window.FL_I18N.setLang(sel.value));
    // Lo que muestra fechas se vuelve a dibujar en el idioma nuevo
    document.addEventListener('fl:lang', () => {
      sel.value = window.FL_I18N.lang;
      renderCutoff();
      if (!$('#checkout').hidden && co.step <= 3) renderCheckout();
    });
  }

  /* ---------- Inicio ---------- */
  $('#cartBtn').addEventListener('click', () => openDrawer('cart'));
  $('#wishBtn').addEventListener('click', () => openDrawer('wishlist'));
  $('#menuBtn').addEventListener('click', () => openDrawer('mobileNav'));

  if (C.coordinated) { const sw = $('#fSameDay'); if (sw) sw.closest('label').hidden = true; }
  hydrateIcons();
  initLang();
  initTheme();
  initAnnounce();
  renderCutoff(); setInterval(renderCutoff, 30000);
  initHero();
  renderOccasions();
  renderAllShop();
  renderRecent();
  renderBuilder();
  renderPlans();
  renderMeanings();
  renderReviews();
  renderFaq();
  renderFooter();
  renderAtelier();
  renderCart();
  renderWish();
  updateCounts();
  initScroll();
  loadRemoteProducts();
  handleReturn();
  setTimeout(maybeWelcome, 25000);

  // Secciones apagadas en config.features: se sacan de la página
  if (!FEAT.suscripcion) hide('#suscripcion, a[href="#suscripcion"]');
  if (!FEAT.resenas) { hide('.section--reviews'); $$('#sort option[value="rating"]').forEach(o => { o.disabled = true; o.hidden = true; }); }
  if (!FEAT.newsletter) hide('.newsletter');
})();
