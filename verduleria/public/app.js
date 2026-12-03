import { h, api, moneyFormatter, formatQty, scheduleText, PAYMENT_ASKS, METHOD_LABELS } from './common.js';

const $ = (id) => document.getElementById(id);
const CART_KEY = 'huerta-carrito';
const FAV_KEY = 'huerta-favoritos';

let config;
let money = (n) => `$${n}`;
let products = [];
let cart = loadCart(); // { idProducto: cantidad }
let favorites = loadFavorites(); // ids de productos marcados con el corazón
let category = 'Todos';
let step = 'cart'; // cart | checkout
let member = false; // el teléfono del formulario es de un socio del Club Huerta

document.documentElement.classList.add('js');

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || {};
  } catch {
    return {};
  }
}
function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    /* sin almacenamiento: el carrito dura mientras la página esté abierta */
  }
}
function loadFavorites() {
  try {
    return new Set(JSON.parse(localStorage.getItem(FAV_KEY)) || []);
  } catch {
    return new Set();
  }
}
function toggleFavorite(id) {
  if (!favorites.delete(id)) favorites.add(id);
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
  } catch {
    /* sin almacenamiento: los favoritos duran mientras la página esté abierta */
  }
  if (favorites.size === 0 && category === 'Favoritos') category = 'Todos';
  rerender(renderShop);
}

const byId = (id) => products.find((p) => p.id === Number(id));
const round = (n) => Math.round(n * 100) / 100;
const normalize = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// Al redibujar se pierde el foco del teclado: lo devolvemos al mismo botón.
function rerender(draw) {
  const key = document.activeElement?.dataset?.focusKey;
  draw();
  if (!key) return;
  const again =
    document.querySelector(`[data-focus-key="${key}"]`) ||
    document.querySelector(`[data-focus-key="${key.replace(/-(minus|fav)$/, '-plus')}"]`);
  again?.focus({ preventScroll: true });
}

function setQty(id, qty) {
  const before = cart[id] || 0;
  qty = round(qty);
  if (qty <= 0) delete cart[id];
  else cart[id] = Math.min(qty, 50);
  saveCart();
  rerender(render);
  if (before === 0 && qty > 0) {
    toast(`${byId(id).name} se agregó al carrito`);
    const count = $('cart-count');
    count.classList.remove('bump');
    void count.offsetWidth; // reinicia la animación
    count.classList.add('bump');
  }
}

let toastTimer;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2400);
}

// ---------- Tarjetas de producto ----------

function stepper(p, zone, small = false) {
  const qty = cart[p.id] || 0;
  return h(
    'div',
    { class: `stepper${small ? ' stepper-sm' : ''}` },
    h(
      'button',
      { type: 'button', 'aria-label': `Quitar ${p.name}`, dataset: { focusKey: `${zone}-${p.id}-minus` }, onclick: () => setQty(p.id, qty - p.step) },
      '−'
    ),
    h('span', { 'aria-live': 'polite' }, formatQty(qty, p.unit)),
    h(
      'button',
      { type: 'button', 'aria-label': `Agregar más ${p.name}`, dataset: { focusKey: `${zone}-${p.id}-plus` }, onclick: () => setQty(p.id, qty + p.step) },
      '+'
    )
  );
}

function productArt(p) {
  if (p.image) {
    const img = h('img', { src: p.image, alt: p.name, loading: 'lazy' });
    // Si la foto falla, mostramos el dibujo de respaldo.
    img.addEventListener('error', () => img.replaceWith(h('span', { class: 'emoji', 'aria-hidden': 'true' }, p.emoji)));
    return img;
  }
  return h('span', { class: 'emoji', 'aria-hidden': 'true' }, p.emoji);
}

function heart(p, zone) {
  const on = favorites.has(p.id);
  const button = h('button', {
    type: 'button',
    class: `heart${on ? ' is-on' : ''}`,
    'aria-pressed': String(on),
    'aria-label': on ? `Quitar ${p.name} de favoritos` : `Guardar ${p.name} en favoritos`,
    dataset: { focusKey: `${zone}-${p.id}-fav` },
    onclick: () => toggleFavorite(p.id),
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M12 20s-7.5-4.5-7.5-9.800A4.200 4.200 0 0 1 12 7.700a4.200 4.200 0 0 1 7.500 2.500C19.500 15.500 12 20 12 20Z');
  svg.append(path);
  button.append(svg);
  return button;
}

function card(p, zone) {
  const inCart = cart[p.id] > 0;
  return h(
    'article',
    { class: `card${inCart ? ' in-cart' : ''}` },
    p.organic && h('span', { class: 'badge' }, 'Orgánico'),
    heart(p, zone),
    h(
      'button',
      { type: 'button', class: 'card-art', 'aria-label': `Ver detalle de ${p.name}`, dataset: { focusKey: `${zone}-${p.id}-open` }, onclick: () => openProduct(p.id) },
      productArt(p)
    ),
    h('h3', {}, h('button', { type: 'button', class: 'card-name', onclick: () => openProduct(p.id) }, p.name)),
    h(
      'div',
      { class: 'card-foot' },
      h('p', { class: 'price' }, h('strong', {}, money(p.price)), ` / ${p.unit}`),
      inCart
        ? stepper(p, zone)
        : h(
            'button',
            {
              type: 'button',
              class: 'add',
              'aria-label': `Agregar ${p.name} al carrito`,
              dataset: { focusKey: `${zone}-${p.id}-plus` },
              onclick: () => setQty(p.id, p.step),
            },
            h('span', { 'aria-hidden': 'true' }, '+'),
            ' Agregar'
          )
    )
  );
}

// ---------- Detalle del producto ----------

let openProductId = null;

function openProduct(id) {
  openProductId = id;
  renderProduct();
  if (!$('product-dialog').open) $('product-dialog').showModal();
}

function renderProduct() {
  const p = byId(openProductId);
  const dialog = $('product-dialog');
  if (!p) {
    if (dialog.open) dialog.close();
    return;
  }
  // La foto se muestra entera y más grande, para que se lea lo que trae un combo.
  let art = h('span', { class: 'emoji', 'aria-hidden': 'true' }, p.emoji);
  if (p.image) {
    art = h('img', { src: p.image.replace(/=w800$/, '=w1600'), alt: p.name });
    art.addEventListener('error', () => art.replaceWith(h('span', { class: 'emoji', 'aria-hidden': 'true' }, p.emoji)));
  }
  $('pd-art').replaceChildren(art);
  $('pd-category').textContent = p.organic ? `${p.category} · Orgánico` : p.category;
  $('pd-name').textContent = p.name;
  $('pd-price').replaceChildren(h('strong', {}, money(p.price)), ` / ${p.unit}`);
  // Sin descripción propia, mostramos el texto general del negocio y cómo se vende.
  const howSold = p.step < 1 ? `Se vende por ${p.unit}; podés pedir de a ${formatQty(p.step, p.unit)}.` : '';
  $('pd-text').textContent = p.description || [config.genericDescription, howSold].filter(Boolean).join(' ');
  const qty = cart[p.id] || 0;
  const buy = [
    qty > 0
      ? stepper(p, 'd')
      : h(
          'button',
          { type: 'button', class: 'btn btn-primary', dataset: { focusKey: `d-${p.id}-plus` }, onclick: () => setQty(p.id, p.step) },
          'Agregar al carrito'
        ),
    qty > 0 &&
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost',
          onclick: () => {
            dialog.close();
            openDrawer(true);
          },
        },
        'Ver carrito'
      )
  ];
  $('pd-buy').replaceChildren(...buy.filter(Boolean));
}

function renderShop() {
  // Los combos van primero; después el resto en un orden fijo.
  const order = ['Combos', 'Verduras', 'Frutas', 'Hierbas', 'Almacén'];
  const rank = (c) => (order.includes(c) ? order.indexOf(c) : order.length);
  const categories = ['Todos', ...[...new Set(products.map((p) => p.category))].sort((x, y) => rank(x) - rank(y))];
  if (favorites.size) categories.push('Favoritos');
  $('chips').replaceChildren(
    ...categories.map((c) =>
      h(
        'button',
        {
          type: 'button',
          class: `chip${c === category ? ' is-active' : ''}`,
          'aria-pressed': String(c === category),
          dataset: { focusKey: `chip-${c}` },
          onclick: () => {
            category = c;
            rerender(renderShop);
          },
        },
        c
      )
    )
  );

  const term = normalize($('search').value);
  const visible = products.filter(
    (p) =>
      (category === 'Todos' || (category === 'Favoritos' ? favorites.has(p.id) : p.category === category)) &&
      (!term || normalize(p.name).includes(term))
  );
  $('grid').replaceChildren(...visible.map((p) => card(p, 'g')));
  $('empty').hidden = visible.length > 0;

  // Carrusel de la portada: primero los destacados, después los que tienen foto.
  const track = $('featured-grid');
  const scroll = track.scrollLeft;
  const top = [...products].sort((x, y) => y.featured - x.featured || !!y.image - !!x.image).slice(0, 8);
  track.replaceChildren(...top.map((p) => card(p, 'f')));
  track.scrollLeft = scroll;
}

// ---------- Carrito ----------

function cartLines() {
  return Object.entries(cart)
    .map(([id, qty]) => ({ p: byId(id), qty }))
    .filter((l) => l.p);
}

function totals() {
  const subtotal = cartLines().reduce((sum, l) => sum + Math.round(l.p.price * l.qty), 0);
  const delivery = new FormData($('checkout-view')).get('delivery');
  const free = member || subtotal >= config.freeShippingFrom;
  const shipping = delivery === 'envio' && !free ? config.shippingCost : 0;
  return { subtotal, shipping, total: subtotal + shipping, delivery };
}

function renderCart() {
  const lines = cartLines();
  const count = lines.length;
  $('cart-count').textContent = count;
  $('cart-open').setAttribute('aria-label', `Abrir carrito (${count} ${count === 1 ? 'producto' : 'productos'})`);

  if (count === 0) step = 'cart';
  $('cart-view').hidden = step !== 'cart';
  $('checkout-view').hidden = step !== 'checkout';
  $('drawer-title').textContent = step === 'cart' ? 'Tu carrito' : 'Finalizar compra';
  $('cart-empty').hidden = count > 0;
  $('drawer-foot').hidden = count === 0;

  $('cart-list').replaceChildren(
    ...lines.map(({ p, qty }) =>
      h(
        'li',
        { class: 'cart-item' },
        h('div', { class: 'cart-art' }, productArt(p)),
        h('div', { class: 'cart-info' }, h('strong', {}, p.name), h('small', {}, `${money(p.price)} / ${p.unit}`), stepper(p, 'c', true)),
        h(
          'div',
          { class: 'cart-side' },
          h('strong', {}, money(Math.round(p.price * qty))),
          h('button', { type: 'button', class: 'link-btn', onclick: () => setQty(p.id, 0) }, 'Quitar')
        )
      )
    )
  );

  const t = totals();
  $('cart-bar').hidden = count === 0 || $('drawer').classList.contains('is-open');
  $('cart-bar-text').textContent = `Ver carrito · ${count} ${count === 1 ? 'producto' : 'productos'}`;
  $('cart-bar-total').textContent = money(t.subtotal);
  $('t-subtotal').textContent = money(t.subtotal);
  $('t-shipping').textContent =
    t.delivery === 'retiro' ? 'Retiro en el local' : t.shipping ? money(t.shipping) : member ? 'Gratis · Club Huerta' : 'Gratis';
  $('t-total').textContent = money(t.total);
  $('member-note').hidden = !member;

  // Lo que falta para el envío gratis, y la invitación al Club.
  const missing = config.freeShippingFrom - t.subtotal;
  const showHint = t.delivery === 'envio' && t.shipping > 0;
  $('free-hint').hidden = !showHint;
  if (showHint) {
    $('free-hint').replaceChildren(
      `Te faltan ${money(missing)} para el envío gratis. `,
      h('button', { type: 'button', class: 'link-btn', onclick: openClub }, 'O sumate al Club Huerta')
    );
  }
  $('address-field').hidden = t.delivery === 'retiro';
  $('schedule').hidden = $('checkout-view').elements.when.value !== 'programado';
  $('cart-action').textContent = step === 'cart' ? 'Finalizar compra' : `Confirmar pedido · ${money(t.total)}`;
}

function render() {
  renderShop();
  renderCart();
  if ($('product-dialog').open) renderProduct();
}

function openDrawer(open) {
  const drawer = $('drawer');
  drawer.classList.toggle('is-open', open);
  drawer.inert = !open;
  drawer.setAttribute('aria-hidden', String(!open));
  // Mientras el carrito está abierto, el resto de la página no recibe foco ni clics.
  for (const id of ['main', 'site-header', 'contacto', 'wa-float']) $(id).inert = open;
  $('backdrop').hidden = !open;
  document.body.classList.toggle('no-scroll', open);
  $('cart-bar').hidden = open || cartLines().length === 0;
  if (open) $('toast').hidden = true; // que el aviso no tape el carrito
  if (open) $('cart-close').focus();
  else $('cart-open').focus();
}

// Consulta si el teléfono es de un socio del Club, para mostrar el envío gratis.
let memberTimer;
function checkMember() {
  // Sin servidor ni registro, el cliente marca la casilla "Soy del Club".
  if (config.static && !config.ordersUrl) return;
  clearTimeout(memberTimer);
  memberTimer = setTimeout(async () => {
    const phone = $('f-phone').value.replace(/\D/g, '');
    let result = false;
    if (phone.length >= 6) {
      try {
        result = config.static
          ? (await (await fetch(`${config.ordersUrl}?telefono=${phone}`)).json()).socio === true
          : (await api(`/api/members/check?phone=${phone}`)).member;
      } catch {
        result = false; // con servidor, igual se aplica al confirmar
        // Si el registro de Google no responde, dejamos que el socio lo marque a mano.
        if (config.static) $('club-check').hidden = false;
      }
    }
    if ($('f-club').checked) return; // ya lo marcó a mano
    if (result !== member) {
      member = result;
      renderCart();
    }
  }, 500);
}

// ---------- Finalizar compra ----------

function showError(id, message) {
  $(id).textContent = message || '';
  $(id).hidden = !message;
  if (message) $(id).scrollIntoView({ block: 'nearest' });
}

async function submitOrder() {
  const form = $('checkout-view');
  const data = Object.fromEntries(new FormData(form));
  if (data.name.trim().length < 2) return showError('form-error', 'Escribí tu nombre y apellido.');
  if (data.phone.trim().length < 6) return showError('form-error', 'Escribí un teléfono para que podamos contactarte.');
  if (data.delivery === 'envio' && data.address.trim().length < 5) return showError('form-error', 'Escribí la dirección de entrega.');
  if (data.when === 'programado') {
    if (!data.date) return showError('form-error', 'Elegí la fecha para tu pedido.');
    if (data.date < $('f-date').min) return showError('form-error', 'La fecha elegida ya pasó. Elegí otra.');
    if (data.date > $('f-date').max) return showError('form-error', `Se puede programar hasta ${config.maxScheduleDays} días hacia adelante.`);
  } else {
    data.date = '';
    data.slot = '';
  }
  showError('form-error', '');
  if (config.static) return orderByWhatsApp(data);

  const button = $('cart-action');
  button.disabled = true;
  button.textContent = 'Enviando pedido…';
  try {
    const order = await api('/api/orders', {
      method: 'POST',
      body: { ...data, items: cartLines().map((l) => ({ id: l.p.id, qty: l.qty })) },
    });
    cart = {};
    saveCart();
    // Con Mercado Pago vamos a pagar; con transferencia, a la página del pedido (que lleva a WhatsApp).
    location.href = order.payUrl || `/pedido.html?c=${order.code}`;
  } catch (error) {
    showError('form-error', error.message);
    button.disabled = false;
    if (error.status === 409) {
      // Algún producto dejó de estar disponible: actualizamos la lista y el carrito.
      products = await api('/api/products');
      for (const id of Object.keys(cart)) if (!byId(id)) delete cart[id];
      saveCart();
    }
    render();
  }
}

// Anota el pedido o el alta al Club en la planilla privada del negocio (Google Apps Script),
// que además le manda un mail de aviso. No esperamos la respuesta: el WhatsApp sale igual.
function recordInSheet(payload) {
  if (!config.ordersUrl) return;
  // "text/plain" evita la consulta previa del navegador, que Apps Script no contesta.
  fetch(config.ordersUrl, {
    method: 'POST',
    mode: 'no-cors',
    keepalive: true,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

// Manda el pedido al registro y espera la respuesta (hace falta para recibir el enlace de pago).
async function sendToSheet(payload) {
  const response = await fetch(config.ordersUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  return response.json();
}

// Versión estática (sin servidor): el pedido se anota en el registro y sigue por
// Mercado Pago (pago integrado) o por WhatsApp.
async function orderByWhatsApp(data) {
  const lines = cartLines();
  const t = totals();
  // Si el negocio cargó su link de pago de Mercado Pago, quien elige tarjeta paga ahí.
  const byLink = data.payment === 'mercadopago' && !!config.payLink && !config.mpCheckout;
  // Número corto para ubicar el pedido en el WhatsApp, el mail y la planilla.
  const now = new Date();
  const number = `P-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  const when = data.date ? scheduleText(data.date, data.slot) : 'Lo antes posible';
  const payload = {
    tipo: 'pedido',
    web: location.origin, // para que el registro arme el enlace de la etiqueta
    numero: number,
    nombre: data.name.trim(),
    telefono: data.phone.trim(),
    entrega: t.delivery === 'envio' ? data.address.trim() : 'Retiro en el local',
    cuando: when,
    pago: METHOD_LABELS[data.payment] || data.payment,
    productos: lines.map((l) => ({ cantidad: formatQty(l.qty, l.p.unit), cantidadNumero: l.qty, nombre: l.p.name, importe: Math.round(l.p.price * l.qty) })),
    subtotal: t.subtotal,
    envio: t.shipping,
    total: t.total,
    socio: member,
    aclaraciones: data.notes.trim(),
  };

  // Pago integrado: el registro arma el cobro por el total y nos devuelve a dónde ir a pagar.
  let payFailed = false;
  if (data.payment === 'mercadopago' && config.mpCheckout) {
    const button = $('cart-action');
    button.disabled = true;
    button.textContent = 'Abriendo Mercado Pago…';
    try {
      const answer = await sendToSheet({ ...payload, cobrar: 'mercadopago', registro: config.ordersUrl, retiro: t.delivery === 'retiro' });
      if (/^https:\/\/[\w.-]*mercadopago\.[\w.]+\//.test(answer.pago || '')) {
        cart = {};
        saveCart();
        location.href = answer.pago;
        return;
      }
      payFailed = true; // el pedido quedó anotado, pero no se pudo armar el cobro
    } catch {
      payFailed = true;
      recordInSheet(payload); // por si la respuesta se perdió antes de anotarlo
    }
    button.disabled = false;
  } else {
    recordInSheet(payload);
  }

  const text = [
    `¡Hola ${config.store.name}! Quiero hacer este pedido (N.º ${number}):`,
    '',
    ...lines.map((l) => `• ${formatQty(l.qty, l.p.unit)} de ${l.p.name}: ${money(Math.round(l.p.price * l.qty))}`),
    '',
    t.delivery === 'envio' ? `Envío: ${t.shipping ? money(t.shipping) : 'gratis'}` : null,
    `Total: ${money(t.total)}`,
    '',
    `Nombre: ${data.name.trim()}`,
    `Teléfono: ${data.phone.trim()}`,
    t.delivery === 'envio' ? `Entrega en: ${data.address.trim()}` : 'Retiro en el local',
    data.date ? `Para el: ${when}` : when,
    data.notes.trim() ? `Aclaraciones: ${data.notes.trim()}` : null,
    member ? 'Soy del Club Huerta (envío gratis).' : null,
    '',
    byLink ? 'Pago con Mercado Pago por el link de pago.' : PAYMENT_ASKS[data.payment] || PAYMENT_ASKS.transferencia,
  ]
    .filter((l) => l !== null)
    .join('\n');
  const link = `https://wa.me/${config.store.whatsapp}?text=${encodeURIComponent(text)}`;
  // Después de esperar a Mercado Pago el navegador ya no deja abrir ventanas solo: queda el botón.
  if (!payFailed) window.open(link, '_blank', 'noopener');

  cart = {};
  saveCart();
  // El próximo pedido arranca de nuevo en "lo antes posible".
  $('checkout-view').elements.when.value = 'ya';
  $('f-date').value = '';
  render();
  $('cart-empty').hidden = true;
  $('cart-list').replaceChildren(
    h(
      'li',
      { class: 'done-card' },
      h('p', { class: 'eyebrow' }, `Pedido N.º ${number}`),
      h('h3', {}, `¡Gracias, ${data.name.trim().split(' ')[0]}!`),
      h(
        'p',
        {},
        payFailed
          ? `No pudimos abrir Mercado Pago, pero tu pedido por ${money(t.total)} quedó anotado. Envialo por WhatsApp y te pasamos el link de pago.`
          : byLink
          ? `Tu pedido por ${money(t.total)} ya está armado. Envialo por WhatsApp y pagá ${money(t.total)} con Mercado Pago.`
          : `Tu pedido por ${money(t.total)} ya está armado. Envialo por WhatsApp para confirmarlo y coordinar el pago.`
      ),
      h('a', { class: 'btn btn-whatsapp', href: link, target: '_blank', rel: 'noopener' }, 'Enviar pedido por WhatsApp'),
      byLink && h('a', { class: 'btn btn-primary', href: config.payLink, target: '_blank', rel: 'noopener' }, `Pagar ${money(t.total)} con Mercado Pago`),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => openDrawer(false) }, 'Seguir mirando')
    )
  );
}

// Al volver de pagar (…/?pago=P-1203-4821&status=approved&payment_id=…) mostramos cómo salió
// y le pedimos al registro que confirme el pago, por si el aviso de Mercado Pago se demora.
function paymentReturn() {
  const params = new URLSearchParams(location.search);
  const number = params.get('pago');
  if (!number || !/^P-\d{4}-\d{4}$/.test(number)) return;
  history.replaceState(null, '', location.pathname);
  const paymentId = params.get('payment_id') || params.get('collection_id') || '';
  const status = params.get('status') || params.get('collection_status') || '';
  if (config.ordersUrl && /^\d{1,20}$/.test(paymentId)) {
    fetch(`${config.ordersUrl}?pago=${encodeURIComponent(number)}&payment_id=${paymentId}`, { mode: 'no-cors' }).catch(() => {});
  }
  const texts = {
    approved: ['¡Pago recibido!', 'Tu pedido está confirmado y ya lo estamos preparando. Si tenés alguna duda, escribinos.'],
    pending: ['Tu pago está en proceso', 'Mercado Pago todavía lo está acreditando. Apenas se confirme preparamos tu pedido.'],
    in_process: ['Tu pago está en proceso', 'Mercado Pago todavía lo está acreditando. Apenas se confirme preparamos tu pedido.'],
  };
  const [title, message] = texts[status] || ['No se completó el pago', 'Tu pedido quedó anotado pero sin pagar. Escribinos por WhatsApp y lo resolvemos, o volvé a hacerlo desde la tienda.'];
  const ask = `¡Hola ${config.store.name}! Te escribo por mi pedido N.º ${number}.`;
  openDrawer(true);
  $('cart-empty').hidden = true;
  $('cart-list').replaceChildren(
    h(
      'li',
      { class: 'done-card' },
      h('p', { class: 'eyebrow' }, `Pedido N.º ${number}`),
      h('h3', {}, title),
      h('p', {}, message),
      h('a', { class: `btn ${texts[status] ? 'btn-ghost' : 'btn-whatsapp'}`, href: `https://wa.me/${config.store.whatsapp}?text=${encodeURIComponent(ask)}`, target: '_blank', rel: 'noopener' }, 'Escribir por WhatsApp'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => openDrawer(false) }, 'Seguir mirando')
    )
  );
}

// ---------- Club Huerta ----------

function openClub() {
  if ($('drawer').classList.contains('is-open')) openDrawer(false);
  const form = $('club-form');
  // Si ya escribió sus datos en el carrito, no se los pedimos de nuevo.
  for (const [from, to] of [['f-name', 'c-name'], ['f-phone', 'c-phone'], ['f-address', 'c-address']]) {
    if (!$(to).value) $(to).value = $(from).value;
  }
  form.hidden = false;
  $('club-done').hidden = true;
  showError('club-error', '');
  $('club-dialog').showModal();
}

function clubDone(title, message, action) {
  $('club-form').hidden = true;
  $('club-done').hidden = false;
  $('club-done').replaceChildren(
    h('p', { class: 'eyebrow' }, 'Club Huerta'),
    h('h2', {}, title),
    h('p', { class: 'lead' }, message),
    h('div', { class: 'actions' }, action, h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => $('club-dialog').close() }, 'Cerrar'))
  );
  if (!$('club-dialog').open) $('club-dialog').showModal();
}

async function submitClub(event) {
  event.preventDefault();
  const data = Object.fromEntries(new FormData($('club-form')));
  if (data.name.trim().length < 2) return showError('club-error', 'Escribí tu nombre y apellido.');
  if (data.phone.trim().length < 6) return showError('club-error', 'Escribí tu teléfono.');
  if (data.address.trim().length < 5) return showError('club-error', 'Escribí la dirección de entrega.');
  if (data.payment === 'mercadopago' && !/^\S+@\S+\.\S+$/.test(data.email.trim())) {
    return showError('club-error', 'Escribí tu correo electrónico.');
  }
  showError('club-error', '');

  const button = $('club-submit');
  button.disabled = true;
  try {
    const sub = config.static ? {} : await api('/api/subscriptions', { method: 'POST', body: data });
    if (config.static) {
      recordInSheet({ tipo: 'club', nombre: data.name.trim(), telefono: data.phone.trim(), direccion: data.address.trim(), pago: 'Transferencia' });
    }
    if (sub.payUrl) {
      location.href = sub.payUrl; // Mercado Pago pide autorizar el débito mensual
      return;
    }
    const first = data.name.trim().split(' ')[0];
    const text = [
      `¡Hola ${config.store.name}! Quiero sumarme al Club Huerta (${money(config.clubPrice)} por mes).`,
      '',
      `Nombre: ${data.name.trim()}`,
      `Teléfono: ${data.phone.trim()}`,
      `Dirección: ${data.address.trim()}`,
      '',
      '¿Me pasan los datos para la transferencia?',
    ].join('\n');
    clubDone(
      `¡Ya casi, ${first}!`,
      `Anotamos tu suscripción. Para activarla, envianos este mensaje por WhatsApp y te pasamos los datos para transferir ${money(config.clubPrice)}. Cuando registremos el pago, tus envíos pasan a ser gratis.`,
      h(
        'a',
        { class: 'btn btn-whatsapp', href: `https://wa.me/${config.store.whatsapp}?text=${encodeURIComponent(text)}`, target: '_blank', rel: 'noopener' },
        'Enviar por WhatsApp'
      )
    );
    $('club-form').reset();
    setClubPayment();
  } catch (error) {
    showError('club-error', error.message);
  } finally {
    button.disabled = false;
  }
}

function setClubPayment() {
  const form = $('club-form');
  if (!form.elements.payment.value) form.elements.payment.value = config.mpEnabled ? 'mercadopago' : 'transferencia';
  $('club-email-field').hidden = form.elements.payment.value !== 'mercadopago';
}

// Al volver de Mercado Pago (…/?club=CÓDIGO) mostramos cómo quedó la suscripción.
async function clubReturn() {
  const params = new URLSearchParams(location.search);
  const code = params.get('club');
  if (!code) return;
  history.replaceState(null, '', location.pathname);
  try {
    const mpId = params.get('preapproval_id') || '';
    const sub = await api(`/api/subscriptions/${encodeURIComponent(code)}${mpId ? `?preapproval_id=${encodeURIComponent(mpId)}` : ''}`);
    const first = sub.name.split(' ')[0];
    const shop = h('a', { class: 'btn btn-primary', href: '#tienda', onclick: () => $('club-dialog').close() }, 'Ir a la tienda');
    if (sub.status === 'activa') {
      clubDone(`¡Bienvenido al Club, ${first}!`, 'Tu suscripción está activa. Desde ahora, al comprar con tu teléfono el envío es gratis.', shop);
    } else {
      clubDone(`Gracias, ${first}`, 'Estamos esperando la confirmación de Mercado Pago. Apenas llegue, tus envíos pasan a ser gratis.', shop);
    }
  } catch {
    /* enlace viejo o inválido: no mostramos nada */
  }
}

// ---------- Inicio ----------

function fillStoreInfo() {
  const { store } = config;
  $('store-hours').textContent = store.hours;
  // Solo si hay un local: dirección, retiro y los textos que lo mencionan.
  if (config.pickup) {
    $('store-heading').textContent = 'Visitanos';
    $('store-address').textContent = store.address;
    $('store-address').hidden = false;
    $('pickup-option').hidden = false;
    $('value-delivery').textContent = 'O retiro en el local, como prefieras.';
    $('how-receive').textContent = 'Te lo llevamos a tu casa en el día, o pasás a retirarlo por el local.';
  }
  $('store-phone').textContent = `Tel. ${store.phone}`;
  $('store-whatsapp').href = `https://wa.me/${store.whatsapp}`;
  if (store.instagram) {
    $('store-instagram').href = `https://www.instagram.com/${store.instagram}`;
    $('store-instagram').lastElementChild.textContent = `@${store.instagram}`;
    $('store-instagram-line').hidden = false;
  }
  $('wholesale-link').href = `https://wa.me/${store.whatsapp}?text=${encodeURIComponent('Hola, estoy interesado en planes para empresas, residenciales o compras por mayor.')}`;
  $('wa-float').href = `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(`¡Hola ${store.name}! Tengo una consulta.`)}`;
  $('pickup-hint').textContent = `${store.address}. Sin costo.`;

  const paidShipping = config.shippingCost > 0;
  $('shipping-hint').textContent = paidShipping
    ? `${money(config.shippingCost)} · Gratis en compras mayores a ${money(config.freeShippingFrom)} o con el Club Huerta.`
    : 'Sin costo.';
  $('announce').textContent = paidShipping
    ? `Entregas en el día · Envío gratis en compras mayores a ${money(config.freeShippingFrom)} · Club Huerta: envíos gratis todo el mes`
    : 'Entregas en el día · Envío gratis en todos los pedidos';
  if (paidShipping) {
    $('faq-shipping').textContent = `El envío cuesta ${money(config.shippingCost)} y es gratis en compras mayores a ${money(config.freeShippingFrom)}. Con el Club Huerta es gratis siempre.${config.pickup ? ' También podés retirar en el local sin costo.' : ''}`;
  }

  // Club Huerta: precio y a partir de qué pedido conviene.
  $('club-price').textContent = money(config.clubPrice);
  $('club-dialog-lead').textContent = `${money(config.clubPrice)} por mes · Envío gratis en todos tus pedidos.`;
  if (paidShipping) {
    const n = Math.floor(config.clubPrice / config.shippingCost) + 1;
    $('club-breakeven').textContent = `Con el envío a ${money(config.shippingCost)}, se paga solo a partir del ${n}.º pedido del mes.`;
  }
  // Sin Mercado Pago configurado, la web solo habla de transferencia.
  if (!config.mpEnabled) {
    $('club-small').textContent = 'Pagás por transferencia, coordinando por WhatsApp.';
  }
  // Sin registro donde consultar a los socios, el envío gratis se marca a mano.
  const manualClub = config.static && !config.ordersUrl;
  if (manualClub) {
    $('club-check').hidden = false;
    $('club-auto').replaceChildren(h('strong', {}, 'Fácil de usar.'), ' Al comprar marcás que sos del Club y el envío queda en $0.');
  }
  const clubHow = manualClub
    ? 'Te sumás desde esta página por WhatsApp; cuando registramos tu pago, al comprar marcás que sos del Club y no pagás envío.'
    : 'Te sumás desde esta página; cuando registramos tu pago, el beneficio se activa y se aplica solo al comprar con tu número de teléfono.';
  $('faq-club').textContent = `Es una suscripción de ${money(config.clubPrice)} por mes: todos tus pedidos llegan con envío gratis, sin mínimo de compra, y además tenés beneficios especiales, prioridad en stock y recetas exclusivas. ${clubHow}`;
}

// Las secciones aparecen suavemente al llegar a ellas.
function setupReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) return items.forEach((el) => el.classList.add('is-in'));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px' }
  );
  items.forEach((el) => observer.observe(el));
}

async function init() {
  $('year').textContent = new Date().getFullYear();
  setupReveal();
  try {
    [config, products] = await Promise.all([api('/api/config'), api('/api/products')]);
  } catch (error) {
    $('grid').replaceChildren(h('p', { class: 'empty' }, error.message));
    return;
  }
  money = moneyFormatter(config.currency);
  fillStoreInfo();

  if (config.heroImage) {
    $('hero').classList.add('has-photo');
    $('hero').style.setProperty('--hero-photo', `url("${config.heroImage}")`);
  }

  const form = $('checkout-view');
  // Pedidos programados: desde hoy y hasta el máximo permitido, en las franjas del negocio.
  const day = (offset) => {
    const d = new Date(Date.now() + offset * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  $('f-date').min = day(0);
  $('f-date').max = day(config.maxScheduleDays);
  $('f-slot').replaceChildren(...config.slots.map((slot) => h('option', { value: slot }, slot)));
  $('slot-field').hidden = config.slots.length === 0;

  // Con Mercado Pago integrado se paga en el momento; si no, mandamos el link por WhatsApp.
  if (config.mpEnabled) {
    $('pay-mp-hint').textContent = 'Pagás ahora, en la página de Mercado Pago.';
    form.elements.payment.value = 'mercadopago';
  }
  if (config.payLink) $('pay-mp-hint').textContent = 'Al confirmar te mostramos el botón para pagar con Mercado Pago.';
  $('club-pay-mp').hidden = !config.mpEnabled;
  setClubPayment();

  // Sacamos del carrito lo que ya no esté a la venta.
  for (const id of Object.keys(cart)) if (!byId(id)) delete cart[id];
  saveCart();

  // Encabezado y menú
  const header = $('site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const closeMenu = () => {
    $('nav').classList.remove('is-open');
    $('menu-toggle').setAttribute('aria-expanded', 'false');
  };
  $('menu-toggle').addEventListener('click', () => {
    const open = $('nav').classList.toggle('is-open');
    $('menu-toggle').setAttribute('aria-expanded', String(open));
  });
  $('nav').addEventListener('click', (e) => e.target.closest('a') && closeMenu());

  // Carrusel y tienda
  const slide = (dir) => {
    const track = $('featured-grid');
    track.scrollBy({ left: dir * track.clientWidth, behavior: 'smooth' });
  };
  $('car-prev').addEventListener('click', () => slide(-1));
  $('car-next').addEventListener('click', () => slide(1));
  $('search').addEventListener('input', renderShop);
  $('search-link').addEventListener('click', () => setTimeout(() => $('search').focus(), 300));

  // Carrito
  $('cart-open').addEventListener('click', () => openDrawer(true));
  $('cart-bar').addEventListener('click', () => openDrawer(true));
  $('cart-close').addEventListener('click', () => openDrawer(false));
  $('backdrop').addEventListener('click', () => openDrawer(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if ($('drawer').classList.contains('is-open')) openDrawer(false);
    else closeMenu();
  });
  $('back-to-cart').addEventListener('click', () => {
    step = 'cart';
    renderCart();
  });
  form.addEventListener('change', renderCart);
  $('f-phone').addEventListener('input', checkMember);
  $('f-club').addEventListener('change', (e) => {
    member = e.target.checked;
    renderCart();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitOrder();
  });
  $('cart-action').addEventListener('click', () => {
    if (step === 'cart') {
      step = 'checkout';
      renderCart();
      form.elements.name.focus();
      checkMember();
    } else {
      submitOrder();
    }
  });

  // Club Huerta
  $('club-open').addEventListener('click', openClub);
  $('club-close').addEventListener('click', () => $('club-dialog').close());
  $('club-form').addEventListener('change', setClubPayment);
  $('club-form').addEventListener('submit', submitClub);
  $('club-dialog').addEventListener('click', (e) => e.target === $('club-dialog') && $('club-dialog').close());

  // Detalle del producto
  $('pd-close').addEventListener('click', () => $('product-dialog').close());
  $('product-dialog').addEventListener('click', (e) => e.target === $('product-dialog') && $('product-dialog').close());

  render();
  clubReturn();
  paymentReturn();

  // ¿El registro tiene Mercado Pago conectado? Si sí, el pago con tarjeta es en el momento.
  if (config.static && config.ordersUrl) {
    fetch(`${config.ordersUrl}?estado=1`)
      .then((r) => r.json())
      .then((estado) => {
        if (estado.mercadopago !== true) return;
        config.mpCheckout = true;
        $('pay-mp-hint').textContent = 'Pagás ahora, en la página de Mercado Pago.';
      })
      .catch(() => {});
  }
}

init();
