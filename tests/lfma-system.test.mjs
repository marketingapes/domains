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
  assert.match(offer, /\$1,500/);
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
  assert.match(home, /href="\/campaign-offer-special\/perspective\/"/);
  assert.match(home, /<form[^>]*\bid="firmForm"/);
  assert.match(home, /id="fBrief"/);
  assert.match(home, /id="fStates"/);
  assert.match(home, /function sendToKyle\(/);
  // Campaign Pilot offer (was the Holiday Sprint until Dec 2026): $2,500 flat, one tort, three pages, three ad platforms, over a set campaign window.
  assert.match(home, /The Campaign Pilot/);
  assert.doesNotMatch(home, /Holiday Sprint|2026-12-01|\$74\.12/);
  assert.match(home, /\$2,500/);
  assert.doesNotMatch(home, /Cyber Monday|Black Friday/);

  assert.match(home, /Facebook and Instagram, Google, and ChatGPT/);
  // The demo has two actions only: call Sofia, or book time with Kyle. No browser demo link, no walkthrough button.
  assert.doesNotMatch(home, /href="\/talk-to-sofia\.html"|id="demoCta"|Talk in your browser|walk me through/);
  // Every link that leaves the homepage opens in a new tab, so the visitor never loses the offer and form.
  for (const tag of home.match(/<a\b[^>]*>/g)) {
    const href = (tag.match(/href="([^"]*)"/) || [])[1];
    if (!href || /^(#|tel:|mailto:)/.test(href)) continue;
    assert.match(tag, /target="_blank"/, href);
  }
  assert.match(home, /campaign', 'holiday-sprint-2026'/);
  // Car accident demo line (Vapi number, demo assistant). The Paraquat and Glassman numbers stay off this page.
  assert.match(home, /href="tel:\+16195391455"/);
  assert.match(home, /\(619\) 539-1455/);
  // The offer and a one-screen request form are the first thing after the hero; the live demo line follows.
  assert.ok(home.indexOf('id="firmForm"') < home.indexOf('id="demo"'), 'form comes before the demo');
  assert.ok(home.indexOf('id="demo"') < home.indexOf('id="why-now"'), 'demo comes before why-now');
  assert.match(home, /<button type="submit" class="btn block" id="buildBtn">Book time with Kyle<\/button>/);
  assert.doesNotMatch(home, /id="nextBtn"|id="backBtn"|data-step=/);
  // Video slot: present between the hero and the form, and hidden while no source is set.
  const slot = home.match(/<div id="video"[^>]*>/);
  assert.ok(slot, 'video slot exists');
  assert.ok(home.indexOf('id="video"') < home.indexOf('id="firmForm"'), 'video slot sits above the form');
  if (/data-youtube=""/.test(slot[0]) && /data-mp4=""/.test(slot[0])) assert.match(slot[0], /\bhidden\b/);
  // The slot now carries the Holiday Sprint video; its file and poster must exist in the site.
  assert.match(slot[0], /data-mp4="\/assets\/holiday-sprint-v4\.mp4"/);
  assert.match(home, /Watch · under two minutes/);
  assert.doesNotMatch(home, /Watch · one minute/);
  assert.ok((await stat(new URL('../lfma/assets/holiday-sprint-v4.mp4', import.meta.url))).size > 5_000_000, 'the narrated cut is the one on the page');
  await text('lfma/assets/holiday-sprint-poster.jpg');
  // Platform icons and Kyle's photo: the files the page and the email point at must exist.
  for (const f of ['platforms/facebook.png', 'platforms/instagram.png', 'platforms/google.png', 'platforms/chatgpt.png', 'kyle-headshot-480.jpg', 'kyle-headshot-200.jpg', 'holiday-sprint-email-thumb.jpg']) {
    await text('lfma/assets/' + f);
  }
  assert.match(home, /class="plats"/);
  assert.match(home, /class="kyle-strip"/);
  assert.match(home, /A full campaign, <em>built in hours\.<\/em>/);
  assert.doesNotMatch(home, /October 19|\$7,500|\$5,000/);
  for (const p of ['/paraquat/"', '/paraquat/talk-to-sofia/"', '/paraquat/quiz/"']) assert.ok(home.includes('https://besttortlawyers.com' + p), p);
  assert.doesNotMatch(home, />Call Sofia to test</);
  assert.doesNotMatch(home, /href="tel:\+12138787408"/);
  assert.doesNotMatch(home, /6692099040|\(669\) 209-9040/);
  assert.doesNotMatch(home, /LA County abuse claims, May 2026/);
  assert.doesNotMatch(home, /ownerFields|lfma-owner-request/);
  assert.doesNotMatch(home, /\/lfma-request\/client\.mjs/);
});

test('the wrong inquiry dies and the inside inquiry is handed off', () => {
  const wrong = evaluateInquiry(SAMPLE_INQUIRIES[0]);
  const inside = evaluateInquiry(SAMPLE_INQUIRIES[1]);
  assert.equal(wrong.decision, 'REFUSED');
  assert.deepEqual(wrong.reasons, ['Outside 12 months', 'Already has a lawyer']);
  assert.equal(inside.decision, 'HANDOFF');
  assert.equal(inside.reasons.length, 0);
});

test('one reject waits and the same reason twice pauses the next dollar', () => {
  assert.equal(nextDollar([]).pause, false);
  const once = nextDollar([{decision: 'REJECT', reason: 'Already has a lawyer'}]);
  assert.equal(once.pause, false);
  const twice = buildReport({
    matter: 'Arizona motor-vehicle injury',
    evaluations: [evaluateInquiry(SAMPLE_INQUIRIES[0]), evaluateInquiry(SAMPLE_INQUIRIES[1])],
    marks: [
      {decision: 'REJECT', reason: 'Already has a lawyer'},
      {decision: 'REJECT', reason: 'already has a lawyer'}
    ]
  });
  assert.equal(twice.refused, 1);
  assert.equal(twice.handed, 1);
  assert.equal(twice.pause, true);
  assert.match(twice.change, /Pause media/);
});

test('the room brief is a scope, not an invoice', () => {
  const form = new FormData();
  form.set('buyer_name', 'Example Firm');
  form.set('contact_name', 'Ada Partner');
  form.set('email', 'ada@example.com');
  form.set('phone', '6195550100');
  form.set('states', 'Arizona');
  form.set('case_types', 'Arizona motor-vehicle injury');
  form.set('product', 'one-case-one-door');
  form.set('price_usd', '7500');
  form.set('type', 'Law firm');
  form.set('notes', 'Scope only. Media is not authorized.');
  const raw = readFormData(form);
  const payload = buildOrderPayload(raw, {
    referenceId: 'MAO-00000000-0000-4000-8000-000000000001',
    tenantId: 'LFMA',
    sourceUrl: 'https://lawfirmmarketingapes.com/system/room/',
    pageVersion: 'lfma-system-room-v1',
    now: new Date('2026-10-05T12:00:00Z')
  });
  assert.equal(payload.get('price_usd'), '7500');
  assert.equal(payload.get('product'), 'one-case-one-door');
  assert.match(payload.get('notes'), /NOT VERIFIED/);
  assert.match(payload.get('notes'), /not an invoice/);
});

test('films are h264 and carry no audio track', async () => {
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
  assert.match(home, /<meta property="og:image" content="https:\/\/lawfirmmarketingapes\.com\/assets\/share\/holiday-sprint\.jpg">/);
  assert.match(home, /<meta name="twitter:card" content="summary_large_image">/);
});
