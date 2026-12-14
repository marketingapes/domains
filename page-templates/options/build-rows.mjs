#!/usr/bin/env node
// Writes page-templates/rows/<page_id>.json for every option in dec14-defs*.mjs, plus options/dec14-index.json
// (the comparison page reads it). Preview only: every row is status "preview".
//   node page-templates/options/build-rows.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMAINS, emailConsent, b2bConsent } from './dec14-defs.mjs';
import { DOMAINS2 } from './dec14-defs-2.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROWS = path.join(HERE, '..', 'rows');
const ALL = [...DOMAINS, ...DOMAINS2];
const LETTERS = 'abcdefgh';
const META = ['slug', 'why', 'angle', 'passes', 'parent'];

const index = [];
for (const d of ALL) {
  const entry = { code: d.code, domain: d.domain, group: d.group, competitor: d.competitor, options: [] };
  for (const id of d.existing || []) {
    const r = JSON.parse(fs.readFileSync(path.join(ROWS, `${id}.json`), 'utf8'));
    entry.options.push({ page_id: id, existing: true, why: r.hypothesis || '', angle: r.focus_object === 'form' ? 'Form (built Dec 13)' : 'Sofia phone (built Dec 13)', layout: r.layout || 'stack', focus_object: r.focus_object,
      passes: { missing: 'Built Dec 13; waits on your pick and consent sign-off.', realistic: 'Yes: same consent and campaign as the tested confirm path.' } });
  }
  const offset = entry.options.length;
  d.options.forEach((o, i) => {
    const letter = LETTERS[offset + i];
    const page_id = `${d.code}-opt-${letter}-${o.slug}`;
    const row = { page_id, template_id: 'swipe-base-v1', parent_page_id: o.parent || null, hypothesis: o.why, status: 'preview', domain: d.domain, path: `/options/${letter}-${o.slug}/`,
      campaign_id: `${d.code.toUpperCase()}-OPTIONS-20261214`, tenant_id: d.code, layout: 'stack', theme: 'dark', motif: 'none', ...d.base };
    for (const [k, v] of Object.entries(o)) if (!META.includes(k)) row[k] = v;
    const FP = { ma: 'Agency name', leadapes: 'Business name', seoapes: 'Business name', dma: 'Business name', dental: 'Practice name', tnd: 'Practice name', health: 'Clinic name' };
    if (FP[d.code] && !row.firm_placeholder) row.firm_placeholder = FP[d.code];
    if (row.focus_object !== 'form' && !row.form_fields) row.form_fields = [];
    const hasForm = row.focus_object === 'form' || (row.focus_object === 'quiz' && (row.form_fields || []).length);
    if (hasForm && !row.consent_text) {
      const b2b = (row.form_fields || []).includes('firm') || (row.form_fields || []).includes('phone');
      row.consent_text = b2b ? b2bConsent(row.cta_label) : emailConsent(row.cta_label, row.brand_name);
      row.consent_version = b2b ? 'b2b-contact-v1-DRAFT' : 'email-optin-v1-DRAFT';
    }
    fs.writeFileSync(path.join(ROWS, `${page_id}.json`), JSON.stringify(row, null, 1) + '\n');
    entry.options.push({ page_id, letter, why: o.why, angle: o.angle, layout: row.layout, theme: row.theme, focus_object: row.focus_object, passes: o.passes, consent_version: row.consent_version || null });
  });
  index.push(entry);
}
fs.writeFileSync(path.join(HERE, 'dec14-index.json'), JSON.stringify(index, null, 1) + '\n');
console.log(`${index.length} domains, ${index.reduce((n, e) => n + e.options.length, 0)} options (${index.reduce((n, e) => n + e.options.filter((o) => !o.existing).length, 0)} new rows)`);
