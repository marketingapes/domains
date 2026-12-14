// Offline browser check for lawfirmmarketingapes.com/live-demo/ at 390, 768 and 1440 px.
// Every request is intercepted; the demo sign-up POST is answered locally and never reaches Make.
// SHOTS=dir saves a screenshot of screen 1 and of each later screen at every width.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..', 'lfma');
const origin = 'http://localhost:9879';
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, {recursive:true});
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM, args:['--no-sandbox']});
  try {
    for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]]) {
      const ctx = await browser.newContext({viewport:{width, height}, reducedMotion:'reduce'});
      const page = await ctx.newPage(), sent = [], errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await ctx.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url());
        if (req.method() === 'POST') {
          assert.equal(url.hostname, 'hook.us2.make.com');
          assert.equal(url.pathname, '/2mvwbgxa755d9vvbkfhdcin9nrstepk4');
          sent.push(JSON.parse(req.postData()));
          return route.fulfill({status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:'{"ok":true}'});
        }
        if (url.origin !== origin) return route.abort();
        const local = path.resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
        assert.ok(local.startsWith(root + path.sep));
        try { return await route.fulfill({path:local}); } catch { return route.fulfill({status:404, body:''}); }
      });
      await page.goto(origin + '/live-demo/?sid=cw1214&subid=t1-demo&fbclid=abc');
      // Screen 1: headline, proof and the sign-up button all inside the first window.
      for (const sel of ['#h1', '.proof', '#go']) {
        const b = await page.locator(sel).boundingBox();
        assert.ok(b && b.y >= 0 && b.y + b.height <= height, `${sel} inside first screen at ${width}px`);
      }
      const docW = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(docW <= width, `no sideways scroll at ${width}px`);
      if (shots) await page.screenshot({path:path.join(shots, `live-demo-${width}-s0.png`)});
      // Later screens: each one fits and has its button back to screen 1. Sofia call screen stays hidden.
      assert.equal(await page.locator('#sCall').isVisible(), false);
      for (const id of ['s1', 's2', 's3', 's4']) {
        await page.locator('#' + id).scrollIntoViewIfNeeded();
        await page.evaluate(i => document.getElementById(i).scrollIntoView(), id);
        await page.waitForTimeout(150);
        if (shots) await page.screenshot({path:path.join(shots, `live-demo-${width}-${id}.png`)});
        assert.ok(await page.locator('#' + id + ' [data-top]').count() >= 1);
      }
      const tall = await page.evaluate(([ids, H]) => ids.map(i => [i, document.getElementById(i).offsetHeight]).filter(x => x[1] > H + 2), [['s0','s1','s2','s3','s4'], height]);
      console.log(`heights over ${height} at ${width}px:`, JSON.stringify(tall));
      assert.deepEqual(tall, [], `every screen fits one window at ${width}px`);
      // One conversion: sign up, payload tagged demo_signup, attribution carried, thank-you shown.
      await page.evaluate(() => document.getElementById('s0').scrollIntoView());
      await page.locator('#name').fill('Offline Test');
      await page.locator('#firm').fill('Offline Test Firm');
      await page.locator('#email').fill('offline@example.invalid');
      await page.locator('#case_type').selectOption('Car accident');
      await page.locator('#consent').check();
      await page.locator('#go').click();
      await page.locator('#done.on').waitFor();
      assert.equal(sent.length, 1);
      assert.equal(sent[0].source, 'demo_signup');
      assert.equal(sent[0].campaign_id, 'LFMA-DEMO-20261216');
      assert.equal(sent[0].sid, 'cw1214');
      assert.equal(sent[0].fbclid, 'abc');
      assert.match(sent[0].message, /Wednesday live demo sign-up/);
      const dl = await page.evaluate(() => (window.dataLayer || []).filter(e => e.event === 'generate_lead').length);
      assert.equal(dl, 1);
      if (shots) await page.screenshot({path:path.join(shots, `live-demo-${width}-thanks.png`)});
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`ok live-demo ${width}px`);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
