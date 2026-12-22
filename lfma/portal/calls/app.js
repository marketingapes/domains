/* Perspective · Transfer proof (Kyle 2026-12-16: "that way we know we did our job").
 * A read-only page: every call we transferred to the firm's intake line, recorded by CallRail, with talk time and a
 * play link. Nothing on this page can change anything; the hub serves it as GET only.
 * Data: GET <hub>/portal/<client>/transfer-calls with the session header (sessionStorage only, one firm per page).
 * Demo: body data-demo="<file>.json" loads a fictional firm from that file instead, with no sign-in, and plays the
 * demo recordings beside it. A demo page never talks to the hub. */
const body = document.body, hub = body.dataset.hub, client = body.dataset.client, demo = body.dataset.demo || '';
const main = document.querySelector('#main'), KEY = 'perspective-session-' + client, RELOAD_SECONDS = 120;
let session = demo ? 'demo' : (sessionStorage.getItem(KEY) || ''), feed = null, error = '', notice = '', email = '', codeSent = false;
let filter = 'real', playing = '', timer = null;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp = v => { const d = new Date(v); return !v || isNaN(d) ? '' : d.toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}); };
const talk = s => { s = Number(s) || 0; const m = Math.floor(s / 60), r = s % 60; return m ? m + ' min ' + (r ? r + ' s' : '') : r + ' s'; };
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const callrailPlayer = u => /^https:\/\/app\.callrail\.com\/calls\/CAL[0-9a-f]{32}\/recording\?access_key=[0-9a-f]{16,64}$/.test(u || '') ? u : '';
const demoAudio = u => demo && /^audio\/[\w-]+\.mp3$/.test(u || '') ? u : '';

async function post(path, payload) {
  const r = await fetch(hub + '/portal/' + client + path, {method: 'POST', cache: 'no-store', credentials: 'omit',
    headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'That did not work. Try again.');
  return j;
}
function signOut(msg) { session = ''; feed = null; sessionStorage.removeItem(KEY); error = msg || ''; clearTimeout(timer); render(); }

async function load(quiet) {
  if (!session) return render();
  try {
    const r = demo ? await fetch(demo, {cache: 'no-store'})
      : await fetch(hub + '/portal/' + client + '/transfer-calls', {headers: {Authorization: 'Bearer ' + session}, cache: 'no-store', credentials: 'omit'});
    if (!demo && (r.status === 401 || r.status === 403)) return signOut(r.status === 403 ? 'Your access does not include this view.' : 'Your session ended. Sign in again.');
    if (!r.ok) throw new Error('The calls could not load. Try Refresh.');
    feed = await r.json();
    if (demo) feed.generated_at = new Date().toISOString();   // the demo file is fixed; its clock is the page's
    if (!quiet) error = '';
  } catch (e) { if (!quiet || !feed) error = e.message || 'The calls could not load.'; }
  render();
  clearTimeout(timer); timer = setTimeout(() => load(true), RELOAD_SECONDS * 1000);
}

function shown() {
  return feed.calls.filter(c => filter === 'all' || (filter === 'real' ? !c.is_test : filter === 'long' ? !c.is_test && c.real_conversation : !c.is_test && !c.answered));
}

function callCard(c, i) {
  const line = feed.real_conversation_seconds, id = 'call-' + i;
  const tags = [c.is_test ? '<span class="badge off">Our test call</span>' : '',
    c.real_conversation ? `<span class="badge ok">${esc(Math.round(line / 60))}+ min conversation</span>` : '',
    !c.answered ? '<span class="badge off">' + (c.voicemail ? 'Voicemail' : 'Not answered') + '</span>' : '',
    c.has_recording ? '<span class="badge rec">Recorded</span>' : ''].join('');
  const audio = demoAudio(c.audio), pre = demoAudio(c.prequal_audio), link = callrailPlayer(c.player);
  const player = (src, key, label) => playing === key ? `<div><p class="muted">${esc(label)}</p><audio controls autoplay src="${esc(src)}" preload="none"></audio></div>`
    : `<button class="btn${key.endsWith('-pre') ? ' ghost' : ''}" data-play="${key}">${esc(label)}</button>`;
  const play = audio ? player(audio, id, 'Play the transfer') + (pre ? player(pre, id + '-pre', 'Play the screening call') : '')
    : link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Play the call</a>`
    : demo && c.has_recording ? '<p class="muted">In a firm\'s live view this plays the real call.</p>'
    : c.has_recording ? '<p class="muted">The recording needs access to contact details.</p>' : '<p class="muted">No recording for this call.</p>';
  return `<article class="lead" id="${id}"><div class="row"><div><b>${esc(stamp(c.at))}</b>
      <p class="muted">${esc([c.line, c.answered_by ? 'answered by ' + c.answered_by.toLowerCase() : ''].filter(Boolean).join(' · '))}</p></div>
      <div class="talk"><b>${esc(talk(c.seconds))}</b><span class="muted">talk time</span></div></div>
    <div class="kind">${tags}</div>
    ${c.summary ? `<p class="summary">${esc(c.summary)}</p>` : ''}
    <div class="save">${play}</div></article>`;
}

function view() {
  const t = feed.counts, line = feed.real_conversation_seconds;
  const stats = [['', t.transfers, 'Calls transferred to you'], ['', t.answered, 'Answered by your team'],
    ...(line ? [[' win', t.real_conversations, Math.round(line / 60) + '+ minute conversations']] : []), ['', t.talk_minutes, 'Minutes on the phone']];
  const chips = [['real', 'All transfers'], ...(line ? [['long', Math.round(line / 60) + '+ minute calls']] : []), ['missed', 'Not answered'], ['all', 'Include our test calls']];
  const list = shown();
  return `${demo ? '<div class="notice" role="note">Demo view. Copperline Injury Law and every caller on this page are made up. A real firm sees its own calls here.</div>' : ''}<section class="hero"><h1>Every call we sent you</h1>
      <p>${t.transfers ? `${plural(t.transfers, 'person was', 'people were')} transferred live to your intake line${t.last_call_at ? ', most recently ' + esc(stamp(t.last_call_at)) : ''}. Press play to hear any call.` : 'No transfers yet. Each one appears here within about 15 minutes.'}</p></section>
    <div class="stats">${stats.map(s => `<div class="stat${s[0]}"><b>${esc(s[1] ?? '—')}</b><span>${esc(s[2])}</span></div>`).join('')}</div>
    <div class="bar"><div class="chips">${chips.map(([k, n]) => `<button class="chip" data-filter="${k}" aria-pressed="${filter === k}">${esc(n)}</button>`).join('')}</div></div>
    ${list.length ? list.map(c => callCard(c, feed.calls.indexOf(c))).join('') : '<div class="empty">No calls in this view.</div>'}
    <p class="notes">${Object.values(feed.data_notes || {}).map(esc).join(' ')} This page is read-only.</p>`;
}

function signInView() {
  return `<form class="signin" id="login"><h1>Sign in</h1><p>Enter your work email. We email you a 6-digit code. No password.</p>
    <label for="email">Work email</label><input id="email" type="email" name="email" autocomplete="email" required value="${esc(email)}"${codeSent ? ' readonly' : ''}>
    ${codeSent ? '<label for="code">6-digit code</label><input id="code" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>' : ''}
    <div class="save"><button class="btn" type="submit">${codeSent ? 'Open the calls' : 'Email me a code'}</button></div>
    ${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}</form>`;
}

function render() {
  document.querySelector('#refresh').hidden = !session;
  document.querySelector('#lock').hidden = !session || !!demo;
  document.querySelector('#updated').textContent = feed ? 'Updated ' + stamp(feed.generated_at) : '';
  if (!session) { main.innerHTML = signInView(); return; }
  if (!feed) { main.innerHTML = `<div class="empty">${error ? esc(error) : 'Loading…'}</div>`; return; }
  main.innerHTML = view();
}

main.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.filter) { filter = b.dataset.filter; return render(); }
  if (b.dataset.play) { playing = b.dataset.play; return render(); }
});
main.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target; if (f.id !== 'login') return;
  email = f.email.value.trim().toLowerCase(); error = notice = '';
  try {
    if (codeSent) { const j = await post('/verify', {email, code: f.code.value.trim()}); session = j.session; sessionStorage.setItem(KEY, session); codeSent = false; return load(); }
    await post('/login', {email}); codeSent = true; notice = 'Check your email for the code.';
  } catch (err) { error = err.message; }
  render(); const c = document.querySelector('#code'); if (c) c.focus();
});
document.querySelector('#refresh').addEventListener('click', async e => {
  const b = e.currentTarget; b.disabled = true; b.textContent = 'Refreshing…'; await load(); b.disabled = false; b.textContent = 'Refresh';
});
document.querySelector('#lock').addEventListener('click', () => signOut(''));
load();
