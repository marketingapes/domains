/* Shared sign-in gate for Perspective tool pages (Request a campaign, Sofia scheduling). Kyle 2026-12-21: "make sure
 * Request a campaign is behind the sign in for them". Same email-code sign-in and the same tab session as the campaign
 * pages, so signing in on any of them opens all of them. The server still checks the session on every call. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* The session's own expiry (the server signs it; this only avoids showing a page that would fail on send). */
function stillValid(token) {
  try {
    const body = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(body + '='.repeat((4 - body.length % 4) % 4))).x * 1000 > Date.now() + 60000;
  } catch { return false; }
}

export function currentSession(client) {
  const key = 'perspective-session-' + client, s = sessionStorage.getItem(key) || '';
  if (s && !stillValid(s)) { sessionStorage.removeItem(key); return ''; }
  return s;
}

/* Shows the sign-in form in `mount` and calls onSignedIn(session) once the code is accepted. */
export function signIn({hub, client, mount, title = 'Sign in', lead = 'Enter your work email. We email you a 6-digit code. No password.', onSignedIn}) {
  let email = '', codeSent = false, error = '', notice = '';
  async function post(path, payload) {
    const r = await fetch(hub + '/portal/' + client + path, {method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'That did not work. Try again.');
    return j;
  }
  function render() {
    mount.innerHTML = `<form class="signin" id="login"><h1>${esc(title)}</h1><p>${esc(lead)}</p>
      <label for="email">Work email</label><input id="email" type="email" name="email" autocomplete="email" required value="${esc(email)}"${codeSent ? ' readonly' : ''}>
      ${codeSent ? '<label for="code">6-digit code</label><input id="code" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>' : ''}
      <div class="save"><button class="btn" type="submit">${codeSent ? 'Sign in' : 'Email me a code'}</button>${codeSent ? '<button class="btn ghost" type="button" id="resend">Send a new code</button>' : ''}</div>
      ${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}</form>`;
    const f = mount.querySelector('#login');
    f.onsubmit = async e => {
      e.preventDefault();
      email = f.elements.email.value.trim().toLowerCase(); error = notice = '';
      try {
        if (codeSent) {
          const j = await post('/verify', {email, code: f.elements.code.value.trim()});
          sessionStorage.setItem('perspective-session-' + client, j.session);
          return onSignedIn(j.session);
        }
        await post('/login', {email}); codeSent = true; notice = 'Check your email for the code.';
      } catch (err) { error = err.message; }
      render(); const c = mount.querySelector('#code'); if (c) c.focus();
    };
    const again = mount.querySelector('#resend');
    if (again) again.onclick = async () => {
      try { await post('/login', {email}); notice = 'A new code is on its way.'; error = ''; } catch (err) { error = err.message; notice = ''; }
      render();
    };
  }
  render();
}
