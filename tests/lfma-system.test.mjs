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
  // Homepage rebuilt Dec 2026 to tell the story (ad to signed client). Dec 12: it leads with Kyle personally, in his own voice, with one next step: work with Kyle.
  assert.match(home, /<h1>AI is here\. <em>I&nbsp;know how to use it\.<\/em><\/h1>/);
  assert.ok(home.indexOf('class="hero-photo"') > 0 && home.indexOf('class="hero-photo"') < home.indexOf('id="story"'), 'Kyle is in the hero');
  assert.match(home, /which ones became signed clients/);
  assert.match(home, /You work with me, not an agency/);
  assert.match(home, /I give you perspective, <em>based on results\.<\/em>/);
  // First person only: Kyle says "I", never "we", "us" or "our".
  const words = home.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ');
  assert.doesNotMatch(words, /\b(we|us|our|ours)\b/i);
  assert.doesNotMatch(home, /Book time with Kyle/);
  // The demo is prominent, and the cost block shows two prices only: the pilot and the full system.
  assert.match(home, /href="\/firm-demo\/"[^>]*data-demo-run="hero"/);
  assert.match(home, /href="\/firm-demo\/"[^>]*data-demo-run="band"/);
  assert.match(home, /What it costs a firm/);
  assert.match(home, /\$30,000/);
  assert.match(home, /The full system · one-time setup/);
  assert.match(home, /For any firm, in any practice area\./);
  assert.match(home, /I don't just fix your Google or your Facebook/);
  assert.match(home, /One system that replaces the whole thing: your website, your CRM, your social, your calls, texts and email, and your AI outreach\./);
  assert.deepEqual([...new Set(home.match(/\$[\d,]+/g))].sort(), ['$2,500', '$30,000']);
  const demo = await text('lfma/firm-demo/index.html');
  assert.doesNotMatch(demo, /placeholder ·|\[Offer|\[Placeholder|data-template-slot/i);
  assert.match(demo, /\$2,500/);
  assert.match(demo, /\$30,000/);
  assert.match(demo, /GTM-NWVHNTVK/);
  assert.match(demo, /not a law firm/i);
  assert.match(demo, /Part of the Marketing Apes Network/);
  for (const f of ['template.css', 'demo.js', 'motion.js', 'config.js']) await stat(new URL('../lfma/firm-demo/' + f, import.meta.url));
  // Sofia, the AI prequal bot, is step two of the four steps.
  assert.match(home, /<h3>Sofia prequalifies<\/h3>/);
  assert.match(home, /Sofia is my AI prequal bot/);
  assert.match(home, /href="\/campaign-offer-special\/perspective\/"/);
  assert.match(home, /<form[^>]*\bid="firmForm"/);
  assert.match(home, /id="fBrief"/);
  assert.match(home, /id="fStates"/);
  assert.match(home, /function sendToKyle\(/);
  assert.match(home, /<button type="submit" class="btn block" id="buildBtn">Work with Kyle<\/button>/);
  assert.match(home, /The Campaign Pilot/);
  assert.match(home, /\$2,500/);
  // No expired offer, no outcome or cost claims, no promised results.
  assert.doesNotMatch(home, /Holiday Sprint|holiday-sprint-v4|2026-12-01|Cyber Monday|Black Friday|October 19/);
  assert.doesNotMatch(home, /\$74\.12|\$19\.91|\$4\.53|\$5\.49|\$8\.06|per lead|\$7,500|\$5,000|\$5K|paid for itself/i);
  assert.match(home, /I don't promise a number of cases/);
  // Every link that leaves the homepage opens in a new tab, so the visitor never loses the form.
  for (const tag of home.match(/<a\b[^>]*>/g)) {
    const href = (tag.match(/href="([^"]*)"/) || [])[1];
    if (!href || /^(#|tel:|mailto:)/.test(href)) continue;
    assert.match(tag, /target="_blank"/, href);
  }
  // The form still sends the same fields to the same Make hook; only the message wording changed.
  assert.match(home, /campaign', 'holiday-sprint-2026'/);
  assert.match(home, /source: 'lfma\/campaign-offer-special'/);
  // Car accident demo line stays, as one small line below the form. Other numbers stay off this page.
  assert.match(home, /href="tel:\+16195391455"/);
  assert.match(home, /\(619\) 539-1455/);
  assert.ok(home.indexOf('id="firmForm"') < home.indexOf('id="demo"'), 'form comes before the demo line');
  assert.doesNotMatch(home, /href="tel:\+12138787408"|6692099040|\(669\) 209-9040/);
  // Network footer line, disclosures link, and no sticky call to action.
  assert.match(home, /Part of the Marketing Apes Network/);
  assert.match(home, /href="\/disclosures\.html"/);
  assert.doesNotMatch(home, /position:\s*(fixed|sticky)/);
  assert.match(await text('lfma/disclosures.html'), /not a law firm/i);
  // Files the page and the email point at must exist.
  for (const f of ['platforms/facebook.png', 'platforms/instagram.png', 'platforms/tiktok.png', 'platforms/youtube.png', 'platforms/google.png', 'platforms/chatgpt.png', 'kyle-headshot-480.jpg', 'kyle-headshot-840.jpg', 'kyle-headshot-160.jpg', 'kyle-headshot-200.jpg', 'holiday-sprint-email-thumb.jpg', 'mascot.png', 'network/btl.jpg', 'network/nil.jpg', 'network/dihac.jpg']) {
    await stat(new URL('../lfma/assets/' + f, import.meta.url));
  }
  for (const site of ['https://besttortlawyers.com/', 'https://nearestinjurylawyers.com/', 'https://doihaveaclaim.ai/']) assert.ok(home.includes('href="' + site + '"'), site);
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
  assert.match(home, /<meta property="og:image" content="https:\/\/lawfirmmarketingapes\.com\/assets\/share\/default\.jpg">/);
  assert.match(home, /<meta name="twitter:card" content="summary_large_image">/);
});
