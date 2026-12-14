import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const SITES = ['lfma','ma','leadapes','btl','nil','dihac','dma'];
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
  test(s + ': checkout stays off (checkoutUrl null)', () => { assert.match(cfg, /"checkoutUrl": null/); });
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
  test(s + ': offer terms match the draft ($2,500 once, ad spend separate, no auto renewal, closes Dec 18)', () => {
    assert.match(html, /\$2,500 <small>once/); assert.match(html, /Ad spend is separate/); assert.match(html, /No automatic renewal/); assert.match(html, /Friday, December 18/);
  });
}
