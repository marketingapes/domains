/* Request a campaign (Kyle 2026-12-21): a guided chat inside Devin's Perspective.
 * It already knows how our campaigns run (conversion-only, one funnel per offer, consent by clicking submit,
 * every request in Perspective) and what Devin's two live campaigns are, asks for every input we need to launch,
 * explains the plan back in plain words, then saves the request with POST <hub>/portal/<client>/requests
 * (campaign_request_events, tenant = this client). Nothing runs or spends from here.
 * Sign-in: the same session as the campaign pages (sessionStorage, this tab). Off the LFMA site (a preview) it
 * runs as a walk-through and saves nothing. */
const body = document.body, hub = body.dataset.hub, client = body.dataset.client;
const KEY = 'perspective-session-' + client;
const LIVE = /(^|\.)lawfirmmarketingapes\.com$/.test(location.hostname);
const session = LIVE ? (sessionStorage.getItem(KEY) || '') : '';
const log = document.querySelector('#log'), reply = document.querySelector('#reply');
document.querySelector('#mode').textContent = LIVE ? '' : 'Preview: nothing is saved';

/* What every campaign is built on (Kyle's rules). Shown to Devin in plain words. */
const RULES = [
  'Every campaign aims for one thing: a real request from the right person. We never pay for clicks, views or traffic. If a channel can only buy those, it gets no budget.',
  'Each offer gets its own page and its own funnel. People answer a few questions, give their details and agree to be contacted by clicking the submit button (never a checkbox).',
  'Every request lands in your Perspective the moment it comes in, with the ad it came from. You set the status, and we use what signs to make the next dollar cheaper.',
  'The close is the follow-up: a confirm text, Sofia calling back and booking your calendar, or your office calling. You pick which.',
  'We judge it by cost per signed client first, then cost per qualified person.'
];
const CURRENT = {
  'MultiPlan providers': 'Healthcare providers who billed out of network answer a short review on Best Tort Lawyers. Strong fits pick a time on your calendar; everyone else gets a callback from your office, and your team gets a daily list.',
  'Fractional General Counsel': 'Houston business owners start with "what type of business do you run?", then give their business details on Best Tort Lawyers and ask for a free counsel review. Each request shows in its own view here.'
};

const ask = [
  {key: 'offer', q: 'What should the new campaign bring you?',
   chips: ['Fractional General Counsel in a new city', 'A new practice area or offer', 'A group or mass action like MultiPlan', 'Something else'],
   follow: 'Tell me a little more: the service or claim, in your words.'},
  {key: 'who', q: 'Who is the right person for it? For example: business owners with 10 to 200 staff, or practices that billed out of network.'},
  {key: 'where', q: 'Where should it run? A city and radius, or the states you take these matters in.', chips: ['Houston area', 'All of Texas', 'Several states']},
  {key: 'fit', q: 'What makes someone a fit, and what rules someone out? These become the questions on the page.'},
  {key: 'follow_up', q: 'When a request comes in, how should the person hear back?',
   chips: ['Sofia texts and calls, and books my calendar', 'My office calls them back', 'Both: Sofia first, then my office']},
  {key: 'booking', q: 'If someone should book straight onto your calendar, paste the booking link (Calendly or similar). Otherwise say "none".'},
  {key: 'intake', q: 'Who should get each request besides Perspective? Give the email or phone of the person who follows up.'},
  {key: 'goal', q: 'How many new clients or booked consults a month would make this a win?', chips: ['5', '10', '20', 'Not sure yet']},
  {key: 'start', q: 'When do you want it running?', chips: ['As soon as possible', 'In the next two weeks', 'Next month']},
  {key: 'notes', q: 'Last one: anything we must say or avoid? Licensed states, bar rules, disclaimers, words you never want used. Say "none" if nothing.'}
];
/* Kyle 2026-12-21: every campaign runs as a two-week sprint: $2,500 per sprint plus $5,000 ad spend across channels in those two weeks. */
const PRICE = {setup: 2500, spend: 5000};
const usd = n => '$' + n.toLocaleString('en-US');
/* The sprint in plain words: only what we will actually do. close = the follow-up Devin picked. */
const SPRINT = close => [
  'We build one page for this offer, with the questions you gave us.',
  'We run ads on Facebook, Google, TikTok and ChatGPT. Every ad is set to get a submitted request, never clicks or views.',
  `We spend ${usd(PRICE.spend)} on ads over 14 days, about ${usd(Math.round(PRICE.spend / 14))} a day.`,
  'We check the results every day and move money to the ads and channels bringing requests.',
  'We show ads again to people who visited the page but didn\'t finish.',
  'People agree to be contacted by clicking submit. ' + close,
  'Every request shows in your Perspective the moment it comes in, with the ad it came from. Your team marks each one booked, signed or not a fit.',
  'After 14 days you get a strategy report: spend, requests and cost per request for each channel, the ads and audiences that worked, how many your team booked and signed, and what we would run next.'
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
const money = v => { const n = Number(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : 0; };

function plan() {
  const fu = answers.follow_up || '';
  const close = /sofia/i.test(fu) ? 'Sofia texts and calls each person and books them' + (/none/i.test(answers.booking || '') || !answers.booking ? ' with your office' : ' on your calendar') + (/both/i.test(fu) ? '. Your office calls anyone she can\'t reach.' : '.') : 'Your office calls each person back.';
  say(`<b>Your request</b>` + esc(
    `• Offer: ${answers.offer}\n• Who it's for: ${answers.who}\n• Where: ${answers.where}\n` +
    `• The page asks what makes someone a fit: ${answers.fit}\n` +
    `• Goal: ${/^\d+$/.test(answers.goal || '') ? answers.goal + ' new clients or booked consults a month' : 'not set yet. Kyle suggests one from your MultiPlan results'}.\n` +
    `• Timing: ${answers.start}.`), 'bot', 'plan');
  say(`<b>What we do in the two-week sprint</b>` + esc(SPRINT(close).map(l => '• ' + l).join('\n')), 'bot', 'plan');
  say(`<b>Price</b>` + esc(
    `• Setup: ${usd(PRICE.setup)}\n• Ad spend: ${usd(PRICE.spend)} over the 14 days\n• Total for the sprint: ${usd(PRICE.setup + PRICE.spend)}\n` +
    `Kyle confirms this plan with you, then sends the invoice through QuickBooks. Nothing is charged here.`), 'bot', 'plan');
  controls({chips: ['Request invoice', 'Start over'], free: false, onAnswer: v => v === 'Start over' ? restart() : send()});
}
async function send() {
  if (sending) return; sending = true;
  const notes = ['Who: ' + answers.who, 'Fit / not a fit: ' + answers.fit, 'Follow-up: ' + answers.follow_up, 'Booking link: ' + answers.booking,
    'Intake contact: ' + answers.intake, 'Goal: ' + answers.goal,
    `Invoice requested: two-week sprint, ${usd(PRICE.setup)} setup + ${usd(PRICE.spend)} ad spend across channels = ${usd(PRICE.setup + PRICE.spend)}. Kyle reviews and sends it through QuickBooks.`, 'Start: ' + answers.start, 'Must say / avoid: ' + answers.notes,
    'Sent from the Request a campaign chat in Perspective.'].join('\n').slice(0, 2000);
  const payload = {case_type: answers.offer.slice(0, 120), states: answers.where.slice(0, 200), monthly_goal: Math.min(10000, Math.round(money(answers.goal))),
    budget: PRICE.spend, notes};
  say('Request invoice', 'me');
  if (!LIVE) { say('Preview only: this is the request that would be saved for VanderHahn and emailed to Kyle. Nothing was sent.\n\n' + esc(JSON.stringify(payload, null, 2))); controls({chips: ['Start over'], free: false, onAnswer: restart}); return; }
  if (!session) { say('You\'re not signed in on this tab. Open one of your campaign pages above, sign in with your email code, then come back to this page.'); sending = false; return; }
  try {
    const r = await fetch(hub + '/portal/' + client + '/requests', {method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + session}, body: JSON.stringify(payload)});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error('Your session ended. Sign in again on one of your campaign pages, then come back.');
    if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'That did not go through. Try again.');
    say(`Done. Your request is saved (reference ${esc(j.request_id)}) and Kyle has it with your invoice request for a ${usd(PRICE.setup + PRICE.spend)} two-week sprint. He confirms the plan with you, then sends the invoice through QuickBooks. Nothing is charged here.`);
    controls({chips: ['Request another campaign'], free: false, onAnswer: restart});
  } catch (e) { say(esc(e.message)); sending = false; controls({chips: ['Try again'], free: false, onAnswer: send}); }
}
function restart() { Object.keys(answers).forEach(k => delete answers[k]); step = -1; sending = false; log.innerHTML = ''; start(); }

function start() {
  say(`Hi Devin. I'll take your next campaign request. It takes about two minutes, and nothing runs or spends from here.`);
  say(`<b>How every campaign runs</b>` + esc(RULES.map(r => '• ' + r).join('\n')));
  say(`<b>Your campaigns today</b>` + esc(Object.entries(CURRENT).map(([k, v]) => '• ' + k + ': ' + v).join('\n')));
  next();
}
start();
