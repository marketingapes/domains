// Phillips rider review, four-question form. Made-up people only: every request is answered here, nothing leaves the machine.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '../btl'), SITE = 'https://besttortlawyers.com', US = '/phillips/rider-review/', CA = US + 'california/';
const TYPE = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.webp': 'image/webp' };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] }); let checks = 0;
  const open = async (width, query, url = US, reply = { status: 'received', receipt_id: 'BTLK-0000000000' }) => {
    const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 740 : 900 }, reducedMotion: 'reduce' }), p = await ctx.newPage(), sent = [], tags = [], errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    await ctx.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin === SITE) { let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (u.pathname.endsWith('/')) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)], body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); }
      if (u.hostname === 'hook.us2.make.com') { sent.push(JSON.parse(new URLSearchParams(r.request().postData()).get('payload'))); return r.fulfill({ status: reply ? 200 : 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(reply || {}) }); }
      if (/googletagmanager|trustedform/.test(u.hostname)) tags.push(u.href);
      return r.abort();
    });
    await p.goto(SITE + url + query); return { ctx, p, sent, tags, errors };
  };
  const tap = (p, t) => p.locator('#body').getByRole('button', { name: t, exact: true }).click();
  const fill = async p => { await p.fill('[name=first]', 'Test'); await p.fill('[name=last]', 'Person'); await p.fill('[name=phone]', '(505) 555-0199'); await p.fill('[name=email]', 'test@example.com'); };
  const steps = p => p.evaluate(() => (window.dataLayer || []).filter(e => /^quiz_/.test(e.event)).map(e => Object.keys(e).filter(k => !/^(event|step|campaign_id|page_id|gtm\.uniqueEventId)$/.test(k)).length ? 'EXTRA' : e.event + (e.step || '')).join());
  const ok = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
  for (const width of [320, 390, 1280]) {
    const { ctx, p, sent, tags, errors } = await open(width, '?utm_content=home');
    ok(await p.locator('#count').innerText(), '1 of 4');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'fits ' + width);
    if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, `first-${width}.jpg`), type: 'jpeg' }); }
    ok(await p.locator('#call').isVisible(), false, 'no number before the state is known');
    await tap(p, 'Uber, 2022 or later'); ok(await p.locator('#call').isVisible(), false); await p.selectOption('#body select', 'NM'); await tap(p, 'Next');
    ok([await p.locator('#call').isVisible(), await p.locator('#call a').getAttribute('href')], [true, 'tel:+16028949969'], 'our recorded line to the firm once the state fits');
    await p.evaluate(() => document.querySelector('#call a').setAttribute('href', '#')); ok(await p.locator('#call a').getAttribute('href'), 'tel:+16028949969', 'a tag that breaks the link is undone');
    ok(await p.evaluate(() => new Promise(done => { const a = document.querySelector('#call a'); a.addEventListener('click', e => { e.preventDefault(); done(a.getAttribute('href')); }, { once: true }); a.setAttribute('href', '#'); a.click(); })), 'tel:+16028949969', 'and a tap always dials the number shown');
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `call-${width}.jpg`), type: 'jpeg' });
    await tap(p, 'No'); await tap(p, 'Yes');
    ok([await p.locator('#contact').isVisible(), await p.locator('#call').isVisible()], [true, true]); ok(await p.locator('footer .disc').innerText().then(t => t.startsWith('DISCLAIMER: This advertisement is not')), true);
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `form-${width}.jpg`), type: 'jpeg', fullPage: true });
    ok(await steps(p), 'quiz_start,quiz_step1,quiz_step2,quiz_step3,quiz_step4', 'how far, never which answer'); assert.doesNotMatch(await p.evaluate(() => JSON.stringify(window.dataLayer)), /uber|2022|NM/);
    await p.click('#send'); assert.match(await p.locator('#err').innerText(), /first and last name/); ok(sent.length, 0);
    await fill(p); await p.selectOption('[name=method]', 'text'); await p.check('[name=voicemail]'); await p.click('#send'); await p.waitForURL('**/thank-you/');
    ok(sent.length, 1); const s = sent[0];
    ok(s.screening, { web_outcome: 'qualified', answers: { app: 'uber', year: '2022_or_later', state: 'NM', contact: 'yes', lawyer: 'no', best_time: 'any', contact_method: 'text', voicemail_ok: 'yes' } });
    ok([s.schema, s.campaign_id, s.page_id, s.contact.phone_e164, s.contact.state, s.consent.calls.granted, s.test.synthetic, s.attribution.utm_content], ['btl.intake.web/v1', 'PLG-RIDESHARE-SA-001', 'btl-phillips-rider-review', '+15055550199', 'NM', true, false, 'home']);
    assert.match(s.consent.calls.text, /^By clicking Send my request to the firm, I agree that Phillips Law Group, and Marketing Apes LLC/);
    const dl = await p.evaluate(() => JSON.stringify(window.dataLayer || [])); assert.match(dl, /generate_lead/); assert.doesNotMatch(dl, /Test|505|example|uber|NM/);
    ok(await p.evaluate(() => /505|example|Person/.test(JSON.stringify(sessionStorage))), false, 'no contact details left in the browser');
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `thanks-${width}.jpg`), type: 'jpeg', fullPage: true });
    await p.reload(); assert.doesNotMatch(await p.evaluate(() => JSON.stringify(window.dataLayer || [])), /generate_lead/); assert.ok(tags.length); ok(errors, []); await ctx.close();
  }
  { // not sure of the year, would rather tell a person: a person at the firm looks
    const { ctx, p, sent } = await open(390, '?test=1'); await tap(p, 'I’m not sure of the year'); await p.selectOption('#body select', 'AZ'); await tap(p, 'Next'); await tap(p, 'No'); await tap(p, 'I’d rather tell a person'); await fill(p); await p.click('#send'); await p.waitForURL('**/thank-you/?test=1');
    ok([sent[0].screening.web_outcome, sent[0].screening.answers.year, sent[0].screening.answers.voicemail_ok, sent[0].test.synthetic], ['firm_review', 'not_sure', 'no', true]);
    ok(await p.evaluate(() => JSON.stringify(window.dataLayer || [])), '[]', 'a test counts nothing'); await ctx.close();
  }
  for (const [name, steps] of [['older ride', ['Before 2022, or another app']], ['Texas', ['Lyft, 2022 or later', 'TX']], ['Colorado', ['Lyft, 2022 or later', 'CO']], ['has a lawyer', ['Uber, 2022 or later', 'NM', 'Yes, now or before']], ['no contact', ['Uber, 2022 or later', 'NM', 'No', 'No']]]) {
    const { ctx, p, sent } = await open(390, ''); for (const t of steps) if (/^[A-Z]{2}$/.test(t)) { await p.selectOption('#body select', t); await tap(p, 'Next'); } else await tap(p, t);
    await p.waitForURL('**/not-a-fit/'); ok(sent.length, 0, name); await ctx.close();
  }
  { // California moves to its own page and disclaimer, answers and ad tags kept, and back again
    const { ctx, p, sent } = await open(390, '?utm_content=verdict'); await tap(p, 'Lyft, 2022 or later'); await p.selectOption('#body select', 'CA'); await tap(p, 'Next'); await p.waitForURL('**/california/?utm_content=verdict');
    ok(await p.locator('#count').innerText(), '3 of 4'); ok(await steps(p), 'quiz_step2', 'question 1 was counted on the first page'); await tap(p, 'No'); await tap(p, 'Yes'); await fill(p); await p.click('#send'); await p.waitForURL('**/california/thank-you/');
    ok([sent[0].page_id, sent[0].contact.state, sent[0].attribution.utm_content, sent[0].attribution.disclaimer], ['btl-phillips-rider-review-california', 'CA', 'verdict', 'california']);
    assert.match(await p.locator('.disc').innerText(), /^DISCLAIMER: Paid legal advertisement/); ok(await p.locator('text=This advertisement is not').count(), 0); await ctx.close();
    const b = await open(390, '', CA); await tap(b.p, 'Uber, 2022 or later'); await tap(b.p, 'No, in another state'); await b.p.waitForURL(SITE + US); ok(await b.p.locator('#body select').inputValue(), ''); await b.ctx.close();
  }
  { // a failed send says so and keeps what was typed; a review copy sends nothing
    const { ctx, p, sent } = await open(390, '', US, null); await tap(p, 'Uber, 2022 or later'); await p.selectOption('#body select', 'NM'); await tap(p, 'Next'); await tap(p, 'No'); await tap(p, 'Yes'); await p.click('#back'); ok(await p.locator('#count').innerText(), '4 of 4'); await tap(p, 'Yes'); ok(await steps(p), 'quiz_start,quiz_step1,quiz_step2,quiz_step3,quiz_step4', 'going back counts nothing twice');
    await fill(p); await p.click('#send'); await p.locator('#err:not(:empty)').waitFor(); assert.match(await p.locator('#err').innerText(), /didn’t go through/); ok([await p.inputValue('[name=first]'), await p.locator('#send').innerText(), sent.length], ['Test', 'Send my request to the firm', 1]); await ctx.close();
    const r = await open(390, '?review=1'); ok(await r.p.locator('#reviewNote').isVisible(), true); await tap(r.p, 'Uber, 2022 or later'); await r.p.selectOption('#body select', 'NM'); await tap(r.p, 'Next'); await tap(r.p, 'No'); await tap(r.p, 'Yes'); ok(await steps(r.p), '', 'a review copy counts nothing'); await fill(r.p); await r.p.click('#send'); await r.p.waitForURL('**/thank-you/?review=1'); ok([r.sent.length, r.tags.length], [0, 0]); await r.ctx.close();
  }
  console.log(`Rider review form: ${checks} checks passed`); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
