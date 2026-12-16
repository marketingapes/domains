/* Perspective · LFMA blast screen (Kyle 2026-12-16: "a perspective built specifically for this campaign").
 * Operator-only. Sign in with the emailed code (portal lfma-blast), then GET <hub>/portal/lfma-blast/blast-report.
 * The session lives in memory only; closing the tab ends it. Counts only: no addresses or names reach this page.
 * window.BLAST_PREVIEW (a report object) renders without sign-in, for the preview copy only.
 */
(function (root) {
  'use strict';
  var CLIENT = 'lfma-blast', REFRESH_MS = 60000, NA = '—';
  var state = { token: null, timer: null, data: null };
  function $(id) { return root.document.getElementById(id); }
  function hub() {
    var h = root.document.body.getAttribute('data-hub');
    return h && /^https:\/\/[a-z0-9.-]+$/i.test(h) ? h : 'https://perspective-s3b8.onrender.com';
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { return typeof v === 'number' && isFinite(v) ? v.toLocaleString('en-US') : NA; }
  function pct(v) { return typeof v === 'number' && isFinite(v) ? v.toFixed(v < 10 ? 2 : 1) + '%' : NA; }
  function dayLabel(d) { var t = new Date(String(d).slice(0, 10) + 'T12:00:00'); return isNaN(t) ? esc(d) : t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function when(iso) { if (!iso) return NA; var t = new Date(iso); return isNaN(t) ? esc(iso) : t.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }

  function post(path, body) {
    return root.fetch(hub() + '/portal/' + CLIENT + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.detail || 'Something went wrong. Try again.'); return d; }); });
  }
  function load() {
    return root.fetch(hub() + '/portal/' + CLIENT + '/blast-report', { headers: { Authorization: 'Bearer ' + state.token }, cache: 'no-store', credentials: 'omit' })
      .then(function (r) { if (r.status === 401 || r.status === 403) { var e = new Error('Sign in again.'); e.final = true; throw e; } if (!r.ok) throw new Error('The numbers are not available right now.'); return r.json(); });
  }

  // ---------- rendering ----------
  function health(t, rates) {
    var b = rates.bounce, u = rates.unsubscribe, rows = [];
    function row(label, val, bad, warn, note) {
      var cls = val == null ? 'mute' : val >= bad ? 'bad' : val >= warn ? 'warn' : 'ok';
      var word = val == null ? 'No data yet' : cls === 'bad' ? 'Stop and check' : cls === 'warn' ? 'Watch' : 'Healthy';
      rows.push('<div class="hrow"><span>' + label + '</span><b>' + pct(val) + '</b><span class="tag ' + cls + '">' + word + '</span><small>' + note + '</small></div>');
    }
    row('Bounce rate', b, 5, 2, 'Over 2% hurts the sending domain. Over 5%, pause and clean the list.');
    row('Unsubscribe rate', u, 1, 0.5, 'Under 0.5% is normal for a cold list.');
    rows.push('<div class="hrow"><span>Blocked by spam filters</span><b>' + n(t.blocks) + '</b><span class="tag mute">From GMass</span><small>Spam complaints themselves come from Amazon SES and are not connected here yet.</small></div>');
    return rows.join('');
  }
  function bars(days) {
    var max = Math.max.apply(null, days.map(function (d) { return d.real_people_from_email; }).concat([1]));
    return days.map(function (d) {
      var h = Math.round(100 * d.real_people_from_email / max);
      var tip = dayLabel(d.day) + ': ' + d.real_people_from_email + ' real people, ' + d.sent + ' sent, ' + d.demo_calls + ' demo calls, ' + d.signups + ' sign-ups';
      return '<div class="bar" tabindex="0" title="' + esc(tip) + '" data-tip="' + esc(tip) + '"><i style="height:' + Math.max(h, d.real_people_from_email ? 4 : 0) + '%"></i><span>' + esc(dayLabel(d.day).split(',')[0]) + '</span></div>';
    }).join('');
  }
  function render(d) {
    state.data = d;
    var t = d.totals || {}, r = d.rates_pct || {}, days = d.days || [];
    $('hero').innerHTML =
      tile('Real people', t.real_people_from_email, 'tapped, scrolled or typed after opening the email link') +
      tile('Demo line calls', t.demo_calls, 'calls of 20 seconds or more to (619) 539-1455') +
      tile('Sign-ups', t.signups, 'real LFMA form sign-ups') +
      tile('Replies', t.replies, 'people who wrote back');
    var delivered = typeof t.sent === 'number' ? t.sent - (t.bounces || 0) - (t.blocks || 0) : null;
    $('funnel').innerHTML = [
      ['Sent', t.sent, ''], ['Delivered', delivered, 'sent minus bounces and blocks'],
      ['Opened', t.opens_mostly_scanners, 'mostly scanners'], ['Clicked', t.clicks_mostly_scanners, 'mostly scanners'],
      ['Real people', t.real_people_from_email, 'counted as people'], ['Tapped Call now', t.call_clicks, ''],
      ['Called the demo line', t.demo_calls, ''], ['Handed to Kyle live', t.demo_transfers, ''], ['Signed up', t.signups, '']
    ].map(function (s) { return '<li class="' + (/scanners/.test(s[2]) ? 'scan' : '') + '"><b>' + n(s[1]) + '</b><span>' + s[0] + (s[2] ? ' <em>' + s[2] + '</em>' : '') + '</span></li>'; }).join('');
    $('health').innerHTML = health(t, r);
    $('chart').innerHTML = bars(days);
    $('days').innerHTML = '<tr><th>Day</th><th>Sent</th><th>Bounced</th><th>Unsubs</th><th>Replies</th><th>Real people</th><th>Calls</th><th>Sign-ups</th></tr>' +
      days.slice().reverse().map(function (x) { return '<tr><td>' + dayLabel(x.day) + '</td><td>' + n(x.sent) + '</td><td>' + n(x.bounces) + '</td><td>' + n(x.unsubscribes) + '</td><td>' + n(x.replies) + '</td><td>' + n(x.real_people_from_email) + '</td><td>' + n(x.demo_calls) + '</td><td>' + n(x.signups) + '</td></tr>'; }).join('');
    var sends = d.sends || [];
    $('sends').innerHTML = sends.length ? '<tr><th>Send</th><th>Sent</th><th>Bounced</th><th>Unsubs</th><th>Replies</th><th>Opens*</th><th>Clicks*</th></tr>' + sends.map(function (s) {
      return '<tr><td><b>' + esc(s.subject || ('Campaign ' + s.campaign_id)) + '</b><br><small>' + esc(s.creation_time || '') + '</small></td><td>' + n(+s.sent || +s.gmass_recipients) + '</td><td>' + n(+s.bounces) + '</td><td>' + n(+s.unsubscribes) + '</td><td>' + n(+s.replies) + '</td><td class="scan">' + n(+s.opens_mostly_scanners) + '</td><td class="scan">' + n(+s.clicks_mostly_scanners) + '</td></tr>';
    }).join('') : '<tr><td class="empty">No GMass sends yet. They show up within 30 minutes of a send once the GMass key is on the Perspective server.</td></tr>';
    var em = d.by_email || [];
    $('emails').innerHTML = em.length ? '<tr><th>Email link</th><th>Real people</th><th>Call taps</th><th>Pages</th></tr>' + em.map(function (e) {
      return '<tr><td><b>' + esc(e.utm_campaign) + '</b><br><small>' + esc(e.utm_content) + ' · ' + esc(e.utm_source) + '</small></td><td>' + n(+e.real_people) + '</td><td>' + n(+e.call_clicks) + '</td><td><small>' + esc(e.pages) + '</small></td></tr>';
    }).join('') : '<tr><td class="empty">No real visits from the email links yet.</td></tr>';
    var g = d.gmass_pull || {};
    var pull = { ok: 'GMass pulled ' + when(g.last_success_at), waiting_for_gmass_key: 'GMass is waiting for its key on the Perspective server', error: 'GMass pull failed at ' + when(g.last_attempt_at), running: 'GMass pull running now', disabled: 'GMass pull is off' }[g.state] || 'GMass pull not started';
    $('fresh').innerHTML = '<span class="tag ' + (g.state === 'ok' ? 'ok' : g.state === 'error' ? 'bad' : 'warn') + '">' + esc(pull) + '</span> <span class="tag mute">Screen updated ' + when(d.generated_at) + '</span>';
    $('notes').innerHTML = (d.notes || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  }
  function tile(label, v, sub) { return '<div class="tile"><b>' + n(v) + '</b><span>' + label + '</span><small>' + sub + '</small></div>'; }

  // ---------- sign-in ----------
  function show(app) { $('gate').hidden = app; $('app').hidden = !app; }
  function start(token) {
    state.token = token;
    return load().then(function (d) { render(d); show(true); if (state.timer) root.clearInterval(state.timer); state.timer = root.setInterval(refresh, REFRESH_MS); });
  }
  function refresh() { if (!state.token || root.document.hidden) return; load().then(render).catch(function (e) { if (e.final) lock(); }); }
  function lock() { state.token = null; state.data = null; if (state.timer) root.clearInterval(state.timer); show(false); $('step-email').hidden = false; $('step-code').hidden = true; }
  function mount() {
    if (root.BLAST_PREVIEW) { render(root.BLAST_PREVIEW); show(true); return; }
    $('send').addEventListener('click', function () {
      var email = ($('email').value || '').trim(); if (!email) return;
      $('msg').textContent = 'Sending your code…';
      post('/login', { email: email }).then(function () { $('step-email').hidden = true; $('step-code').hidden = false; $('code').focus(); $('msg').textContent = 'Check your inbox for a 6-digit code.'; })
        .catch(function (e) { $('msg').textContent = e.message; });
    });
    $('go').addEventListener('click', function () {
      var code = ($('code').value || '').replace(/\D/g, '');
      if (code.length !== 6) { $('msg').textContent = 'Enter the 6-digit code.'; return; }
      $('msg').textContent = 'Signing you in…';
      post('/verify', { email: ($('email').value || '').trim(), code: code }).then(function (d) { return start(d.session); })
        .then(function () { $('msg').textContent = ''; }).catch(function (e) { $('msg').textContent = e.message; });
    });
    $('lock').addEventListener('click', lock);
    root.addEventListener('pagehide', lock);
    $('chart').addEventListener('mouseover', function (e) { var b = e.target.closest('.bar'); $('tip').textContent = b ? b.getAttribute('data-tip') : ''; });
    $('chart').addEventListener('focusin', function (e) { var b = e.target.closest('.bar'); $('tip').textContent = b ? b.getAttribute('data-tip') : ''; });
  }
  root.Blast = { render: render };
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', mount); else mount();
})(window);
