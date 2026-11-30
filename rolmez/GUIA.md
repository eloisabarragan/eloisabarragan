# Rolmez · Guía de puesta en marcha

La tienda tiene dos partes:

| Parte | Qué es | Dónde vive |
|---|---|---|
| **La planilla** | Productos, precios, textos, colores, envíos, cupones y pedidos | Google Sheets de la clienta |
| **La web** | Lo que ven los clientes (esta carpeta) | Cualquier hosting de archivos (Netlify, GitHub Pages, Hostinger…) |

Mientras no se conecten, la web funciona en **modo demo** con productos de ejemplo y no guarda pedidos.

---

## 1. Crear la planilla (5 minutos)

Hacerlo **con la cuenta de Google de la clienta**, para que la planilla y los pedidos sean suyos.

1. Entrar a [sheets.new](https://sheets.new) y ponerle nombre, por ejemplo `Rolmez · Tienda`.
2. Menú **Extensiones → Apps Script**.
3. Borrar lo que aparece y pegar **todo** el contenido de [`apps-script/Codigo.gs`](apps-script/Codigo.gs). Guardar (💾).
4. Volver a la planilla y recargar la página. Aparece un menú nuevo: **🛍️ Rolmez**.
5. **🛍️ Rolmez → 1 · Instalar / reparar hojas**. Google pide permiso la primera vez: *Revisar permisos → elegir la cuenta → Configuración avanzada → Ir a (proyecto) → Permitir*.

Se crean todas las hojas ya cargadas con contenido de ejemplo.

## 2. Publicar el motor de la tienda

1. En el editor de Apps Script: **Implementar → Nueva implementación**.
2. Tipo (⚙️): **Aplicación web**.
3. *Ejecutar como*: **Yo**. *Quién tiene acceso*: **Cualquier persona**.
4. **Implementar** y copiar la *URL de la aplicación web* (termina en `/exec`). También se puede ver después en **🛍️ Rolmez → 3 · Ver enlace para la web**.

> La planilla **no** hay que compartirla ni publicarla: queda privada. La web solo recibe el catálogo; los pedidos y los datos bancarios nunca quedan expuestos.

## 3. Conectar la web

1. Abrir [`js/config.js`](js/config.js) y pegar el enlace:
   ```js
   window.ROLMEZ_CONFIG = {
     API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec'
   };
   ```
2. Subir la carpeta `rolmez/` completa al hosting (en Netlify alcanza con arrastrarla a [app.netlify.com/drop](https://app.netlify.com/drop)).
3. En la hoja **Configuración**, completar `url_tienda` con la dirección final de la web (ej. `https://rolmez.uy`).

## 4. Medios de pago

Todo se configura en la hoja **Configuración**, sección *MEDIOS DE PAGO*.

**Transferencia** — completar `transferencia_banco`, `transferencia_tipo_cuenta`, `transferencia_cuenta` y `transferencia_titular` (hoy dicen "COMPLETAR"). Estos datos solo se le muestran a quien termina un pedido. `transferencia_descuento` es el % de descuento (0 = sin descuento).

**Efectivo** — `efectivo_activo = SI`. En la hoja **Envíos**, la columna *Permite efectivo* define con qué entregas se puede pagar así.

**Mercado Pago**
1. Entrar a [mercadopago.com.uy/developers/panel/app](https://www.mercadopago.com.uy/developers/panel/app), crear una aplicación (tipo *Checkout Pro*) y copiar el **Access Token de producción** (empieza con `APP_USR-`).
2. En la planilla: **🛍️ Rolmez → 2 · Conectar Mercado Pago** y pegarlo. Se guarda de forma privada: no queda escrito en ninguna celda.
3. Verificar que `mercadopago_activo = SI`.

Desde ese momento la opción aparece en la web. Cuando el pago se aprueba, el pedido pasa solo a **Aprobado / Confirmado** y llega un email. Para probar sin plata real se puede pegar primero un token de prueba (`TEST-…`).

## 5. Uso diario

| Quiero… | Hoja |
|---|---|
| Agregar, editar u ocultar productos, precios, ofertas, stock | **Productos** |
| Cambiar categorías y sus fotos | **Categorías** |
| Cambiar los banners del inicio | **Banners** |
| Cambiar costos y zonas de envío | **Envíos** |
| Crear códigos de descuento | **Cupones** |
| Cambiar textos, colores, tipografías, WhatsApp, redes | **Configuración** |
| Preguntas frecuentes, opiniones, páginas de texto | **Preguntas**, **Opiniones**, **Páginas** |
| Ver los pedidos y cambiarles el estado | **Pedidos** (se completa sola) |
| Ver quién se suscribió | **Suscriptores** (se completa sola) |

- Los cambios se ven en la web al recargar la página.
- Cada encabezado tiene una **nota** (pasar el mouse) que explica qué va en esa columna.
- **Fotos:** subirlas a Google Drive, *Compartir → Cualquier persona con el enlace*, y pegar ese enlace en la columna *Imágenes*. Formato ideal: vertical 4:5 (ej. 1200 × 1500 px). Varias fotos: una por línea (Alt + Enter).
- **Ofertas:** completar *Precio oferta*. El producto aparece solo en *Sale* con el precio anterior tachado.
- **Stock:** con número se descuenta solo en cada pedido y en 0 muestra "Agotado". Vacío = sin límite.
- Cada pedido nuevo llega por email a la clienta (`email_avisos`) y al cliente.

## 6. Si se actualiza el código

Si se cambia `Codigo.gs`: pegarlo de nuevo en Apps Script y luego **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar** (así el enlace no cambia).

---

### Para desarrollo

```
rolmez/
├─ index.html · css/ · js/app.js      la web (HTML/CSS/JS sin dependencias ni build)
├─ js/core.js                         cálculo de pedidos, cupones y catálogo (compartido web ↔ Apps Script)
├─ js/config.js                       API_URL
├─ apps-script/Codigo.gs              GENERADO: lo que se pega en Apps Script
├─ apps-script/src/principal.gs       fuente del motor (API, pedidos, Mercado Pago, emails, menú)
└─ tools/seed.js                      contenido inicial de las hojas y del modo demo
```

Después de tocar `tools/seed.js`, `js/core.js` o `apps-script/src/principal.gs`:

```bash
node tools/build.js
```

Los precios, descuentos, stock y envíos **siempre se recalculan en la planilla** al recibir el pedido; lo que manda el navegador no se usa para cobrar.
