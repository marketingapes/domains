// CGG AdSense: TNT slot 4634894864 on the homepage and article pages, max 2 (Kyle, Nov 28 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUB = 'ca-pub-5194583669093303';
const SLOT = '4634894864';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('CGG home: CGG_HOME_AD_SLOT is TNT 4634894864, labeled, collapses when unfilled', () => {
  const html = read('cgg/index.html');
  const css = read('cgg/assets/v4.css');
  assert.match(html, /var CGG_HOME_AD_SLOT = "4634894864"/);
  assert.equal([...html.matchAll(/<ins class="adsbygoogle"/g)].length, 1);
  assert.match(html, new RegExp(`data-ad-client="${PUB}"`));
  assert.match(html, /data-ad-slot="4634894864"/);
  assert.match(html, /class="cgg-home-ad__label">Advertisement</);
  assert.doesNotMatch(html, /var CGG_HOME_AD_SLOT = "REPLACE_WITH_ADSENSE_SLOT_ID"/);
  assert.match(css, /\.cgg-home-ad:has\(ins\[data-ad-status="unfilled"\]\)/);
  assert.match(read('tools/adsense-builders/cgg/v4/build_v4.py'), /CGG_HOME_AD_SLOT = "4634894864"/);
});

test('CGG articles: 2 labeled responsive units, real client and slot, between sections', () => {
  const pages = walk(path.join(ROOT, 'cgg/articles')).filter((f) => /articles\/[^/]+\/index\.html$/.test(f.split(path.sep).join('/')));
  assert.ok(pages.length >= 12);
  for (const f of pages) {
    const html = fs.readFileSync(f, 'utf8');
    const rel = path.relative(ROOT, f);
    const units = [...html.matchAll(/<ins class="adsbygoogle"[^>]*>/g)];
    assert.equal(units.length, 2, `${rel}: ${units.length} units`);
    assert.match(html, new RegExp(`adsbygoogle\\.js\\?client=${PUB}`));
    assert.match(html, /src="\/assets\/cgg-ads\.js"/);
    for (const u of units) {
      assert.ok(u[0].includes(`data-ad-client="${PUB}"`), rel);
      assert.ok(u[0].includes(`data-ad-slot="${SLOT}"`), rel);
      assert.match(u[0], /data-ad-format="auto" data-full-width-responsive="true"/);
      const start = html.lastIndexOf('<!--cgg-ad:start-->', u.index);
      const end = html.indexOf('<!--cgg-ad:end-->', u.index) + '<!--cgg-ad:end-->'.length;
      assert.match(html.slice(start, u.index), /aria-label="Advertisement"/);
      assert.match(html.slice(start, u.index), /cgg-ad__label">Advertisement</);
      assert.match(html.slice(end, end + 8), /^<h2[ >]/, `${rel}: unit sits right before an h2`);
    }
  }
  assert.match(read('cgg/assets/cgg-ads.js'), /var CGG_AD_SLOT = "4634894864"/);
  assert.match(read('cgg/assets/v4.css'), /\.cgg-ad:has\(ins\[data-ad-status="unfilled"\]\)\{display:none\}/);
});

test('CGG deal, legal and thin pages have no in-content display units', () => {
  for (const f of walk(path.join(ROOT, 'cgg')).filter((x) => x.endsWith('.html'))) {
    const rel = path.relative(path.join(ROOT, 'cgg'), f).split(path.sep).join('/');
    if (rel === 'index.html' || /^articles\/[^/]+\/index\.html$/.test(rel)) continue;
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /<!--cgg-ad:start-->|<aside class="cgg-ad"/, rel);
  }
});

test('inject_cgg.py is idempotent', () => {
  const r = spawnSync('python3', ['tools/adsense-units/inject_cgg.py'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /files written: 0/);
});
