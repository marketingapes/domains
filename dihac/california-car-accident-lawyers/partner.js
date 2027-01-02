/* California Car Accident campaign: the one file that opens this page to the public.
   Everything the partner has to give us sits here; the three pages (check, thank-you, not-a-match) read from it.
   Kyle 2026-12-22 ("testing or not we have to see track", "remove testing"): on doihaveaclaim.ai the page is out of test mode.
   Visits and steps are recorded, entries are really saved and Kyle is emailed. People are held with us until handover_on is true.
   TEST MODE stays on every other host and on the private test link (#try=<key>): it says it is a test and the browser is barred
   from sending anything but that link's own marked entry. One marked entry on the open page: add ?test=1 (never a conversion).
   Never put API keys, webhook secrets or the partner's transfer number in this file: it is public. */
(function (w) {
  var P = {
    campaign_id: 'DIHAC-CA-CAR-001',
    /* 1. Who receives the person's details, exactly as it reads in the consent (the partner's email, 2026-12-28: "1800theLaw2 and your brand name"). */
    partner_name: '1800theLaw2',
    partner_short: 'Auto Relief Assistance',
    /* 2. California attorney named in the advertising line, and the city, as the partner's page gives them. */
    responsible_firm: 'David F Makkabi',
    responsible_city: 'Beverly Hills',
    /* 3. The partner's own disclaimer. Their words, in their order. {firm} and {city} come from 2.
       One change so it stays true here: "Auto Relief Assistance is not a law firm" also names who runs this site. */
    partner_disclaimer: 'Dramatized scenes, symbols, figures, or testimonials are illustrative, not based on actual events and may feature paid actors or spokespersons. Recoveries vary; past results do not predict future outcomes. "No fee" describes attorney fees; costs may apply. Phrases such as "best" are slogans, not rankings or awards. Consultation does not create an attorney-client relationship. DoIHaveAClaim.ai is run by Marketing Apes, a marketing company. DoIHaveAClaim.ai, Marketing Apes and Auto Relief Assistance are not law firms and do not provide legal services. CA RESIDENTS: Paid independent joint attorney advertising including {firm}, {city}. Full listing at {sponsors}.',
    sponsors_url: 'https://cawa.autoreliefassistance.com/sponsors',
    partner_privacy_url: 'https://wagoogle.autoreliefassistance.com/privacypolicy-ara',
    partner_terms_url: 'https://wagoogle.autoreliefassistance.com/termsandconditons-ara', /* their spelling */
    /* 4. a) What counts as a fit (criteria in index.html): the partner wants only people who clearly fit (Dec 24), on their own survey (Dec 28).
          Still open with the partner before ads start:
       b) that their joint attorney advertising listing covers ads and pages on DoIHaveAClaim.ai. */
    criteria_confirmed: true,
    listing_confirmed: false,
    /* c) Kyle's own go to open the form to real people (2026-12-22, "remove testing"). false puts the whole page back in test mode. */
    open_to_public: true,
    /* d) People go to the partner as soon as they submit. false: they are held with us, and the thank-you page promises no text and
       no handover. true: only on Kyle's word, together with the handover itself and the confirmation text. */
    handover_on: false,
    /* 5. Oldest accident taken: '0_7d', '8_30d', '1_6mo' or '6_12mo' ('' = no cutoff). Kyle 2026-12-21: within a year. */
    recent_cutoff: '6_12mo',
    /* 6. The partner's intake team, on the survey and the thank-you page. This is our recorded, tracked line, which rings straight
       through to them (Kyle, Dec 28); the greeting says the call may be recorded. No Sofia. */
    call: { tel: '+13239528602', display: '(323) 952-8602' },
    call_ready: true
  };
  /* Visits here count in DoIHaveAClaim.ai's own Analytics (G-9HSY1GEXZ6, through Tag Manager) and nowhere else. The Google Ads tag these
     pages load is one shared Google tag that also carries Best Tort Lawyers' Analytics; this is Google's own off switch for that one
     property on this page. Ad clicks and sign-ups still reach Google Ads. It has to run before any Google tag loads. */
  w['ga-disable-G-CTY3Z0DZ5K'] = true;
  var PROD = 'doihaveaclaim.ai';
  P.is_prod = w.location.hostname === PROD;
  P.ready = !!(P.partner_name && P.responsible_firm && P.responsible_city && P.partner_disclaimer);
  /* Private test link (Kyle 2026-12-21): the page opened with #try=<key> really saves its one entry, marked as a test and sent to
     no one. The key is checked where the entry is saved, never here; without the right key nothing is stored. */
  P.try_endpoint = 'https://hook.us2.make.com/pauqyx4lt0xvrs8pxjrrld1qynwbqw8y';
  /* One number is on every page, so a tap on a call button is stored here with where the visitor came from (ad tags and click
     ids, never a name or a phone). A call that arrives right after it gets that source. */
  P.tap_endpoint = 'https://hook.us2.make.com/bhbcbyts2uphi0hx51inoifmjckjqzlm';
  P.try_key = '';
  try { var k = /^#try=([A-Za-z0-9_-]{16,64})$/.exec(w.location.hash || ''); if (k) w.sessionStorage.setItem('ca_car_try', k[1]); P.try_key = w.sessionStorage.getItem('ca_car_try') || ''; } catch (e) {}
  P.marked_test = /(?:^|[?&])test=1(?:&|$)/.test(w.location.search);   /* the same mark /_quiz/quiz.js reads */
  P.live = P.is_prod && P.ready && P.open_to_public && !P.try_key;       /* the private test link always stays a test */
  /* Test mode: this policy makes the browser refuse every outgoing request a script could make (form posts, tag manager,
     consent recorder, IP lookup), so "nothing you enter is saved or sent" does not depend on the page code being right.
     The private test link opens only what an open page would: the consent recorder, the visitor's own IP address, and the
     places its entry and its call taps are saved. */
  P.test_policy = P.try_key
    ? "script-src 'self' 'unsafe-inline' https://api.trustedform.com https://cdn.trustedform.com; connect-src " + P.try_endpoint + " " + P.tap_endpoint + " https://api.ipify.org https://api.trustedform.com https://cdn.trustedform.com https://ping.trustedform.com; form-action 'none'; frame-src 'none'; object-src 'none'"
    : "script-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'";
  if (!P.live && w.document.head) { var m = w.document.createElement('meta'); m.httpEquiv = 'Content-Security-Policy'; m.content = P.test_policy; w.document.head.appendChild(m); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* A filled value, or a marked blank on previews. */
  P.slot = function (key, blank) { return P[key] ? esc(P[key]) : '<mark class="todo">[' + esc(blank) + ']</mark>'; };
  P.link = function (url, text) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>'; };
  P.adLine = function () {
    var body = P.slot('partner_disclaimer', 'partner disclaimer, word for word')
      .replace('{firm}', P.slot('responsible_firm', 'California lawyer or firm name')).replace('{city}', P.slot('responsible_city', 'office city'))
      .replace('{sponsors}', P.link(P.sponsors_url, P.sponsors_url));
    /* The partner's page says "Results may vary. Data backed, not a guarantee" under a payout figure. We show no payout data, so "data backed" is left out. */
    return '<strong>ATTORNEY ADVERTISING.</strong> Results may vary. Not a guarantee. ' + body + ' Not legal advice.<br><a href="https://doihaveaclaim.ai/privacy.html">Privacy</a> · <a href="https://doihaveaclaim.ai/terms.html">Terms</a> · ' + P.link(P.partner_privacy_url, 'Auto Relief Assistance privacy') + ' · ' + P.link(P.partner_terms_url, 'Auto Relief Assistance terms');
  };
  function rnd() { var a = new Uint8Array(12); w.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  P.tapped = function (from) {
    if (!P.live && !P.try_key) return;
    var s = null, o = {}, v = '';
    try { s = JSON.parse(w.localStorage.getItem('btl_attr_v1') || 'null'); } catch (e) {}   /* kept by /_quiz/quiz.js for 90 days */
    if (s && s.o && Date.now() - s.at < 90 * 864e5) { for (var k in s.o) o[k] = s.o[k]; o.referrer = s.ref || ''; o.landing_page = s.page; }
    else o.referrer = String(w.document.referrer || '').slice(0, 250);
    try { v = w.sessionStorage.getItem('ca_car_visit') || ''; if (!v) { v = rnd(); w.sessionStorage.setItem('ca_car_visit', v); } } catch (e) { v = v || rnd(); }
    var b = new URLSearchParams({ payload: JSON.stringify({ schema: 'dihac.tap/v1', campaign_id: P.campaign_id, tap: rnd(), visit: v, is_test: !P.live || P.marked_test, from: from,
      page_url: w.location.origin + w.location.pathname, attribution: o }), try_key: P.try_key });
    try { if (!(w.navigator.sendBeacon && w.navigator.sendBeacon(P.tap_endpoint, b))) w.fetch(P.tap_endpoint, { method: 'POST', body: b, keepalive: true, mode: 'no-cors' }).catch(function () {}); } catch (e) {}
  };
  /* Call spots: every [data-call] on the page. No number: a marked blank in test mode, hidden once open. A marked test shows the
     number but can't dial it, so no test rings the partner. */
  P.fillCalls = function () {
    var ok = /^\+1[2-9]\d{9}$/.test(P.call.tel) && P.live && P.call_ready && !P.marked_test;
    w.document.querySelectorAll('[data-call]').forEach(function (box) {
      if (!ok && P.live && !(P.marked_test && P.call_ready)) { box.hidden = true; return; }
      var a = box.querySelector('a');
      a.querySelector('[data-num]').textContent = P.call.display || '[number at launch]';
      if (ok) a.href = 'tel:' + P.call.tel; else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
      a.addEventListener('click', function () { if (!ok) return; P.tapped(box.dataset.call); w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ event: 'call_click', from: box.dataset.call, campaign_id: P.campaign_id, claim_type: 'car_accident' }); });
    });
  };
  w.CA_CAR = P;
})(window);
