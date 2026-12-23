/* People, not requests: used by a firm page that sets data-people="on" (Kyle 2026-12-22). Someone who asked twice is one
 * person with one place in the list. Their newest request is the one shown; the earlier ones are kept under it.
 * Pure functions only, no page and no network. */
const time = v => { const t = Date.parse(v || ''); return isNaN(t) ? 0 : t; };
const sentAt = l => time((l.delivery || {}).at || l.first_seen);

/* The firm's exact words for a status: what its system sent, or what its report said. */
const withWords = l => ({...l, status: {...l.status, words: l.status.words || (l.status.source === 'firm_report' ? (l.delivery || {}).firm_report_status : '') || ''}});

/* One entry per person, in the order the list came in. An earlier request's status is used only when it was set after we
 * sent the newest request, so an old outcome never covers a new request that nobody has answered yet. */
export function groupPeople(leads) {
  const groups = new Map();
  leads.map(withWords).forEach(l => { const key = l.is_test ? 'test-' + l.lead_uid : l.person_uid || l.lead_uid; groups.set(key, (groups.get(key) || []).concat(l)); });
  return [...groups.values()].map(list => {
    const [newest, ...earlier] = [...list].sort((a, b) => sentAt(b) - sentAt(a));
    let status = newest.status;
    if (!status.status && !status.signed) {
      const later = earlier.filter(l => (l.status.status || l.status.signed) && time(l.status.at) > sentAt(newest)).sort((a, b) => time(b.status.at) - time(a.status.at))[0];
      if (later) status = later.status;
    }
    return {...newest, status, earlier, calls: list.flatMap(l => l.calls || [])};
  });
}

/* Where a status came from, in the firm's words, with its time: '' when there is no status. `stamp` formats a time. */
export function statusFrom(status, record, stamp) {
  if (!status.status && !status.signed) return '';
  const at = stamp(status.at), tail = at ? ' · ' + at : '';
  if (status.source === 'firm_system') return `From your ${record || 'system'}${status.words ? ': ' + status.words : ''}${tail}`;
  if (status.source === 'firm_report') return 'From your report' + (status.words ? ': ' + status.words : '') + tail;
  return 'Saved here' + tail;
}

/* "LawRuler 47001 · sent Dec 20". A person who never went through the firm's system has no number, and the page says so. */
export function numberLine(delivery, record, day) {
  const sent = delivery.at ? 'sent ' + day(delivery.at) : '';
  return [delivery.number ? `${record} ${delivery.number}` : `No ${record} number`, sent].filter(Boolean).join(' · ');
}

export const matchesNumber = (lead, q) => [lead, ...(lead.earlier || [])].some(l => String((l.delivery || {}).number || '').includes(q));
