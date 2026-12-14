/* LFMA offer pages: the booking form. Same hook and field names as the homepage form
   (name, firm, email, phone, message, source), so the Make scenario emails Kyle the same way.
   Reads window.OFFER_CONFIG from config.js. endpoint null = preview, nothing is sent. */
(function () {
  'use strict';
  var C = window.OFFER_CONFIG || {};
  var fired = {};
  function track(ev, extra) {
    if (fired[ev]) return; fired[ev] = true;
    try { var o = { event: ev, page_id: C.pageId, campaign_id: C.campaignId, offer: C.offer }; for (var k in (extra || {})) o[k] = extra[k]; (window.dataLayer = window.dataLayer || []).push(o); } catch (x) {}
  }
  track('ee_page_view');
  var UTM = (function () { try { var p = new URLSearchParams(location.search), out = [];
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (k) { var v = (p.get(k) || '').replace(/[^\w.\-]/g, '').slice(0, 60); if (v) out.push(k.slice(4) + '=' + v); });
    return out.join(', '); } catch (x) { return ''; } })();

  document.querySelectorAll('[data-pay]').forEach(function (a) {
    if (C.checkoutEnabled && C.checkoutUrl) { a.href = C.checkoutUrl; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', function () { track('ee_checkout_click'); }); }
    else a.remove();
  });
  document.querySelectorAll('[data-book]').forEach(function (a) {
    if (C.bookingUrl) { a.href = C.bookingUrl; a.target = '_blank'; a.rel = 'noopener'; }
    a.addEventListener('click', function () { track('ee_cta_click'); });
  });
  var priceEl = document.querySelector('[data-price]');
  if (priceEl) { if (C.price) priceEl.textContent = C.price; else priceEl.closest('[data-price-wrap]').remove(); }

  var form = document.getElementById('book');
  if (!form) return;
  var g = function (n) { var el = form.elements[n]; return el ? String(el.value || '').trim() : ''; };
  form.addEventListener('focusin', function () { track('ee_form_start'); });
  var sending = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var err = document.getElementById('formErr'), res = document.getElementById('result'), title = document.getElementById('resultTitle'), note = document.getElementById('saveNote'), btn = form.querySelector('button[type=submit]');
    var probs = [];
    if (!g('name')) probs.push('Add your name.');
    if (!g('firm')) probs.push('Add your firm name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g('email'))) probs.push('Add a work email so I can reply.');
    if (form.elements.best_time && !g('best_time')) probs.push('Pick a time that works.');
    if (form.elements.wants && !g('wants')) probs.push('Pick what you want after the build.');
    err.textContent = probs.join(' ');
    if (probs.length) return;
    var msg = (C.messageLabel || 'OFFER CALL REQUEST') + ' | Best time: ' + (g('best_time') || 'not given') + ' | Case type: ' + (g('case_type') || 'not given') + (g('wants') ? ' | After the build: ' + g('wants') : '') + (g('calc') ? ' | Their numbers: ' + g('calc') : '') + (UTM ? ' | Came from: ' + UTM : '');
    var body = new URLSearchParams({ name: g('name'), firm: g('firm'), email: g('email'), phone: g('phone'), message: msg, source: C.source, submitted_at: new Date().toISOString() });
    body.set('campaign', C.campaignId || '');
    if (UTM) body.set('utm', UTM);
    var first = g('name').split(/\s+/)[0];
    res.hidden = false; title.textContent = 'Sending…'; note.textContent = 'Sending your answers to Kyle.';
    sending = true; btn.disabled = true;
    var send = C.endpoint ? fetch(C.endpoint, { method: 'POST', body: body }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); }) : Promise.resolve('preview');
    send.then(function (v) {
      title.textContent = 'Got it, ' + first + '. I\'ll text you to confirm a time.';
      note.textContent = v === 'preview' ? 'Preview page: nothing was sent.' : 'Your answers went to Kyle by email. Nothing is charged.';
      if (v !== 'preview') track('generate_lead', { form_id: 'lfma_offer_book', offer: C.offer });
    }).catch(function () {
      title.textContent = 'Not sent yet';
      note.textContent = 'Something went wrong. Please press the button again.';
    }).then(function () { sending = false; btn.disabled = false; res.focus(); });
  });
})();
