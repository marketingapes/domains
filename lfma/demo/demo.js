/* LFMA demo: a firm types its name, picks a practice and watches its own intake run.
   Everything runs in the browser. Nothing is sent until the firm submits the request form,
   and only when config.requestUrl is set. No personal data is ever put in a URL. */
(function () {
  'use strict';
  var cfg = window.LFMA_DEMO || {};
  var $ = function (id) { return document.getElementById(id); };
  var dl = window.dataLayer = window.dataLayer || [];
  function track(ev, extra) { var o = { event: ev, campaign_id: cfg.campaign, page_version: cfg.version }; for (var k in (extra || {})) o[k] = extra[k]; dl.push(o); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // side: 'claim' = plaintiff practices (person may have a claim); 'client' = every other practice.
  var P = {
    mva:   { side: 'claim',  label: 'Car and truck accidents', q: [['Were you hurt in a crash in the last 2 years?', 'Yes'], ['Did you get medical care?', 'Yes, ER same day'], ['Do you already have a lawyer?', 'No']] },
    tort:  { side: 'claim',  label: 'Mass tort', q: [['Did you use the product in question?', 'Yes, 3 years'], ['Were you diagnosed afterward?', 'Yes'], ['Do you already have a lawyer?', 'No']] },
    ssdi:  { side: 'claim',  label: 'Social Security disability', q: [['Are you unable to work because of a condition?', 'Yes'], ['Have you worked 5 of the last 10 years?', 'Yes'], ['Are you under a doctor\'s care?', 'Yes']] },
    wc:    { side: 'claim',  label: 'Workers\' compensation', q: [['Were you hurt on the job?', 'Yes'], ['Did you report it to your employer?', 'Yes'], ['Do you already have a lawyer?', 'No']] },
    med:   { side: 'claim',  label: 'Medical malpractice', q: [['Did the injury follow medical treatment?', 'Yes'], ['When did it happen?', '8 months ago'], ['Do you already have a lawyer?', 'No']] },
    fam:   { side: 'client', label: 'Family law', q: [['What do you need help with?', 'Divorce'], ['Are children involved?', 'Yes, 2'], ['Is a court date already set?', 'No']] },
    emp:   { side: 'client', label: 'Employment', q: [['What happened at work?', 'Fired after a complaint'], ['When did it happen?', 'Last month'], ['Do you have it in writing?', 'Yes']] },
    imm:   { side: 'client', label: 'Immigration', q: [['What do you need help with?', 'Family petition'], ['Is the person in the U.S. now?', 'Yes'], ['Any deadline or hearing?', 'No']] },
    est:   { side: 'client', label: 'Estate planning and probate', q: [['What do you need?', 'A trust'], ['Do you own a home?', 'Yes'], ['When do you want it done?', 'Within 60 days']] },
    biz:   { side: 'client', label: 'Business and commercial', q: [['What is the matter about?', 'Contract dispute'], ['About how much is at stake?', 'Over $100,000'], ['Is there a deadline?', 'Yes, 30 days']] },
    crim:  { side: 'client', label: 'Criminal defense', q: [['What is the charge?', 'DUI'], ['Is there a court date?', 'Yes, in 3 weeks'], ['Do you have a lawyer now?', 'No']] }
  };

  var state = { firm: '', key: 'mva', st: '', step: 0, timer: null };
  var screen = $('screen'), stepsEl = $('demoSteps');

  function setStep(n) {
    [].forEach.call(stepsEl.children, function (li, i) { li.className = i < n ? 'done' : i === n ? 'on' : ''; });
  }
  function word() { return P[state.key].side === 'claim' ? 'claim' : 'matter'; }

  var screens = [
    function () { // 1. the ad's questions
      var p = P[state.key], s = el('div', 'scr');
      s.appendChild(el('h4', '', p.label + ' in ' + state.st));
      s.appendChild(el('p', '', 'The person taps your ad and answers the questions you wrote. Wrong fit stops here and never reaches you.'));
      p.q.forEach(function (q, i) { var r = el('div', 'q'); r.style.animationDelay = (0.5 + i * 0.7) + 's'; r.appendChild(el('span', '', q[0])); r.appendChild(el('b', '', q[1])); s.appendChild(r); });
      return s;
    },
    function () { // 2. the text they get
      var s = el('div', 'scr');
      s.appendChild(el('p', '', 'Text message · 40 seconds later'));
      var b = el('div', 'bubble');
      b.appendChild(document.createTextNode('Thanks! It looks like you may qualify for a free consultation with ' + state.firm + '. Tap the link below to confirm your information for verification. This submits your ' + word() + ' to the firm, and they’ll reach out within 24 business hours. '));
      var a = el('a', '', 'lfma.link/c/7Hq2x'); b.appendChild(a); s.appendChild(b);
      s.appendChild(el('p', '', 'The link carries a code only. No name, phone or answers are in it.'));
      return s;
    },
    function () { // 3. confirm page
      var s = el('div', 'scr');
      s.appendChild(el('h4', '', 'Confirm and send to ' + state.firm));
      s.appendChild(el('p', '', 'They see their own details and answers, fix anything wrong, and confirm. Only confirmed people are sent to you.'));
      var kv = el('div', 'kv');
      [['Name', 'Sample Person'], ['Mobile', '(555) 010-0142'], ['State', state.st], ['Matter', P[state.key].label]].forEach(function (r) { kv.appendChild(el('span', '', r[0])); kv.appendChild(el('b', '', r[1])); });
      s.appendChild(kv); s.appendChild(el('span', 'fake', 'Yes, send my information'));
      return s;
    },
    function () { // 4. sent
      var s = el('div', 'scr');
      s.appendChild(el('h4', '', 'Sent to ' + state.firm));
      s.appendChild(el('p', '', 'Your intake person gets the record by email and on your results page, with the answers and the ad it came from.'));
      var b = el('div', 'bubble'); b.textContent = 'Thank you. ' + state.firm + ' has your information and will contact you within 24 business hours.'; s.appendChild(b);
      return s;
    }
  ];

  function renderResult(n) {
    var box = $('resultBox'); box.hidden = n < 3;
    if (n < 3) return;
    var p = P[state.key];
    $('rFirm').textContent = state.firm + ' · results page';
    $('rWhat').textContent = p.label + ' · ' + state.st;
    $('rPlain').textContent = 'In plain words: one person in ' + state.st + ' answered your ' + p.q.length + ' questions the way you asked, confirmed their details 2 minutes after the form, and was sent to you. Nobody at your firm has called them yet.';
  }

  function go(n) {
    clearTimeout(state.timer);
    state.step = n; setStep(n);
    screen.innerHTML = ''; screen.appendChild(screens[n]());
    $('scrNo').textContent = (n + 1) + ' / 4';
    renderResult(n);
    $('demoNext').textContent = n < 3 ? 'Next step' : 'Run it again';
    if (n === 3) { $('fitWrap').hidden = false; track('ee_demo_complete', { practice: state.key }); }
    else state.timer = setTimeout(function () { go(n + 1); }, 5200);
  }

  $('setupForm').addEventListener('submit', function (e) {
    e.preventDefault();
    state.firm = ($('dFirm').value || '').trim().slice(0, 80) || 'Your Firm';
    state.key = P[$('dPractice').value] ? $('dPractice').value : 'mva';
    state.st = ($('dState').value || '').trim().toUpperCase().slice(0, 2) || 'CA';
    $('stageWrap').hidden = false; $('sideFirm').textContent = state.firm;
    $('qFirm').value = state.firm; $('qPractice').value = P[state.key].label;
    track('ee_demo_start', { practice: state.key });
    go(0);
    $('stageWrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('demoNext').addEventListener('click', function () { go(state.step < 3 ? state.step + 1 : 0); });

  // Fit read: plain rules, shown to the firm exactly as scored.
  function fit(f) {
    var speed = f.speed.value, ads = f.ads.value, budget = f.budget.value, out = [];
    if (speed === 'next_day' || speed === 'unsure') out.push('Your slowest point is the first call. People who confirm and wait a day rarely answer. I would fix that before spending more on ads.');
    else out.push('Calling inside the hour is the part most firms miss. You have it, so more of what you pay for should turn into conversations.');
    if (ads === 'yes') out.push('You already run ads, so the first job is showing you which of them produce people your firm actually wants.');
    else out.push('You are not running ads now, so we would start with one case type and a small test budget.');
    if (budget === 'under_1500') out.push('Under $1,500 a month is thin for a fair test. I will tell you honestly on the call if it is not worth starting yet.');
    return out;
  }
  var qf = $('qualForm');
  if (qf) qf.addEventListener('submit', function (e) {
    e.preventDefault();
    var note = $('fitNote'), lines = fit(qf);
    var payload = {
      event: 'pilot.demo_request', reference_id: 'LFD-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
      campaign_id: cfg.campaign, page_version: cfg.version, submitted_at: new Date().toISOString(),
      demo: { firm_name: qf.firm_name.value, practice: qf.practice.value, state: state.st, contact_name: qf.contact_name.value, email: qf.email.value, phone: qf.phone.value, runs_ads: qf.ads.value, ad_budget: qf.budget.value, first_call_speed: qf.speed.value }
    };
    function done(sent) {
      note.hidden = false; note.className = 'note ok fit'; note.innerHTML = '';
      var d = el('div'); d.appendChild(el('b', '', sent ? 'Got it. Kyle will reply today with two times for a 15 minute call.' : 'Preview. Nothing was sent. This is the read the firm would see:'));
      lines.forEach(function (t) { d.appendChild(el('p', '', t)); }); note.appendChild(d);
      track('ee_lead_submit_success', { form: 'demo_request' });
    }
    track('ee_lead_submit_attempt', { form: 'demo_request' });
    if (!/^https:\/\/hook\.us2\.make\.com\/[a-z0-9]{16,64}$/.test(cfg.requestUrl || '')) return done(false);
    fetch(cfg.requestUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(payload) })
      .then(function (r) { if (!r.ok) throw new Error('bad'); done(true); })
      .catch(function () { note.hidden = false; note.className = 'note err fit'; note.textContent = 'That did not go through. Email kyleg@marketingapes.com and Kyle will set up the call.'; track('ee_lead_submit_error', { form: 'demo_request' }); });
  });
  track('ee_page_view');
})();
