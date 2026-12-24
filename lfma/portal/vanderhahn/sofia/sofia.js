/* Sofia scheduling (Kyle 2026-12-21): "get Devin to sign in ... connect through calendly ... in Perspective ... then
 * Sofia can schedule reviews". The firm owner connects their own Calendly (Calendly's sign-in page), picks the event
 * Sofia books, or disconnects. Template: every firm page sets data-client and data-hub on <body>.
 * Sign-in: the same session as the campaign pages (sessionStorage, this tab). Off the LFMA site it is a preview. */
import {currentSession, signIn} from '../signin.js';

const body = document.body, hub = body.dataset.hub, client = body.dataset.client;
const LIVE = /(^|\.)lawfirmmarketingapes\.com$/.test(location.hostname);
let session = LIVE ? currentSession(client) : '';
const state = document.querySelector('#state'), note = document.querySelector('#note');
document.querySelector('#mode').textContent = LIVE ? '' : 'Preview: nothing is saved';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function show(text, kind) { note.hidden = !text; note.className = 'note ' + (kind || 'ok'); note.textContent = text || ''; }

const back = new URLSearchParams(location.search).get('calendly');
if (back === 'connected') show('Calendly is connected.');
else if (back === 'cancelled') show('Calendly wasn\'t connected. You can try again below.', 'warn');
if (back) history.replaceState(null, '', location.pathname);

async function api(path, opts = {}) {
  const r = await fetch(hub + '/portal/' + client + path, {method: opts.method || 'GET', cache: 'no-store', credentials: 'omit',
    headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session}, body: opts.body ? JSON.stringify(opts.body) : undefined});
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('Your session ended. Sign in again on one of your campaign pages, then come back.');
  if (r.status === 403) throw new Error('Only an owner of this workspace can connect Calendly.');
  if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'That did not go through. Try again.');
  return j;
}

function render(s) {
  if (!s.configured) {
    state.innerHTML = '<span class="status">Not connected</span><p class="muted">Calendly connect is being switched on for your workspace. Check back soon.</p>';
    return;
  }
  if (!s.connected) {
    state.innerHTML = '<span class="status">Not connected</span><div class="actions"><button class="btn" id="connect" type="button">Connect Calendly</button></div>';
    document.querySelector('#connect').onclick = connect;
    return;
  }
  const types = s.event_types || [];
  state.innerHTML = '<span class="status on">Connected</span>' +
    (types.length ? '<p><b>Which event should Sofia book?</b></p><div class="events">' + types.map(t =>
      `<label><input type="radio" name="et" value="${esc(t.uri)}"${t.uri === s.event_type ? ' checked' : ''}><span>${esc(t.name)}<small>${esc(t.minutes ? t.minutes + ' minutes' : '')}</small></span></label>`).join('') +
      '</div>' : '<p class="muted">Your Calendly has no active events yet. Add one in Calendly, then disconnect and connect again.</p>') +
    `<div class="actions">${types.length ? '<button class="btn" id="save" type="button">Save</button>' : ''}<button class="btn plain" id="disconnect" type="button">Disconnect Calendly</button></div>` +
    (s.event_type ? '' : '<p class="muted">Sofia books nothing until you pick an event.</p>');
  const save = document.querySelector('#save');
  if (save) save.onclick = async () => {
    const picked = document.querySelector('input[name="et"]:checked');
    if (!picked) return show('Pick one event first.', 'warn');
    try { await api('/calendly/event-type', {method: 'POST', body: {event_type: picked.value}}); show('Saved. Sofia books this event.'); load(); }
    catch (e) { show(e.message, 'warn'); }
  };
  document.querySelector('#disconnect').onclick = async () => {
    try { await api('/calendly/disconnect', {method: 'POST'}); show('Calendly is disconnected. Sofia won\'t book anything.', 'warn'); load(); }
    catch (e) { show(e.message, 'warn'); }
  };
}

async function connect() {
  try { const j = await api('/calendly/start', {method: 'POST'}); location.assign(j.authorize_url); }
  catch (e) { show(e.message, 'warn'); }
}

async function load() {
  if (!LIVE) { render({configured: true, connected: false}); document.querySelector('#connect').disabled = true; return; }
  if (!session) {
    const card = document.querySelector('.card');
    card.hidden = true;
    const box = document.createElement('div'); card.after(box);
    signIn({hub, client, mount: box, title: 'Sign in to Sofia scheduling',
            onSignedIn: s => { session = s; box.remove(); card.hidden = false; load(); }});
    return;
  }
  try { render(await api('/calendly')); } catch (e) { show(e.message, 'warn'); }
}
load();
