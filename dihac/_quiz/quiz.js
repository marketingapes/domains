/* DIHAC copy of the BTL quiz engine (v1) - only change: production host + domain_id come from config (C.prod_host, C.domain_id).
   BTL quiz-only template (v1): quiz -> contact -> submit -> thank-you. One page, form only (no calls, no Sofia).
   Config: window.BTL_CAMPAIGN (set inline on each campaign page). See btl/site/_quiz/README.md.
   Wire contract: btl.intake.web/v1, form-encoded payload=<json>&submission_id=<uuid>, to the Campaign Kit intake
   (Make 6777650), which stores to BigQuery BEFORE it answers {status, receipt_id}.
   request_type is 'quiz_submission' / 'quiz_not_qualified' on purpose: the intake's Sofia-callback branch only matches
   callback_request / screened_inquiry, so this page never triggers a call.
   dataLayer gets ONLY non-identifying events (quiz_start, quiz_step, quiz_qualified, quiz_not_qualified, lead_submit_*),
   with campaign_id, tenant_id, page_id and step. Never names, phone, email, state or answers.
   The lead conversion fires on the thank-you page (generate_lead + lead_id), once, for a real first-time lead. */
(function () {
  'use strict';
  var C = window.BTL_CAMPAIGN; if (!C) return;
  var $ = function (id) { return document.getElementById(id); };
  var isTest = /(?:^|[?&])test=1(?:&|$)/.test(location.search) || location.hostname !== (C.prod_host || 'besttortlawyers.com');
  window.dataLayer = window.dataLayer || [];
  function push(evt, extra) {
    if (isTest && (evt === 'quiz_qualified' || evt === 'lead_submit_success')) evt += '_test';   // key events in Analytics: a marked test never counts
    var o = { event: evt, page_id: C.page_id, campaign_id: C.campaign_id, tenant_id: C.tenant_id };
    if (extra) for (var k in extra) o[k] = extra[k];
    window.dataLayer.push(o);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---- attribution: UTMs, click ids, platform ad ids (90 days), first-party cookies. IDs only. ---- */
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

  /* ---- quiz ---- (two looks: 'card' = Glassman pages.css markup; 'chat' = BTL friendly.css thread/dock markup) */
  var Q = C.questions, idx = 0, A = {}, started = false, result = null, handedOff = false;
  /* Inline firm form (lane.inline, DIHAC check): S = the matched firm's own page config, AM = that firm's answers (lane.map). */
  var S = null, AM = null;
  var chat = !!$('thread'), contact = $('contactWrap');
  var body = $('qBody'), count = $('qCount') || $('chatCount'), bar = $('qProg') || $('meterFill'), thread = $('thread'), dock = $('dock');
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Every question must have an allowed answer; anything missing or not in the option list is INCOMPLETE (never QUALIFIED). */
  function allowed(q) { return q.type === 'state' ? C.states : q.opts.map(function (p) { return p[0]; }); }
  function outcome() { return outcomeOf(Q, A); }
  /* only_if (optional): the question is asked only after one of these earlier answers, e.g. { injured: ['no'] }. Not asked = not needed. */
  function asked(q, Ans) { for (var k in (q.only_if || {})) if (q.only_if[k].indexOf(Ans[k]) < 0) return false; return true; }
  function outcomeOf(Qs, Ans) {
    var dq = false, rv = false, bad = false;
    Qs.forEach(function (q) { if (!asked(q, Ans)) return; var v = Ans[q.key];
      if (typeof v !== 'string' || allowed(q).indexOf(v) < 0) { bad = true; return; }
      if ((q.dq || []).indexOf(v) >= 0) dq = true; if ((q.review || []).indexOf(v) >= 0) rv = true; });
    return bad ? 'INCOMPLETE' : dq ? 'NOT_A_FIT' : rv ? 'FIRM_REVIEW' : 'QUALIFIED';
  }
  function progress() {
    if (bar) bar.style.width = Math.round(idx / Q.length * 100) + '%';
    var n = Q.filter(function (q, i) { return i <= idx && asked(q, A); }).length, all = Q.filter(function (q) { return asked(q, A); }).length;
    if (count) count.textContent = idx < Q.length ? (chat ? 'Question ' : '') + n + ' of ' + all : 'Done';
  }
  function choose(v, label) {
    if (!started) { started = true; push('quiz_start'); }
    A[Q[idx].key] = v; push('quiz_step', { step: idx + 1 });
    if (chat) { dock.innerHTML = ''; bubble(label, 'u'); }
    idx++; while (idx < Q.length && !asked(Q[idx], A)) { delete A[Q[idx].key]; idx++; }
    render(true);
  }
  function optionsInto(box, q, cls) {
    if (q.type === 'state') {
      var sel = el('select', chat ? 'chip-select' : ''); sel.setAttribute('aria-label', 'Your state');
      sel.innerHTML = '<option value="">Choose your state</option>' + C.states.map(function (x) { return '<option' + (A.state === x ? ' selected' : '') + '>' + x + '</option>'; }).join('');
      sel.addEventListener('change', function () { if (sel.value) choose(sel.value, sel.value); });
      box.appendChild(sel);
    } else q.opts.forEach(function (p) { var b = el('button', cls, p[1]); b.type = 'button'; b.addEventListener('click', function () { choose(p[0], p[1]); }); box.appendChild(b); });
  }
  /* chat look */
  function bubble(text, who) { var d = el('div', 'b ' + (who || 's'), text); thread.appendChild(d); thread.scrollTop = thread.scrollHeight; return d; }
  function say(lines, then) {
    var t = el('div', 'b s typing'); t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<i></i><i></i><i></i>'; thread.appendChild(t); thread.scrollTop = thread.scrollHeight;
    setTimeout(function () { t.remove(); lines.forEach(function (l) { bubble(l[0], l[1]); }); if (then) then(); }, reduced ? 0 : 550);
  }
  function render(focus) {
    if (idx >= Q.length) return finish();
    var q = Q[idx]; progress();
    if (chat) {
      say(q.why ? [[q.text, 's'], [q.why, 'why']] : [[q.text, 's']], function () {
        var chips = el('div', 'chips'); optionsInto(chips, q, 'chip'); dock.appendChild(chips);
        if (idx > 0) dock.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
      });
      return;
    }
    var w = el('div', 'q'), h = el('h2', 'qh', q.text), opts = el('div', 'opts');
    h.tabIndex = -1; w.appendChild(h);
    if (q.why) { var why = el('p', 'qs'); why.appendChild(el('b', '', 'Why we ask: ')); why.appendChild(document.createTextNode(q.why)); w.appendChild(why); }
    optionsInto(opts, q, ''); w.appendChild(opts);
    if (idx > 0) { var row = el('p', 'backrow'), bk = el('button', 'back', '← Back'); bk.type = 'button';
      bk.addEventListener('click', function () { contact.hidden = true; idx--; while (idx > 0 && !asked(Q[idx], A)) idx--; render(true); }); row.appendChild(bk); w.appendChild(row); }
    body.innerHTML = ''; body.appendChild(w);
    if (focus) h.focus({ preventScroll: true });
  }
  function setButton(label) { var b = $('submitBtn'); if (b && b.firstChild) b.firstChild.nodeValue = label + ' '; if ($('tfSubmitText')) $('tfSubmitText').textContent = label; }
  /* DIHAC handoff: the general check sends qualifiers to the firm page (C.qualified_redirect) and the firm page
     sends not-a-fit answers back to the general check (C.nf_redirect). Answers ride in sessionStorage (30 min). */
  var HK = C.handoff_key || 'dihac_answers';
  function handoff(url, answers) {
    try { sessionStorage.setItem(HK, JSON.stringify({ answers: answers || A, at: Date.now() })); } catch (e) {}
    location.assign(url + location.search);
  }
  (function prefill() {
    if (!C.accept_handoff) return;
    var h = null; try { h = JSON.parse(sessionStorage.getItem(HK) || 'null'); } catch (e) {}
    if (!h || !h.answers || Date.now() - h.at > 18e5) return;
    var B = {}; Q.forEach(function (q) { if (typeof h.answers[q.key] === 'string') B[q.key] = h.answers[q.key]; });
    A = B; var save = idx; idx = Q.length;
    if (outcome() === 'INCOMPLETE') { A = {}; idx = save; return; }
    started = true; handedOff = true;
    /* Answers came from the check: this page is just the consult request form (no questions shown again). */
    document.documentElement.classList.add('ee-handoff');
  })();
  /* Kyle 2026-12-15 ("Build it"): the matched firm's request form opens right on the check's result screen, so people
     don't load a second page. The form uses that firm's own page config (lane.inline): campaign, page id, criteria,
     consent text, fields, thank-you. Each lane posts only its own campaign, so Glassman people never reach Go Referral. */
  var fineEl = null, fineHtml = '', discHtml = '';
  function inlineForm(L, mapped) {
    var LI = L.inline, r = outcomeOf(LI.questions, mapped);
    if (r !== 'QUALIFIED' && r !== 'FIRM_REVIEW') return false;
    S = LI; AM = mapped; result = r;
    var cp = L.copy || C.copy;
    push('quiz_qualified', { result: r, handoff: 'firm_form_inline', lane: L.id });
    push('firm_page_click', { result: r, lane: L.id, form: 'inline' }); /* same step as the old firm-page click (audiences) */
    body.innerHTML = '';
    var q = el('div', 'result good'); q.tabIndex = -1;
    if (cp.ok_kicker) q.appendChild(el('span', 'match', cp.ok_kicker));
    q.appendChild(el('b', '', LI.title || cp.ok_title));
    if (LI.text) q.appendChild(el('p', '', LI.text));
    /* Kyle 2026-12-16: someone who passes can call Sofia right away instead of typing (C.call_now: {tel, label}). */
    if (C.call_now && /^\+1[2-9]\d{9}$/.test(C.call_now.tel || '')) {
      var cl = el('a', 'btn ghost wide', C.call_now.label || 'Or call now'); cl.href = 'tel:' + C.call_now.tel; cl.id = 'callNowInline';
      cl.addEventListener('click', function () { push('call_click', { lane: L.id, from: 'check_result' }); });
      q.appendChild(cl);
    }
    body.appendChild(q);
    var dz = $('laneDobZip'); if (dz) dz.hidden = !LI.dob_zip;
    var d = $('disclosure'); if (!discHtml) discHtml = d.innerHTML; d.innerHTML = LI.consent_html;
    setButton(LI.button || 'Request my consult');
    fineEl = document.querySelector('#check .fine'); if (fineEl && LI.fine_html) { if (!fineHtml) fineHtml = fineEl.innerHTML; fineEl.innerHTML = LI.fine_html; }
    document.documentElement.classList.add('ee-inline');
    contact.hidden = false;
    var row = el('p', 'backrow'), bk = el('button', 'back', '← Change an answer'); bk.type = 'button';
    bk.addEventListener('click', function () {
      S = null; AM = null; result = null; contact.hidden = true; document.documentElement.classList.remove('ee-inline');
      if (dz) dz.hidden = true; if (discHtml) d.innerHTML = discHtml; if (fineEl && fineHtml) fineEl.innerHTML = fineHtml;
      setButton(C.copy.nf_button || 'Send'); idx = Q.length - 1; render(true);
    });
    body.appendChild(row); row.appendChild(bk);
    if (bar) bar.style.width = '100%';
    var f = $('full_name') || $('first_name'); if (f) f.focus({ preventScroll: true });
    q.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    return true;
  }
  function finish() {
    result = outcome(); progress();
    /* Lanes (DIHAC general check): each buyer lane has its own criteria (dq lists on the general answers) and a
       map() that turns the general answers into that firm page's answers. First lane that fits wins; none = not a fit. */
    var L = null;
    if (C.lanes && result !== 'INCOMPLETE') {
      var fits = [];
      for (var li = 0; li < C.lanes.length; li++) {
        var ln = C.lanes[li], out = false;
        for (var dk in ln.dq) if (ln.dq[dk].indexOf(A[dk]) >= 0) out = true;
        if (!out) fits.push(ln);
      }
      /* choose_lane (optional, page config): pick among the lanes that fit, e.g. a 3:1 split between buyers.
         Without it the first lane that fits wins. */
      L = C.choose_lane ? (C.choose_lane(fits, A) || null) : (fits[0] || null);
      result = L ? 'QUALIFIED' : 'NOT_A_FIT';
    }
    /* Tool mode (DIHAC): a qualifying result shows where to go; the person chooses to visit the firm's page. */
    if (result !== 'INCOMPLETE' && result !== 'NOT_A_FIT' && (L || C.qualified_redirect)) {
      var dest = L ? L.url : C.qualified_redirect, mapped = L && L.map ? L.map(A) : A;
      if (L && L.inline && inlineForm(L, mapped)) return;
      push('quiz_qualified', { result: result, handoff: 'firm_offer', lane: L ? L.id : 'default' });
      body.innerHTML = '';
      var q = el('div', 'result good'); q.tabIndex = -1;
      var cp = (L && L.copy) || C.copy; /* a lane can name its firm: 'Glassman is taking claims like yours' */
      if (cp.ok_kicker) q.appendChild(el('span', 'match', cp.ok_kicker));
      q.appendChild(el('b', '', cp.ok_title)); q.appendChild(el('p', '', cp.ok_text));
      var go = el('button', 'btn wide', cp.ok_button + ' →'); go.type = 'button';
      go.addEventListener('click', function () { push('firm_page_click', { result: result, lane: L ? L.id : 'default' }); handoff(dest, mapped); });
      q.appendChild(go); body.appendChild(q);
      var row0 = el('p', 'backrow'), bk0 = el('button', 'back', '← Change an answer'); bk0.type = 'button';
      bk0.addEventListener('click', function () { idx = Q.length - 1; render(true); }); row0.appendChild(bk0); body.appendChild(row0);
      if (bar) bar.style.width = '100%'; q.focus({ preventScroll: true });
      return;
    }
    if (result === 'NOT_A_FIT' && C.nf_redirect) { push('quiz_not_qualified', { result: result, handoff: 'check' }); return handoff(C.nf_redirect); }
    if (result === 'INCOMPLETE') { idx = 0; A = {}; result = null; if (chat) { thread.innerHTML = ''; dock.innerHTML = ''; } render(true); return; }
    var nf = result === 'NOT_A_FIT';
    push(nf ? 'quiz_not_qualified' : 'quiz_qualified', { result: result });
    setButton(nf ? C.copy.nf_button : C.copy.ok_button);
    function showForm(anchor) {
      contact.hidden = false; var c = $('chat'); if (c) c.classList.add('has-contact');
      if (!anchor) {
        var f = $('first_name') || $('full_name'); if (f) f.focus({ preventScroll: true });
        contact.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      /* Card mode: bring the result into view once, below any sticky header, so it is never hidden under the nav. */
      var off = 12, hd = document.querySelector('header.nav, .nav, header');
      if (hd) { var cs = getComputedStyle(hd); if (cs.position === 'sticky' || cs.position === 'fixed') off += hd.getBoundingClientRect().height; }
      var top = anchor.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - off;
      window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
    }
    if (handedOff && !nf) { body.innerHTML = ''; contact.hidden = false; var f0 = $('first_name') || $('full_name'); if (f0) f0.focus({ preventScroll: true }); return; }
    /* nf_reason (optional, page config): a kind, specific answer for WHY it's not a match today, plus useful next steps. */
    var nr = nf && C.nf_reason ? (C.nf_reason(A) || null) : null;
    var nTitle = (nr && nr.title) || C.copy.nf_title, nText = (nr && nr.text) || C.copy.nf_text;
    if (chat) { say([[nf ? nTitle : C.copy.ok_title, nf ? 's' : 'note'], [nf ? nText : C.copy.ok_text, 's']], showForm); return; }
    body.innerHTML = '';
    var r = el('div', nf ? 'result kind' : 'result good'); r.tabIndex = -1;
    if (nf && nr && nr.kicker) r.appendChild(el('span', 'match', nr.kicker));
    r.appendChild(el('b', '', nf ? nTitle : C.copy.ok_title)); r.appendChild(el('p', '', nf ? nText : C.copy.ok_text));
    if (nf && nr && nr.links) nr.links.forEach(function (l) {
      var x = el('a', 'btn ghost wide', l[0] + ' →'); x.href = l[1]; x.target = '_blank'; x.rel = 'noopener';
      x.addEventListener('click', function () { push('nf_help_click', { help: l[2] || 'link' }); }); r.appendChild(x);
    });
    if (nf && !(nr && nr.quiet)) {
      if (C.nf_search_url) {
        var a = el('a', 'btn wide', (C.copy.nf_search || 'Search for a lawyer near you') + ' →'); a.href = C.nf_search_url; a.target = '_blank'; a.rel = 'noopener';
        a.addEventListener('click', function () { push('search_fallback_click'); }); r.appendChild(a);
      }
      if (C.copy.nf_form_lead) r.appendChild(el('p', 'qs', C.copy.nf_form_lead));
      if (nr && nr.chips && nr.chips.length) {
        if (nr.chips_label) r.appendChild(el('p', 'qs', nr.chips_label));
        var ul = el('ul', 'sent'); nr.chips.forEach(function (c) { ul.appendChild(el('li', '', c)); }); r.appendChild(ul);
      }
    }
    body.appendChild(r);
    var row = el('p', 'backrow'), bk = el('button', 'back', '← Change an answer'); bk.type = 'button';
    bk.addEventListener('click', function () { contact.hidden = true; idx = Q.length - 1; render(true); }); row.appendChild(bk); body.appendChild(row);
    if (nr && nr.quiet) { r.focus({ preventScroll: true }); return; } /* nothing to sell: no search, no form */
    showForm(r); r.focus({ preventScroll: true });
  }

  /* ---- submit ---- */
  function e164(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '+1' + d : ''; }
  /* MM/DD/YYYY (or M/D/YYYY, dashes or dots) -> YYYY-MM-DD; '' unless a real calendar date for an age of 18 to 100 */
  function isoDob(v) { var m = String(v || '').trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/); if (!m) return '';
    var mo = +m[1], d = +m[2], y = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return '';
    var n = new Date(), age = n.getFullYear() - y - ((n.getMonth() + 1 < mo || (n.getMonth() + 1 === mo && n.getDate() < d)) ? 1 : 0);
    return age >= 18 && age <= 100 ? y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d : ''; }
  function val(id) { var e = $(id); return e ? e.value.trim() : ''; }
  function err(id, m) { var e = $(id + '-e'), i = $(id); if (e) e.textContent = m || ''; if (i) { if (m) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); } }
  function on(id) { var e = $(id); return !!e && !e.closest('[hidden]'); } /* a field counts only while shown */
  function sid(cid) { var k = 'btl_sid_' + (cid || C.campaign_id); try { var v = sessionStorage.getItem(k); if (v) return v; } catch (e) {}
    var u = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : r & 3 | 8).toString(16); }));
    try { sessionStorage.setItem(k, u); } catch (e) {} return u; }
  /* C.capture_ip: look up the visitor's public IP once (buyers such as Go Referral require it). Never blocks the form. */
  var clientIp = '';
  if ((C.capture_ip || (C.lanes || []).some(function (l) { return l.inline && l.inline.capture_ip; })) && window.fetch) { try { fetch('https://api.ipify.org?format=json', { cache: 'no-store' })
    .then(function (r) { return r.json(); }).then(function (j) { if (j && /^[0-9a-fA-F:.]{3,45}$/.test(j.ip || '')) clientIp = j.ip; })
    .catch(function () {}); } catch (e) {} }
  var pending = false, done = false, form = $('leadForm');
  form.addEventListener('submit', function (ev) {
    ev.preventDefault(); if (pending || done || !result || (!C.lanes && outcome() !== result) || result === 'INCOMPLETE' || outcome() === 'INCOMPLETE') return;
    if (S && outcomeOf(S.questions, AM) !== result) return;
    var K = S || C, Ans = S ? AM : A; /* inline firm form: that firm's config and answers; otherwise this page's */
    var ok = true, st = $('formStatus'); st.className = 'status'; st.textContent = '';
    var full = !!$('full_name'), nm = full ? val('full_name').split(/\s+/) : [val('first_name'), val('last_name')];
    var first = nm[0] || '', last = full ? nm.slice(1).join(' ') : nm[1];
    (full ? ['full_name', 'email', 'phone'] : ['first_name', 'last_name', 'email', 'phone']).forEach(function (id) { if (!val(id)) { err(id, 'Required.'); ok = false; } else err(id, ''); });
    if (full && val('full_name') && !last) { err('full_name', 'Please enter your first and last name.'); ok = false; }
    if (val('email') && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(val('email'))) { err('email', 'Please enter a valid email.'); ok = false; }
    if (val('phone') && !e164(val('phone'))) { err('phone', 'Please enter a 10-digit US mobile number.'); ok = false; }
    /* Date of birth: only on pages that ask for it (buyers such as Go Referral require it). Sent as YYYY-MM-DD. */
    var dob = on('date_of_birth') ? isoDob(val('date_of_birth')) : null;
    if (on('date_of_birth')) { if (!val('date_of_birth')) { err('date_of_birth', 'Required.'); ok = false; }
      else if (!dob) { err('date_of_birth', 'Please enter your date of birth as MM/DD/YYYY.'); ok = false; } else err('date_of_birth', ''); }
    /* ZIP: only on pages that ask for it (Go Referral requires it). */
    if (on('zip_code')) { if (!val('zip_code')) { err('zip_code', 'Required.'); ok = false; }
      else if (!/^\d{5}$/.test(val('zip_code'))) { err('zip_code', 'Please enter a 5-digit ZIP code.'); ok = false; } else err('zip_code', ''); }
    if (!ok) { push('lead_submit_error', { reason: 'validation' }); var bad = form.querySelector('[aria-invalid="true"]'); if (bad) bad.focus(); return; }
    var nf = result === 'NOT_A_FIT', now = new Date().toISOString(), disc = $('disclosure').textContent.replace(/\s+/g, ' ').trim();
    var answers = {}; for (var k in Ans) answers[k] = Ans[k]; answers.web_outcome = result;
    var tf = form.querySelector('[name="xxTrustedFormCertUrl"]');
    var payload = {
      schema: 'btl.intake.web/v1', submission_id: sid(K.campaign_id), tenant_id: K.tenant_id, domain_id: K.domain_id || 'btl', campaign_id: K.campaign_id,
      page_id: K.page_id, door: 'quiz', request_type: nf ? 'quiz_not_qualified' : 'quiz_submission', submitted_at: now,
      contact: { full_name: first + ' ' + last, first_name: first, last_name: last, email: val('email'), phone_e164: e164(val('phone')), state: Ans.state || null },
      screening: { web_outcome: result, criteria_version: K.criteria_version, answers: answers },
      routing: { route: nf ? 'hold' : 'firm_review', transfer_window: 'n/a' },
      consent: { version: K.consent_version, captured_at: now, text: disc, method: 'clickwrap_submit',
        calls: { granted: true, text: disc, version: K.consent_version + '-calls', method: 'clickwrap_submit', captured_at: now },
        sms: { granted: true, text: disc, version: K.consent_version + '-sms', method: 'clickwrap_submit', captured_at: now } },
      trustedform_cert_url: tf && tf.value ? tf.value : null,
      page_url: location.origin + location.pathname, callback: { window: '', label: '' },
      attribution: attribution(), test: { synthetic: isTest }
    };
    if (S) payload.attribution.form_on = C.page_id; /* the firm form was filled on the check page itself */
    if (dob) payload.contact.date_of_birth = dob; /* pages without the field send the same payload as before */
    if (on('zip_code')) payload.contact.zip_code = val('zip_code');
    if (K.capture_ip && clientIp) payload.client = { ip_address: clientIp }; /* buyers such as Go Referral require the submitter's IP */
    if (K.capture_ua) payload.client = Object.assign(payload.client || {}, { user_agent: navigator.userAgent.slice(0, 400) }); /* same reason, only on pages that turn it on */
    pending = true; var btn = $('submitBtn'); btn.disabled = true; push('lead_submit_attempt');
    fetch(C.endpoint, { method: 'POST', body: new URLSearchParams({ payload: JSON.stringify(payload), submission_id: payload.submission_id }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j || !j.receipt_id) throw new Error('bad'); return j; }); })
      .then(function (j) {
        done = true; push('lead_submit_success', { result: result });
        /* kind: 'lead' (QUALIFIED) is the only kind that fires the conversion; 'review' (FIRM_REVIEW) is stored and
           routed for firm review without a conversion. A 'duplicate' answer still counts as real: if the first response
           was lost, the retry is the only chance to fire, and the thank-you page fires each receipt at most once per
           browser (event_id = lead_id lets the platforms dedupe across browsers). */
        try { sessionStorage.setItem('btl_ty', JSON.stringify({ campaign_id: K.campaign_id,
          kind: nf ? 'not_qualified' : result === 'FIRM_REVIEW' ? 'review' : 'lead',
          receipt: j.receipt_id, real: !isTest && j.mode !== 'test', at: Date.now() })); } catch (e) {}
        location.assign(K.thank_you + (isTest ? '?test=1' : ''));
      })
      .catch(function () {
        pending = false; btn.disabled = false; push('lead_submit_error', { reason: 'network' });
        st.className = 'status err'; st.textContent = 'Something went wrong sending your details. Please try again.';
      });
  });

  /* staging / preview: no Tag Manager, so load TrustedForm directly */
  /* DIHAC: Tag Manager does not load TrustedForm, so C.trustedform_direct loads it on production too. */
  var offProd = location.hostname !== (C.prod_host || 'besttortlawyers.com');
  if (offProd) { var p = $('previewFlag'); if (p) p.hidden = false; }
  if (offProd || C.trustedform_direct) {
    var s = document.createElement('script'); s.async = true;
    s.src = 'https://api.trustedform.com/trustedform.js?field=xxTrustedFormCertUrl&use_tagged_consent=true&l=' + Date.now() + Math.random();
    document.head.appendChild(s);
  }
  render(false);
})();
