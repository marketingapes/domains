/* Perspective for the SSDI firms (Kyle 2026-12-07): the same CRM page VanderHahn has, one per firm, in plain words.
 * What we handed you, who you reached, who is still waiting, who signed, and who to call first.
 * The page ships with zero data: leads come from GET <hub>/portal/<client>/basic with the session header, and a
 * status save is POST <hub>/portal/<client>/basic/leads/<lead>/status. The session lives in sessionStorage only.
 * One firm per page (body data-client); a firm's sign-in never opens another firm's page. */
import {groupPeople, statusFrom, numberLine, matchesNumber} from './people.js?v=20261222a';

const body = document.body, hub = body.dataset.hub, client = body.dataset.client, main = document.querySelector('#main');
const KEY = 'perspective-session-' + client;
/* A firm with several campaigns (Phillips, Kyle 2026-12-09) gets one view per campaign on the same page: body
 * data-campaigns="id|Label;id|Label". The pick rides in ?c= and is sent to the hub as ?campaign=. A page without
 * data-campaigns (Glassman, Go Referral) behaves exactly as before. */
const CAMPAIGNS = (body.dataset.campaigns || '').split(';').map(x => x.split('|')).filter(x => /^[a-z0-9-]{2,30}$/.test(x[0])).map(x => ({id: x[0], label: x[1] || x[0]}));
let campaign = CAMPAIGNS.length ? (CAMPAIGNS.find(c => c.id === new URLSearchParams(location.search).get('c')) || CAMPAIGNS[0]).id : '';
const qs = () => campaign ? '?campaign=' + encodeURIComponent(campaign) : '';
const SYSTEM = body.dataset.firmSystem || '';   // the firm's own system, named on the page ("Litify"); empty for the SSDI firms
const WAITING = body.dataset.waitingLabel || 'Waiting on a first call';
const CALL_FIRST_ON = body.dataset.callFirst !== 'off';
/* People page (Kyle 2026-12-22, "don't call people leads"): data-people="on" shows each person once, with the number the
 * firm's own system gave back when we sent them (data-record names that system) and where each status came from and when.
 * data-request-page is the firm's Request a campaign page, linked only for people the server says may use it. */
const PEOPLE = body.dataset.people === 'on', RECORD = PEOPLE ? body.dataset.record || '' : '';
const REQUEST_PAGE = /^\/portal\/[a-z0-9/-]+\/$/.test(body.dataset.requestPage || '') ? body.dataset.requestPage : '';
const W = PEOPLE ? {tab: 'People', who: 'Person ', id: 'Reference', sentTo: 'Sent to you', sentAt: 'Sent to you ', noOne: 'No one here yet.', noMatch: 'No one matches this view.',
    search: 'Search name, phone, state' + (RECORD ? ', ' + RECORD + ' number' : ''), label: 'Search people', where: 'Where does this person stand?', file: '-people-',
    first: 'People with no status yet come first, newest on top. Then people your team could not reach.', only: 'Only people we actually sent to your firm are listed.',
    view: 'Your access can view people but not change status.', produced: 'People sent to you', pack: 'Package', packNote: 'You paid for the package, not for ad spend. Ad spend on this campaign is ours.'}
  : {tab: 'Leads', who: 'Lead ', id: 'Lead ID', sentTo: 'Handed to you', sentAt: 'Handed to you ', noOne: 'No leads yet.', noMatch: 'No leads match this view.',
    search: 'Search name, phone, email, state', label: 'Search leads', where: 'Where is this lead?', file: '-leads-',
    first: 'People nobody has called yet come first, newest on top. Then people you have not reached yet.', only: 'Only leads actually handed to your firm are listed.',
    view: 'Your access can view leads but not change status.', produced: 'Leads handed to you', pack: 'Lead package', packNote: 'You paid for leads, not for ad spend. Ad spend on this campaign is ours.'};
const RELOAD_SECONDS = 120, CALL_FIRST = 10;
let session = sessionStorage.getItem(KEY) || '', feed = null, error = '', notice = '', email = '', codeSent = false;
let tab = 'leads', filter = 'all', search = '', saving = '', timer = null;
let open = location.hash.startsWith('#lead=') ? decodeURIComponent(location.hash.slice(6)) : '';
const drafts = {};   // lead_uid -> unsaved form values, so a background refresh never wipes what someone is typing

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => v == null ? '—' : '$' + Number(v).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
const day = v => { const d = new Date(v); return !v || isNaN(d) ? '—' : d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'}); };
const stamp = v => { const d = new Date(v); return !v || isNaN(d) ? '' : d.toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}); };
const words = s => String(s || '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const SOURCE = {facebook: 'Facebook / Instagram', tiktok: 'TikTok', google: 'Google', direct: 'Direct visit', website: 'Website form', legacy: 'Old lead list', litify: 'Your Litify report'};
const BADGE = {'New': 'new', 'Contacted': 'blue', 'Consult booked': 'blue', 'Retained': 'ok', 'Not a fit': 'off', 'No response': 'off'};
const VIA = {lawruler: 'Posted to your LawRuler', callgrid_no_call: 'Accepted by your call line, but no call was connected', firm_report: 'Listed on your report',
  litify: 'On your Litify report', litify_post: 'Posted to your Litify. Not on the daily report yet', not_in_litify: 'We have this lead on record. It is not on your Litify report'};
const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';
const tel = p => String(p || '').replace(/[^+0-9]/g, '');
const delivery = l => l.delivery || {at: l.first_seen, via: '', confirmed: false, firm_report_status: '', firm_report: ''};

/* Where each lead stands, in the firm's words. A lead is one of these and only one. */
function stage(l) {
  const s = l.status.status;
  if (l.status.signed || s === 'Retained') return 'signed';
  if (s === 'Contacted' || s === 'Consult booked' || s === 'Consult held') return 'reached';
  if (s === 'Not a fit') return 'closed';
  if (s === 'No response') return 'unreached';
  return 'waiting';   // handed over, no outcome from the firm yet
}
function tally() {
  const t = {total: 0, waiting: 0, unreached: 0, reached: 0, closed: 0, signed: 0};
  feed.leads.filter(l => !l.is_test).forEach(l => { t.total++; t[stage(l)]++; });
  return t;
}
/* Who to call first: people nobody has called yet (newest first), then people not reached yet (newest first). */
function callFirst() {
  const real = feed.leads.filter(l => !l.is_test), by = (a, b) => String(delivery(b).at).localeCompare(String(delivery(a).at));
  return real.filter(l => stage(l) === 'waiting').sort(by).concat(real.filter(l => stage(l) === 'unreached').sort(by)).slice(0, CALL_FIRST);
}

async function post(path, payload, auth) {
  const r = await fetch(hub + '/portal/' + client + path + (auth ? qs() : ''), {method: 'POST', cache: 'no-store', credentials: 'omit',
    headers: Object.assign({'Content-Type': 'application/json'}, auth ? {Authorization: 'Bearer ' + session} : {}), body: JSON.stringify(payload)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(typeof j.detail === 'string' ? j.detail : 'That did not work. Try again.'); e.status = r.status; throw e; }
  return j;
}

function signOut(msg) { session = ''; feed = null; open = ''; sessionStorage.removeItem(KEY); error = msg || ''; clearTimeout(timer); render(); }

async function load(quiet) {
  if (!session) return render();
  try {
    const r = await fetch(hub + '/portal/' + client + '/basic' + qs(), {headers: {Authorization: 'Bearer ' + session}, cache: 'no-store', credentials: 'omit'});
    if (r.status === 401 || r.status === 403) return signOut(r.status === 403 ? 'Sign in with your own email.' : 'Your session ended. Sign in again.');
    if (!r.ok) throw new Error('The workspace could not load. Try Refresh.');
    feed = await r.json(); if (!quiet) error = '';
    if (PEOPLE) { feed.requests = feed.leads.filter(l => !l.is_test).length; feed.leads = groupPeople(feed.leads); }
  } catch (e) { if (!quiet || !feed) error = e.message || 'The workspace could not load.'; }
  render();
  clearTimeout(timer); timer = setTimeout(() => load(true), RELOAD_SECONDS * 1000);
}

function statusBadge(l) {
  if (PEOPLE) {
    const s = l.status.signed ? 'Signed' : l.status.status, from = statusFrom(l.status, RECORD, stamp);
    return s ? `<span class="badge ${l.status.signed ? 'ok' : BADGE[s] || ''}">${esc(s)}</span><small class="when">${esc(from)}</small>` : `<span class="badge new">${esc(WAITING)}</span>`;
  }
  const s = l.status.status, from = l.status.source === 'firm_report' ? ' · your report' : '';
  if (l.status.signed) return `<span class="badge ok">Signed${s && s !== 'Retained' ? ' · ' + esc(s) : ''}</span>`;
  return s ? `<span class="badge ${BADGE[s] || ''}">${esc(s)}${from}</span>` : `<span class="badge new">${esc(WAITING)}</span>`;
}
// Ad pictures for the Marketing tab. The lead card never links out to an ad; the Marketing tab keeps its preview links (Kyle, Dec 9).
const cap = s => s.replace(/(^|-)([a-z0-9])/g, (_, a, b) => b.toUpperCase());
const shotList = () => (body.dataset['adShots' + cap(campaign)] ?? body.dataset.adShots ?? '').split(';').map(x => x.split('|')).filter(x => /^ads\/[\w-]+\.(jpg|png|webp)$/.test(x[0])).map(x => ({src: x[0], label: x[1] || 'Ad'}));
let shots = shotList();
function cameFrom(l) { return {src: SOURCE[l.source] || words(l.source) || 'Unknown', ad: l.ad.label || '', url: safeUrl(l.ad.url)}; }
const KIND = l => !l.kind || l.kind === 'Web lead' ? 'Web form' : l.kind;   // the people page never says "lead"
function title(l) { return l.name || W.who + l.lead_uid; }
function why(l) {
  const d = delivery(l);
  if (stage(l) === 'unreached') return 'Not reached yet' + (d.firm_report_status ? ' (your report: ' + d.firm_report_status + ')' : '');
  if (d.via === 'callgrid_no_call') return 'Accepted by your call line, no call connected';
  if (d.via === 'not_in_litify') return 'Not on your Litify report';
  return PEOPLE ? WAITING : 'No call logged yet';
}

function visible() {
  const q = search.trim().toLowerCase();
  return feed.leads.filter(l => {
    if (l.is_test) return false;
    if (filter === 'older' ? !delivery(l).older_record : filter === 'calls' ? !(l.calls || []).length : filter !== 'all' && stage(l) !== filter) return false;
    if (!q || (RECORD && matchesNumber(l, q))) return true;
    return [l.name, l.email, l.phone, l.state, l.kind, l.tier, l.role, l.source, l.ad.label, l.lead_uid, l.status.status].some(v => String(v || '').toLowerCase().includes(q));
  });
}

/* Recorded transfer calls on this lead, shown next to what the firm reported. The transcript and the player link only
   arrive for people who can see contact details; the link opens CallRail's own player and needs no CallRail login. */
function callsBlock(l) {
  const calls = l.calls || [];
  if (!calls.length) return '';
  const said = l.status.status ? (PEOPLE ? 'Status: ' : 'Status on this lead: ') + l.status.status + (l.status.source === 'firm_report' ? ' (from your report)' : '')
    : PEOPLE ? WAITING + '.' : 'No outcome has been reported for this lead yet.';
  const lines = t => String(t).split(/(?=\b(?:Agent|Caller): )/).map(x => x.trim()).filter(Boolean).map(x => {
    const m = /^(Agent|Caller): ([\s\S]*)$/.exec(x); return m ? `<p><b>${m[1] === 'Agent' ? 'Intake' : 'Caller'}:</b> ${esc(m[2])}</p>` : `<p>${esc(x)}</p>`; }).join('');
  return '<div class="calls"><h3>Recorded call' + (calls.length > 1 ? 's' : '') + '</h3>' + calls.map(c => {
    const mins = c.seconds ? Math.max(1, Math.round(c.seconds / 60)) + ' min' : '', play = safeUrl(c.player);
    return `<div class="call"><p><b>${esc([stamp(c.at), mins, c.answered_by ? 'answered by ' + c.answered_by.toLowerCase() : ''].filter(Boolean).join(' · '))}</b></p>
      ${c.summary ? `<p>${esc(c.summary)}</p>` : ''}<p class="muted">${esc(said)}</p>
      ${play ? `<a class="btn ghost" href="${esc(play)}" target="_blank" rel="noopener noreferrer">Listen to the recording</a>` : ''}
      ${c.transcript ? `<details><summary>Read the transcript</summary><div class="transcript">${lines(c.transcript)}</div></details>` : ''}
      ${c.transcript == null && c.player == null ? '<p class="muted">The recording and transcript need access to contact details.</p>' : ''}</div>`; }).join('') + '</div>';
}

/* The firm's own number for this person, and what to do when that number was already theirs before we sent them. */
function recordRows(l, d) {
  if (!RECORD) return '';
  let h = `<dt>${esc(RECORD)} number</dt><dd>${d.number ? `<b class="num">${esc(d.number)}</b>` : 'None on record. ' + (d.via === 'lawruler' ? 'We sent them, but no number came back.' : 'They reached you by phone, not through ' + esc(RECORD) + '.')}</dd>`;
  if (d.older_record) h += `<dt></dt><dd class="flag">This number was already in use before we sent them, so ${esc(RECORD)} may have added them to an older record. Search ${esc(RECORD)} by the number, not by date.</dd>`;
  (l.earlier || []).forEach(e => { const x = delivery(e), from = statusFrom(e.status, RECORD, stamp);
    h += `<dt>Asked before</dt><dd>${esc(numberLine(x, RECORD, day))}${e.status.status ? ' · ' + esc(e.status.status) + ' <span class="muted">(' + esc(from) + ')</span>' : ''}</dd>`; });
  return h;
}

function leadCard(l) {
  const c = cameFrom(l), d = delivery(l), isOpen = open === l.lead_uid, can = feed.viewer.can_edit;
  const fromReport = l.status.source === 'firm_report';
  const f = drafts[l.lead_uid] || {status: l.status.status || '', consult_date: l.status.consult_date || '', signed: l.status.signed, note: l.status.note || ''};
  const sub = [l.state, l.role || (PEOPLE ? KIND(l) : l.kind)].filter(Boolean).join(' · ');
  const got = d.via === 'litify' ? 'On your Litify ' : d.via === 'litify_post' ? 'Posted to your Litify ' : d.via === 'not_in_litify' ? 'Came in ' : W.sentAt;
  let h = `<article class="lead" id="lead-${esc(l.lead_uid)}">
    <button class="lead-head" data-open="${esc(l.lead_uid)}" aria-expanded="${isOpen}">
      <span class="who"><b>${esc(title(l))}</b>${RECORD ? `<span class="rec-line">${esc(numberLine(d, RECORD, day))}</span>` : ''}<span>${esc(sub || (feed.viewer.contact ? '' : 'Contact details need more access'))}</span></span>
      <span class="kind">${l.tier ? `<span class="badge${l.tier === 'Qualified' ? ' blue' : ''}">${esc(l.tier)}</span>` : ''}${(l.calls || []).length ? ' <span class="badge rec">Recorded call</span>' : ''}${RECORD && d.older_record ? ' <span class="badge">Older number</span>' : ''}</span>
      <span class="came"><b>${got}${esc(day(d.at))}</b><span>${esc(c.src)}</span></span>
      <span class="stand">${statusBadge(l)}</span>
    </button>`;
  if (!isOpen) return h + '</article>';
  h += '<div class="lead-body"><section class="contact"><h3>Follow up</h3><dl>';
  if (feed.viewer.contact) {
    h += `<dt>Name</dt><dd>${esc(l.name || '—')}</dd>`;
    h += `<dt>Phone</dt><dd>${l.phone ? `<a href="tel:${esc(tel(l.phone))}">${esc(l.phone)}</a>` : '—'}</dd>`;
    h += `<dt>Email</dt><dd>${l.email ? `<a href="mailto:${esc(encodeURI(l.email))}">${esc(l.email)}</a>` : '—'}</dd><dt>State</dt><dd>${esc(l.state || '—')}</dd>`;
  }
  if (SYSTEM) {   // a firm whose own system is the record (Phillips, Litify): say what that system shows, never a handoff we can't show
    h += `<dt>Came in</dt><dd>${esc(day(l.first_seen))} · ${esc(l.kind || 'Lead')}</dd>`;
    if (l.role) h += `<dt>Case type</dt><dd>${esc(l.role)}</dd>`;
    if (l.tier) h += `<dt>Our follow-up</dt><dd>${esc(l.tier)}</dd>`;
    h += `<dt>${esc(SYSTEM)}</dt><dd>${esc(VIA[d.via] || '—')}</dd>`;
  } else {
    h += `<dt>Asked for help</dt><dd>${esc(stamp(l.first_seen))} · ${esc(PEOPLE ? KIND(l) : l.kind || 'Web lead')}</dd>`;
    h += `<dt>Our screening</dt><dd>${esc(l.tier || 'Not screened')}</dd>`;
    h += `<dt>${W.sentTo}</dt><dd>${esc(stamp(d.at))}${VIA[d.via] ? ' · ' + esc(VIA[d.via]) : ''}</dd>` + recordRows(l, d);
    h += `<dt>Confirmed by text</dt><dd>${d.confirmed ? 'Yes, they tapped the link and confirmed their details' : 'No confirmation on record'}</dd>`;
  }
  if (d.firm_report_status && !(PEOPLE && fromReport)) h += `<dt>Your last report</dt><dd>${esc(d.firm_report_status)}${d.firm_report ? ' <span class="muted">(' + esc(d.firm_report) + ')</span>' : ''}</dd>`;
  h += `<dt>Came from</dt><dd>${esc(c.src)}${c.ad ? ' · ' + esc(c.ad) : ''}</dd>`;
  h += `<dt>${W.id}</dt><dd>${esc(l.lead_uid)}</dd></dl>`;
  if (feed.viewer.contact && (l.email || l.phone)) {
    h += '<div class="quick">' + (l.phone ? `<a class="btn ghost" href="tel:${esc(tel(l.phone))}">Call</a>` : '') +
         (l.email ? `<a class="btn ghost" href="mailto:${esc(encodeURI(l.email))}">Email</a>` : '') + '</div>';
  }
  h += callsBlock(l) + '</section><section class="form"><h3>Status</h3>';
  if (!can) return h + `<p class="muted">${statusBadge(l)} ${W.view}</p></section></div></article>`;
  const last = PEOPLE && l.status.status ? esc(statusFrom(l.status, RECORD, stamp)) + (l.status.source === 'portal' && l.status.by ? ' by ' + esc(l.status.by) : l.status.source === 'portal' ? '' : '. Save here to update it.') : fromReport ? 'From your report' + (l.status.at ? ', received ' + esc(stamp(l.status.at)) : '') + '. Save here to update it.'
    : l.status.at ? 'Last saved ' + esc(stamp(l.status.at)) + (l.status.by ? ' by ' + esc(l.status.by) : '') : 'No status saved yet';
  h += `<form data-lead="${esc(l.lead_uid)}"><div class="row2"><div><label for="st">${W.where}</label><select id="st" name="status" required>
      <option value="">Choose a status</option>${feed.statuses.map(s => `<option${f.status === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      <div><label for="cd">Consult date</label><input id="cd" type="date" name="consult_date" value="${esc(f.consult_date)}"></div></div>
      <label class="check"><input type="checkbox" name="signed"${f.signed ? ' checked' : ''}> Signed as a client</label>
      <label for="nt">Notes (only your firm and Marketing Apes see these)</label><textarea id="nt" name="note" maxlength="1000">${esc(f.note)}</textarea>
      <div class="save"><button class="btn" type="submit"${saving === l.lead_uid ? ' disabled' : ''}>${saving === l.lead_uid ? 'Saving…' : 'Save status'}</button>
      <span class="saved">${last}</span></div>
      ${open === l.lead_uid && error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}${open === l.lead_uid && notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}
    </form></section></div></article>`;
  return h;
}

/* The firm's own truth, in one paragraph. Counts only what is on record; nothing is rounded up. */
function truth(t) {
  if (!t.total && PEOPLE) return '<div class="truth">We have not sent you anyone yet. Each person appears here the moment we do.</div>';
  if (!t.total) return '<div class="truth">No leads have been handed to you yet. Each one appears here the moment it is.</div>';
  if (SYSTEM) return truthSystem(t);
  if (PEOPLE) return truthPeople(t);
  const parts = [`We have handed you <b>${plural(t.total, 'lead', 'leads')}</b>.`];
  parts.push(t.reached + t.signed ? `You have reached <b>${t.reached + t.signed}</b>.` : 'None are marked as reached yet.');
  if (t.waiting) parts.push(`<b>${t.waiting}</b> ${t.waiting === 1 ? 'is' : 'are'} still waiting on a first call.`);
  if (t.unreached) parts.push(`<b>${t.unreached}</b> could not be reached so far.`);
  if (t.closed) parts.push(`<b>${t.closed}</b> ${t.closed === 1 ? 'was' : 'were'} closed as not a fit.`);
  parts.push(t.signed ? `<b>${t.signed} signed.</b>` : '<b>None signed yet.</b>');
  return `<div class="truth">${parts.join(' ')}<small>This is what is on record right now: your saved statuses first, then your latest report. If it looks wrong, set the status on the lead and it updates here.</small></div>`;
}
/* The same paragraph for a firm whose own system is the record: what is on the report, what is not, and the outcomes. */
function truthSystem(t) {
  const real = feed.leads.filter(l => !l.is_test), missing = real.filter(l => delivery(l).via === 'not_in_litify').length, on = t.total - missing;
  const parts = [`This campaign has <b>${plural(t.total, 'lead', 'leads')}</b> on record.`, `<b>${on}</b> ${on === 1 ? 'is' : 'are'} on your ${esc(SYSTEM)} report.`];
  if (missing) parts.push(`<b>${missing}</b> we have on record ${missing === 1 ? 'is' : 'are'} not on your ${esc(SYSTEM)} report.`);
  if (t.unreached) parts.push(`<b>${t.unreached}</b> could not be reached.`);
  if (t.closed) parts.push(`<b>${t.closed}</b> ${t.closed === 1 ? 'was' : 'were'} turned down.`);
  if (t.reached) parts.push(`<b>${t.reached}</b> ${t.reached === 1 ? 'is' : 'are'} in progress.`);
  parts.push(t.signed ? `<b>${t.signed} signed.</b>` : '<b>None signed yet.</b>');
  return `<div class="truth">${parts.join(' ')}<small>This is what is on record right now: a status saved here first, then your latest ${esc(SYSTEM)} report. If it looks wrong, set the status on the lead and it updates here.</small></div>`;
}
/* The people page: how many people we sent, how many have an answer, and nothing about calls we cannot see. */
function truthPeople(t) {
  const parts = [`We have sent you <b>${plural(t.total, 'person', 'people')}</b>${feed.requests > t.total ? ' (' + feed.requests + ' requests, because some asked more than once)' : ''}.`];
  if (t.waiting) parts.push(`<b>${t.waiting}</b> ${t.waiting === 1 ? 'has' : 'have'} no status from your team yet.`);
  if (t.reached + t.signed) parts.push(`Your team has reached <b>${t.reached + t.signed}</b>.`);
  if (t.unreached) parts.push(`<b>${t.unreached}</b> could not be reached so far.`);
  if (t.closed) parts.push(`<b>${t.closed}</b> ${t.closed === 1 ? 'was' : 'were'} closed as not a fit.`);
  parts.push(t.signed ? `<b>${t.signed} signed.</b>` : '<b>None signed yet.</b>');
  return `<div class="truth">${parts.join(' ')}<small>Each status shows where it came from and when. If one looks wrong, set it on the person and it updates here.</small></div>`;
}
function callFirstView() {
  const list = CALL_FIRST_ON ? callFirst() : [];
  if (!list.length) return '';
  return `<section class="callfirst"><h2>${PEOPLE ? (list.length === 1 ? 'Start with this person' : 'Start with these ' + list.length + ' people') : `Call these ${list.length === 1 ? 'person' : list.length + ' people'} first`}</h2>
    <p>${W.first}</p><ol>${list.map(l => `<li>
      <button class="linkish" data-jump="${esc(l.lead_uid)}">${esc(title(l))}</button>
      <span>${RECORD ? esc(numberLine(delivery(l), RECORD, day)) + ' · ' + esc(why(l)) : `${esc(why(l))} · handed to you ${esc(day(delivery(l).at))}`}</span>
      ${feed.viewer.contact && l.phone ? `<a class="btn" href="tel:${esc(tel(l.phone))}">Call ${esc(l.phone)}</a>` : `<button class="btn ghost" data-jump="${esc(l.lead_uid)}">Open</button>`}
    </li>`).join('')}</ol></section>`;
}

const csvCell = v => {
  let s = String(v ?? '');
  if (typeof v !== 'number' && /^[\s﻿]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};
function downloadCsv() {
  if (!session || !feed) return;
  if (PEOPLE) {   // one row per request, so every number we sent is in the file
    const from = {firm_system: 'Your ' + (RECORD || 'system'), firm_report: 'Your report', portal: 'Saved here'};
    return saveCsv([['Reference', (RECORD || 'Your system') + ' number', 'Number already in use before', 'Sent to you UTC', 'Asked for help UTC', 'How', 'Our screening', 'Came from', 'Status', 'Status from', 'Status time UTC', 'Your exact words', 'Signed']]
      .concat(feed.leads.filter(l => !l.is_test).flatMap(p => [p, ...p.earlier]).map(l => { const d = delivery(l); return [l.lead_uid, d.number || '', d.older_record ? 'Yes' : 'No', d.at, l.first_seen, VIA[d.via] || '', l.tier, cameFrom(l).src,
        l.status.status || WAITING, l.status.status ? from[l.status.source] || '' : '', l.status.status ? l.status.at || '' : '', l.status.words || d.firm_report_status, l.status.signed ? 'Yes' : 'No']; })));
  }
  const rows = [['Lead ID', 'Asked for help UTC', 'Handed to you UTC', 'How', 'Our screening', 'Came from', 'Status', 'Status from', 'Your last report', 'Signed']]
    .concat(feed.leads.filter(l => !l.is_test).map(l => { const d = delivery(l); return [l.lead_uid, l.first_seen, d.at, VIA[d.via] || '', l.tier, cameFrom(l).src,
      l.status.status || WAITING, l.status.source === 'firm_report' ? 'Your report' : l.status.status ? 'Saved here' : '', d.firm_report_status, l.status.signed ? 'Yes' : 'No']; }));
  saveCsv(rows);
}
function saveCsv(rows) {
  const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url;
  a.download = (body.dataset.slug || client + '-ssdi') + (campaign ? '-' + campaign : '') + W.file + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function leadsView() {
  const t = tally(), list = visible();
  const stats = [['', t.total, SYSTEM ? 'Leads on record' : W.sentTo, 'all'], [' hot', t.waiting, WAITING, 'waiting'], ['', t.unreached, 'Not reached yet', 'unreached'],
    ['', t.reached, 'Reached', 'reached'], ['', t.closed, 'Not a fit', 'closed'], [' win', t.signed, 'Signed', 'signed']];
  const chips = [['all', 'All'], ['waiting', WAITING], ['unreached', 'Not reached yet'], ['reached', 'Reached'], ['closed', 'Not a fit'], ['signed', 'Signed']];
  if (feed.leads.some(l => !l.is_test && (l.calls || []).length)) chips.push(['calls', 'Has a recorded call']);
  if (RECORD && feed.leads.some(l => !l.is_test && delivery(l).older_record)) chips.push(['older', 'Older number']);
  return `${truth(t)}<div class="stats">${stats.map(s => `<div class="stat${s[0]}"><b>${esc(s[1])}</b><span>${esc(s[2])}</span></div>`).join('')}</div>
    ${callFirstView()}
    <div class="bar"><input type="search" id="q" placeholder="${esc(W.search)}" value="${esc(search)}" aria-label="${W.label}">
      <div class="chips">${chips.map(([k, n]) => `<button class="chip" data-filter="${esc(k)}" aria-pressed="${filter === k}">${esc(n)}</button>`).join('')}</div>
      <button class="btn ghost" data-export="leads">Download CSV</button></div>
    ${list.length ? list.map(leadCard).join('') : `<div class="empty">${t.total ? W.noMatch : W.noOne}</div>`}
    <p class="notes">${Object.values(feed.data_notes || {}).map(esc).join(' ')} ${SYSTEM ? '' : W.only}</p>`;
}

/* What happened so far, as cost per person at each step (Kyle 2026-12-09). Spend is the campaign ledger's real ad spend;
 * the people are the leads on this page. A step with nobody in it shows words, never a made-up number. */
function soFar(m, t, spent) {
  if (spent == null || !t.total) return '';
  const real = feed.leads.filter(l => !l.is_test), qualified = real.filter(l => l.tier === 'Qualified').length, reached = t.reached + t.signed;
  const per = n => n ? money(spent / n) : '—';
  const onReport = real.filter(l => delivery(l).via === 'litify').length;
  const rows = SYSTEM ? [['People who asked for help', t.total, per(t.total) + ' each'],
    ['Of those, on your ' + SYSTEM + ' report', onReport, onReport ? per(onReport) + ' each' : 'None yet']]
    : [[PEOPLE ? 'People who asked for help and were sent to you' : 'People who asked for help and were handed to you', t.total, per(t.total) + ' each'],
    ['Of those, passed our screening questions', qualified, qualified ? per(qualified) + ' each' : 'None yet']];
  rows.push(...(SYSTEM ? [] : [['Reached by your team so far', reached, reached ? per(reached) + ' per conversation' : 'Nobody reached yet']]),
    ['Signed as clients', t.signed, t.signed ? per(t.signed) + ' per signed client' : 'No signed clients yet']);
  const open = t.waiting + t.unreached;
  return `<div class="card wide"><h3>What has happened so far</h3>
    <p class="sofar">${money(spent)} of ad spend has gone into this campaign${m.spend_as_of ? ' (counted through ' + esc(m.spend_as_of) + ')' : ''}. Here is what each step has cost.</p>
    ${rows.map(r => `<div class="kv"><span>${esc(r[0])}</span><b>${esc(r[1])} · ${esc(r[2])}</b></div>`).join('')}
    ${open && !SYSTEM ? `<p class="sofar">${plural(open, 'person is', 'people are')} still open: ${PEOPLE ? 'no status yet' : 'waiting on a first call'} or not reached yet. Every one reached brings the cost per conversation down.</p>` : ''}
    ${m.note ? `<p class="sofar">${esc(m.note)}</p>` : ''}</div>`;
}

function marketingView() {
  const m = feed.marketing, t = tally();
  if (!m) return '<div class="empty">Your access does not include the marketing view.</div>';
  const link = a => safeUrl(a.url) ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.label)}</a>` : '';
  const spent = m.spend_as_of ? m.spend_total : null;
  const pct = m.ad_budget && spent != null ? Math.min(100, Math.round(100 * spent / m.ad_budget)) : 0;
  const budget = m.ad_budget ? `<div class="card"><h3>Ad budget</h3><div class="kv"><span>Spent so far</span><b>${spent == null ? 'Not available' : money(spent)} of ${money(m.ad_budget)}</b></div>
      <div class="meter"><i data-w="${pct}"></i></div><div class="kv"><span>Left to spend</span><b>${spent == null ? '—' : money(m.ad_budget_remaining)}</b></div>
      <div class="kv"><span>Spend counted through</span><b>${esc(m.spend_as_of || 'Not available')}</b></div></div>`
    : m.paid_total == null && !m.lead_package ? `<div class="card"><h3>Ad spend</h3><div class="kv"><span>Spent so far</span><b>${spent == null ? 'No ad spend' : money(spent)}</b></div>
      ${spent == null ? '' : `<div class="kv"><span>Spend counted through</span><b>${esc(m.spend_as_of)}</b></div>`}
      <p class="muted">${esc(m.note || 'No invoice is filed for this campaign.')}</p></div>`
    : `<div class="card"><h3>${W.pack}</h3><div class="kv"><span>Paid</span><b>${money(m.lead_package || m.paid_total)}</b></div>
      <div class="kv"><span>${W.produced} so far</span><b>${esc(t.total)}${PEOPLE && feed.requests > t.total ? ' (' + esc(feed.requests) + ' requests)' : ''}</b></div>
      <p class="muted">${W.packNote}</p></div>`;
  return `<div class="cards">${soFar(m, t, spent)}${budget}
    <div class="card"><h3>What it produced</h3><div class="kv"><span>${SYSTEM ? 'Leads on record' : W.produced}</span><b>${esc(t.total)}</b></div>
      <div class="kv"><span>Reached</span><b>${esc(t.reached + t.signed)}</b></div><div class="kv"><span>Signed</span><b>${esc(t.signed)}</b></div>
      <div class="kv"><span>Cost per signed client</span><b>${t.signed && spent != null && (m.ad_budget || SYSTEM) ? money(spent / t.signed) : t.signed ? '—' : 'No signed clients yet'}</b></div></div>
    ${m.paid_total == null ? '' : `<div class="card"><h3>Invoice</h3><div class="kv"><span>${esc(m.invoices || 'Invoice')}</span><b>${money(m.paid_total)} paid</b></div>
      ${m.ad_budget ? `<div class="kv"><span>Ad budget</span><b>${money(m.ad_budget)}</b></div><div class="kv"><span>Management</span><b>${money(m.fees)}</b></div>` : ''}</div>`}
    <div class="card wide"><h3>Ads running for you</h3>${shots.length ? `<div class="shots">${shots.map(a => `<figure><img src="${esc(a.src)}" alt="${esc(a.label)}" loading="lazy"><figcaption>${esc(a.label)}</figcaption></figure>`).join('')}</div>` : ''}<div class="links">${m.ads.map(link).join('') || (shots.length ? '' : '<span class="muted">No previews filed yet.</span>')}</div></div>
    <div class="card"><h3>Files</h3><div class="links">${m.files.map(link).join('') || '<span class="muted">No files filed yet.</span>'}</div></div>
  </div>`;
}

function signInView() {
  return `<form class="signin" id="login"><h1>Sign in</h1><p>Enter your work email. We email you a 6-digit code. No password.</p>
    <label for="email">Work email</label><input id="email" type="email" name="email" autocomplete="email" required value="${esc(email)}"${codeSent ? ' readonly' : ''}>
    ${codeSent ? '<label for="code">6-digit code</label><input id="code" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>' : ''}
    <div class="save"><button class="btn" type="submit">${codeSent ? 'Open workspace' : 'Email me a code'}</button>${codeSent ? '<button class="btn ghost" type="button" id="resend">Send a new code</button>' : ''}</div>
    ${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}</form>`;
}

function render() {
  const active = document.activeElement, keep = active && active.id === 'q';
  document.querySelector('#refresh').hidden = document.querySelector('#lock').hidden = !session;
  document.querySelector('#updated').textContent = feed ? 'Updated ' + stamp(feed.generated_at) : '';
  if (!session) { main.innerHTML = signInView(); return; }
  if (!feed) { main.innerHTML = `<div class="empty">${error ? esc(error) : 'Loading…'}</div>`; return; }
  if (campaign && feed.campaign_id !== campaign) { main.innerHTML = '<div class="empty">Loading…</div>'; return; }   // never show one campaign's leads under another's name
  const picker = CAMPAIGNS.length ? `<div class="camps" role="group" aria-label="Campaign">${CAMPAIGNS.map(c => `<button class="camp" data-campaign="${esc(c.id)}" aria-pressed="${c.id === campaign}">${esc(c.label)}</button>`).join('')}</div>` : '';
  main.innerHTML = picker + `<div class="tabs" role="tablist"><button class="tab" role="tab" data-tab="leads" aria-selected="${tab === 'leads'}">${W.tab}</button>
    ${PEOPLE && !feed.marketing ? '' : `<button class="tab" role="tab" data-tab="marketing" aria-selected="${tab === 'marketing'}">Marketing</button>`}${REQUEST_PAGE && feed.viewer.can_request ? `<a class="tab" href="${REQUEST_PAGE}">Request a campaign</a>` : ''}</div>` + (tab === 'leads' ? leadsView() : marketingView());
  main.querySelectorAll('[data-w]').forEach(el => { el.style.width = el.dataset.w + '%'; });
  if (keep) { const q = document.querySelector('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}

main.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.export) return downloadCsv();
  if (t.dataset.campaign && t.dataset.campaign !== campaign) {
    campaign = t.dataset.campaign; shots = shotList(); feed = null; open = ''; filter = 'all'; search = ''; error = notice = '';
    history.replaceState(null, '', location.pathname + '?c=' + encodeURIComponent(campaign));
    render(); return load();
  }
  if (t.dataset.tab) { tab = t.dataset.tab; error = notice = ''; return render(); }
  if (t.dataset.filter) { filter = t.dataset.filter; return render(); }
  if (t.dataset.jump) { open = t.dataset.jump; filter = 'all'; search = ''; error = notice = ''; render();
    const el = document.getElementById('lead-' + open); if (el) el.scrollIntoView({block: 'start'}); return; }
  if (t.dataset.open) { open = open === t.dataset.open ? '' : t.dataset.open; error = notice = ''; return render(); }
  if (t.id === 'resend') { try { await post('/login', {email}); notice = 'A new code is on its way.'; error = ''; } catch (err) { error = err.message; notice = ''; } return render(); }
});
main.addEventListener('input', e => {
  if (e.target.id === 'q') { search = e.target.value; return render(); }
  const f = e.target.closest('form[data-lead]');
  if (f) drafts[f.dataset.lead] = {status: f.status.value, consult_date: f.consult_date.value, signed: f.signed.checked, note: f.note.value};
});
main.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'login') {
    email = f.email.value.trim().toLowerCase(); error = notice = '';
    try {
      if (codeSent) { const j = await post('/verify', {email, code: f.code.value.trim()}); session = j.session; sessionStorage.setItem(KEY, session); codeSent = false; return load(); }
      await post('/login', {email}); codeSent = true; notice = 'Check your email for the code.';
    } catch (err) { error = err.message; }
    render(); const c = document.querySelector('#code'); if (c) c.focus();
    return;
  }
  if (f.dataset.lead) {
    const uid = f.dataset.lead, payload = {status: f.status.value, consult_date: f.consult_date.value || null, signed: f.signed.checked, note: f.note.value};
    drafts[uid] = {status: payload.status, consult_date: payload.consult_date || '', signed: payload.signed, note: payload.note};
    saving = uid; error = notice = ''; render();
    try {
      await post('/basic/leads/' + encodeURIComponent(uid) + '/status', payload, true);
      delete drafts[uid]; notice = 'Saved.'; saving = ''; await load(true); notice = 'Saved.'; render();
    } catch (err) { saving = ''; if (err.status === 401) return signOut('Your session ended. Sign in again.'); error = err.message; render(); }
  }
});
document.querySelector('#refresh').addEventListener('click', async e => {
  // Show that the click did something: the numbers often do not change, so the button has to say so itself.
  const b = e.currentTarget, u = document.querySelector('#updated');
  b.disabled = true; b.textContent = 'Refreshing…';
  await load();
  b.disabled = false; b.textContent = 'Refresh';
  if (!error && feed) { u.textContent = 'Refreshed just now'; setTimeout(() => { if (feed) u.textContent = 'Updated ' + stamp(feed.generated_at); }, 4000); }
});
document.querySelector('#lock').addEventListener('click', () => signOut(''));
load();
