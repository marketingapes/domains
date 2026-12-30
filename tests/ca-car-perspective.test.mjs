// California Car Accident Perspective page (lfma/portal/ca-car-accident): private, ships no data, names no client before sign-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../lfma/portal/ca-car-accident/' + p, import.meta.url), 'utf8');
const html = read('index.html'), js = read('app.js'), css = read('app.css');

test('private, scripts from this site only, talks only to the Perspective hub', () => {
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /script-src 'self'; style-src 'self'; connect-src 'self' https:\/\/perspective-s3b8\.onrender\.com;/);
  assert.match(html, /data-client="ca-car-accident" data-hub="https:\/\/perspective-s3b8\.onrender\.com"/);
  assert.doesNotMatch(html, /<script(?![^>]*src=)/); assert.doesNotMatch(html + js, /style="/, 'inline styles would be refused by the policy');
});
test('names no client, no phone number and no money before sign-in', () => {
  const all = html + js + css;
  assert.doesNotMatch(all, /loudr|leadprosper|phillips|glassman|go referral/i);
  assert.doesNotMatch(all, /\d{3}[-.) ]+\d{3}[-. ]\d{4}/); assert.doesNotMatch(all, /payout|budget|cost per/i);
  assert.doesNotMatch(js, /localStorage/); assert.match(js, /const mine = session/);
});
test('branding is taken only as valid colors and an image data address', () => {
  assert.match(js, /\/\^#\[0-9a-f\]\{6\}\$\/i/); assert.match(js, /data:image\\\/\(webp\|png\|jpeg\);base64/);
  assert.match(js, /signOut[\s\S]*brand\(null\)/);
});
test('test entries sit in their own section and out of every count', () => {
  assert.match(js, /const real = feed\.leads\.filter\(p => !p\.is_test\)/); assert.match(js, /n = f => real\.filter\(f\)\.length/);
  assert.match(js, /Every person we sent you/); assert.match(js, /Made by us to check the path/);   // Kyle 2026-12-21: leave the records part as it was

});
test('plain words, no dashes, never "leads" in the copy', () => {
  const copy = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/feed\.leads|basic\/leads/g, '');
  assert.doesNotMatch(copy, /\blead(s)?\b/i); assert.doesNotMatch(html + js, /[\u2013\u2014]/); assert.doesNotMatch(html + js, /\bMVA\b/);
});
test('the ads and the page come with the feed: own pictures only, and a link to our own page only', () => {
  for (const f of ['a', 'b', 'c', 'd', 'page']) assert.ok(readFileSync(new URL(`../lfma/portal/ca-car-accident/ads/${f}.webp`, import.meta.url)).length > 10000, f);
  assert.match(js, /const s = feed\.showcase; if \(!s\) return ''/); assert.match(js, /\^https:\\\/\\\/doihaveaclaim\\\.ai/);
  assert.match(html, /img-src 'self' data:;/);
});
test('the results key: shown only when the feed allows it, kept nowhere, gone at sign-out', () => {
  assert.match(js, /if \(!feed\.results_api\) return ''/); assert.match(js, /signOut[\s\S]*?Object\.assign\(api, \{key: ''/);
  assert.doesNotMatch(js, /setItem\([^)]*api/); assert.doesNotMatch(js, /api\/results|person_id/, 'the guide comes with the signed-in feed');
});
test('someone who rang the intake line directly is never shown as a talk with Sofia or as qualified by us', () => {
  assert.match(js, /const direct = p => p\.kind === 'phone' && \/intake team\/\.test/);
  assert.match(js, /direct\(p\) \? 'About this person' : p\.kind === 'phone' \? 'What they told Sofia'/);
  assert.match(js, /if \(direct\(p\)\) return `<h3>Consent<\/h3>/); assert.doesNotMatch(js, /Qualified by phone/);
});
