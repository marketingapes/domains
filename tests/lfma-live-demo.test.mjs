// Wednesday live demo page (lfma/live-demo). Run: node --test tests/lfma-live-demo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../lfma/live-demo/index.html', import.meta.url), 'utf8');
const cfgSrc = fs.readFileSync(new URL('../lfma/live-demo/config.js', import.meta.url), 'utf8');
const ctx = { window: {} }; vm.runInNewContext(cfgSrc, ctx); const C = ctx.window.DEMO_CONFIG;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');

test('noindex and GTM container present', () => {
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.equal((html.match(/GTM-NWVHNTVK/g) || []).length, 2);
});
test('one conversion: demo sign-up posts to the LFMA contact hook tagged demo_signup, not the order hook', () => {
  assert.match(html, /source:'demo_signup'/);
  assert.match(C.endpoint, /2mvwbgxa755d9vvbkfhdcin9nrstepk4$/);
  assert.doesNotMatch(cfgSrc + html, /dwzmtn5xbkdrt6pjvli9jgy3auppobbi/);
  assert.match(html, /event:'generate_lead'/);
});
test('checkout stays off and Sofia call screen is off by default and unwired', () => {
  assert.equal(C.checkoutEnabled, false);
  assert.equal(C.sofiaCall, false);
  assert.match(html, /id="sCall"[^>]*hidden/);
  assert.match(html, /type="submit" disabled aria-disabled="true">Call me now/);
});
test("demo time is the one Kyle picked: Wed Dec 16, 11 AM PT", () => { assert.equal(C.demoTime, "11:00 AM PT (2:00 PM ET)"); assert.equal(C.demoDate, "Wednesday, December 16"); });
test('proof wording: under $100 per signed case, never an exact signed-case price', () => {
  assert.match(text, /&lt; \$100/);
  assert.doesNotMatch(text, /\$90|\$10\.37|\$70 per/);
});
test('copy rules: no em dashes, no "leads", founder voice', () => {
  assert.doesNotMatch(html, /—/);
  assert.doesNotMatch(text, /\bleads?\b/i);
  assert.match(text, /my AI intake agent/);
});
test('no fixed or sticky bottom bar', () => {
  const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1];
  assert.doesNotMatch(css, /bottom:\s*0[;}]/);
  assert.doesNotMatch(css, /position:\s*sticky/);
});
test('CAN-SPAM footer and network link', () => {
  assert.match(text, /2020 Monte Vista Drive, Vista, CA 92084/);
  assert.match(text, /reply "unsubscribe"/);
  assert.match(html, /https:\/\/marketingapes\.com\/network\//);
});
test('no blocked names', () => {
  for (const n of ['phillips', 'glassman', 'vanderhahn', 'olivia', 'alicia', 'elesha', 'law di gras']) assert.doesNotMatch(text.toLowerCase(), new RegExp(n));
});
