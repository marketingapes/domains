/* Request a campaign, for any firm. Someone signed in answers a few questions, sees the request read back with what
 * happens next, and sends it with POST <hub>/portal/<client>/requests. Nothing runs, spends or is charged from here.
 * The page sets data-client, data-hub, data-offers, and may set data-intake, data-booking and data-states-ok.
 * Sign-in is the same session as the firm's campaign page. The server decides who may ask (viewer.can_request).
 * Off the live site (a preview) it is a walk-through that saves nothing. */
import {currentSession, signIn} from './signin.js';

const body = document.body, hub = body.dataset.hub, client = body.dataset.client;
const LIVE = /(^|\.)lawfirmmarketingapes\.com$/.test(location.hostname);
let session = LIVE ? currentSession(client) : '';
const log = document.querySelector('#log'), reply = document.querySelector('#reply');
document.querySelector('#mode').textContent = LIVE ? '' : 'Preview: nothing is saved';

const list = v => (v || '').split('|').filter(Boolean);
const CHANNELS = 'Facebook, Instagram, Google and ChatGPT';
const ask = [
  {key: 'offer', q: 'What is the campaign for?', chips: list(body.dataset.offers || 'A new practice area|Something else'), follow: 'In a sentence: the type of case, in your words.'},
  {key: 'who', q: 'Who is the right person for it?'},
  {key: 'where', q: 'Where should it run? A city and radius, or the states you take these cases in.', chips: ['One city', 'One state', 'Several states'], follow: 'Which one? Name the city or the states.', followOn: /^(one city|one state|several states)$/i},
  {key: 'fit', q: 'What makes someone a good fit, and what rules someone out?'},
  {key: 'intake', q: 'Where should each person go when they come in?', chips: list(body.dataset.intake)},
  {key: 'booking', q: 'Do you have a booking link for Sofia to use, like Calendly? Paste it, or pick one.', chips: list(body.dataset.booking || 'No link, book with our office')},
  {key: 'transfer', q: 'When Sofia reaches a good fit, which phone number should she transfer the call to live, and during what hours?', chips: ['No live transfers']},
  {key: 'notes', q: 'Anything the ads must say or avoid? Licensed states, bar rules, disclaimers.', chips: ['Nothing to add']}
];
/* Every campaign is a two-week sprint at one price. */
const PRICE = {setup: 2500, spend: 5000};
const usd = n => '$' + n.toLocaleString('en-US');
const COST = `${usd(PRICE.setup)} setup + ${usd(PRICE.spend)} ad spend = ${usd(PRICE.setup + PRICE.spend)}`;
const answers = {};
let step = -1, sending = false;

const noLink = () => /^no\b|none/i.test(answers.booking || 'no');
const live = () => !/^no\b|none|book only/i.test(answers.transfer || '');
/* A request with more moving parts gets worked out with the firm before anything is invoiced. */
const isComplex = () => /something else/i.test(answers.offer || '') || (!body.dataset.statesOk && /several states/i.test(answers.where || '')) || (answers.notes || '').length > 200;
const nextSteps = () => [
  isComplex() ? 'Kyle reads the whole request and works out the plan with you before anything is invoiced.' : 'Kyle checks the request and sends you the invoice for the sprint.',
  'Once the invoice is paid, we build the campaign page, and Kyle checks it before it goes live.',
  `Ads run for two weeks on ${CHANNELS}. The ChatGPT ads start once OpenAI approves your firm.`,
  `Sofia texts and calls each person who asks for help, asks your questions and books them ${noLink() ? 'with your office' : 'on your calendar'}${live() ? ', or transfers good fits to you live' : ''}.`,
  'Everyone shows here in your Perspective.',
  `Cost: ${COST}.`
];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function say(html, who = 'bot', cls = '') {
  const d = document.createElement('div'); d.className = 'msg ' + who + (cls ? ' ' + cls : ''); d.innerHTML = html; log.append(d);
  d.scrollIntoView({block: 'end', behavior: 'smooth'});
}
function controls({chips = [], free = true, onAnswer}) {
  reply.innerHTML = '';
  if (chips.length) {
    const box = document.createElement('div'); box.className = 'chips';
    chips.forEach(c => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = c; b.onclick = () => onAnswer(c); box.append(b); });
    reply.append(box);
  }
  if (free) {
    const f = document.createElement('form'); f.className = 'say';
    f.innerHTML = '<textarea name="t" maxlength="600" placeholder="Type your answer" aria-label="Your answer"></textarea><button class="btn" type="submit">Next</button>';
    f.onsubmit = e => { e.preventDefault(); const v = f.t.value.trim(); if (v) onAnswer(v); };
    f.t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
    reply.append(f); if (!chips.length || matchMedia('(min-width:761px)').matches) f.t.focus({preventScroll: true});   // no keyboard over the choices on a phone
  }
  if (step > 0) reply.scrollIntoView({block: 'end', behavior: 'smooth'});   // the answer box stays in view as the conversation grows
}
function next() {
  step += 1;
  if (step >= ask.length) return review();
  const a = ask[step];
  say(esc(a.q));
  controls({chips: a.chips || [], onAnswer: v => {
    say(esc(v), 'me'); answers[a.key] = v;
    if (!a.follow || (a.followOn && !a.followOn.test(v))) return next();
    say(esc(a.follow)); controls({onAnswer: w => { say(esc(w), 'me'); answers[a.key] += ': ' + w; next(); }});
  }});
}
const LABELS = [['offer', 'Campaign'], ['who', "Who it's for"], ['where', 'Where'], ['fit', 'Good fit'], ['intake', 'People go to'], ['booking', 'Booking'], ['transfer', 'Live transfer'], ['notes', 'Must say or avoid']];
function review() {
  say('<b>Your request</b>' + esc(LABELS.map(([k, n]) => `• ${n}: ${answers[k]}`).join('\n')), 'bot', 'plan');
  say('<b>What happens next</b>' + esc(nextSteps().map(l => '• ' + l).join('\n')), 'bot', 'plan');
  controls({chips: ['Send request', 'Start over'], free: false, onAnswer: v => v === 'Start over' ? restart() : send()});
}
const payload = () => ({case_type: answers.offer.slice(0, 120), states: answers.where.slice(0, 200), monthly_goal: 0, budget: PRICE.spend,
  notes: [...LABELS.map(([k, n]) => `${n}: ${answers[k]}`), `Sprint: two weeks on ${CHANNELS}. ${COST}.`,
    isComplex() ? 'Review: more moving parts, work out the plan before invoicing.' : 'Review: standard sprint, invoice for Kyle to check and send.'].join('\n').slice(0, 2000)});
async function send() {
  if (sending) return; sending = true;
  say('Send request', 'me'); reply.innerHTML = '';
  if (!LIVE) { sending = false; say('This is a preview, so nothing was sent. On the live page, Kyle gets this request by email and it is saved with a reference number.'); return controls({chips: ['Start over'], free: false, onAnswer: restart}); }
  try {
    const r = await fetch(hub + '/portal/' + client + '/requests', {method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session}, body: JSON.stringify(payload())});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error('Your session ended. Sign in again on your campaign page, then come back.');
    if (r.status === 403) throw new Error(NOT_YET);
    if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'That did not go through. Try again.');
    say(`Your request is saved (reference ${esc(j.request_id)}). Kyle will confirm the plan with you before anything runs.`);
    controls({chips: ['Request another campaign'], free: false, onAnswer: restart});
  } catch (e) { say(esc(e.message)); controls({chips: ['Try again'], free: false, onAnswer: send}); }
  sending = false;
}
function restart() { Object.keys(answers).forEach(k => delete answers[k]); step = -1; sending = false; log.innerHTML = ''; start(); }
function start() {
  say('Tell us about the campaign you want. A few questions, then you check it before it goes to Kyle. Nothing runs or is charged from here.');
  next();
}
const NOT_YET = 'Your access does not include campaign requests yet. Ask Kyle at Marketing Apes to turn it on.';
/* Ask the server before asking the person: nobody should answer eight questions and then hear no. */
async function open() {
  log.innerHTML = '<div class="empty">Loading…</div>';
  let message = 'The page could not load. Try again in a minute.';
  try {
    const r = await fetch(hub + '/portal/' + client + '/basic', {headers: {Authorization: 'Bearer ' + session}, cache: 'no-store', credentials: 'omit'});
    if (r.status === 401 || r.status === 403) { sessionStorage.removeItem('perspective-session-' + client); session = ''; return gate(); }
    const viewer = r.ok ? (await r.json()).viewer || {} : null;
    if (viewer && viewer.can_request) { log.innerHTML = ''; return start(); }
    if (viewer) message = NOT_YET;
  } catch { /* the message above */ }
  log.innerHTML = `<div class="empty">${esc(message)}</div>`;
}
const gate = () => signIn({hub, client, mount: log, title: 'Sign in to request a campaign', onSignedIn: s => { session = s; open(); }});
if (!LIVE) start(); else if (session) open(); else gate();
