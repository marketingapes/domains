// Shared logic for /pilot/ (order form) and /pilot/start/ (campaign setup after payment).
// No personal data is ever placed in a URL. The only thing a link carries is the order reference.
(function () {
  'use strict';
  var CFG = window.LFMA_PILOT || {};
  var INTUIT = /^https:\/\/([a-z0-9-]+\.)*(intuit\.com|quickbooks\.com)\//;
  var MAKE = /^https:\/\/hook\.us2\.make\.com\/[a-z0-9]{16,64}$/;
  var REF = /^LFP-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var ATTR = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'ttclid', 'sid'];

  function ok(url, re) { return typeof url === 'string' && re.test(url); }
  var live = {
    order: ok(CFG.orderUrl, MAKE) && ok(CFG.checkoutUrl, INTUIT),
    onboarding: ok(CFG.onboardingUrl, MAKE)
  };
  function $(id) { return document.getElementById(id); }
  function track(event, extra) {
    window.dataLayer = window.dataLayer || [];
    var row = { event: event, campaign_id: CFG.campaign, page_version: CFG.version };
    for (var k in extra || {}) row[k] = extra[k];
    window.dataLayer.push(row);
  }
  function attribution() {
    var out = {};
    var q = new URLSearchParams(location.search);
    ATTR.forEach(function (k) { var v = q.get(k); if (v) out[k] = v.slice(0, 300); });
    try {
      var saved = JSON.parse(sessionStorage.getItem('lfp_attr') || '{}');
      for (var k in saved) if (!out[k]) out[k] = saved[k];
      sessionStorage.setItem('lfp_attr', JSON.stringify(out));
    } catch (e) { /* storage blocked: use this page's values only */ }
    return out;
  }
  function fields(form) {
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = String(v).trim().slice(0, k === 'notes' || k === 'criteria' || k === 'turn_downs' ? 4000 : 400); });
    return data;
  }
  function show(el, kind, html) {
    el.className = 'note' + (kind ? ' ' + kind : '');
    el.innerHTML = '<span>' + html + '</span>';
    el.hidden = false;
  }
  function post(url, payload) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' } /* simple request: no CORS preflight */, body: JSON.stringify(payload) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return true; });
  }
  function setStep(n) {
    document.querySelectorAll('.steps').forEach(function (list) {
      list.querySelectorAll('li').forEach(function (li, i) {
        li.className = i + 1 < n ? 'done' : i + 1 === n ? 'on' : '';
      });
    });
  }
  var attr = attribution();
  track('ee_page_view');

  // ---------- /pilot/ : order form, then QuickBooks ----------
  var order = $('orderForm');
  if (order) {
    var state = $('orderState'), pay = $('payStep'), payBtn = $('payBtn'), sent = false, started = false;
    if (!live.order) show($('previewNote'), '', '<b>Preview. Online checkout is not open yet.</b> You can fill in the form to see each step. Nothing is sent and no payment can be taken.');
    order.addEventListener('focusin', function () { if (!started) { started = true; track('ee_form_start'); } });
    order.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sent) return;
      if (!order.reportValidity()) return;
      var data = fields(order);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { show(state, 'err', 'Please check the email address.'); return; }
      var ref = 'LFP-' + crypto.randomUUID();
      var payload = {
        event: 'pilot.order_submitted', reference_id: ref, campaign_id: CFG.campaign, page_version: CFG.version,
        price_usd: CFG.priceUsd, submitted_at: new Date().toISOString(), source_url: location.origin + location.pathname,
        attribution: attr, order: data
      };
      track('ee_lead_submit_attempt');
      var btn = $('orderBtn');
      btn.disabled = true;
      function next() {
        sent = true;
        try { sessionStorage.setItem('lfp_ref', ref); } catch (err) { /* fine */ }
        order.querySelectorAll('input,select,textarea').forEach(function (i) { i.disabled = true; });
        btn.hidden = true;
        $('payRef').textContent = ref;
        $('payEmail').textContent = data.email;
        pay.hidden = false;
        setStep(2);
        if (live.order) {
          payBtn.href = CFG.checkoutUrl;
          payBtn.rel = 'noopener';
          payBtn.removeAttribute('aria-disabled');
          show(state, 'ok', '<b>Got it.</b> Your details are saved. One step left: the payment.');
        } else {
          $('previewNext').hidden = false;
          show(state, '', '<b>Preview only.</b> Nothing was sent. On the live page your details are saved here and the button below opens QuickBooks.');
        }
        pay.scrollIntoView({ block: 'center' });
        track('ee_lead_submit_success', { preview: !live.order });
      }
      if (!live.order) { next(); return; }
      post(CFG.orderUrl, payload).then(next).catch(function () {
        btn.disabled = false;
        track('ee_lead_submit_error');
        show(state, 'err', 'That did not go through, and you have not been charged. Try again, or email <a href="mailto:kyleg@marketingapes.com?subject=LFMA%20pilot">kyleg@marketingapes.com</a>.');
      });
    });
    payBtn.addEventListener('click', function (e) {
      if (!live.order) { e.preventDefault(); return; }
      track('ee_checkout_click');
    });
  }

  // ---------- /pilot/start/ : campaign setup after payment ----------
  var setup = $('setupForm');
  if (setup) {
    var sState = $('setupState'), done = false;
    var token = new URLSearchParams(location.search).get('t') || '';
    var valid = REF.test(token);
    // Keep the reference out of browser history, referrers and analytics once it has been read.
    if (token && history.replaceState) history.replaceState(null, '', location.pathname);
    if (!live.onboarding) {
      show($('previewNote'), '', '<b>Preview. This is what a firm sees after paying.</b> Nothing is sent from this page yet.');
    } else if (!valid) {
      setup.hidden = true;
      show($('previewNote'), 'err', 'This page opens from the link in your welcome email. If you paid and cannot find it, email <a href="mailto:kyleg@marketingapes.com?subject=LFMA%20pilot%20setup">kyleg@marketingapes.com</a>.');
    }
    if (valid) $('setupRef').textContent = token;
    setup.addEventListener('submit', function (e) {
      e.preventDefault();
      if (done || !setup.reportValidity()) return;
      var payload = {
        event: 'pilot.onboarding_submitted', reference_id: valid ? token : null, campaign_id: CFG.campaign,
        page_version: CFG.version, submitted_at: new Date().toISOString(), setup: fields(setup)
      };
      var btn = $('setupBtn');
      btn.disabled = true;
      function finish() {
        done = true;
        setup.hidden = true;
        $('setupDone').hidden = false;
        setStep(4);
        $('setupDone').scrollIntoView({ block: 'center' });
        track('ee_onboarding_submit_success', { preview: !live.onboarding });
      }
      if (!live.onboarding) { finish(); return; }
      post(CFG.onboardingUrl, payload).then(finish).catch(function () {
        btn.disabled = false;
        show(sState, 'err', 'That did not save. Try again, or reply to your welcome email with the answers.');
      });
    });
  }
})();
