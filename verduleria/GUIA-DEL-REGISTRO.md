# Registro de pedidos y socios (Google)

En la versión Netlify, los pedidos y las altas al Club Huerta se anotan solos en una
planilla **privada** del negocio, y el negocio recibe un mail por cada uno. El mismo
registro le dice a la web si un teléfono es de un socio al día, para aplicarle el envío
gratis.

Todo queda en la cuenta de Google del negocio. No tiene costo.

## Instalación (una sola vez, con la cuenta del negocio)

1. **Crear la planilla privada.** Entrar a https://sheets.new y ponerle de nombre
   "Pedidos y socios". **No se publica ni se comparte**: tiene datos de clientes.
2. **Abrir el editor.** En esa planilla: Extensiones → Apps Script.
3. **Pegar el código.** Borrar lo que aparece y pegar todo el contenido de
   `google-apps-script/Registro.gs`. Guardar (ícono del disquete).
4. **Crear las pestañas.** Arriba, elegir la función `configurar` y tocar **Ejecutar**.
   Google pide permiso: elegir la cuenta, "Configuración avanzada" → "Ir a … (no seguro)" →
   Permitir. El aviso aparece porque el código es propio y no de una empresa verificada.
   Al terminar, la planilla tiene las pestañas **Pedidos** y **Socios**.
5. **Publicar la conexión.** Implementar → Nueva implementación → tipo **Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   Tocar Implementar y copiar la **URL de la aplicación web** (termina en `/exec`).
6. **Conectarla con la web.** En la planilla "Panel administrativo web", pestaña Ajustes,
   pegar esa URL en la fila **Registro de pedidos**.

En unos minutos la web empieza a anotar. Conviene hacer un pedido de prueba y confirmar
que aparece en la pestaña Pedidos y que llega el mail.

## Uso diario

**Pestaña Pedidos.** Una fila por pedido, con número, datos del cliente, dirección, para
cuándo lo quiere, forma de pago, productos y total. La columna **Estado** es para el
negocio: Nuevo → En preparación → En camino → Entregado.

**Etiquetas.** Cada pedido trae un enlace "Imprimir etiqueta", en el mail y en la última
columna de la pestaña Pedidos. Abre una etiqueta de 10 × 15 cm con el número de pedido,
nombre, dirección, teléfono, horario, contenido y un recuadro que dice si hay que cobrar
(efectivo) o no. Se imprime con el botón de la página; en una impresora común sale en la
esquina de la hoja. Los datos del pedido van dentro del enlace: no hay que compartirlo.

**Pestaña Socios.** Una fila por cada persona que pidió entrar al Club, en estado
"Pendiente de pago". Cuando paga:

- Poner **Estado** en `Activa`.
- Poner en **Pago hasta** la fecha hasta la que está cubierta.

Mientras esté `Activa` y esa fecha no haya pasado, la web le da envío gratis cuando compra
con el mismo teléfono. Si la fecha vence o el estado cambia, vuelve a pagar envío.

**Mails.** Llegan a la cuenta dueña de la planilla, con asunto "Pedido nuevo P-…" o "Alta
al Club Huerta". Google permite unos 100 por día en cuentas gratuitas.

## Qué conviene saber

- El pedido se anota **en el momento en que el cliente confirma**, aunque después no mande
  el WhatsApp. El número de pedido (P-1203-4821) aparece en el WhatsApp, en el mail y en
  la planilla.
- La dirección `/exec` es pública: alguien con malas intenciones podría mandar pedidos
  falsos. El código recorta los textos, descarta robots simples y nunca ejecuta fórmulas,
  pero un pedido raro hay que confirmarlo por WhatsApp antes de prepararlo.
- Si se cambia el código más adelante, hay que publicar de nuevo: Implementar → Gestionar
  implementaciones → editar → Versión: Nueva. La URL no cambia.
- Si la tienda cambia de dirección (por ejemplo, al estrenar el dominio), correr una vez la
  función `olvidarWeb` desde el editor para que las etiquetas nuevas usen la dirección nueva.
- Si el registro no responde, la web sigue funcionando: el pedido sale igual por WhatsApp
  y el socio puede marcar a mano que es del Club.
