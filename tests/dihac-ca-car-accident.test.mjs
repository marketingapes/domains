// California Car Accident check: offline contract checks. No network, no real submissions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../dihac/california-car-accident-lawyers/', import.meta.url);
const read = p => readFileSync(new URL(p, dir), 'utf8');
const pages = ['index.html', 'thank-you/index.html', 'not-a-match/index.html'];
function partner(hostname, edit = s => s) {
  const w = { location: { hostname }, document: { querySelectorAll: () => [] } };
  vm.runInNewContext(edit(read('partner.js')), { window: w }); return w.CA_CAR;
}
const shut = s => { assert.match(s, /open_to_public: true/); return s.replace('open_to_public: true', 'open_to_public: false'); };   // the whole page back in test mode
test('open on production only (Kyle 2026-12-22); one switch puts it back in test mode; the private test link always stays a test', () => {
  assert.equal(partner('doihaveaclaim.ai').live, true);
  assert.equal(partner('doihaveaclaim.ai', shut).live, false);
  assert.equal(partner('preview.onrender.com').live, false);
  for (const k of ['partner_name', 'responsible_firm', 'responsible_city', 'partner_disclaimer'])
    assert.equal(partner('doihaveaclaim.ai', s => s.replace(new RegExp(`(\\n    ${k}: )'[^\\n]*',`), "$1'',")).live, false, k);
});
test('while people are held, the thank-you page promises no text and no handover', () => {
  assert.equal(partner('doihaveaclaim.ai').handover_on, false);
  const run = (edit, search = '') => { const el = {}, get = id => (el[id] ??= {}), w = { location: { hostname: 'doihaveaclaim.ai', search }, document: { querySelectorAll: () => [], getElementById: get, createElement: () => ({}), head: { appendChild() {} } } };
    vm.runInNewContext(edit(read('partner.js')), { window: w }); w.BTL_TY = null;
    const h = read('thank-you/index.html'), code = h.slice(h.lastIndexOf('<script>') + 8, h.lastIndexOf('</script>'));
    vm.runInNewContext(code, { window: w, document: w.document }); return el; };
  const held = run(s => s); assert.equal(held.h.textContent, 'Thanks. We got your details.'); assert.equal(held.lede.textContent, 'To take the next step now, call Sofia below.'); assert.equal(held.lede.innerHTML, undefined);
  const on = run(s => s.replace('handover_on: false', 'handover_on: true')); assert.match(on.lede.innerHTML, /^We’re sending your details to Auto Relief Assistance so they can call you\. Please reply YES/);
});
test('test mode bars every outgoing request and loads no tags; the page is unlisted', () => {
  const metas = [], w = { location: { hostname: 'doihaveaclaim.ai' }, document: { querySelectorAll: () => [], createElement: () => ({}), head: { appendChild: m => metas.push(m) } } };
  vm.runInNewContext(shut(read('partner.js')), { window: w });
  assert.equal(metas[0].httpEquiv, 'Content-Security-Policy'); assert.match(metas[0].content, /connect-src 'none'; form-action 'none'/); assert.match(metas[0].content, /^script-src 'self' 'unsafe-inline';/);
  for (const p of pages) { const h = read(p); assert.match(h, /name="robots" content="noindex,nofollow"/); assert.ok(h.indexOf('partner.js') < h.indexOf('googletagmanager'), p);
    assert.doesNotMatch(h, /location\.hostname==='doihaveaclaim\.ai'/); }
  const h = read('index.html'); assert.match(h, /if\(CA_CAR\.live\)/); assert.match(h, /if \(!P\.live\) \{/); assert.match(h, /nothing you enter is saved or sent/);
  for (const f of ['sitemap.xml', 'llms.txt', 'index.html']) assert.doesNotMatch(readFileSync(new URL('../dihac/' + f, import.meta.url), 'utf8'), /california-car-accident-lawyers/);
});
test('the partner disclaimer and named attorney show on every page that needs them', () => {
  const line = partner('doihaveaclaim.ai').adLine();
  for (const s of ['ATTORNEY ADVERTISING.', 'Dramatized scenes', 'past results do not predict future outcomes', 'Paid independent joint attorney advertising including David F Makkabi, Beverly Hills', 'https://cawa.autoreliefassistance.com/sponsors', 'run by Marketing Apes']) assert.ok(line.includes(s), s);
  for (const s of ['Results may vary. Not a guarantee.', 'termsandconditons-ara', 'privacypolicy-ara']) assert.ok(line.includes(s), s);
  assert.doesNotMatch(line, /\{|class="todo"/);
  for (const p of pages) assert.match(read(p), /getElementById\('fine'\)\.innerHTML = P\.adLine\(\)/, p);
});
test('own campaign id; no other buyer, campaign or phone line on any page', () => {
  for (const p of pages) {
    const h = read(p); assert.match(h, /DIHAC-CA-CAR-001/);
    assert.doesNotMatch(h, /Phillips|Glassman|Go Referral|PLG-AZ|BTL-SSDI|GLASSMAN-SSDI|tel:\+/);
  }
});
test('consent is by clicking, never a checkbox; claim type is Car Accident; no fixed CTA', () => {
  const h = read('index.html');
  assert.match(h, /By clicking “/); assert.doesNotMatch(h, /type="checkbox"/); assert.doesNotMatch(h.replace(/<!--.*?-->|\/\*[\s\S]*?\*\//g, ''), /\bMVA\b/);
  assert.ok(h.indexOf('id="disclosure"') < h.indexOf('id="submitBtn"'), 'consent sits above the submit button');
});
test('call spot before the survey and again after it', () => {
  assert.match(read('index.html'), /data-call="check_screen"/); assert.match(read('thank-you/index.html'), /data-call="thank_you"/);
});
test('never fires ViewContent or a step event; Lead only on the thank-you page', () => {
  assert.doesNotMatch(read('index.html'), /ViewContent|fbq\(/); assert.doesNotMatch(read('not-a-match/index.html'), /fbq|generate_lead/);
  assert.match(read('thank-you/index.html'), /r\.kind==='lead'&&r\.real===true/);
  // Google Ads counts the same one sign-up: only on the thank-you page, only for a real receipt.
  assert.doesNotMatch(read('index.html'), /'conversion'/); assert.doesNotMatch(read('not-a-match/index.html'), /AW-|'conversion'/);
  const t = read('thank-you/index.html'); assert.ok(t.indexOf("if(fresh&&") < t.indexOf("'conversion',{send_to:") && t.includes('transaction_id:r.receipt'));
});
test('timing is the first question and the cutoff is one year', () => {
  const h = read('index.html'); const q = h.slice(h.indexOf('var Q = ['));
  assert.match(q, /^var Q = \[\s*\{ key: 'when'/); assert.match(read('partner.js'), /recent_cutoff: '6_12mo'/);
});
test('the call spots dial the campaign line, and hide on the open page when the line is switched off', () => {
  const run = edit => { const num = {}, a = { querySelector: () => num, addEventListener() {}, removeAttribute() {}, setAttribute() {} }, box = { hidden: false, dataset: {}, querySelector: () => a };
    const w = { location: { hostname: 'doihaveaclaim.ai' }, document: { querySelectorAll: () => [box] } };
    vm.runInNewContext(edit(read('partner.js')), { window: w }); w.CA_CAR.fillCalls(); return { href: a.href, text: num.textContent, hidden: box.hidden }; };
  assert.deepEqual(run(s => s), { href: 'tel:+12136647069', text: '(213) 664-7069', hidden: false });
  assert.equal(run(shut).hidden, false);
  assert.equal(run(s => s.replace('call_ready: true', 'call_ready: false')).hidden, true);
});
test('the private test link opens only the consent recorder and the test save; a wrong or missing link does nothing', () => {
  const run = (hash, edit = s => s) => { const metas = [], store = {}, w = { location: { hostname: 'doihaveaclaim.ai', hash }, sessionStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { querySelectorAll: () => [], createElement: () => ({}), head: { appendChild: m => metas.push(m) } } };
    vm.runInNewContext(edit(read('partner.js')), { window: w }); return { key: w.CA_CAR.try_key, live: w.CA_CAR.live, csp: metas[0] && metas[0].content }; };
  for (const h of ['', '#try=', '#try=short', '#try=has spaces in it here']) { assert.equal(run(h).key, ''); assert.equal(run(h).csp, undefined); assert.match(run(h, shut).csp, /connect-src 'none'/); }
  const t = run('#try=AAAAAAAAAAAAAAAAAAAAAAAA');
  assert.match(t.csp, /connect-src https:\/\/hook\.us2\.make\.com\/pauq[a-z0-9]+ https:\/\/hook\.us2\.make\.com\/bhbc[a-z0-9]+ https:\/\/api\.ipify\.org https:\/\/api\.trustedform\.com/); assert.doesNotMatch(t.csp, /googletagmanager|facebook|\*/); assert.match(t.csp, /form-action 'none'/);
  assert.equal(t.live, false, 'the link stays a test on the open page');
  assert.match(read('index.html'), /b\.set\('try_key', P\.try_key\)/); assert.match(read('index.html'), /Private test: your entry is saved, marked as a test/);
});
test('a call tap is stored with its source and nothing about the person; a marked test says so; a shut page sends nothing', () => {
  const run = (hash, edit = s => s, search = '') => { const sent = [], store = { btl_attr_v1: JSON.stringify({ at: Date.now(), page: '/california-car-accident-lawyers/', ref: 'https://l.facebook.com/', o: { utm_source: 'facebook', utm_content: 'ad one', ad_id: '123' } }) };
    const area = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
    const w = { location: { hostname: 'doihaveaclaim.ai', origin: 'https://doihaveaclaim.ai', pathname: '/california-car-accident-lawyers/', hash, search }, sessionStorage: area, localStorage: area, crypto: globalThis.crypto,
      navigator: { sendBeacon: (u, b) => sent.push([u, Object.fromEntries(b)]) }, document: { referrer: '', querySelectorAll: () => [], createElement: () => ({}), head: { appendChild() {} } } };
    vm.runInNewContext(edit(read('partner.js')), { window: w, URLSearchParams, Date, JSON }); w.CA_CAR.tapped('check_screen'); w.CA_CAR.tapped('check_screen'); return { sent, url: w.CA_CAR.tap_endpoint }; };
  assert.equal(run('', shut).sent.length, 0);
  const { sent, url } = run('#try=AAAAAAAAAAAAAAAAAAAAAAAA'); assert.equal(sent[0][0], url);
  const p = sent.map(x => JSON.parse(x[1].payload));
  assert.deepEqual(Object.keys(p[0]).slice(0, 4), ['schema', 'campaign_id', 'tap', 'visit'], 'the save step checks this order'); assert.match(p[0].tap, /^[0-9a-f]{24}$/);
  assert.equal(p[0].visit, p[1].visit); assert.notEqual(p[0].tap, p[1].tap); assert.equal(p[0].is_test, true); assert.equal(p[0].attribution.ad_id, '123');
  assert.deepEqual(Object.keys(p[0]), ['schema', 'campaign_id', 'tap', 'visit', 'is_test', 'from', 'page_url', 'attribution']);
  assert.equal(JSON.parse(run('', undefined, '?test=1').sent[0][1].payload).is_test, true);
  const open = run('').sent[0][1]; assert.equal(JSON.parse(open.payload).is_test, false); assert.equal(open.try_key, '');
});

test('visits count in DoIHaveAClaim.ai Analytics only, once per page, and a marked test never sends a key event', () => {
  const w = { location: { hostname: 'doihaveaclaim.ai', search: '' }, document: { querySelectorAll: () => [], createElement: () => ({}), head: { appendChild() {} } } };
  vm.runInNewContext(read('partner.js'), { window: w }); assert.equal(w['ga-disable-G-CTY3Z0DZ5K'], true);
  for (const f of ['index.html', 'thank-you/index.html', 'not-a-match/index.html']) { const h = read(f);
    assert.equal(h.split("{event:'page_view'}").length, 2, f); assert.ok(h.indexOf('partner.js') < h.indexOf('googletagmanager'), f); }
  assert.match(read('../_quiz/quiz.js'), /isTest && \(evt === 'quiz_qualified' \|\| evt === 'lead_submit_success'\)\) evt \+= '_test'/);
});

test('TikTok gets one Lead for a fresh real sign-up, inside the same once-per-receipt check as Meta and Google', () => {
  const h = read('thank-you/index.html'), all = pages.map(read).join('');
  assert.equal(all.split("ttq.track(").length, 2); const at = h.indexOf("ttq.track('Lead'"), open = h.indexOf('if(fresh&&fired.indexOf(r.receipt)<0){'), end = h.indexOf("if(prod){w.dataLayer.push({'gtm.start'");
  assert.ok(open > 0 && at > open && at < end);
});
