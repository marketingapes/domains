// BTL Confirm page "Talk now": shown only after Submit, only for a campaign with a firm-confirmed number,
// never sticky, and the page never places a call itself (tel: link only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../btl/confirm/index.html', import.meta.url), 'utf8');

test('talk block lives in the done card and starts hidden', () => {
  const done = html.slice(html.indexOf('id="done"'), html.indexOf('id="bad"'));
  assert.match(done, /<div id="talk" hidden>/);
  assert.match(done, /id="talkLink"/);
  assert.doesNotMatch(html, /position\s*:\s*(fixed|sticky)/);
});

test('every Talk now number is empty or E.164, with text to show', () => {
  const m = html.match(/var TALK = (\{[\s\S]*?\n  \});/);
  assert.ok(m, 'TALK map found');
  const TALK = vm.runInNewContext('(' + m[1] + ')');
  assert.ok(TALK['GLASSMAN-SSDI-002'] && TALK['BTL-SSDI-001']);
  for (const [id, c] of Object.entries(TALK)) {
    assert.ok(c.tel === '' || /^\+1\d{10}$/.test(c.tel), id + ' tel');
    if (c.tel) assert.ok(c.shown && c.who, id + ' needs shown and who');
  }
});

test('the page only links to tel:, it never dials or posts a call', () => {
  assert.match(html, /a\.href = 'tel:' \+ c\.tel/);
  assert.doesNotMatch(html, /vapi|twilio|callgrid/i);
});
