// A sign-up pushed before Tag Manager starts never reaches TikTok or the server route
// (seen Dec 22: 0 TikTok sign-ups on besttortlawyers.com since Nov 24). Tag Manager must start first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const RECEIPT = 'BTLK-0123456789';
const PAGES = {
  'btl/ssdi/b/thank-you': ['besttortlawyers.com', 'btl_ty', { campaign_id: 'BTL-SSDI-001', kind: 'lead', real: true }],
  'btl/glassman/ssdi/b/thank-you': ['besttortlawyers.com', 'btl_ty', { campaign_id: 'GLASSMAN-SSDI-002', kind: 'lead', real: true }],
  'btl/bexley-crane/tx-mva/thank-you': ['besttortlawyers.com', 'btl_ty', { campaign_id: 'BEXLEYCRANE-TX-MVA-001', kind: 'lead', real: true }],
  'btl/vanderhahn/multiplan/thank-you': ['besttortlawyers.com', 'ee_mp_thanks', { conv: true, real: true, kind: 'qualified' }],
  'dihac/ssdi/review/thank-you': ['doihaveaclaim.ai', 'btl_ty', { campaign_id: 'BTL-SSDI-001', kind: 'lead', real: true }],
  'dihac/ssdi/glassman/thank-you': ['doihaveaclaim.ai', 'btl_ty', { campaign_id: 'GLASSMAN-SSDI-002', kind: 'lead', real: true }],
};
const ALL = [...Object.keys(PAGES), 'btl/vanderhahn/fractional-gc/thank-you', 'btl/glassman/ssdi/thank-you',
  'btl/ssdi/thank-you', 'btl/confirm', 'dihac/confirm'];
const html = (p) => readFileSync(new URL(`../${p}/index.html`, import.meta.url), 'utf8');

for (const page of ALL) {
  test(`${page}: Tag Manager starts before the sign-up event, once`, () => {
    const s = html(page);
    const start = s.search(/event: ?'gtm\.js'/);
    const lead = page.endsWith('/ssdi/thank-you') ? s.indexOf('w.dataLayer.push(o)') : s.search(/push\(\{ ?event: ?'generate_lead'/);
    assert.ok(start > 0 && lead > start, 'gtm.js comes first');
    assert.equal(s.match(/event: ?'gtm\.js'/g).length, 1);
  });
}

for (const [page, [host, key, record]] of Object.entries(PAGES)) {
  const run = (hostname) => {
    const code = html(page).match(/<script>(\(function\(w,d\)[\s\S]*?)<\/script>/)[1];
    const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
    const sessionStorage = store();
    sessionStorage.setItem(key, JSON.stringify({ ...record, receipt: RECEIPT, at: Date.now() }));
    const scripts = [];
    const window = {};
    const el = () => ({ appendChild: (x) => scripts.push(String(x.src)) });
    const document = { createElement: () => ({}), head: el(), getElementsByTagName: () => [{ parentNode: { insertBefore: (x) => scripts.push(String(x.src)) } }] };
    vm.runInNewContext(code, { window, document, location: { hostname, search: '' }, sessionStorage, localStorage: store(), setInterval: () => 0, clearInterval() {}, fbq: () => {} });
    return { events: Array.from(window.dataLayer || []).map((e) => e.event), scripts };
  };
  test(`${page}: a real sign-up is pushed once, after Tag Manager`, () => {
    const { events, scripts } = run(host);
    assert.equal(events[0], 'gtm.js');
    assert.deepEqual(events.filter((e) => e === 'generate_lead'), ['generate_lead']);
    assert.equal(scripts.filter((s) => s.includes('gtm.js')).length, 1);
  });
}
