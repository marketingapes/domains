// Offline regression for doihaveaclaim.ai/ssdi/ (general check) and /ssdi/glassman/ (firm page).
// Every request is intercepted; never posts a real lead.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..', 'dihac');
const origin = 'http://localhost:9877';
const glassman = ['48 to 54', '1 to 5 years ago', 'Yes', 'No', 'No'];
const both = ['55 to 64', '1 to 5 years ago', 'Yes', 'No', 'No'];
const goOnly = ['55 to 64', 'More than 5 years ago', 'Yes', 'No', 'No'];
const notAFit = ['Under 48', '1 to 5 years ago', 'Yes', 'No', 'No'];
const firmNotAFit = ['Under 48', 'Yes', 'Yes', 'No', 'No'];
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM, args:['--no-sandbox']});
  let passed = 0;
  try {
    for (const width of [390, 1280]) {
      const ctx = await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      const page = await ctx.newPage(), sent = [], errors = [], tf = [];
      let sw = {go_on:true, go_share:1}; // routing switch (Make data store); per-case below
      page.on('pageerror', e => errors.push(String(e)));
      await ctx.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url());
        if (req.method() === 'POST') {
          assert.equal(url.hostname, 'hook.us2.make.com');
          sent.push(JSON.parse(new URLSearchParams(req.postData()).get('payload')));
          return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'received',receipt_id:'BTLK-0000000000',mode:'test'})});
        }
        if (url.hostname === 'hook.us2.make.com' && url.pathname === '/nuawgxy9v5thqn3s1brjtk93d5n1937j') {
          if (!sw) return route.abort(); // switch unreachable
          return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(sw)});
        }
        if (url.hostname === 'api.trustedform.com') tf.push(url.pathname);
        if (url.origin !== origin) return route.abort();
        const local = path.resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
        assert.ok(local.startsWith(root + path.sep));
        try { return await route.fulfill({path:local}); } catch { return route.fulfill({status:404,body:''}); }
      });
      async function answer(list, state = 'MA') {
        await page.getByLabel('Your state', {exact:true}).selectOption(state);
        for (const a of list) await page.locator('#qBody').getByRole('button', {name:new RegExp('^' + a + '(?:$| )')}).click();
      }
      async function fill() {
        const names = (await page.locator('#full_name').count()) ? {full_name:'Offline Test'} : {first_name:'Offline',last_name:'Test'};
        for (const [id, v] of Object.entries(Object.assign(names, {email:'offline@example.invalid',phone:'2025550100'}))) await page.locator('#' + id).fill(v);
      }

      // 1. General check: check first, no firm named or contact form.
      await page.goto(origin + '/ssdi/?utm_source=facebook&fbclid=abc');
      assert.deepEqual(await page.$$eval('.card', c => c.map(x => x.dataset.screen)), ['check', 'what', 'who', 'why', 'next']);
      assert.doesNotMatch(await page.locator('main').innerText(), /Glassman|ATTORNEY ADVERTISING/i);
      assert.equal(await page.$$eval('.btn', bs => bs.filter(b => getComputedStyle(b).position === 'fixed').length), 0);
      assert.equal(await page.locator('#leadForm').count(), 0);
      assert.equal(tf.length, 0);
      assert.equal(await page.locator('#check [data-next]').count(), 0); // screen 1 is the check only, no Learn more button
      await page.locator('h1.lead').click();
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => document.querySelector('[data-screen=what]').getBoundingClientRect().top < 5);
      await page.locator('[data-screen=what] [data-go=check]').click();
      await page.waitForFunction(() => Math.abs(document.getElementById('check').getBoundingClientRect().top) < 5);

      async function assertResources(scope) {
        assert.equal(await scope.getByRole('link', {name: /Social Security disability benefits/}).getAttribute('href'), 'https://www.ssa.gov/disability');
        assert.equal(await scope.getByRole('link', {name: /Call NOSSCR/}).getAttribute('href'), 'tel:+18456821881');
        assert.doesNotMatch(await scope.innerText(), /nationwide|24 hours|keep checking|text you|we’re on it/i);
        assert.equal(await page.locator('#leadForm').count(), 0);
        assert.equal(sent.length, 0);
      }

      // 2. Every no-match outcome gives resources immediately, including people with a lawyer or benefits.
      await answer(notAFit);
      const result = page.locator('#qBody .result.kind');
      assert.match(await result.innerText(), /available match in our network right now/);
      await assertResources(result);
      for (const answers of [
        ['48 to 54', '1 to 5 years ago', 'Yes', 'Yes', 'No'],
        ['48 to 54', '1 to 5 years ago', 'Yes', 'No', 'Yes'],
      ]) {
        await page.goto(origin + '/ssdi/');
        await answer(answers);
        await assertResources(result);
      }
      // Old bookmarks still work and show resources without assuming a request was received.
      await page.goto(origin + '/ssdi/thank-you/');
      await assertResources(page.locator('main'));

      // 3. Qualifies: handed to the firm page with answers carried; firm-named consent; GLASSMAN-SSDI-002.
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/?utm_source=facebook');
      await answer(glassman);
      assert.match(await page.locator('#qBody').innerText(), /Jeffrey Glassman Injury Lawyers is taking SSDI cases like yours/);
      assert.equal(await page.locator('#contactWrap').isVisible(), false);
      await page.locator('#qBody').getByRole('button', {name:/^Request my consult with Glassman/}).click();
      await page.waitForURL(/\/ssdi\/glassman\/\?utm_source=facebook$/);
      assert.equal(await page.locator('#contactWrap').isVisible(), true);
      await page.waitForFunction(() => document.querySelector('script[src*="api.trustedform.com/trustedform.js"]'));
      assert.ok(tf.includes('/trustedform.js'));
      // Answers came from the check, so the firm page is only the consult request form: no questions, no result block.
      assert.equal(await page.locator('#qBody').isVisible(), false);
      assert.match(await page.locator('#submitBtn').innerText(), /Request my consult/);
      assert.match(await page.locator('main').innerText(), /ATTORNEY ADVERTISING/);
      assert.match(await page.locator('#disclosure').innerText(), /you agree Jeffrey Glassman Injury Lawyers and Marketing Apes may call or text you/);
      await fill();
      await Promise.all([page.waitForURL(/\/ssdi\/glassman\/thank-you\/\?test=1$/), page.locator('#submitBtn').click()]);
      let p = sent.pop();
      assert.equal(p.campaign_id, 'GLASSMAN-SSDI-002');
      assert.equal(p.tenant_id, 'glassman');
      assert.equal(p.page_id, 'dihac-ssdi-glassman');
      assert.equal(p.request_type, 'quiz_submission');
      assert.equal(p.screening.web_outcome, 'QUALIFIED');
      assert.equal(p.screening.answers.age, '48_64');
      assert.equal(p.test.synthetic, true);
      // Off the production host a test lead never fires the conversion.
      assert.equal(await page.evaluate(() => (window.dataLayer || []).filter(e => e.event === 'generate_lead').length), 0);

      // 4. Firm page opened directly and answered as not-a-fit goes back to the general check (which starts fresh,
      //    so the person is checked against every lane, not just this firm).
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/glassman/');
      await answer(firmNotAFit);
      await page.waitForURL(/\/ssdi\/$/);
      assert.equal(await page.locator('#contactWrap').isVisible(), false);
      assert.match(await page.locator('#qCount').innerText(), /1 of 6/);
      assert.equal(sent.length, 0);

      // 5. Lane waterfall (Go Referral first): overlap goes to Go Referral; Go-excluded (CA) but Glassman-fit goes to Glassman.
      async function laneFor(list, state) {
        await page.evaluate(() => sessionStorage.clear());
        await page.goto(origin + '/ssdi/');
        await answer(list, state);
        const txt = await page.locator('#qBody').innerText();
        if (/Glassman/.test(txt)) assert.match(txt, /Jeffrey Glassman Injury Lawyers is taking/);
        else assert.match(txt, /A law firm is taking SSDI cases like yours/); // Go Referral is never named
        await page.locator('#qBody').getByRole('button', {name:/^Request my/}).click();
        await page.waitForURL(/\/ssdi\/(glassman|review)\/$/);
        return new URL(page.url()).pathname;
      }
      // 3 Glassman : 1 Go Referral where both fit, read from the live switch; draw is per visit.
      sw = {go_on:true, go_share:1};
      assert.equal(await laneFor(both, 'CA'), '/ssdi/glassman/'); // Glassman-only state
      assert.equal(await laneFor(both, 'MA'), '/ssdi/review/');   // both fit, draw lands on Go Referral
      sw = {go_on:true, go_share:0};
      assert.equal(await laneFor(both, 'MA'), '/ssdi/glassman/'); // both fit, draw lands on Glassman
      sw = null;
      assert.equal(await laneFor(both, 'MA'), '/ssdi/glassman/'); // switch unreachable: Go Referral treated as paused
      sw = {go_on:false, go_share:1};
      await page.evaluate(() => sessionStorage.clear()); await page.goto(origin + '/ssdi/'); await answer(goOnly, 'TX');
      assert.match(await result.innerText(), /available match in our network right now/);
      assert.doesNotMatch(await result.innerText(), /within the last 5 years|don’t take claims in your state/);
      await assertResources(result); // Go-only case with Go paused
      sw = {go_on:true, go_share:0};
      assert.equal(await laneFor(goOnly, 'TX'), '/ssdi/review/'); // Go-only case goes to Go Referral even at share 0
      assert.equal(await page.locator('#contactWrap').isVisible(), true);
      assert.match(await page.locator('#disclosure').innerText(), /a participating law firm and Marketing Apes may call or text you/);
      assert.doesNotMatch(await page.locator('main').innerText(), /Glassman/);
      await fill();
      await Promise.all([page.waitForURL(/\/ssdi\/review\/thank-you\/\?test=1$/), page.locator('#submitBtn').click()]);
      assert.equal(await page.locator('#callNow').getAttribute('href'), 'tel:+18884478016');
      p = sent.pop();
      assert.equal(p.campaign_id, 'BTL-SSDI-001');
      assert.equal(p.tenant_id, 'btl');
      assert.equal(p.page_id, 'dihac-ssdi-review');
      assert.equal(p.screening.web_outcome, 'QUALIFIED');
      assert.equal(p.screening.answers.age, '55_64');
      assert.equal(p.screening.answers.out_of_work, 'yes');
      // Neither lane fits (CA + stopped over 5 years) -> not a fit on the check.
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/');
      await answer(goOnly, 'CA');
      await assertResources(result);

      assert.deepEqual(errors, []);
      await ctx.close();
      passed++;
    }
  } finally { await browser.close(); }
  console.log(`dihac-ssdi-swipe: ${passed}/2 viewports passed`);
})().catch(e => { console.error(e); process.exit(1); });
