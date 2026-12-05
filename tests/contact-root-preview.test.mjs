import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const BRANDS = ['ddm','fplb','px','cgg','toss','ri'];
test('sliq restores the Final Expense homepage and keeps archived lead routes disconnected', () => {
  const read = file => fs.readFileSync(path.join(ROOT, 'sliq', file), 'utf8');
  const home = read('index.html');
  assert.match(read('fe-quote.html'), /http-equiv="refresh" content="0; url=\/"/);
  assert.match(home, /Don't leave your family with the bill\./);
  assert.doesNotMatch(home, /http-equiv=["']refresh|location\.replace/);
  assert.doesNotMatch(read('_redirects'), /^\/\s+\/preview\//m);
  assert.match(read('ads.txt'), /google\.com, pub-5194583669093303, DIRECT, f08c47fec0942fa0/);
  // Homepage runs the live consultation form (Kyle, 2026-11-27): Make hook only, consent under the
  // button covering texts + AI calls, success only on a stored receipt with the same request ID.
  assert.match(home, /<form id="sliqForm"/);
  assert.match(home, /https:\/\/hook\.us2\.make\.com\/47tjn1p7o752a7s98nvq15sjv2x2l9fc/);
  assert.match(home, /including calls from an AI assistant and automated technology/);
  assert.match(home, /Reply STOP to opt out/);
  assert.match(home, /j\.stored===true&&j\.requestId===rid/);
  assert.doesNotMatch(home, /hooks\.zapier\.com|cdn\.callrail\.com/i);
  for (const file of ['fe-call.html', 'fe-options.html']) {
    const html = read(file);
    assert.match(html, /Online requests are temporarily unavailable/);
    assert.match(html, /href="\/contact\.html"/);
    assert.doesNotMatch(html, /<form\b|hooks\.zapier\.com|cdn\.callrail\.com/i);
  }
  for (const file of ['privacy.html', 'terms.html', 'ccpa.html']) {
    assert.doesNotMatch(read(file), /<form\b|hooks\.zapier\.com/i);
  }
});

for (const slug of BRANDS) {
  // Root is now the real content site (docs/ADSENSE-SITE-SPEC.md); /preview/ is retired.
  test(`${slug} root is the content site and retires preview`, () => {
    const html = fs.readFileSync(path.join(ROOT, slug, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /location\.replace\("\/preview\/"\)/);
    assert.ok(fs.existsSync(path.join(ROOT, slug, 'contact.html')));
    const redir = fs.readFileSync(path.join(ROOT, slug, '_redirects'), 'utf8');
    assert.match(redir, /\/preview\/\*\s+\/\s+301/);
  });
  // 2026-09-24: the retired preview form no longer ships the public Make capture hook (LEG-1/AFF-6);
  // with no endpoint the script refuses to send instead of POSTing to the page itself.
  test(`${slug} retired preview form exposes no endpoint and fails closed`, () => {
    const js = fs.readFileSync(path.join(ROOT, slug, 'preview', 'intake.js'), 'utf8');
    assert.match(js, /INTAKE_ENDPOINT\|\|C\.ENDPOINT/);
    assert.match(js, /if\(!HOOK\)\{const e=Error\('intake_disabled'\)/);
    const cfg = fs.readFileSync(path.join(ROOT, slug, 'preview', 'config.js'), 'utf8');
    assert.match(cfg, /"ENDPOINT"\s*:\s*""/);
    assert.doesNotMatch(cfg, /hook\.us2\.make\.com/);
  });
}

for (const slug of BRANDS) {
  test(`${slug} robots allows the site and blocks retired preview`, () => {
    const robots = fs.readFileSync(path.join(ROOT, slug, 'robots.txt'), 'utf8');
    assert.match(robots, /^Allow: \/$/m);
    assert.match(robots, /Disallow: \/preview\//);
    assert.doesNotMatch(robots, /<<<<<<</);
  });
  test(`${slug} declares existing AdSense publisher`, () => {
    const ads = fs.readFileSync(path.join(ROOT, slug, 'ads.txt'), 'utf8');
    assert.match(ads, /google\.com, pub-5194583669093303, DIRECT, f08c47fec0942fa0/);
    const robots = fs.readFileSync(path.join(ROOT, slug, 'robots.txt'), 'utf8');
    assert.match(robots, /^Allow: \/(ads\.txt)?$/m);
  });
}
