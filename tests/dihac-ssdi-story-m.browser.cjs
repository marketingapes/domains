// Offline regression for doihaveaclaim.ai/ssdi/m/ (full-screen story page). Every request is intercepted; never posts a real lead.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..', 'dihac');
const origin = 'http://localhost:9879';
const keys = ['state', 'age', 'stopped_work_5yr', 'doctor', 'benefits', 'lawyer'];
const qualifies = ['48 to 64', 'Yes', 'Yes', 'No', 'No'];
const notAFit = ['Under 48', 'Yes', 'Yes', 'No', 'No'];
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM, args:['--no-sandbox']});
  let passed = 0;
  try {
    for (const [width, height] of [[320, 568], [360, 640], [390, 844], [430, 932], [1280, 800]]) {
      const ctx = await browser.newContext({viewport:{width, height}, reducedMotion:'reduce', hasTouch:width < 500});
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
      const show = id => page.evaluate(i => document.getElementById(i).scrollIntoView({behavior:'instant', block:'start'}), id);
      // Every visible screen is exactly one viewport tall and its content fits without inner scrolling.
      const fits = async () => {
        const bad = await page.evaluate(() => { const f = document.getElementById('feed').getBoundingClientRect();
          return [...document.querySelectorAll('.panel')].filter(p => !p.hidden).map(p => ({id:p.id, h:Math.round(p.getBoundingClientRect().height), fh:Math.round(f.height), over:p.scrollHeight - p.clientHeight}))
            .filter(p => p.h !== p.fh || p.over > 1); });
        assert.deepEqual(bad, [], `${width}x${height} screens that do not fit`);
      };
      const answer = async list => {
        await show('q-state'); await page.getByLabel('Your state', {exact:true}).selectOption('MA');
        for (let i = 0; i < list.length; i++) {
          await page.waitForFunction(k => !document.getElementById('q-' + k).hidden, keys[i + 1]);
          await page.locator('#q-' + keys[i + 1]).getByRole('button', {name:new RegExp('^' + list[i] + '$')}).click();
        }
      };
      const fill = async () => { for (const [id, v] of Object.entries({first_name:'Offline', last_name:'Test', email:'offline@example.invalid', phone:'2025550100'})) await page.locator('#' + id).fill(v); };

      // 1. Story first, questions locked until answered in order, TrustedForm loads, no fixed element except header and the dock.
      await page.goto(origin + '/ssdi/m/?utm_source=facebook&fbclid=abc');
      assert.deepEqual(await page.$$eval('.panel:not([hidden])', p => p.map(x => x.dataset.screen)), ['hook', 'what', 'who', 'why', 'next', 'q1']);
      assert.equal(await page.locator('#result').isHidden(), true);
      assert.doesNotMatch(await page.locator('main').innerText(), /Glassman|ATTORNEY ADVERTISING/i);
      assert.equal(await page.locator('#feed').evaluate(f => getComputedStyle(f).scrollSnapType), 'y mandatory');
      await page.waitForFunction(() => document.querySelector('script[src*="api.trustedform.com/trustedform.js"]'));
      assert.ok(tf.includes('/trustedform.js'));
      await fits();
      for (const id of ['hook', 'what', 'who', 'why', 'next', 'q-state']) { await show(id); await fits(); }
      await show('hook'); await page.waitForFunction(() => /1\/5/.test(document.getElementById('stepLabel').textContent));
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => Math.abs(document.querySelector('#what').getBoundingClientRect().top - document.getElementById('feed').getBoundingClientRect().top) < 5);
      await page.waitForFunction(() => /2\/5/.test(document.getElementById('stepLabel').textContent));
      assert.equal(await page.locator('#dock').getAttribute('inert'), null);
      await page.locator('#dockBtn').click();
      await page.waitForFunction(() => Math.abs(document.getElementById('q-state').getBoundingClientRect().top - document.getElementById('feed').getBoundingClientRect().top) < 5);

      // 2. Not a fit: Google search first; optional form submits to DoIHaveAClaim.ai (DIHAC-CLAIM-001), never to the firm.
      await answer(notAFit);
      await show('result');
      assert.match(await page.locator('#resultBody a.btn').getAttribute('href'), /^https:\/\/www\.google\.com\/search\?q=social\+security\+disability\+lawyer\+near\+me$/);
      assert.equal(await page.locator('#contact').isVisible(), true);
      await fits(); await show('contact'); await fits();
      assert.match(await page.locator('#disclosure').innerText(), /you agree DoIHaveAClaim\.ai \(Marketing Apes\) may call or text you about firms taking claims like yours/);
      assert.doesNotMatch(await page.locator('#disclosure').innerText(), /Glassman/);
      await fill();
      await Promise.all([page.waitForURL(/\/ssdi\/thank-you\/\?test=1$/), page.locator('#submitBtn').click()]);
      let p = sent.pop();
      assert.equal(p.campaign_id, 'DIHAC-CLAIM-001'); assert.equal(p.tenant_id, 'dihac'); assert.equal(p.page_id, 'dihac-ssdi-check-m');
      assert.equal(p.request_type, 'quiz_not_qualified'); assert.equal(p.screening.web_outcome, 'NOT_A_FIT');
      assert.equal(p.screening.answers.age, 'under_48'); assert.equal(p.test.synthetic, true); assert.equal(p.attribution.utm_source, 'facebook');
      assert.deepEqual(Object.keys(p.contact), ['full_name', 'first_name', 'last_name', 'email', 'phone_e164', 'state']);
      assert.match(p.consent.text, /^By tapping “Find me a firm,” you agree DoIHaveAClaim\.ai \(Marketing Apes\) may call or text you/);

      // 3. Qualifies: handed to the firm page with answers carried (same as /ssdi/).
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/m/?utm_source=facebook');
      await answer(qualifies);
      await show('result'); await fits();
      assert.match(await page.locator('#resultBody').innerText(), /A firm is taking SSDI cases like yours/);
      assert.equal(await page.locator('#contact').isHidden(), true);
      await page.locator('#resultBody').getByRole('button', {name:/^Visit their page/}).click();
      await page.waitForURL(/\/ssdi\/glassman\/\?utm_source=facebook$/);
      assert.match(await page.locator('main').innerText(), /ATTORNEY ADVERTISING/);
      assert.equal(sent.length, 0);

      // 4. Changing an earlier answer re-evaluates the result.
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/m/');
      await answer(qualifies);
      await page.locator('#q-age').getByRole('button', {name:/^Under 48$/}).click();
      assert.equal(await page.locator('#contact').isVisible(), true);

      assert.deepEqual(errors, []);
      await ctx.close(); passed++;
    }
  } finally { await browser.close(); }
  console.log(`dihac-ssdi-story-m: ${passed}/5 viewports passed`);
})().catch(e => { console.error(e); process.exit(1); });
