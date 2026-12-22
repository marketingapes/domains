import fs from 'node:fs';
import {brands,topics,VERSION,intakeModes,defaultClass} from './catalog.mjs';
import {createPlan} from './model.mjs';
import {renderIntakePage} from './pages.mjs';
import {RETIRED} from './retired.mjs';
const source='campaign-system';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const live=brands.filter(b=>!RETIRED.has(b.id));
for(const b of live){
 const dir=`${b.id}/campaigns`;fs.mkdirSync(dir,{recursive:true});
 for(const file of ['catalog.mjs','model.mjs','app.mjs','style.css','pages.mjs','preview.mjs'])fs.copyFileSync(`${source}/${file}`,`${dir}/${file}`);
 fs.writeFileSync(`${dir}/index.html`,fs.readFileSync(`${source}/studio.html`,'utf8').replaceAll('__BRAND__',esc(b.name)).replaceAll('__ID__',b.id));
 fs.mkdirSync(`${dir}/preview`,{recursive:true});
 fs.writeFileSync(`${dir}/preview/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Campaign preview</title><style>body{margin:0}iframe{width:100%;height:100vh;border:0}#error{font:18px system-ui;padding:24px}</style><p id="error" role="alert"></p><iframe id="preview" title="Campaign intake page preview" sandbox="allow-scripts"></iframe><script type="module" src="../preview.mjs"></script></html>`);
 for(const t of topics){
  const plan=createPlan({brand:b.id,topic:t.id,campaignClass:defaultClass(t.id),start:'2026-09-14'});
  for(const mode of intakeModes){fs.mkdirSync(`${dir}/${t.id}/${mode.mode}`,{recursive:true});fs.writeFileSync(`${dir}/${t.id}/${mode.mode}/index.html`,renderIntakePage(plan,mode.mode));}
  fs.mkdirSync(`${dir}/${t.id}`,{recursive:true});
  fs.writeFileSync(`${dir}/${t.id}/index.html`,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${esc(t.name)} campaign · ${esc(b.name)}</title><meta name="description" content="Preview a ${esc(t.name)} campaign, review the page approach and configure a two-week sprint."><link rel="stylesheet" href="../style.css"></head><body style="--accent:${b.color}"><header><a href="/">${esc(b.name)}</a><a href="../">Campaign studio</a></header><main><div class="hero"><p class="eyebrow">${esc(t.category)} · Campaign preview</p><h1>${esc(t.name)}.<br>A clear next step.</h1><p class="notice">Template preview for campaign discussion. This page does not collect legal inquiries or confirm that a firm is accepting claims.</p><p>Build a focused campaign around ${esc(t.name.toLowerCase())}, with a clear audience, a dedicated page and a verified inquiry destination.</p><a class="cta primary" data-cta-id="configure-campaign" href="../?brand=${b.id}&topic=${t.id}">Customize this campaign</a></div><div class="topic-grid"><section class="panel"><h2>What this campaign needs</h2><p>${esc(t.review)}</p><p>${t.id==='mva'?'Start with a proposed 50-mile radius around the firm’s office. Confirm the address, service area and permitted jurisdictions before targeting.':'Confirm the approved states, acceptance criteria and responsible firm before accepting inquiries.'}</p></section><section class="panel"><h2>Three intake pages</h2>${intakeModes.map(m=>`<p><a href="./${m.mode}/">${esc(m.name)}</a> — ${esc(m.description)}</p>`).join('')}<p>Channel selection and any retargeting depend on campaign eligibility and approved data use.</p></section></div><section class="panel"><h2>Request → Review → Launch → Updates</h2><p>Agree scope and funding, review the page and disclosures, verify a complete inquiry handoff, then run a 14-day sprint. Review spend and returned outcomes daily.</p><p>Payment begins preparation. It does not replace launch review or guarantee a number of leads or signed cases.</p>${t.source?`<p>Research starting point: <a href="${t.source}" rel="noreferrer">JPML September 2026 docket report</a>, MDL ${t.mdl}. A docket listing does not establish eligibility, liability, a filing deadline or current intake availability.</p>`:''}</section></main><footer>Campaign preview · ${esc(b.name)} · No attorney-client relationship is created. This template requires campaign-specific review before consumer publication.</footer></body></html>`);
 }
 fs.writeFileSync(`${dir}/release.json`,JSON.stringify({version:VERSION,brand:b.id,topics:topics.length,status:'demo',leadCollection:false,indexing:false},null,2)+'\n');
 // Foundation v1.2: <tenant>/domain.json is the permanent capability foundation and is
 // never written by a campaign build. Campaign state belongs to the campaign artifact --
 // ${dir}/release.json above is the build record. Do not reintroduce a domain.json write.
}
console.log(`Built ${live.length} studios and ${live.length*topics.length} topic previews.`);
