// domain-engine API — one per domain, same code, different DOMAIN_KEY + env group.
// The page posts the lead here. The engine checks it, stamps server facts, relays it to the
// Make Campaign Kit intake (which stores to BigQuery and routes), then fires the server-side
// conversions (Meta CAPI, GA4 Measurement Protocol) with event_id = receipt so the browser pixel
// and the server event dedupe. Secrets live only in Render env. Zero dependencies. Node 20+.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VERSION = 'domain-engine/1.0.0';

export function env(k, d = '') { return process.env[k] ?? d; }
const on = k => env(k) === '1';

export function loadDomain(key = env('DOMAIN_KEY', 'dihac')) {
  if (!/^[a-z0-9-]+$/.test(key)) throw new Error('bad_domain_key');
  return JSON.parse(fs.readFileSync(path.join(HERE, 'domains', key + '.json'), 'utf8'));
}

// Private lanes for AI seats and the worker. Bearer token required. alias -> env var with the Make hook.
export const PRIVATE_LANES = {
  'comms/call': 'MAKE_HOOK_SOFIA_CALL',
  'comms/text': 'MAKE_HOOK_TEXT',
  'comms/email': 'MAKE_HOOK_EMAIL',
  'social/post': 'MAKE_HOOK_SOCIAL',
  'campaign/request': 'MAKE_HOOK_CAMPAIGN_REQUEST',
};

function log(event, data = {}) { console.log(JSON.stringify({ t: new Date().toISOString(), svc: env('DOMAIN_KEY', 'dihac') + '-api', event, ...data })); }
const sha = v => crypto.createHash('sha256').update(v).digest('hex');

function authed(req) {
  const tok = env('ENGINE_API_TOKEN');
  if (!tok) return false;
  const got = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const want = Buffer.from(tok);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

async function readBody(req, limit = 256_000) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw new Error('too_large'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

export function clientIp(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || req.socket?.remoteAddress || '';
}

// ---- intake contract btl.intake.web/v1 ----
export function parseIntake(raw, contentType = '') {
  let payload;
  if (/json/.test(contentType)) { const j = JSON.parse(raw); payload = j.payload && typeof j.payload === 'object' ? j.payload : j; }
  else { const p = new URLSearchParams(raw).get('payload'); if (!p) throw new Error('missing_payload'); payload = JSON.parse(p); }
  return payload;
}

export function checkIntake(p, domain) {
  const errs = [];
  if (!p || typeof p !== 'object') return ['not_object'];
  if (p.schema !== 'btl.intake.web/v1') errs.push('schema');
  if (!p.submission_id || !/^[A-Za-z0-9-]{8,80}$/.test(p.submission_id)) errs.push('submission_id');
  if (p.domain_id !== domain.domain_id) errs.push('domain_id');
  if (!domain.campaigns.some(c => c.campaign_id === p.campaign_id)) errs.push('campaign_id');
  if (!/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(p.contact?.phone_e164 || '')) errs.push('contact.phone_e164');
  if (p.contact?.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(p.contact.email)) errs.push('contact.email');
  if (!p.consent?.calls?.granted) errs.push('consent');
  return errs;
}

export function isTestLead(p, req) {
  return !!(p.test?.synthetic) || /[?&]test=1\b/.test(p.page_url || '') || env('FORCE_TEST') === '1' ||
    String(req.headers['x-engine-test'] || '') === '1';
}

// ---- server-side conversions ----
export function metaEvent(p, receipt, req, domain) {
  const c = p.contact || {}, a = p.attribution || {};
  const ph = (c.phone_e164 || '').replace(/\D/g, '');
  const ud = { client_ip_address: clientIp(req), client_user_agent: String(req.headers['user-agent'] || '') };
  if (c.email) ud.em = [sha(c.email.trim().toLowerCase())];
  if (ph) ud.ph = [sha(ph)];
  if (c.first_name) ud.fn = [sha(c.first_name.trim().toLowerCase())];
  if (c.last_name) ud.ln = [sha(c.last_name.trim().toLowerCase())];
  if (c.state) ud.st = [sha(String(c.state).trim().toLowerCase())];
  ud.country = [sha('us')];
  ud.external_id = [sha(p.submission_id)];
  if (a.fbc) ud.fbc = a.fbc; else if (a.fbclid) ud.fbc = `fb.1.${Date.now()}.${a.fbclid}`;
  if (a.fbp) ud.fbp = a.fbp;
  return {
    event_name: domain.tracking.meta_event, event_time: Math.floor(Date.now() / 1000), event_id: receipt,
    action_source: 'website', event_source_url: p.page_url, user_data: ud,
    custom_data: { campaign_id: p.campaign_id, lane: domain.campaigns.find(x => x.campaign_id === p.campaign_id)?.lane },
  };
}

async function postJson(url, body, timeoutMs = 4000) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  return { status: r.status, text: (await r.text()).slice(0, 500) };
}

export async function fireConversions(p, receipt, req, domain) {
  const out = {};
  const pixel = env('META_PIXEL_ID', domain.tracking.meta_pixel_id), tok = env('META_CAPI_TOKEN');
  if (on('CAPI_ENABLED') && pixel && tok) {
    const body = { data: [metaEvent(p, receipt, req, domain)] };
    if (env('META_TEST_EVENT_CODE')) body.test_event_code = env('META_TEST_EVENT_CODE');
    try { out.meta = (await postJson(`${env('META_GRAPH_BASE', 'https://graph.facebook.com/v21.0')}/${pixel}/events?access_token=${encodeURIComponent(tok)}`, body)).status; }
    catch (e) { out.meta = 'error'; log('capi.error', { error: String(e.message || e) }); }
  } else out.meta = 'off';
  const mid = env('GA4_MEASUREMENT_ID'), sec = env('GA4_API_SECRET');
  if (on('GA4_MP_ENABLED') && mid && sec) {
    const cid = p.attribution?.ga_client_id || p.submission_id;
    try {
      out.ga4 = (await postJson(`${env('GA4_MP_BASE', 'https://www.google-analytics.com/mp/collect')}?measurement_id=${encodeURIComponent(mid)}&api_secret=${encodeURIComponent(sec)}`,
        { client_id: cid, events: [{ name: domain.tracking.ga4_event, params: { transaction_id: receipt, campaign_id: p.campaign_id, engagement_time_msec: 1 } }] })).status;
    } catch (e) { out.ga4 = 'error'; }
  } else out.ga4 = 'off';
  return out;
}

// ---- relay to Make ----
async function relayIntake(p) {
  const url = env('MAKE_HOOK_INTAKE');
  if (!url) return { status: 503, json: { ok: false, error: 'intake_not_configured' } };
  if (on('RELAY_DISABLED')) return { status: 200, json: { status: 'accepted', receipt_id: 'STAGE-' + sha(p.submission_id).slice(0, 10).toUpperCase(), mode: 'test', relayed: false } };
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ payload: JSON.stringify(p), submission_id: p.submission_id }), signal: AbortSignal.timeout(15000) });
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = { ok: r.ok, body: text.slice(0, 500) }; }
  return { status: r.status, json };
}

async function relayLane(envVar, body) {
  const url = env(envVar);
  if (!url) return { status: 404, json: { ok: false, error: 'lane_not_configured' } };
  if (on('RELAY_DISABLED')) return { status: 202, json: { ok: true, relayed: false } };
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(15000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { ok: r.ok }; }
  return { status: r.status, json: j };
}

function cors(req, res, domain) {
  const o = String(req.headers.origin || '');
  if (o && domain.allowed_origins.includes(o)) { res.setHeader('access-control-allow-origin', o); res.setHeader('vary', 'origin'); res.setHeader('access-control-allow-methods', 'POST, OPTIONS'); res.setHeader('access-control-allow-headers', 'content-type'); }
}
function send(res, code, obj) { if (!res.headersSent) { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); } res.end(JSON.stringify(obj)); }

export function createServer() {
  return http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), p = u.pathname;
    let domain;
    try { domain = loadDomain(); } catch (e) { return send(res, 500, { ok: false, error: 'domain_config' }); }
    try {
      if (p === '/healthz' || p === '/v1/health') return send(res, 200, {
        ok: true, version: VERSION, domain: domain.domain_id, relay: !on('RELAY_DISABLED'),
        intake: !!env('MAKE_HOOK_INTAKE'), capi: on('CAPI_ENABLED') && !!env('META_CAPI_TOKEN'), ga4_mp: on('GA4_MP_ENABLED') && !!env('GA4_API_SECRET'),
        campaigns: domain.campaigns.map(c => c.campaign_id),
      });

      if (p === '/v1/intake') {
        cors(req, res, domain);
        if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
        if (req.method !== 'POST') return send(res, 405, { ok: false });
        let payload;
        try { payload = parseIntake(await readBody(req), String(req.headers['content-type'] || '')); }
        catch (e) { return send(res, e.message === 'too_large' ? 413 : 400, { ok: false, error: 'bad_payload' }); }
        const errs = checkIntake(payload, domain);
        if (errs.length) { log('intake.rejected', { errs, campaign_id: payload?.campaign_id }); return send(res, 422, { ok: false, error: 'invalid', fields: errs }); }
        const test = isTestLead(payload, req);
        payload.test = { ...(payload.test || {}), synthetic: test };
        payload.server = { engine: VERSION, received_at: new Date().toISOString(), client_ip: clientIp(req), user_agent: String(req.headers['user-agent'] || '').slice(0, 400), origin: String(req.headers.origin || '') };
        // Test leads never reach a firm. Make's LawRuler scenario (6926529) already refuses tests; the engine holds them
        // here too, so a test never even reaches the firm's lane.
        const camp = domain.campaigns.find(c => c.campaign_id === payload.campaign_id);
        const out = test && camp.delivery === 'lawruler'
          ? { status: 200, json: { status: 'accepted', receipt_id: 'HELD-' + sha(payload.submission_id).slice(0, 10).toUpperCase(), mode: 'test', relayed: false, held: 'test_lead_firm_lane' } }
          : await relayIntake(payload);
        const receipt = out.json?.receipt_id;
        let conv = { meta: 'skipped', ga4: 'skipped' };
        const fires = domain.tracking.fire_on.includes(payload.screening?.web_outcome);
        if (out.status < 300 && receipt && fires && !test && out.json.mode !== 'test') conv = await fireConversions(payload, receipt, req, domain);
        log('intake.done', { campaign_id: payload.campaign_id, status: out.status, receipt, test, outcome: payload.screening?.web_outcome, conv });
        return send(res, out.status, { ...out.json, server_events: conv });
      }

      let m = p.match(/^\/v1\/sofia\/context\/([A-Za-z0-9-]+)$/);
      if (m) {
        if (!authed(req)) return send(res, 401, { ok: false });
        const c = domain.campaigns.find(x => x.campaign_id === m[1]);
        return c ? send(res, 200, { ok: true, context: { campaign_id: c.campaign_id, lane: c.lane, firm: c.firm, tort: c.tort, sofia_enabled: !!c.sofia?.enabled, hours: c.sofia?.hours, status: c.status } })
          : send(res, 404, { ok: false, error: 'unknown_campaign' });
      }
      if (p === '/v1/campaigns') { if (!authed(req)) return send(res, 401, { ok: false }); return send(res, 200, { ok: true, domain: domain.domain_id, campaigns: domain.campaigns }); }

      m = p.match(/^\/v1\/(comms\/(?:call|text|email)|social\/post|campaign\/request)$/);
      if (m) {
        if (!authed(req)) return send(res, 401, { ok: false });
        if (req.method !== 'POST') return send(res, 405, { ok: false });
        const out = await relayLane(PRIVATE_LANES[m[1]], await readBody(req));
        return send(res, out.status, out.json);
      }
      return send(res, 404, { ok: false, error: 'not_found' });
    } catch (e) {
      log('error', { path: p, error: String(e.message || e) });
      return send(res, 500, { ok: false, error: 'server_error' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(env('PORT', '10000'));
  createServer().listen(port, () => log('listening', { port, version: VERSION, relay: !on('RELAY_DISABLED') }));
}
