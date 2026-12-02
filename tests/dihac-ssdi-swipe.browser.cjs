// Offline regression for doihaveaclaim.ai/ssdi/ (swipe page). Every request is intercepted; never posts a real lead.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..', 'dihac');
const origin = 'http://localhost:9877';
const standard = ['48 to 64', 'Yes', 'Yes', 'No', 'No'];
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM, args:['--no-sandbox']});
  let passed = 0;
  try {
    for (const width of [390, 1280]) {
      const ctx = await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      const page = await ctx.newPage(), sent = [], errors = [], tf = [];
      page.on('pageerror', e => errors.push(String(e)));
      await ctx.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url());
        if (req.method() === 'POST') {
          assert.equal(url.hostname, 'hook.us2.make.com');
          sent.push(JSON.parse(new URLSearchParams(req.postData()).get('payload')));
          return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'received',receipt_id:'BTLK-0000000000',mode:'test'})});
        }
        if (url.hostname === 'api.trustedform.com') tf.push(url.pathname);
        if (url.origin !== origin) return route.abort();
        const local = path.resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
        assert.ok(local.startsWith(root + path.sep));
        try { return await route.fulfill({path:local}); } catch { return route.fulfill({status:404,body:''}); }
      });

      // 1. First screen is the check; learn-more screens follow; no sticky/fixed CTA.
      await page.goto(origin + '/ssdi/?utm_source=facebook&fbclid=abc');
      const screens = await page.$$eval('.card', c => c.map(x => x.dataset.screen));
      assert.deepEqual(screens, ['check', 'what', 'who', 'why', 'next']);
      assert.equal(await page.locator('#quizCard').isVisible(), true);
      assert.equal(await page.$$eval('.btn', bs => bs.filter(b => getComputedStyle(b).position === 'fixed').length), 0);
      assert.ok(await page.evaluate(() => window.dataLayer.some(e => e.event === 'ee_screen_view' && e.screen === 'check')));

      // TrustedForm loads from the page itself (DIHAC Tag Manager does not load it).
      await page.waitForFunction(() => document.querySelector('script[src*="api.trustedform.com/trustedform.js"]'));
      assert.ok(tf.includes('/trustedform.js'));

      // 2. Next goes to the next screen; the CTA comes back to the check.
      await page.locator('#check [data-next]').click();
      await page.waitForFunction(() => document.querySelector('[data-screen=what]').getBoundingClientRect().top < 5);
      await page.locator('[data-screen=what] [data-go=check]').click();
      await page.waitForFunction(() => Math.abs(document.getElementById('check').getBoundingClientRect().top) < 5);

      // 3. Qualified path posts the GLASSMAN-SSDI-002 contract and lands on the DIHAC thank-you.
      await page.getByLabel('Your state', {exact:true}).selectOption('MA');
      for (const a of standard) await page.locator('#qBody').getByRole('button', {name:new RegExp('^' + a + '(?:$| )')}).click();
      assert.equal(await page.locator('#contactWrap').isVisible(), true);
      assert.match(await page.locator('#disclosure').innerText(), /you agree Marketing Apes and Jeffrey Glassman Injury Lawyers may call or text you/);
      for (const [id, v] of Object.entries({first_name:'Offline',last_name:'Test',email:'offline@example.invalid',phone:'2025550100'})) await page.locator('#' + id).fill(v);
      await Promise.all([page.waitForURL(/\/ssdi\/thank-you\/\?test=1$/), page.locator('#submitBtn').click()]);
      assert.equal(sent.length, 1);
      const p = sent[0];
      assert.equal(p.campaign_id, 'GLASSMAN-SSDI-002');
      assert.equal(p.tenant_id, 'glassman');
      assert.equal(p.page_id, 'dihac-ssdi-swipe');
      assert.equal(p.request_type, 'quiz_submission');
      assert.equal(p.screening.web_outcome, 'QUALIFIED');
      assert.equal(p.test.synthetic, true);
      assert.equal(p.attribution.utm_source, 'facebook');
      assert.equal(p.attribution.source_site, 'localhost');
      // Off the production host: no Tag Manager, and a test lead never fires the conversion.
      assert.equal(await page.evaluate(() => (window.dataLayer || []).filter(e => e.event === 'generate_lead').length), 0);
      assert.deepEqual(errors, []);
      await ctx.close();
      passed++;
    }
  } finally { await browser.close(); }
  console.log(`dihac-ssdi-swipe: ${passed}/2 viewports passed`);
})().catch(e => { console.error(e); process.exit(1); });
