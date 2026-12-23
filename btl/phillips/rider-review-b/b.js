/* Version B, preview only: nothing is sent anywhere. Five questions, each with its reason, and Sofia inside the card when tapped. */
(function () {
  'use strict';
  var ROOT = '/phillips/rider-review-b/', CAL = location.pathname.indexOf(ROOT + 'california/') === 0, BASE = ROOT + (CAL ? 'california/' : '');
  var $ = function (id) { return document.getElementById(id); }, P = new URLSearchParams(location.search);
  if (P.get('disclaimer') === 'footer') { var d = $('disc'); d.classList.add('foot'); $('discFoot').append(d); }   // mock-up of the disclaimer at the end
  var STATES = 'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC Washington DC|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'
    .split('|').map(function (s) { return [s.slice(0, 2), s.slice(3)]; });
  var Q = [
    { k: 'app', q: 'Which app was the ride booked through?', w: 'The firm is looking at Uber and Lyft rides.', o: [['uber', 'Uber'], ['lyft', 'Lyft'], ['other', 'Something else', 'no']] },
    { k: 'year', q: 'When was the ride?', w: 'The law sets time limits, so the firm is looking at rides from 2022 on.', o: [['2022_or_later', '2022 or later'], ['before_2022', 'Before 2022', 'no'], ['not_sure', 'I’m not sure']] },
    { k: 'state', q: 'Which state was the ride in?', w: 'The law is different in each state.', states: true },
    { k: 'lawyer', q: 'Is a lawyer already helping you with this?', w: 'The firm can only step in if no other lawyer has worked on it.', o: [['no', 'No'], ['now', 'Yes, I have one now', 'no'], ['before', 'One did before', 'no']] },
    { k: 'contact', q: 'Did the driver touch you sexually without your consent?', w: 'This is the hardest one, and the last. It tells the firm if this is the right place for you. Yes or no is enough.', o: [['yes', 'Yes'], ['no', 'No', 'no'], ['tell_a_person', 'I’d rather tell a person']] }
  ];
  var LABEL = { uber: 'Uber', lyft: 'Lyft', other: 'another app', '2022_or_later': '2022 or later', before_2022: 'before 2022', not_sure: 'not sure', no: 'no', yes: 'yes', now: 'has a lawyer now', before: 'had a lawyer before', tell_a_person: 'I’d rather tell a person' };
  var SHORT = { app: 'App', year: 'When', state: 'State', lawyer: 'Lawyer', contact: 'What happened' };
  var deck = $('deck'), A = {}, i = 0, body = $('body'), back = $('back'), screen = $('check');
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function stateName(c) { var s = STATES.filter(function (x) { return x[0] === c; })[0]; return s ? s[1] : ''; }
  function next() { i = 0; while (i < Q.length && A[Q[i].k]) i++; }
  function fits(k, v) { if (k === 'state') return !/^(CO|TX)$/.test(v); var o = Q.filter(function (q) { return q.k === k; })[0].o.filter(function (x) { return x[0] === v; })[0]; return !!o && o[2] !== 'no'; }
  function valid(k, v) { var q = Q.filter(function (x) { return x.k === k; })[0]; return !!q && (q.states ? !!stateName(v) : q.o.some(function (o) { return o[0] === v; })); }
  function answer(k, v, quiet) {
    A[k] = v;
    if (!fits(k, v)) { location.href = BASE + 'not-a-fit/'; return; }
    /* each page may carry only its own disclaimer, so a ride in the other page's state moves there with the answers kept */
    if (k === 'state' && (v === 'CA') !== CAL) { try { sessionStorage.setItem('rrb_move', JSON.stringify({ a: A, at: Date.now() })); } catch (e) {} location.replace(ROOT + (v === 'CA' ? 'california/' : '') + location.search); return; }
    next(); draw(!quiet);
  }
  function draw(focus) {
    var done = i >= Q.length;
    $('prog').style.width = Math.round((done ? 1 : (i + 0.35) / Q.length) * 100) + '%'; $('count').textContent = done ? 'Last step' : (i + 1) + ' of ' + Q.length;
    $('contact').hidden = !done; body.hidden = done; body.replaceChildren();
    if (done) { if (focus) $('contactHead').focus({ preventScroll: true }); return; }
    var q = Q[i], h = el('p', 'q', q.q); h.tabIndex = -1; h.id = 'qh'; body.append(h, el('p', 'why', q.w));
    var box = el('div', 'opts'); box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'qh');
    if (q.states) {
      var s = el('select'); s.setAttribute('aria-labelledby', 'qh'); s.append(new Option('Choose a state', '')); STATES.forEach(function (x) { s.append(new Option(x[1], x[0])); });
      s.value = A.state || (CAL ? 'CA' : ''); var b = el('button', 'go', 'Next'); b.type = 'button'; b.onclick = function () { if (!s.value) { s.focus(); return; } answer('state', s.value); }; box.append(s, b);
    } else q.o.forEach(function (o) { var b = el('button', '', o[1]); b.type = 'button'; b.onclick = function () { answer(q.k, o[0]); }; box.append(b); });
    body.append(box); if (focus) h.focus({ preventScroll: true });
  }
  function start() { screen.classList.add('on'); deck.scrollTo({ top: 0, behavior: 'auto' }); draw(true); }
  $('start').onclick = start;
  back.onclick = function () { if (i > 0) { i = Math.min(i, Q.length) - 1; delete A[Q[i].k]; draw(true); } else { screen.classList.remove('on'); deck.scrollTo({ top: 0 }); } };
  function leave() { try { sessionStorage.clear(); } catch (e) {} document.documentElement.style.display = 'none'; stopVoice(); location.replace('https://www.google.com/'); }
  $('exit').onclick = leave;
  try { var mv = JSON.parse(sessionStorage.getItem('rrb_move') || 'null'); sessionStorage.removeItem('rrb_move'); if (mv && Date.now() - mv.at < 60000) { A = mv.a; next(); screen.classList.add('on'); } } catch (e) {}
  draw(false);
  $('form').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target.elements, n = f.phone.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), er = $('err'); er.textContent = '';
    if (!f.first.value.trim() || !f.last.value.trim()) { er.textContent = 'Please add your first and last name.'; return; }
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(n)) { er.textContent = 'Please check your phone number. It needs 10 digits.'; return; }
    if (!/^\S+@\S+\.\S{2,}$/.test(f.email.value.trim())) { er.textContent = 'Please check your email address.'; return; }
    location.href = BASE + 'thank-you/';   // preview: nothing is sent
  });

  /* ---------- Sofia, in the card ---------- */
  var KEY = '28268245-4ca4-4fc2-8d3d-4d77a0d4c55b', AID = 'd6a19a4a-496d-4534-a527-3d2c4810e8d5';
  var log = $('log'), t = $('t'), busy = false, session = null, told = '', opened = false, vapi = null, live = false;
  function say(cls, text) { var p = el('p', cls, text); log.append(p); log.scrollTop = log.scrollHeight; return p; }
  function note(mode) {
    var got = Q.filter(function (q) { return A[q.k]; }).map(function (q) { return q.k + '=' + A[q.k]; }).join(', ') || 'none yet';
    return '(page note: ' + mode + ' mode; on screen now: ' + (screen.classList.contains('on') && i < Q.length ? Q[i].k + ', "' + Q[i].q + '"' : 'the contact form, all five are answered') + '; answers so far: ' + got + '; page: ' + (CAL ? 'California' : 'every state except California, Colorado and Texas') + ')';
  }
  function fill(k, v) {
    k = String(k || '').trim(); v = String(v || '').trim(); if (k === 'state') v = v.toUpperCase(); if (!valid(k, v) || A[k] === v) return false;
    say('did', '✓ ' + SHORT[k] + ': ' + (k === 'state' ? stateName(v) : LABEL[v])); 
    if (!fits(k, v)) { A[k] = v; say('did', 'There are other places that can help.'); var b = el('button', 'askb', 'See where else to get help'); b.type = 'button'; b.onclick = function () { location.href = BASE + 'not-a-fit/'; }; log.append(b); log.scrollTop = log.scrollHeight; return true; }
    answer(k, v, true); return true;
  }
  $('askb').onclick = function () { $('sofia').hidden = false; $('askb').setAttribute('aria-expanded', 'true'); if (!opened) { opened = true; say('', 'Hi, I’m Sofia, an AI assistant. Ask me anything about these questions, or we can go through them together. You never have to describe what happened.'); } t.focus({ preventScroll: true }); };
  $('askx').onclick = function () { stopVoice(); $('sofia').hidden = true; $('askb').setAttribute('aria-expanded', 'false'); var h = $('qh'); if (h) h.focus({ preventScroll: true }); };
  $('say').addEventListener('submit', function (e) {
    e.preventDefault(); var m = t.value.trim(); if (!m || busy) return; t.value = ''; say('me', m);
    if (live && vapi) { vapi.send({ type: 'add-message', message: { role: 'user', content: m }, triggerResponseEnabled: true }); return; }
    busy = true; var w = say('', '…'), n = note('chat'), req = { assistantId: AID, input: n + '\n' + m, stream: false }; if (session) req.sessionId = session;
    fetch('https://api.vapi.ai/chat/web', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(req) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.message || r.status); return j; }); })
      .then(function (j) {
        session = j.sessionId || session; var text = (j.output || []).filter(function (o) { return o.role === 'assistant' && o.content; }).map(function (o) { return o.content; }).join('\n'), got = [];
        text = text.replace(/\[\[\s*(\w+)\s*=\s*([\w ]+?)\s*\]\]/g, function (_, k, v) { got.push([k, v]); return ''; }).replace(/\(page note:[^)]*\)/g, '').trim();
        w.textContent = text || 'Got it.'; got.forEach(function (g) { fill(g[0], g[1]); }); log.scrollTop = log.scrollHeight;
      })
      .catch(function (e) { w.textContent = 'I can’t answer right now. Your answers are still here, and RAINN is there day and night at 1-800-656-4673.'; window.__sofiaError = String(e && e.message || e); })
      .then(function () { busy = false; });
  });
  var vb = $('voice');
  function idle() { live = false; vb.dataset.live = '0'; vb.textContent = 'Talk out loud instead'; }
  function stopVoice() { if (live && vapi) { try { vapi.stop(); } catch (e) {} } }
  vb.onclick = function () {
    if (live) { stopVoice(); return; } vb.textContent = 'Connecting…';
    import('https://cdn.jsdelivr.net/npm/@vapi-ai/web@2.7.0/+esm').then(function (m) {
      if (!vapi) {
        var V = (m.default && m.default.default) || m.default; vapi = new V(KEY);
        vapi.on('call-start', function () { live = true; vb.dataset.live = '1'; vb.textContent = 'Stop talking'; vapi.send({ type: 'add-message', message: { role: 'system', content: note('voice') }, triggerResponseEnabled: false }); });
        vapi.on('call-end', idle); vapi.on('error', function () { idle(); });
        vapi.on('message', function (x) {
          if (x.type === 'transcript' && x.transcriptType === 'final') say(x.role === 'user' ? 'me' : '', x.transcript);
          if (x.type === 'tool-calls') (x.toolCallList || x.toolCalls || []).forEach(function (c) { var f = c.function || c, a = f.arguments; if (typeof a === 'string') try { a = JSON.parse(a); } catch (e) { return; } if (f.name === 'fill_answer' && a) fill(a.question, a.value); });
        });
      }
      return vapi.start(AID);
    }).catch(function () { idle(); say('', 'The microphone didn’t connect. You can type to me instead.'); });
  };

  var screens = [].slice.call(deck.querySelectorAll('.screen')), dots = $('dots');
  document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { $(b.dataset.go).scrollIntoView(); }; });
  document.querySelectorAll('[data-top]').forEach(function (b) { b.onclick = function () { start(); }; });
  screens.forEach(function (s, n) { var b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Screen ' + (n + 1)); b.onclick = function () { s.scrollIntoView(); }; dots.append(b); });
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) [].forEach.call(dots.children, function (d, n) { d.setAttribute('aria-current', String(screens[n] === e.target)); }); }); }, { root: deck, threshold: 0.5 });
  screens.forEach(function (s) { io.observe(s); });
})();
