/* LFMA year-end offer pages: swipe nav, full screen, booking form, guarded events.
   Reads window.OFFER_CONFIG (config.js). endpoint null = preview, nothing is sent. */
(function(){
  var C = window.OFFER_CONFIG || {};
  window.dataLayer = window.dataLayer || [];
  var fired = {};
  function ev(name, extra){
    if (fired[name] && name !== 'ee_cta_click') return;
    fired[name] = true;
    var o = {event:name, page_id:C.pageId, campaign_id:C.campaignId, offer:C.offer};
    for (var k in (extra||{})) o[k] = extra[k];
    window.dataLayer.push(o);
  }
  function rid(){ return 'ee_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
  var sid = sessionStorage.getItem('ee_sid') || rid(); sessionStorage.setItem('ee_sid', sid);
  var q = new URLSearchParams(location.search);
  ev('ee_page_view');

  // swipe: any [data-go] scrolls to that screen; CTA buttons with data-go="top" return to screen 1
  document.addEventListener('click', function(e){
    var g = e.target.closest('[data-go]');
    if (!g) return;
    e.preventDefault();
    var t = document.getElementById(g.getAttribute('data-go'));
    if (t) t.scrollIntoView({block:'start'});
    if (g.hasAttribute('data-open')) openForm();
    ev('ee_cta_click', {cta: g.getAttribute('data-cta') || g.textContent.trim().slice(0,40)});
  });

  // full screen
  var fs = document.getElementById('fs');
  if (fs) fs.addEventListener('click', function(){
    var d = document.documentElement;
    try {
      if (!document.fullscreenElement && d.requestFullscreen) { d.requestFullscreen(); fs.setAttribute('aria-label','Exit full screen'); }
      else if (document.exitFullscreen) { document.exitFullscreen(); fs.setAttribute('aria-label','Full screen'); }
    } catch(_) { fs.hidden = true; }
  });

  // screen rail: one dot per screen, the current one lit
  var rail = document.getElementById('rail'), scrs = [].slice.call(document.querySelectorAll('.scr'));
  if (rail && scrs.length > 1) {
    rail.innerHTML = scrs.map(function(s, i){ return '<button type="button" data-go="' + s.id + '" aria-label="Screen ' + (i+1) + '"></button>'; }).join('');
    if ('IntersectionObserver' in window) {
      var railObs = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { [].forEach.call(rail.children, function(b){ b.classList.toggle('on', b.getAttribute('data-go') === e.target.id); }); } }); }, {threshold:.55});
      scrs.forEach(function(s){ railObs.observe(s); });
    }
  }

  // price + pay button from config (hidden until checkoutEnabled)
  document.querySelectorAll('[data-pay]').forEach(function(a){
    if (C.checkoutEnabled && C.checkoutUrl) { a.href = C.checkoutUrl; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', function(){ ev('ee_checkout_click'); }); }
    else a.remove();
  });
  document.querySelectorAll('[data-demo]').forEach(function(a){ if (C.demoUrl) a.href = C.demoUrl; else a.remove(); });

  // booking: a real calendar link if set, otherwise the request form on screen 1
  var form = document.getElementById('book');
  function openForm(){
    if (C.bookingUrl) { ev('ee_booking_click'); window.open(C.bookingUrl, '_blank', 'noopener'); return; }
    if (!form) return;
    form.classList.add('open');
    var b = document.getElementById('openBook'); if (b) b.setAttribute('aria-expanded','true');
    ev('ee_form_view');
    setTimeout(function(){ var f = form.querySelector('input'); if (f) f.focus({preventScroll:true}); }, 350);
  }
  var ob = document.getElementById('openBook');
  if (ob) ob.addEventListener('click', function(e){ e.preventDefault(); openForm(); });
  if (!form) return;
  form.addEventListener('focusin', function(){ ev('ee_form_start'); }, {once:true});
  form.addEventListener('submit', function(e){
    e.preventDefault();
    if (!form.reportValidity()) return;
    var d = Object.fromEntries(new FormData(form).entries());
    d.source = C.source; d.offer = C.offer; d.page_id = C.pageId; d.campaign_id = C.campaignId;
    d.tenant = C.tenant; d.domain = C.domain; d.ee_system_id = rid(); d.session_id = sid;
    ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','fbclid','ttclid','gm_list'].forEach(function(k){ if (q.get(k)) d[k] = q.get(k); });
    d.page_url = location.href; d.submitted_at = new Date().toISOString();
    var btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Sending…';
    ev('ee_lead_submit_attempt');
    var done = function(okSent){
      form.classList.remove('open'); form.style.display = 'none';
      var ok = document.getElementById('ok'); ok.classList.add('show');
      if (!okSent) ok.querySelector('[data-preview]').hidden = false;
      ev('ee_lead_submit_success', {sent: okSent});
      if (okSent) ev('generate_lead');
    };
    if (!C.endpoint) { done(false); return; }
    fetch(C.endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(d)})
      .then(function(r){ if (!r.ok) throw new Error(r.status); done(true); })
      .catch(function(){ btn.disabled = false; btn.textContent = 'Try again'; ev('ee_lead_submit_error'); });
  });
})();
