// The people page (Glassman) and the shared Request a campaign page. Synthetic people only, no network: the page code runs
// against a small stand-in for the browser, and every fetch is answered here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupPeople, statusFrom, numberLine, matchesNumber } from '../lfma/portal/ssdi/people.js';

const portal = new URL('../lfma/portal/', import.meta.url);
const read = p => readFileSync(new URL(p, portal), 'utf8');
const dataset = html => Object.fromEntries([...html.match(/<body([^>]*)>/)[1].matchAll(/data-([\w-]+)="([^"]*)"/g)].map(m => [m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase()), m[2]]));
const none = { status: '', signed: false, at: '', source: '' };
const person = (uid, over = {}) => ({ lead_uid: uid, person_uid: uid, is_test: false, first_seen: '2026-12-20T17:00:00Z', name: 'Sample ' + uid, phone: '+16175550100', email: 's@example.test', state: 'MA',
  kind: 'Web lead', tier: 'Qualified', source: 'facebook', ad: {}, calls: [], status: none, ...over,
  delivery: { at: '2026-12-20T17:01:00Z', via: 'lawruler', confirmed: true, firm_report_status: '', firm_report: '', number: '90001', older_record: false, ...(over.delivery || {}) } });

async function runPage(html, feed, tag) {
  const nodes = {}, node = id => nodes[id] ||= { id, innerHTML: '', textContent: '', hidden: false, dataset: {}, listeners: {}, querySelectorAll: () => [], addEventListener(k, f) { this.listeners[k] = f; } };
  const store = { ['perspective-session-' + dataset(html).client]: 'synthetic' };
  Object.assign(globalThis, {
    document: { body: { dataset: dataset(html) }, activeElement: null, querySelector: node, getElementById: () => null }, location: { hash: '', search: '', pathname: '/' },
    sessionStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    fetch: async () => ({ ok: true, status: 200, json: async () => structuredClone(feed) }),
  });
  const real = globalThis.setTimeout; globalThis.setTimeout = f => real(() => {}, 0);
  await import(new URL('ssdi/app.js?t=' + tag, portal)); await new Promise(r => real(r, 20)); globalThis.setTimeout = real;
  const click = data => nodes['#main'].listeners.click({ target: { closest: () => ({ dataset: data }) } });
  return { html: () => nodes['#main'].innerHTML, click };
}
const feedOf = (leads, viewer = {}) => ({ campaign_id: 'x', generated_at: '2026-12-22T20:00:00Z', data_notes: {}, viewer: { contact: true, can_edit: true, ...viewer }, statuses: ['New', 'Contacted', 'Retained', 'Not a fit', 'No response'], marketing: null, leads });

test('someone who asked twice is one person, shown by the newest request', () => {
  const old = person('A', { delivery: { at: '2026-11-02T10:00:00Z', number: '80001' }, status: { status: 'Not a fit', signed: false, at: '2026-11-05T10:00:00Z', source: 'firm_report' } });
  const now = person('B', { person_uid: 'A', delivery: { at: '2026-12-20T10:00:00Z', number: '80001', older_record: true } });
  const [p, ...rest] = groupPeople([old, now]);
  assert.equal(rest.length, 0); assert.equal(p.lead_uid, 'B'); assert.deepEqual(p.earlier.map(e => e.lead_uid), ['A']);
  assert.equal(p.status.status, '', 'an outcome from before the new request never covers it');
  old.status.at = '2026-12-21T10:00:00Z';
  assert.equal(groupPeople([old, now])[0].status.status, 'Not a fit', 'an outcome set after the new request does');
  assert.equal(groupPeople([person('T', { is_test: true }), person('U', { person_uid: 'T' })]).length, 2, 'a test row never merges with a person');
  assert.ok(matchesNumber(p, '80001'));
});

test('a status always says where it came from and when; no status says nothing', () => {
  const at = () => 'Dec 22, 3:10 PM';
  assert.equal(statusFrom({ status: 'Contacted', source: 'firm_system', words: 'Pending Intake', at: 'x' }, 'LawRuler', at), 'From your LawRuler: Pending Intake · Dec 22, 3:10 PM');
  assert.equal(statusFrom({ status: 'Contacted', source: 'firm_report', at: 'x' }, 'LawRuler', at), 'From your report · Dec 22, 3:10 PM');
  assert.equal(statusFrom({ status: 'Contacted', source: 'portal', at: 'x' }, 'LawRuler', at), 'Saved here · Dec 22, 3:10 PM');
  assert.equal(statusFrom(none, 'LawRuler', at), '');
  assert.equal(numberLine({ number: '', at: 'x' }, 'LawRuler', () => 'Dec 20'), 'No LawRuler number · sent Dec 20');
});

test('the Glassman page shows numbers, statuses as they arrive and no word "lead"', async () => {
  const html = read('glassman/perspective/index.html');
  const leads = [person('N1'), person('N2', { delivery: { number: '70007', older_record: true } }), person('N3', { person_uid: 'N1', delivery: { at: '2026-11-01T10:00:00Z', number: '90001' } }),
    person('N4', { name: '<img src=x>', status: { status: 'Contacted', signed: false, at: '2026-12-22T20:05:00Z', source: 'firm_system', words: '<b>Pending</b>' } }),
    person('N5', { delivery: { number: '', via: 'firm_report', firm_report_status: 'Unable to Reach - Day 5' }, status: { status: 'No response', signed: false, at: '2026-12-09T20:05:00Z', source: 'firm_report' } })];
  const page = await runPage(html, feedOf(leads, { can_request: true }), 'people');
  let out = page.html();
  assert.match(out, /We have sent you <b>4 people<\/b> \(5 requests/); assert.match(out, /<b>2<\/b> have no status from your team yet/);
  assert.match(out, /LawRuler 90001 · sent Dec 20/); assert.match(out, /No LawRuler number · sent Dec 20/);
  assert.match(out, /From your LawRuler: &lt;b&gt;Pending&lt;\/b&gt; · Dec 22/); assert.doesNotMatch(out, /<img src=x>|<b>Pending/);
  assert.doesNotMatch(out, /data-tab="marketing"/, 'no empty Marketing tab for someone without that access');
  assert.match(out, /From your report: Unable to Reach - Day 5 · Dec 9/);
  assert.match(out, /href="\/portal\/glassman\/request\/">Request a campaign/);
  for (const uid of ['N1', 'N2', 'N5']) {
    await page.click({ open: uid }); out = page.html();
    assert.doesNotMatch(out.replace(/<[^>]+>/g, ' '), /\bleads?\b/i, uid);
    if (uid === 'N1') assert.match(out, /Asked before<\/dt><dd>LawRuler 90001 · sent Nov 1/);
    if (uid === 'N2') assert.match(out, /older LawRuler number, so they may be on a record from before/);
    if (uid === 'N5') assert.match(out, /reached you by phone, not through LawRuler/);
  }
  await page.click({ filter: 'older' }); assert.equal((page.html().match(/<article/g) || []).length, 1);
});

test('the request link shows only when the server says so, and other firms keep their page', async () => {
  const off = await runPage(read('glassman/perspective/index.html'), feedOf([person('N1')], { can_request: false }), 'noreq');
  assert.doesNotMatch(off.html(), /Request a campaign/);
  const other = await runPage(read('go-referral/perspective/index.html'), feedOf([person('N1')], { can_request: true }), 'other');
  assert.match(other.html(), /We have handed you <b>1 lead<\/b>/); assert.doesNotMatch(other.html(), /LawRuler number|LawRuler 90001|Request a campaign/);
});

test('the shared request page names no client and promises only channels we can run', () => {
  const js = read('request/chat.js') + read('request/signin.js') + read('request/chat.css'), page = read('glassman/request/index.html');
  assert.doesNotMatch(js, /glassman|vanderhahn|phillips|referral|devin|multiplan/i); assert.doesNotMatch(read('ssdi/people.js'), /glassman|vanderhahn|phillips|referral/i);
  assert.doesNotMatch(js + page, /tiktok|hook\.[a-z0-9]+\.make\.com/i); assert.doesNotMatch((js + page).replace(/\blead = |esc\(lead\)/g, ''), /\bleads?\b/i);
  assert.match(js, /viewer\.can_request/); assert.match(page, /noindex,nofollow/); assert.match(page, /form-action 'self'/);
  assert.match(page, /data-client="glassman"/);
});
