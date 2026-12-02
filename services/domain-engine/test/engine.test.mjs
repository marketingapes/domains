// End-to-end: fake Make + fake Meta + fake GA4 <- domain-engine. Run: node --test services/domain-engine/test/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const hits = [];
const fake = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks).toString();
  hits.push({ url: req.url, body });
  res.writeHead(200, { 'content-type': 'application/json' });
  if (req.url.startsWith('/intake')) {
    const p = JSON.parse(new URLSearchParams(body).get('payload'));
    return res.end(JSON.stringify({ status: 'accepted', receipt_id: 'BTLK-TEST000001', mode: p.test.synthetic ? 'test' : 'live' }));
  }
  res.end('{"ok":true}');
});
const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const F = `http://127.0.0.1:${await listen(fake)}`;

// Render exposes the service's env at build time, so the tests pin every switch themselves.
for (const k of ['FORCE_TEST', 'META_TEST_EVENT_CODE', 'ENGINE_API_URL', 'ENGINE_API_HOSTPORT']) delete process.env[k];
Object.assign(process.env, {
  DOMAIN_KEY: 'dihac', MAKE_HOOK_INTAKE: `${F}/intake`, MAKE_HOOK_SOCIAL: `${F}/social`, ENGINE_API_TOKEN: 'test-token',
  RELAY_DISABLED: '0', CAPI_ENABLED: '1', META_CAPI_TOKEN: 'capi-token', META_GRAPH_BASE: `${F}/graph`,
  GA4_MP_ENABLED: '1', GA4_MEASUREMENT_ID: 'G-TEST', GA4_API_SECRET: 'ga-secret', GA4_MP_BASE: `${F}/mp`,
});
const eng = await import('../server.mjs');
const server = eng.createServer();
const A = `http://127.0.0.1:${await listen(server)}`;
test.after(() => { fake.close(); server.close(); });

function lead(over = {}) {
  const p = {
    schema: 'btl.intake.web/v1', submission_id: '7f3c2a10-1111-4222-8333-444455556666', domain_id: 'doihaveaclaim.ai', campaign_id: 'GLASSMAN-SSDI-002',
    page_url: 'https://doihaveaclaim.ai/check/disability/',
    contact: { first_name: 'Pat', last_name: 'Doe', email: 'Pat@Example.com', phone_e164: '+16195550123', state: 'CA' },
    screening: { web_outcome: 'QUALIFIED' }, consent: { calls: { granted: true } },
    attribution: { fbp: 'fb.1.1.2', fbc: 'fb.1.1.abc', ga_client_id: '123.456' }, test: { synthetic: false },
  };
  return { ...p, ...over };
}
const post = (p, headers = {}) => fetch(A + '/v1/intake', { method: 'POST', headers: { origin: 'https://doihaveaclaim.ai', 'user-agent': 'UA', 'x-forwarded-for': '203.0.113.9', ...headers },
  body: new URLSearchParams({ payload: JSON.stringify(p), submission_id: p.submission_id }) });

test('health reports domain, campaigns and switches without leaking secrets', async () => {
  const j = await (await fetch(A + '/healthz')).json();
  assert.equal(j.domain, 'doihaveaclaim.ai'); assert.equal(j.capi, true); assert.deepEqual(j.campaigns.length, 3);
  assert.ok(!JSON.stringify(j).includes('capi-token'));
});

test('real qualified lead: relays to Make, then fires Meta CAPI + GA4 with event_id = receipt', async () => {
  hits.length = 0;
  const r = await post(lead());
  const j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.receipt_id, 'BTLK-TEST000001');
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://doihaveaclaim.ai');
  const intake = JSON.parse(new URLSearchParams(hits.find(h => h.url === '/intake').body).get('payload'));
  assert.equal(intake.server.client_ip, '203.0.113.9'); assert.equal(intake.test.synthetic, false);
  const meta = hits.find(h => h.url.startsWith('/graph/947766107786966/events'));
  const ev = JSON.parse(meta.body).data[0];
  assert.equal(ev.event_name, 'QuizLead'); assert.equal(ev.event_id, 'BTLK-TEST000001');
  assert.equal(ev.user_data.em[0].length, 64); assert.ok(!meta.body.includes('Pat@Example.com')); assert.ok(!meta.body.includes('6195550123'));
  assert.equal(ev.user_data.fbc, 'fb.1.1.abc');
  const ga = JSON.parse(hits.find(h => h.url.startsWith('/mp')).body);
  assert.equal(ga.events[0].params.transaction_id, 'BTLK-TEST000001'); assert.equal(ga.client_id, '123.456');
  assert.deepEqual(j.server_events, { meta: 200, ga4: 200 });
});

test('test leads never fire conversions (?test=1, synthetic flag, header)', async () => {
  for (const [p, h] of [[lead({ page_url: 'https://doihaveaclaim.ai/check/disability/?test=1' }), {}], [lead({ test: { synthetic: true } }), {}], [lead(), { 'x-engine-test': '1' }]]) {
    hits.length = 0;
    const j = await (await post(p, h)).json();
    assert.equal(hits.filter(x => !x.url.startsWith('/intake')).length, 0);
    assert.deepEqual(j.server_events, { meta: 'skipped', ga4: 'skipped' });
  }
});

test('a test lead in a firm (LawRuler) lane is held and never reaches Make', async () => {
  hits.length = 0;
  const j = await (await post(lead({ test: { synthetic: true } }))).json();
  assert.match(j.receipt_id, /^HELD-/); assert.equal(hits.length, 0);
  hits.length = 0;
  await post(lead({ campaign_id: 'DIHAC-MVA-001', test: { synthetic: true } }));
  assert.equal(hits.length, 1); assert.equal(hits[0].url, '/intake');
});

test('not-a-fit and review leads are stored but fire nothing', async () => {
  for (const o of ['NOT_A_FIT', 'FIRM_REVIEW']) {
    hits.length = 0;
    await post(lead({ screening: { web_outcome: o } }));
    assert.equal(hits.length, 1); assert.equal(hits[0].url, '/intake');
  }
});

test('bad leads are rejected before Make', async () => {
  hits.length = 0;
  for (const p of [lead({ campaign_id: 'BTL-SSDI-001' }), lead({ domain_id: 'besttortlawyers.com' }), lead({ contact: { phone_e164: '555' } }), lead({ consent: {} })]) {
    assert.equal((await post(p)).status, 422);
  }
  assert.equal((await fetch(A + '/v1/intake', { method: 'POST', body: 'payload=notjson' })).status, 400);
  assert.equal(hits.length, 0);
});

test('unknown origin gets no CORS header', async () => {
  const r = await post(lead(), { origin: 'https://evil.example' });
  assert.equal(r.headers.get('access-control-allow-origin'), null);
});

test('private lanes and Sofia context need the token', async () => {
  assert.equal((await fetch(A + '/v1/social/post', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await fetch(A + '/v1/campaigns')).status, 401);
  const c = await (await fetch(A + '/v1/sofia/context/DIHAC-MVA-001', { headers: { authorization: 'Bearer test-token' } })).json();
  assert.equal(c.context.lane, 'accident');
});

test('relay switch off: nothing leaves, staging receipt returned, no conversions', async () => {
  process.env.RELAY_DISABLED = '1'; hits.length = 0;
  const j = await (await post(lead())).json();
  process.env.RELAY_DISABLED = '0';
  assert.match(j.receipt_id, /^STAGE-/); assert.equal(hits.length, 0);
});

test('worker: every job is off by default', async () => {
  const w = await import('../worker.mjs');
  assert.deepEqual(await w.main({}), { followups: 'off', social: 'off', nightly: 'off' });
});

test('every domain config is valid', () => {
  for (const f of fs.readdirSync(path.join(HERE, '../domains'))) {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, '../domains', f), 'utf8'));
    assert.ok(d.domain_id && d.campaigns.length && d.allowed_origins.length && d.tracking.fire_on.length, f);
    assert.ok(!/hook\.(us2\.)?make\.com/.test(JSON.stringify(d)), f + ' must not hold hook URLs');
  }
});
