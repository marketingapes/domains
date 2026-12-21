// California Car Accident check: offline contract checks. No network, no real submissions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../dihac/car-accident/california/', import.meta.url);
const read = p => readFileSync(new URL(p, dir), 'utf8');
const pages = ['index.html', 'thank-you/index.html', 'not-a-match/index.html'];
function partner(hostname, edit = s => s) {
  const w = { location: { hostname }, document: { querySelectorAll: () => [] } };
  vm.runInNewContext(edit(read('partner.js')), { window: w }); return w.CA_CAR;
}
const fill = s => s.replace("partner_name: ''", "partner_name: 'Test Partner'").replace("responsible_firm: ''", "responsible_firm: 'Test Firm'")
  .replace("responsible_city: ''", "responsible_city: 'Los Angeles'").replace("partner_disclaimer: ''", "partner_disclaimer: 'Test disclaimer.'").replace('criteria_confirmed: false', 'criteria_confirmed: true');
test('stays closed in production until everything the partner owes us is filled in', () => {
  assert.equal(partner('doihaveaclaim.ai').closed, true);
  assert.equal(partner('doihaveaclaim.ai', fill).closed, false);
  assert.equal(partner('preview.onrender.com').closed, false);
  for (const k of ['Test Partner', 'Test Firm', 'Los Angeles', 'Test disclaimer.'])
    assert.equal(partner('doihaveaclaim.ai', s => fill(s).replace(`'${k}'`, "''")).closed, true, k);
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
});
test('timing is the first question and the cutoff is one year', () => {
  const h = read('index.html'); const q = h.slice(h.indexOf('var Q = ['));
  assert.match(q, /^var Q = \[\s*\{ key: 'when'/); assert.match(read('partner.js'), /recent_cutoff: '6_12mo'/);
});
