import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_RULES, oldPages, render, rules, SAME_PAGE } from '../services/btl-site/build-forwards.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const btl = join(root, 'btl');
const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p.slice(btl.length)];
});
const matches = (source, path) => source.endsWith('*')
  ? path.startsWith(source.slice(0, -1)) : path === source;

test('render.yaml is up to date with old-pages.txt', () => {
  assert.equal(readFileSync(join(root, 'services/btl-site/render.yaml'), 'utf8'), render());
});

// Images the retired Glassman drafts left behind. Pages in use load the logo, and
// Render serves an existing file before it looks at any forward.
const KEPT_IMAGES = /^\/glassman-(ssdi|bard-powerport)\/img\//;

test('no forward covers a live page or asset', () => {
  const live = walk(btl).filter((f) => !KEPT_IMAGES.test(f)).flatMap((f) => f.endsWith('/index.html')
    ? [f, f.slice(0, -10), f.slice(0, -11)] : [f, f.replace(/\.b64$/, '')]);
  for (const { source } of rules()) {
    const hit = live.find((p) => p && matches(source, p));
    assert.equal(hit, undefined, `${source} covers live ${hit}`);
  }
});

test('addresses in use, legal pages and unsubscribe never go to the home page', () => {
  const keep = ['/', '/confirm/', '/network/', '/privacy-policy/', '/privacy-policy.html', '/terms-and-conditions/',
    '/terms-and-conditions.html', '/sms-terms/', '/unsubscribe', '/unsubscribe/', '/glassman/ssdi/', '/glassman/ssdi/b/',
    '/glassman/ssdi/quiz/', '/glassman/ssdi/talk-to-sofia/', '/ssdi/', '/ssdi/b/', '/ssdi/quiz/', '/vanderhahn/multiplan/',
    '/vanderhahn/multiplan.', '/vanderhahn/fractional-gc/', '/vanderhahn/fractional-gc/thank-you/',
    '/phillips-law/az-accident/claim-check/', '/phillips-law/az-accident/talk-to-sofia/', '/assets/btl-seal.svg'];
  for (const path of keep) {
    const first = rules().find((r) => matches(r.source, path));
    assert.notEqual(first?.destination, '/', `${path} would go home`);
  }
});

test('the MTMP demo and other old pages forward home', () => {
  for (const path of ['/campaign-request/demo-mtmp/', '/campaign-request/', '/dupixent/', '/car-accident-lawyer/',
    '/phillips-law/arizona-injury-lawyers/es/abogado-de-accidentes-de-camion.html', '/sex-abuse/ca-detention-abuse/',
    '/qualified.html', '/dearie-vcf-es/']) {
    assert.equal(rules().find((r) => matches(r.source, path))?.destination, '/', path);
  }
});

test('every old page is forwarded, inside the rule limit', () => {
  assert.ok(rules().length <= MAX_RULES, `${rules().length} rules`);
  for (const p of oldPages()) {
    for (const path of /\.html$/.test(p) ? [p] : [p, `${p}/`, `${p}/any/page`]) {
      assert.equal(rules().find((r) => matches(r.source, path))?.destination, '/', path);
    }
  }
});

test('the retired pages are gone, and the Nadrich demo goes to its new page', () => {
  const to = (path) => rules().find((r) => matches(r.source, path))?.destination;
  for (const path of ['/paraquat/quiz/', '/thanksgiving/', '/campaigns/mva/open/', '/glassman-ssdi/sofia.html',
    '/glassman-bard-powerport/', '/ssdi-preview-b/perspective/']) assert.equal(to(path), '/', path);
  assert.equal(to('/nadrich-sex-abuse-demo'), 'https://lawfirmmarketingapes.com/nadrich');
  assert.equal(to('/nadrich-sex-abuse-demo/'), 'https://lawfirmmarketingapes.com/nadrich');
  assert.ok(existsSync(join(btl, 'glassman-ssdi/img/logo.svg')), 'the Glassman logo stays');
});

test('same-page forwards land on pages that exist, and the list has no repeats', () => {
  for (const [, to] of SAME_PAGE) assert.ok(existsSync(join(btl, to, 'index.html')), to);
  assert.equal(new Set(oldPages()).size, oldPages().length);
});
