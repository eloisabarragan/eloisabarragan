// Etiqueta de pedido para imprimir. Los datos del pedido vienen en el enlace, después del #,
// así que no pasan por ningún servidor: solo los ve quien tiene el enlace (el negocio).
import { decodeLabel } from './common.js';

const $ = (id) => document.getElementById(id);
const money = (n) => `$ ${new Intl.NumberFormat('es-UY').format(Math.round(Number(n) || 0))}`;

function show(order) {
  $('l-number').textContent = order.numero ? `N.º ${order.numero}` : '';
  $('l-name').textContent = order.nombre;
  $('l-address').textContent = order.entrega;
  $('l-phone').textContent = `Tel. ${order.telefono}`;
  $('l-when').textContent = order.cuando || 'Lo antes posible';
  $('l-pay').textContent = order.pago;

  // Lo que el repartidor tiene que saber de un vistazo: si cobra o no.
  const cash = /efectivo/i.test(order.pago);
  $('l-collect').textContent = cash ? `COBRAR ${money(order.total)}` : `No cobrar · ${order.pago}`;
  $('l-collect').classList.toggle('paid', !cash);

  $('l-notes').textContent = order.aclaraciones ? `Nota: ${order.aclaraciones}` : '';
  $('l-notes').hidden = !order.aclaraciones;
  $('l-items').replaceChildren(
    ...order.productos.map((p) => {
      const li = document.createElement('li');
      li.textContent = `${p.cantidad} · ${p.nombre}`;
      return li;
    })
  );
  $('l-club').hidden = !order.socio;
  $('l-total').textContent = `Total ${money(order.total)}`;
  document.title = `Etiqueta ${order.numero || ''} · ${order.nombre}`;
  $('label').hidden = false;
}

const order = decodeLabel(location.hash.slice(1));
if (order) {
  show(order);
  $('print').addEventListener('click', () => window.print());
  $('with-items').addEventListener('change', (e) => ($('l-items-box').hidden = !e.target.checked));
} else {
  $('tools').hidden = true;
  $('problem').hidden = false;
}
