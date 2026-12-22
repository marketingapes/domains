// Page-template starters in a real browser at phone size (synthetic data only, nothing leaves 127.0.0.1).
// Checks: the fit questions and the button fit the first screen, Next asks for every answer, name and phone take the
// same spot, consent sits above the button, and fit / not fit land on different thank-you pages.
// Run: node tests/page-templates-qualify.browser.cjs   (SHOTS=/dir saves screenshots)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const PT = path.join(__dirname, '..', 'page-templates');
// Full screen, then what is left once the phone browser's own bars are showing.
const SIZES = [['390x844', { width: 390, height: 844 }], ['390x664', { width: 390, height: 664 }], ['375x667', { width: 375, height: 667 }], ['360x640', { width: 360, height: 640 }]];
const SHOTS = process.env.SHOTS || '';

(async () => {
  const { render } = await import(path.join(PT, 'fill.mjs'));
  const tpl = fs.readFileSync(path.join(PT, 'swipe-base/template.html'), 'utf8');
  const pages = {}, posts = [];
  const srv = http.createServer((q, r) => {
    const url = q.url.split('?')[0];
    if (url === '/hook') { let b = ''; q.on('data', (c) => { b += c; }); return q.on('end', () => { posts.push(JSON.parse(new URLSearchParams(b).get('payload'))); r.end('ok'); }); }
    r.setHeader('content-type', 'text/html'); r.end(pages[url] || `<title>${url}</title>`);
  });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const rows = fs.readdirSync(path.join(PT, 'starters')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(PT, 'starters', f), 'utf8')));
  for (const row of rows) {
    pages[`/p/${row.page_id}`] = render(row, tpl, { live: false });
    const live = { ...row, webhook_url: base + '/hook', thank_you_qualified: '/fits', thank_you_not_qualified: '/does-not-fit' };
    // Local mock only: drop the page's CSP and any tag manager so the post stays on this machine.
    pages[`/l/${row.page_id}`] = render(live, tpl, { live: true }).replace(/<meta[^>]+Content-Security-Policy[^>]*>/i, '').replace(/https:\/\/www\.googletagmanager\.com/g, base);
  }
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const problems = [];
  for (const [name, viewport] of SIZES) {
    const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.route('**/*', (rt) => (rt.request().url().startsWith(base) ? rt.continue() : rt.abort()));
    for (const row of rows) {
      const p = await ctx.newPage();
      const shot = (s) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `${row.page_id}-${name}-${s}.png`) }) : null);
      const inView = async (sel, what) => { const b = await p.locator(sel).first().boundingBox(); console.log(`${row.page_id} ${name} ${what}: ${b ? `${Math.round(b.y)}-${Math.round(b.y + b.height)}` : 'not shown'}`); if (!b || b.y < 0 || b.y + b.height > viewport.height || b.x < 0 || b.x + b.width > viewport.width) problems.push(`${row.page_id} ${name}: ${what} is outside the first screen (${b ? `${Math.round(b.y)}-${Math.round(b.y + b.height)} of ${viewport.height}` : 'not shown'})`); };
      await p.goto(`${base}/p/${row.page_id}`); await p.waitForTimeout(400);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
      await inView('h1', 'headline'); await inView('[data-next]', 'Next button'); await shot('1-questions');
      await p.locator('[data-next]').click(); assert.ok(await p.locator('[data-who]').isHidden(), 'Next waits for the answers');
      for (const q of row.qualify) await p.selectOption(`[name=q_${q.key}]`, { label: q.options.find((o) => o.fit).label });
      await p.locator('[data-next]').click();
      assert.ok(await p.locator('[data-who]').isVisible()); assert.ok(await p.locator('[data-ask]').isHidden());
      await inView('[name=phone]', 'phone box'); await inView('#pageForm [type=submit]', 'submit button'); await inView('#pageForm .consent', 'consent wording'); await shot('2-contact');
      const c = await p.locator('#pageForm .consent').boundingBox(), b = await p.locator('#pageForm [type=submit]').boundingBox();
      assert.ok(c.y + c.height <= b.y + 1, 'consent is above the button');
      await p.close();
      for (const fit of [true, false]) {
        const l = await ctx.newPage(); await l.goto(`${base}/l/${row.page_id}`);
        const gate = row.qualify.findIndex((q) => q.options.some((o) => !o.fit));
        for (const [i, q] of row.qualify.entries()) await l.selectOption(`[name=q_${q.key}]`, { label: q.options.find((o) => o.fit === (fit || i !== gate)).label });
        await l.locator('[data-next]').click();
        await l.fill('[name=name]', 'Test Person'); await l.fill('[name=phone]', '5555550100'); if (await l.locator('[name=email]').count()) await l.fill('[name=email]', 'test@example.com');
        await l.locator('#pageForm [type=submit]').click(); await l.waitForURL(`${base}/${fit ? 'fits' : 'does-not-fit'}`);
        assert.equal(posts.at(-1).qualified, fit); assert.equal(posts.at(-1).answers.length, row.qualify.length);
        await l.close();
      }
    }
    await ctx.close();
  }
  await browser.close(); srv.close();
  assert.deepEqual(problems, [], problems.join('\n'));
  console.log(`PAGE TEMPLATE STARTERS: PASS (${rows.length} pages, ${SIZES.length} phone sizes)`);
})().catch((e) => { console.error(e); process.exit(1); });
