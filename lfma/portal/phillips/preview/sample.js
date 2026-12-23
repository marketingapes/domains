/* Made-up people for the preview only. Nobody here is real: the phone numbers are 555-01xx and the emails are example.com. */
const consent = at => ({at, certificate: '', text: 'Sample consent wording. The real wording the person agreed to shows here.'});
const person = (n, letter, state, day, answers, status, extra = {}) => ({
  lead_uid: 'SAMPLE-' + n, is_test: false, name: `Sample ${letter}.`, state, phone: '+1555555010' + n, email: `sample.${letter.toLowerCase()}@example.com`,
  first_seen: `2026-12-${day}T17:05:00Z`, answers: {app: 'uber', year: '2022_or_later', told: 'friend_family', receipt: 'yes', lawyer: 'no', best_time: 'evening', voicemail_ok: 'yes', ...answers},
  consent: consent(`2026-12-${day}T17:05:00Z`), delivery: {at: `2026-12-${day}T17:06:00Z`, firm_report: 'Litify report', firm_report_status: extra.report || ''},
  status: {status, signed: status === 'Signed', source: status ? 'firm_report' : '', at: '', note: '', by: ''}});

export function sample(empty) {
  return {campaign_id: 'PLG-RIDESHARE-SA-001', generated_at: '', statuses: ['Working', 'Turned down', 'Signed'], viewer: {contact: true, can_edit: true, can_request: true},
    marketing: {spend_total: null, spend_as_of: ''},   // no spend is invented here, so cost per signed has nothing to show
    leads: empty ? [] : [
      person(1, 'A', 'NV', 30, {}, ''),
      person(2, 'B', 'FL', 30, {app: 'lyft', told: 'police', voicemail_ok: 'no', best_time: 'morning'}, ''),
      person(3, 'C', 'AZ', 29, {told: 'medical'}, 'Working', {report: 'Working'}),
      person(4, 'D', 'GA', 29, {told: 'rideshare_company'}, 'Signed', {report: 'Converted'}),
      person(5, 'E', 'WA', 28, {receipt: 'not_sure'}, 'Turned down', {report: 'Turned Down · Could not get the ride receipt'}),
      person(6, 'F', 'OH', 28, {app: 'lyft', told: 'nobody_yet'}, 'Turned down', {report: 'Turned Down · Did not answer our calls'})]};
}
