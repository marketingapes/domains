// The inquiry goes to the same intake as /order/: it saves a Buyer Board row, then emails Kyle.
// If it can't be saved, the visitor gets the ready-made email instead, so nothing is lost.
const INTAKE = 'https://hook.us2.make.com/dwzmtn5xbkdrt6pjvli9jgy3auppobbi';
export const SCHEMA = 'ma.system_inquiry/v1';
export function validateInquiry(values) {
  const fields = ['contact_name','email','company','engagement','notes'];
  const clean = Object.fromEntries(fields.map(key => [key, String(values[key] || '').trim()]));
  if (values.company_website) throw new Error('Please use the email address to contact Kyle.');
  if (!clean.contact_name || clean.contact_name.length > 100) throw new Error('Enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) || clean.email.length > 254) throw new Error('Enter a valid email address.');
  if (!clean.company || clean.company.length > 160) throw new Error('Enter your business or agency name.');
  if (!['direct','white-label'].includes(clean.engagement)) throw new Error('Choose who this inquiry is for.');
  if (clean.notes.length < 10 || clean.notes.length > 1200) throw new Error('Describe your idea in 10–1,200 characters.');
  return clean;
}
export function buildInquiry(values, submissionId, now = new Date().toISOString()) {
  if (!/^ma-inquiry-[a-f0-9-]{36}$/i.test(submissionId)) throw new Error('Unable to create an inquiry reference. Please email Kyle.');
  return {schema:SCHEMA,submission_id:submissionId,tenant_id:'MA',domain_id:'marketingapes.com',
    product:'system-inquiry',type:'ma_system_inquiry',lead_source:'ma_home_inquiry',
    ...validateInquiry(values),created_at:now,contact_method:'email',
    automatic_contact_authorized:false};
}
export function emailLink(payload) {
  const body = `System inquiry: ${payload.submission_id}\n\nName: ${payload.contact_name}\nEmail: ${payload.email}\nBusiness: ${payload.company}\nEngagement: ${payload.engagement}\n\n${payload.notes}\n\nPrepared on MarketingApes.com. This is an inquiry, not an order.`;
  return 'mailto:kyleg@marketingapes.com?subject='+encodeURIComponent('Marketing Apes System Inquiry')+'&body='+encodeURIComponent(body);
}
// The intake answers exactly {"ok":true} only after the Buyer Board row is written. Anything else is not saved.
export async function sendInquiry(payload, {endpoint = INTAKE,fetchImpl = fetch,signal,sourceUrl = 'https://marketingapes.com/'} = {}) {
  const body = new URLSearchParams({tenant_id:'MA',buyer_name:payload.company,contact_name:payload.contact_name,email:payload.email,
    type:payload.engagement === 'white-label' ? 'agency / white-label partner' : 'direct business',product:'Website inquiry',
    notes:`${payload.notes} [ref ${payload.submission_id}]`,source_url:sourceUrl});
  const response = await fetchImpl(endpoint,{method:'POST',credentials:'omit',redirect:'error',body,signal});
  if (response.status !== 200) throw new Error('not saved');
  const reply = await response.json();
  if (!reply || Object.keys(reply).length !== 1 || reply.ok !== true) throw new Error('not saved');
  return true;
}
if (typeof document !== 'undefined') {
  const form = document.getElementById('system-inquiry');
  const status = document.getElementById('inquiry-status');
  const review = document.getElementById('inquiry-review');
  let submissionId;
  // Persist only the reference. Personal details are never stored or added to analytics.
  try { submissionId = sessionStorage.getItem('ma_system_inquiry_id'); } catch {}
  if (!/^ma-inquiry-[a-f0-9-]{36}$/i.test(submissionId || '')) submissionId = 'ma-inquiry-'+crypto.randomUUID();
  try { sessionStorage.setItem('ma_system_inquiry_id',submissionId); } catch {}
  let sending = false;
  form.querySelector('button').disabled = false;
  form.addEventListener('input',() => { review.hidden = true; status.textContent = ''; });
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    sending = true;
    const button = form.querySelector('button');button.disabled = true;
    let payload;
    try {
      payload = buildInquiry(Object.fromEntries(new FormData(form)),submissionId);
      status.textContent = 'Sending…';
      await sendInquiry(payload,{signal:AbortSignal.timeout(22000),sourceUrl:location.origin+location.pathname});
      form.reset();
      submissionId = 'ma-inquiry-'+crypto.randomUUID();
      try { sessionStorage.setItem('ma_system_inquiry_id',submissionId); } catch {}
      status.textContent = 'Sent. Kyle will email you back.';
      (window.dataLayer = window.dataLayer || []).push({event:'ee_inquiry_sent',tenant_id:'MA',domain:'marketingapes.com'});
    } catch (error) {
      if (!payload) { status.textContent = error.message;review.hidden = true; }
      else {
        document.getElementById('inquiry-summary').textContent = `${payload.contact_name} · ${payload.company}\n${payload.email}\n\n${payload.notes}\n\nReference: ${payload.submission_id}`;
        document.getElementById('inquiry-email').href = emailLink(payload);
        review.hidden = false;status.textContent = 'That did not send. Your note is ready to email below.';
      }
    } finally {sending = false;button.disabled = false;}
  });
}
