/* BTL-SSDI-001 intake (shared by the form, the quiz and the Sofia callback panel).
   Mirrors the role of /paraquat/intake.js:
   - renders per-channel consent checkboxes (NEVER prechecked) into #consentBox, or a click-to-agree
     disclosure under the button when #consentBox has data-consent="clickwrap"
   - pushes only non-identifying events to dataLayer (page_id, campaign_id, tenant_id; generate_lead adds the receipt id) —
     names, phone numbers, emails, states and answers are NEVER pushed
   - builds the lead payload and "delivers" it

   Delivery: each page sets window.EE_INTAKE_ENDPOINT (the campaign-kit intake, Make 6777650) before this
   script. The wire contract is btl.intake.web/v1, form-encoded (payload=<json>&submission_id=<uuid>) so Make
   receives it without a CORS preflight. Success shows only when the webhook answers 2xx with
   {status: received|duplicate, receipt_id}; the intake stores the lead before it answers.
   The submission_id survives retries (sessionStorage), so a resend dedupes to the same receipt.
   ?test=1 on the URL marks the lead synthetic: stored as lead.test, never emailed or dialed.
   With no endpoint set, nothing leaves the browser (payload kept in sessionStorage 'ee_ssdi_last_lead').

   TrustedForm: window.EE_TRUSTEDFORM = true loads the script; its cert URL joins the payload. */
(function () {
  'use strict';
  var CAMPAIGN = 'BTL-SSDI-001';
  var TENANT = 'btl'; /* the buyer's firm is never named on the site */
  var form = document.getElementById('leadForm');
  if (!form) return;
  var pageId = form.getAttribute('data-page-id') || 'btl-ssdi-unknown';
  var synthetic = !window.EE_INTAKE_ENDPOINT;
  var isTest = /(?:^|[?&])test=1(?:&|$)/.test(location.search);
  var SK = 'ee_sub_' + pageId;
  function sid() {
    try { var v = sessionStorage.getItem(SK); if (v) return v; } catch (e) {}
    var u = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
    try { sessionStorage.setItem(SK, u); } catch (e) {}
    return u;
  }
  function e164(raw) { var d = raw.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? '+1' + d : ''; }

  window.dataLayer = window.dataLayer || [];
  function push(evt, extra) {
    var o = { event: evt, page_id: pageId, campaign_id: CAMPAIGN, tenant_id: TENANT };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    window.dataLayer.push(o);
  }
  push('ee_page_view');

  /* ---- consent (per-channel, never prechecked) ---- */
  var box = document.getElementById('consentBox');
  /* data-consent="clickwrap": consent is given by tapping the submit button, with the disclosure printed right under it.
     The disclosure names the button, so the button text and this text must match. */
  var clickwrap = !!(box && box.getAttribute('data-consent') === 'clickwrap');
  if (box && clickwrap) {
    var btnLabel = (box.getAttribute('data-button') || 'Submit');
    var parties = box.getAttribute('data-parties') || 'Best Tort Lawyers, including Sofia, its AI voice assistant, and a participating law firm';
    box.innerHTML = '<p>By tapping \u201c' + btnLabel + ',\u201d you agree that ' + parties + ' may call you at the number above about your disability inquiry, including with automated technology and artificial or prerecorded voice. Calls are recorded. Consent is not a condition of any purchase or service. See our <a href="/privacy-policy/">Privacy Policy</a> and <a href="/terms-and-conditions/">Terms</a>.</p>';
  } else if (box) {
    box.innerHTML =
      '<span class="c-title">How may we contact you? Boxes start unchecked.</span>' +
      '<label><input type="checkbox" id="consent_calls" name="consent_calls" value="yes"><span><b>Calls (required).</b> I agree that Best Tort Lawyers, including Sofia, its AI voice assistant, and a participating law firm may call me at the number I provided about my disability inquiry, including with automated technology and artificial or prerecorded voice. Calls are recorded. Consent is not a condition of any purchase or service.</span></label>' +
      '<label><input type="checkbox" id="consent_sms" name="consent_sms" value="yes"><span><b>Text messages.</b> I agree to receive text messages about my inquiry at the number I provided. Message and data rates may apply. Reply STOP to end.</span></label>';
  }

  /* ---- best time to call (inside the team's hours: weekdays 9:30–6 Eastern) ---- */
  var TIMES = [['asap', 'As soon as possible'], ['morning', 'Weekday morning (9:30 to noon Eastern)'], ['midday', 'Weekday midday (noon to 3 Eastern)'], ['afternoon', 'Weekday afternoon (3 to 6 Eastern)']];
  if (box && !document.getElementById('best_time')) {
    var bt = document.createElement('div'); bt.className = 'field';
    bt.innerHTML = '<label for="best_time">Best time for a call</label><select id="best_time" name="best_time">' +
      TIMES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') +
      '</select><span class="why">The team takes calls Monday to Friday, 9:30 to 6 Eastern. We never call before 9 AM your time.</span>';
    box.parentNode.insertBefore(bt, box);
  }
  function bestTime() { var v = val('best_time') || 'asap'; for (var i = 0; i < TIMES.length; i++) if (TIMES[i][0] === v) return TIMES[i]; return TIMES[0]; }

  /* ---- TrustedForm ---- */
  if (window.EE_TRUSTEDFORM) {
    (function () {
      var tf = document.createElement('script'); tf.type = 'text/javascript'; tf.async = true;
      tf.src = 'https://api.trustedform.com/trustedform.js?field=xxTrustedFormCertUrl&ping_field=xxTrustedFormPingUrl&l=' + Date.now() + Math.random();
      var s = document.getElementsByTagName('script')[0]; s.parentNode.insertBefore(tf, s);
    })();
  }

  var started = false;
  form.addEventListener('input', function () { if (!started) { started = true; push('ee_form_start'); } }, true);

  /* Ad click IDs and UTMs from the landing URL, kept for attribution and the buyer's posting. */
  function tracking() {
    var q = new URLSearchParams(location.search), o = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ttclid'].forEach(function (k) { var v = q.get(k); if (v) o[k] = v.slice(0, 250); });
    /* Also the click IDs and browser IDs /assets/ee-click.js already keeps in its first-party cookie and localStorage
       (gbraid, wbraid, msclkid, _fbp as fbp, _fbc as fbc, the visitor id ee_id). Additive only: the URL values above win. */
    try {
      var ee = window.eeClick && typeof window.eeClick.fields === 'function' ? window.eeClick.fields() : {};
      ['gbraid', 'wbraid', 'msclkid', 'fbp', 'fbc', 'ee_id'].forEach(function (k) { if (ee[k] && !o[k]) o[k] = String(ee[k]).slice(0, 250); });
    } catch (e) {}
    return o;
  }
  function fieldErr(id, msg) { var e = document.getElementById(id + '-e'); if (e) e.textContent = msg || ''; }
  function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var status = document.getElementById('formStatus');
    var btn = document.getElementById('submitBtn');
    var ok = true;
    ['full_name', 'phone'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.hasAttribute('required') && !val(id)) { fieldErr(id, 'Required.'); ok = false; } else fieldErr(id, '');
    });
    var nameParts = val('full_name').split(/\s+/);
    if (document.getElementById('email')) {
      if (val('full_name') && nameParts.length < 2) { fieldErr('full_name', 'Please enter your first and last name.'); ok = false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) { fieldErr('email', 'Please enter a valid email.'); ok = false; }
    }
    var phone = val('phone').replace(/\D/g, '');
    if (phone && phone.length < 10) { fieldErr('phone', 'Please enter a valid phone number.'); ok = false; }
    var callsBox = document.getElementById('consent_calls');
    if (phone && callsBox && !callsBox.checked) {
      if (status) { status.className = 'status err'; status.textContent = 'Please check the “Calls” box so Sofia can call the number you provided.'; }
      ok = false;
    }
    if (!ok) { push('ee_lead_submit_error', { reason: 'validation' }); return; }

    var scorer = window.BTL_SSDI || window.BTL_SSDI_QUIZ;
    var answers = scorer ? scorer.answers() : {};
    var R = window.SSDI_RULES, now = new Date();
    var full = val('full_name'), parts = full.split(/\s+/);
    var consentText = clickwrap ? box.textContent.trim() : ((document.querySelector('#consentBox label') || {}).textContent || '');
    var tfEl = form.querySelector('[name="xxTrustedFormCertUrl"]');
    var payload = {
      schema: 'btl.intake.web/v1', submission_id: sid(),
      tenant_id: TENANT, domain_id: 'btl', campaign_id: CAMPAIGN, page_id: pageId,
      door: form.getAttribute('data-kind') || 'form',
      request_type: answers.web_outcome ? 'screened_inquiry' : 'callback_request',
      submitted_at: now.toISOString(),
      contact: { full_name: full, first_name: parts[0] || '', last_name: parts.slice(1).join(' '), phone_e164: e164(val('phone')), email: val('email') || null, state: val('state') || answers.state || null },
      screening: { web_outcome: answers.web_outcome || null, criteria_version: answers.criteria_version || (R && R.version) || null, answers: answers },
      /* callback = Sofia screens on the call; the web outcome only exists for the form and quiz */
      routing: { route: answers.web_outcome && R ? R.route(answers.web_outcome) : 'sofia_screen', transfer_window: R && R.inHours(now) ? 'open' : 'closed' },
      consent: {
        version: clickwrap ? (box.getAttribute('data-version') || 'btl-ssdi-001-consent-clickwrap-2026-10-28') : 'btl-ssdi-001-consent-2026-10-27', captured_at: now.toISOString(), text: consentText,
        method: clickwrap ? 'clickwrap_submit' : 'checkbox',
        calls: { granted: clickwrap || !!(callsBox && callsBox.checked) },
        sms: { granted: !!(document.getElementById('consent_sms') || {}).checked }
      },
      trustedform_cert_url: tfEl && tfEl.value ? tfEl.value : null,
      page_url: location.origin + location.pathname,
      callback: { window: bestTime()[0], label: bestTime()[1] },
      attribution: tracking(),
      test: { synthetic: isTest }
    };

    push('ee_lead_submit_attempt');
    if (btn) { btn.disabled = true; }
    if (status) { status.className = 'status'; status.textContent = 'Checking…'; }

    /* After a submit every door gets the same thank-you: when Sofia will call. */
    function thanks() {
      if (document.getElementById('email')) return 'Thank you. The intake team will call you.';
      var t = bestTime();
      if (t[0] !== 'asap') return 'Thank you. Sofia will call you at the time you picked: ' + t[1].charAt(0).toLowerCase() + t[1].slice(1) + '.';
      return window.SSDI_RULES && window.SSDI_RULES.inHours()
        ? 'Thank you. Sofia will call you in the next few minutes.'
        : 'Thank you. Sofia will call you during business hours (' + (window.SSDI_RULES ? window.SSDI_RULES.hours.label : 'Monday–Friday') + ').';
    }
    function succeed(j) {
      if (btn) { btn.disabled = false; }
      push('ee_lead_submit_success');
      /* Since 2026-11-18 every saved request goes to /ssdi/thank-you/, and the Lead conversion fires there, once, for a
         real first-time lead (never a test (?test=1 / test mode) or a duplicate). Only the kind, the receipt and the
         conv flag go along, in sessionStorage; never contact or screening data. */
      var conversion = !!(j && !isTest && j.mode !== 'test' && j.status !== 'duplicate');
      form.dispatchEvent(new CustomEvent('ee:lead-saved', { detail: { message: thanks(), bestTime: bestTime() } }));
      if (synthetic) {
        try { sessionStorage.setItem('ee_ssdi_last_lead', JSON.stringify(payload)); } catch (e) {}
        var flag = document.getElementById('previewFlag'); if (flag) flag.hidden = false;
        if (status) {
          status.className = 'status ok';
          status.textContent = thanks() + ' ' +
            'Preview: this was a test, nothing was sent.';
        }
      } else if (status) {
        status.className = 'status ok';
        status.textContent = thanks();
      }
      try {
        sessionStorage.setItem('ee_ssdi_thanks', JSON.stringify({ kind: 'request',
          receipt: j && j.receipt_id ? String(j.receipt_id).slice(0, 40) : null, real: conversion, conv: conversion, at: Date.now() }));
      } catch (e) {}
      setTimeout(function () { location.assign('/ssdi/thank-you/' + (isTest || synthetic ? '?test=1' : '')); }, 400);
    }
    function fail() {
      if (btn) { btn.disabled = false; }
      push('ee_lead_submit_error', { reason: 'delivery' });
      if (status) { status.className = 'status err'; status.textContent = 'Something went wrong sending your inquiry. Please try again in a moment.'; }
    }

    if (synthetic) { setTimeout(succeed, 500); return; }
    fetch(window.EE_INTAKE_ENDPOINT, {
      method: 'POST', body: new URLSearchParams({ payload: JSON.stringify(payload), submission_id: payload.submission_id })
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok || !j || !j.receipt_id || ['received', 'accepted', 'duplicate'].indexOf(j.status) < 0) throw Error('no receipt');
        try { sessionStorage.removeItem(SK); sessionStorage.setItem('ee_ssdi_last_receipt', j.receipt_id); } catch (e) {}
        succeed(j);
      });
    }).catch(fail);
  });
})();
