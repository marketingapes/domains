// LFMA blast Perspective (lfma/portal/blast/), in a real browser against a mocked Perspective server, synthetic data only:
// emailed-code sign-in, the four headline numbers, scanner rows marked, no sideways scroll at 390px and 1280px,
// Lock clears the screen, no session token in the page. SHOTS=/dir saves screenshots.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');

const ROOT = path.join(__dirname, '..', 'lfma');
const HUB = 'https://perspective-s3b8.onrender.com';
const SESSION = 'ps1.BLASTSESSIONSECRET.sig';
const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'].map((day, i) => ({ day, sent: [0, 0, 2400, 2400][i], bounces: [0, 0, 31, 22][i], blocks: [0, 0, 4, 2][i],
  unsubscribes: [0, 0, 6, 3][i], replies: [0, 0, 3, 2][i], opens_mostly_scanners: [0, 0, 1810, 1650][i], clicks_mostly_scanners: [0, 0, 990, 870][i],
  real_people_from_email: [0, 0, 14, 9][i], real_people_all: [0, 1, 17, 11][i], call_clicks: [0, 0, 4, 2][i], demo_calls: [1, 0, 3, 2][i], demo_transfers: [0, 0, 1, 0][i], signups: [0, 0, 1, 1][i] }));
const F = Object.keys(days[0]).filter((k) => k !== 'day');
const totals = Object.fromEntries(F.map((k) => [k, days.reduce((s, d) => s + d[k], 0)]));
const report = { schema: 'perspective-lfma-blast/v1', generated_at: new Date().toISOString(), gmass_pull: { state: 'ok', last_success_at: new Date().toISOString() },
  totals, rates_pct: { bounce: 1.1, unsubscribe: 0.19, reply: 0.1, real_people: 0.48 }, days,
  sends: [{ campaign_id: '111', subject: 'Try it whenever you want', creation_time: '2026-12-16T08:00:00', gmass_recipients: 2400, sent: 2400, bounces: 31, blocks: 4, unsubscribes: 6, replies: 3, opens_mostly_scanners: 1810, clicks_mostly_scanners: 990 }],
  by_email: [{ utm_campaign: 'own-try-it', utm_content: 'e0', utm_source: 'gmass', real_people: 14, call_clicks: 4, pages: '/own/ready/' }],
  notes: ['Opens and clicks are mostly email security scanners.'] };

function serve() {
  const srv = http.createServer((q, r) => {
    let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!p.startsWith(ROOT)) { r.statusCode = 403; return r.end(); }
    if (p.endsWith('/')) p += 'index.html';
    fs.readFile(p, (e, d) => {
      if (e) { r.statusCode = 404; return r.end(); }
      r.setHeader('content-type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : p.endsWith('.css') ? 'text/css' : 'application/octet-stream');
      r.end(d);
    });
  });
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res(srv)));
}

(async () => {
  const srv = await serve();
  const url = `http://127.0.0.1:${srv.address().port}/portal/blast/`;
  const executablePath = process.env.CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  for (const [w, h] of [[390, 844], [1280, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const seen = [];
    await page.route(HUB + '/**', async (route) => {
      const req = route.request(), p = new URL(req.url()).pathname, auth = (req.headers().authorization || '').replace('Bearer ', '');
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
      seen.push(req.method() + ' ' + p);
      if (p === '/portal/lfma-blast/login') return json(200, { sent: true });
      if (p === '/portal/lfma-blast/verify') return json(200, { session: SESSION, user: {} });
      if (p === '/portal/lfma-blast/blast-report') return auth === SESSION ? json(200, report) : json(401, { detail: 'sign in again' });
      return json(404, { detail: 'not mocked' });
    });
    await page.goto(url);
    assert.equal(await page.isVisible('#gate'), true);
    assert.equal(await page.isVisible('#app'), false);
    await page.fill('#email', 'kyleg@marketingapes.com');
    await page.click('#send');
    await page.waitForSelector('#step-code:not([hidden])');
    await page.fill('#code', '123456');
    await page.click('#go');
    await page.waitForSelector('#app:not([hidden])');
    const tiles = await page.$$eval('#hero .tile b', (els) => els.map((e) => e.textContent));
    assert.deepEqual(tiles, ['23', '6', '2', '5']);
    assert.ok(await page.$$eval('#funnel li.scan', (els) => els.length) === 2, 'opens and clicks are marked as scanners');
    assert.match(await page.textContent('#health'), /Healthy/);
    assert.equal(await page.$$eval('#chart .bar', (els) => els.length), 4);
    assert.match(await page.textContent('#sends'), /Try it whenever you want/);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(wide, false, `no sideways scroll at ${w}px`);
    assert.equal(await page.evaluate((s) => document.documentElement.outerHTML.includes(s), SESSION), false, 'session token never in the page');
    assert.ok(seen.includes('GET /portal/lfma-blast/blast-report'));
    if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, `blast-${w}.png`), fullPage: true }); }
    await page.click('#lock');
    assert.equal(await page.isVisible('#gate'), true);
    assert.equal(await page.isVisible('#app'), false);
    await page.close();
  }
  await browser.close(); srv.close();
  console.log('lfma-blast.browser: ok (390px and 1280px)');
})().catch((e) => { console.error(e); process.exit(1); });
