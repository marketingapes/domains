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
        if (url.hostname === 'api.ipify.org') return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ip:'203.0.113.10'})});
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

      // 1. General check: check first, learn-more screens after, no firm named, no fixed CTA, TrustedForm loads.
      await page.goto(origin + '/ssdi/?utm_source=facebook&fbclid=abc');
      assert.deepEqual(await page.$$eval('.card', c => c.map(x => x.dataset.screen)), ['check', 'what', 'who', 'why', 'next']);
      assert.doesNotMatch(await page.locator('main').innerText(), /Glassman|ATTORNEY ADVERTISING/i);
      assert.equal(await page.$$eval('.btn', bs => bs.filter(b => getComputedStyle(b).position === 'fixed').length), 0);
      await page.waitForFunction(() => document.querySelector('script[src*="api.trustedform.com/trustedform.js"]'));
      assert.ok(tf.includes('/trustedform.js'));
      assert.equal(await page.locator('#check [data-next]').count(), 0); // screen 1 is the check only, no Learn more button
      await page.locator('h1.lead').click();
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => document.querySelector('[data-screen=what]').getBoundingClientRect().top < 5);
      await page.locator('[data-screen=what] [data-go=check]').click();
      await page.waitForFunction(() => Math.abs(document.getElementById('check').getBoundingClientRect().top) < 5);

      // 2. Not a fit: says why plainly and gives two free options now (SSA, NOSSCR). No re-check promise, no contact form, nothing posted.
      await answer(notAFit);
      assert.match(await page.locator('#qBody .result.kind').innerText(), /only take people ages 48 to 64/);
      assert.doesNotMatch(await page.locator('#qBody .result.kind').innerText(), /nationwide|24 hours|keep checking|check the firms we work with|text you/i);
      assert.equal(await page.locator('#qBody a.btn').count(), 2);
      assert.equal(await page.locator('#qBody a.btn').first().getAttribute('href'), 'https://www.ssa.gov/disability');
      assert.equal(await page.locator('#contactWrap').isVisible(), false);
      assert.equal(sent.length, 0);

      // 3. Qualifies: handed to the firm page with answers carried; firm-named consent; GLASSMAN-SSDI-002.
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/?utm_source=facebook');
      await answer(glassman);
      assert.match(await page.locator('#qBody').innerText(), /Jeffrey Glassman Injury Lawyers is taking SSDI cases like yours/);
      assert.equal(await page.locator('#contactWrap').isVisible(), false);
      await page.locator('#qBody').getByRole('button', {name:/^Request my consult with Glassman/}).click();
      await page.waitForURL(/\/ssdi\/glassman\/\?utm_source=facebook$/);
      assert.equal(await page.locator('#contactWrap').isVisible(), true);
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
        // A fresh visitor each time: first-touch attribution in localStorage would otherwise carry an earlier
        // /ssdi/glassman/ landing page into the Go Referral payload (that lead would then be held back by the Glassman block).
        await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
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
      assert.equal(await page.locator('#qBody').getByRole('button', {name:/^Request my/}).count(), 0); // Go-only case, Go paused: no match
      sw = {go_on:true, go_share:0};
      assert.equal(await laneFor(goOnly, 'TX'), '/ssdi/review/'); // Go-only case goes to Go Referral even at share 0
      assert.equal(await page.locator('#contactWrap').isVisible(), true);
      // One SSDI funnel, many buyers: consent names every buyer (Go Referral now) and never Glassman.
      const disc = await page.locator('#disclosure').innerText();
      assert.match(disc, /you agree Marketing Apes and Go Referral may call or text you about your disability claim/);
      assert.match(disc, /including your date of birth and ZIP code, with Go Referral/);
      assert.doesNotMatch(await page.locator('main').innerText(), /Glassman/);
      await fill();
      // Date of birth is required (Go Referral needs it) and must be a real date for an adult.
      await page.locator('#submitBtn').click();
      assert.equal(await page.locator('#date_of_birth-e').innerText(), 'Required.');
      await page.locator('#date_of_birth').fill('02/30/1965');
      await page.locator('#submitBtn').click();
      assert.match(await page.locator('#date_of_birth-e').innerText(), /MM\/DD\/YYYY/);
      await page.locator('#date_of_birth').fill('01/01/2015');
      await page.locator('#submitBtn').click();
      assert.match(await page.locator('#date_of_birth-e').innerText(), /MM\/DD\/YYYY/);
      assert.equal(sent.length, 0);
      await page.locator('#date_of_birth').fill('3/7/1965');
      // ZIP is required too (Go Referral needs it): five digits.
      await page.locator('#submitBtn').click();
      assert.equal(await page.locator('#zip_code-e').innerText(), 'Required.');
      await page.locator('#zip_code').fill('7520');
      await page.locator('#submitBtn').click();
      assert.match(await page.locator('#zip_code-e').innerText(), /5-digit ZIP/);
      assert.equal(sent.length, 0);
      await page.locator('#zip_code').fill('75201');
      await Promise.all([page.waitForURL(/\/ssdi\/review\/thank-you\/\?test=1$/), page.locator('#submitBtn').click()]);
      assert.equal(await page.locator('#callNow').getAttribute('href'), 'tel:+18884478016');
      p = sent.pop();
      assert.equal(p.campaign_id, 'BTL-SSDI-001');
      assert.equal(p.tenant_id, 'btl');
      assert.equal(p.page_id, 'dihac-ssdi-review');
      assert.equal(p.screening.web_outcome, 'QUALIFIED');
      assert.equal(p.screening.answers.age, '55_64');
      assert.equal(p.screening.answers.out_of_work, 'yes');
      assert.equal(p.contact.date_of_birth, '1965-03-07');
      assert.equal(p.contact.zip_code, '75201');
      assert.equal(p.client.ip_address, '203.0.113.10');
      assert.equal(p.consent.version, 'dihac-ssdi-review-consent-goreferral-dob-zip-v3-2026-12-11');
      assert.match(p.consent.text, /Go Referral/);
      assert.doesNotMatch(JSON.stringify(p), /glassman/i);
      // Neither lane fits (CA + stopped over 5 years) -> not a fit on the check.
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(origin + '/ssdi/');
      await answer(goOnly, 'CA');
      assert.match(await page.locator('#qBody').innerText(), /firms we work with can’t take this one/);

      assert.deepEqual(errors, []);
      await ctx.close();
      passed++;
    }
  } finally { await browser.close(); }
  console.log(`dihac-ssdi-swipe: ${passed}/2 viewports passed`);
})().catch(e => { console.error(e); process.exit(1); });
