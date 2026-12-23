import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir, stat} from 'node:fs/promises';
import {SAMPLE_INQUIRIES, evaluateInquiry, buildReport, nextDollar} from '../lfma/assets/system-room.mjs';
import {readFormData, buildOrderPayload} from '../lfma/assets/order-intake-client.mjs';

const pages = [
  'lfma/system/index.html',
  'lfma/system/room/index.html',
  'lfma/llms.txt'
];
const banned = [/10x/i, /\$100/, /clients tomorrow/i, /AI will replace/i, /\$2,500/, /\b2,500\b/, /3,880/, /3880/, /Phillips/];

async function text(path) {
  return readFile(new URL('../' + path, import.meta.url), 'utf8');
}

test('public system copy stays inside the claim boundary', async () => {
  for (const path of pages) {
    const body = await text(path);
    for (const pattern of banned) assert.doesNotMatch(body, pattern, path);
  }
  const offer = await text('lfma/system/index.html');
  assert.match(offer, /\$7,500/);
  // One price since Dec 22 2026: $7,500 a month, no activation fee.
  assert.match(offer, /Every month<\/span><strong>\$7,500/);
  assert.doesNotMatch(offer, /\$1,500/);
  assert.match(offer, /not a law firm/i);
  assert.match(offer, /Still being built/);
  assert.match(offer, /the-refusal\.mp4/);
  assert.match(offer, /two-lists\.mp4/);
  assert.match(offer, /whose-name\.mp4/);
  const room = await text('lfma/system/room/index.html');
  assert.match(room, /one-case-one-door/);
  assert.match(room, /value="7500"/);
  assert.match(room, /hook\.us2\.make\.com\/dwzmtn5xbkdrt6pjvli9jgy3auppobbi/);
  assert.match(room, /fictional/i);
  const home = await text('lfma/index.html');
  // Homepage rebuilt Dec 14 2026 as the AI Optimization Systems swipe page: one next step (watch it built live), Tex and the phone line.
  assert.doesNotMatch(home, /noindex/);
  assert.match(home, /AI Optimization Systems/);
  assert.doesNotMatch(home, /One Gorilla/i);
  assert.match(home, /id="book"/);
  assert.doesNotMatch(home, /meet\.google\.com/);
  assert.doesNotMatch(home, /id="texBtn"/);
  assert.match(home, /id="sofia"/);
  assert.match(home, /name="request"/);
  assert.match(home, /href="tel:\+12135137977"/);
  // No expired offer, no outcome or cost claims, no promised results.
  assert.doesNotMatch(home, /Holiday Sprint|holiday-sprint-v4|2026-12-01|Cyber Monday|Black Friday|October 19/);
  assert.doesNotMatch(home, /\$74\.12|\$19\.91|\$4\.53|\$5\.49|\$8\.06|per lead|\$7,500|\$5,000|paid for itself|\$90|\$10\.37/i);
  assert.doesNotMatch(home, /position:\s*(fixed|sticky)/);
  for (const name of ['the-refusal.mp4', 'two-lists.mp4', 'whose-name.mp4']) {
    const buf = await readFile(new URL('../lfma/system/media/' + name, import.meta.url));
    assert.ok(buf.subarray(0, 32).includes(Buffer.from('ftyp')), name);
    assert.ok(buf.includes(Buffer.from('avc1')), name);
    assert.equal(buf.includes(Buffer.from('mp4a')), false, name);
    assert.ok(buf.length > 20000 && buf.length < 2000000, name);
  }
});

test('every public LFMA page controls its own share preview', async () => {
  // A page without these tags lets Facebook and LinkedIn pick any picture on it. Pages marked noindex are not meant to be shared.
  const root = new URL('../lfma/', import.meta.url);
  const pages = [];
  async function walk(dir) {
    for (const entry of await readdir(new URL(dir, root), {withFileTypes: true})) {
      if (entry.isDirectory()) await walk(dir + entry.name + '/');
      else if (entry.name.endsWith('.html')) pages.push(dir + entry.name);
    }
  }
  await walk('');
  const site = 'https://lawfirmmarketingapes.com/';
  let checked = 0;
  for (const page of pages) {
    const html = await text('lfma/' + page);
    if (/<meta[^>]*robots[^>]*noindex|<meta[^>]*noindex[^>]*robots/i.test(html) || !html.includes('</head>')) continue;
    for (const key of ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card']) {
      assert.match(html, new RegExp(`<meta[^>]+(?:property|name)="${key}"`), `${page} is missing ${key}`);
    }
    const tag = html.match(/<meta[^>]+property="og:image"[^>]*>/)[0];
    const image = tag.match(/content="([^"]+)"/)[1];
    assert.ok(image.startsWith(site), `${page}: share image must be on this site`);
    const file = new URL('../lfma/' + image.slice(site.length), import.meta.url);
    const found = await stat(file).then(() => true, () => stat(new URL(file.href + '.b64')).then(() => true, () => false));
    assert.ok(found, `${page}: share image ${image} does not exist`);
    checked += 1;
  }
  assert.ok(checked >= 25, `only ${checked} public pages were checked`);
  // The two share images are the size Facebook and LinkedIn ask for, and light enough to load fast.
  for (const name of ['holiday-sprint.jpg', 'default.jpg']) {
    const buf = await readFile(new URL('../lfma/assets/share/' + name, import.meta.url));
    assert.ok(buf.length < 300_000, `${name} is too heavy`);
    let width = 0, height = 0;
    for (let i = 2; i + 9 < buf.length && buf[i] === 0xFF;) {
      const marker = buf[i + 1], size = buf.readUInt16BE(i + 2);
      if (marker >= 0xC0 && marker <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(marker)) { height = buf.readUInt16BE(i + 5); width = buf.readUInt16BE(i + 7); break; }
      i += 2 + size;
    }
    assert.deepEqual([width, height], [1200, 630], `${name} must be 1200 by 630`);
  }
  const home = await text('lfma/index.html');
  assert.match(home, /<meta property="og:image" content="https:\/\/lawfirmmarketingapes\.com\/assets\/share\/default\.jpg">/);
  assert.match(home, /<meta name="twitter:card" content="summary_large_image">/);
});
