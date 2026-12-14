import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const SITES = ['lfma','ma','leadapes','btl','nil','dihac','dma','kg'];
const found = SITES.filter(s => existsSync(s + '/loudr/index.html'));

test('at least one loudr page exists', () => { assert.ok(found.length >= 1); });

for (const s of found) {
  const html = readFileSync(s + '/loudr/index.html', 'utf8');
  const cfg = readFileSync(s + '/loudr/config.js', 'utf8');
  test(s + ': no em or en dashes in copy', () => { assert.ok(!/[\u2014\u2013]/.test(html + cfg)); });
  test(s + ': noindex until Kyle approves', () => { assert.match(html, /name="robots" content="noindex, nofollow"/); });
  test(s + ': Marketing Apes Network footer line links to the network page', () => {
    assert.match(html, /This site is part of the <a href="https:\/\/marketingapes\.com\/network\/">Marketing Apes Network<\/a>/);
  });
  test(s + ': single QuickBooks checkout wired, button stays off (checkoutEnabled false)', () => {
    assert.match(cfg, /"checkoutUrl": "https:\/\/connect\.intuit\.com\/portal\/app\/CommerceNetwork\/view\/scs-v1-/);
    assert.match(cfg, /"checkoutEnabled": false/);
    assert.match(html, /C\.checkoutEnabled === true && C\.checkoutUrl/);
    assert.match(html, /id="pay" href="#" aria-disabled="true"/);
  });
  test(s + ': no guarantees or case-result claims', () => {
    assert.ok(!/guarantee(d)? (leads|cases|results|volume)/i.test(html.replace(/No guaranteed case volume[^.]*\./,'')));
    assert.ok(!/\$[0-9,]+ (settlement|recovered|verdict)/i.test(html));
  });
  test(s + ': Sofia is spelled correctly', () => { assert.ok(!/Sof[ií]a?t[ií]a|Softia|Softía/.test(html)); assert.match(html, /Sofia/); });
  test(s + ': consent box, CAN-SPAM address and unsubscribe line present', () => {
    assert.match(html, /id="consent"/); assert.match(html, /2020 Monte Vista Drive, Vista, CA 92084/); assert.match(html, /reply "unsubscribe"/);
  });
  test(s + ': never names the blocked parties', () => { assert.ok(!/phillips|law di gras|elesha/i.test(html + cfg)); });
  test(s + ': attribution fields carried (sid, subid, page_id)', () => { assert.match(html, /'sid'/); assert.match(html, /'subid'/); assert.match(cfg, /"pageId": "loudr-optin-/); });
  test(s + ': offer matches the QuickBooks checkout language exactly', () => {
    assert.match(html, /Marketing Apes Pilot/);
    assert.match(html, /Campaign build, results page, 30 days management\. Ad budget separate\. No volume guarantee\./);
    assert.match(html, /\$2,500 <small>once/); assert.match(html, /No automatic renewal/); assert.match(html, /Friday, December 18/);
    assert.match(html, /Start the \$2,500 pilot/);
  });
  test(s + ': old Test Drive name is gone', () => { assert.ok(!/test drive/i.test(html)); });
  test(s + ': proof strip: lead line, four locked taglines, verified numbers only, results link, no firm names', () => {
    assert.match(html, /These are our scrappy test campaigns\. Imagine what we can do\./);
    assert.match(html, /AI takes the 4 hours of the day <em>that suck\.<\/em>/);
    assert.match(html, /The missed calls, the follow-ups, the outreach you didn't want to do\./);
    assert.match(html, /The numbers you didn't want to look into\./);
    assert.match(html, /Let your staff take the holidays off\./);
    for (const v of ['$19.91', '$1,334.15', '67 leads', '9 + 1', '<time>60</time>']) assert.ok(html.includes(v), v);
    assert.ok(!/PLACEHOLDER/.test(html));
    for (const bad of ['562.93','1,241.38','756.31','$267','$89']) assert.ok(!html.includes(bad), bad);
    assert.match(html, /https:\/\/lawfirmmarketingapes\.com\/real-results\//);
    assert.ok(!/glassman|vanderhahn|nadrich|torticity|\$322|\$54/i.test(html));
  });
}

import vm from 'node:vm';
const GTM = { lfma:'GTM-NWVHNTVK', ma:'GTM-NMVJ33', leadapes:'GTM-M2CL2M7', btl:'GTM-PHC7459M', nil:'GTM-NKLD8KST', dihac:'GTM-WJCZF46W', dma:'GTM-WWD65KF', kg:'GTM-W3CTJQ' };
const EE = new Set(['ma','btl','kg']);
function inlineJs(html) { return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(x => x.includes('getElementById(\'optin\')')); }

// Minimal DOM so the real page script can run with a stubbed fetch. No network.
function runForm(html, fetchImpl) {
  const els = {};
  const mk = (id) => (els[id] ||= { id, value: '', checked: false, disabled: false, style: {}, textContent: '', className: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(ev, fn) { this['on' + ev] = fn; } });
  const fields = { firm: 'Test Firm', name: 'Test Person', email: 'sales@firm.com', phone: '', state: 'Arizona', case_type: 'Car accident', website_url: '', consent: '' };
  const form = mk('optin');
  form.elements = {};
  for (const [k, v] of Object.entries(fields)) { form.elements[k] = mk(k); form.elements[k].value = v; }
  form.elements.consent.checked = true;
  const document = { getElementById: mk, referrer: '' };
  const ctx = { document, window: {}, location: { search: '?sid=cw1214&subid=t1&utm_source=gmass&gclid=TESTGCLID&fbclid=TESTFBCLID', href: 'https://example.invalid/loudr/' }, URLSearchParams, fetch: fetchImpl, console };
  ctx.window.dataLayer = [];
  vm.createContext(ctx);
  vm.runInContext('window.LOUDR_CONFIG = ' + JSON.stringify({ endpoint: 'https://example.invalid/hook', checkoutEnabled: false, checkoutUrl: null, pageId: 'p', tenant: 't', domain: 'd', campaignId: 'c' }) + ';', ctx);
  vm.runInContext(inlineJs(html), ctx);
  return { form, els, ctx };
}
const tick = () => new Promise(r => setTimeout(r, 10));

for (const s of found) {
  const html = readFileSync(s + '/loudr/index.html', 'utf8');
  test(s + ': email check accepts sales@firm.com and rejects bad addresses', () => {
    const m = html.match(/!(\/\^\[\^@[^/]+\/)\.test\(v\('email'\)\)/);
    assert.ok(m, 'email regex found in page');
    const re = vm.runInNewContext(m[1]);
    assert.ok(re.test('sales@firm.com'), 'sales@firm.com should be accepted');
    assert.ok(re.test('first.last@example.org'));
    assert.ok(!re.test('not-an-email'));
    assert.ok(!re.test('a@b'));
  });
  test(s + ': site GTM container present' + (EE.has(s) ? ' and ee-click.js loaded' : ''), () => {
    assert.ok(html.includes('googletagmanager.com/gtm.js?id=\''+GTM[s]+'\'') || html.includes(GTM[s]), 'gtm ' + GTM[s]);
    if (EE.has(s)) assert.match(html, /<script src="\/assets\/ee-click\.js\?v=1" defer data-site="/);
  });
  test(s + ': payload keeps sid/utm and adds click IDs, firm and name aliases', () => {
    for (const k of ['\'sid\'', '\'gclid\'', '\'fbclid\'', '\'ttclid\'', '\'msclkid\'']) assert.ok(html.includes(k), k);
    assert.match(html, /firm:v\('firm'\), name:v\('name'\)/);
  });
  test(s + ': failed post shows an error, successful post shows thanks', async () => {
    const bad = runForm(html, async () => ({ ok: false, status: 500 }));
    bad.form.onsubmit({ preventDefault() {} });
    await tick();
    assert.notEqual((bad.els.done || {}).className, 'done on', 'thanks must not show on failure');
    assert.match(bad.els.msg.textContent, /did not send/);
    const net = runForm(html, async () => { throw new Error('network'); });
    net.form.onsubmit({ preventDefault() {} });
    await tick();
    assert.notEqual((net.els.done || {}).className, 'done on');
    let sent = null;
    const good = runForm(html, async (u, o) => { sent = JSON.parse(o.body); return { ok: true, status: 200 }; });
    good.form.onsubmit({ preventDefault() {} });
    await tick();
    assert.equal(good.els.done.className, 'done on');
    assert.equal(sent.email, 'sales@firm.com');
    assert.equal(sent.sid, 'cw1214');
    assert.equal(sent.gclid, 'TESTGCLID');
    assert.equal(sent.fbclid, 'TESTFBCLID');
    assert.equal(sent.firm, 'Test Firm');
  });
}
