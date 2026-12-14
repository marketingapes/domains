import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('lfma/real-results/index.html', 'utf8');
const cfg = readFileSync('lfma/real-results/config.js', 'utf8');
const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');

test('no em or en dashes', () => { assert.ok(!/[\u2014\u2013]/.test(html + cfg)); });
test('noindex, nofollow', () => { assert.match(html, /name="robots" content="noindex, nofollow"/); });
test('lead line, locked taglines present exactly', () => {
  assert.match(html, /These are our scrappy test campaigns\. Imagine what we can do\./);
  assert.match(html, /AI takes the 4 hours of the day <em>that suck\.<\/em>/);
  assert.match(html, /The missed calls, the follow-ups, the outreach you didn't want to do\./);
  assert.match(html, /The numbers you didn't want to look into\./);
  assert.match(html, /Let your staff take the holidays off\./);
});
test('lead line comes before the headline', () => { assert.ok(html.indexOf('scrappy test campaigns') < html.indexOf('<h1>')); });
test('no profanity', () => { assert.ok(!/\b(shit|shitty|fuck|damn|ass)\b/i.test(text)); });
test('first-week schedule has all five steps in order', () => {
  const order = ['You pay', 'Your page + Sofia', 'Ads go live', 'Sofia books to your calendar', 'Day 7: Perspective review'].map(x => html.indexOf(x));
  assert.ok(order.every(i => i > 0) && order.every((v, i) => i === 0 || v > order[i - 1]));
});
test('offer matches the QuickBooks checkout language exactly', () => {
  assert.match(html, /Marketing Apes Pilot/);
  assert.match(html, /Campaign build, results page, 30 days management\. Ad budget separate\. No volume guarantee\./);
  assert.match(html, /\$2,500 <small>once/); assert.match(html, /QuickBooks checkout/); assert.match(html, /Start the \$2,500 pilot/);
});
test('single QuickBooks checkout wired, button stays off (checkoutEnabled false)', () => {
  assert.match(cfg, /"checkoutUrl": "https:\/\/connect\.intuit\.com\/portal\/app\/CommerceNetwork\/view\/scs-v1-/);
  assert.match(cfg, /"checkoutEnabled": false/);
  assert.match(html, /C\.checkoutEnabled === true && C\.checkoutUrl/);
  assert.match(html, /aria-disabled="true"/);
});
test('verified numbers present, unverified numbers absent', () => {
  for (const v of ['$1,334.15', '$19.91', '>67<', '>18<', '>60<', '>9<']) assert.ok(html.includes(v), v);
  assert.ok(!html.includes('562.93'), 'MultiPlan spend has only one source');
  assert.ok(!html.includes('1,241.38') && !html.includes('756.31'), 'SSDI spend does not reconcile');
  assert.ok(!/\$267|\$89 per/.test(html), 'unreconciled cost per signed figures stay off');
  assert.match(html, /Not verified/);
});
test('never names firms or blocked parties', () => { assert.ok(!/phillips|glassman|vanderhahn|van der hahn|law di gras|elesha|litify|lawruler/i.test(html + cfg)); });
test('Sofia is spelled correctly', () => { assert.ok(!/Sof[ií]a?t[ií]a|Softia|Softía/.test(html)); assert.match(html, /Sofia/); });
test('network footer and CAN-SPAM address', () => {
  assert.match(html, /This site is part of the <a href="https:\/\/marketingapes\.com\/network\/">Marketing Apes Network<\/a>/);
  assert.match(html, /2020 Monte Vista Drive, Vista, CA 92084/);
});
test('no forms, no remote requests', () => { assert.ok(!/<form|fetch\(|XMLHttpRequest/.test(html)); });
