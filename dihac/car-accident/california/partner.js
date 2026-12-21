/* California Car Accident campaign: the one file to fill in before this page can go live.
   Everything the partner has to give us sits here; the three pages (check, thank-you, not-a-match) read from it.
   While anything required is empty the page shows a marked blank on previews and stays closed on doihaveaclaim.ai.
   Never put API keys, webhook secrets or the partner's transfer number in this file: it is public. */
(function (w) {
  var P = {
    campaign_id: 'DIHAC-CA-CAR-001',
    /* 1. Who receives the person's details, exactly as it should read in the consent. */
    partner_name: '',
    /* 2. Attorney advertising line: responsible California lawyer or firm, and the city of a real office. */
    responsible_firm: '',
    responsible_city: '',
    /* 3. The partner's own disclaimer, word for word from their page. */
    partner_disclaimer: '',
    /* 4. True only once the partner confirms the questions and what counts as a fit (criteria in index.html). */
    criteria_confirmed: false,
    /* 5. Oldest accident taken: '0_7d', '8_30d', '1_6mo' or '6_12mo' ('' = no cutoff). Kyle 2026-12-21: within a year. */
    recent_cutoff: '6_12mo',
    /* 6. Sofia's number for this campaign. Must ring the California car accident assistant and nothing else. */
    call: { tel: '', display: '' }
  };
  var PROD = 'doihaveaclaim.ai';
  P.is_prod = w.location.hostname === PROD;
  P.ready = !!(P.partner_name && P.responsible_firm && P.responsible_city && P.partner_disclaimer && P.criteria_confirmed);
  P.closed = P.is_prod && !P.ready;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* A filled value, or a marked blank on previews. */
  P.slot = function (key, blank) { return P[key] ? esc(P[key]) : '<mark class="todo">[' + esc(blank) + ']</mark>'; };
  P.adLine = function () {
    return '<strong>ATTORNEY ADVERTISING.</strong> ' + P.slot('responsible_firm', 'California lawyer or firm name') + ' · ' + P.slot('responsible_city', 'office city') +
      '. ' + P.slot('partner_disclaimer', 'partner disclaimer, word for word') +
      ' DoIHaveAClaim.ai is run by Marketing Apes, a marketing company and not a law firm. Not legal advice. No attorney-client relationship until a firm accepts in writing. No outcome is guaranteed. <a href="https://doihaveaclaim.ai/privacy.html">Privacy</a>';
  };
  /* Call spots: every [data-call] on the page. No number: a marked blank on previews, hidden in production. */
  P.fillCalls = function () {
    var ok = /^\+1[2-9]\d{9}$/.test(P.call.tel);
    w.document.querySelectorAll('[data-call]').forEach(function (box) {
      if (!ok && P.is_prod) { box.hidden = true; return; }
      var a = box.querySelector('a');
      a.querySelector('span').textContent = ok ? P.call.display : '[number set at launch]';
      if (ok) a.href = 'tel:' + P.call.tel; else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
      a.addEventListener('click', function () { if (!ok) return; w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ event: 'call_click', from: box.dataset.call, campaign_id: P.campaign_id, claim_type: 'car_accident' }); });
    });
  };
  w.CA_CAR = P;
})(window);
