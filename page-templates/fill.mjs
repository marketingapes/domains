#!/usr/bin/env node
// Fill a page template from rows. One row = one page.
//   node page-templates/fill.mjs                      # every page-templates/rows/*.json -> page-templates/out/
//   node page-templates/fill.mjs --rows a.json b.json # specific row files (object, array, or NDJSON)
//   --out DIR       output folder (default page-templates/out)
//   --allow-live    let rows with status "live" build as live (Kyle's yes only)
// Rows come from BigQuery evolution_engine.page_fills (see README). No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function loadRows(files) {
  const rows = [];
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8').trim();
    if (!txt) continue;
    if (txt.startsWith('[')) rows.push(...JSON.parse(txt));
    else if (txt.startsWith('{') && !txt.includes('\n{')) rows.push(JSON.parse(txt));
    else for (const line of txt.split('\n')) if (line.trim()) rows.push(JSON.parse(line));
  }
  // BigQuery JSON columns may arrive as strings
  for (const r of rows) for (const k of ['screens', 'chat_lines', 'form_fields', 'plan_options', 'quiz_options', 'tiles', 'qualify']) if (typeof r[k] === 'string') r[k] = JSON.parse(r[k]);
  return rows;
}

export function validate(row, spec) {
  const errs = [];
  const S = spec.slots;
  for (const [k, s] of Object.entries(S)) {
    let v = row[k];
    if ((v === undefined || v === null || v === '') && s.default !== undefined) v = row[k] = s.default;
    if (v === undefined || v === null || v === '') { if (s.required) errs.push(`${k} is required`); continue; }
    if (s.max && String(v).length > s.max) errs.push(`${k} is ${String(v).length} chars, max ${s.max}`);
    if (s.pattern && !new RegExp(s.pattern).test(String(v))) errs.push(`${k} does not match ${s.pattern}`);
    if (s.enum && !s.enum.includes(v)) errs.push(`${k} must be one of ${s.enum.join(', ')}`);
    if (s.list_of && (!Array.isArray(v) || v.some((x) => !s.list_of.includes(x)))) errs.push(`${k} items must be from ${s.list_of.join(', ')}`);
  }
  const sc = row.screens;
  if (Array.isArray(sc)) {
    if (sc.length < S.screens.min_items || sc.length > S.screens.max_items) errs.push(`screens: ${sc.length}, want ${S.screens.min_items}-${S.screens.max_items}`);
    sc.forEach((s, i) => {
      const it = S.screens.item;
      if (!s.title || s.title.length > it.title_max) errs.push(`screens[${i}].title missing or over ${it.title_max}`);
      if (!s.body || s.body.length > it.body_max) errs.push(`screens[${i}].body missing or over ${it.body_max}`);
      if ((s.points || []).length > it.points_max_items) errs.push(`screens[${i}].points over ${it.points_max_items}`);
      (s.points || []).forEach((p, j) => { if (p.length > it.point_max) errs.push(`screens[${i}].points[${j}] over ${it.point_max}`); });
      if (s.link_href && !new RegExp(it.link_href_pattern).test(s.link_href)) errs.push(`screens[${i}].link_href must be https`);
      if (s.link_href && (!s.link_label || s.link_label.length > it.link_label_max)) errs.push(`screens[${i}].link_label missing or over ${it.link_label_max}`);
    });
  } else errs.push('screens must be a list');
  if (row.focus_object === 'form' && !row.consent_text) errs.push('consent_text is required when focus_object is form');
  const ql = row.qualify || [];
  if (ql.length) {
    if (row.focus_object !== 'form') errs.push('qualify only works when focus_object is form');
    if (ql.length > 4) errs.push('qualify: at most 4 questions');
    ql.forEach((q, i) => {
      if (!/^[a-z0-9_]+$/.test(q.key || '')) errs.push(`qualify[${i}].key must be lower-case letters, digits or _`);
      if (!q.label || q.label.length > 60) errs.push(`qualify[${i}].label missing or over 60`);
      const o = q.options || [];
      if (o.length < 2 || o.length > 8 || o.some((x) => !x.label || x.label.length > 48 || typeof x.fit !== 'boolean')) errs.push(`qualify[${i}].options: want 2-8, each {label (max 48), fit: true or false}`);
      else if (!o.some((x) => x.fit)) errs.push(`qualify[${i}] has no answer that fits`);
    });
    if (new Set(ql.map((q) => q.key)).size !== ql.length) errs.push('qualify keys must be different');
    if (row.status === 'live' && (!row.thank_you_qualified || !row.thank_you_not_qualified)) errs.push('a live page with qualify questions needs thank_you_qualified and thank_you_not_qualified');
  }
  if (row.focus_object === 'quiz') {
    if (!row.quiz_question || row.quiz_question.length > 90) errs.push('quiz_question is required (max 90) when focus_object is quiz');
    const qo = row.quiz_options || [];
    if (qo.length < 2 || qo.length > 4) errs.push('quiz_options: want 2-4');
    qo.forEach((o, i) => { if (!o.label || o.label.length > 40 || !o.result || o.result.length > 140) errs.push(`quiz_options[${i}] needs label (max 40) and result (max 140)`); });
    if ((row.form_fields || []).length && !row.consent_text) errs.push('consent_text is required when a quiz has form_fields');
  }
  if (row.focus_object === 'tiles') {
    const t = row.tiles || [];
    if (t.length < 2 || t.length > 4) errs.push('tiles: want 2-4');
    t.forEach((x, i) => { if (!x.title || x.title.length > 34 || (x.text || '').length > 90 || (x.tag || '').length > 18) errs.push(`tiles[${i}] needs title (max 34), text max 90, tag max 18`); });
  }
  if (row.focus_object === 'phone_chat' && !(row.chat_lines || []).length) errs.push('chat_lines are required when focus_object is phone_chat');
  if ((row.form_fields || []).includes('plan') && !(row.plan_options || []).length) errs.push('plan_options are required when form_fields has plan');
  if ((row.plan_options || []).some((o) => String(o).length > 60)) errs.push('plan_options item over 60');
  if (row.focus_object === 'episode') {
    if (!row.episode_url) errs.push('episode_url is required when focus_object is episode');
    if (!row.cta_href || !/^https:\/\//.test(row.cta_href)) errs.push('cta_href (an https booking page) is required when focus_object is episode');
  }
  (row.chat_lines || []).forEach((c, i) => { if (!['them', 'you'].includes(c.who) || !c.text || c.text.length > 90) errs.push(`chat_lines[${i}] bad`); });
  // Kyle, Dec 2: don't call people leads in copy
  const visible = [row.kicker, row.headline, row.subhead, row.cta_label, row.success_text, row.episode_title, row.offer_price, ...(row.plan_options || []), ...(sc || []).flatMap((s) => [s.title, s.body, s.link_label, ...(s.points || [])]), ...(row.chat_lines || []).map((c) => c.text), row.quiz_question, ...(row.quiz_options || []).flatMap((o) => [o.label, o.result]), ...ql.flatMap((q) => [q.label, ...(q.options || []).map((o) => o.label)]), ...(row.tiles || []).flatMap((t) => [t.title, t.text, t.tag])].join(' ');
  if (/\blead(s)?\b/i.test(visible)) errs.push('copy calls people "leads"; say people');
  return errs;
}

const FIELD = {
  firm: '<label><span>Firm</span><input name="firm" placeholder="Firm name" autocomplete="organization" required maxlength="120"></label>',
  claim_types: '<label><span>Claim types you take</span><input name="claim_types" placeholder="Claim types you take (e.g. Car Accident, SSDI)" required maxlength="200"></label>',
  states: '<label><span>States</span><input name="states" placeholder="States you take cases in" required maxlength="200"></label>',
  name: '<label><span>Name</span><input name="name" placeholder="Name" autocomplete="name" required maxlength="80"></label>',
  phone: '<label><span>Phone</span><input name="phone" placeholder="Phone" type="tel" autocomplete="tel" inputmode="tel" required pattern="[0-9 ()+.-]{10,20}"></label>',
  email: '<label><span>Email</span><input name="email" placeholder="Email (optional)" type="email" autocomplete="email" maxlength="120"></label>',
  request: '<label><span>What happened?</span><textarea name="request" placeholder="What happened? (optional)" maxlength="600" rows="2"></textarea></label>',
};

export function render(row, tpl, { live }) {
  const firm = row.firm_name || row.brand_name;
  const consent = esc(row.consent_text || '').replaceAll('{firm}', esc(firm));
  let focus;
  const formHtml = (hidden) => {
    const firmForm = (row.form_fields || []).includes('firm');
    const F = { ...FIELD, firm: FIELD.firm.replace('Firm name', esc(row.firm_placeholder || 'Firm name')), request: FIELD.request.replace('What happened? (optional)', esc(row.request_placeholder || 'What happened? (optional)')) };
    const ask = (row.qualify || []).map((q) => `<label><span>${esc(q.label)}</span><select name="q_${esc(q.key)}" data-q required><option value="" selected disabled>${esc(q.label)}</option>${q.options.map((o) => `<option data-fit="${o.fit ? 1 : 0}">${esc(o.label)}</option>`).join('')}</select></label>`).join('');
    const first = ask && (row.qualify_mode || 'first') === 'first';
    const open = ask ? `<div class="ask" data-ask>${ask}${first ? '<button class="btn wide" type="button" data-next>Next</button>' : ''}</div><div class="who" data-who${first ? ' hidden' : ''}>` : '';
    return `<form class="panel" id="pageForm" novalidate>${hidden || ''}${open}${(row.form_fields || []).map((f) => f === 'plan' ? `<label><span>Plan</span><select name="plan" required>${(row.plan_options || []).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>` : (f === 'email' && firmForm ? F.email.replace('Email (optional)', 'Work email').replace('maxlength', 'required maxlength') : f === 'email' && !(row.form_fields || []).includes('phone') ? F.email.replace('Email (optional)', 'Email').replace('maxlength', 'required maxlength') : F[f])).join('')}
      <p class="consent">${consent}</p>
      <button class="btn wide" type="submit">${esc(row.cta_label)}</button>${ask ? '</div>' : ''}
      ${live ? '' : '<p class="preview-flag">Preview: this form sends nothing.</p>'}
      <p class="status" id="formStatus" role="status" aria-live="polite"></p></form>`;
  };
  const ctaLink = (fallback) => `<a class="btn wide" href="${live && row.cta_href ? esc(row.cta_href) : fallback}"${live && /^https:/.test(row.cta_href || '') ? ' target="_blank" rel="noopener"' : ''} data-book>${esc(row.cta_label)}</a>`;
  if (row.focus_object === 'form') {
    focus = formHtml();
  } else if (row.focus_object === 'quiz') {
    const opts = (row.quiz_options || []).map((o) => `<button class="opt" type="button" data-opt data-r="${esc(o.result)}" aria-pressed="false">${esc(o.label)}</button>`).join('');
    const next = (row.form_fields || []).length ? formHtml('<input type="hidden" name="answer">') : `${ctaLink('#s1')}${live ? '' : '<p class="preview-flag">Preview: the button goes nowhere.</p>'}`;
    focus = `<div class="quiz"><p class="q">${esc(row.quiz_question)}</p><div class="opts">${opts}</div><div class="qres" hidden><p class="r"></p>${next}</div></div>`;
  } else if (row.focus_object === 'tiles') {
    const tiles = (row.tiles || []).map((t, i) => `<div class="tile" data-tile="${i}">${t.tag ? `<em>${esc(t.tag)}</em>` : ''}<b>${esc(t.title)}</b>${t.text ? `<span>${esc(t.text)}</span>` : ''}</div>`).join('');
    focus = `<div class="tiles">${tiles}</div>${ctaLink('#s1')}${live ? '' : '<p class="preview-flag">Preview: the button goes nowhere.</p>'}`;
  } else if (row.focus_object === 'episode') {
    const poster = row.episode_image ? `<img class="ep-img" src="${esc(row.episode_image)}" alt="" loading="eager">` : '';
    const yt = row.episode_youtube_id ? ` data-yt="${esc(row.episode_youtube_id)}"` : '';
    focus = `<div class="ep"${yt}>${poster}<a class="ep-play" href="${esc(row.episode_url)}" target="_blank" rel="noopener" data-ep>
        <span class="ep-btn" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>
        <span class="ep-txt"><b>${esc(row.episode_show || 'Watch the episode')}</b><span>${esc(row.episode_title || '')}</span></span></a></div>
      <a class="btn wide" href="${esc(row.cta_href)}" target="_blank" rel="noopener" data-book>${esc(row.cta_label)}</a>
      ${row.offer_price ? `<span class="price">${esc(row.offer_price)}</span>` : ''}
      ${live ? '' : '<p class="preview-flag">Preview: buttons open the episode and the booking page. Nothing is tracked.</p>'}`;
  } else {
    const bubbles = (row.chat_lines || []).map((c, i) => `<div class="bub ${c.who}" style="animation-delay:${0.4 + i * 0.7}s">${esc(c.text)}</div>`).join('');
    const href = live && row.cta_href ? esc(row.cta_href) : '#s0';
    focus = `<div class="phone" role="img" aria-label="${esc(row.chat_title || row.brand_name)} chat"><div class="bar">${esc(row.chat_title || row.brand_name)}</div>
      <div class="chat">${bubbles}</div><a class="btn wide" href="${href}">${esc(row.cta_label)}</a></div>
      ${live ? '' : '<p class="preview-flag">Preview: the phone button goes nowhere.</p>'}`;
  }
  const screens = row.screens.map((s, i) => {
    const last = i === row.screens.length - 1;
    const link = s.link_href ? `<a class="btn ghost" href="${esc(s.link_href)}" target="_blank" rel="noopener" data-link>${esc(s.link_label)}</a>` : '';
    const pts = (s.points || []).length ? `<ul class="points">${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : '';
    return `  <section class="screen" id="s${i + 1}" aria-label="${esc(s.title)}"><div class="in">
      <div class="copy"><h2>${esc(s.title)}</h2><p>${esc(s.body)}</p>${link}
      <button class="btn" type="button" data-top>${esc(row.cta_label)}</button></div><div class="obj">${pts}</div>
      ${last ? `<p class="legal">${esc(row.legal_text)}</p>` : ''}</div></section>`;
  }).join('\n');
  const pageJson = JSON.stringify({
    request_type: row.request_type || 'web_inquiry', page_id: row.page_id, template_id: row.template_id || 'swipe-base-v1', campaign_id: row.campaign_id, tenant_id: row.tenant_id || '',
    mode: live ? 'live' : 'preview', webhook: live ? row.webhook_url || '' : '', consent_version: row.consent_version || '',
    consent_text: (row.consent_text || '').replaceAll('{firm}', firm), success_text: row.success_text || 'Got it. Watch for a text from us.',
    go_yes: row.thank_you_qualified || '', go_no: row.thank_you_not_qualified || '',
  }).replace(/</g, '\\u003c');
  const map = {
    title: esc(`${row.headline} | ${row.brand_name}`), robots: live ? 'noindex,follow' : 'noindex,nofollow',
    csp: live ? '' : `<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://fonts.gstatic.com https: data:; connect-src 'none'">`,
    gtm: '', // live tags come from the domain's own GTM when a page is promoted; previews load nothing
    template_id: esc(row.template_id || 'swipe-base-v1'), page_id: esc(row.page_id), campaign_id: esc(row.campaign_id), parent_page_id: esc(row.parent_page_id || ''),
    color_bg: row.color_bg, color_accent: row.color_accent, color_ink: row.color_ink, color_on_accent: row.color_on_accent,
    logo_html: row.logo_url ? `<img src="${esc(row.logo_url)}" alt="">` : '', brand_name: esc(row.brand_name),
    kicker: esc(row.kicker), headline: esc(row.headline), subhead: esc(row.subhead),
    s0_class: { form: 'has-form', episode: 'has-ep', quiz: 'has-quiz', tiles: 'has-tiles' }[row.focus_object] || '',
    body_class: `l-${row.layout || 'stack'} t-${row.theme || 'dark'} m-${row.motif || 'none'}`, color_alt: row.color_alt || row.color_accent, focus_html: focus, screens_html: screens, page_json: pageJson,
  };
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in map ? map[k] : m));
}

function indexPage(built) {
  const li = built.map((r) => `<li><a href="./${esc(r.page_id)}/">${esc(r.page_id)}</a> · ${esc(r.claim_type)} · ${esc(r.brand_name)}${r.parent_page_id ? ` · learned from ${esc(r.parent_page_id)}` : ''}</li>`).join('');
  return `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Page template previews</title>
<body style="font:16px system-ui;margin:24px;max-width:640px"><h1>Page template previews</h1><p>Every page here is a preview: no tracking, nothing is sent. One row in BigQuery page_fills = one page.</p><p><a href="./compare/">Compare the Dec 14 page options</a></p><ul>${li}</ul></body>`;
}

export function main() {
  const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'swipe-base/slots.json'), 'utf8'));
  const tpl = fs.readFileSync(path.join(HERE, 'swipe-base/template.html'), 'utf8');
  const ri = args.indexOf('--rows');
  let files = ri >= 0 ? args.slice(ri + 1).filter((a) => !a.startsWith('--')) : fs.readdirSync(path.join(HERE, 'rows')).filter((f) => f.endsWith('.json')).map((f) => path.join(HERE, 'rows', f));
  const out = opt('--out', path.join(HERE, 'out'));
  const rows = loadRows(files);
  let bad = 0; const built = [];
  for (const row of rows) {
    const errs = validate(row, spec);
    if (row.status === 'live' && !flag('--allow-live')) errs.push('status is live but --allow-live was not given (needs Kyle\'s yes)');
    if (errs.length) { bad++; console.error(`✗ ${row.page_id || '(no page_id)'}\n  - ${errs.join('\n  - ')}`); continue; }
    const live = row.status === 'live';
    const dir = path.join(out, row.page_id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), render(row, tpl, { live }));
    built.push(row);
    console.log(`✓ ${row.page_id} (${live ? 'LIVE' : 'preview'}) -> ${path.relative(process.cwd(), dir)}/index.html`);
  }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), indexPage(built));
  if (bad) process.exitCode = 1;
  return built;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
