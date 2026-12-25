// Every site counts its visits in its own GA4 property, once, and only on its real address.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITES = {
  ddm: ['discountdealme.com', 'G-ZMGYQ6K6QP'], toss: ['tosssports.com', 'G-N9NQMRFEXL'],
  tbrew: ['tossedbrew.com', 'G-GNVNRWZJJM'], reapes: ['realestateapes.com', 'G-VR5W7T0K4K'],
  h2m: ['hair2makeup.com', 'G-6M2K6J979D'], wiwc: ['whatisworkingcapital.com', 'G-SE416VD7GB'],
  tnd: ['thenearestdentists.com', 'G-R1RQNZWT8D'], leadapes: ['leadapes.com', 'G-56K86F64VG'],
  dma: ['digitalmarketingapes.com', 'G-K5HF8XYX94'], seoapes: ['seoapes.com', 'G-EF1MPTL9D9'],
  dental: ['dentalmarketingapes.com', 'G-SZK2TGMS8C'], health: ['healthcaremarketingapes.com', 'G-FDGPCTPNMC'],
  bhs: ['buttholesause.com', 'G-TML6WYNBJ0'],
};
const pages = (dir) => readdirSync(join(root, dir)).flatMap((n) => {
  const p = join(dir, n);
  if (n === 'preview') return [];
  return statSync(join(root, p)).isDirectory() ? pages(p) : p.endsWith('.html') ? [p] : [];
});

function run(html, hostname) {
  const code = html.match(/<script>(\(function\(d,h,i\)[\s\S]*?)<\/script>/)[1];
  const loaded = [];
  const window = {};
  const ctx = { location: { hostname }, window, document: { createElement: () => ({}), head: { appendChild: (s) => loaded.push(s.src) } } };
  Object.defineProperty(ctx, 'dataLayer', { get: () => window.dataLayer });
  ctx.gtag = (...a) => window.gtag(...a);
  vm.runInNewContext(code, ctx);
  return { loaded, configs: Array.from(window.dataLayer || []).filter((a) => a[0] === 'config').map((a) => String(a[1])) };
}

for (const [dir, [host, id]] of Object.entries(SITES)) {
  test(`${host}: each page counts once, in its own property, never on a preview`, () => {
    for (const page of pages(dir)) {
      const html = readFileSync(join(root, page), 'utf8');
      if (html.includes('http-equiv="refresh"')) continue;
      const ids = [...new Set(html.match(/\bG-[A-Z0-9]{10}\b/g) || [])];
      assert.deepEqual(ids, [id], page);
      assert.equal(html.split(`'${id}'`).length - 1, 1, `${page} has the tag twice`);
      assert.deepEqual(run(html, host).configs, [id], page);
      assert.deepEqual(run(html, `${dir}-site.onrender.com`), { loaded: [], configs: [] }, page);
    }
  });
}

test('doihaveaclaim.ai pages push one page view after Tag Manager starts', () => {
  for (const page of pages('dihac')) {
    const html = readFileSync(join(root, page), 'utf8');
    if (!html.includes('GTM-WJCZF46W') || !html.includes('gtm.start')) continue;
    const pushes = (html.match(/push\(\{event:'page_view'\}\)/g) || []).length;
    const tracker = /assets\/js\/tracking\.js/.test(html) ? 1 : 0;
    assert.equal(pushes + tracker, 1, page);
  }
});

test("LFMA offer pages stay out of BestTortLawyers.com's GA4", () => {
  const js = readFileSync(join(root, 'lfma/assets/offer-book.js'), 'utf8');
  assert.ok(js.indexOf("window['ga-disable-G-CTY3Z0DZ5K'] = true") > 0);
  assert.ok(js.indexOf("ga-disable-G-CTY3Z0DZ5K") < js.indexOf('googletagmanager.com'));
});

test('LFMA pages with Tag Manager do not load a second GA4 tag', () => {
  for (const page of pages('lfma')) {
    const html = readFileSync(join(root, page), 'utf8');
    if (!html.includes('GTM-NWVHNTVK')) continue;
    assert.ok(!/gtag\('config'/.test(html), `${page} would count each visit twice`);
    assert.ok(!html.includes('PIXEL_ID_HERE'), `${page} carries a Facebook pixel with no id`);
  }
});
