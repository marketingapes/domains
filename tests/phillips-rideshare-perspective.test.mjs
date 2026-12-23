// Phillips Rideshare page, its Request a campaign page and their preview (lfma/portal/phillips): private pages that ship no
// data, and a preview that can reach nothing and shows made-up people only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../lfma/portal/' + p, import.meta.url), 'utf8');
const live = [read('phillips/rideshare/index.html'), read('phillips/request/index.html')];
const preview = [read('phillips/preview/index.html'), read('phillips/preview/request/index.html')];
const app = read('phillips/rideshare/app.js'), request = read('phillips/request/request.js'), css = read('phillips/rideshare/app.css');
const everything = [...live, ...preview, app, request, css, read('phillips/preview/sample.js')].join('\n');
const { sample } = await import('../lfma/portal/phillips/preview/sample.js');

test('live pages are unlisted, run only our scripts and talk only to the Perspective hub', () => {
  for (const h of live) {
    assert.match(h, /name="robots" content="noindex,nofollow"/);
    assert.match(h, /script-src 'self'; style-src 'self'; connect-src 'self' https:\/\/perspective-s3b8\.onrender\.com;/);
    assert.match(h, /data-client="plg" data-hub="https:\/\/perspective-s3b8\.onrender\.com"/); assert.doesNotMatch(h, /data-sample|Sample data/);
  }
  assert.doesNotMatch(everything, /style="|<script(?![^>]*src=)/, 'the policy refuses inline styles and scripts');
});
test('the preview says it is a sample, is unlisted, and is refused every connection', () => {
  for (const h of preview) {
    assert.match(h, /name="robots" content="noindex,nofollow"/); assert.match(h, /connect-src 'none'/);
    assert.match(h, /data-sample="on"/); assert.match(h, /<b>Sample data\.<\/b> Nobody on this page is real/);
    assert.doesNotMatch(h, /onrender\.com|data-hub/); assert.doesNotMatch(h, /href="\/portal\/phillips\/(rideshare|request|perspective)\/["?]/, 'no way from the preview into the live pages');
  }
  assert.match(app, /if \(SAMPLE\) \{ feed = /); assert.match(app, /if \(SAMPLE\) \{\n    const p = [\s\S]*?return render\(\);\n  \}\n  saving/);
  assert.match(request, /const LIVE = body\.dataset\.sample !== 'on' && /); assert.match(request, /if \(!LIVE\) \{ sending = false; say\('This is a preview, so nothing was sent\.'\)/);
});
test('sample people are plainly made up, and the first day has nobody', () => {
  const people = sample(false).leads;
  assert.equal(people.length, 6); assert.deepEqual(sample(true).leads, []);
  for (const p of people) { assert.match(p.name, /^Sample [A-F]\.$/); assert.match(p.phone, /^\+155555501\d\d$/); assert.match(p.email, /@example\.com$/); assert.match(p.lead_uid, /^SAMPLE-/); }
  assert.deepEqual([...new Set(people.map(p => p.status.status))].sort(), ['', 'Signed', 'Turned down', 'Working']);
  assert.equal(sample(false).marketing.spend_total, null, 'no spend is made up');
});
test('Rideshare comes first and Request a campaign last, on every Phillips page', () => {
  const order = ['Rideshare', 'Arizona MVA', 'LA County JV', 'Old lead handover', 'Request a campaign'];
  for (const h of [...live, ...preview]) assert.deepEqual([...h.match(/<nav[\s\S]*?<\/nav>/)[0].matchAll(/class="camp[^>]*>([^<]+)</g)].map(m => m[1]), order);
  const picker = read('phillips/perspective/index.html').match(/data-campaigns="([^"]+)"/)[1].split(';').map(x => x.split('|'));
  assert.deepEqual(picker.map(x => x[1]), order);
  assert.deepEqual(picker.filter(x => x[2]).map(x => x[2]), ['/portal/phillips/rideshare/', '/portal/phillips/request/']);
  assert.match(read('ssdi/app.js'), /CAMPAIGNS\.find\(c => !c\.href\)\)\.id/, 'a page of its own is never asked for as a feed here');
});
test('the page never shows another campaign and only counts real people', () => {
  assert.match(app, /if \(j\.campaign_id !== CAMPAIGN_ID\) throw/); assert.match(app, /feed\.leads\.filter\(p => !p\.is_test\)/);
  assert.match(app, /\^https:\\\/\\\/cert\\\.trustedform\\\.com/); assert.doesNotMatch(app + request, /localStorage/);
  assert.doesNotMatch(app, /ad_budget|spend_meta|spend_google|spend_tiktok|invoices|paid_total/, 'cost per signed is the only money shown');
});
test('the request asks which campaign, where, when and notes, and states no price or budget', () => {
  assert.deepEqual([...request.matchAll(/\{key: '(\w+)'/g)].map(m => m[1]), ['offer', 'where', 'when', 'notes']);
  assert.doesNotMatch(request + live[1] + preview[1], /\$\s?\d|\d,\d{3}|monthly_goal|budget:|tiktok|sprint|invoice/i);
});
test('plain words: nobody is called a lead, nothing is fixed to the screen, no maker line', () => {
  const copy = everything.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<[^>]*>/g, m => m.replace(/(class|data-[a-z]+|href)="[^"]*"/g, ''))
    .replace(/Old lead handover/g, '').replace(/feed\.leads|basic\/leads|lead_uid|lead-(head|body)|class="lead"|\bleads:|\.lead\b/g, '');
  assert.doesNotMatch(copy, /\bleads?\b/i); assert.doesNotMatch(everything, /refund|built by|\bkyle\b|claude/i);
  assert.doesNotMatch(css, /position:\s*(fixed|sticky)/); assert.doesNotMatch(everything, /[\u2013\u2014]/);
});
