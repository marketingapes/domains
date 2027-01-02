/* LFMA offer pages: the booking form. Same hook and field names as the homepage form
   (name, firm, email, phone, message, source), so the Make scenario emails Kyle the same way.
   Reads window.OFFER_CONFIG from config.js. endpoint null = preview, nothing is sent. */
(function () {
  'use strict';
  // The shared Google Ads tag also carries BestTortLawyers.com's GA4. Keep these visits out of BTL's numbers.
  window['ga-disable-G-CTY3Z0DZ5K'] = true;
  var C = window.OFFER_CONFIG || {};
  var fired = {};
  function track(ev, extra) {
    if (fired[ev]) return; fired[ev] = true;
    try { var o = { event: ev, page_id: C.pageId, campaign_id: C.campaignId, offer: C.offer }; for (var k in (extra || {})) o[k] = extra[k]; (window.dataLayer = window.dataLayer || []).push(o); } catch (x) {}
  }
  track('ee_page_view');

  // Lead counting. GA4 (LFMA stream) and Google Ads (LFMA lead conversion) get one lead each, only after a
  // real send. The Google tag loads once /assets/human-gate.js sees a person (email scanners never act like one), so
  // the ad click is remembered for people and scanners load nothing. It sends no page view: Tag Manager does that.
  var L = { ga: C.ga4Id || (C.tenant === 'lfma' ? 'G-RQ8EWFTVSW' : ''),
            ads: C.adsSendTo || (C.tenant === 'lfma' ? 'AW-927549150/9cCMCMnJ1cwdEN6NpboD' : '') };
  var GATE = window.EE_HUMAN || null;
  // With Tag Manager on the page (the human gate loads it), Tag Manager's Google tag owns LFMA's GA4 and sends the
  // page_view through the server container. A second config of the same GA4 id here would win the race and silence it,
  // so this file then configures Google Ads only. GA4 events below still go out once: Tag Manager's Google tag picks up
  // gtag('event', ..., { send_to: G-... }) from the dataLayer and sends it through the server. (It does not forward the
  // plain dataLayer generate_lead to GA4, only to Facebook and TikTok.)
  var VIA_GTM = !!(GATE && document.querySelector('script[data-gtm]'));
  var GA_HERE = L.ga && !VIA_GTM;
  function withTags(fn) {
    if (GATE) GATE.onOpen(function () { try { fn(); } catch (x) {} });
  }
  if (C.endpoint && (GA_HERE || L.ads)) withTags(function () {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    var gs = document.createElement('script'); gs.async = true;
    gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_HERE ? L.ga : L.ads.split('/')[0]);
    document.head.appendChild(gs);
    window.gtag('js', new Date());
    if (GA_HERE) window.gtag('config', L.ga, { send_page_view: false });
    if (L.ads) window.gtag('config', L.ads.split('/')[0]);
  });
  function countLead(eventId) {
    if (GATE) GATE.open('form_submit');
    withTags(function () {
      if (L.ga) window.gtag('event', 'generate_lead', { send_to: L.ga, form_id: 'lfma_offer_book', offer: C.offer, page_id: C.pageId, event_id: eventId });
      if (L.ads) window.gtag('event', 'conversion', { send_to: L.ads, transaction_id: eventId });
    });
    // Meta Lead and TikTok Lead fire through Tag Manager on the dataLayer generate_lead, so they are not sent here.
  }
  var UTM = (function () { try { var p = new URLSearchParams(location.search), out = [];
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (k) { var v = (p.get(k) || '').replace(/[^\w.\-]/g, '').slice(0, 60); if (v) out.push(k.slice(4) + '=' + v); });
    return out.join(', '); } catch (x) { return ''; } })();

  // Real-person signal (dataLayer human_verified, then Tag Manager's page_view) lives in /assets/human-gate.js.

  document.querySelectorAll('video[data-track]').forEach(function (v) {
    var name = v.getAttribute('data-track');
    v.addEventListener('play', function () {
      track('ee_video_play', { video: name });
      withTags(function () { if (L.ga) window.gtag('event', 'video_start', { send_to: L.ga, video_title: name, page_id: C.pageId }); });
    });
    v.addEventListener('ended', function () {
      track('ee_video_complete', { video: name });
      withTags(function () { if (L.ga) window.gtag('event', 'video_complete', { send_to: L.ga, video_title: name, page_id: C.pageId }); });
    });
  });

  document.querySelectorAll('[data-pay]').forEach(function (a) {
    if (C.checkoutEnabled && C.checkoutUrl) { a.href = C.checkoutUrl; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', function () { track('ee_checkout_click'); }); }
    else a.remove();
  });
  document.querySelectorAll('[data-book]').forEach(function (a) {
    if (C.bookingUrl) { a.href = C.bookingUrl; a.target = '_blank'; a.rel = 'noopener'; }
    a.addEventListener('click', function () { track('ee_cta_click'); });
  });
  // Time pickers that stay current: [data-roll="slots"] lists the next open weekday mornings and afternoons
  // (Pacific); options with data-date="YYYY-MM-DD" drop off once that day has passed.
  (function () {
    var fmt = function (d, o) { return new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: 'America/Los_Angeles' }, o)).format(d); };
    var now = new Date(), todayKey = fmt(now, { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2');
    var hourPT = +fmt(now, { hour: 'numeric', hour12: false }) % 24;
    document.querySelectorAll('select[data-roll="slots"]').forEach(function (sel) {
      var keep = sel.options[0], out = [], d = new Date(now.getTime()), guard = 0, days = 0;
      while (days < 4 && guard++ < 14) {
        var wd = fmt(d, { weekday: 'short' });
        if (wd !== 'Sat' && wd !== 'Sun') {
          var label = fmt(d, { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', ''), isToday = guard === 1;
          if (!isToday || hourPT < 10) out.push((isToday ? 'Today, ' : '') + label + ', morning');
          if (!isToday || hourPT < 15) out.push((isToday ? 'Today, ' : '') + label + ', afternoon');
          days++;
        }
        d = new Date(d.getTime() + 864e5);
      }
      sel.innerHTML = ''; sel.appendChild(keep);
      out.forEach(function (t) { var o = document.createElement('option'); o.textContent = t; sel.appendChild(o); });
    });
    document.querySelectorAll('option[data-date]').forEach(function (o) { if (o.getAttribute('data-date') < todayKey) o.remove(); });
  })();
  document.querySelectorAll('[data-call]').forEach(function (a) { a.addEventListener('click', function () { track('ee_call_click'); }); });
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
    // A send is something only a person does: start the tags now, so Tag Manager is up before generate_lead.
    if (GATE) GATE.open('form_submit');
    var err = document.getElementById('formErr'), res = document.getElementById('result'), title = document.getElementById('resultTitle'), note = document.getElementById('saveNote'), btn = form.querySelector('button[type=submit]');
    var probs = [];
    if (!g('name')) probs.push('Add your name.');
    if (form.elements.firm && !g('firm')) probs.push('Add your firm name.');
    // Every form here promises a text, so a 10-digit US mobile is required wherever the form has the field.
    if (form.elements.phone) { var digits = g('phone').replace(/\D/g, ''); if (digits.length === 11 && digits.charAt(0) === '1') digits = digits.slice(1); if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) probs.push('Add a 10-digit mobile number so I can text you.'); }
    if (form.elements.request && !g('request')) probs.push(form.elements.request.tagName === 'SELECT' ? 'Pick a plan.' : 'Tell me what you want help with.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g('email'))) probs.push('Add a work email so I can reply.');
    if (form.elements.best_time && !g('best_time')) probs.push('Pick a time that works.');
    if (form.elements.wants && !g('wants')) probs.push('Pick what you want after the build.');
    err.textContent = probs.join(' ');
    if (probs.length) return;
    var msg = (C.messageLabel || 'OFFER CALL REQUEST') + (g('request') ? ' | Wants help with: ' + g('request') : '') + ' | Best time: ' + (g('best_time') || 'not given') + ' | Case type: ' + (g('case_type') || 'not given') + (g('wants') ? ' | After the build: ' + g('wants') : '') + (g('calc') ? ' | Their numbers: ' + g('calc') : '') + (UTM ? ' | Came from: ' + UTM : '');
    var body = new URLSearchParams({ name: g('name'), firm: g('firm'), email: g('email'), phone: g('phone'), message: msg, source: C.source, submitted_at: new Date().toISOString() });
    var eventId = 'lfma-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    body.set('event_id', eventId);
    body.set('campaign', C.campaignId || '');
    if (UTM) body.set('utm', UTM);
    // Extra fields a page marks with data-extra (for example website, state) go to the hook by name, and so does case type.
    form.querySelectorAll('[data-extra]').forEach(function (el) { if (el.name) body.set(el.name, String(el.value || '').trim().slice(0, 200)); });
    if (g('case_type')) body.set('case_type', g('case_type'));
    if (g('request')) body.set('request', g('request'));
    var first = g('name').split(/\s+/)[0];
    res.hidden = false; title.textContent = 'Sending…'; note.textContent = 'Sending your answers to Kyle.';
    sending = true; btn.disabled = true;
    var send = C.endpoint ? fetch(C.endpoint, { method: 'POST', body: body }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); }) : Promise.resolve('preview');
    send.then(function (v) {
      title.textContent = form.elements.request ? 'Got it, ' + first + '. I\'ll text you the link.' : 'Got it, ' + first + '. I\'ll text you to confirm a time.';
      note.textContent = v === 'preview' ? 'Preview page: nothing was sent.' : 'Your answers went to Kyle by email. Nothing is charged.';
      if (v !== 'preview') { track('generate_lead', { form_id: 'lfma_offer_book', offer: C.offer, event_id: eventId }); countLead(eventId); }
    }).catch(function () {
      title.textContent = 'Not sent yet';
      note.textContent = 'Something went wrong. Please press the button again.';
    }).then(function () { sending = false; btn.disabled = false; res.focus(); });
  });
})();
