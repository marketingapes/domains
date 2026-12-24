#!/usr/bin/env node
// Builds the comparison page for the Dec 14 page options:
//   out/compare/index.html          every domain, every option: phone + desktop picture, link, why, the three passes
//   out/compare/frames/<code>.html  capture sheet per domain (live iframes at fixed spots, used to take the pictures)
// Pictures live in out/compare/shots/<page_id>-m.jpg and -d.jpg; where a picture is missing the page shows a live mini frame instead.
//   node page-templates/options/compare.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'out', 'compare');
const idx = JSON.parse(fs.readFileSync(path.join(HERE, 'dec14-index.json'), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
const has = (f) => fs.existsSync(path.join(OUT, 'shots', f));

// capture sheets: column i at x = 24 + 620*i; phone 390x844 at .6 (234x506) at y 56; desktop 1440x900 at .4 (576x360) at y 586
for (const d of idx) {
  const cols = d.options.map((o, i) => {
    const x = 24 + 620 * i;
    return `<div class="lab" style="left:${x}px;top:16px">${esc(o.page_id)}</div>
<div class="m" aria-hidden="true" style="left:${x}px;top:56px"><iframe src="../../${esc(o.page_id)}/" width="390" height="844" scrolling="no"></iframe></div>
<div class="d" aria-hidden="true" style="left:${x}px;top:586px"><iframe src="../../${esc(o.page_id)}/" width="1440" height="900" scrolling="no"></iframe></div>`;
  }).join('\n');
  fs.writeFileSync(path.join(OUT, 'frames', `${d.code}.html`), `<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${esc(d.domain)} capture</title>
<style>body{margin:0;background:#2a2a2e;width:1920px;height:992px;overflow:hidden;font:600 14px system-ui;color:#ddd}.lab{position:absolute}
.m,.d{position:absolute;overflow:hidden;background:#000}.m{width:234px;height:506px}.d{width:576px;height:360px}
.m iframe{transform:scale(.6);transform-origin:0 0;border:0}.d iframe{transform:scale(.4);transform-origin:0 0;border:0}</style>${cols}`);
}

// one capture page that steps through every domain on a timer (?t=seconds&from=index), so pictures can be taken without reloading
const codes = idx.map((d) => ({ code: d.code, ids: d.options.map((o) => o.page_id) }));
fs.writeFileSync(path.join(OUT, 'frames', 'all.html'), `<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>capture</title>
<style>body{margin:0;background:#2a2a2e;width:1920px;height:992px;overflow:hidden;font:700 15px system-ui;color:#ddd}.lab{position:absolute}#cur{position:absolute;right:40px;top:12px;font-size:22px;color:#7cf2a8}
.m,.d{position:absolute;overflow:hidden;background:#000}.m{width:234px;height:506px}.d{width:576px;height:360px}
.m iframe{transform:scale(.6);transform-origin:0 0;border:0}.d iframe{transform:scale(.4);transform-origin:0 0;border:0}</style><div id="cur"></div><div id="box"></div>
<script>var C=${JSON.stringify(codes)},q=new URLSearchParams(location.search),t=+(q.get('t')||12),i=+(q.get('from')||0);
function show(){var c=C[i%C.length];document.getElementById('cur').textContent='#'+(i%C.length)+' '+c.code;
document.getElementById('box').innerHTML=c.ids.map(function(id,k){var x=24+620*k;return '<div class="lab" style="left:'+x+'px;top:16px">'+id+'</div>'+
'<div class="m" style="left:'+x+'px;top:56px"><iframe src="../../'+id+'/" width="390" height="844" scrolling="no"></iframe></div>'+
'<div class="d" style="left:'+x+'px;top:586px"><iframe src="../../'+id+'/" width="1440" height="900" scrolling="no"></iframe></div>'}).join('');i++}
show();setInterval(show,t*1000)</script>`);

const PREVIEW = 'https://page-templates-preview.onrender.com';
const shot = (o, kind) => {
  const f = `${o.page_id}-${kind}.jpg`;
  if (has(f)) return `<img src="shots/${esc(f)}" alt="${kind === 'm' ? 'Phone' : 'Desktop'} view of ${esc(o.page_id)}" loading="lazy">`;
  return kind === 'm' ? `<div class="live m"><iframe src="../${esc(o.page_id)}/" loading="lazy" width="390" height="844" scrolling="no" title="Phone view"></iframe></div>`
    : `<div class="live d"><iframe src="../${esc(o.page_id)}/" loading="lazy" width="1440" height="900" scrolling="no" title="Desktop view"></iframe></div>`;
};
const total = idx.reduce((n, d) => n + d.options.length, 0);
const nav = idx.map((d) => `<a href="#${esc(d.code)}">${esc(d.domain)}</a>`).join('');
const sections = idx.map((d) => `
<section class="dom" id="${esc(d.code)}">
  <header><h2>${esc(d.domain)}</h2><span class="grp">${esc(d.group)}</span></header>
  <p class="comp"><b>Who does this better:</b> <a href="${esc(d.competitor.url)}" target="_blank" rel="noopener">${esc(d.competitor.name)}</a>. ${esc(d.competitor.note)} <b>How we beat them:</b> ${esc(d.competitor.beat)}</p>
  <div class="opts">${d.options.map((o) => `
    <article class="opt">
      <div class="pics"><a href="../${esc(o.page_id)}/" target="_blank" rel="noopener" class="pm">${shot(o, 'm')}</a><a href="../${esc(o.page_id)}/" target="_blank" rel="noopener" class="pd">${shot(o, 'd')}</a></div>
      <h3>${o.letter ? `Option ${esc(o.letter.toUpperCase())}` : 'Built Dec 13'} · ${esc(o.angle)}</h3>
      <p class="why">${esc(o.why)}</p>
      <dl><dt>Missing</dt><dd>${esc(o.passes?.missing)}</dd><dt>Realistic?</dt><dd>${esc(o.passes?.realistic)}</dd></dl>
      <p class="meta">${esc(o.focus_object)} · ${esc(o.layout || 'stack')} layout${o.theme === 'light' ? ' · light' : ''}${o.consent_version && /DRAFT/.test(o.consent_version) ? ' · consent wording is a draft' : ''}</p>
      <a class="open" href="../${esc(o.page_id)}/" target="_blank" rel="noopener">Open ${esc(o.page_id)}</a>
    </article>`).join('')}
  </div>
</section>`).join('');

fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Page options to pick · Dec 14</title>
<style>
:root{color-scheme:dark;--bg:#0b0d10;--ink:#eef1f5;--mute:#9aa3ae;--line:#232831;--card:#12161c;--acc:#7cf2a8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
.wrap{max-width:1280px;margin:0 auto;padding:24px 18px 60px}
h1{font-size:clamp(26px,5vw,40px);margin:0 0 8px;letter-spacing:-.02em}.lead{color:var(--mute);max-width:70ch;margin:0 0 14px}
.rules{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px;padding:0;list-style:none}.rules li{border:1px solid var(--line);border-radius:999px;padding:5px 12px;font-size:13px;color:var(--mute)}
nav{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 28px}nav a{font-size:12px;color:var(--ink);text-decoration:none;border:1px solid var(--line);border-radius:8px;padding:4px 8px}
nav a:hover{border-color:var(--acc)}
.dom{border-top:1px solid var(--line);padding:26px 0}.dom header{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px}
h2{margin:0;font-size:22px}.grp{font-size:12px;color:var(--acc);border:1px solid var(--line);border-radius:999px;padding:2px 10px}
.comp{color:var(--mute);font-size:13px;max-width:100ch}.comp a{color:var(--ink)}
.opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px}
.opt{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;display:grid;gap:8px;align-content:start}
.pics{display:grid;grid-template-columns:117px 1fr;gap:10px;align-items:start}
.pics img{width:100%;display:block;border-radius:10px;border:1px solid var(--line)}
.live{overflow:hidden;border-radius:10px;border:1px solid var(--line);position:relative;background:#000}
.live.m{width:117px;height:253px}.live.m iframe{transform:scale(.3);transform-origin:0 0;border:0;pointer-events:none}
.live.d{width:100%;aspect-ratio:1440/900}.live.d iframe{transform:scale(.16);transform-origin:0 0;border:0;pointer-events:none}
h3{margin:0;font-size:15px}.why{margin:0;font-size:14px}
dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px}dt{color:var(--acc);font-weight:600}dd{margin:0;color:var(--mute)}
.meta{margin:0;font-size:12px;color:var(--mute)}.open{color:var(--acc);font-size:13px;word-break:break-all}
footer{color:var(--mute);font-size:12px;border-top:1px solid var(--line);padding-top:16px}
</style></head><body><div class="wrap">
<h1>Page options to pick</h1>
<p class="lead">${idx.length} domains, ${total} options, built the night of Dec 13-14. Every page is a preview: no tags, forms send nothing, nothing is live. Pick a letter per domain and say which ones go live. Each option differs in offer, angle or layout, not just color.</p>
<ul class="rules"><li>Swipe screens, screen 1 converts</li><li>Phone and desktop layouts</li><li>No sticky bottom bar</li><li>"People", not leads</li><li>No result numbers we can't back</li></ul>
<nav>${nav}</nav>
${sections}
<footer>Each option was checked three ways: what is missing, whether it is realistic with our data and access today, and who does this better (one real competitor page per domain, read Dec 14) and how we beat them. Pages built from BigQuery evolution_engine.page_fills rows on the page-templates branch (draft PR #619). Pictures taken from this preview site.</footer>
</div></body></html>`);
console.log(`compare: ${idx.length} domains, ${total} options -> out/compare/`);
