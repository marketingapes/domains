// Every LFMA offer form says it will text the person, so a send needs a real 10-digit mobile:
// a blank or short number shows an error, sends nothing and shows no "I'll text you" line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SRC = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'lfma', 'assets', 'offer-book.js'), 'utf8');

async function send(phone) {
  let submit = null, posts = 0;
  const els = {};
  const el = (id) => (els[id] = els[id] || { textContent: '', hidden: true, focus() {}, disabled: false });
  const form = { elements: { name: { value: 'Test Person' }, email: { value: 't@example.com' }, phone: { value: phone } },
    addEventListener: (t, fn) => { if (t === 'submit') submit = fn; }, querySelector: () => el('btn'), querySelectorAll: () => [] };
  const window = { OFFER_CONFIG: { tenant: 'lfma', endpoint: 'https://hook.example/x' }, dataLayer: [],
    EE_HUMAN: { onOpen: (fn) => fn(), open: () => {} } };
  const document = { querySelector: () => null, querySelectorAll: () => [],
    getElementById: (id) => (id === 'book' ? form : el(id)), createElement: () => ({}), head: { appendChild: () => {} } };
  vm.runInNewContext(SRC, { window, document, location: { search: '' }, URLSearchParams, Date, Math, setTimeout, Promise,
    fetch: () => { posts++; return Promise.resolve({ ok: true }); } });
  submit({ preventDefault() {} });
  await new Promise((ok) => setTimeout(ok, 20));
  return { posts, err: el('formErr').textContent, title: el('resultTitle').textContent };
}

for (const bad of ['', '555', '555-0100', '(055) 555-0100', '123 456 7890']) {
  test('blank or wrong mobile is refused: "' + bad + '"', async () => {
    const r = await send(bad);
    assert.equal(r.posts, 0);
    assert.match(r.err, /10-digit mobile/);
    assert.doesNotMatch(r.title, /text you/);
  });
}

for (const good of ['(619) 555-0100', '619-555-0100', '+1 619 555 0100', '6195550100']) {
  test('real mobile goes through: "' + good + '"', async () => {
    const r = await send(good);
    assert.equal(r.posts, 1);
    assert.equal(r.err, '');
  });
}
