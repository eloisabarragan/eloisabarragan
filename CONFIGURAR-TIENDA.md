# Cómo poner en marcha la tienda de FlorLatte

Todo funciona con dos piezas:

| Qué | Para qué |
|---|---|
| **Google Sheets + script** (cuenta de Google de FlorLatte) | Productos, precios, stock, fotos, zonas de envío y pedidos. El script también crea los pagos de Mercado Pago (con el envío incluido), recibe la confirmación, descuenta el stock y manda los emails. |
| **Netlify** | Publica la página web. Se sube arrastrando la carpeta: no hace falta GitHub. |

---

## 1 · Planilla y script (con la cuenta de Google de FlorLatte)

> Usá una ventana de incógnito con **solo** la cuenta de FlorLatte abierta. Con varias cuentas a la vez, Apps Script da el error "No se puede abrir el archivo".

1. `sheets.new` → nombre **Tienda FlorLatte**.
2. **Extensiones → Apps Script**. Borrá todo y pegá el contenido de `backend/florlatte-apps-script.gs`. Renombrá el proyecto a **Tienda FlorLatte** y guardá 💾.
3. Elegí la función **instalar** → **Ejecutar** → aceptá los permisos (Configuración avanzada → Ir a Tienda FlorLatte → Permitir).
4. **Implementar → Nueva implementación → ⚙️ Aplicación web** · Ejecutar como: **Yo** · Quién tiene acceso: **Cualquier persona** → **Implementar**. Copiá la **URL** (termina en `/exec`).

**Si actualizás el script más adelante:** pegá el código nuevo, guardá, ejecutá **instalar** (acepta permisos nuevos si los pide; no borra nada) y después **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión → Implementar**. La URL no cambia.

## 2 · Mercado Pago (con la cuenta de Mercado Pago de FlorLatte)

1. `mercadopago.com.uy/developers` → **Tus integraciones → Crear aplicación** → Pagos online → **Checkout Pro**.
2. Copiá el **Access Token** de **Credenciales de prueba** (para probar) y el de **Credenciales de producción** (para cobrar de verdad).
3. En la planilla (recargala): **FlorLatte → Cargar token de Mercado Pago** → pegá el token de **prueba**.
4. **FlorLatte → Ver configuración** confirma qué token está cargado.

El token queda guardado dentro del script, no en la planilla ni en la web: nadie más lo ve.

## 2b · PayPal

Ya viene configurado con el ID de comerciante de PayPal de la tienda (`paypalMerchant` en `floreria/js/data.js` y en el bloque `TIENDA` del script). No necesita claves: el cliente paga en PayPal y PayPal avisa a la planilla, que confirma el aviso con PayPal antes de marcar el pedido como pagado.

PayPal cobra en **dólares**: el total se convierte con el tipo de cambio (por defecto 1 US$ = $40). Para cambiarlo: **FlorLatte → Tipo de cambio de PayPal**.

Si alguna vez un pedido pagado con PayPal queda en "pendiente de pago" (PayPal no avisó), igual llega el email de PayPal a la cuenta de la tienda: cambiá el estado a mano a `pagado`.

## 3 · Conectar la web con la planilla

En `floreria/js/data.js`, en `config`, pegá la URL del paso 1.4:

```js
sheetsUrl: 'https://script.google.com/macros/s/AKfy…/exec',
```

## 4 · Publicar en Netlify (sin GitHub)

1. Entrá a [app.netlify.com/drop](https://app.netlify.com/drop) (iniciá sesión).
2. Arrastrá la carpeta **`floreria`**.
3. En **Site configuration → Change site name** podés ponerle `florlatte` → `florlatte.netlify.app`.

Para actualizar la web más adelante: en el sitio, **Deploys** → arrastrá de nuevo la carpeta `floreria` al recuadro de "Drag and drop".

## 5 · Probar y abrir

1. Con el token de **prueba**, comprá algo con **otro email** distinto al de FlorLatte y pagá con una [tarjeta de prueba](https://www.mercadopago.com.uy/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards) (titular **APRO** = aprobado).
2. Revisá: hoja **Pedidos** con estado **pagado**, stock descontado y email "🌷 Nuevo pedido pagado".
3. Cargá el token de **producción** con **FlorLatte → Cargar token de Mercado Pago**. Listo: ya cobra de verdad. No hace falta tocar Netlify.
4. Borrá las filas de prueba de **Pedidos** y corregí el stock.

---

## Envíos por barrio (hoja "Envios")

Cada fila es una zona: `zona` (ej. Zona E), `barrios` (separados por coma), `precio` y `activo` (sí/no). El cliente elige su barrio en el checkout y se suma el precio de la zona; si la entrega es para el mismo día se suman $20 (`sameDayExtra` en `floreria/js/data.js` y en el bloque `TIENDA` del script). Para dejar de enviar a una zona, poné `no` en `activo`. Si un barrio no está en la lista, el cliente puede elegir **Retiro en el local** o escribir por WhatsApp.

## Varias fotos por producto

En la columna `foto` de Productos se pueden pegar varios links (separados por coma o uno por renglón, hasta 8). La primera es la de la tienda; al abrir el producto se ven todas en la galería.

## Todo editable

- **Todos los textos**: cada texto de la web (sale del diccionario de `floreria/js/i18n.js`) con columnas `texto nuevo`, `en inglés`, `en portugués`. Vacío = sin cambio; `(ocultar)` = no se muestra.
- **Secciones**: `mostrar` sí/no por sección (oculta también el link del menú).
- **Ajustes**: nombre, WhatsApp y su mensaje, Instagram, email, logo, colores (principal, acento, fondo), recargo opcional por entrega en el día (también lo usa el script al cobrar; 0 = sin recargo), cupón de bienvenida, y asunto, mensaje y firma del mail que recibe el cliente (`{pedido}` = número de pedido).
- **Cupones**: `código`, `tipo` (porcentaje / envío gratis), `valor` (ej. 10) y `activo`. Si la hoja tiene al menos un cupón activo aparece el casillero "Código de descuento". La web no publica los códigos: los consulta de a uno al script, que también los aplica al cobrar.
- **Newsletter**: se prende en Secciones. Cada email que se suscribe queda en la hoja `Newsletter` (sin repetidos). Si en Ajustes hay un cupón de bienvenida, la web lo ofrece (y aparece el pop-up de bienvenida); si no, solo agradece.
- **Reseñas**: `nombre`, `texto`, `producto` (opcional), `estrellas` (1 a 5) y `activo`. Se prende en Secciones y se muestra solo si hay alguna cargada. Viene vacía: cargar solo reseñas reales.
- **Significados**: la sección "Significado de las flores" (`flor`, `color`, `significado`, `activo`).
- **Papeles**: los papeles de "Arma tu ramo" (`papel`, `color` con nombre o código #, `activo`).

Al correr **Instalar o reparar hojas** sobre una planilla anterior se suman las hojas nuevas y las filas nuevas de Ajustes y Secciones; lo que ya estaba no se toca.

## Otras partes de la web que se editan desde la planilla

Las crea **FlorLatte → Instalar o reparar hojas** (si ya existen, no las toca). Para sacar algo, poné `no` en `activo`. Los cambios se ven al recargar la web.

- **Portada** (el banner): columna `dato` fija y `valor` editable: Foto, Frase chica, Título, Frase en cursiva, Texto, Aviso 1…N (la franja bordó de arriba) y Dato 1…N (las palabras grandes, "Grande / chico"). `*palabra*` se resalta; un aviso o dato vacío no se muestra.
- **Textos**: `dato` fijo y `valor` editable: dirección, ciudad, horario, link de Maps, cartel de entrega de la portada, frases de entrega y tarjeta en la ficha del producto, y los textos de Cuidados, Envío y entrega y Garantía. `automático` = lo calcula la web según la hora; vacío = no se muestra.
- **Preguntas**: preguntas frecuentes (`pregunta`, `respuesta`, `activo`).
- **Suscripciones**: `plan`, `frecuencia`, `precio` (por envío, se cobra el primero), `incluye` (separado por comas), `destacado` (sí en uno) y `activo`.
- **Arma tu ramo**: `flor`, `precio` (por tallo), `colores` (separados por coma: rojo, rosa, rosa claro, fucsia, magenta, blanco, crema, durazno, coral, naranja, amarillo, lila, violeta, celeste, azul, verde, bordo, o un código como #f4a6b8) y `activo`. La fila **Armado (papel y eucalipto)** es lo que se suma a cada ramo. Una flor nueva se dibuja como margarita (rosa, peonía, tulipán, girasol, lilium, hortensia, anémona, clavel y orquídea tienen su propio dibujo).
- **Tamaños**: `tamaño`, `detalle` (el textito de abajo) y `aumento %` sobre el precio del producto (0 = precio de la foto, 35 = 35 % más). El primero es el que viene marcado.
- **Extras**: los "Completá el regalo", con `extra` y `precio`.
- **Ocasiones**: `ocasion` y `foto` (opcional, link de Drive como en Productos; sin foto se usa un dibujo). En la hoja Productos, la columna `ocasiones` usa estos nombres.
- **Destacados**: los cartelitos de arriba (`titulo` y `texto`).

**Entregas coordinadas**: `coordinated: true` en `data.js`. No hay hora límite ni cuenta regresiva; el día se elige en el checkout y el horario es opcional (se coordina después por WhatsApp). "Instalar o reparar hojas" borra la fila "Hora límite" de Ajustes y apaga los textos de ejemplo que la nombraban.

Los precios se vuelven a calcular en el script con estas hojas: lo que se cobra siempre coincide con lo que se ve. Los textos que escribe la clienta se muestran tal cual en inglés y portugués (solo se traducen los de fábrica).

## Idiomas

La web tiene selector **ES / EN / PT** arriba a la derecha. Arranca en el idioma del navegador del visitante (si no es inglés ni portugués, en español). Las traducciones están en `floreria/js/i18n.js`: los productos del catálogo inicial ya están traducidos; un producto nuevo cargado en la planilla se muestra con el nombre en español en los tres idiomas, salvo que se agregue su traducción a ese archivo.

## El día a día

Está todo en el **Instructivo FlorLatte** (PDF): cargar, sacar y editar productos, fotos, stock y cómo leer la hoja Pedidos.

Estados de un pedido: **pagado** (Mercado Pago confirmó: preparar) · **esperando transferencia** (cuando llegue el comprobante, cambiarlo a mano a `pagado`; el stock ya quedó reservado) · **pago pendiente** (Abitab/RedPagos acreditándose; pasa solo a pagado) · **pago rechazado** o **pendiente de pago** (no se cobró nada) · **devuelto / en disputa** (llega un aviso por email; revisar stock).

### Límites y cosas a saber

- Gmail gratuito: hasta 100 emails por día (unas 50 compras diarias).
- Un mismo email puede hacer hasta 8 pedidos cada 10 minutos (freno contra abusos).
- Precios de tamaños, extras, envíos y cupones: están en `floreria/js/data.js` **y** en el bloque `TIENDA` del script. Si cambian, hay que cambiarlos en los dos lugares.
- Suscripciones: se cobra el primer envío; el cobro automático mensual no está incluido.
- Las reseñas de la web son de ejemplo: reemplazarlas o sacarlas en `floreria/js/data.js`.
