// Serve o build em /jogos/__SLUG__/ com a CSP real do portal e joga no
// computador (teclado e mouse) e no celular (toque). Falha com erro de JS,
// HTTP >= 400 ou violação de CSP. Acrescente as verificações próprias do jogo.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const prefix = '/jogos/__SLUG__/';
const nginx = readFileSync(
  process.env.GAME_TEST_NGINX_CONFIG || path.resolve('../../../jogos-da-quinta-serie/nginx.conf'),
  'utf8',
);
const csp = nginx.match(/add_header Content-Security-Policy "([^"]+)"/)[1];
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.md': 'text/plain', '.txt': 'text/plain',
};
const server = createServer((req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!name.startsWith(prefix) || name.includes('..')) throw new Error('Invalid path');
    const file = path.resolve('web', name.slice(prefix.length) || 'index.html');
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Security-Policy': csp });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});

(async () => {
  const { LOCALES } = await import(pathToFileURL(path.resolve('src/locales.js')).href);
  mkdirSync('.cache', { recursive: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}${prefix}`;
  const browser = await chromium.launch({ channel: process.env.GAME_TEST_CHANNEL || 'chrome' });
  try {
    for (const mobile of [false, true]) {
      const tag = mobile ? 'mobile' : 'desktop';
      const page = await browser.newPage(
        mobile
          ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, locale: 'pt-BR' }
          : { viewport: { width: 1440, height: 900 }, locale: 'pt-BR' },
      );
      const errors = [];
      await page.addInitScript(() =>
        document.addEventListener('securitypolicyviolation', (e) =>
          console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`)),
      );
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
      page.on('response', (res) => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });

      await page.goto(base);
      await page.locator('[data-action=start]').waitFor();
      assert.ok((await page.locator('.developer-credit').innerText()).trim().length > 0);
      assert.equal(await page.evaluate(() => typeof window.__game), 'undefined');
      await page.screenshot({ path: `.cache/build-${tag}-menu.png` });

      // Idioma: troca na hora, fica salvo e respeita ?lang=.
      for (const lang of ['en', 'es']) {
        await page.locator(`[data-lang=${lang}]`).click();
        assert.equal(await page.locator('html').getAttribute('lang'), lang);
        assert.equal((await page.locator('[data-action=start]').innerText()).trim(), LOCALES[lang]['menu.start']);
        await page.screenshot({ path: `.cache/build-${tag}-menu-${lang}.png` });
      }
      await page.reload();
      await page.locator('[data-action=start]').waitFor();
      assert.equal(await page.locator('[data-lang=es]').getAttribute('aria-pressed'), 'true');
      await page.goto(`${base}?lang=en`);
      await page.locator('[data-action=start]').waitFor();
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      await page.locator('[data-lang=pt]').click();
      assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');

      // Partida: começar, jogar um pouco, pausar, trocar o idioma pausado, continuar.
      await page.locator('[data-action=start]').click();
      assert.ok(await page.locator('#menu').isHidden());
      const box = await page.locator('canvas').boundingBox();
      if (mobile) {
        await page.touchscreen.tap(box.x + box.width * 0.8, box.y + box.height * 0.5);
      } else {
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(500);
        await page.keyboard.up('ArrowRight');
      }
      await page.waitForTimeout(500);
      await page.screenshot({ path: `.cache/build-${tag}-play.png` });

      await page.locator('#pause').click();
      assert.equal((await page.locator('#menu-title').innerText()).trim(), LOCALES.pt['pause.title']);
      await page.locator('[data-lang=en]').click();
      assert.equal((await page.locator('#menu-title').innerText()).trim(), LOCALES.en['pause.title']);
      await page.locator('[data-lang=pt]').click();
      await page.locator('[data-action=resume]').click();
      assert.ok(await page.locator('#menu').isHidden());

      // Sair para o menu e encontrar "Continuar", também depois de recarregar.
      await page.locator('#pause').click();
      await page.locator('[data-action=quit]').click();
      await page.locator('[data-action=continue]').waitFor();
      await page.reload();
      await page.locator('[data-action=continue]').waitFor();

      if (mobile) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(300);
        assert.ok(await page.locator('.rotate-hint').isVisible());
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await page.screenshot({ path: '.cache/build-portrait.png' });
      }
      assert.deepEqual(errors, []);
      console.log(`Build em ${prefix} com a CSP real, ${mobile ? 'toque' : 'mouse e teclado'}: OK`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
