const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const repo = join(__dirname, '..');
const portal = join(repo, 'lfma', 'portal', 'vanderhahn');
const app = process.env.APP_FIXTURE_JS || readFileSync(join(portal, 'app.js'), 'utf8');
const img = readFileSync(process.env.CAPTURE_FIXTURE_PATH || join(portal, 'ad-previews', 'multiplan-mobile-feed-2026-12-08.jpg'));
assert.equal(img.subarray(0, 3).toString('hex'), 'ffd8ff');

function workspace(client, data, signedIn = true) {
  const listeners = {};
  const main = {addEventListener: (ev, fn) => { listeners[ev] = fn; }, querySelectorAll: () => []};
  const storage = {getItem: () => signedIn ? 'fixture' : '', setItem() {}, removeItem() {}};
  const document = {activeElement: null, body: {dataset: {client, hub: ''}}, querySelector: sel => sel === '#main' ? main : {addEventListener() {}}};
  const sandbox = {document, sessionStorage: storage, location: {hash: ''}, URL, setTimeout: () => 0, clearTimeout() {},
    fetch: async () => ({ok: true, json: async () => data})};
  vm.createContext(sandbox);
  vm.runInContext(app, sandbox);
  return new Promise((resolve, reject) => setImmediate(async () => {
    try {
      const initial = main.innerHTML;
      await listeners.click({target: {closest: () => ({dataset: {tab: 'marketing'}})}});
      resolve([initial, main.innerHTML]);
    } catch (err) { reject(err); }
  }));
}

(async () => {
  const client = 'vanderhahn', campaign_id = 'MULTIPLAN-PILOT-001';
  const marketing = {ads: [{url: 'https://adsmanager.facebook.com/mock', label: 'Legacy link'}], files: []};
  const feed = {client, campaign_id, counts: {}, leads: [], statuses: [], marketing};
  const [initial, view] = await workspace(client, feed);
  assert.doesNotMatch(initial, /multiplan-mobile-feed/);
  assert.match(view, /multiplan-mobile-feed-2026-12-08\.jpg/);
  assert.match(view, /Captured 2026-12-08/);
  assert.doesNotMatch(view, /adsmanager\.facebook\.com/);
  assert.doesNotMatch((await workspace(client, feed, false))[1], /multiplan-mobile-feed/);
  assert.doesNotMatch((await workspace(client, {...feed, marketing: null}))[1], /multiplan-mobile-feed/);
  assert.doesNotMatch((await workspace(client, {...feed, campaign_id: 'UNKNOWN'}))[1], /multiplan-mobile-feed/);
  assert.doesNotMatch((await workspace(client, {...feed, client: 'other'}))[1], /multiplan-mobile-feed/);
  const candidate = {campaign_id, captured_on: '2026-12-08', label: '<Unsafe title />',
    image_path: '/portal/vanderhahn/ad-previews/fixture.png', preview_verified: true, preview_url: 'https://adsmanager.facebook.com/mock',
    drive_verified: true, drive_url: 'https://drive.google.com/file/d/fixture/view'};
  const approved = (await workspace(client, {...feed, marketing: {...marketing, ad_creatives: [candidate]}}))[1];
  assert.match(approved, /fixture\.png/);
  assert.match(approved, /&lt;Unsafe title \/&gt;/);
  assert.match(approved, /Download capture from Drive/);
  assert.doesNotMatch(approved, /adsmanager\./);
  const rejected = (await workspace(client, {...feed, marketing: {...marketing, ad_creatives: [
    {...candidate, image_path: '/portal/vanderhahn/ad-previews/../other.png'},
    {...candidate, image_path: '/portal/other/ad-previews/cross-tenant.png'},
    {...candidate, campaign_id: 'other', image_path: '/portal/vanderhahn/ad-previews/wrong.png'}
  ]}}))[1];
  assert.match(rejected, /multiplan-mobile-feed/);
  assert.doesNotMatch(rejected, /fixture\.png|cross-tenant\.png|wrong\.png/);
  console.log('PASS: auth and Marketing gates, dated capture, campaign isolation, sanitization, no Ads Manager links');
})().catch(err => { console.error(err); process.exit(1); });
