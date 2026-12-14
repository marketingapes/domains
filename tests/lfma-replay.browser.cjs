// Offline browser check for lawfirmmarketingapes.com/replay/ at 390, 768 and 1440 px.
// Every request is intercepted. Pass 1 runs the shipped config (no video yet, checkout off).
// Pass 2 swaps in a test config (video on, checkout on) and fakes the video clock, so play,
// progress, the offer moment, chapters and the checkout click are all checked without a codec.
// SHOTS=dir saves screenshots of every screen at every width.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..', 'lfma');
const origin = 'http://localhost:9881';
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, {recursive:true});
const testCfg = fs.readFileSync(path.join(root, 'replay', 'config.js'), 'utf8')
  .replace('"videoUrl": null', '"videoUrl": "/assets/test-replay.mp4"')
  .replace('"chapters": [null, null, null]', '"chapters": [10, 300, 700]')
  .replace('"offerAt": null', '"offerAt": 600')
  .replace('"checkoutEnabled": false', '"checkoutEnabled": true');
assert.match(testCfg, /"checkoutEnabled": true/);

async function open(browser, width, height, live) {
  const ctx = await browser.newContext({viewport:{width, height}, reducedMotion:'reduce'});
  const page = await ctx.newPage(), errors = [], outside = [];
  page.on('pageerror', e => errors.push(String(e)));
  await ctx.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    assert.notEqual(req.method(), 'POST', 'the replay page posts nothing');
    if (url.origin !== origin) { outside.push(url.href); return route.abort(); }
    if (live && url.pathname === '/replay/config.js') return route.fulfill({contentType:'application/javascript', body:testCfg});
    if (url.pathname.endsWith('.mp4')) return route.fulfill({status:204, body:''});
    const local = path.resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
    assert.ok(local.startsWith(root + path.sep));
    try { return await route.fulfill({path:local}); } catch { return route.fulfill({status:404, body:''}); }
  });
  await page.goto(origin + '/replay/?utm_source=gmass&utm_campaign=replay&fbclid=abc');
  return {ctx, page, errors, outside};
}
const events = (page, name) => page.evaluate(n => (window.dataLayer || []).filter(e => e.event === n), name);

(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM, args:['--no-sandbox']});
  try {
    for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]]) {
      // Pass 1: shipped config.
      let {ctx, page, errors} = await open(browser, width, height, false);
      for (const sel of ['#h1', '.proof', '.vid', '#liveLink']) {
        const b = await page.locator(sel).boundingBox();
        assert.ok(b && b.y >= 0 && b.y + b.height <= height, `${sel} inside first screen at ${width}px`);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `no sideways scroll at ${width}px`);
      assert.equal(await page.locator('#poster').isDisabled(), true);
      assert.match(await page.locator('#posterSoon').innerText(), /Wednesday, December 16/);
      assert.equal(await page.locator('#sCall').isVisible(), false);
      assert.equal(await page.locator('#offerLine').isVisible(), false);
      assert.ok(await page.evaluate(() => window.eeClick && window.eeClick.fields().ee_id), 'first-party visitor id set');
      if (shots) await page.screenshot({path:path.join(shots, `replay-${width}-s0.png`)});
      for (const id of ['s1', 's3']) {
        await page.evaluate(i => document.getElementById(i).scrollIntoView(), id);
        await page.waitForTimeout(150);
        if (shots) await page.screenshot({path:path.join(shots, `replay-${width}-${id}.png`)});
      }
      const tall = await page.evaluate(([ids, H]) => ids.map(i => [i, document.getElementById(i).offsetHeight]).filter(x => x[1] > H + 2), [['s0','s1','s3'], height]);
      console.log(`heights over ${height} at ${width}px:`, JSON.stringify(tall));
      assert.deepEqual(tall, [], `every screen fits one window at ${width}px`);
      // aria-disabled reads as not enabled to Playwright, so force the click a visitor could still make.
      await page.locator('#pay').click({force:true});
      assert.equal((await events(page, 'checkout_blocked')).length, 1);
      assert.equal((await events(page, 'begin_checkout')).length, 0);
      assert.equal(new URL(page.url()).pathname, '/replay/');
      assert.deepEqual(errors, []);
      await ctx.close();

      // Pass 2: video and checkout switched on in a test copy of the config.
      let outside;
      ({ctx, page, errors, outside} = await open(browser, width, height, true));
      await page.evaluate(() => {
        const v = document.getElementById('vid'); let t = 0;
        Object.defineProperty(v, 'duration', {get: () => 1000});
        Object.defineProperty(v, 'currentTime', {get: () => t, set: x => { t = x; }});
        v.play = () => { v.dispatchEvent(new Event('play')); return Promise.resolve(); };
        window.__tick = x => { t = x; v.dispatchEvent(new Event('timeupdate')); };
      });
      await page.locator('#poster').click();
      assert.equal(await page.locator('#vid').isVisible(), true);
      assert.equal((await events(page, 'replay_play')).length, 1);
      for (const x of [260, 510, 590]) await page.evaluate(x => window.__tick(x), x);
      assert.equal(await page.locator('#offerLine').isVisible(), false, 'offer waits for the offer moment');
      for (const x of [610, 760, 910]) await page.evaluate(x => window.__tick(x), x);
      assert.deepEqual((await events(page, 'replay_progress')).map(e => e.percent), [25, 50, 75, 90]);
      assert.equal(await page.locator('#offerLine').isVisible(), true);
      assert.equal((await events(page, 'replay_offer_shown')).length, 1);
      await page.evaluate(() => document.getElementById('vid').dispatchEvent(new Event('ended')));
      assert.equal((await events(page, 'replay_complete')).length, 1);
      assert.equal((await events(page, 'replay_offer_shown')).length, 1, 'offer shown once');
      await page.evaluate(() => document.getElementById('s1').scrollIntoView());
      assert.equal(await page.locator('#chapters time').nth(1).innerText(), '5:00');
      await page.locator('#chapters button').nth(1).click();
      const ch = await events(page, 'replay_chapter');
      assert.equal(ch.length, 1); assert.equal(ch[0].at, 300);
      assert.equal(await page.evaluate(() => document.getElementById('vid').currentTime), 300);
      await page.evaluate(() => document.getElementById('s3').scrollIntoView());
      const QB = /^https:\/\/connect\.intuit\.com\/portal\/app\/CommerceNetwork\/view\/scs-v1-/;
      assert.match(await page.locator('#pay').getAttribute('href'), QB);
      await Promise.all([page.waitForEvent('popup'), page.locator('#pay').click()]);
      await page.waitForTimeout(300);
      assert.ok(outside.some(u => QB.test(u)), 'pay opens the QuickBooks page (request stopped offline)');
      const bc = await events(page, 'begin_checkout');
      assert.equal(bc.length, 1); assert.equal(bc[0].value, 2500); assert.equal(bc[0].currency, 'USD');
      assert.ok(bc[0].ee_id, 'checkout click carries the first-party visitor id');
      if (shots) { await page.evaluate(() => document.getElementById('s0').scrollIntoView()); await page.waitForTimeout(150); await page.screenshot({path:path.join(shots, `replay-${width}-offer.png`)}); }
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`ok replay ${width}px`);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
