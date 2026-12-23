/* LFMA human gate. Load it in <head> as a plain (not async) script:
     <script src="/assets/human-gate.js" data-gtm="GTM-NWVHNTVK" data-ga4="G-RQ8EWFTVSW"></script>

   Why: email security scanners (Defender, Mimecast, Proofpoint, Barracuda) open every link in a blast inside a
   headless Windows Chrome at 1920x1080 from data centers (San Jose, Moses Lake, Des Moines, Boardman). On Dec 16
   they made ~7,700 of ~7,770 LFMA GA4 sessions, and some of them faked a mouse move, which beat the old check.

   What it does: Tag Manager (and so GA4, Meta, TikTok and Ads tags inside it) does not load until the visitor acts
   like a person on a visible page. Then, once per page view, it loads Tag Manager, which sends the page_view, and
   pushes human_verified to the dataLayer. So in GA4, every session and every view is a person.

   A person is: on a touch screen, any touch. On desktop, after 2.5 s on a visible page, a click, a key press, or two
   different kinds of movement (a real mouse path, a scroll, a wheel turn). Or pressing play on a video.
   Never: navigator.webdriver, a bot user agent, a 800x600 / 0-size window, or a preview address.

   Other scripts: window.EE_HUMAN.onOpen(fn) runs fn once the gate is open (or now if it is).
   window.EE_HUMAN.open('form_submit') opens it at once, for acts only a person does (a form send). */
(function () {
  'use strict';
  var w = window, d = document, nav = navigator;
  var me = d.currentScript;
  var GTM = (me && me.getAttribute('data-gtm')) || '';
  var GA = (me && me.getAttribute('data-ga4')) || '';
  var MIN_MS = 2500;
  var t0 = Date.now();
  var state = { open: false, how: null, cbs: [] };
  w.dataLayer = w.dataLayer || [];

  // LFMA visits count in LFMA's own Analytics only. The shared Google Ads tag (AW-927549150) also carries Best Tort
  // Lawyers' Analytics; this is Google's own off switch for that one property here. Google Ads itself still gets the
  // click and the sign-up. It has to be set before any Google tag loads.
  w['ga-disable-G-CTY3Z0DZ5K'] = true;

  function runCbs() { var c = state.cbs; state.cbs = []; c.forEach(function (fn) { try { fn(state.how); } catch (x) {} }); }

  // With Tag Manager on the page, Tag Manager sends the one page_view (through LFMA's server container) and forwards
  // human_verified from the dataLayer, so this loads no GA4 tag of its own: a second one would count each visit twice.
  // data-ga4 is used only on a page with no Tag Manager.
  function loadTags(how) {
    var secs = Math.round((Date.now() - t0) / 100) / 10;
    if (GTM) {
      w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var j = d.createElement('script'); j.async = true;
      j.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM);
      d.head.appendChild(j);
    } else if (GA) {
      w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
      var g = d.createElement('script'); g.async = true;
      g.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
      d.head.appendChild(g);
      w.gtag('js', new Date());
      w.gtag('config', GA);
    }
    w.dataLayer.push({ event: 'human_verified', human_signal: how, seconds_to_human: secs });
  }

  function open(how, force) {
    if (state.open) return;
    if (!force && d.visibilityState !== 'visible') return;
    state.open = true; state.how = how;
    try { loadTags(how); } catch (x) {}
    runCbs();
  }

  w.EE_HUMAN = {
    isOpen: function () { return state.open; },
    how: function () { return state.how; },
    onOpen: function (fn) { if (state.open) { try { fn(state.how); } catch (x) {} } else state.cbs.push(fn); },
    open: function (how) { open(how || 'forced', true); }
  };

  // Clear automation: never load tags.
  var ua = nav.userAgent || '';
  var sw = (w.screen && w.screen.width) || 0, sh = (w.screen && w.screen.height) || 0;
  if (nav.webdriver === true ||
      /bot|crawl|spider|slurp|headless|lighthouse|phantom|selenium|puppeteer|playwright|python|curl|wget/i.test(ua) ||
      (sw === 800 && sh === 600) || sw === 0 || sh === 0 ||
      !/(^|\.)lawfirmmarketingapes\.com$/.test((w.location && w.location.hostname) || '')) {   // previews and localhost never count
    w.EE_HUMAN.blocked = true;
    return;
  }

  var kinds = {}, pending = false;
  var mouse = { n: 0, path: 0, x: null, y: null, turns: 0, dx: 0 };
  var startY = w.scrollY || 0;

  function decide() {
    if (state.open) return;
    var k = Object.keys(kinds);
    var strong = kinds.touch || kinds.click || kinds.key || kinds.video;
    if (!(strong || k.length >= 2)) return;
    var wait = MIN_MS - (Date.now() - t0);
    if (kinds.video || wait <= 0) return open(k.sort().join('+'));
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; decide(); }, wait);
  }
  function mark(kind, e) { if (e && e.isTrusted === false) return; if (!kinds[kind]) { kinds[kind] = true; } decide(); }

  // A real mouse wanders: 8+ moves, 200+ px of path, at least one change of horizontal direction.
  function onMove(e) {
    if (!e.isTrusted || kinds.mouse) return;
    if (mouse.x !== null) {
      var dx = e.clientX - mouse.x, dy = e.clientY - mouse.y;
      mouse.path += Math.sqrt(dx * dx + dy * dy);
      if (dx && mouse.dx && (dx > 0) !== (mouse.dx > 0)) mouse.turns++;
      if (dx) mouse.dx = dx;
    }
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.n++;
    if (mouse.n >= 8 && mouse.path >= 200 && mouse.turns >= 1) mark('mouse', e);
  }
  function onScroll(e) { if (Math.abs((w.scrollY || 0) - startY) >= 80) mark('scroll', e); }

  var opt = { passive: true, capture: true };
  w.addEventListener('mousemove', onMove, opt);
  w.addEventListener('scroll', onScroll, opt);
  w.addEventListener('wheel', function (e) { mark('wheel', e); }, opt);
  w.addEventListener('touchstart', function (e) { mark('touch', e); }, opt);
  w.addEventListener('pointerdown', function (e) { mark(e.pointerType === 'touch' ? 'touch' : 'click', e); }, opt);
  w.addEventListener('keydown', function (e) { mark('key', e); }, opt);
  d.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO') mark('video', e); }, true);
  d.addEventListener('visibilitychange', decide);
})();
