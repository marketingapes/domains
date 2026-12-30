// VanderHahn MultiPlan page: qualified providers book a time on VanderHahn's own calendar (synthetic data only).
// Every request to Make, Tag Manager, Meta, Google Fonts and vanderhahn.com is intercepted: nothing leaves 127.0.0.1,
// so no test lead reaches BigQuery, Perspective or the firm's daily list.
// Checks, at 390px and 1280px:
//  - Tier A (billed OON + $1M+): request is stored, thank-you page shows "Pick a time with Devin" pointing at
//    https://www.vanderhahn.com/book-online/ in a new tab, the click pushes ee_booking_click once and never a second
//    generate_lead, and the payload says callback.window = self_book_offered.
//  - Tier B (near $1M / not sure) and Tier C (below): no booking button, office callback copy, payload office_callback.
//  - The 3 questions still come first (version a) and the consent text is unchanged.
// Run: node tests/vanderhahn-multiplan-booking.browser.cjs   (SHOTS=/dir saves screenshots; CHROMIUM=/path overrides the browser)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');

const BTL = path.join(__dirname, '..', 'btl');
const BOOK = 'https://www.vanderhahn.com/book-online/';
const HOOK = /hook\.us2\.make\.com/;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const CONSENT = 'By clicking "Request a time with Devin," I agree that VanderHahn LLP and Best Tort Lawyers (operated by Marketing Apes LLC) may contact me by phone, text and email at the details above about this review, including with automated technology and an AI assistant, and calls may be recorded.';

function serve() {
  const srv = http.createServer((q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]);
    const file = path.join(BTL, url.endsWith('/') ? url + 'index.html' : url);
    if (!file.startsWith(BTL)) { r.statusCode = 403; return r.end(); }
    let data = null;
    if (fs.existsSync(file)) data = fs.readFileSync(file);
    else if (fs.existsSync(file + '.b64')) data = Buffer.from(fs.readFileSync(file + '.b64', 'utf8'), 'base64');
    if (!data) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream'); r.end(data);
  });
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res(srv)));
}

async function run(browser, base, { w, h, billed, tier, test }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(), posted = [], leaked = [], errors = [];
  await ctx.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return r.continue();
    if (HOOK.test(u.hostname) && r.request().method() === 'POST') {
      const p = JSON.parse(new URLSearchParams(r.request().postData()).get('payload'));
      posted.push(p);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'received', receipt_id: 'TEST-' + p.submission_id.replace(/-/g, '').slice(0, 10).toUpperCase() }) });
    }
    // The firm's booking page is stubbed with a blank page (a 204 would cancel the new tab), never fetched.
    if (u.hostname === 'www.vanderhahn.com') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub</title>' });
    if (!/googletagmanager|facebook|fonts\.g|google-analytics/.test(u.hostname)) leaked.push(u.href);
    return r.fulfill({ status: 204, body: '' });   // Tag Manager, Meta and fonts are stubbed, never fetched
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  // Version a: the 3 questions come first.
  await page.goto(`${base}/vanderhahn/multiplan/?v=a${test ? '&test=1' : ''}`);
  assert.equal(await page.locator('#qcount').textContent(), '1 of 3');
  assert.ok(await page.locator('[data-step="1"] legend').isVisible());
  await page.locator('label[for="r1"]').click();
  await page.locator('label[for="o1"]').click();
  await page.locator(`label[for="${billed}"]`).click();
  await page.locator('[data-step="4"].on').waitFor();
  const hint = await page.locator('#fitHint').textContent();
  if (tier === 'A') assert.match(hint, /pick a time on Devin's calendar/);
  else assert.match(hint, /Devin's office will confirm the criteria and reach out/);
  assert.ok((await page.locator('#consentText').textContent()).replace(/\s+/g, ' ').includes(CONSENT), 'consent text unchanged');
  await page.fill('#full_name', 'Test Provider');
  await page.fill('#organization', 'TEST Clinic (synthetic)');
  await page.fill('#email', 'test@example.com');
  await page.fill('#phone', '555-555-0100');
  await page.selectOption('#state', 'TX');
  await page.selectOption('#org_type', 'Physician practice or group');
  if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, `form-${tier}-${w}.jpg`), type: 'jpeg', quality: 70 }); }
  await page.locator('#submitBtn').click();
  await page.waitForURL(/\/vanderhahn\/multiplan\/thank-you\//);

  assert.equal(posted.length, 1, 'one request stored');
  const p = posted[0];
  assert.equal(p.screening.prequal_tier, tier);
  assert.equal(p.test.synthetic, !!test);
  assert.equal(p.page_id, 'btl-vanderhahn-multiplan');
  assert.equal(p.callback.window, tier === 'A' ? 'self_book_offered' : 'office_callback_after_review');

  const btn = page.locator('#bookBtn');
  if (tier === 'A') {
    await btn.waitFor({ state: 'visible' });
    assert.equal(await btn.getAttribute('href'), BOOK);
    assert.equal(await btn.getAttribute('target'), '_blank');
    assert.equal(await btn.getAttribute('rel'), 'noopener');
    assert.match(await page.locator('#tyH').textContent(), /Pick a time with Devin/);
    assert.match(await page.locator('#tyMsg').textContent(), /VanderHahn.s calendar in a new tab.*emailing you this link/);
    // Not fixed or sticky: the button sits in the card's flow.
    assert.equal(await btn.evaluate((el) => getComputedStyle(el).position), 'static');
    const leadsBefore = await page.evaluate(() => (window.dataLayer || []).filter((e) => e.event === 'generate_lead').length);
    assert.equal(leadsBefore, test ? 0 : 1, 'conversion fires once for a real request, never for ?test=1');
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `thanks-A-${w}${test ? '-test' : ''}.jpg`), type: 'jpeg', quality: 70 });
    const [pop] = await Promise.all([ctx.waitForEvent('page'), btn.click()]);
    assert.equal(pop.url(), BOOK);
    await pop.close();
    const [pop2] = await Promise.all([ctx.waitForEvent('page'), btn.click()]);   // a second click opens the page again, tracked once
    await pop2.close();
    const dl = await page.evaluate(() => window.dataLayer || []);
    const clicks = dl.filter((e) => e.event === 'ee_booking_click');
    assert.equal(clicks.length, 1, 'booking click tracked once');
    assert.equal(clicks[0].prequal_tier, 'A');
    assert.equal(clicks[0].page_id, 'btl-vanderhahn-multiplan-thank-you');
    assert.ok(!('email' in clicks[0]) && !('full_name' in clicks[0]), 'no PII in the event');
    assert.equal(dl.filter((e) => e.event === 'generate_lead').length, leadsBefore, 'booking click is not a second conversion');
  } else {
    assert.ok(await btn.isHidden(), 'no booking button for tier ' + tier);
    assert.match(await page.locator('#tyMsg').textContent(), /pending review/);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(leaked, [], 'no request left the test');
  await ctx.close();
}

// A non-provider (any tier, either version) is sent to the not-a-fit page: nothing is posted, no conversion fires.
async function notProvider(browser, base, v) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(), posted = [];
  await ctx.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return r.continue();
    if (HOOK.test(u.hostname)) posted.push(u.href);
    return r.fulfill({ status: 204, body: '' });
  });
  await page.goto(`${base}/vanderhahn/multiplan/?v=${v}`);
  if (v === 'a') await page.locator('label[for="r1"]').click();
  await page.locator('label[for="o1"]').click();
  await page.locator('label[for="b1"]').click();
  await page.locator('[data-step="4"].on').waitFor();
  assert.ok(await page.locator('#org_type').isVisible(), 'practice type asked in version ' + v);
  await page.selectOption('#org_type', 'not_a_provider');
  await page.waitForURL(/\/vanderhahn\/multiplan\/not-a-fit\/\?.*reason=not_provider/);
  assert.match(await page.locator('h1').textContent(), /for healthcare providers/);
  assert.deepEqual(posted, [], 'nothing posted for a non-provider');
  const leads = await page.evaluate(() => (window.dataLayer || []).filter((e) => e.event === 'generate_lead').length);
  assert.equal(leads, 0);
  await ctx.close();
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const executablePath = process.env.CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  let n = 0;
  try {
    for (const [w, h] of [[390, 844], [1280, 800]]) {
      await run(browser, base, { w, h, billed: 'b1', tier: 'A', test: true }); n++;
      await run(browser, base, { w, h, billed: 'b1', tier: 'A', test: false }); n++;
      await run(browser, base, { w, h, billed: 'b2', tier: 'B', test: true }); n++;
      await run(browser, base, { w, h, billed: 'b4', tier: 'B', test: true }); n++;
      await run(browser, base, { w, h, billed: 'b3', tier: 'C', test: true }); n++;
    }
    for (const v of ['a', 'b']) { await notProvider(browser, base, v); n++; }
    console.log(`VANDERHAHN MULTIPLAN BOOKING: PASS (${n} runs)`);
  } finally { await browser.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
