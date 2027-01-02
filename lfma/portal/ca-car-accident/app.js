/* Perspective for one car accident buyer: each person we hand over, their answers, consent, calls and a result to mark.
 * The page ships with no data and names no client. After the emailed 6-digit code, GET <hub>/portal/<client>/basic gives
 * the people and the client's own branding; a result is saved with POST .../basic/leads/<id>/status; Sofia's recordings
 * come from .../basic/calls/<id>/<n>/audio. The session lives in sessionStorage only. Copy says people, never "leads". */
const $ = s => document.querySelector(s), body = document.body, hub = body.dataset.hub, client = body.dataset.client, main = $('#main');
const KEY = 'perspective-session-' + client, RELOAD = 60000;
let session = sessionStorage.getItem(KEY) || '', feed = null, error = '', notice = '', email = '', codeSent = false, filter = 0, open = '', saving = '', timer = null;
const drafts = {}, audio = {};   // unsaved form values and loaded recordings, so a refresh never wipes them

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const stamp = v => { const d = new Date(v); return !v || isNaN(d) ? '' : d.toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}); };
const phone = v => { const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(v || ''); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : v || ''; };
const mmss = s => s == null ? '' : Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
const WHEN = {'0_7d': 'Last 7 days', '8_30d': '8 to 30 days', '1_6mo': '1 to 6 months', '6_12mo': '7 to 12 months', '13_18mo': '13 to 18 months', over_18mo: 'More than 18 months', within_1yr: 'Within the last year'};
/* The survey and Sofia store the same facts under their own keys: [label, keys, wording]. */
const SAY = {yes_bad: 'Badly', yes_minor: 'Minor injuries', not_sure: 'Not sure', no: 'No', yes: 'Yes', within_30d: 'Within 30 days', later: 'Later than 30 days', not_yet: 'Not yet', car: 'Car accident', already_treated: 'Already had medical treatment', not_within_30d: 'Not within 30 days', yes_switch: 'Yes, wants to switch', motorcycle: 'Motorcycle accident', truck: 'Trucking accident', construction: 'Construction accident', pedestrian: 'Pedestrian accident', bicycle: 'Bicycle accident', fall: 'Slip, trip and fall',
  rideshare: 'Uber, Lyft or taxi', something_else: 'Something else', other: 'Someone else', someone_else: 'Someone else', me: 'They did', caller: 'They did', over_1yr: 'More than a year ago',
  hospital: 'Went to the hospital', other_care: 'Saw a doctor or urgent care', CA: 'California', ...WHEN};
const ASKED = [['Accident', ['when', 'accident_timing']], ['City', ['city']], ['Hurt', ['injured', 'hurt']], ['Treatment', ['treatment', 'care', 'seen_doctor']], ['Kind of accident', ['vehicle']], ['At fault', ['fault', 'who_caused_it']], ['Has a lawyer', ['lawyer', 'has_lawyer']], ['Language', ['language']]];
const answer = (p, keys) => { const a = p.answers || {}, k = keys.find(k => a[k] && a[k] !== 'unknown'); return k ? SAY[a[k]] || a[k] : ''; };
const when = p => { const a = p.answers || {}; return a.when || a.accident_timing || ''; };
const via = p => (p.delivery || {}).via || '';
const result = p => p.status.status || (p.status.signed ? 'Signed' : '');
/* Someone who rang the intake line shown on the page: nobody asked them our questions first. */
const direct = p => p.kind === 'phone' && /intake team/.test((p.from || {}).how || '');
const handoff = p => direct(p) ? (via(p) === 'live_transfer' ? ['ok', 'Call answered'] : ['warn', 'Call missed']) : ({live_transfer: ['ok', 'Live transfer'], transfer_missed: ['warn', 'Transfer missed'], posted: ['', 'Sent from survey']})[via(p)] || ['', p.is_test ? 'Sent to no one' : 'Not sent yet'];
/* Where a person came from, and what the buyer's own system answered when we posted them. */
const from = p => p.from || {};
const adOf = p => [from(p).utm_campaign, from(p).utm_term, from(p).utm_content].filter(Boolean).join(' · ');
const pageOf = p => { try { const u = new URL(from(p).page); return u.hostname + u.pathname; } catch { return ''; } };
const POSTED = {ACCEPTED: 'Accepted', DUPLICATED: 'Already had them', REJECTED: 'Turned down', ERROR: 'Not taken, error', NO_ANSWER: 'No answer'};
const posted = p => { const b = p.buyer || {}; return !b.status ? '' : (b.mode === 'test' ? 'Test post: ' : '') + (POSTED[b.status] || b.status) + (b.code ? ` (code ${b.code})` : '') + (b.message ? '. ' + b.message : '') + ` · ${stamp(b.at)}` + (b.lead_id || b.post_id ? ` · ID ${b.lead_id || b.post_id}` : ''); };
const usd = v => v == null ? '' : '$' + Number(v).toLocaleString('en-US', {maximumFractionDigits: 0});
/* Only the owner's feed carries this: what each channel brought in and what one person cost there. */
function channels() {
  const c = feed.channels; if (!c || !c.rows.length) return '';
  return `<h2>By channel</h2><p>Only you see this part.</p><div class="scroll"><table><thead><tr><th>Channel</th>${c.columns.map(x => `<th>${esc(x[0])}</th>`).join('')}</tr></thead><tbody>${c.rows.map(r => `<tr><th scope="row">${esc(r.channel)}</th>${c.columns.map(([, k, money]) => `<td>${money ? usd(r[k]) || 'Not in yet' : esc(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const FILTERS = [['Everyone', () => true], ['By phone', p => p.kind === 'phone'], ['By survey', p => p.kind === 'survey'], ['Calls you answered', p => via(p) === 'live_transfer'], ['Calls missed', p => via(p) === 'transfer_missed'], ['Not marked yet', p => !result(p)]];

async function call(path, opts = {}) {
  const r = await fetch(hub + '/portal/' + client + path, {cache: 'no-store', credentials: 'omit', ...opts, headers: {...(opts.body ? {'Content-Type': 'application/json'} : {}), ...(session ? {Authorization: 'Bearer ' + session} : {})}});
  if (r.ok) return r;
  const j = await r.json().catch(() => ({})), e = new Error(typeof j.detail === 'string' && !session ? j.detail : 'That did not work. Try again.');
  e.status = r.status; throw e;
}
function signOut(msg) {
  session = ''; feed = null; open = ''; error = msg || ''; notice = ''; sessionStorage.removeItem(KEY); clearTimeout(timer);
  for (const k in audio) { if (audio[k].startsWith('blob:')) URL.revokeObjectURL(audio[k]); delete audio[k]; }
  for (const k in drafts) delete drafts[k];
  Object.assign(api, {key: '', info: null, sure: false, error: '', note: ''});
  brand(null); render();
}
async function load(quiet) {
  if (!session) return render();
  const mine = session;
  try { const j = await (await call('/basic')).json(); if (session !== mine) return; feed = j; if (!quiet) error = ''; brand(feed.brand); }
  catch (e) {
    if (session !== mine) return;
    if (e.status === 401 || e.status === 403) return signOut(e.status === 403 ? 'This email does not have access here.' : 'Your session ended. Sign in again.');
    if (!quiet || !feed) error = 'The workspace could not load. Try Refresh.';
  }
  if (!quiet || !typing()) render();
  keyInfo(); clearTimeout(timer); timer = setTimeout(() => load(true), RELOAD);
}
const typing = () => { const a = document.activeElement; return main.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) || [...main.querySelectorAll('audio')].some(x => !x.paused); };

/* Per-client branding: name, logo (a data address) and three colors, only as valid values. */
function brand(b) {
  const root = document.documentElement.style, hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '', logo = $('#logo');
  for (const [k, v] of [['--ink2', b && hex(b.ink)], ['--accent', b && hex(b.accent)], ['--on', b && hex(b.on_accent)]]) v ? root.setProperty(k, v) : root.removeProperty(k);
  const ok = b && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(b.logo || '');
  logo.innerHTML = ok ? `<img src="${esc(b.logo)}" alt="${esc(b.name)}">` : ''; logo.hidden = $('#by').hidden = !ok;
  $('#names').textContent = !b ? 'Perspective' : ok ? 'Marketing Apes' : b.name + ' + Marketing Apes';
  $('#sub').textContent = b ? 'Perspective · California Car Accident' : 'Marketing Apes';
}

function bars(rows) {
  const m = Math.max(1, ...rows.map(r => r[1]));
  return rows.map(([l, n]) => `<div class="r"><span>${esc(l)}</span><i data-w="${n / m * 100}"></i><b>${n}</b></div>`).join('');
}
function callBox(p, c, i) {
  const k = p.lead_uid + '/' + i, src = audio[k] || '';
  return `<div class="call"><b>${esc(c.answered_by === 'Sofia' ? 'Call with Sofia, our AI assistant' : c.answered_by || 'Call')}</b><div>${esc(stamp(c.at))}${c.seconds != null ? ' · ' + mmss(c.seconds) : ''}</div>
    ${c.summary ? `<p>${esc(c.summary)}</p>` : ''}
    ${src.startsWith('blob:') ? `<audio controls src="${esc(src)}"></audio>` : c.audio ? `<button class="btn ghost" data-play="${esc(k)}"${src === 'wait' ? ' disabled' : ''}>${src === 'wait' ? 'Loading the recording' : 'Play the recording'}</button>${src === 'fail' ? '<div class="err">The recording is not ready yet. Try again in a minute.</div>' : ''}` : ''}
    ${c.player ? `<a class="btn ghost" href="${esc(c.player)}" target="_blank" rel="noopener noreferrer">Open the recording</a>` : ''}
    ${c.transcript ? `<details data-t="${esc(k)}"><summary>Full transcript</summary><div class="said">${esc(c.transcript)}</div></details>` : ''}</div>`;
}
function consent(p) {
  if (direct(p)) return `<h3>Consent</h3><p>${esc((p.consent || {}).text)}</p>`;
  const c = p.consent || {}, row = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '';
  const cert = /^https:\/\/cert\.trustedform\.com\/[A-Za-z0-9]+$/.test(c.certificate || '') ? `<a href="${esc(c.certificate)}" target="_blank" rel="noopener noreferrer">TrustedForm certificate</a>` : '';
  return `<h3>Consent</h3><dl>${row('Agreed', esc(stamp(c.at)))}${row('Proof', cert)}${row('Our text', c.text_sent ? esc(c.text_sent) + ' <small>(' + esc(stamp(c.text_at)) + ')</small>' : '')}${row('Their reply', c.reply ? `“${esc(c.reply)}” · ${esc(stamp(c.confirmed_at))}` : c.text_sent ? 'No reply yet' : '')}
    ${row('Confirmed', (p.delivery || {}).confirmed ? (p.kind === 'phone' ? 'Yes, on the call' : c.confirmed_by === 'sofia_yes' ? 'Yes, to Sofia on a recorded call' : 'Yes, by text') : 'Not yet')}</dl>
    ${c.text ? `<details data-t="${esc(p.lead_uid)}/consent"><summary>What they agreed to</summary><div class="said">${esc(c.text)}</div></details>` : ''}`;
}
function form(p) {
  const d = drafts[p.lead_uid] || {status: result(p), note: p.status.note || ''}, mine = open === p.lead_uid;
  if (!feed.viewer.can_edit) return `<h3>Result</h3><p>${esc(result(p) || 'Not marked yet')}</p>`;
  return `<form data-id="${esc(p.lead_uid)}"><h3>Your result</h3><label for="st">How did it go?</label><select id="st" name="status" required><option value="">Not marked yet</option>${feed.statuses.map(s => `<option${d.status === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
    <label for="nt">Note (optional)</label><textarea id="nt" name="note" maxlength="1000">${esc(d.note)}</textarea>
    <div class="save"><button class="btn"${saving === p.lead_uid ? ' disabled' : ''}>${saving === p.lead_uid ? 'Saving' : 'Save result'}</button><span>${p.status.at ? 'Last saved ' + esc(stamp(p.status.at)) + (p.status.by ? ' by ' + esc(p.status.by) : '') : ''}</span></div>
    ${mine && error ? `<div class="err" role="alert">${esc(error)}</div>` : ''}${mine && notice ? `<div class="note" role="status">${esc(notice)}</div>` : ''}</form>`;
}
function person(p) {
  const on = open === p.lead_uid, h = handoff(p), r = result(p), city = answer(p, ['city']);
  const place = direct(p) ? 'Called your intake team' : [city, city ? 'California' : p.zip_code ? 'California ' + p.zip_code : 'California'].filter(Boolean).join(', ');
  const head = `<button class="head" data-open="${esc(p.lead_uid)}" aria-expanded="${on}"><span><b>${esc(p.name || phone(p.phone) || 'Name not given')}</b><small>${esc(place)}</small></span>
    <span class="mid"><b>${p.kind === 'phone' ? 'Called in' : 'Took the survey'}</b><small>${esc(stamp(p.first_seen))}</small></span>
    <span>${p.is_test ? '<span class="tag test">Test</span>' : r ? `<span class="tag ${r === 'Turned down' ? 'off' : 'ok'}">${esc(r)}</span>` : `<span class="tag ${h[0]}">${h[1]}</span>`}</span></button>`;
  if (!on) return `<article class="person">${head}</article>`;
  const row = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '';
  return `<article class="person">${head}<div class="body"><div><h3>${direct(p) ? 'About this person' : p.kind === 'phone' ? 'What they told Sofia' : 'What they answered'}</h3><dl>
    ${row('Phone', p.phone ? `<a href="tel:${esc(p.phone.replace(/[^+0-9]/g, ''))}">${esc(phone(p.phone))}</a>` : '')}${row('Email', p.email ? `<a href="mailto:${esc(encodeURI(p.email))}">${esc(p.email)}</a>` : '')}${row('ZIP code', esc(p.zip_code))}
    ${ASKED.map(([l, k]) => row(l, esc(answer(p, k)))).join('')}${row('Fit', esc(p.tier))}${row('Came from', esc(from(p).channel))}${row('How', esc(from(p).how))}${row('Ad', esc(adOf(p)))}${row('Page', esc(pageOf(p)))}${row('Their system', esc(posted(p)))}${feed.results_api ? row('Person number', '<code>' + esc(p.lead_uid) + '</code>') : ''}${row('Handoff', esc(h[1]) + (p.delivery && p.delivery.at ? ' · ' + esc(stamp(p.delivery.at)) : ''))}</dl>${consent(p)}</div>
    <div>${(p.calls || []).length ? '<h3>Calls</h3>' + p.calls.map((c, i) => callBox(p, c, i)).join('') : ''}${form(p)}</div></div></article>`;
}
/* The ads and the page, for everyone who signs in. Words come with the feed; pictures are files beside this page. */
const pic = v => /^[a-z0-9-]+\.webp$/.test(v || '') ? '/portal/ca-car-accident/ads/' + v : '';
const paras = v => String(v || '').split('\n\n').map(x => `<p>${esc(x)}</p>`).join('');
function showcase(before) {
  const s = feed.showcase; if (!s) return '';
  const url = /^https:\/\/doihaveaclaim\.ai\/[a-z0-9\/-]*$/.test(s.page.url) ? s.page.url : '';
  return `<h2 id="page">The page people land on</h2><div class="box land"><img src="${esc(pic(s.page.image))}" width="485" height="838" alt="The first question on the page, on a phone" loading="lazy"><div><p>${esc(s.page.text)}</p>${before ? `<p>${esc(s.page.before)}</p>` : ''}${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open the page</a>` : ''}</div></div>
    <h2 id="ads">Facebook and Instagram ads</h2><div class="ads">${s.social.map(a => `<article class="ad"><header><b>${esc(s.account)}</b><small>Sponsored</small></header><div class="txt">${paras(a.text)}</div><img src="${esc(pic(a.image))}" width="720" height="900" alt="${esc(a.alt)}" loading="lazy"><footer><b>${esc(a.headline)}</b><span>Learn more</span></footer></article>`).join('')}</div>
    <h2 id="search">Google Search ads</h2><p>Google mixes the headlines, so these are examples.</p><div class="ads three">${s.search.map(a => `<article class="ad g"><small>${esc(a.who)}</small><b class="sp">Sponsored</b><small>doihaveaclaim.ai</small><b class="hl">${esc(a.headline)}</b><p>${esc(a.text)}</p></article>`).join('')}</div>`;
}
/* For the client's developer: their system sends each result to one address with their own key. The key is made here, shown once
 * and kept nowhere in the page. The feed says who may see this. */
const api = {key: '', info: null, sure: false, error: '', note: ''};
async function keyInfo() { if (!feed || !feed.results_api || api.info) return; const mine = session; try { const j = await (await call('/results-key')).json(); if (session !== mine) return; api.info = j; } catch { if (session !== mine) return; api.error = "We couldn't check your key. Press Refresh."; } render(); }
function results() {
  if (!feed.results_api) return '';
  const g = feed.results_api, i = api.info || {}, list = rows => `<dl>${rows.map(([a, b]) => `<dt><code>${esc(a)}</code></dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
  return `<h2 id="api">Send results from your own system</h2><div class="box api"><p>Your system can send each result here as it happens, instead of someone marking it by hand. It shows on that person within a minute.</p>
    <h3>Your key</h3>${api.key ? `<p>Copy it now. It is shown only once.</p><div class="key"><code id="newkey">${esc(api.key)}</code><button class="btn ghost" data-api="copy">${esc(api.note || 'Copy')}</button></div>`
      : !api.info ? '' : `<p>${i.exists ? `The key in use ends in ${esc(i.last4)}, made ${esc(stamp(i.at))}${i.by ? ' by ' + esc(i.by) : ''}.` : 'No key yet.'}${api.sure ? ' A new key stops the old one right away.' : ''}</p>
      <div class="save"><button class="btn" data-api="make">${!i.exists ? 'Make a key' : api.sure ? 'Yes, replace the key' : 'Make a new key'}</button>${api.sure ? '<button class="btn ghost" data-api="keep">Keep the old one</button>' : ''}</div>`}
    ${api.error ? `<div class="err" role="alert">${esc(api.error)}</div>` : ''}
    <details data-t="api"><summary>Guide for your developer</summary>
    ${list(g.basics)}<h3>Fields</h3>${list(g.fields)}<h3>Example</h3><pre>${esc(g.example)}</pre><p>A good call gets this back:</p><pre>${esc(g.answer)}</pre>
    <h3>Replies</h3>${list(g.replies)}<p>${esc(g.note)}</p></details></div>`;
}
function workspace() {
  const real = feed.leads.filter(p => !p.is_test), tests = feed.leads.filter(p => p.is_test), n = f => real.filter(f).length;
  const live = n(p => via(p) === 'live_transfer'), missed = n(p => via(p) === 'transfer_missed'), signed = n(p => p.status.signed), shown = real.filter(FILTERS[filter][1]);
  const stats = [[n(p => p.kind === 'phone'), 'By phone'], [n(p => p.kind === 'survey'), 'By survey'], [live + missed, 'Calls to your team'], [live + missed ? Math.round(live / (live + missed) * 100) + '%' : '0', 'Calls you answered'], [n(p => result(p) === 'Accepted' || p.status.signed), 'Accepted'], [signed, 'Signed']];
  const s = feed.showcase, before = !real.length;
  return `<h1>Every person we sent you</h1><p>Phone and survey are counted apart. Mark each result here so the ads learn who to look for.</p>
    ${s ? `<nav class="chips" aria-label="On this page"><a href="#people">People</a><a href="#page">The page</a><a href="#ads">The ads</a>${feed.results_api ? '<a href="#api">Send results</a>' : ''}</nav>` : ''}
    ${error && !open ? `<div class="err" role="alert">${esc(error)}</div>` : ''}<div class="stats">${stats.map(s => `<div class="stat"><b>${esc(s[0])}</b><span>${s[1]}</span></div>`).join('')}</div>
    ${real.length ? `<div class="two"><div class="box"><h3>When the accident happened</h3>${bars(Object.keys(WHEN).map(k => [WHEN[k], n(p => when(p) === k)]))}</div>
      <div class="box"><h3>Your results so far</h3>${bars([['Not marked yet', n(p => !result(p))], ...feed.statuses.map(s => [s, n(p => result(p) === s)])])}</div></div>` : ''}
    ${channels()}<h2 id="people">People</h2>${real.length ? `<div class="chips" role="group" aria-label="Show">${FILTERS.map((f, i) => `<button data-f="${i}" aria-pressed="${i === filter}">${f[0]}</button>`).join('')}</div>` + (shown.map(person).join('') || '<div class="empty">Nobody matches this view.</div>')
      : '<div class="empty">Nobody yet. People show up here once the campaign is live.</div>'}
    ${tests.length ? `<h2>Test entries</h2><p>Made by us to check the path. Left out of every count above.</p>${tests.map(person).join('')}` : ''}${results()}${showcase(before)}`;
}
const signIn = () => `<form class="signin" id="login"><h1>Sign in</h1><p>Enter your work email and we'll send you a 6-digit code. No password.</p>
  <label for="email">Work email</label><input id="email" type="email" name="email" autocomplete="email" required value="${esc(email)}"${codeSent ? ' readonly' : ''}>
  ${codeSent ? '<label for="code">6-digit code</label><input id="code" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>' : ''}
  <div class="save"><button class="btn">${codeSent ? 'Open workspace' : 'Email me a code'}</button>${codeSent ? '<button class="btn ghost" type="button" id="resend">Send a new code</button>' : ''}</div>
  ${error ? `<div class="err" role="alert">${esc(error)}</div>` : ''}${notice ? `<div class="note" role="status">${esc(notice)}</div>` : ''}</form>`;

function render() {
  const opened = [...main.querySelectorAll('details[open]')].map(d => d.dataset.t);
  $('#refresh').hidden = $('#lock').hidden = !session; $('#updated').textContent = feed ? 'Updated ' + stamp(feed.generated_at) : '';
  main.innerHTML = !session ? signIn() : !feed ? `<div class="empty">${esc(error || 'Loading')}</div>` : workspace();
  main.querySelectorAll('[data-w]').forEach(e => { e.style.width = e.dataset.w + '%'; });
  main.querySelectorAll('details').forEach(d => { d.open = opened.includes(d.dataset.t); });
}
async function send(path, data) { return (await call(path, {method: 'POST', body: JSON.stringify(data)})).json(); }
main.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.f) { filter = +t.dataset.f; return render(); }
  if (t.dataset.open) { open = open === t.dataset.open ? '' : t.dataset.open; error = notice = ''; render(); const b = main.querySelector(`[data-open="${CSS.escape(t.dataset.open)}"]`); if (b) b.focus(); return; }
  if (t.dataset.play) {
    const k = t.dataset.play, [id, i] = k.split('/'), mine = session; audio[k] = 'wait'; render();
    try { const b = await (await call(`/basic/calls/${encodeURIComponent(id)}/${i}/audio`)).blob(); if (session !== mine) return; audio[k] = URL.createObjectURL(b); } catch { if (session !== mine) return; audio[k] = 'fail'; }
    return render();
  }
  if (t.dataset.api) {
    const what = t.dataset.api, mine = session; api.error = '';
    if (what === 'keep') api.sure = false;
    else if (what === 'copy') { try { await navigator.clipboard.writeText(api.key); api.note = 'Copied'; } catch { api.error = 'Select the key and copy it by hand.'; } }
    else if ((api.info || {}).exists && !api.sure) api.sure = true;
    else { t.disabled = true; try { const j = await send('/results-key', {}); if (session !== mine) return; api.key = j.key; api.info = {exists: true, last4: j.last4, at: j.at, by: j.by}; } catch (x) { if (session !== mine) return; if (x.status === 401) return signOut('Your session ended. Sign in again.'); api.error = 'That did not work. Try again.'; } api.sure = false; }
    return render();
  }
  if (t.id === 'resend') { error = notice = ''; try { await send('/login', {email}); notice = 'A new code is on its way.'; } catch (x) { error = x.message; } render(); }
});
main.addEventListener('input', e => { const f = e.target.closest('form[data-id]'); if (f) drafts[f.dataset.id] = {status: f.status.value, note: f.note.value}; });
main.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target; error = notice = '';
  if (f.id === 'login') {
    email = f.email.value.trim().toLowerCase();
    try {
      if (codeSent) { const j = await send('/verify', {email, code: f.code.value.trim()}); session = j.session; sessionStorage.setItem(KEY, session); codeSent = false; return load(); }
      await send('/login', {email}); codeSent = true; notice = 'Check your email for the code.';
    } catch (x) { error = x.message; }
    render(); const c = $('#code'); if (c) c.focus(); return;
  }
  const id = f.dataset.id; if (!id) return;
  const data = {status: f.status.value, consult_date: null, signed: f.status.value === 'Signed', note: f.note.value};
  drafts[id] = {status: data.status, note: data.note}; saving = id; render();
  try { await send(`/basic/leads/${encodeURIComponent(id)}/status`, data); delete drafts[id]; saving = ''; await load(true); notice = 'Saved.'; }
  catch (x) { saving = ''; if (x.status === 401) return signOut('Your session ended. Sign in again.'); error = 'That did not save. Try again.'; }
  render();
});
$('#refresh').addEventListener('click', () => load()); $('#lock').addEventListener('click', () => signOut('')); load();
