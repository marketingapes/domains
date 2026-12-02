/* DIHAC /ssdi/m/ story page.
   Same wire contract, consent capture, attribution, handoff and result rules as /_quiz/quiz.js (v20261202b); only the screen layer is new:
   one full-screen panel per question instead of one card. The submit / attribution / outcome blocks are copied unchanged on purpose
   so the intake (Make 6777650) sees exactly the same payload as /ssdi/. Config: window.BTL_CAMPAIGN (set inline in index.html).
   dataLayer gets ONLY non-identifying events. Never names, phone, email, state or answers. */
(function () {
  'use strict';
  var C = window.BTL_CAMPAIGN; if (!C) return;
  var $ = function (id) { return document.getElementById(id); };
  var isTest = /(?:^|[?&])test=1(?:&|$)/.test(location.search) || location.hostname !== (C.prod_host || 'besttortlawyers.com');
  window.dataLayer = window.dataLayer || [];
  document.documentElement.classList.add('js');
  function push(evt, extra) {
    var o = { event: evt, page_id: C.page_id, campaign_id: C.campaign_id, tenant_id: C.tenant_id };
    if (extra) for (var k in extra) o[k] = extra[k];
    window.dataLayer.push(o);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---- attribution: UTMs, click ids, platform ad ids (90 days), first-party cookies. IDs only. (unchanged from quiz.js) ---- */
  var AK = 'btl_attr_v1', CLICK = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','fbclid','gclid','gbraid','wbraid','ttclid'],
      ADIDS = ['campaign_id','adset_id','adgroup_id','ad_id'];
  function okId(v) { return typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(v) && !/^__|__$|^\{/.test(v); }
  (function remember() {
    var q = new URLSearchParams(location.search), o = {};
    CLICK.forEach(function (k) { var v = q.get(k); if (v) o[k] = v.slice(0, 250); });
    ADIDS.forEach(function (k) { var v = q.get(k); if (okId(v)) o[k === 'ad_id' ? 'ad_id' : 'ad_' + k] = v; });
    if (Object.keys(o).length) try { localStorage.setItem(AK, JSON.stringify({ o: o, at: Date.now(), page: location.pathname, ref: document.referrer.slice(0, 250) })); } catch (e) {}
  })();
  function cookie(n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); try { return m ? decodeURIComponent(m[1]).slice(0, 250) : ''; } catch (e) { return ''; } }
  function attribution() {
    var s = null, o = {};
    try { s = JSON.parse(localStorage.getItem(AK) || 'null'); } catch (e) {}
    if (s && s.o && Date.now() - s.at < 90 * 864e5) { for (var k in s.o) o[k] = s.o[k]; o.landing_page = s.page; o.landed_at = new Date(s.at).toISOString(); o.referrer = s.ref || ''; }
    else o.referrer = document.referrer.slice(0, 250);
    var fbp = cookie('_fbp'), fbc = cookie('_fbc'), ttp = cookie('_ttp'), gcl = cookie('_gcl_aw'), ga = cookie('_ga').split('.');
    if (!fbc && o.fbclid && s) fbc = 'fb.1.' + s.at + '.' + o.fbclid;
    if (fbp) o.fbp = fbp; if (fbc) o.fbc = fbc; if (ttp) o.ttp = ttp; if (gcl) o.gcl_aw = gcl;
    if (ga.length >= 4) o.ga_client_id = ga.slice(-2).join('.');
    o.source_site = location.hostname;
    return o;
  }

  /* ---- screens ---- */
  var Q = C.questions, A = {}, started = false;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var feed = $('feed'), resultP = $('result'), contactP = $('contact'), resultBody = $('resultBody');
  var storyP = [].slice.call(document.querySelectorAll('.panel.story'));
  var qP = [];
  var TOTAL = storyP.length + Q.length + 1; /* story + questions + result; the contact screen counts as 100% */

  /* Every question must have an allowed answer; anything missing or not in the option list is INCOMPLETE (never QUALIFIED). (unchanged from quiz.js) */
  function allowed(q) { return q.type === 'state' ? C.states : q.opts.map(function (p) { return p[0]; }); }
  function outcome() {
    var dq = false, rv = false, bad = false;
    Q.forEach(function (q) { var v = A[q.key];
      if (typeof v !== 'string' || allowed(q).indexOf(v) < 0) { bad = true; return; }
      if ((q.dq || []).indexOf(v) >= 0) dq = true; if ((q.review || []).indexOf(v) >= 0) rv = true; });
    return bad ? 'INCOMPLETE' : dq ? 'NOT_A_FIT' : rv ? 'FIRM_REVIEW' : 'QUALIFIED';
  }
  function answered() { var n = 0; while (n < Q.length && typeof A[Q[n].key] === 'string' && A[Q[n].key]) n++; return n; }

  function go(panel, focusHeading) {
    if (!panel) return;
    panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    if (focusHeading) { var h = panel.querySelector('h1,h2,#resultBody'); if (h) { if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  }
  function visiblePanels() { return [].slice.call(feed.querySelectorAll('.panel')).filter(function (p) { return !p.hidden; }); }

  /* build one panel per question */
  Q.forEach(function (q, i) {
    var p = el('section', 'panel q'); p.id = 'q-' + q.key; p.dataset.screen = 'q' + (i + 1); p.hidden = i > 0;
    p.setAttribute('aria-label', 'Question ' + (i + 1) + ' of ' + Q.length);
    var inn = el('div', 'in'); p.appendChild(el('div', 'ghostn', String(i + 1))).setAttribute('aria-hidden', 'true');
    inn.appendChild(el('p', 'kicker', 'Question ' + (i + 1) + ' of ' + Q.length));
    var h = el('h2', '', q.text); h.id = 'qh-' + q.key; h.tabIndex = -1; inn.appendChild(h);
    var box;
    if (q.type === 'state') {
      box = el('select', 'sel-state'); box.setAttribute('aria-label', 'Your state');
      box.innerHTML = '<option value="">Choose your state</option>' + C.states.map(function (x) { return '<option>' + x + '</option>'; }).join('');
      box.addEventListener('change', function () { if (box.value) choose(i, box.value); });
    } else {
      box = el('div', 'opts'); box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', h.id);
      q.opts.forEach(function (o) { var b = el('button', 'opt', o[1]); b.type = 'button'; b.dataset.v = o[0]; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', function () { choose(i, o[0]); }); box.appendChild(b); });
    }
    inn.appendChild(box);
    if (i > 0) { var bk = el('button', 'back', '← Back'); bk.type = 'button'; bk.addEventListener('click', function () { go(i === 0 ? null : qP[i - 1], true); }); inn.appendChild(bk); }
    p.appendChild(inn); feed.insertBefore(p, resultP); qP.push(p);
  });
  var firstQ = qP[0];

  function mark(i) {
    var q = Q[i], p = qP[i];
    if (q.type === 'state') { var s = p.querySelector('select'); if (A[q.key]) s.value = A[q.key]; return; }
    [].forEach.call(p.querySelectorAll('.opt'), function (b) { var on = b.dataset.v === A[q.key]; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function sync() {
    var n = answered(), all = n === Q.length;
    qP.forEach(function (p, i) { p.hidden = i > n; });
    resultP.hidden = !all;
    contactP.hidden = !(all && outcome() === 'NOT_A_FIT');
    if (all) renderResult();
    refreshDock(); syncBar();
  }
  function choose(i, v) {
    if (!started) { started = true; push('quiz_start'); }
    A[Q[i].key] = v; push('quiz_step', { step: i + 1 }); mark(i);
    sync();
    var all = answered() === Q.length;
    if (all) { var r = outcome(); push(r === 'NOT_A_FIT' ? 'quiz_not_qualified' : 'quiz_qualified', r === 'NOT_A_FIT' ? { result: r } : { result: r, handoff: 'firm_offer' }); }
    go(all ? resultP : qP[i + 1], true);
  }

  /* DIHAC handoff: the general check sends qualifiers to the firm page (C.qualified_redirect) and the firm page
     sends not-a-fit answers back to the general check. Answers ride in sessionStorage (30 min). (unchanged from quiz.js) */
  var HK = C.handoff_key || 'dihac_answers';
  function handoff(url) {
    try { sessionStorage.setItem(HK, JSON.stringify({ answers: A, at: Date.now() })); } catch (e) {}
    location.assign(url + location.search);
  }
  function prefill() {
    if (!C.accept_handoff) return false;
    var h = null; try { h = JSON.parse(sessionStorage.getItem(HK) || 'null'); } catch (e) {}
    if (!h || !h.answers || Date.now() - h.at > 18e5) return false;
    var B = {}; Q.forEach(function (q) { if (typeof h.answers[q.key] === 'string') B[q.key] = h.answers[q.key]; });
    A = B; if (outcome() === 'INCOMPLETE') { A = {}; return false; }
    started = true; return true;
  }

  function renderResult() {
    var r = outcome(), nf = r === 'NOT_A_FIT';
    resultBody.innerHTML = '';
    var mk = el('div', 'res-mark' + (nf ? ' nf' : ''), nf ? '–' : '✓'); mk.setAttribute('aria-hidden', 'true'); resultBody.appendChild(mk);
    resultBody.appendChild(el('h2', '', nf ? C.copy.nf_title : C.copy.ok_title));
    resultBody.appendChild(el('p', '', nf ? C.copy.nf_text : C.copy.ok_text));
    if (!nf) {
      var go1 = el('button', 'btn', C.copy.ok_button + ' →'); go1.type = 'button';
      go1.addEventListener('click', function () { push('firm_page_click', { result: r }); handoff(C.qualified_redirect); });
      resultBody.appendChild(go1);
    } else {
      var a = el('a', 'btn', (C.copy.nf_search || 'Search for a lawyer near you') + ' →'); a.href = C.nf_search_url; a.target = '_blank'; a.rel = 'noopener';
      a.addEventListener('click', function () { push('search_fallback_click'); }); resultBody.appendChild(a);
      if (C.copy.nf_form_lead) resultBody.appendChild(el('p', 'qs', C.copy.nf_form_lead));
      var lv = el('button', 'btn ghost', 'Leave my details ↓'); lv.type = 'button'; lv.addEventListener('click', function () { go(contactP, false); }); resultBody.appendChild(lv);
    }
    var bk = el('button', 'back', '← Change an answer'); bk.type = 'button'; bk.addEventListener('click', function () { go(qP[Q.length - 1], true); }); resultBody.appendChild(bk);
    var lead = $('contactLead'); if (lead) lead.textContent = (C.copy.nf_form_lead || '').replace(/^Or leave your details\.\s*/, '');
  }

  /* ---- progress, current screen, sticky call to action ---- */
  var dock = $('dock'), dockBtn = $('dockBtn'), bar = $('barFill'), stepLabel = $('stepLabel'), current = null, seen = {};
  function syncBar() {
    if (!current) return;
    var vp = visiblePanels(), i = vp.indexOf(current), pct;
    if (current === contactP) pct = 100; else pct = Math.round((i + 1) / TOTAL * 100);
    bar.style.width = Math.min(100, pct) + '%';
  }
  function refreshDock() {
    var on = current && current.classList.contains('story') && current !== $('hook');
    if (on) dock.removeAttribute('inert'); else dock.setAttribute('inert', '');
    var n = answered();
    dockBtn.firstChild.nodeValue = n === Q.length ? 'See my result ' : n > 0 ? 'Continue the check ' : 'Check if I qualify ';
  }
  function target() { var n = answered(); return n === Q.length ? resultP : qP[n]; }
  function label(p) {
    if (p.classList.contains('story')) return 'The story · ' + (storyP.indexOf(p) + 1) + '/' + storyP.length;
    if (p.classList.contains('q')) return 'Question ' + (qP.indexOf(p) + 1) + ' of ' + Q.length;
    return p === resultP ? 'Your result' : 'Your details';
  }
  function setCurrent(p) {
    current = p; p.classList.add('on'); stepLabel.textContent = label(p); syncBar(); refreshDock();
    var s = p.dataset.screen; if (!seen[s]) { seen[s] = 1; window.dataLayer.push({ event: 'ee_screen_view', domain_id: 'doihaveaclaim.ai', claim_type: 'ssdi', page_id: C.page_id, campaign_id: C.campaign_id, tenant_id: C.tenant_id, screen: s, screen_index: visiblePanels().indexOf(p) + 1 }); }
  }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) setCurrent(e.target); }); }, { root: feed, threshold: 0.6 });
  function observeAll() { [].forEach.call(feed.querySelectorAll('.panel'), function (p) { io.observe(p); }); }
  observeAll();
  var firstScroll = function () { if (feed.scrollTop > 20) { document.documentElement.classList.add('scrolled'); feed.removeEventListener('scroll', firstScroll); } };
  feed.addEventListener('scroll', firstScroll, { passive: true });

  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go-check]');
    if (g) { push('ee_cta_click', { from: g.closest('.panel') ? g.closest('.panel').dataset.screen : 'dock' }); go(target(), true); return; }
    var n = e.target.closest('[data-next]');
    if (n) { var vp = visiblePanels(), i = vp.indexOf(n.closest('.panel')); if (vp[i + 1]) go(vp[i + 1], false); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.matches && e.target.matches('input,select,textarea')) return;
    var dir = e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0; if (!dir) return;
    e.preventDefault(); var vp = visiblePanels(), i = vp.indexOf(current); if (i < 0) i = 0;
    var nx = vp[Math.max(0, Math.min(vp.length - 1, i + dir))]; go(nx, false);
  });

  /* ---- submit ---- (unchanged from quiz.js) */
  function e164(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '+1' + d : ''; }
  function val(id) { var e = $(id); return e ? e.value.trim() : ''; }
  function err(id, m) { var e = $(id + '-e'), i = $(id); if (e) e.textContent = m || ''; if (i) { if (m) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); } }
  function sid() { var k = 'btl_sid_' + C.campaign_id; try { var v = sessionStorage.getItem(k); if (v) return v; } catch (e) {}
    var u = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : r & 3 | 8).toString(16); }));
    try { sessionStorage.setItem(k, u); } catch (e) {} return u; }
  var pending = false, done = false, form = $('leadForm');
  form.addEventListener('submit', function (ev) {
    var result = outcome();
    ev.preventDefault(); if (pending || done || !result || result === 'INCOMPLETE') return;
    var ok = true, st = $('formStatus'); st.className = 'status'; st.textContent = '';
    var full = !!$('full_name'), nm = full ? val('full_name').split(/\s+/) : [val('first_name'), val('last_name')];
    var first = nm[0] || '', last = full ? nm.slice(1).join(' ') : nm[1];
    (full ? ['full_name', 'email', 'phone'] : ['first_name', 'last_name', 'email', 'phone']).forEach(function (id) { if (!val(id)) { err(id, 'Required.'); ok = false; } else err(id, ''); });
    if (full && val('full_name') && !last) { err('full_name', 'Please enter your first and last name.'); ok = false; }
    if (val('email') && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(val('email'))) { err('email', 'Please enter a valid email.'); ok = false; }
    if (val('phone') && !e164(val('phone'))) { err('phone', 'Please enter a 10-digit US mobile number.'); ok = false; }
    if (!ok) { push('lead_submit_error', { reason: 'validation' }); var bad = form.querySelector('[aria-invalid="true"]'); if (bad) bad.focus(); return; }
    var nf = result === 'NOT_A_FIT', now = new Date().toISOString(), disc = $('disclosure').textContent.replace(/\s+/g, ' ').trim();
    var answers = {}; for (var k in A) answers[k] = A[k]; answers.web_outcome = result;
    var tf = form.querySelector('[name="xxTrustedFormCertUrl"]');
    var payload = {
      schema: 'btl.intake.web/v1', submission_id: sid(), tenant_id: C.tenant_id, domain_id: C.domain_id || 'btl', campaign_id: C.campaign_id,
      page_id: C.page_id, door: 'quiz', request_type: nf ? 'quiz_not_qualified' : 'quiz_submission', submitted_at: now,
      contact: { full_name: first + ' ' + last, first_name: first, last_name: last, email: val('email'), phone_e164: e164(val('phone')), state: A.state || null },
      screening: { web_outcome: result, criteria_version: C.criteria_version, answers: answers },
      routing: { route: nf ? 'hold' : 'firm_review', transfer_window: 'n/a' },
      consent: { version: C.consent_version, captured_at: now, text: disc, method: 'clickwrap_submit',
        calls: { granted: true, text: disc, version: C.consent_version + '-calls', method: 'clickwrap_submit', captured_at: now },
        sms: { granted: true, text: disc, version: C.consent_version + '-sms', method: 'clickwrap_submit', captured_at: now } },
      trustedform_cert_url: tf && tf.value ? tf.value : null,
      page_url: location.origin + location.pathname, callback: { window: '', label: '' },
      attribution: attribution(), test: { synthetic: isTest }
    };
    pending = true; var btn = $('submitBtn'); btn.disabled = true; push('lead_submit_attempt');
    fetch(C.endpoint, { method: 'POST', body: new URLSearchParams({ payload: JSON.stringify(payload), submission_id: payload.submission_id }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j || !j.receipt_id) throw new Error('bad'); return j; }); })
      .then(function (j) {
        done = true; push('lead_submit_success', { result: result });
        /* kind: 'lead' (QUALIFIED) is the only kind that fires the conversion; 'review' (FIRM_REVIEW) is stored and
           routed for firm review without a conversion. A 'duplicate' answer still counts as real: if the first response
           was lost, the retry is the only chance to fire, and the thank-you page fires each receipt at most once per
           browser (event_id = lead_id lets the platforms dedupe across browsers). */
        try { sessionStorage.setItem('btl_ty', JSON.stringify({ campaign_id: C.campaign_id,
          kind: nf ? 'not_qualified' : result === 'FIRM_REVIEW' ? 'review' : 'lead',
          receipt: j.receipt_id, real: !isTest && j.mode !== 'test', at: Date.now() })); } catch (e) {}
        location.assign(C.thank_you + (isTest ? '?test=1' : ''));
      })
      .catch(function () {
        pending = false; btn.disabled = false; push('lead_submit_error', { reason: 'network' });
        st.className = 'status err'; st.textContent = 'Something went wrong sending your details. Please try again.';
      });
  });

  /* staging / preview: no Tag Manager, so load TrustedForm directly. DIHAC: Tag Manager does not load TrustedForm, so C.trustedform_direct loads it on production too. */
  var offProd = location.hostname !== (C.prod_host || 'besttortlawyers.com');
  if (offProd) { var p = $('previewFlag'); if (p) p.hidden = false; var t = $('pvTag'); if (t) t.hidden = false; }
  if (offProd || C.trustedform_direct) {
    var s = document.createElement('script'); s.async = true;
    s.src = 'https://api.trustedform.com/trustedform.js?field=xxTrustedFormCertUrl&use_tagged_consent=true&l=' + Date.now() + Math.random();
    document.head.appendChild(s);
  }

  /* returning from the firm page with answers still stored: show the result again instead of re-asking */
  if (prefill()) { Q.forEach(function (q, i) { mark(i); }); sync(); resultP.scrollIntoView({ behavior: 'auto', block: 'start' }); }
  else sync();
})();
