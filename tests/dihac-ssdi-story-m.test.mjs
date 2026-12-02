// /ssdi/m/ (story page) must keep the wire contract of /ssdi/: same endpoint, fields, consent text, criteria, copy and tags.
// Static check, no browser, no network. The browser run is tests/dihac-ssdi-story-m.browser.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const a = read('dihac/ssdi/index.html'), b = read('dihac/ssdi/m/index.html'), js = read('dihac/ssdi/m/story.js'), quiz = read('dihac/_quiz/quiz.js');
const cfg = h => h.slice(h.indexOf('window.BTL_CAMPAIGN'), h.indexOf('</script>', h.indexOf('window.BTL_CAMPAIGN')));
const disclosure = h => h.match(/<p class="disclosure" id="disclosure"[^>]*>([\s\S]*?)<\/p>/)[1].replace(/\s+/g, ' ').trim();

test('m config equals the /ssdi/ config except page_id', () => {
  assert.equal(cfg(b), cfg(a).replace("page_id: 'dihac-ssdi-check',", "page_id: 'dihac-ssdi-check-m',"));
});
test('consent / TCPA text is byte-identical to /ssdi/', () => {
  assert.equal(disclosure(b), disclosure(a));
  assert.match(disclosure(b), /you agree <span data-tf-element-role="consent-advertiser-name">DoIHaveAClaim\.ai \(Marketing Apes\)<\/span> may call or text you about firms taking claims like yours/);
});
test('form field names, ids and TrustedForm roles match /ssdi/', () => {
  const f = h => [...h.matchAll(/<(?:input|button)[^>]*?(?:name|id)="([^"]+)"/g)].map(m => m[1]).filter(x => /^(first_name|last_name|phone|email|xxTrusted|submitBtn)/.test(x)).sort();
  assert.deepEqual(f(b), f(a));
  for (const t of ['data-tf-element-role="submit-text"', 'data-tf-element-role="consent-language"', 'data-tf-element-role="consent-advertiser-name"', 'id="tfSubmitText"']) assert.ok(b.includes(t), t);
});
test('tags: GTM id and prod-host guard unchanged, TrustedForm loaded by the script, no new third-party scripts', () => {
  const gtm = h => h.match(/GTM-[A-Z0-9]+/)[0];
  assert.equal(gtm(b), gtm(a));
  assert.ok(b.includes("location.hostname==='doihaveaclaim.ai'"));
  assert.ok(js.includes('api.trustedform.com/trustedform.js?field=xxTrustedFormCertUrl&use_tagged_consent=true'));
  assert.deepEqual([...b.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1].replace(/\?.*/, '')), ['story.js']);
  assert.doesNotMatch(b, /fonts\.googleapis|<link[^>]+rel="preconnect"/);
});
test('submit, attribution and outcome blocks are copied from quiz.js unchanged', () => {
  const grab = (src, from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, from); return src.slice(i, j).replace(/\s+/g, ' '); };
  assert.equal(grab(js, 'var AK =', 'function cookie'), grab(quiz, 'var AK =', 'function cookie'));
  assert.equal(grab(js, 'function attribution()', '/* ---- screens'), grab(quiz, 'function attribution()', '/* ---- quiz'));
  assert.equal(grab(js, 'function allowed(q)', 'function answered'), grab(quiz, 'function allowed(q)', 'function progress'));
  assert.equal(grab(js, 'var payload = {', 'pending = true;'), grab(quiz, 'var payload = {', 'pending = true;'));
  assert.equal(grab(js, "fetch(C.endpoint", "kind: nf"), grab(quiz, "fetch(C.endpoint", "kind: nf"));
});
test('story copy reuses the /ssdi/ screens verbatim', () => {
  const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const ta = text(a), tb = text(b);
  for (const s of ['Can’t work because of your health?', 'A free tool that checks your situation against the SSDI criteria firms are taking right now. Six taps.',
    'SSDI is money you already paid into.', 'If you worked and paid Social Security taxes, and a medical condition keeps you from working for a year or more, SSDI can pay you monthly.',
    'This free review is for you if…', 'You’re 48 to 64', 'You stopped working in the last five years', 'A doctor has treated your condition', 'You don’t get disability payments yet', 'You don’t already have a lawyer for it',
    'The paperwork is the hard part.', 'Applications ask for medical records, work history and deadlines that are easy to miss. A disability lawyer handles that. Their fees are set by federal rules and are usually paid only if you win.',
    'What happens next', 'Answer 6 quick questions', 'Tap answers. No medical records or Social Security number.', 'See your result right away', 'Before we ask for your number.',
    'If you qualify, you’re matched with a firm', 'A disability firm reviews it for free. No cost, no obligation.',
    'Rather talk? Call Sofia, our AI guide: 213-513-7977', 'Not a law firm. Not legal advice. Not affiliated with SSA.']) { assert.ok(ta.includes(s), 'missing in /ssdi/: ' + s); assert.ok(tb.includes(s), 'missing in /ssdi/m/: ' + s); }
});
test('m is a noindex variant that never claims to be the canonical /ssdi/', () => {
  assert.match(b, /<meta name="robots" content="noindex,follow">/);
  assert.match(b, /<link rel="canonical" href="https:\/\/doihaveaclaim\.ai\/ssdi\/m\/">/);
  assert.match(b, /<meta name="ee-page-id" content="dihac-ssdi-check-m">/);
});
