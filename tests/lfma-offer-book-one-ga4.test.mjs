// On an LFMA page where the human gate loads Tag Manager, offer-book.js must not configure LFMA's GA4 itself:
// a second config of G-RQ8EWFTVSW wins the race and silences Tag Manager's GA4 tag (no page_view, no server route).
// It still sets up Google Ads, and a send still names GA4 once for generate_lead (Tag Manager's Google tag carries it).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SRC = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'lfma', 'assets', 'offer-book.js'), 'utf8');

function run(withGtm) {
  const added = [];
  let submit = null;
  const stub = { textContent: '', hidden: true, focus() {}, disabled: false };
  const form = { elements: { name: { value: 'Test Person' }, email: { value: 't@example.com' }, phone: { value: '5555550100' } },
    addEventListener: (t, fn) => { if (t === 'submit') submit = fn; }, querySelector: () => stub, querySelectorAll: () => [] };
  const window = { OFFER_CONFIG: { tenant: 'lfma', endpoint: 'https://hook.example/x' }, dataLayer: [],
    EE_HUMAN: { onOpen: (fn) => fn(), open: () => {} } };   // gate already open: callbacks run at once
  const document = { querySelector: (q) => (q === 'script[data-gtm]' && withGtm ? {} : null), querySelectorAll: () => [],
    getElementById: (id) => (id === 'book' ? form : stub), createElement: () => ({}), head: { appendChild: (s) => added.push(s.src) } };
  vm.runInNewContext(SRC, { window, document, location: { search: '' }, URLSearchParams, Date, Math, setTimeout, Promise,
    fetch: () => Promise.resolve({ ok: true }) });
  const configs = () => window.dataLayer.filter((a) => a && a[0] === 'config').map((a) => String(a[1]));
  const events = () => window.dataLayer.filter((a) => a && a[0] === 'event').map((a) => a[1] + '>' + a[2].send_to);
  return { added, configs, events, send: async () => { submit({ preventDefault() {} }); await new Promise((ok) => setTimeout(ok, 20)); } };
}

test('with Tag Manager: Google Ads only, no second GA4 config', () => {
  const r = run(true);
  assert.deepEqual(r.configs(), ['AW-927549150']);
  assert.deepEqual(r.added, ['https://www.googletagmanager.com/gtag/js?id=AW-927549150']);
});

test('with Tag Manager: a send names GA4 once for generate_lead, and Google Ads once', async () => {
  const r = run(true);
  await r.send();
  assert.deepEqual(r.events(), ['generate_lead>G-RQ8EWFTVSW', 'conversion>AW-927549150/9cCMCMnJ1cwdEN6NpboD']);
});

test('without Tag Manager: GA4 (no page view) and Google Ads', () => {
  const r = run(false);
  assert.deepEqual(r.configs(), ['G-RQ8EWFTVSW', 'AW-927549150']);
});
