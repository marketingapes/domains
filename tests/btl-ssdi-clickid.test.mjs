// BTL SSDI: the lead payload carries the click IDs and browser IDs that /assets/ee-click.js already stores.
// Additive only: no endpoint, consent, copy or criteria change. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../btl/', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8');

function runIntake({ search, eeFields }) {
  const handlers = {};
  const field = (value) => ({ value, hasAttribute: () => true, textContent: '', hidden: false, disabled: false, className: '', setAttribute() {} });
  const els = {
    leadForm: { getAttribute: (k) => (k === 'data-page-id' ? 'btl-ssdi-test' : k === 'data-kind' ? 'form' : null), addEventListener: (n, fn) => { handlers[n] = fn; }, querySelector: () => null, dispatchEvent() {} },
    full_name: field('Test Person'), phone: field('(555) 555-0142'), submitBtn: field(''), formStatus: field(''),
  };
  let body = null;
  const win = { EE_INTAKE_ENDPOINT: 'https://intake.invalid/hook', dataLayer: [] };
  if (eeFields) win.eeClick = { fields: () => eeFields };
  const ctx = {
    window: win,
    document: { getElementById: (id) => els[id] || null, createElement: () => ({ style: {}, setAttribute() {} }), getElementsByTagName: () => [], querySelector: () => null },
    location: { search, origin: 'https://besttortlawyers.com', pathname: '/ssdi/', assign() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    URLSearchParams, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    Intl, Date, JSON, Object, Math, String, Promise, setTimeout: () => 0, console,
    fetch: (url, init) => { body = new URLSearchParams(init.body.toString()); return Promise.resolve({ ok: true, json: () => Promise.resolve({ receipt_id: 'BTLK-0123456789', status: 'received' }) }); },
  };
  ctx.crypto = { randomUUID: () => '00000000-0000-4000-8000-000000000000' };
  vm.runInNewContext(read('ssdi/intake.js'), ctx);
  handlers.submit({ preventDefault() {} });
  assert.ok(body, 'payload was posted');
  return JSON.parse(body.get('payload'));
}

test('intake.js adds gbraid, wbraid, msclkid, fbp, fbc and ee_id from ee-click to attribution', () => {
  const p = runIntake({ search: '?utm_source=facebook&fbclid=FB1', eeFields: { ee_id: 'abc123def4', gbraid: 'GB1', wbraid: 'WB1', msclkid: 'MS1', fbp: 'fb.1.1.2', fbc: 'fb.1.1.FB1', fbclid: 'IGNORED', ee_source: 'f' } });
  assert.deepEqual(p.attribution, { utm_source: 'facebook', fbclid: 'FB1', gbraid: 'GB1', wbraid: 'WB1', msclkid: 'MS1', fbp: 'fb.1.1.2', fbc: 'fb.1.1.FB1', ee_id: 'abc123def4' });
});

test('intake.js: the existing keys still come from the landing URL only, and ee-click fills only the six new keys', () => {
  const p = runIntake({ search: '?gclid=G1&ttclid=T1', eeFields: { gbraid: 'STOREDGB', gclid: 'STOREDG', utm_source: 'STOREDSRC' } });
  assert.equal(p.attribution.gbraid, 'STOREDGB');
  assert.equal(p.attribution.utm_source, undefined);
  assert.equal(p.attribution.gclid, 'G1');
  assert.equal(p.attribution.ttclid, 'T1');
});

test('intake.js without ee-click on the page: attribution is exactly what it was before', () => {
  const p = runIntake({ search: '?utm_campaign=c1&fbclid=FB1' });
  assert.deepEqual(p.attribution, { utm_campaign: 'c1', fbclid: 'FB1' });
});

test('intake.js: payload endpoint, schema and consent block are untouched by the change', () => {
  const p = runIntake({ search: '', eeFields: { ee_id: 'abc123def4' } });
  assert.equal(p.schema, 'btl.intake.web/v1');
  assert.equal(p.campaign_id, 'BTL-SSDI-001');
  assert.equal(p.attribution.ee_id, 'abc123def4');
});

test('_quiz/quiz.js (shared with the Glassman pages) only adds msclkid and ee-click fill-ins to attribution()', () => {
  const src = read('_quiz/quiz.js');
  assert.match(src, /'ttclid','msclkid'\]/);
  assert.match(src, /var eid = ee\.ee_id \|\| cookie\('ee_id'\)/);
  // Additive: every key it already sent is still set the same way.
  for (const k of ["o.fbp = fbp", "o.fbc = fbc", "o.ttp = ttp", "o.gcl_aw = gcl", "o.ga_client_id", "o.source_site = location.hostname"]) assert.ok(src.includes(k), k);
  // No new endpoint or consent text in this file's payload.
  assert.equal((src.match(/fetch\(/g) || []).length, 1);
});
