import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, render, loadRows } from '../fill.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const spec = JSON.parse(fs.readFileSync(path.join(HERE, '../swipe-base/slots.json'), 'utf8'));
const tpl = fs.readFileSync(path.join(HERE, '../swipe-base/template.html'), 'utf8');
const rows = loadRows(fs.readdirSync(path.join(HERE, '../rows')).map((f) => path.join(HERE, '../rows', f)));
const base = () => structuredClone(rows.find((r) => r.focus_object === 'form'));

test('shipped rows are valid', () => {
  for (const r of rows) assert.deepEqual(validate(structuredClone(r), spec), [], r.page_id);
});

test('copy that calls people leads is refused', () => {
  const r = base(); r.headline = 'Get more leads';
  assert.ok(validate(r, spec).some((e) => e.includes('leads')));
});

test('slot text is escaped, so a slot cannot add markup or a sticky bar', () => {
  const r = base(); r.subhead = '<div style="position:fixed;bottom:0">x</div>';
  const html = render(r, tpl, { live: false });
  assert.ok(!html.includes('<div style="position:fixed'));
  assert.ok(html.includes('&lt;div style='));
});

test('no fixed or sticky element anchored to the bottom', () => {
  for (const r of rows) {
    const html = render(structuredClone(r), tpl, { live: false });
    assert.ok(!/position:\s*sticky/.test(html));
    assert.ok(!/position:fixed;[^}]*bottom:\s*0/.test(html));
  }
});

test('preview pages block network calls and post nothing', () => {
  const html = render(base(), tpl, { live: false });
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(html.includes('"mode":"preview"'));
  assert.ok(html.includes('"webhook":""'));
  assert.ok(html.includes('noindex,nofollow'));
});

test('firm is named first in consent, then Marketing Apes', () => {
  const html = render(base(), tpl, { live: false });
  const c = html.slice(html.indexOf('class="consent"'));
  assert.ok(c.indexOf('Phillips Law Group') < c.indexOf('Marketing Apes'));
});

test('form pages need consent text; phone pages need chat lines', () => {
  const r = base(); r.consent_text = null;
  assert.ok(validate(r, spec).some((e) => e.includes('consent_text')));
  const p = structuredClone(rows.find((x) => x.focus_object === 'phone_chat')); p.chat_lines = [];
  assert.ok(validate(p, spec).some((e) => e.includes('chat_lines')));
});

test('a child page records the page it learned from', () => {
  // parents can live only in BigQuery page_fills; check one whose parent row is shipped here
  const child = rows.find((r) => r.parent_page_id && rows.some((p) => p.page_id === r.parent_page_id));
  assert.ok(child);
  assert.ok(render(structuredClone(child), tpl, { live: false }).includes(`name="ee-parent-page" content="${child.parent_page_id}"`));
});

test('episode pages need an episode link and an https booking page, and keep one action', () => {
  const ep = Object.assign(base(), { focus_object: 'episode', episode_url: 'https://www.youtube.com/@x', cta_href: 'https://example.com/book' });
  assert.deepEqual(validate(structuredClone(ep), spec), []);
  const a = structuredClone(ep); a.episode_url = null;
  assert.ok(validate(a, spec).some((e) => e.includes('episode_url')));
  const b = structuredClone(ep); b.cta_href = 'tel:+15555550100';
  assert.ok(validate(b, spec).some((e) => e.includes('cta_href')));
  const html = render(ep, tpl, { live: false });
  assert.ok(html.includes('data-book') && html.includes('data-ep'));
  assert.ok(!html.includes('id="pageForm"'));
  assert.ok(!/position:fixed;[^}]*bottom:\s*0/.test(html));
});

test('firm opt-in pages carry firm fields, screen links and the request type', () => {
  const r = structuredClone(rows.find((x) => x.request_type === 'firm_network_optin'));
  assert.deepEqual(validate(structuredClone(r), spec), []);
  const html = render(r, tpl, { live: false });
  for (const f of ['name="firm"', 'name="claim_types"', 'name="states"', 'data-link', '"request_type":"firm_network_optin"']) assert.ok(html.includes(f), f);
  const bad = structuredClone(r); bad.screens[0].link_href = 'http://x.com';
  assert.ok(validate(bad, spec).some((e) => e.includes('link_href')));
});
