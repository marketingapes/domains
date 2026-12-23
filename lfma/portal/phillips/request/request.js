/* Request a campaign, for Phillips: which campaign, where, when, and notes. Someone signed in answers four questions, reads
 * the request back and sends it with POST <hub>/portal/plg/requests. Nothing runs from here, and the page asks for no budget
 * and states no price. The server decides who may ask (viewer.can_request). Same pattern and styles as the shared request
 * page. In the preview (data-sample="on"), or off the live site, it sends nothing. */
import {currentSession, signIn} from '/portal/request/signin.js';

const body = document.body, hub = body.dataset.hub, client = body.dataset.client;
const LIVE = body.dataset.sample !== 'on' && /(^|\.)lawfirmmarketingapes\.com$/.test(location.hostname);
let session = LIVE ? currentSession(client) : '', step = -1, sending = false;
const log = document.querySelector('#log'), reply = document.querySelector('#reply'), answers = {};
const ask = [
  {key: 'offer', label: 'Campaign', q: 'Which campaign would you like?', chips: (body.dataset.offers || 'Something else').split('|'), follow: 'What kind of case is it?', followOn: /^something else$/i, max: 120},
  {key: 'where', label: 'Where', q: 'Where should it run?', chips: ['One state', 'Several states', 'Nationwide'], follow: 'Which ones?', followOn: /^(one state|several states)$/i, max: 200},
  {key: 'when', label: 'When', q: 'When would you like it to start?', chips: ['As soon as possible', 'Next month', 'Not sure yet'], max: 120},
  {key: 'notes', label: 'Notes', q: 'Anything we should know? Who is a good fit, who isn\'t, or what the ads must say or avoid.', chips: ['Nothing to add'], max: 1500}
];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function say(html, who = 'bot', cls = '') { const d = document.createElement('div'); d.className = `msg ${who} ${cls}`.trim(); d.innerHTML = html; log.append(d); }
function controls({chips = [], free = true, max = 600, onAnswer}) {
  reply.innerHTML = '';
  const box = document.createElement('div'); box.className = 'chips';
  chips.forEach(c => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = c; b.onclick = () => onAnswer(c); box.append(b); });
  if (chips.length) reply.append(box);
  if (free) {
    const f = document.createElement('form'); f.className = 'say';
    f.innerHTML = `<textarea name="t" maxlength="${max}" placeholder="Or type your answer" aria-label="Your answer"></textarea><button class="btn" type="submit">Next</button>`;
    f.onsubmit = e => { e.preventDefault(); const v = f.t.value.trim(); if (v) onAnswer(v); };
    f.t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
    reply.append(f);
  }
  if (step > 0) reply.scrollIntoView({block: 'end', behavior: 'smooth'});
  if (step > 0) (chips.length ? box.firstChild : reply.querySelector('textarea')).focus({preventScroll: true});
}
function next() {
  step += 1; if (step >= ask.length) return review();
  const a = ask[step]; say(esc(a.q));
  controls({chips: a.chips, max: a.max, onAnswer: v => {
    say(esc(v), 'me'); answers[a.key] = v;
    if (!a.followOn || !a.followOn.test(v)) return next();
    say(esc(a.follow)); controls({max: a.max, onAnswer: w => { say(esc(w), 'me'); answers[a.key] = w; next(); }});
  }});
}
function review() {
  say('<b>Your request</b>' + esc(ask.map(a => `${a.label}: ${answers[a.key]}`).join('\n')), 'bot', 'plan');
  controls({chips: ['Send request', 'Start over'], free: false, onAnswer: v => v === 'Start over' ? restart() : send()});
}
async function send() {
  if (sending) return; sending = true; reply.innerHTML = '';
  if (!LIVE) { sending = false; say('This is a preview, so nothing was sent.'); return controls({chips: ['Start over'], free: false, onAnswer: restart}); }
  try {
    const r = await fetch(`${hub}/portal/${client}/requests`, {method: 'POST', cache: 'no-store', credentials: 'omit', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session},
      body: JSON.stringify({case_type: answers.offer.slice(0, 120), states: answers.where.slice(0, 200), notes: `When: ${answers.when}\nNotes: ${answers.notes}`.slice(0, 2000)})});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { session = ''; throw new Error('Your session ended. Open this page again and sign in, then send it once more.'); }
    if (!r.ok) throw new Error(r.status === 403 ? NOT_YET : 'That did not go through. Try again.');
    say(`We have your request (reference ${esc(j.request_id)}). We'll come back to you with a plan. Nothing runs until you agree to it.`);
    controls({chips: ['Request another campaign'], free: false, onAnswer: restart});
  } catch (e) { say(esc(e instanceof TypeError ? 'That did not go through. Try again.' : e.message)); controls({chips: ['Try again'], free: false, onAnswer: send}); }
  sending = false;
}
function restart() { Object.keys(answers).forEach(k => delete answers[k]); step = -1; log.innerHTML = ''; start(); }
function start() { say('Tell us about the campaign you want. Four short questions, then you check it before it goes to us. Nothing starts from here.'); next(); }
const NOT_YET = 'Your access does not include campaign requests yet. Ask Marketing Apes to turn it on.';
/* Ask the server first: nobody should answer four questions and then hear no. */
async function open() {
  log.innerHTML = '<div class="empty">Loading</div>'; let message = 'The page could not load. Try again in a minute.';
  try {
    const r = await fetch(`${hub}/portal/${client}/basic?campaign=rideshare`, {headers: {Authorization: 'Bearer ' + session}, cache: 'no-store', credentials: 'omit'});
    if (r.status === 401 || r.status === 403) { sessionStorage.removeItem('perspective-session-' + client); session = ''; return gate(); }
    const viewer = r.ok ? (await r.json()).viewer || {} : null;
    if (viewer && viewer.can_request) { log.innerHTML = ''; return start(); }
    if (viewer) message = NOT_YET;
  } catch { /* the message above */ }
  log.innerHTML = `<div class="empty">${esc(message)}</div>`;
}
const gate = () => signIn({hub, client, mount: log, title: 'Sign in to request a campaign', onSignedIn: s => { session = s; open(); }});
if (!LIVE) start(); else if (session) open(); else gate();
