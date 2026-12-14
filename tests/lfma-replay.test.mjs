// Always-on replay page (lfma/replay): watch, then pay. Run: node --test tests/lfma-replay.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../lfma/replay/index.html', import.meta.url), 'utf8');
const cfgSrc = fs.readFileSync(new URL('../lfma/replay/config.js', import.meta.url), 'utf8');
const loudr = fs.readFileSync(new URL('../lfma/loudr/config.js', import.meta.url), 'utf8');
const ctx = { window: {} }; vm.runInNewContext(cfgSrc, ctx); const C = ctx.window.REPLAY_CONFIG;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');

test('noindex, GTM container and first-party click capture present', () => {
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.equal((html.match(/GTM-NWVHNTVK/g) || []).length, 2);
  assert.match(html, /<script src="\/assets\/ee-click\.js\?v=1" defer data-site="lfma"/);
  assert.equal(fs.readFileSync(new URL('../lfma/assets/ee-click.js', import.meta.url), 'utf8'),
    fs.readFileSync(new URL('../tools/ee-click/ee-click.js', import.meta.url), 'utf8'));
});
test('ships safe: no video yet, checkout off, Sofia call screen off and unwired', () => {
  assert.equal(C.videoUrl, null);
  assert.equal(C.checkoutEnabled, false);
  assert.equal(C.sofiaCall, false);
  assert.match(html, /id="sCall"[^>]*hidden/);
  assert.match(html, /type="submit" disabled aria-disabled="true">Call me now/);
  assert.match(html, /id="pay" href="#"[^>]*aria-disabled="true"/);
});
test('checkout is the same QuickBooks link as the live LOUDR page, and only QuickBooks links can open', () => {
  const id = (s) => (s.match(/scs-v1-[a-z0-9-]+/) || [])[0];
  assert.ok(id(cfgSrc)); assert.equal(id(cfgSrc), id(loudr));
  assert.match(html, /\^https:\\\/\\\/connect\\\.intuit\\\.com\\\//);
});
test('one time $2,500, ad spend separate, cap of 100 firms', () => {
  assert.match(text, /\$2,500 <small>once<\/small>/);
  assert.match(text, /Ad budget separate/);
  assert.match(text, /No automatic renewal/);
  assert.equal(C.cap, 100);
});
test('watch and pay events are tracked', () => {
  for (const e of ['replay_play', 'replay_progress', 'replay_complete', 'replay_chapter', 'replay_offer_shown', 'begin_checkout', 'checkout_blocked']) assert.match(html, new RegExp("event:'" + e + "'"));
});
test('proof wording: under $100 per signed case, never an exact signed-case price', () => {
  assert.match(text, /&lt; \$100/);
  assert.doesNotMatch(text, /\$90|\$10\.37|\$70 per/);
});
test('copy rules: no em dashes, no "leads", founder voice, no fake live counts', () => {
  assert.doesNotMatch(html, /—/);
  assert.doesNotMatch(text, /\bleads?\b/i);
  assert.match(text, /my AI intake agent/);
  assert.doesNotMatch(text, /watching now|attendees online|spots left/i);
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
