'use strict';

// The computer's login: the password is a hex color, guessed like Wordle. Each try is marked slot by slot, a
// digit in its place, a digit in the password elsewhere, or not in it. Logging in finds green: the password is
// pure green, #00ff00, and the terminal lights up in it. The keys are a num pad: letters on top and down the right.

const LOGIN_CODE = '00ff00',
  LOGIN_PAD = [...'abc', 'del', ...'789d456e123f0', 'enter'];

/** @typedef {{ typed: string, rows: readonly string[] }} LoginView */

/** One try marked slot by slot: 'hit' in its place, 'near' elsewhere in the password, 'miss' not in it. */
const loginMarks = (/** @type {string} */ guess) => {
  const hits = [...guess].map((c, k) => c === LOGIN_CODE[k]);
  const left = [...LOGIN_CODE].filter((_, k) => !hits[k]);
  return [...guess].reduce(
    (/** @type {{ marks: readonly string[], left: readonly string[] }} */ acc, c, k) => {
      const i = hits[k] ? -1 : acc.left.indexOf(c);
      return {
        marks: [...acc.marks, hits[k] ? 'hit' : i >= 0 ? 'near' : 'miss'],
        left: acc.left.filter((_, j) => j !== i),
      };
    },
    { marks: [], left },
  ).marks;
};

/** The login after one key: a digit typed, one taken back, or a full try entered. */
const loginNext = (/** @type {LoginView} */ v, /** @type {string} */ key) =>
  key === 'del'
    ? { ...v, typed: v.typed.slice(0, -1) }
    : key === 'enter'
      ? v.typed.length < 6
        ? v
        : { typed: '', rows: [...v.rows, v.typed] }
      : v.typed.length < 6
        ? { ...v, typed: v.typed + key }
        : v;

const loginRow = (/** @type {string} */ guess, /** @type {readonly string[] | null} */ marks) =>
  `<div class="login-row">#${[0, 1, 2, 3, 4, 5]
    .map(k => `<span class="login-slot ${marks?.[k] ?? ''}">${guess[k] || '_'}</span>`)
    .join('')}</div>`;

const loginKey = (/** @type {string} */ k) =>
  `<button class="login-key ${k.length > 1 ? k : ''}" data-key="${k}">${{ del: '←', enter: 'LOGIN' }[k] ?? k}</button>`;

/** The login screen: the tries so far, the one being typed, and the keys. */
const loginHtml = (/** @type {LoginView} */ v) => `<p class="login-text">PHYLARIUM OS<br>login: root</p>
  <div class="login-rows">${v.rows.map(g => loginRow(g, loginMarks(g))).join('')}${loginRow(v.typed, null)}</div>
  <div class="login-keys">${LOGIN_PAD.map(loginKey).join('')}</div>`;

// oxlint-disable-next-line fp/no-let -- the tries on the login screen, changed by the player's keys
let loginView = /** @type {LoginView} */ ({ typed: '', rows: [] });

/** Draws the login, or clears it once the terminal is in. */
function renderLogin() {
  $('#cat-climate').classList.toggle('locked', !state.terminalIn);
  $('#login').replaceChildren();
  if (!state.terminalIn) $('#login').insertAdjacentHTML('afterbegin', loginHtml(loginView));
}

/** The right password: the terminal is in for good, and green is found where the key was pressed. */
const logIn = (/** @type {MouseEvent} */ e) => {
  // oxlint-disable-next-line fp/no-mutation -- the save's flag, set once
  state.terminalIn = true;
  loginView = { typed: '', rows: [] };
  findColor('green', e.clientX, e.clientY);
  buzz([20, 40, 20]);
  save();
  renderCategory(true);
};

document.addEventListener('click', (/** @type {MouseEvent} */ e) => {
  const key = /** @type {HTMLElement} */ (e.target).closest?.('#login .login-key')?.getAttribute('data-key');
  if (!key) return;
  loginView = loginNext(loginView, key);
  if (loginView.rows.includes(LOGIN_CODE)) logIn(e);
  else renderLogin();
});
