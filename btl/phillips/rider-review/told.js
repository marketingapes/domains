/* The optional second step, for people who told a friend or family member. It adds to the request already made.
   No ad or analytics tag ever loads on this page, because it can hold someone else's name. */
(function () {
  'use strict';
  var C = window.RR_CFG, P = new URLSearchParams(location.search), done = null;
  var review = P.get('review') === '1' || location.hostname !== 'besttortlawyers.com';
  var form = document.getElementById('form'), err = document.getElementById('err'), send = document.getElementById('send');
  try { done = JSON.parse(sessionStorage.getItem('plg_rr_done') || 'null'); } catch (e) {}
  function thanks() {
    form.hidden = true; document.getElementById('h').textContent = 'Added. Thank you.';
    document.getElementById('lead').textContent = 'It is saved with your request for Phillips Law Group.';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.textContent = '';
    var f = form.elements, a = {};
    ['friend_name', 'friend_relationship', 'friend_contact_ok', 'friend_phone_ok'].forEach(function (k) { a[k] = f[k].value.trim(); });
    if (!Object.keys(a).some(function (k) { return a[k]; })) { err.textContent = 'Fill in any one of these, or just close this page.'; return; }
    if (review) { thanks(); return; }
    if (!(C.LIVE || P.get('test') === '1') || !C.ENDPOINT || !done || !done.sid) { err.textContent = 'This couldn\u2019t be added here. You can tell the firm when you speak.'; return; }
    send.disabled = true;
    var p = { schema: 'btl.intake.web/v1', submission_id: done.sid + '-told', follow_up_of: done.sid, receipt_id: done.receipt, tenant_id: 'phillips', domain_id: 'btl',
      campaign_id: 'PLG-RIDESHARE-SA-001', vertical: 'rideshare', request_type: 'follow_up_details', page_id: 'btl-phillips-rider-review-who-you-told', contact: done.contact || {}, screening: { web_outcome: 'added_who_they_told', answers: a }, test: { synthetic: P.get('test') === '1' } };
    fetch(C.ENDPOINT, { method: 'POST', credentials: 'omit', body: new URLSearchParams({ payload: JSON.stringify(p), submission_id: p.submission_id }) })
      .then(function (r) { if (!r.ok) throw 0; thanks(); })
      .catch(function () { send.disabled = false; err.textContent = 'That didn\u2019t go through. You can try again, or tell the firm when you speak.'; });
  });
})();
