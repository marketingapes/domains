/* Which Club: the page. The shot maths lives in engine.js. Distances are kept in yards and only shown in metres. */
(function () {
  'use strict';
  var W = window.WhichClub;
  if (!W) return;
  function $(id) { return document.getElementById(id); }
  function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- saved on this phone ---------- */
  var KEY = 'cgg_which_club';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  var bag = W.cleanBag(saved.bag);
  var unit = saved.unit === 'm' ? 'm' : 'y';
  var mode = saved.mode === 'card' ? 'card' : 'caddie';
  var isSet = saved.set === true; // the golfer has put in at least one distance of their own
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ bag: bag, unit: unit, mode: mode, set: isSet })); } catch (e) {} }

  var M = 1.09361;
  function show(y) { return Math.round(unit === 'm' ? y / M : y); }
  function toYards(v) { return unit === 'm' ? v * M : v; }
  function word() { return unit === 'm' ? 'metres' : 'yards'; }

  /* ---------- counting use, through the site's own Google Analytics ---------- */
  var live = /(^|\.)crazygolfgame\.com$/.test(location.hostname);
  function track(name, p) {
    p = p || {}; p.tool = 'which_club';
    if (!live) p.traffic_type = 'internal'; // previews and tests don't mix with golfers
    if (typeof window.gtag === 'function') window.gtag('event', name, p);
  }
  var touched = false, settle = null, lastShot = '';
  function shotUsed() { // one count per finished shot, not one per yard of sliding
    touched = true;
    clearTimeout(settle);
    settle = setTimeout(function () {
      if (mode !== 'caddie') return;
      var k = [Math.round(shot.yards / 5), shot.lie, shot.wind, shot.slope].join('|');
      if (k === lastShot) return;
      lastShot = k;
      track('club_pick', { club: answer.club.short, lie: shot.lie, wind: shot.wind, slope: Math.round(shot.slope), distance: Math.round(shot.yards / 10) * 10, own_distances: isSet ? 'yes' : 'no' });
    }, 1600);
  }

  /* ---------- the shot ---------- */
  var shot = { yards: 150, lie: 'fairway', wind: 0, slope: 0 };
  var answer = null;

  function sentence() {
    var a = answer, c = a.club.name.toLowerCase(), n = show(a.club.yards), plays = show(a.plays);
    var d = show(shot.yards), diff = plays !== d;
    var lead = diff ? 'Plays like ' + plays + '. ' : '';
    if (a.mode === 'escape') return 'Too far from down there. Take the loft, find the fairway, leave about ' + show(a.left) + '.';
    if (a.mode === 'short-of-it') {
      if (show(a.left) <= 5) return lead + 'It should finish just short.';
      return lead + (a.lie === 'tee' ? 'Leaves about ' : 'Out of reach. Leaves about ') + show(a.left) + '.';
    }
    if (a.mode === 'short') {
      if (a.lie === 'sand') return 'Open the face, hit the sand behind the ball, and keep swinging.';
      if (a.lie === 'deep') return 'Open the face and swing through the grass, not at it.';
      return a.swing === 'Chip and run' ? 'Land it on the green early and let it roll.' : 'Pick a landing spot and let it release to the hole.';
    }
    if (a.close) return lead + (isSet ? 'Your ' : 'An average ') + c + ' goes ' + show(a.club.here) + ' from there. A full ' + a.close.name.toLowerCase() + ' works too.';
    if (a.lie === 'tee' || a.lie === 'fairway') return lead + (isSet ? 'Your ' + c + ' goes ' + n + '.' : 'An average ' + c + ' goes ' + n + '. Set yours below.');
    if (a.lie === 'sand') return lead + 'About ' + show(a.club.here) + ' from sand. High lip? Take more loft.';
    if (a.lie === 'deep') return lead + 'About ' + show(a.club.here) + ' from deep grass, and it may run.';
    return lead + 'About ' + show(a.club.here) + ' from ' + (a.lie === 'rough' ? 'rough' : 'a divot') + ', not ' + n + '.';
  }

  function render() {
    answer = W.pick(shot, bag);
    if (answer.mode === 'escape') { answer.longer = null; answer.shorter = null; }
    var nm = $('a-club');
    if (nm.textContent !== answer.club.name) { nm.textContent = answer.club.name; }
    nm.classList.toggle('long', answer.club.name.length > 8);
    $('a-swing').textContent = answer.swing;
    $('a-why').textContent = sentence();
    [['a-longer', answer.longer], ['a-shorter', answer.shorter]].forEach(function (p) {
      $(p[0]).textContent = p[1] ? p[1].name + ' ' + show(p[1].here) : '';
    });
    $('d-num').textContent = show(shot.yards);
    var t = $('tape');
    t.setAttribute('aria-valuenow', show(shot.yards));
    t.setAttribute('aria-valuetext', show(shot.yards) + ' ' + word());
    gear();
  }

  /* ---------- the distance tape ---------- */
  var PX = 6, tape = $('tape'), inner = $('tape-in'), lo, hi, quiet = 0;
  function buildTape() {
    lo = 10; hi = unit === 'm' ? 300 : W.MAX;
    // Half a window of blank tape at each end lets the first and last number reach the needle.
    var half = Math.round(tape.clientWidth / 2), h = '';
    inner.style.width = (half * 2 + (hi - lo) * PX) + 'px';
    inner.style.setProperty('--half', half + 'px'); inner.style.setProperty('--run', ((hi - lo) * PX + 2) + 'px');
    for (var v = lo; v <= hi; v += 10) h += '<span style="left:' + (half + (v - lo) * PX) + 'px">' + v + '</span>';
    inner.innerHTML = h;
    tape.setAttribute('aria-valuemin', lo); tape.setAttribute('aria-valuemax', hi);
    placeTape();
  }
  function placeTape() { quiet = Date.now(); tape.scrollLeft = (show(shot.yards) - lo) * PX; }
  function setDist(v, move) {
    v = Math.min(hi, Math.max(lo, v));
    shot.yards = toYards(v);
    if (move) placeTape();
    render(); shotUsed();
  }
  tape.addEventListener('scroll', function () {
    var v = lo + Math.round(tape.scrollLeft / PX);
    if (Date.now() - quiet < 120 || v === show(shot.yards)) return;
    setDist(v, false);
  }, { passive: true });
  tape.addEventListener('keydown', function (e) {
    var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); setDist(show(shot.yards) + d, true); }
    else if (e.key === 'Home') { e.preventDefault(); setDist(lo, true); }
    else if (e.key === 'End') { e.preventDefault(); setDist(hi, true); }
  });
  // A mouse can't flick a scroller, so let it drag the tape.
  var drag = null;
  tape.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') { drag = { x: e.clientX, s: tape.scrollLeft }; tape.setPointerCapture(e.pointerId); } });
  tape.addEventListener('pointermove', function (e) { if (drag) { quiet = 0; tape.scrollLeft = drag.s - (e.clientX - drag.x); } });
  ['pointerup', 'pointercancel'].forEach(function (n) { tape.addEventListener(n, function () { drag = null; }); });

  // Tap for one, hold to run.
  function holdable(btn, fn) {
    var t = null, held = false;
    function stop() { clearTimeout(t); t = null; }
    btn.addEventListener('pointerdown', function () {
      held = false; var gap = 260;
      t = setTimeout(function run() { held = true; fn(); gap = Math.max(45, gap * 0.8); t = setTimeout(run, gap); }, 420);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { btn.addEventListener(n, stop); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function () { stop(); if (!held) fn(); held = false; });
  }
  all('.step').forEach(function (b) { holdable(b, function () { setDist(show(shot.yards) + Number(b.getAttribute('data-step')), true); }); });

  /* ---------- lie, wind, slope ---------- */
  function group(id, set) {
    var bs = all('button', $(id));
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        set(b.getAttribute('data-v')); render(); shotUsed();
      });
    });
  }
  var slopeStep = 0;
  function setSlope() { shot.slope = toYards(slopeStep); }
  group('lies', function (v) { shot.lie = v; });
  group('wind', function (v) { shot.wind = Number(v); });
  group('slope', function (v) { slopeStep = Number(v); setSlope(); });

  function setUnit(u) {
    var v = show(shot.yards);
    unit = u; shot.yards = toYards(Math.round(u === 'm' ? v / M : v * M));
    if (shot.yards > W.MAX) shot.yards = W.MAX;
    setSlope();
    $('unit').textContent = word();
    $('slope-u').textContent = word();
    buildTape(); render(); renderBag(); save();
  }
  $('unit').addEventListener('click', function () { setUnit(unit === 'm' ? 'y' : 'm'); });

  /* ---------- caddie or card ---------- */
  function setMode(m, user) {
    mode = m;
    all('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === m ? 'true' : 'false'); });
    $('v-caddie').hidden = m !== 'caddie'; $('v-card').hidden = m !== 'card';
    if (m === 'caddie') buildTape(); // it has no width while hidden
    if (user) { save(); if (m === 'card') track('club_card_view'); }
  }
  all('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode'), true); }); });

  /* ---------- my clubs ---------- */
  var sel = '7i', bagTimer = null;
  var tiles = $('tiles');
  W.CLUBS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('data-id', c.id);
    b.innerHTML = '<span></span><b></b>';
    b.firstChild.textContent = c.short;
    b.addEventListener('click', function () { sel = c.id; renderBag(); });
    tiles.appendChild(b);
  });
  function renderBag() {
    var clubs = W.list(bag);
    all('button', tiles).forEach(function (b) {
      var id = b.getAttribute('data-id'), on = W.carries(bag, id), y = show(W.yardsFor(bag, id));
      b.className = (on ? 'on' : 'off') + (id === sel ? ' sel' : '');
      b.lastChild.textContent = on ? y : '+';
      b.setAttribute('aria-label', nameOf(id) + (on ? ', ' + y + ' ' + word() : ', not in my bag'));
      b.setAttribute('aria-pressed', id === sel ? 'true' : 'false');
    });
    var on = W.carries(bag, sel);
    $('e-name').textContent = nameOf(sel);
    $('e-num').textContent = show(W.yardsFor(bag, sel));
    var eb = $('e-in');
    eb.textContent = on ? 'In my bag' : 'Add to my bag'; eb.setAttribute('aria-pressed', on ? 'true' : 'false');
    eb.hidden = sel === '7i';
    all('[data-e]').forEach(function (b) { b.disabled = !on; });
    $('e-note').textContent = noteFor(clubs);
    var li = '';
    clubs.forEach(function (c) { li += '<li><span>' + c.name + '</span><b>' + show(c.yards) + '</b></li>'; });
    $('cv').innerHTML = li;
    $('to-bag').textContent = isSet ? 'My distances' : 'Set my distances';
  }
  function nameOf(id) { return W.CLUBS.filter(function (c) { return c.id === id; })[0].name; }
  function noteFor(clubs) {
    for (var i = 0; i < clubs.length - 1; i++) {
      if (clubs[i].rank > clubs[i + 1].rank && clubs[i].yards > clubs[i + 1].yards) return 'Your ' + clubs[i].name.toLowerCase() + ' is set longer than your ' + clubs[i + 1].name.toLowerCase() + '. Is that right?';
    }
    if (clubs.length > 13) return 'That\'s ' + (clubs.length + 1) + ' clubs with a putter. The limit is 14.';
    return '';
  }
  function bagChanged() {
    isSet = true; save(); renderBag(); render();
    clearTimeout(bagTimer);
    bagTimer = setTimeout(function () { track('club_distances_set', { seven_iron: Math.round(bag.seven / 10) * 10, clubs: W.list(bag).length }); }, 2500);
  }
  all('[data-e]').forEach(function (b) {
    holdable(b, function () {
      var v = Math.max(sel === '7i' ? 40 : 10, toYards(show(W.yardsFor(bag, sel)) + Number(b.getAttribute('data-e'))));
      if (sel === '7i') bag.seven = Math.min(230, v); else bag.own[sel] = Math.min(380, v);
      bagChanged();
    });
  });
  $('e-in').addEventListener('click', function () {
    if (sel === '7i') return;
    if (W.carries(bag, sel)) { delete bag.on[sel]; bag.off[sel] = true; } else { delete bag.off[sel]; bag.on[sel] = true; }
    bagChanged();
  });
  $('reset').addEventListener('click', function () { bag = W.newBag(); isSet = false; sel = '7i'; save(); renderBag(); render(); });

  /* ---------- gear that fits the shot and the bag ---------- */
  var GP = 'https://golfpartner.sjv.io/c/335485/1433527/17026?subId1=cgg-club-{s}&u=https%3A%2F%2Fgolfpartnerusa.com%2Fcollections%2F{c}';
  var KIND = {
    hybrids: ['Hybrids', 'hybrids', 'Easier to launch than a long iron, and better out of rough.', 'See pre-owned hybrids'],
    woods: ['Fairway woods', 'fairway-woods', 'More loft than a driver, for tee shots that need to find grass.', 'See pre-owned fairway woods'],
    wedges: ['Wedges', 'wedges', 'Sand, deep grass and everything inside 100 is wedge work.', 'See pre-owned wedges'],
    irons: ['Irons', 'iron-sets', 'Pre-owned sets are the cheap way to even out the middle of the bag.', 'See pre-owned iron sets']
  };
  var gearNow = '';
  function gear() {
    var g = W.biggestGap(bag), why, k, slot;
    if (isSet && g && g.wide) {
      k = g.fix; slot = 'gap-' + k;
      why = 'There are ' + (show(g.longer.yards) - show(g.shorter.yards)) + ' ' + word() + ' between your ' + g.longer.name.toLowerCase() + ' and your ' + g.shorter.name.toLowerCase() + '. A club that goes about ' + show(g.mid) + ' would fill the hole.';
    } else {
      k = shot.lie === 'sand' || shot.lie === 'deep' || answer.plays <= 100 ? 'wedges' : shot.lie === 'tee' && answer.plays >= 170 ? 'woods' : 'hybrids';
      slot = shot.lie + '-' + k; why = KIND[k][2];
    }
    var key = slot + why;
    if (key === gearNow) return;
    gearNow = key;
    var card = document.querySelector('[data-slot="club"]'), a = card.querySelector('a');
    card.querySelector('h3').textContent = slot.indexOf('gap-') === 0 ? 'Fill the hole in your bag' : KIND[k][0];
    card.querySelector('p').textContent = why;
    a.textContent = KIND[k][3];
    a.removeAttribute('data-ee-orig'); // the click script keeps the first address it saw, so clear it when ours changes
    a.setAttribute('href', GP.replace('{s}', slot).replace('{c}', KIND[k][1]));
  }
  all('a[rel~="sponsored"]').forEach(function (a) {
    a.addEventListener('click', function () {
      track('affiliate_click', { offer: a.getAttribute('data-offer'), slot: a.parentNode.getAttribute('data-slot'), link_text: a.textContent, club: answer.club.short, lie: shot.lie });
    });
  });

  /* ---------- full screen, where the browser has it ---------- */
  var fs = $('full'), root = document.documentElement;
  if (document.fullscreenEnabled && root.requestFullscreen) {
    fs.hidden = false;
    fs.addEventListener('click', function () { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(function () {}); });
  }

  $('unit').textContent = word(); $('slope-u').textContent = word();
  answer = W.pick(shot, bag);
  buildTape(); renderBag(); render(); setMode(mode, false);
  window.addEventListener('resize', function () { if (mode === 'caddie') buildTape(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeTape);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/which-club/sw.js', { scope: '/which-club/' }).catch(function () {});
})();
