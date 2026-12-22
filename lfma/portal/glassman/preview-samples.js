/* PREVIEW BRANCH ONLY. Made-up people so the page can be looked at without signing in. No request leaves the browser. */
sessionStorage.setItem('perspective-session-glassman', 'preview');
const ago = (d, h = 0) => new Date(Date.now() - (d * 24 + h) * 3600e3).toISOString().replace(/\.\d+/, '');
const rep = (words, d = 13) => ({status: words.startsWith('Unable') ? 'No response' : words === 'Contacted' ? 'Contacted' : 'Not a fit', signed: false, at: ago(d), source: 'firm_report', report: words});
const none = {status: '', signed: false, at: '', source: '', words: '', by: '', note: '', consult_date: ''};
let n = 0;
const p = (name, state, d, number, o = {}) => { n++; const id = 'SAMPLE-' + String(n).padStart(3, '0'), s = o.status || none;
  return {lead_uid: id, person_uid: o.person || id, is_test: false, first_seen: ago(d, 1), name: 'Sample ' + name, phone: '+1617555' + String(100 + n).padStart(4, '0'), email: 'sample' + n + '@example.com', state,
    kind: o.kind || 'Eligibility quiz', tier: o.tier || 'Qualified', role: '', source: 'facebook', ad: {label: '', url: ''}, calls: [],
    status: {...none, ...s}, delivery: {at: ago(d), via: o.via || 'lawruler', confirmed: !!o.confirmed, firm_report_status: s.report || '', firm_report: s.report ? 'Sample report' : '', number, older_record: !!o.older}}; };
const leads = [
  p('Person One', 'MA', 1, '90112', {confirmed: true}), p('Person Two', 'NH', 1.4, '90111'), p('Person Three', 'MA', 2, '61207', {older: true, person: 'SAMPLE-010'}),
  p('Person Four', 'RI', 2.5, '90104', {status: {status: 'Contacted', signed: false, at: ago(0, 3), source: 'firm_system', words: 'Pending Intake', by: 'lawruler-webhook'}}), p('Person Five', 'MA', 3, '90101', {tier: 'Borderline'}),
  p('Person Six', 'MA', 16, '90066', {status: rep('Unable to Reach - Day 13')}), p('Person Seven', 'CT', 17, '90061', {status: rep('Disqualified - Already Represented')}),
  p('Person Eight', 'ME', 18, '90055', {status: {status: 'Consult booked', signed: false, at: ago(6), source: 'portal', by: 'sample@example.com', consult_date: ago(-6).slice(0, 10), note: 'Sample note'}}),
  p('Person Nine', 'MA', 22, '', {via: 'firm_report', status: rep('Contacted', 14)}), p('Person Three', 'MA', 40, '61207', {status: rep('Unable to Reach - Day 18', 30)})];
let loads = 0;
const json = body => ({ok: true, status: 200, json: async () => structuredClone(body)});
window.fetch = async (url, o = {}) => {
  if (o.method === 'POST') { const m = /leads\/([^/]+)\/status/.exec(url), l = m && leads.find(x => x.lead_uid === decodeURIComponent(m[1])); if (l) l.status = {...l.status, ...JSON.parse(o.body), at: ago(0), source: 'portal', by: 'sample@example.com', words: ''}; return json({ok: true}); }
  if (++loads === 2) leads[1].status = {...none, status: 'Contacted', at: ago(0), source: 'firm_system', words: 'Contacted', by: 'lawruler-webhook'};   // press Refresh once: a status arrives
  return json({campaign_id: 'sample', generated_at: ago(0), viewer: {contact: true, can_edit: true, can_request: true}, statuses: ['New', 'Contacted', 'Consult booked', 'Retained', 'Not a fit', 'No response'],
    data_notes: {web: 'Each person appears here when we send them to your LawRuler, with the number it gave back.', firm: 'We show the newest status, whether you saved it here or your LawRuler sent it. Until there is one, we show your latest report.'}, marketing: null, campaigns: [], leads});
};
document.querySelector('.top').insertAdjacentHTML('afterend', '<div class="notice" role="note" id="sample-note">Preview with made-up people. Nothing here is real or saved. Press Refresh once to see a status arrive from LawRuler.</div>');
