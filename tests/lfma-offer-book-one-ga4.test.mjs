// On an LFMA page where the human gate loads Tag Manager, offer-book.js must not configure LFMA's GA4 itself:
// a second config of G-RQ8EWFTVSW wins the race and silences Tag Manager's GA4 tag (no page_view, no server route).
// It still sets up Google Ads and sends the Ads conversion on a send.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SRC = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'lfma', 'assets', 'offer-book.js'), 'utf8');

function run(withGtm) {
  const cbs = [], added = [];
  const window = { OFFER_CONFIG: { tenant: 'lfma', endpoint: 'https://hook.example/x' }, dataLayer: [],
    EE_HUMAN: { onOpen: (fn) => cbs.push(fn), open: () => {} } };
  const document = { querySelector: (q) => (q === 'script[data-gtm]' && withGtm ? {} : null), querySelectorAll: () => [],
    getElementById: () => null, createElement: () => ({}), head: { appendChild: (s) => added.push(s.src) } };
  vm.runInNewContext(SRC, { window, document, location: { search: '' }, URLSearchParams, Date, Math, setTimeout });
  cbs.forEach((fn) => fn());
  return { added, configs: window.dataLayer.filter((a) => a && a[0] === 'config').map((a) => String(a[1])) };
}

test('with Tag Manager: Google Ads only, no second GA4 config', () => {
  const r = run(true);
  assert.deepEqual(r.configs, ['AW-927549150']);
  assert.deepEqual(r.added, ['https://www.googletagmanager.com/gtag/js?id=AW-927549150']);
});

test('without Tag Manager: GA4 (no page view) and Google Ads', () => {
  const r = run(false);
  assert.deepEqual(r.configs, ['G-RQ8EWFTVSW', 'AW-927549150']);
});
