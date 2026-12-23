/* Phillips, Rideshare (campaign PLG-RIDESHARE-SA-001): how the campaign is set up, everyone who signed up, what they told us,
 * their consent, the firm's answer on each one, each ad, and the firm's notes. The page ships with no data. After the emailed code, GET <hub>/portal/plg/basic
 * ?campaign=rideshare gives the people, a result is saved with POST .../basic/leads/<id>/status, and a note with POST .../requests. The session is the
 * same one the firm's other campaign pages use. With data-sample="on" (the preview) it shows made-up people and calls
 * nothing; that page's own policy also refuses every connection. Copy says people. */
import {currentSession, signIn} from '/portal/request/signin.js';

const $ = s => document.querySelector(s), body = document.body, main = $('#main');
const hub = body.dataset.hub, client = body.dataset.client, SAMPLE = body.dataset.sample === 'on', CAMPAIGN_ID = 'PLG-RIDESHARE-SA-001', RELOAD = 120000;
let session = SAMPLE ? 'sample' : currentSession(client), feed = null, error = '', notice = '', filter = 'all', open = '', saving = '', timer = null,
  noteDraft = '', noteError = '', noteSaid = '', noteBusy = false;
const drafts = {};   // unsaved answers, so a refresh never wipes what someone is typing

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const day = v => { const d = new Date(v); return !v || isNaN(d) ? '' : d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'}); };
const stamp = v => { const d = new Date(v); return !v || isNaN(d) ? '' : d.toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}); };
const phone = v => { const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(v || ''); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : v || ''; };
const people = n => n + (n === 1 ? ' person' : ' people'), have = n => n === 1 ? 'has' : 'have';
const usd = v => '$' + Number(v).toLocaleString('en-US', {maximumFractionDigits: 0});

/* What they told us: [label, key, wording for each stored answer]. An answer with no wording here shows as it was stored. */
const ASKED = [
  ['Ride app', 'app', {uber: 'Uber', lyft: 'Lyft', other: 'Something else', not_sure: 'Not sure'}],
  ['When', 'year', {'2022_or_later': '2022 or later', '2022_plus': '2022 or later', before_2022: 'Before 2022', pre_2022: 'Before 2022', not_sure: 'Not sure'}],
  ['Who they told', 'told', {rideshare_company: 'Uber or Lyft', police: 'The police', medical: 'A doctor or therapist', friend_family: 'A friend or family member', nobody_yet: 'Nobody yet', yes: 'Someone', no: 'Nobody yet', skip: 'Would rather not say'}],
  ['Ride receipt', 'receipt', {yes: 'Can have it emailed from the app', not_sure: 'Not sure how to get it', unsure: 'Not sure how to get it', no: 'Can\'t get it'}],
  ['Lawyer', 'lawyer', {no: 'No lawyer, now or before', now: 'Has one now', handling: 'Has one now', before: 'Had one before', prior: 'Had one before'}],
  ['Best time to call', 'best_time', {any: 'Any time'}]
];
const say = (map, v) => map[v] || String(v || '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

const answerOf = p => p.status.signed ? 'Signed' : p.status.status;            // Working, Turned down, Signed or nothing yet
/* Why someone was turned down: the note saved here, or the reason on the firm's own report ("Turned Down · reason"). */
const whyOf = p => answerOf(p) !== 'Turned down' ? '' : p.status.source === 'portal' ? (p.status.note == null ? 'Reason needs more access to see' : p.status.note) : ((p.delivery || {}).firm_report_status || '').split(' · ').slice(1).join(' · ');
const BADGE = {'Signed': 'ok', 'Turned down': 'off', 'Working': 'blue'}, WAITING = 'No answer yet';
const SITE = 'https://besttortlawyers.com/phillips/rider-review/', out = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
/* Where the person is on the way to the firm. Only what is on record: nobody is called sent before we posted them. */
const sentLine = p => { const d = p.delivery || {}; return d.via === 'litify' ? 'On your Litify report' : d.via === 'litify_post' ? 'Sent to your Litify ' + day(d.at) : 'Saved, waiting for your rideshare connection'; };
const FILTERS = [['all', 'Everyone'], ['', WAITING], ['Working', 'Working'], ['Turned down', 'Turned down'], ['Signed', 'Signed']];

function signOut(msg) { session = ''; feed = null; open = ''; sessionStorage.removeItem('perspective-session-' + client); clearTimeout(timer); for (const k in drafts) delete drafts[k]; noteDraft = noteError = noteSaid = ''; noteBusy = false; error = msg || ''; render(); }
async function load(quiet) {
  if (SAMPLE) { feed = (await import('/portal/phillips/preview/sample.js')).sample(new URLSearchParams(location.search).get('day') === 'one'); return render(); }
  if (!session) return render();
  const mine = session;
  try {
    const r = await fetch(`${hub}/portal/${client}/basic?campaign=rideshare`, {headers: {Authorization: 'Bearer ' + session}, cache: 'no-store', credentials: 'omit'});
    if (session !== mine) return;
    if (r.status === 401 || r.status === 403) return signOut(r.status === 403 ? 'This email does not have access to this page.' : 'Your session ended. Sign in again.');
    const j = r.ok ? await r.json() : {};
    if (session !== mine) return;
    if (j.campaign_id !== CAMPAIGN_ID) throw new Error();   // never another campaign's people here
    feed = j; if (!quiet) error = '';
  } catch { if (session !== mine) return; if (!quiet || !feed) error = 'The page could not load. Press Refresh to try again.'; }
  if (!quiet || !(main.contains(document.activeElement) && /^(SELECT|TEXTAREA)$/.test(document.activeElement.tagName))) render();
  clearTimeout(timer); timer = setTimeout(() => load(true), RELOAD);
}

function form(p) {
  const last = p.status.source === 'portal' && p.status.at ? `Saved ${esc(stamp(p.status.at))}${p.status.by ? ' by ' + esc(p.status.by) : ''}`
    : p.status.status ? `From your ${esc((p.delivery || {}).firm_report || 'Litify report')}. Save here to change it.` : '';
  if (p.is_test) return '<h3>Test entry</h3><p>We made this one to check that everything arrives. It is not a person and is not counted anywhere.</p>';
  if (!feed.viewer.can_edit) return `<h3>Your answer</h3><p>${esc(answerOf(p) || WAITING)}</p>`;
  const d = drafts[p.lead_uid] || {status: answerOf(p), note: p.status.source === 'portal' ? (p.status.note == null ? 'Reason needs more access to see' : p.status.note) : whyOf(p)};
  return `<form data-id="${esc(p.lead_uid)}"><h3>Your answer</h3><label for="st">Where does this person stand?</label><select id="st" name="status" required><option value="">${WAITING}</option>${feed.statuses.map(s => `<option${d.status === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
    <label for="nt">If turned down, why? You can also leave a note.</label><textarea id="nt" name="note" maxlength="1000">${esc(d.note)}</textarea>
    <div class="save"><button class="btn"${saving === p.lead_uid ? ' disabled' : ''}>${saving === p.lead_uid ? 'Saving' : 'Save'}</button><span class="saved">${last}</span></div>
    ${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}</form>`;
}
function person(p) {
  const on = open === p.lead_uid, a = answerOf(p), why = whyOf(p), t = p.answers || {}, c = p.consent || {};
  const head = `<button class="lead-head" data-open="${esc(p.lead_uid)}" aria-expanded="${on}"><span class="who"><b>${esc(p.name || (feed.viewer.contact ? 'Name not given' : 'Name hidden'))}</b><span>${esc([p.state, 'signed up ' + day(p.first_seen)].filter(Boolean).join(' · '))}</span><span>${esc(sentLine(p))}</span>${why ? `<span class="why">${esc(why)}</span>` : ''}</span>
    ${p.is_test ? '<span class="badge">Test</span>' : `<span class="badge ${a ? BADGE[a] || '' : 'new'}">${esc(a || WAITING)}</span>`}</button>`, box = `<article class="lead${p.is_test ? ' test' : ''}">${head}`;
  if (!on) return box + '</article>';
  const row = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  const cert = SAMPLE ? 'Opens here on the live page' : /^https:\/\/cert\.trustedform\.com\/[A-Za-z0-9]+$/.test(c.certificate || '') ? `<a href="${esc(c.certificate)}" target="_blank" rel="noopener noreferrer">Open the certificate</a>` : 'No certificate on record';
  const told = !feed.viewer.contact ? '' : `${t.voicemail_ok === 'no' ? '<p class="novm">Please don\'t leave a voicemail.</p>' : ''}<h3>What they told us</h3><dl>${ASKED.map(([l, k, map]) => row(l, t[k] ? esc(say(map, t[k])) : '')).join('')}</dl>
    <h3>Reach them</h3><dl>${row('Phone', p.phone ? `<a href="tel:${esc(p.phone.replace(/[^+0-9]/g, ''))}">${esc(phone(p.phone))}</a>` : '')}${row('Email', p.email ? `<a href="mailto:${esc(encodeURI(p.email))}">${esc(p.email)}</a>` : '')}${row('State', esc(p.state))}${row('Asked for help', esc(stamp(p.first_seen)))}${row('Delivery', esc(sentLine(p)))}</dl>
    <h3>Consent</h3><dl>${row('Agreed', esc(stamp(c.at)))}${row('Proof', cert)}</dl>${c.text ? `<details><summary>What they agreed to</summary><div class="said">${esc(c.text)}</div></details>` : ''}`;
  return `${box}<div class="lead-body"><section class="contact">${told || '<p>Names, phone numbers, answers and consent need more access. Ask Marketing Apes to turn it on for you.</p>'}</section><section class="form">${form(p)}</section></div></article>`;
}

/* How the campaign is set up, in plain words. Paused until the ad account reports the first spend. */
function setup() {
  const on = feed.ad_report && feed.ad_report.spend_total != null, planned = SAMPLE || Date.now() < Date.UTC(2026, 11, 29, 8);
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  return `<h2>Campaign</h2><div class="card contact"><dl>
    ${row('Ads', `One Facebook and Instagram campaign with two groups. ${out(SITE + 'ads/', 'See the ads')}`)}
    ${row('Group 1', `Everywhere except California, Colorado and Texas. ${out(SITE, 'Open the page')}`)}
    ${row('Group 2', `California. ${out(SITE + 'california/', 'Open the California page')}`)}
    ${row('Status', on ? 'The ads are running.' : 'The ads are paused.' + (planned ? ' Planned start: Monday, December 28.' : ''))}
    ${row('What counts', 'A conversion is a person reaching the thank-you page. Who qualified and who signed stay on this page.')}</dl></div>`;
}
function adsTable() {
  const r = feed.ad_report; if (!r || !r.rows.length) return '';
  const money = a => a.spend != null ? usd(a.spend) : r.spend_total == null ? 'Starts with the ads' : 'None yet';
  const cols = [['Ad', a => a.ad], ['Page', a => a.page || 'Not known'], ['Thank-you visits', a => a.people], ['Qualified', a => a.qualified], ['Signed', a => a.signed]];
  if (r.show_spend) cols.push(['Ad spend', money], ['Cost per signed', a => a.cost_per_signed != null ? usd(a.cost_per_signed) : a.signed ? 'Not in yet' : 'None yet']);
  return `<h2>Each ad</h2><div class="card"><table class="ads"><thead><tr>${cols.map(([h]) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${r.rows.map(a => `<tr>${cols.map(([h, get]) => `<td data-label="${h}">${esc(get(a))}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="small">A thank-you visit is one person who finished the form. Qualified means every answer fits; the others need a closer look from you. Tests are never counted.${r.spend_as_of ? ' Ad spend through ' + esc(day(r.spend_as_of + 'T12:00:00')) + '.' : ''}</p></div>`;
}
function notesBox() {
  if (!feed.notes) return '';
  return `<h2>Notes and changes</h2><div class="card"><form id="note"><label for="nb">Anything to change on this campaign?</label><textarea id="nb" name="note" maxlength="2000" required>${esc(noteDraft)}</textarea>
    <div class="save"><button class="btn"${noteBusy ? ' disabled' : ''}>${noteBusy ? 'Sending' : 'Send'}</button>${noteSaid ? `<span class="notice" role="status">${esc(noteSaid)}</span>` : ''}</div>${noteError ? `<div class="error" role="alert">${esc(noteError)}</div>` : ''}</form>
    ${feed.notes.length ? `<ul class="note-list">${feed.notes.map(n => `<li><div class="said">${esc(n.note)}</div><small>${esc([n.by, stamp(n.at)].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>` : ''}</div>`;
}

function page() {
  const all = feed.leads.filter(p => !p.is_test), tests = feed.leads.filter(p => p.is_test), n = a => all.filter(p => answerOf(p) === a).length;
  const signed = n('Signed'), down = n('Turned down'), working = n('Working'), waiting = all.length - signed - down - working, m = feed.marketing, r = feed.ad_report || {};
  const saved = all.filter(p => (p.delivery || {}).via === 'waiting').length;
  const spent = r.spend_total != null ? r.spend_total : m && m.spend_as_of ? m.spend_total : null, cost = signed && spent != null ? usd(spent / signed) : '';
  const stats = [[all.length, 'Signed up', ''], [signed, 'Signed with you', 'win'], [down, 'Turned down', ''], [working, 'Working', ''], [waiting, WAITING, waiting ? 'hot' : '']];
  if (m) stats.push([cost || (signed ? 'Not in yet' : 'None yet'), 'Cost per signed', cost ? '' : 'na']);
  const day1 = SAMPLE ? `<p class="day">${all.length ? '<a href="?day=one">See this page on the first day, before anyone signs up</a>' : '<a href="?">Back to the sample people</a>'}</p>` : '';
  const tiles = `<div class="stats">${stats.map(([v, l, c]) => `<div class="stat ${c}"><b${c === 'na' ? ' class="none"' : ''}>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
  const err = error && !open ? `<div class="error" role="alert">${esc(error)}</div>` : '';
  const testList = tests.length ? `<h2>Test entries</h2>${tests.map(person).join('')}` : '';
  const hidden = feed.viewer.contact || SAMPLE || !feed.leads.length ? '' : '<p class="notes">Names, phone numbers and answers are hidden for your access. Ask Marketing Apes to turn them on for you.</p>';
  if (!all.length) return `<h1>Rideshare</h1>${day1}${err}<div class="truth">Nobody has signed up yet.<small>Each person shows here as soon as they finish the form, with what they told us, their consent, and a place for your answer.</small></div>${tiles}${setup()}${adsTable()}${hidden}${testList}${notesBox()}`;
  const parts = [`<b>${people(all.length)}</b> ${have(all.length)} signed up.`, signed ? `<b>${signed}</b> signed with you.` : '<b>None signed with you yet.</b>'];
  if (down) parts.push(`<b>${down}</b> turned down.`);
  if (working) parts.push(`You are working on <b>${working}</b>.`);
  if (waiting) parts.push(`<b>${waiting}</b> ${have(waiting)} no answer yet.`);
  if (saved) parts.push(`<b>${saved}</b> ${saved === 1 ? 'is' : 'are'} saved, waiting for your rideshare connection.`);
  const why = {}; all.forEach(p => { if (answerOf(p) === 'Turned down') { const w = whyOf(p) || 'No reason given'; why[w] = (why[w] || 0) + 1; } });
  const shown = all.filter(p => filter === 'all' || answerOf(p) === filter);
  return `<h1>Rideshare</h1>${day1}${err}<div class="truth">${parts.join(' ')}<small>An answer you save here comes first. Until then we show your latest Litify report.</small></div>${tiles}${setup()}${adsTable()}
    ${hidden}<h2>People</h2><div class="bar"><div class="chips" role="group" aria-label="Show">${FILTERS.map(([k, l]) => `<button class="chip" data-filter="${esc(k)}" aria-pressed="${filter === k}">${esc(l)}</button>`).join('')}</div></div>
    ${shown.map(person).join('') || '<div class="empty">Nobody here right now.</div>'}
    ${down ? `<h2>Why people were turned down</h2><div class="card"><ul class="why-list">${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([w, k]) => `<li><span>${esc(w)}</span><b>${k}</b></li>`).join('')}</ul></div>` : ''}
    ${testList}${notesBox()}`;
}
function render() {
  $('#refresh').hidden = $('#lock').hidden = SAMPLE || !session;
  $('#updated').textContent = feed && !SAMPLE ? 'Updated ' + stamp(feed.generated_at) : '';
  if (!session) {
    signIn({hub, client, mount: main, onSignedIn: s => { session = s; error = ''; load(); }});
    if (error) { const d = document.createElement('div'); d.className = 'error'; d.setAttribute('role', 'alert'); d.textContent = error; main.querySelector('form').append(d); }
    return;
  }
  main.innerHTML = feed ? page() : `<div class="empty">${esc(error || 'Loading')}</div>`;
}

main.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.filter != null) { filter = t.dataset.filter; render(); main.querySelector(`[data-filter="${filter}"]`).focus(); }
  else if (t.dataset.open) { open = open === t.dataset.open ? '' : t.dataset.open; error = notice = ''; render(); main.querySelector(`[data-open="${CSS.escape(t.dataset.open)}"]`).focus(); }
});
main.addEventListener('input', e => { if (e.target.id === 'nb') noteDraft = e.target.value; const f = e.target.closest('form[data-id]'); if (f) drafts[f.dataset.id] = {status: f.elements.status.value, note: f.elements.note.value}; });
main.addEventListener('submit', async e => {
  const f = e.target, id = f.dataset.id; if (f.id === 'note') return sendNote(e); if (!id) return;   // the sign-in form looks after itself
  e.preventDefault(); error = notice = '';
  const d = drafts[id] = {status: f.elements.status.value, note: f.elements.note.value.trim()};
  if (d.status === 'Turned down' && !d.note) { error = 'Add a few words on why, so we send you better matches.'; render(); return $('#nt').focus(); }
  if (SAMPLE) {
    const p = feed.leads.find(x => x.lead_uid === id); p.status = {status: d.status, signed: d.status === 'Signed', note: d.note, source: 'portal', at: '', by: ''};
    delete drafts[id]; notice = 'This is a sample, so nothing was saved.'; return render();
  }
  saving = id; render(); const mine = session;
  try {
    const r = await fetch(`${hub}/portal/${client}/basic/leads/${encodeURIComponent(id)}/status?campaign=rideshare`, {method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session}, body: JSON.stringify({status: d.status, signed: d.status === 'Signed', note: d.note})});
    if (session !== mine) return;
    saving = '';
    if (r.status === 401) return signOut('Your session ended. Sign in again.');
    if (!r.ok) throw new Error();
    delete drafts[id]; notice = 'Saved.'; await load();
  } catch { if (session !== mine) return; saving = ''; error = 'That did not save. Try again.'; render(); }
});
async function sendNote(e) {
  e.preventDefault(); if (noteBusy) return; noteError = noteSaid = '';
  const note = noteDraft.trim(); if (note.length < 2) { noteError = 'Write your note first.'; return render(); }
  if (SAMPLE) { feed.notes.unshift({id: 'sample', note, by: 'you', at: ''}); noteDraft = ''; noteSaid = 'This is a sample, so nothing was sent.'; return render(); }
  noteBusy = true; render(); const mine = session;
  try {
    const r = await fetch(`${hub}/portal/${client}/requests`, {method: 'POST', cache: 'no-store', credentials: 'omit', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session},
      body: JSON.stringify({kind: 'note', campaign: 'rideshare', case_type: 'Note', notes: note})});
    if (session !== mine) return;
    noteBusy = false;
    if (r.status === 401) return signOut('Your session ended. Sign in again.');
    if (!r.ok) throw new Error();
    const j = await r.json(); feed.notes.unshift({id: j.request_id, note: j.note, by: j.by, at: j.at}); noteDraft = ''; noteSaid = 'Sent to Kyle.';
  } catch { if (session !== mine) return; noteBusy = false; noteError = 'That did not send. Try again.'; }
  render();
}
$('#refresh').addEventListener('click', () => load()); $('#lock').addEventListener('click', () => signOut('')); load();
