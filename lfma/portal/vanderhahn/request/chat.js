/* Request a campaign (Kyle 2026-12-21): "I JUST WANT THIS TO BE A CAMPAIGN REQUEST TOOL FOR HIM".
 * Devin answers the campaign questions, sees his request read back and a short "what happens next",
 * then sends it with POST <hub>/portal/<client>/requests
 * (campaign_request_events, tenant = this client). Nothing runs or spends from here.
 * Sign-in: the same session as the campaign pages (sessionStorage, this tab). Off the LFMA site (a preview) it
 * runs as a walk-through and saves nothing. */
import {currentSession, signIn} from '../signin.js';

const body = document.body, hub = body.dataset.hub, client = body.dataset.client;
const LIVE = /(^|\.)lawfirmmarketingapes\.com$/.test(location.hostname);
let session = LIVE ? currentSession(client) : '';
const log = document.querySelector('#log'), reply = document.querySelector('#reply');
document.querySelector('#mode').textContent = LIVE ? '' : 'Preview: nothing is saved';

/* Template: every firm page sets data-client, data-person and data-offers on <body>; nothing here is firm-specific. */
const person = body.dataset.person || 'there';
const OFFERS = (body.dataset.offers || 'A new practice area or offer|Something else').split('|');
/* Only what we need to build and launch a campaign (Kyle 2026-12-21: "WE KNOW WHAT WE NEED TO RUN A CAMPAIGN"). */
const ask = [
  {key: 'offer', q: 'What is the campaign for?', chips: OFFERS, follow: 'In a sentence: the service or claim, in your words.'},
  {key: 'who', q: 'Who is the right person for it?'},
  {key: 'where', q: 'Where should it run? A city and radius, or the states you take these matters in.', chips: ['One city', 'One state', 'Several states']},
  {key: 'fit', q: 'What makes someone a qualified request, and what rules someone out?'},
  {key: 'intake', q: 'Who on your team gets each request? Their email or phone.'},
  {key: 'booking', q: 'Booking link for Sofia to book people onto (Calendly or similar), or "none" to book with your office.'},
  {key: 'transfer', q: 'When Sofia reaches a good fit, which phone number should she transfer the call to live, and during what hours? Or say "book only".', chips: ['Book only']},
  {key: 'notes', q: 'Anything the ads must say or avoid? Licensed states, bar rules, disclaimers. Say "none" if nothing.'}
];
/* Kyle 2026-12-21: every campaign runs as a two-week sprint: $2,500 per sprint plus $5,000 ad spend across channels in those two weeks. */
const PRICE = {setup: 2500, spend: 5000};
const usd = n => '$' + n.toLocaleString('en-US');
/* What happens after Devin sends a request (Kyle 2026-12-21): two-week sprint, four channels, Sofia on every person. */
const NEXT = (booked, complex) => [
  complex ? 'This one has more moving parts, so Kyle reviews the whole request and works out the plan with you before anything is invoiced.'
          : `Kyle gets an invoice for the sprint, ready for him to check and send you through QuickBooks.`,
  'Once the invoice is paid, we build the campaign page from our page templates, and Kyle checks it before it goes live. The campaign shows here as building.',
  'We run a two-week sprint with ads on Facebook, Google, TikTok and ChatGPT.',
  `Sofia texts and calls each person who submits, asks your qualifying questions and books them ${booked}${/book only/i.test(answers.transfer || '') ? '' : ', or transfers good fits to you live'}.`,
  'Every request shows here in your Perspective.',
  `Cost: ${usd(PRICE.setup)} setup + ${usd(PRICE.spend)} ad spend = ${usd(PRICE.setup + PRICE.spend)}.`
];
const answers = {};
let step = -1, sending = false;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function say(text, who = 'bot', cls = '') {
  const d = document.createElement('div'); d.className = 'msg ' + who + (cls ? ' ' + cls : ''); d.innerHTML = text; log.append(d);
  d.scrollIntoView({block: 'end', behavior: 'smooth'});
}
function controls({chips = [], placeholder = 'Type your answer', free = true, onAnswer}) {
  reply.innerHTML = '';
  if (chips.length) {
    const box = document.createElement('div'); box.className = 'chips';
    chips.forEach(c => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = c; b.onclick = () => onAnswer(c); box.append(b); });
    reply.append(box);
  }
  if (free) {
    const f = document.createElement('form'); f.className = 'say';
    f.innerHTML = `<textarea name="t" maxlength="600" placeholder="${esc(placeholder)}" aria-label="Your answer"></textarea><button class="btn" type="submit">Send</button>`;
    f.onsubmit = e => { e.preventDefault(); const v = f.t.value.trim(); if (v) onAnswer(v); };
    f.t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
    reply.append(f); f.t.focus();
  }
}
function next() {
  step += 1;
  if (step >= ask.length) return plan();
  const a = ask[step];
  say(esc(a.q));
  controls({chips: a.chips || [], onAnswer: v => {
    say(esc(v), 'me');
    if (a.follow && !answers[a.key]) { answers[a.key] = v; say(esc(a.follow)); controls({onAnswer: w => { say(esc(w), 'me'); answers[a.key] += ': ' + w; next(); }}); return; }
    answers[a.key] = v; next();
  }});
}

/* Kyle 2026-12-21: "IF ITS COMPLEX JUST ADMIT KYLE REVIEWS THE WHOLE THING AND OPTIMIZES". */
const isComplex = () => /something else|mass action|several states/i.test((answers.offer || '') + ' ' + (answers.where || '')) || (answers.notes || '').length > 200;
function plan() {
  const booked = /none/i.test(answers.booking || '') || !answers.booking ? 'with your office' : 'on your calendar';
  say(`<b>Your request</b>` + esc(
    `• Offer: ${answers.offer}\n• Who it's for: ${answers.who}\n• Where: ${answers.where}\n` +
    `• Qualified request: ${answers.fit}\n• Requests go to: ${answers.intake}\n• Booking: ${answers.booking}\n• Sofia live transfer: ${answers.transfer}\n` +
    `• Must say or avoid: ${answers.notes}`), 'bot', 'plan');
  say(`<b>What happens next</b>` + esc(NEXT(booked, isComplex()).map(l => '• ' + l).join('\n')), 'bot', 'plan');
  controls({chips: ['Send request to Kyle', 'Start over'], free: false, onAnswer: v => v === 'Start over' ? restart() : send()});
}
async function send() {
  if (sending) return; sending = true;
  const notes = ['Who: ' + answers.who, 'Qualified request: ' + answers.fit, 'Requests go to: ' + answers.intake, 'Booking link: ' + answers.booking,
    'Follow-up: Sofia texts and calls each person (part of every sprint)', 'Sofia live transfer: ' + answers.transfer, 'Must say / avoid: ' + answers.notes,
    `Sprint: two weeks, Facebook, Google, TikTok and ChatGPT, ${usd(PRICE.setup)} setup + ${usd(PRICE.spend)} ad spend = ${usd(PRICE.setup + PRICE.spend)}.`,
    isComplex() ? 'Review: complex request, Kyle reviews and works out the plan before invoicing.' : 'Review: standard sprint, invoice draft for Kyle to check and send.',
    'Sent from the Request a campaign chat in Perspective.'].join('\n').slice(0, 2000);
  const payload = {case_type: answers.offer.slice(0, 120), states: answers.where.slice(0, 200), monthly_goal: 0,
    budget: PRICE.spend, notes};
  say('Send request to Kyle', 'me');
  if (!LIVE) { say('Preview only: this is the request that would be saved and emailed to Kyle. Nothing was sent.\n\n' + esc(JSON.stringify(payload, null, 2))); controls({chips: ['Start over'], free: false, onAnswer: restart}); return; }
  if (!session) { say('You\'re not signed in on this tab. Open one of your campaign pages above, sign in with your email code, then come back to this page.'); sending = false; return; }
  try {
    const r = await fetch(hub + '/portal/' + client + '/requests', {method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session}, body: JSON.stringify(payload)});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error('Your session ended. Sign in again on one of your campaign pages, then come back.');
    if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'That did not go through. Try again.');
    say(`Done. Your request is saved (reference ${esc(j.request_id)}) and Kyle has it. He'll confirm the plan with you before anything runs.`);
    controls({chips: ['Request another campaign'], free: false, onAnswer: restart});
  } catch (e) { say(esc(e.message)); sending = false; controls({chips: ['Try again'], free: false, onAnswer: send}); }
}
function restart() { Object.keys(answers).forEach(k => delete answers[k]); step = -1; sending = false; log.innerHTML = ''; start(); }

function start() {
  say(`Hi ${esc(person)}. Answer a few questions and I'll send your campaign request to Kyle. Nothing runs or is charged from here.`);
  next();
}
/* Kyle 2026-12-21: Request a campaign sits behind the firm's sign-in. Off the LFMA site the preview walks through. */
if (LIVE && !session) {
  signIn({hub, client, mount: log, title: 'Sign in to request a campaign',
          onSignedIn: s => { session = s; log.innerHTML = ''; start(); }});
} else {
  start();
}
