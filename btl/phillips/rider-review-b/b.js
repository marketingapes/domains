/* Version B, preview only: nothing is sent anywhere. The LA County shape: the check is the first screen, four taps, then how to reach them. */
(function () {
  'use strict';
  var ROOT = '/phillips/rider-review-b/', CAL = location.pathname.indexOf(ROOT + 'california/') === 0, BASE = ROOT + (CAL ? 'california/' : '');
  var $ = function (id) { return document.getElementById(id); }, P = new URLSearchParams(location.search);
  if (P.get('disclaimer') === 'footer') { var d = $('disc'); d.classList.add('foot'); $('discFoot').append(d); }   // mock-up of the disclaimer at the end
  var STATES = 'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC Washington DC|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'
    .split('|').map(function (s) { return [s.slice(0, 2), s.slice(3)]; });
  var Q = [
    { k: 'ride', q: 'Which ride did it happen on?', o: [['uber_2022', 'Uber, 2022 or later'], ['lyft_2022', 'Lyft, 2022 or later'], ['not_sure', 'I’m not sure of the year'], ['other', 'Before 2022, or another app', 'no']] },
    CAL ? { k: 'state', q: 'Did the ride take place in California?', o: [['CA', 'Yes, in California'], ['else', 'No, in another state']] }
        : { k: 'state', q: 'Which state was the ride in?', w: 'The law is different in each state.', states: true },
    { k: 'lawyer', q: 'Is a lawyer already helping you with this?', w: 'The firm can only step in if no other lawyer has worked on it.', o: [['no', 'No'], ['yes', 'Yes, now or before', 'no']] },
    { k: 'contact', q: 'Did the driver touch you sexually without your consent?', w: 'This is the last one. Yes or no is enough, and you never have to describe it.', o: [['yes', 'Yes'], ['no', 'No', 'no'], ['tell_a_person', 'I’d rather tell a person']] }
  ];
  var deck = $('deck'), A = {}, i = 0, body = $('body'), back = $('back'), screen = $('check');
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function stateName(c) { var s = STATES.filter(function (x) { return x[0] === c; })[0]; return s ? s[1] : ''; }
  function next() { i = 0; while (i < Q.length && A[Q[i].k]) i++; }
  function fits(k, v) { if (k === 'state') return !/^(CO|TX)$/.test(v); return Q.filter(function (q) { return q.k === k; })[0].o.filter(function (x) { return x[0] === v; })[0][2] !== 'no'; }
  function answer(k, v) {
    A[k] = v;
    if (!fits(k, v)) { location.href = BASE + 'not-a-fit/'; return; }
    /* each page may carry only its own disclaimer, so a ride in the other page's state moves there with the answers kept */
    if (k === 'state' && (v === 'CA') !== CAL) { if (v === 'else') delete A.state; try { sessionStorage.setItem('rrb_move', JSON.stringify({ a: A, at: Date.now() })); } catch (e) {} location.replace(ROOT + (v === 'CA' ? 'california/' : '') + location.search); return; }
    next(); draw(true);
  }
  function draw(focus) {
    var done = i >= Q.length;
    $('prog').style.width = Math.round((done ? 1 : (i + 0.35) / Q.length) * 100) + '%'; $('count').textContent = done ? 'Last step' : (i + 1) + ' of ' + Q.length;
    screen.classList.toggle('going', i > 0); screen.classList.toggle('last', done); back.hidden = i === 0;
    $('contact').hidden = !done; body.hidden = done; body.replaceChildren();
    if (done) { if (focus) $('contactHead').focus({ preventScroll: true }); return; }
    var q = Q[i], h = el('p', 'q', q.q); h.tabIndex = -1; h.id = 'qh'; body.append(h); if (q.w) body.append(el('p', 'why', q.w));
    var box = el('div', 'opts'); box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'qh');
    if (q.states) {
      var s = el('select'); s.setAttribute('aria-labelledby', 'qh'); s.append(new Option('Choose a state', '')); STATES.forEach(function (x) { s.append(new Option(x[1], x[0])); });
      s.value = A.state || (CAL ? 'CA' : ''); var b = el('button', 'go', 'Next'); b.type = 'button'; b.onclick = function () { if (!s.value) { s.focus(); return; } answer('state', s.value); }; box.append(s, b);
    } else q.o.forEach(function (o) { var b = el('button', '', o[1]); b.type = 'button'; b.onclick = function () { answer(q.k, o[0]); }; box.append(b); });
    body.append(box); if (focus) h.focus({ preventScroll: true });
  }
  function start() { deck.scrollTo({ top: 0, behavior: 'auto' }); draw(true); }
  back.onclick = function () { i = Math.min(i, Q.length) - 1; delete A[Q[i].k]; draw(true); };
  function leave() { try { sessionStorage.clear(); } catch (e) {} document.documentElement.style.display = 'none'; location.replace('https://www.google.com/'); }
  $('exit').onclick = leave;
  try { var mv = JSON.parse(sessionStorage.getItem('rrb_move') || 'null'); sessionStorage.removeItem('rrb_move'); if (mv && Date.now() - mv.at < 60000) { A = mv.a; next(); } } catch (e) {}
  draw(false);
  $('form').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target.elements, n = f.phone.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), er = $('err'); er.textContent = '';
    if (!f.first.value.trim() || !f.last.value.trim()) { er.textContent = 'Please add your first and last name.'; return; }
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(n)) { er.textContent = 'Please check your phone number. It needs 10 digits.'; return; }
    if (!/^\S+@\S+\.\S{2,}$/.test(f.email.value.trim())) { er.textContent = 'Please check your email address.'; return; }
    location.href = BASE + 'thank-you/';   // preview: nothing is sent
  });

  var screens = [].slice.call(deck.querySelectorAll('.screen')), dots = $('dots');
  document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { $(b.dataset.go).scrollIntoView(); }; });
  document.querySelectorAll('[data-top]').forEach(function (b) { b.onclick = function () { start(); }; });
  screens.forEach(function (s, n) { var b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Screen ' + (n + 1)); b.onclick = function () { s.scrollIntoView(); }; dots.append(b); });
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) [].forEach.call(dots.children, function (d, n) { d.setAttribute('aria-current', String(screens[n] === e.target)); }); }); }, { root: deck, threshold: 0.5 });
  screens.forEach(function (s) { io.observe(s); });
})();
