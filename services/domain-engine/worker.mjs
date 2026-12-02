// domain-engine worker — the domain's clock (Render cron). Every job is OFF unless its env flag is "1".
// Jobs only call the domain's own API lanes; they hold no vendor keys. Zero dependencies. Node 20+.
const API = (process.env.ENGINE_API_URL || (process.env.ENGINE_API_HOSTPORT ? 'http://' + process.env.ENGINE_API_HOSTPORT : '')).replace(/\/$/, '');
const TOKEN = process.env.ENGINE_API_TOKEN || '';

async function api(path, body) {
  const r = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

export const JOBS = {
  followups: { flag: 'JOB_FOLLOWUPS', run: async () => {
    const { json } = await api('/v1/campaigns');
    const live = (json.campaigns || []).filter(c => c.status === 'live' && c.sofia?.enabled);
    for (const c of live) await api('/v1/comms/call', { mode: 'due_sweep', campaign_id: c.campaign_id });
    return { campaigns: live.length };
  } },
  social: { flag: 'JOB_SOCIAL', run: async () => (await api('/v1/social/post', { mode: 'next_approved', domain: process.env.DOMAIN_KEY })).json },
  nightly: { flag: 'JOB_NIGHTLY', run: async () => (await api('/v1/campaign/request', { mode: 'nightly_report', domain: process.env.DOMAIN_KEY })).json },
};

export async function main(env = process.env) {
  const results = {};
  for (const [name, job] of Object.entries(JOBS)) {
    if (env[job.flag] !== '1') { results[name] = 'off'; continue; }
    try { results[name] = await job.run(); } catch (e) { results[name] = { error: String(e.message || e) }; }
  }
  console.log(JSON.stringify({ t: new Date().toISOString(), svc: (env.DOMAIN_KEY || 'domain') + '-worker', results }));
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
