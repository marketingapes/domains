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
test('held and preview thank-you never promise calls, texts or a handover without a receipt', () => {
  assert.equal(partner('doihaveaclaim.ai').handover_on, false);
  const run = (edit = s => s, receipt = null, search = '') => { const el = {}, get = id => (el[id] ??= {}), w = { location: { hostname: 'doihaveaclaim.ai', search }, document: { querySelectorAll: () => [], getElementById: get, createElement: () => ({}), head: { appendChild() {} } } };
    vm.runInNewContext(edit(read('partner.js')), { window: w }); w.BTL_TY = receipt;
    const h = read('thank-you/index.html'), code = h.slice(h.lastIndexOf('<script>') + 8, h.lastIndexOf('</script>'));
    vm.runInNewContext(code, { window: w, document: w.document, sessionStorage:{getItem:()=>null} }); return el; };
  const receipt = { campaign_id:'DIHAC-CA-CAR-001', kind:'review', real:true, receipt:'BTLK-0123456789' };
  const held = run(undefined, receipt); assert.equal(held.h.textContent, 'Thanks. We received your request.'); assert.equal(held.lede.textContent, 'Your information has been received for review.');
  for (const invalid of [null, {...receipt, real:false}, {...receipt, campaign_id:'OTHER'}, {...receipt, receipt:'invalid'}]) {
    const e = run(undefined, invalid); assert.equal(e.h.textContent, 'Thank you.'); assert.match(e.lede.textContent, /return to the survey/);
  }
  const on = run(s => s.replace('handover_on: false', 'handover_on: true'), receipt); assert.equal(on.lede.textContent, held.lede.textContent);
  const off = run(shut, receipt); assert.equal(off.h.textContent, 'Test complete.'); assert.match(off.lede.textContent, /No call or text will be sent/);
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
test('pressing submit is the consent, never a checkbox; claim type is Car Accident; no fixed CTA', () => {
  const h = read('index.html');
  assert.match(h, /By clicking “<span id="tfSubmitText">Yes, I want to talk to someone<\/span>,” I agree to be contacted by </);
  assert.match(read('partner.js'), /partner_name: '1800theLaw2',/);   // the consent names our brand and this one company, nobody else
  assert.doesNotMatch(h.match(/var consent = [^\n]+/)[0], /Auto Relief/);
  for (const p of pages) assert.doesNotMatch(read(p), /type="checkbox"|consent_check|checking (this|the consent) box/);   // Kyle, Dec 28: every campaign
  assert.doesNotMatch(h.replace(/<!--.*?-->|\/\*[\s\S]*?\*\//g, ''), /\bMVA\b/);
  assert.ok(h.indexOf('id="disclosure"') < h.indexOf('id="submitBtn"'), 'consent sits above the submit button');
  for(const id of ['first_name','last_name','email','phone','zip_code']) assert.match(h, new RegExp('id="'+id+'"'));
});
test('the partner’s line is on the survey and the thank-you page; no Sofia on either', () => {
  assert.match(read('index.html'), /data-call="check_screen"/);
  assert.match(read('index.html'), /Call the intake team/);
  const t = read('thank-you/index.html'); assert.equal(t.split('data-call="thank_you"').length, 2); assert.match(t, /Call the intake team/); assert.match(t, /P\.fillCalls\(\)/); assert.doesNotMatch(t, /Call Sofia|AI assistant/);
  assert.doesNotMatch(read('index.html'), /Call Sofia|AI assistant/);
});
test('never fires ViewContent or a step event; Lead only on the thank-you page', () => {
  assert.doesNotMatch(read('index.html'), /ViewContent|fbq\(/); assert.doesNotMatch(read('not-a-match/index.html'), /fbq|generate_lead/);
  assert.match(read('thank-you/index.html'), /r\.kind==='lead'&&r\.real===true/);
  // Google Ads counts the same one sign-up: only on the thank-you page, only for a real receipt.
  assert.doesNotMatch(read('index.html'), /'conversion'/); assert.doesNotMatch(read('not-a-match/index.html'), /AW-|'conversion'/);
  const t = read('thank-you/index.html'); assert.ok(t.indexOf("if(fresh&&") < t.indexOf("'conversion',{send_to:") && t.includes('transaction_id:r.receipt'));
});
// The page's own questions, and the quiz script driven one tap at a time on a bare stand-in for the document.
function survey(edit = s => s) {
  const h = read('index.html'), nodes = {}, get = id => nodes[id] ??= { addEventListener(type, fn) { this[type] = fn; }, setAttribute() {}, focus() {} };
  const w = { CA_CAR: partner('doihaveaclaim.ai', edit), location: { hostname: 'doihaveaclaim.ai' }, fetch() { throw new Error('network prohibited'); } }; w.CA_CAR.fillCalls = () => {};
  vm.runInNewContext(h.slice(h.lastIndexOf('<script>') + 8, h.lastIndexOf('</script>')), { window: w, document: { getElementById: get, createElement: () => ({}), body: { appendChild() {} } } });
  return { w, get, q: JSON.parse(JSON.stringify(w.BTL_CAMPAIGN.questions)) };
}
function walk(taps) {
  const { w } = survey(), nodes = {}, seen = [], buttons = n => [...(n.tag === 'button' ? [n] : []), ...n.kids.flatMap(buttons)], texts = (n, t) => [...(n.tag === t ? [n.textContent] : []), ...n.kids.flatMap(k => texts(k, t))];
  const make = tag => { const n = { tag, kids: [], style: {}, on: {}, classList: { add() {}, remove() {} }, appendChild(k) { this.kids.push(k); return k; }, addEventListener(t, f) { this.on[t] = f; }, setAttribute() {}, removeAttribute() {}, focus() {}, scrollIntoView() {}, closest: () => null, querySelector: () => null };
    Object.defineProperty(n, 'innerHTML', { get: () => '', set() { n.kids = []; } }); return n; };
  const has = ['qBody', 'qCount', 'qProg', 'contactWrap', 'leadForm', 'disclosure', 'formStatus', 'submitBtn', 'laneDobZip', 'first_name'];
  const document = { getElementById: id => has.includes(id) ? nodes[id] ??= make('div') : null, createElement: make, createTextNode: () => make('t'), querySelector: () => null, head: make('head'), documentElement: make('html'), cookie: '', referrer: '' };
  const store = { getItem: () => null, setItem() {} }, window = { BTL_CAMPAIGN: w.BTL_CAMPAIGN, dataLayer: [], matchMedia: () => ({ matches: true }) };
  const location = { hostname: 'doihaveaclaim.ai', search: '?test=1', pathname: '/', origin: '', assign(u) { seen.push('go ' + u); } };
  vm.runInNewContext(read('../_quiz/quiz.js'), { window, document, location, localStorage: store, sessionStorage: store, URLSearchParams, matchMedia: window.matchMedia, setTimeout, Date, JSON, Math, console });
  const now = () => { seen.push(nodes.qCount.textContent + ' ' + (texts(nodes.qBody, 'h2')[0] || '')); };
  now(); for (const t of taps) { const b = buttons(nodes.qBody).find(b => b.textContent === t); assert.ok(b, `no button "${t}" on: ${seen.at(-1)}`); b.on.click(); now(); }
  return { seen, results: window.dataLayer.filter(e => /^quiz_(not_)?qualified/.test(e.event)).map(e => e.result) };
}
test('the survey reads exactly as the partner’s own page, with California added last', () => {
  const { q, w } = survey(), say = Object.fromEntries(q.map(x => [x.text, x.opts.map(o => o[1])]));
  assert.deepEqual(say, {
    'What kind of accident did you have?': ['Car Accident', 'Motorcycle Accident', 'Trucking Accident', 'Construction Accident', 'Pedestrian Accident', 'Bicycle Accident', 'Slip/Trip and Fall'],
    'Were you Injured?': ['I have bad injuries', 'I have minor injuries', "I don't feel any pain", 'I already received medical treatment'],
    'Do you think an injury might develop from the accident?': ['Yes', 'Not at all, it was only the car'],
    'Did you receive medical treatment within the 30 days of the accident?': ['Yes', 'No'],
    "Who's fault was the accident?": ['It was their fault', 'My fault'],
    'When did the accident take place?': ['Within the last 7 days', '8–30 days ago', '1–6 months ago', '7–12 months ago', '13-18 months ago', 'More than 18 months ago'],
    'Do you currently have a lawyer?': ['No', 'Yes, but I want to switch'],
    'Did the accident happen in California?': ['Yes', 'No'] });
  assert.deepEqual(q.map(x => x.key), ['vehicle', 'injured', 'delayed_injury', 'treatment', 'fault', 'when', 'lawyer', 'state']);
  assert.deepEqual(q.map(x => x.dq || []).flat(), ['me', 'other']);
  assert.equal(w.CA_CAR.criteria_confirmed, true); assert.equal(w.CA_CAR.handover_on, false);
  assert.deepEqual(survey(s => s.replace('criteria_confirmed: true', 'criteria_confirmed: false')).q[0].review, q[0].opts.map(x => x[0]), 'one switch holds everyone');
  assert.doesNotMatch(read('index.html'), /event: 'accident_timing'/);
});
test('a clear fit goes over, anything else is held or turned away, and the later-injury question shows only after no pain', () => {
  const fit = ['Car Accident', 'I have minor injuries', 'Yes', 'It was their fault', '8–30 days ago', 'No', 'Yes'], swap = (i, v) => fit.map((x, n) => n === i ? v : x);
  const ok = walk(fit); assert.deepEqual(ok.results, ['QUALIFIED']); assert.ok(!ok.seen.some(x => /might develop/.test(x))); assert.equal(ok.seen[0].slice(0, 6), '1 of 7'); assert.equal(ok.seen[6].slice(0, 6), '7 of 7');
  assert.deepEqual(walk(swap(1, 'I already received medical treatment')).results, ['QUALIFIED']);
  assert.deepEqual(walk(swap(1, 'I have bad injuries')).results, ['QUALIFIED']);
  for (const [i, v] of [[0, 'Motorcycle Accident'], [2, 'No'], [4, '13-18 months ago'], [4, 'More than 18 months ago'], [5, 'Yes, but I want to switch']]) assert.deepEqual(walk(swap(i, v)).results, ['FIRM_REVIEW'], v);
  for (const [i, v] of [[3, 'My fault'], [6, 'No']]) { const r = walk(swap(i, v)); assert.deepEqual(r.results, ['NOT_A_FIT'], v); assert.match(r.seen.join(' '), /not-a-match/); }
  const no = walk(['Car Accident', "I don't feel any pain", 'Yes', ...fit.slice(2)]); assert.equal(no.seen[2], '3 of 8 Do you think an injury might develop from the accident?'); assert.deepEqual(no.results, ['FIRM_REVIEW']);
  // Going back and changing "no pain" to an injury drops the follow-up answer.
  const back = walk(['Car Accident', "I don't feel any pain", 'Yes', '← Back', '← Back', 'I have minor injuries', ...fit.slice(2)]); assert.deepEqual(back.results, ['QUALIFIED']);
});
test('direct call dials only the approved line on the open non-test page', () => {
  const run = (edit=s=>s,search='') => { const num = {}, a = { querySelector: () => num, addEventListener() {}, removeAttribute(k) {delete this[k]}, setAttribute() {} }, box = { hidden: false, dataset: {}, querySelector: () => a };
    const w = { location: { hostname: 'doihaveaclaim.ai', search }, document: { querySelectorAll: () => [box] } };
    vm.runInNewContext(edit(read('partner.js')), { window: w }); w.CA_CAR.fillCalls(); return { href: a.href, text: num.textContent, hidden: box.hidden }; };
  assert.deepEqual(run(), { href: 'tel:+13239528602', text: '(323) 952-8602', hidden: false });
  assert.equal(run(shut).hidden, false);assert.equal(run(shut).href,undefined);
  assert.equal(run(s => s.replace('call_ready: true', 'call_ready: false')).hidden, true);
  assert.deepEqual(run(undefined, '?test=1'), { href: undefined, text: '(323) 952-8602', hidden: false }, 'a marked test shows the number and cannot dial it');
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
