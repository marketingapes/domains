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
