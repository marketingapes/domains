// Crazy Golf Game "Which Club" picker: the shot maths, the page rules and the shop links.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = createRequire(import.meta.url)(path.join(ROOT, 'cgg/which-club/engine.js'));
const read = (p) => fs.readFileSync(path.join(ROOT, 'cgg/which-club', p), 'utf8');
const LIES = Object.keys(W.LIES);
const club = (yards, lie = 'fairway', wind = 0, slope = 0, bag = W.newBag()) => W.pick({ yards, lie, wind, slope }, bag);

test('level fairway shots at each club\'s own distance get that club', () => {
  for (const c of W.list(W.newBag())) {
    if (c.kind === 'driver') assert.equal(club(c.yards, 'tee').club.id, 'D');
    else assert.equal(club(c.yards).club.id, c.id, c.name);
  }
});

test('wind, slope and lie move the number the way the page says', () => {
  assert.equal(club(150, 'fairway', 10).plays, 165);
  assert.equal(club(150, 'fairway', -10).plays, 143);
  assert.equal(club(150, 'fairway', 0, 10).plays, 160);
  assert.equal(club(150, 'fairway', 0, -10).plays, 140);
  assert.equal(club(140, 'sand').club.id, '6i');
  assert.equal(club(140, 'divot').club.id, '6i');
  assert.equal(club(140).club.id, '7i');
});

test('a longer shot, more headwind or a steeper climb never gives a shorter club', () => {
  const bags = [40, 70, 100, 140, 180, 230].map((seven) => ({ ...W.newBag(), seven }));
  for (const bag of bags) for (const lie of LIES.filter((l) => l !== 'deep')) for (const w of [-20, 0, 20]) for (const s of [-10, 0, 10]) {
    let last = 0;
    for (let y = 41; y <= W.MAX; y++) {
      const here = club(y, lie, w, s, bag).club.yards;
      assert.ok(here >= last, `${bag.seven} ${lie} ${w} ${s} ${y}`);
      last = here;
      assert.ok(club(y, lie, w + 5, s, bag).club.yards >= here);
      assert.ok(club(y, lie, w, s + 5, bag).club.yards >= here);
    }
  }
});

test('no driver off the deck, no long clubs from bad lies, loft from deep rough', () => {
  for (let y = W.MIN; y <= W.MAX; y++) for (const w of [-20, 0, 20]) {
    assert.notEqual(club(y, 'fairway', w).club.kind, 'driver');
    for (const lie of ['rough', 'sand', 'divot']) assert.ok(!['driver', 'wood', 'long'].includes(club(y, lie, w).club.kind));
    assert.ok(['short', 'wedge'].includes(club(y, 'deep', w).club.kind));
  }
  assert.equal(club(200, 'deep').mode, 'escape');
});

test('it says so when the target is out of reach', () => {
  const a = club(300, 'tee');
  assert.equal(a.club.id, 'D'); assert.equal(a.mode, 'short-of-it'); assert.equal(a.left, 80);
  assert.equal(club(150).mode, 'reach');
});

test('odd input and odd bags still give a real club', () => {
  const none = { seven: 140, off: Object.fromEntries(W.CLUBS.map((c) => [c.id, true])) };
  const woods = { seven: 140, off: Object.fromEntries(W.CLUBS.filter((c) => !['driver', 'wood'].includes(c.kind)).map((c) => [c.id, true])) };
  const bad = [undefined, null, 'x', {}, { seven: 'NaN' }, { seven: -5 }, { seven: 9999, own: { D: 'x', PW: -3, ZZ: 5 } }, none, woods, { seven: 140, own: { '8i': 200, D: 60 } }];
  for (const bag of bad) for (const lie of [...LIES, 'moon', undefined]) for (const yards of [NaN, -40, 0, 1, 10, 40, 41, 137.6, 330, 5000, '150', null]) {
    const a = W.pick({ yards, lie, wind: 'gale', slope: undefined }, bag);
    assert.ok(a.club.name && a.club.yards > 0 && a.swing && Number.isFinite(a.plays));
    if (a.left != null) assert.ok(a.left > 0 && a.left < 331);
  }
});

test('the bag follows the 7 iron, keeps a golfer\'s own numbers, and finds the hole', () => {
  const b = W.newBag();
  const names = W.list(b).map((c) => c.id);
  assert.deepEqual(names, [...names].sort((x, y) => W.CLUBS.findIndex((c) => c.id === x) - W.CLUBS.findIndex((c) => c.id === y)));
  b.own.PW = 120; b.seven = 160;
  assert.equal(W.yardsFor(b, 'PW'), 120);
  assert.equal(W.yardsFor(b, 'D'), 251);
  assert.equal(W.biggestGap(W.newBag()).wide, false);
  const g = W.biggestGap({ seven: 150, off: { '5W': true, '4H': true } });
  assert.equal(g.wide, true); assert.equal(g.fix, 'hybrids');
});

test('page: indexable, one H1, says what Rule 4.3 allows, nothing stuck to the bottom of the screen', () => {
  const html = read('index.html');
  assert.match(html, /<meta name="robots" content="index,follow">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/crazygolfgame\.com\/which-club\/">/);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
  assert.match(html, /Rule 4\.3/);
  assert.doesNotMatch(read('app.css'), /position:\s*(fixed|sticky)/);
  assert.doesNotMatch(html + read('app.js'), /Claude|ChatGPT|AI-built|powered by AI/i);
});

test('shop links: approved programs only, sponsored, tagged, disclosed above the links', () => {
  const html = read('index.html');
  const links = html.match(/<a [^>]*data-offer="[^"]+"[^>]*>/g) || [];
  assert.equal(links.length, 3);
  for (const a of links) {
    assert.match(a, /rel="sponsored noopener"/);
    assert.match(a, /golfpartner\.sjv\.io\/c\/335485\/1433527\/17026\?subId1=cgg-club-|click-101511730-(15735305|17315782)\?sid=cgg-club-/);
  }
  assert.ok(html.indexOf('We may earn a commission') < html.indexOf('data-offer='));
});

test('offline copy holds the page\'s own files and never stores other sites', () => {
  const sw = read('sw.js');
  for (const m of sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)) {
    const f = m[1].split('?')[0];
    assert.ok(fs.existsSync(path.join(ROOT, 'cgg', f.endsWith('/') ? `${f}index.html` : f)), f);
  }
  assert.match(sw, /u\.origin !== location\.origin\) return/);
});
