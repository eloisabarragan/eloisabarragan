const { chromium } = require('playwright');
const fs = require('fs');
const T = process.env.PRUEBAS_DIR || __dirname + '/salida/';
const OUT = process.env.CAPTURAS_DIR || __dirname + '/salida/';
const BASE = process.env.WP_URL || 'http://localhost:8080';
const PAGE = BASE + '/wp-admin/edit.php?post_type=product&page=arosa-importar';
async function login(page, u, p) {
  await page.goto(BASE + '/wp-login.php');
  await page.fill('#user_login', u); await page.fill('#user_pass', p);
  await Promise.all([page.waitForNavigation(), page.click('#wp-submit')]);
}
(async () => {
  const browser = await chromium.launch();
  const log = (...a) => console.log(...a);
  // --- Permisos: cliente ---
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await login(page, 'cliente', 'cliente');
    const r = await page.goto(PAGE);
    log('cliente → página:', r.status(), (await page.textContent('body')).slice(0, 120).replace(/\s+/g, ' '));
    const aj = await page.request.post(BASE + '/wp-admin/admin-ajax.php', { form: { action: 'arosa_import_run', token: 'x', offset: '0', nonce: 'x' } });
    log('cliente → ajax:', aj.status(), (await aj.text()).slice(0, 120));
    const tpl = await page.request.get(BASE + '/wp-admin/admin-post.php?action=arosa_import_template');
    log('cliente → plantilla:', tpl.status());
    await ctx.close();
  }
  // --- Gestor de la tienda ---
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await login(page, 'gestor', 'gestor');
  await page.goto(PAGE);
  log('menú visible:', await page.locator('#menu-posts-product a', { hasText: 'Importar productos' }).count());
  await page.screenshot({ path: OUT + '01-pantalla.png', fullPage: true });

  // Descargar plantilla
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Descargar plantilla Excel')]);
  await dl.saveAs(OUT + 'plantilla-descargada.xlsx');
  log('plantilla:', dl.suggestedFilename());

  // Archivo inválido → mensaje
  await page.setInputFiles('#arosa-imp-file', T + 'falso.xlsx');
  await page.click('[data-arosa-analyze]');
  await page.waitForSelector('[data-arosa-msg]:not([hidden])');
  log('archivo falso:', await page.textContent('[data-arosa-msg]'));
  await page.setInputFiles('#arosa-imp-file', { name: 'productos.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b') });
  log('csv (front):', await page.textContent('[data-arosa-msg]'), 'botón deshabilitado:', await page.isDisabled('[data-arosa-analyze]'));

  // Planilla real
  await page.setInputFiles('#arosa-imp-file', T + 'prueba1.xlsx');
  await page.click('[data-arosa-analyze]');
  await page.waitForSelector('[data-arosa-preview]:not([hidden])');
  log('stats:', (await page.textContent('[data-arosa-stats]')).replace(/\s+/g, ' '));
  log('botón:', await page.textContent('[data-arosa-run]'));
  await page.screenshot({ path: OUT + '02-vista-previa.png', fullPage: true });
  await page.click('[data-filter="error"]');
  await page.screenshot({ path: OUT + '03-errores.png', fullPage: false });
  await page.click('[data-filter="all"]');

  // Informe de errores desde la vista previa
  const [rep] = await Promise.all([page.waitForEvent('download'), page.click('[data-arosa-report]')]);
  await rep.saveAs(OUT + 'informe-previa.xlsx');

  // Escenario A: sin confirmar actualizaciones → solo nuevos
  page.once('dialog', d => { log('diálogo A:', d.message().replace(/\n+/g, ' | ')); d.accept(); });
  await page.click('[data-arosa-run]');
  await page.waitForSelector('[data-arosa-result]:not([hidden])', { timeout: 120000 });
  log('resultado A:', (await page.textContent('[data-arosa-result] .arosa-imp__stats')).replace(/\s+/g, ' '));
  // Escenario B: misma planilla, confirmando actualizaciones
  await page.setInputFiles('#arosa-imp-file', T + 'prueba1.xlsx');
  await page.click('[data-arosa-analyze]');
  await page.waitForSelector('[data-arosa-preview]:not([hidden])');
  log('stats B:', (await page.textContent('[data-arosa-stats]')).replace(/\s+/g, ' '));
  await page.check('[data-arosa-updates]');
  log('botón tras confirmar:', await page.textContent('[data-arosa-run]'));
  page.once('dialog', d => { log('diálogo:', d.message().replace(/\n+/g, ' | ')); d.accept(); });
  await page.click('[data-arosa-run]');
  await page.waitForSelector('[data-arosa-result]:not([hidden])', { timeout: 120000 });
  log('resultado:', (await page.textContent('[data-arosa-result]')).replace(/\s+/g, ' ').slice(0, 300));
  await page.screenshot({ path: OUT + '04-resultado.png', fullPage: true });
  const [rep2] = await Promise.all([page.waitForEvent('download'), page.click('[data-arosa-result] >> text=Descargar informe')]);
  await rep2.saveAs(OUT + 'informe-final.xlsx');

  // Fotos
  await page.click('[data-goto-photos]');
  const fotos = fs.readdirSync(T + 'fotos').map(f => T + 'fotos/' + f);
  await page.setInputFiles('#arosa-photos', fotos);
  await page.waitForSelector('[data-arosa-photo-preview]:not([hidden])');
  log('fotos stats:', (await page.textContent('[data-arosa-photo-stats]')).replace(/\s+/g, ' '));
  log('fotos botón:', await page.textContent('[data-arosa-photo-run]'));
  await page.screenshot({ path: OUT + '05-fotos-previa.png', fullPage: true });
  await page.click('[data-arosa-photo-run]');
  await page.waitForSelector('[data-arosa-photo-msg]:not([hidden])', { timeout: 120000 });
  log('fotos resultado:', await page.textContent('[data-arosa-photo-msg]'));
  const rows = await page.$$eval('[data-arosa-photo-rows] tr', trs => trs.map(t => t.innerText.replace(/\s+/g, ' ')));
  rows.forEach(r => log('   ', r));
  await page.screenshot({ path: OUT + '06-fotos-resultado.png', fullPage: true });

  // Segunda subida de COL-COR.jpg → reemplazo requiere confirmación
  await page.click('[data-arosa-photo-cancel]');
  await page.setInputFiles('#arosa-photos', [T + 'fotos/COL-COR.jpg']);
  await page.waitForSelector('[data-arosa-photo-preview]:not([hidden])');
  log('reemplazo: botón deshabilitado sin confirmar:', await page.isDisabled('[data-arosa-photo-run]'), '|', await page.textContent('[data-arosa-replace-text]'));

  // Front de la tienda sigue funcionando
  const front = await page.goto(BASE + '/?post_type=product&p=' + '');
  const shop = await page.goto(BASE + '/?s=collar&post_type=product');
  log('tienda (búsqueda):', shop.status());
  await page.screenshot({ path: OUT + '07-tienda.png' });
  log('errores JS:', errors.length ? errors : 'ninguno');
  await browser.close();
})().catch(e => { console.error('FALLO', e); process.exit(1); });
