/* Private rider review: four questions, then the firm's contact form.
   cfg.js holds the one switch. While it is off nothing is sent anywhere and no tag loads, on any address.
   Privacy: no answer, name, phone, email or screening result is ever given to an ad or analytics tag. */
(function () {
  'use strict';
  var LIVE = window.RR_CFG.LIVE === true, ENDPOINT = window.RR_CFG.ENDPOINT || '';
  var HOST = 'besttortlawyers.com';
  var CAMPAIGN = 'PLG-RIDESHARE-SA-001', CONSENT_VERSION = 'plg-rider-2026-12-28';
  var ROOT = '/phillips/rider-review/', CAL = location.pathname.indexOf(ROOT + 'california/') === 0, BASE = ROOT + (CAL ? 'california/' : '');
  var P = new URLSearchParams(location.search), onSite = location.hostname === HOST;
  var REVIEW = P.get('review') === '1' || !onSite, TEST = P.get('test') === '1';
  var $ = function (id) { return document.getElementById(id); };
  if (REVIEW) $('reviewNote').hidden = false;

  if (LIVE && onSite && !REVIEW && !TEST) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PHC7459M'; document.head.appendChild(g);
  }
  var OPEN = (LIVE || TEST) && !!ENDPOINT;   // a marked test (?test=1) can be sent before the form opens to the public
  if (OPEN && onSite && !REVIEW) {          // TrustedForm certificate, which the firm needs with every person
    var t = document.createElement('script'); t.async = true;
    t.src = 'https://api.trustedform.com/trustedform.js?field=xxTrustedFormCertUrl&ping_field=xxTrustedFormPingUrl&use_tagged_consent=true&l=' + Date.now() + Math.random();
    document.head.appendChild(t);
  }

  var STATES = 'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC Washington DC|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'
    .split('|').map(function (s) { return [s.slice(0, 2), s.slice(3)]; });
  /* ok = fits, ask = a person at the firm should look, no = outside what the firm can take.
     The first tap answers two of the firm's questions at once, so it is stored as the same app and year answers as before. */
  var RIDE = { uber_2022: ['uber', '2022_or_later'], lyft_2022: ['lyft', '2022_or_later'], not_sure: ['not_sure', 'not_sure'] };
  var Q = [
    { k: 'ride', q: 'Which ride did it happen on?', o: [['uber_2022', 'Uber, 2022 or later', 'ok'], ['lyft_2022', 'Lyft, 2022 or later', 'ok'], ['not_sure', 'I’m not sure of the year', 'ask'], ['other', 'Before 2022, or another app', 'no']] },
    CAL ? { k: 'state', q: 'Did the ride take place in California?', o: [['CA', 'Yes, in California'], ['else', 'No, in another state']] }
        : { k: 'state', q: 'Which state was the ride in?', h: 'The law is different in each state.', states: true },
    { k: 'lawyer', q: 'Is a lawyer already helping you with this?', h: 'The firm can only step in if no other lawyer has worked on it.', o: [['no', 'No', 'ok'], ['yes', 'Yes, now or before', 'no']] },
    { k: 'contact', q: 'Did the driver touch you sexually without your consent?', h: 'This is the last one. Yes or no is enough, and you never have to describe it.', o: [['yes', 'Yes', 'ok'], ['no', 'No', 'no'], ['tell_a_person', 'I’d rather tell a person', 'ask']] }
  ];
  var deck = $('deck'), A = {}, S = {}, i = 0, body = $('body'), back = $('back');

  function go(page) { location.href = BASE + page + (REVIEW ? '?review=1' : TEST ? '?test=1' : ''); }
  /* California rides belong on the California page and every other state on the main one, because each page may carry only
     its own disclaimer. A pick of the other page's state moves the person there with their taps and ad tags kept. */
  function stateIs(q, st) {
    if (/^(CO|TX)$/.test(st)) { answer(q, st, 'no'); return; }
    if ((st === 'CA') === CAL) { answer(q, st, 'ok'); return; }
    delete A.state; delete S.state; if (st !== 'else') { A.state = st; S.state = 'ok'; }   // 'else' still has to say which state
    try { sessionStorage.setItem('plg_rr_move', JSON.stringify({ a: A, s: S, at: Date.now() })); } catch (e) {}
    location.replace(ROOT + (st === 'CA' ? 'california/' : '') + location.search);
  }
  function next() { i = 0; while (i < Q.length && A[Q[i].k]) i++; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function answer(q, value, sig) {
    A[q.k] = value; S[q.k] = sig;
    if (sig === 'no') { try { sessionStorage.removeItem('plg_rr_done'); } catch (e) {} go('not-a-fit/'); return; }
    next(); draw(true);
  }
  function draw(focus) {
    var done = i >= Q.length;
    $('prog').style.width = Math.round((done ? 1 : (i + 0.35) / Q.length) * 100) + '%';
    $('count').textContent = done ? 'Last step' : (i + 1) + ' of ' + Q.length;
    $('call').hidden = i < 2;   // the firm's line shows only once the state is one it can take
    back.hidden = i === 0; $('contact').hidden = !done; body.hidden = done; body.replaceChildren();
    $('check').classList.toggle('going', i > 0); $('check').classList.toggle('last', done);
    if (focus) deck.scrollTo({ top: 0, behavior: 'auto' });
    if (done) { if (focus) $('contactHead').focus({ preventScroll: true }); return; }
    var q = Q[i], h = el('p', 'q', q.q); h.tabIndex = -1; h.id = 'qh'; body.append(h);
    if (q.h) body.append(el('p', 'why', q.h));
    var box = el('div', 'opts'); box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'qh');
    if (q.states) {
      var s = el('select'); s.setAttribute('aria-labelledby', 'qh'); s.append(new Option('Choose a state', ''));
      STATES.forEach(function (x) { s.append(new Option(x[1], x[0])); });
      s.value = A.state || (CAL ? 'CA' : '');
      var b = el('button', 'go', 'Next'); b.type = 'button';
      b.onclick = function () { if (!s.value) { s.focus(); return; } stateIs(q, s.value); };
      box.append(s, b);
    } else q.o.forEach(function (o) { var b = el('button', '', o[1]); b.type = 'button'; b.onclick = function () { if (q.k === 'state') stateIs(q, o[0]); else answer(q, o[0], o[2]); }; box.append(b); });
    body.append(box);
    if (focus) h.focus({ preventScroll: true });
  }
  back.onclick = function () { if (i) { i = Math.min(i, Q.length) - 1; delete A[Q[i].k]; delete S[Q[i].k]; draw(true); } };
  $('exit').onclick = function () { try { sessionStorage.clear(); } catch (e) {} document.documentElement.style.display = 'none'; location.replace('https://www.google.com/'); };   // clears the answers and leaves without a way back to this page
  try {
    var mv = JSON.parse(sessionStorage.getItem('plg_rr_move') || 'null'); sessionStorage.removeItem('plg_rr_move');
    if (mv && Date.now() - mv.at < 60000 && (mv.a.state === 'CA') === CAL) { A = mv.a; S = mv.s; next(); }
  } catch (e) {}
  draw(false);

  function uuid() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2); }
  function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }
  var AD = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  function attribution() {
    var a = {}; AD.forEach(function (k) { a[k] = (P.get(k) || '').slice(0, 400); });
    a.referrer = document.referrer; a.landing_url = location.href; a.disclaimer = CAL ? 'california' : 'nationwide'; a.fbp = cookie('_fbp'); a.fbc = cookie('_fbc'); a.user_agent = navigator.userAgent || ''; return a;
  }
  var sid = uuid(), form = $('form'), err = $('err'), send = $('send');
  /* When the ride was: optional, and only what the person knows. The firm's system takes a full date and nothing less, so ride_date
     is set only when month, day and year were all picked. A month or a year alone travels as words, never as a made-up day. */
  var MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'.split('|'), W = form.elements, NOW = new Date();
  MONTHS.forEach(function (m, n) { W.ride_month.append(new Option(m, String(n + 1))); });
  for (var dd = 1; dd <= 31; dd++) W.ride_day.append(new Option(String(dd), String(dd)));
  for (var yy = NOW.getFullYear(); yy >= 2022; yy--) W.ride_year.append(new Option(String(yy), String(yy)));
  W.ride_month.onchange = function () { W.ride_day.disabled = !W.ride_month.value; if (!W.ride_month.value) W.ride_day.value = ''; };
  function rideWhen() {
    var m = +W.ride_month.value, d = +W.ride_day.value, y = +W.ride_year.value, name = m ? MONTHS[m - 1] : '', two = function (n) { return (n < 10 ? '0' : '') + n; };
    if (!m && !y) return {};
    if (!m) return { when: y + ' (month and day not known)' };
    if (d && d > new Date(y || 2024, m, 0).getDate()) return { bad: true };
    if (!y) return { when: name + (d ? ' ' + d : '') + ' (year not known)' };
    if (new Date(y, m - 1, d || 1) > NOW) return { bad: true };
    return d ? { date: two(m) + '/' + two(d) + '/' + y, when: name + ' ' + d + ', ' + y } : { when: name + ' ' + y + ' (day not known)' };
  }
  function finish(receipt, first) {
    try { sessionStorage.setItem('plg_rr_done', JSON.stringify({ conv: first, real: !TEST && !REVIEW, receipt: receipt, sid: sid, at: Date.now() })); } catch (e) {}
    go('thank-you/');
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.textContent = '';
    var f = form.elements, d = (f.phone.value.match(/\d/g) || []).join(''); if (d.length === 11 && d[0] === '1') d = d.slice(1);
    var first = f.first.value.trim(), last = f.last.value.trim(), mail = f.email.value.trim();
    if (!first || !last) { err.textContent = 'Please add your first and last name.'; (first ? f.last : f.first).focus(); return; }
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) { err.textContent = 'Please check your phone number. It needs 10 digits.'; f.phone.focus(); return; }
    if (!/^\S+@\S+\.\S{2,}$/.test(mail)) { err.textContent = 'Please check your email address.'; f.email.focus(); return; }
    var when = rideWhen(); if (when.bad) { err.textContent = 'Please check the date of the ride, or leave the day on Not sure.'; f.ride_day.focus(); return; }
    if (REVIEW) { finish('', false); return; }
    if (!OPEN) { err.textContent = 'Online requests are not open yet, so nothing was sent. Please check back soon.'; return; }
    var ride = RIDE[A.ride] || ['not_sure', 'not_sure'], text = $('consent').textContent.trim().replace(/\s+/g, ' '), look = Q.some(function (q) { return S[q.k] === 'ask'; });
    var p = {
      schema: 'btl.intake.web/v1', submission_id: sid, tenant_id: 'phillips', domain_id: 'btl', campaign_id: CAMPAIGN, page_id: CAL ? 'btl-phillips-rider-review-california' : 'btl-phillips-rider-review', door: 'swipe_check', request_type: 'callback_request', vertical: 'rideshare', session_id: sid,
      contact: { full_name: first + ' ' + last, first_name: first, last_name: last, phone_e164: '+1' + d, email: mail, state: A.state },
      screening: { web_outcome: look ? 'firm_review' : 'qualified', answers: { app: ride[0], year: ride[1], state: A.state, contact: A.contact, lawyer: A.lawyer, best_time: f.best_time.value, contact_method: f.method.value, voicemail_ok: f.voicemail.checked ? 'yes' : 'no', ride_date: when.date, ride_when: when.when } },
      consent: { version: CONSENT_VERSION, method: 'clickwrap_submit_button', captured_at: new Date().toISOString(), page_url: location.origin + location.pathname, calls: { granted: true, text: text }, sms: { granted: true, text: text }, trustedform_cert_url: f.xxTrustedFormCertUrl.value || '' },
      trustedform_cert_url: f.xxTrustedFormCertUrl.value || '', attribution: attribution(), callback: { window: f.best_time.value, method: f.method.value }, signals: f.website.value ? { honeypot_filled: true } : undefined, test: { synthetic: TEST }
    };
    send.disabled = true; send.textContent = 'Sending…';
    var c = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (c) c.abort(); }, 20000);
    fetch(ENDPOINT, { method: 'POST', credentials: 'omit', signal: c ? c.signal : undefined, body: new URLSearchParams({ payload: JSON.stringify(p), submission_id: sid }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !(j.status === 'received' || j.status === 'duplicate')) throw 0; clearTimeout(to); finish(String(j.receipt_id || sid), j.status === 'received'); }); })
      .catch(function () { clearTimeout(to); send.disabled = false; send.textContent = 'Send my request to the firm'; err.textContent = 'That didn’t go through, and nothing was sent. Please try again.'; });
  });

  var screens = [].slice.call(deck.querySelectorAll('.screen')), dots = $('dots');
  document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { $(b.dataset.go).scrollIntoView(); }; });
  document.querySelectorAll('[data-top]').forEach(function (b) { b.onclick = function () { deck.scrollTo({ top: 0, behavior: 'auto' }); if (i < Q.length) draw(true); }; });
  screens.forEach(function (s, n) { var b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Screen ' + (n + 1)); b.onclick = function () { s.scrollIntoView(); }; dots.append(b); });
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) [].forEach.call(dots.children, function (d, n) { d.setAttribute('aria-current', String(screens[n] === e.target)); }); }); }, { root: deck, threshold: 0.5 });
  screens.forEach(function (s) { io.observe(s); });
})();
