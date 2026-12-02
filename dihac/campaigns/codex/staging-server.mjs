import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const campaign = 'DIHAC-TORT-DISCOVERY-PILOT';
const fixtureId = /^fixture-[a-z0-9-]{1,48}$/;
const variants = new Set(['A', 'B']);
const assets = new Map([
  ['/campaigns/codex/', ['./index.html', 'text/html; charset=utf-8']],
  ['/campaigns/codex/app.mjs', ['./app.mjs', 'text/javascript; charset=utf-8']],
  ['/campaigns/codex/style.css', ['./style.css', 'text/css; charset=utf-8']],
  ['/assets/sofia/sofia-portrait-440x784.jpg', ['../../assets/sofia/sofia-portrait-440x784.jpg', 'image/jpeg']],
  ['/favicon.svg', ['../../favicon.svg', 'image/svg+xml']],
]);

function json(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function authorized(header, token) {
  const actual = Buffer.from(header ?? '');
  const expected = Buffer.from('Bearer ' + token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function readFixture(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
    return null;
  }
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 512) return null;
    chunks.push(part);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!body || Object.keys(body).length !== 2 ||
      typeof body.fixture_id !== 'string' || !fixtureId.test(body.fixture_id) ||
      !variants.has(body.variant)) return null;
  return { tenant_id: 'DIHAC', campaign_id: campaign, is_test: true, variant: body.variant, fixture_id: body.fixture_id };
}

export function createStagingServer({
  token = process.env.DIHAC_STAGING_TOKEN,
  webhook = process.env.DIHAC_MAKE_FIXTURE_WEBHOOK,
  fetcher = fetch,
} = {}) {
  const wired = !!token && /^https:\/\/hook\.us2\.make\.com\/[a-z0-9]+$/i.test(webhook ?? '');
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const path = (req.url ?? '').split('?', 1)[0];
    if (req.method === 'GET' && path === '/healthz') {
      return json(res, 200, { service: 'dihac-campaign-staging', mode: 'synthetic', make_configured: wired });
    }
    if (path === '/api/staging/fixture') {
      if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
      if (!wired) return json(res, 503, { error: 'staging_unconfigured' });
      if (!authorized(req.headers.authorization, token)) return json(res, 401, { error: 'unauthorized' });
      let fixture;
      try { fixture = await readFixture(req); } catch {}
      if (!fixture) return json(res, 400, { error: 'invalid_fixture' });
      try {
        const response = await fetcher(webhook, {
          method: 'POST',
          body: JSON.stringify(fixture),
          headers: { 'content-type': 'application/json' },
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return json(res, 502, { error: 'make_unavailable' });
        const result = await response.json();
        if (result.status !== 'acknowledged' || result.fixture_id !== fixture.fixture_id ||
            result.variant !== fixture.variant || result.is_test !== true) {
          return json(res, 502, { error: 'invalid_make_receipt' });
        }
        return json(res, 200, { status: 'acknowledged', fixture_id: fixture.fixture_id, variant: fixture.variant, is_test: true });
      } catch {
        return json(res, 502, { error: 'make_unavailable' });
      }
    }
    if (req.method === 'GET' && (path === '/' || path === '/campaigns/codex')) {
      res.writeHead(302, { location: '/campaigns/codex/' });
      return res.end();
    }
    const asset = assets.get(path);
    if (!asset || !['GET', 'HEAD'].includes(req.method)) return json(res, 404, { error: 'not_found' });
    try {
      const data = await readFile(new URL(asset[0], import.meta.url));
      res.writeHead(200, { 'content-type': asset[1], 'content-length': data.length });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch {
      json(res, 500, { error: 'preview_asset_unavailable' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createStagingServer().listen(Number(process.env.PORT ?? 10000), '0.0.0.0');
}
