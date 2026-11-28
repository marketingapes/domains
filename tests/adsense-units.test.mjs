// Clean AdSense units on article pages of the non-legal content brands (Kyle, Nov 28 2026).
// Generator: tools/adsense-units/inject.py. Rules are documented in its header.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUB = 'ca-pub-5194583669093303';
const SLOTS = new Set(['4634894864', '6844099110']); // both already serve live units on tonedntasty.com
const BRANDS = ['ddm', 'h2m', 'px', 'ri', 'tbrew', 'tnd', 'toss', 'wiwc'];
const AFFILIATE = /rel="[^"]*sponsored|amzn\.to|amazon\.[a-z.]+\/[^"]*tag=|anrdoezrs|jdoqocy|tkqlhce|kqzyfj|dpbolvw|awin1\.com|impact\.com|shareasale|class="[^"]*\b(offer|cta|affiliate|btn|button)\b/i;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const articlePages = (b) => walk(path.join(ROOT, b, 'articles')).filter((f) => /articles\/[^/]+\/index\.html$/.test(f.split(path.sep).join('/')));

for (const b of BRANDS) {
  test(`${b}: article pages carry 1-2 labeled, responsive, real-ID AdSense units between sections`, () => {
    const pages = articlePages(b);
    assert.ok(pages.length >= 12, `${b} articles`);
    for (const f of pages) {
      const html = fs.readFileSync(f, 'utf8');
      const rel = path.relative(ROOT, f);
      const units = [...html.matchAll(/<ins class="adsbygoogle"[^>]*>/g)];
      assert.ok(units.length >= 1 && units.length <= 2, `${rel}: ${units.length} units`);
      assert.ok(html.includes(`adsbygoogle.js?client=${PUB}`), `${rel}: loader`);
      assert.ok(html.includes(`name="google-adsense-account" content="${PUB}"`), `${rel}: account meta`);
      assert.equal([...html.matchAll(/<style id="ma-ad-css">/g)].length, 1, `${rel}: one style block`);
      assert.match(html, /\.ma-ad:has\(ins\[data-ad-status="unfilled"\]\)\{display:none\}/, `${rel}: collapses when unfilled`);
      for (const u of units) {
        assert.ok(u[0].includes(`data-ad-client="${PUB}"`), `${rel}: client`);
        const slot = u[0].match(/data-ad-slot="(\d+)"/)?.[1];
        assert.ok(SLOTS.has(slot), `${rel}: slot ${slot} is not an existing live slot`);
        assert.match(u[0], /data-ad-format="auto" data-full-width-responsive="true"/, `${rel}: responsive`);
        const at = u.index;
        const wrap = html.slice(html.lastIndexOf('<!--ma-ad:start-->', at), at);
        assert.match(wrap, /^<!--ma-ad:start--><div class="ma-ad" role="complementary" aria-label="Advertisement"><span class="ma-ad-label">Advertisement<\/span>$/, `${rel}: labeled wrapper`);
        const start = html.lastIndexOf('<!--ma-ad:start-->', at);
        const end = html.indexOf('<!--ma-ad:end-->', at) + '<!--ma-ad:end-->'.length;
        assert.match(html.slice(end, end + 4), /^<h2[ >]/, `${rel}: unit sits right before an h2, between sections`);
        assert.doesNotMatch(html.slice(Math.max(0, start - 700), start), AFFILIATE, `${rel}: unit is next to an affiliate link or button`);
        assert.doesNotMatch(html.slice(end, end + 250), AFFILIATE, `${rel}: unit is next to an affiliate link or button`);
      }
      if (units.length === 2) {
        const [a, c] = units.map((u) => u.index);
        assert.ok(html.slice(a, c).match(/<h2[ >]/g)?.length >= 2, `${rel}: units are not stacked`);
      }
    }
  });

  test(`${b}: no display units outside article pages (home, hubs, offers, guides, deals, tools, legal pages stay clean)`, () => {
    for (const f of walk(path.join(ROOT, b)).filter((x) => x.endsWith('.html'))) {
      const rel = path.relative(path.join(ROOT, b), f).split(path.sep).join('/');
      if (/^articles\/[^/]+\/index\.html$/.test(rel)) continue;
      assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /<ins class="adsbygoogle|ma-ad-css/, `${b}/${rel} must not carry display units`);
    }
  });
}

test('ad units are never placed on legal, held or agency sites, or kylegosselin.com', () => {
  for (const s of ['btl', 'nil', 'dihac', 'lfma', 'lee', 'ma', 'sliq', 'bhs', 'dma', 'seoapes', 'reapes', 'leadapes', 'health', 'dental', 'kylepractor', 'kg']) {
    const dir = path.join(ROOT, s);
    if (!fs.existsSync(dir)) continue;
    for (const f of walk(dir).filter((x) => x.endsWith('.html'))) {
      assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /<ins class="adsbygoogle|ma-ad-css/, f);
    }
  }
});

test('inject.py is idempotent: re-running it changes nothing', () => {
  const r = spawnSync('python3', ['tools/adsense-units/inject.py', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
