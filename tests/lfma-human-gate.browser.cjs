// LFMA human gate in a real browser. No request leaves 127.0.0.1: Google tag requests are caught and counted.
// A scanner-like visit (load, wait, one straight mouse move) loads no tag. A person (mouse path + scroll, a click,
// a touch) loads GTM and GA4 once, after 2.5 s, and sends page_view + human_verified.
// Run: node tests/lfma-human-gate.browser.cjs   (CHROMIUM=/path overrides the browser)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');

const ROOT = path.join(__dirname, '..', 'lfma');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };

function serve() {
  const srv = http.createServer((q, r) => {
    let url = decodeURIComponent(q.url.split('?')[0]);
    if (url.endsWith('/')) url += 'index.html';
    const f = path.join(ROOT, url);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

async function visit(browser, base, pagePath, { webdriver = false, mobile = false, act } = {}) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
  if (!webdriver) await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  const tags = [];
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    const u = route.request().url();
    if (/googletagmanager\.com\/(gtm|gtag)/.test(u)) tags.push(u);
    route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  const page = await ctx.newPage();
  await page.goto(base + pagePath, { waitUntil: 'load' });
  if (act) await act(page);
  await page.waitForTimeout(3200);
  const dl = await page.evaluate(() => (window.dataLayer || []).map((e) => (e && e[0] === 'event') ? 'gtag:' + e[1] : (e && e.event) || (e && e[0]) || '?'));
  const gate = await page.evaluate(() => ({ open: !!(window.EE_HUMAN && window.EE_HUMAN.isOpen()), how: window.EE_HUMAN && window.EE_HUMAN.how(), blocked: !!(window.EE_HUMAN && window.EE_HUMAN.blocked) }));
  await ctx.close();
  return { tags, dl, gate };
}

(async () => {
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const pages = ['/', '/own/ready/', '/talk-to-sofia.html', '/about.html'];
  try {
    for (const p of pages) {
      // 1. Automation flag set: never loads.
      let r = await visit(browser, base, p, { webdriver: true });
      assert.equal(r.tags.length, 0, p + ' webdriver visit loaded tags'); assert.ok(r.gate.blocked, p + ' webdriver not blocked');

      // 2. Scanner: loads, sits, one straight mouse move. No tags.
      r = await visit(browser, base, p, { act: async (pg) => { await pg.waitForTimeout(1200); await pg.mouse.move(10, 10); await pg.mouse.move(900, 600, { steps: 12 }); } });
      assert.equal(r.tags.length, 0, p + ' scanner visit loaded tags: ' + r.tags.join(' '));
      assert.ok(!r.gate.open, p + ' gate opened for a scanner');

      // 3. Person on desktop: wandering mouse + scroll. Tags once, page_view + human_verified.
      r = await visit(browser, base, p, { act: async (pg) => {
        await pg.mouse.move(200, 200); await pg.mouse.move(600, 320, { steps: 8 }); await pg.mouse.move(350, 420, { steps: 8 });
        await pg.mouse.wheel(0, 400); await pg.waitForTimeout(300);
      } });
      assert.equal(r.tags.filter((u) => /gtm\.js/.test(u)).length, 1, p + ' GTM not loaded once');
      assert.equal(r.tags.filter((u) => /gtag\/js/.test(u)).length, 1, p + ' GA4 not loaded once');
      assert.ok(r.dl.includes('gtag:page_view') && r.dl.includes('gtag:human_verified') && r.dl.includes('ee_human'), p + ' missing page_view/human_verified: ' + r.dl.join(','));
      console.log('ok', p, 'person opened by', r.gate.how);
    }
    // 4. Person clicks (desktop) and person touches (phone).
    let r = await visit(browser, base, '/', { act: async (pg) => { await pg.mouse.click(50, 50); } });
    assert.ok(r.gate.open && r.tags.length === 2, 'click did not open gate');
    r = await visit(browser, base, '/', { mobile: true, act: async (pg) => { await pg.touchscreen.tap(100, 300); } });
    assert.ok(r.gate.open && r.tags.length === 2, 'touch did not open gate');
    console.log('ok click + touch');
    console.log('ALL PASS');
  } finally { await browser.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
