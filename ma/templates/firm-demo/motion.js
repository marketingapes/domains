// Motion for the pilot pages. Decoration only: every number and sentence is already in the HTML,
// so the page reads the same with scripts off or with reduced motion.
(function () {
  'use strict';
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.remove('nojs');
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }

  // Scroll reveal + count-up
  function countUp(el) {
    var end = parseFloat(el.dataset.count), pre = el.dataset.pre || '', suf = el.dataset.suf || '', t0 = null;
    if (calm || isNaN(end)) return;
    function frame(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(end * e) + suf;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        $$('[data-count]', en.target).forEach(countUp);
        if (en.target.hasAttribute('data-count')) countUp(en.target);
        io.unobserve(en.target);
      });
    }, { threshold: 0.18 });
    $$('.rv').forEach(function (el) { io.observe(el); });
  } else {
    $$('.rv').forEach(function (el) { el.classList.add('in'); });
  }

  // Glow that follows the pointer on cards
  $$('.card').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  // Hero background: inquiries drifting toward the results panel
  var cv = document.getElementById('field');
  if (cv && !calm && cv.getContext) {
    var ctx = cv.getContext('2d'), W = 0, H = 0, dots = [], dpr = Math.min(2, window.devicePixelRatio || 1);
    function size() {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(90, W / 14));
      dots = [];
      for (var i = 0; i < n; i++) dots.push({ x: Math.random() * W, y: Math.random() * H, v: .25 + Math.random() * .9, r: .6 + Math.random() * 1.8, a: .15 + Math.random() * .55 });
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(61,255,138,.05)'; ctx.lineWidth = 1;
      for (var gx = 0; gx < W; gx += 56) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (var gy = 0; gy < H; gy += 56) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      dots.forEach(function (d) {
        d.x += d.v; if (d.x > W + 20) { d.x = -20; d.y = Math.random() * H; }
        var g = ctx.createLinearGradient(d.x - 46 * d.v, 0, d.x, 0);
        g.addColorStop(0, 'rgba(61,255,138,0)'); g.addColorStop(1, 'rgba(61,255,138,' + d.a + ')');
        ctx.strokeStyle = g; ctx.lineWidth = d.r;
        ctx.beginPath(); ctx.moveTo(d.x - 46 * d.v, d.y); ctx.lineTo(d.x, d.y); ctx.stroke();
      });
      requestAnimationFrame(draw);
    }
    size(); draw();
    window.addEventListener('resize', size);
  }

  // Replay of the real first week: spend climbs, six screened inquiries arrive.
  var rows = document.getElementById('rpRows');
  if (rows && !calm) {
    var all = $$('.row', rows), spend = document.getElementById('rpSpend'), count = document.getElementById('rpCount'),
      cost = document.getElementById('rpCost'), bar = document.getElementById('rpBar'), day = document.getElementById('rpDay');
    var TOTAL = 322, timer = null;
    function play() {
      var i = 0;
      all.forEach(function (r) { r.hidden = true; });
      spend.textContent = '$0'; count.textContent = '0'; cost.textContent = '$0'; bar.style.width = '0'; day.textContent = 'Day 1 of 7';
      clearInterval(timer);
      timer = setInterval(function () {
        i++;
        var s = Math.round(TOTAL * i / 14), shown = Math.min(all.length, Math.max(0, Math.floor((i - 5) / 1.5) + 1));
        if (i < 5) shown = 0;
        spend.textContent = '$' + s;
        bar.style.width = (100 * i / 14) + '%';
        day.textContent = 'Day ' + Math.min(7, Math.ceil(i / 2)) + ' of 7';
        all.forEach(function (r, k) { if (k < shown && r.hidden) r.hidden = false; });
        count.textContent = shown;
        cost.textContent = shown ? '$' + Math.round(s / shown) : '$0';
        if (i >= 14) {
          clearInterval(timer);
          spend.textContent = '$322'; count.textContent = '6'; cost.textContent = '$54';
          all.forEach(function (r) { r.hidden = false; });
          setTimeout(play, 6500);
        }
      }, 620);
    }
    play();
  }

  // Timeline fill
  var tl = document.querySelector('.tl');
  if (tl) {
    var fill = tl.querySelector('.fill'), cards = $$('.card', tl);
    function onScroll() {
      var r = tl.getBoundingClientRect(), mid = window.innerHeight * .62;
      var h = Math.max(0, Math.min(r.height - 12, mid - r.top));
      fill.style.height = h + 'px';
      cards.forEach(function (c) { c.classList.toggle('in', c.getBoundingClientRect().top < mid); });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Order summary that fills in as the firm types
  var form = document.getElementById('orderForm'), firm = document.getElementById('sumFirm'), what = document.getElementById('sumWhat');
  if (form && firm) {
    form.addEventListener('input', function () {
      var f = form.elements;
      firm.textContent = f.firm_name.value.trim() || 'Your firm';
      var bits = [f.case_type.value.trim(), f.states.value.trim()].filter(Boolean);
      what.textContent = bits.length ? bits.join(' · ') : 'One case type, your states';
      document.getElementById('sumBudget').textContent = f.ad_budget.value || 'You set it';
    });
  }
})();
