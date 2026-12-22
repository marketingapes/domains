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
  const r = structuredClone(rows.find((x) => x.request_type === 'firm_10spot_claim'));
  assert.deepEqual(validate(structuredClone(r), spec), []);
  const html = render(r, tpl, { live: false });
  for (const f of ['name="firm"', 'name="claim_types"', 'name="states"', 'data-link', '"request_type":"firm_10spot_claim"']) assert.ok(html.includes(f), f);
  const bad = structuredClone(r); bad.screens[0].link_href = 'http://x.com';
  assert.ok(validate(bad, spec).some((e) => e.includes('link_href')));
});

test('quiz pages need a question and 2-4 answers; a quiz with a form needs consent', () => {
  const q = structuredClone(rows.find((r) => r.focus_object === 'quiz' && (r.form_fields || []).length));
  assert.deepEqual(validate(structuredClone(q), spec), []);
  const html = render(structuredClone(q), tpl, { live: false });
  assert.ok(html.includes('data-opt') && html.includes('name="answer"') && html.includes('id="pageForm"'));
  const a = structuredClone(q); a.quiz_options = a.quiz_options.slice(0, 1);
  assert.ok(validate(a, spec).some((e) => e.includes('quiz_options')));
  const b = structuredClone(q); b.consent_text = null;
  assert.ok(validate(b, spec).some((e) => e.includes('consent_text')));
});

test('tiles pages need 2-4 cards; layout, theme and motif land on the body', () => {
  const t = structuredClone(rows.find((r) => r.focus_object === 'tiles'));
  assert.deepEqual(validate(structuredClone(t), spec), []);
  const html = render(structuredClone(t), tpl, { live: false });
  assert.ok(html.includes(`class="l-${t.layout || 'stack'} t-${t.theme || 'dark'} m-${t.motif || 'none'}"`));
  const bad = structuredClone(t); bad.tiles = [];
  assert.ok(validate(bad, spec).some((e) => e.startsWith('tiles')));
  const bl = structuredClone(t); bl.layout = 'sticky';
  assert.ok(validate(bl, spec).some((e) => e.startsWith('layout')));
});

test('a desktop layout exists and no rule pins anything to the bottom', () => {
  assert.ok(tpl.includes('@media(min-width:960px)'));
  assert.ok(!/position:\s*(fixed|sticky)[^}]*bottom\s*:\s*0/.test(tpl));
});

const asked = () => Object.assign(base(), { qualify: [
  { key: 'when', label: 'When did it happen?', options: [{ label: 'In the last year', fit: true }, { label: 'Longer ago', fit: false }] },
  { key: 'lawyer', label: 'Do you have a lawyer?', options: [{ label: 'No', fit: true }, { label: 'Yes', fit: false }] },
] });

test('fit questions come before name and phone, on screen 1', () => {
  const r = asked();
  assert.deepEqual(validate(r, spec), []);
  const html = render(r, tpl, { live: false });
  assert.ok(html.indexOf('name="q_when"') > 0 && html.indexOf('name="q_when"') < html.indexOf('name="name"'));
  assert.ok(html.indexOf('name="name"') < html.indexOf('id="s1"'));
  assert.ok(html.includes('data-next') && html.includes('data-who hidden'));
  r.qualify_mode = 'together';
  const both = render(r, tpl, { live: false });
  assert.ok(!both.includes('type="button" data-next') && !both.includes('data-who hidden'));
});

test('consent sits right above the submit button and there is no checkbox', () => {
  for (const r of [base(), asked()]) {
    const html = render(r, tpl, { live: false });
    assert.match(html, /<p class="consent">[^<]*<\/p>\s*<button class="btn wide" type="submit">/);
    assert.ok(!html.includes('type="checkbox"'));
  }
});

test('a live page with fit questions needs both thank-you pages', () => {
  const r = asked(); r.status = 'live';
  assert.ok(validate(r, spec).some((e) => e.includes('thank_you_qualified')));
  r.thank_you_qualified = '/qualified/'; r.thank_you_not_qualified = '/thank-you/';
  assert.ok(!validate(r, spec).some((e) => e.includes('thank_you')));
});

test('a question with no fitting answer, or a bad key, is refused', () => {
  const r = asked(); r.qualify[0].options.forEach((o) => { o.fit = false; });
  assert.ok(validate(r, spec).some((e) => e.includes('no answer that fits')));
  const k = asked(); k.qualify[0].key = 'When?';
  assert.ok(validate(k, spec).some((e) => e.includes('key')));
});

test('every inline script still parses', () => {
  const html = render(asked(), tpl, { live: false });
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new Function(m[1]));
});
