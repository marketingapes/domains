/* Which Club: the shot maths. No page, no network, no storage, so it can be tested on its own
   (tests/cgg-which-club.test.mjs). All distances are yards.

   Where the numbers come from (read Dec 23 2026):
   - Bag shape: each club as a share of the 7 iron, averaged from Shot Scope's published club
     distances for men (Golf Monthly) and women (MyGolfSpy). They include real misses and roll.
   - Wind: into you adds 1% of the shot per mph, behind you takes off 0.5% per mph (Golf Monthly).
   - Slope: one yard for every yard the green sits above or below you (TrackMan, via Golf Digest).
   - Divot or bare: 198 yards against 214 from the fairway, about 7% (Golf.com club test).
   - Fairway sand: take one more club, and clear the lip first (Golf.com).
   - Deep rough: Golf Digest's US Open test lost 7 to 18 yards; the Golf.com club test lost far more
     with a longer iron. If you can't see half the ball, take loft (Golf.com).
   - "Rough" means you can see more than half the ball. The 4% is our own small allowance. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WhichClub = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // id, name, short name, share of 7 iron, in the starting bag, rank (long to short), kind
  var CLUBS = [
    { id: 'D',  name: 'Driver',          short: 'DR', r: 1.57, on: 1, kind: 'driver' },
    { id: '3W', name: '3 wood',          short: '3W', r: 1.38, on: 1, kind: 'wood' },
    { id: '5W', name: '5 wood',          short: '5W', r: 1.29, on: 1, kind: 'wood' },
    { id: '7W', name: '7 wood',          short: '7W', r: 1.25, on: 0, kind: 'rescue' },
    { id: '3H', name: '3 hybrid',        short: '3H', r: 1.26, on: 0, kind: 'rescue' },
    { id: '4H', name: '4 hybrid',        short: '4H', r: 1.21, on: 1, kind: 'rescue' },
    { id: '5H', name: '5 hybrid',        short: '5H', r: 1.16, on: 0, kind: 'rescue' },
    { id: '4i', name: '4 iron',          short: '4i', r: 1.19, on: 0, kind: 'long' },
    { id: '5i', name: '5 iron',          short: '5i', r: 1.12, on: 1, kind: 'iron' },
    { id: '6i', name: '6 iron',          short: '6i', r: 1.06, on: 1, kind: 'iron' },
    { id: '7i', name: '7 iron',          short: '7i', r: 1,    on: 1, kind: 'iron' },
    { id: '8i', name: '8 iron',          short: '8i', r: 0.93, on: 1, kind: 'short' },
    { id: '9i', name: '9 iron',          short: '9i', r: 0.85, on: 1, kind: 'short' },
    { id: 'PW', name: 'Pitching wedge',  short: 'PW', r: 0.75, on: 1, kind: 'wedge' },
    { id: 'GW', name: 'Gap wedge',       short: 'GW', r: 0.65, on: 1, kind: 'wedge' },
    { id: 'SW', name: 'Sand wedge',      short: 'SW', r: 0.55, on: 1, kind: 'wedge' },
    { id: 'LW', name: 'Lob wedge',       short: 'LW', r: 0.47, on: 0, kind: 'wedge' }
  ];
  var BY = {}; CLUBS.forEach(function (c, i) { c.rank = i; BY[c.id] = c; });

  // keep = how much of its normal distance a club keeps; no = kinds of club we won't suggest
  var LIES = {
    tee:     { name: 'Tee',     keep: 1,    no: [] },
    fairway: { name: 'Fairway', keep: 1,    no: ['driver'] },
    rough:   { name: 'Rough',   keep: 0.96, no: ['driver', 'wood', 'long'] },
    deep:    { name: 'Deep',    keep: 0.85, no: ['driver', 'wood', 'long', 'rescue', 'iron'] },
    sand:    { name: 'Sand',    keep: 0.93, no: ['driver', 'wood', 'long'] },
    divot:   { name: 'Divot',   keep: 0.93, no: ['driver', 'wood', 'long'] }
  };
  var MIN = 10, MAX = 330, DEFAULT_7I = 140;

  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /* bag = { seven: yards, own: {id: yards}, off: {id: true}, on: {id: true} } */
  function newBag() { return { seven: DEFAULT_7I, own: {}, off: {}, on: {} }; }
  function carries(bag, id) { return !!(bag.on[id] || (BY[id].on && !bag.off[id])); }
  function yardsFor(bag, id) {
    if (id === '7i') return bag.seven;
    return bag.own[id] != null ? bag.own[id] : Math.round(bag.seven * BY[id].r);
  }
  function list(bag) { // clubs in the bag, longest first
    return CLUBS.filter(function (c) { return carries(bag, c.id); })
      .map(function (c) { return { id: c.id, name: c.name, short: c.short, kind: c.kind, rank: c.rank, yards: yardsFor(bag, c.id) }; })
      .sort(function (a, b) { return b.yards - a.yards || a.rank - b.rank; });
  }
  function cleanBag(b) { // anything saved on a phone gets checked before it is used
    var out = newBag(); b = b && typeof b === 'object' ? b : {};
    out.seven = Math.round(clamp(num(b.seven, DEFAULT_7I), 40, 230));
    CLUBS.forEach(function (c) {
      if (b.own && b.own[c.id] != null && c.id !== '7i' && isFinite(Number(b.own[c.id]))) out.own[c.id] = Math.round(clamp(Number(b.own[c.id]), 10, 380));
      if (b.off && b.off[c.id] === true) out.off[c.id] = true;
      if (b.on && b.on[c.id] === true) out.on[c.id] = true;
    });
    if (!list(out).length) { out.off = {}; }
    return out;
  }

  /* What the shot plays. wind: mph, + into you, - behind you. slope: yards, + green above you. */
  function playsLike(yards, wind, slope) {
    var w = wind > 0 ? yards * 0.01 * wind : yards * 0.005 * wind;
    var s = clamp(slope, -yards * 0.25, yards * 0.25); // a 20 yard pitch can't play like minus 3
    return { total: yards + w + s, wind: w, slope: s };
  }

  function pick(shot, bag) {
    bag = cleanBag(bag);
    var lie = LIES[shot.lie] ? shot.lie : 'fairway', L = LIES[lie];
    var d = clamp(num(shot.yards, 150), MIN, MAX);
    var wind = clamp(num(shot.wind, 0), -30, 30), slope = clamp(num(shot.slope, 0), -30, 30);
    var plays = playsLike(d, wind, slope), P = plays.total;
    var all = list(bag);
    var can = all.filter(function (c) { return L.no.indexOf(c.kind) < 0; });
    // A bag with nothing suitable (three woods, say): use the most lofted club there is.
    if (!can.length) can = [all[all.length - 1]];
    can = can.map(function (c) { return { id: c.id, name: c.name, short: c.short, kind: c.kind, yards: c.yards, here: c.yards * L.keep }; });

    var out = { yards: d, lie: lie, plays: Math.round(P), windYards: Math.round(plays.wind), slopeYards: Math.round(plays.slope), lieKeep: L.keep };
    var chosen = null, i;

    // Around the green, feel beats full-swing numbers.
    if (d <= 40) {
      var order = (lie === 'tee' || lie === 'fairway') && d <= 20 ? ['PW', '9i', 'GW', '8i', 'SW'] :
                  lie === 'divot' && d <= 20 ? ['PW', 'GW', '9i', 'SW'] : ['SW', 'LW', 'GW', 'PW'];
      for (i = 0; i < order.length && !chosen; i++) chosen = can.filter(function (c) { return c.id === order[i]; })[0] || null;
      if (!chosen) chosen = can[can.length - 1];
      out.mode = 'short';
      out.swing = lie === 'sand' ? 'Splash it out' : d <= 20 && lie !== 'deep' && lie !== 'rough' ? 'Chip and run' : 'Little pitch';
    } else {
      // Shortest club that gets there. Being 2% light (3 yards at most) still counts as there.
      var slack = Math.min(3, P * 0.02);
      for (i = can.length - 1; i >= 0 && !chosen; i--) if (can[i].here >= P - slack) chosen = can[i];
      if (!chosen) {
        chosen = can[0];
        out.mode = 'short-of-it';
        // Buried and well out of range: a couple more yards aren't worth the risk, so take loft and get out.
        if (lie === 'deep' && d * (1 - chosen.here / P) > 12) {
          chosen = can.filter(function (c) { return c.kind === 'wedge'; })[0] || can[can.length - 1];
          out.mode = 'escape';
        }
        // What is left once this club has flown as far as it goes in these conditions.
        out.left = Math.max(1, Math.round(d * (1 - chosen.here / P)));
        out.swing = out.mode === 'escape' ? 'Just get it out' : lie === 'tee' ? 'Send it' : 'Full swing';
      } else {
        out.mode = 'reach';
        var share = P / chosen.here;
        out.share = share;
        out.swing = share >= 0.975 ? 'Full swing' : share >= 0.93 ? 'Smooth swing' : share >= 0.86 ? 'Grip down, swing easy' : share >= 0.7 ? 'Three-quarter swing' : 'Half swing';
      }
    }
    out.club = { id: chosen.id, name: chosen.name, short: chosen.short, kind: chosen.kind, yards: chosen.yards, here: Math.round(chosen.here) };
    var at = can.indexOf(chosen);
    function near(c) { return c ? { id: c.id, name: c.name, short: c.short, here: Math.round(c.here) } : null; }
    out.longer = near(can[at - 1]); out.shorter = near(can[at + 1]);
    // When the shorter club is only a few yards light, it is a fair choice too.
    out.close = out.mode === 'reach' && out.shorter && P - can[at + 1].here <= 4 && share < 0.975 ? out.shorter : null;
    return out;
  }

  /* The widest hole between neighbouring full-swing clubs, pitching wedge up to the longest fairway club. */
  function biggestGap(bag) {
    var a = list(cleanBag(bag)).filter(function (c) { return c.kind !== 'driver'; }), best = null;
    for (var i = 0; i < a.length - 1; i++) {
      var g = a[i].yards - a[i + 1].yards;
      if (!best || g > best.yards) best = { yards: g, longer: a[i], shorter: a[i + 1] };
    }
    if (!best) return null;
    best.mid = Math.round((best.longer.yards + best.shorter.yards) / 2);
    best.wide = best.yards >= Math.max(16, best.longer.yards * 0.13);
    best.fix = best.shorter.kind === 'wedge' ? 'wedges' : best.longer.kind === 'wood' && best.shorter.kind === 'wood' ? 'woods' :
      best.shorter.kind === 'short' ? 'irons' : 'hybrids';
    return best;
  }

  return { CLUBS: CLUBS, LIES: LIES, MIN: MIN, MAX: MAX, DEFAULT_7I: DEFAULT_7I, newBag: newBag, cleanBag: cleanBag, carries: carries, yardsFor: yardsFor, list: list, playsLike: playsLike, pick: pick, biggestGap: biggestGap };
});
