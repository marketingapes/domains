// LFMA human gate logic, no browser: runs lfma/assets/human-gate.js against a stub window and checks when tags load.
// Run: node tests/lfma-human-gate.test.mjs   (the real-browser check is tests/lfma-human-gate.browser.cjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SRC = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lfma', 'assets', 'human-gate.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeEnv({ attrs = { 'data-gtm': 'GTM-TEST', 'data-ga4': 'G-TEST' }, webdriver = false, ua = 'Mozilla/5.0 (Macintosh) Chrome/131', screen = [1470, 956], visible = 'visible', host = 'lawfirmmarketingapes.com' } = {}) {
  const listeners = {}, docListeners = {}, added = [];
  const on = (map) => (t, fn) => { (map[t] = map[t] || []).push(fn); };
  const document = {
    currentScript: { getAttribute: (k) => attrs[k] },
    visibilityState: visible, title: 'T',
    head: { appendChild: (el) => added.push(el.src) },
    createElement: () => ({}),
    addEventListener: on(docListeners),
  };
  const location = { href: 'https://' + host + '/', hostname: host };
  const window = { document, location, navigator: { webdriver, userAgent: ua }, screen: { width: screen[0], height: screen[1] }, scrollY: 0, addEventListener: on(listeners), setTimeout, Date, Math, Object, encodeURIComponent };
  window.window = window;
  const ctx = vm.createContext({ window, document, navigator: window.navigator, location, setTimeout, Date, Math, Object, encodeURIComponent });
  vm.runInContext(SRC, ctx);
  const fire = (t, ev = {}) => (listeners[t] || []).forEach((fn) => fn({ isTrusted: true, ...ev }));
  const events = () => window.dataLayer.map((e) => (e && e[0] === 'event') ? 'gtag:' + e[1] : (e && e.event) || '');
  return { window, fire, added, events };
}

// 1. Automation flag, bot UA, 800x600: blocked, nothing loads even on a click.
for (const opt of [{ webdriver: true }, { ua: 'Mozilla/5.0 HeadlessChrome/131' }, { screen: [800, 600] }, { host: 'lfma-site.onrender.com' }, { host: 'localhost' }]) {
  const e = makeEnv(opt); e.fire('pointerdown', { pointerType: 'mouse' }); await sleep(2700);
  assert.equal(e.added.length, 0, JSON.stringify(opt)); assert.ok(e.window.EE_HUMAN.blocked);
}
// 2. Scanner: straight mouse line, no turn. Nothing.
{ const e = makeEnv({ screen: [1920, 1080] }); for (let i = 0; i <= 12; i++) e.fire('mousemove', { clientX: 10 + i * 70, clientY: 10 + i * 45 }); await sleep(2700); assert.equal(e.added.length, 0); }
// 3. A wandering mouse alone is not enough; mouse + scroll is, and not before 2.5 s.
{ const e = makeEnv(); const pts = [[100,100],[160,120],[230,150],[300,170],[260,200],[200,230],[150,260],[210,280],[280,300]];
  pts.forEach(([x, y]) => e.fire('mousemove', { clientX: x, clientY: y })); await sleep(300); assert.equal(e.added.length, 0, 'mouse alone');
  e.window.scrollY = 120; e.fire('scroll'); await sleep(300); assert.equal(e.added.length, 0, 'opened before 2.5 s');
  await sleep(2200); assert.deepEqual(e.added, ['https://www.googletagmanager.com/gtm.js?id=GTM-TEST'], 'Tag Manager once, no second GA4 tag');
  const ev = e.events(); assert.ok(ev.indexOf('gtm.js') >= 0 && ev.indexOf('gtm.js') < ev.indexOf('human_verified'), ev.join(','));
  assert.ok(!ev.includes('gtag:page_view') && !ev.includes('ee_human'), 'page_view is Tag Manager\'s job: ' + ev.join(','));
  assert.equal(e.window.EE_HUMAN.how(), 'mouse+scroll'); }
// 4. Click, touch: open after 2.5 s. Untrusted click: never.
{ const e = makeEnv(); e.fire('pointerdown', { pointerType: 'mouse' }); await sleep(2700); assert.equal(e.added.length, 1); assert.equal(e.window.EE_HUMAN.how(), 'click'); }
{ const e = makeEnv({ screen: [390, 844] }); e.fire('touchstart'); await sleep(2700); assert.equal(e.added.length, 1); }
{ const e = makeEnv(); e.fire('pointerdown', { pointerType: 'mouse', isTrusted: false }); await sleep(2700); assert.equal(e.added.length, 0); }
// 5. Hidden tab: waits until visible.
{ const e = makeEnv({ visible: 'hidden' }); e.fire('keydown'); await sleep(2700); assert.equal(e.added.length, 0); }
// 6. A form send opens it at once, and onOpen callbacks run once.
{ const e = makeEnv(); let n = 0; e.window.EE_HUMAN.onOpen(() => n++); e.window.EE_HUMAN.open('form_submit'); e.window.EE_HUMAN.open('again');
  assert.equal(e.added.length, 1); assert.equal(n, 1); let m = 0; e.window.EE_HUMAN.onOpen(() => m++); assert.equal(m, 1); }
// 7. LFMA never counts in Best Tort Lawyers' Analytics, which rides on the shared Google Ads tag.
{ const e = makeEnv(); assert.equal(e.window['ga-disable-G-CTY3Z0DZ5K'], true); }
// 8. A page with no Tag Manager uses its own GA4 tag, which then sends the page_view, still only for a person.
{ const e = makeEnv({ attrs: { 'data-ga4': 'G-TEST' } }); await sleep(2700); assert.equal(e.added.length, 0);
  e.fire('keydown'); await sleep(2700); assert.deepEqual(e.added, ['https://www.googletagmanager.com/gtag/js?id=G-TEST']);
  assert.ok(e.window.dataLayer.some((a) => a && a[0] === 'config' && a[1] === 'G-TEST')); }
console.log('lfma human gate: ALL PASS');
