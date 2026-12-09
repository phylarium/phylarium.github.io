'use strict';

// Signing in, on the start screen: Sign in and Create account open a small panel. The player types an email, the
// accounts server (tools/accounts/server.mjs) mails a code and a link, and either one signs in; the first sign-in
// makes the account. The session is kept on this device under one key for every channel. The worlds' saves
// follow the account (sync.js).

/** Where the accounts server answers: a local one while the game runs locally. */
const ACCOUNT_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? 'http://localhost:8767'
  : 'https://api.phylarium.com';
const ACCOUNT_KEY = 'phylarium-account';

/** @typedef {{ session: string, email: string }} Account */
/** @typedef {{ step: 'email' | 'code' | 'in', mode: 'signin' | 'create', email: string, note: string, busy: boolean }} AccountView */

/** The account this device is signed in to, if any. @returns {Account | null} */
const accountNow = () => {
  try {
    const a = JSON.parse(store.get(ACCOUNT_KEY) ?? 'null');
    return a && typeof a.session === 'string' && typeof a.email === 'string' ? a : null;
  } catch {
    return null;
  }
};

/**
 * Asks the accounts server something; the answer's status and body, or status 0 when it cannot be reached.
 * @param {string} method
 * @param {string} path
 * @param {unknown} [body]
 * @returns {Promise<{ status: number, body: any }>}
 */
const askAccounts = (method, path, body) =>
  fetch(ACCOUNT_API + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(accountNow() ? { authorization: `Bearer ${accountNow()?.session}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
    .then(async res => ({ status: res.status, body: await res.json().catch(() => null) }))
    .catch(() => ({ status: 0, body: null }));

/** What a failed answer means to the player. @param {number} status */
const accountTrouble = status =>
  status === 0
    ? "Can't reach the server. Try again later."
    : status === 429
      ? 'Too many tries. Wait a while.'
      : status === 401
        ? 'That code is wrong or too old.'
        : status === 400
          ? "That doesn't look like an email."
          : 'Something went wrong. Try again.';

const esc = (/** @type {string} */ s) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

/** The panel's inside for one step: the email, the code, or who is signed in. @param {AccountView} v */
const accountHtml = v => {
  const note = v.note ? `<p class="account-note">${esc(v.note)}</p>` : '',
    off = v.busy ? ' disabled' : '';
  if (v.step === 'in')
    return `<h2 id="account-title">Signed in</h2><p>${esc(v.email)}</p>${note}
      <button type="button" class="account-go" data-do="signout"${off}>Sign out</button>`;
  if (v.step === 'code')
    return `<h2 id="account-title">Check your email</h2><p>A code is on its way to ${esc(v.email)}.</p>
      <input class="account-input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"
        placeholder="123456" aria-label="Code">${note}
      <button type="submit" class="account-go" data-do="code"${off}>Sign in</button>
      <button type="button" class="account-back" data-do="again">Use another email</button>`;
  const [title, what] =
    v.mode === 'create'
      ? ['Create account', "We'll email you a code to confirm it."]
      : ['Sign in', "We'll email you a code."];
  return `<h2 id="account-title">${title}</h2><p>${what}</p>
    <input class="account-input" name="email" type="email" autocomplete="email" value="${esc(v.email)}"
      placeholder="you@example.com" aria-label="Email">${note}
    <button type="submit" class="account-go" data-do="email"${off}>Send code</button>`;
};

// oxlint-disable-next-line fp/no-let -- the panel's step, changed by the player and the server's answers
let accountView = /** @type {AccountView} */ ({ step: 'email', mode: 'signin', email: '', note: '', busy: false });

/** The start menu's buttons and the panel, drawn for the account and step there are now. */
const drawAccount = (/** @type {Partial<AccountView>} */ change = {}) => {
  const account = accountNow();
  accountView = { ...accountView, ...change, ...(account ? { step: 'in', email: account.email } : {}) };
  $('#play-btn').replaceChildren(account ? 'Play' : 'Play as guest');
  $('#you-btn').replaceChildren(account ? `✓ ${account.email.split('@')[0]}` : '');
  ['#signin-btn', '#signup-btn'].map(b => $(b).classList.toggle('hidden', !!account));
  $('#you-btn').classList.toggle('hidden', !account);
  const form = $('#account-form');
  form.replaceChildren();
  form.insertAdjacentHTML('afterbegin', accountHtml(accountView));
  form.querySelector('input')?.focus();
};

/** A session the server handed out is kept, and the panel shows it. @param {{ status: number, body: any }} r */
const keepSession = r => {
  if (r.status === 200 && r.body?.session)
    // oxlint-disable-next-line fp/no-mutating-methods -- the session kept on the device, the one write of it
    store.set(ACCOUNT_KEY, JSON.stringify({ session: r.body.session, email: r.body.email }));
  drawAccount(r.status === 200 ? { note: '', busy: false } : { note: accountTrouble(r.status), busy: false });
  $('#account').classList.toggle('hidden', r.status === 200); // signed in: back to the menu, which says so
  if (r.status === 200) syncMenu(); // the account's worlds come to this device (sync.js)
};

/** What a press in the panel does. @param {string} what @param {FormData} data */
const accountDo = (what, data) => {
  const typed = String(data.get(what === 'code' ? 'code' : 'email') ?? '').trim();
  if (what === 'again') return drawAccount({ step: 'email', note: '' });
  if (what === 'signout') {
    askAccounts('POST', '/signout');
    store.remove(ACCOUNT_KEY);
    return drawAccount({ step: 'email', note: '' });
  }
  drawAccount({ busy: true, note: '', ...(what === 'email' ? { email: typed } : {}) });
  if (what === 'email')
    askAccounts('POST', '/signin', { email: typed, back: location.href }).then(r =>
      drawAccount(r.status === 202 ? { step: 'code', busy: false } : { note: accountTrouble(r.status), busy: false }),
    );
  else askAccounts('POST', '/signin/finish', { email: accountView.email, code: typed }).then(keepSession);
};

/** A sign-in link opened this page: finish it, take it off the address, and show the panel. */
const finishLink = () => {
  const params = new URLSearchParams(location.search),
    token = params.get('signin');
  if (!token) return;
  const rest = new URLSearchParams([...params].filter(([k]) => k !== 'signin'));
  history.replaceState(null, '', `${location.pathname}${rest.size ? `?${rest}` : ''}${location.hash}`);
  $('#account').classList.remove('hidden');
  drawAccount({ busy: true, note: 'Signing in…' });
  askAccounts('POST', '/signin/finish', { token }).then(keepSession);
};

['#signin-btn', '#signup-btn', '#you-btn'].map(b =>
  $(b).addEventListener('click', () => {
    $('#account').classList.remove('hidden');
    drawAccount({ note: '', step: 'email', mode: $(b).getAttribute('data-mode') === 'create' ? 'create' : 'signin' });
  }),
);
$('#account').addEventListener('click', (/** @type {MouseEvent} */ e) => {
  const t = /** @type {HTMLElement} */ (e.target);
  if (t.id === 'account' || t.closest('.account-close')) $('#account').classList.toggle('hidden', true);
  const button = /** @type {HTMLButtonElement | null} */ (t.closest('button[type=button][data-do]'));
  if (button) accountDo(button.getAttribute('data-do') ?? '', new FormData($('#account-form')));
});
$('#account-form').addEventListener('submit', (/** @type {SubmitEvent} */ e) => {
  e.preventDefault();
  const button = /** @type {HTMLElement | null} */ ($('#account-form').querySelector('button[type=submit]'));
  accountDo(button?.getAttribute('data-do') ?? 'email', new FormData($('#account-form')));
});
drawAccount();
finishLink();
