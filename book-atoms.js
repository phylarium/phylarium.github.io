'use strict';

// Chemistry in the book: the periodic table. Atoms are found by things happening in the world (or built on the
// bench, atombuild.js); each one found is announced, and a tapped atom shows its Bohr model and how it was found.

/** The atom tapped in the table, shown under it. @type {string | null} */
// oxlint-disable-next-line fp/no-let -- the atom picked in the table, changed by taps and not saved
let pickedAtom = null;

// Things found together announce themselves one after another.
// oxlint-disable-next-line fp/no-let -- when the next announcement may show, moved on by each one
let nextFoundAt = 0;

/** Floats a line of text over the planet, after the ones still waiting their turn. */
const announce = (
  /** @type {string} */ text,
  x = innerWidth / 2,
  y = innerHeight * 0.62,
  /** @type {string} */ cls = 'atom',
) => {
  // oxlint-disable-next-line fp/no-nondeterminism -- the clock spaces the announcements out on screen
  const now = performance.now(),
    at = Math.max(now, nextFoundAt);
  nextFoundAt = at + 700;
  setTimeout(() => floatText(x, y, text, cls), at - now);
};

/** An atom not found yet that is found by the world, not built on the bench (those have neutrons, atombuild.js). */
const discoverable = (/** @type {string} */ sym) =>
  !state.atoms.includes(sym) && /** @type {any} */ (ATOMS)[sym]?.neutrons === undefined;

/** Adds found atoms to the save. */
const addAtoms = (/** @type {readonly string[]} */ syms) => {
  if (!syms.length) return;
  // oxlint-disable-next-line fp/no-mutation -- the one write of atoms found by the world into the saved state
  state.atoms = [...state.atoms, ...syms];
};

/** An atom is found, once (a comet's, main.js). */
const discover = (/** @type {string} */ sym) => addAtoms([sym].filter(discoverable));

/** Every atom whose moment in the world has come is found. */
const findAtoms = () =>
  addAtoms(
    Object.entries(ATOMS)
      .filter(([sym, a]) => /** @type {any} */ (a).found?.() && discoverable(sym))
      .map(([sym]) => sym),
  );

/** The Bohr model of an atom: the nucleus with the symbol, a ring per shell and a dot per electron. */
const bohrSvg = (/** @type {number} */ z) => {
  const shells = /** @type {readonly number[]} */ (ELEMENT_SHELLS[z - 1]),
    step = shells.length > 4 ? 6 : 8,
    rings = shells
      .map((n, k) => {
        const r = 18 + step * (k + 1);
        const dots = Array.from({ length: n }, (_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          return `<circle class="electron" cx="${(r * Math.cos(a)).toFixed(1)}" cy="${(r * Math.sin(a)).toFixed(1)}" r="1.8"/>`;
        }).join('');
        return `<circle class="shell" r="${r}"/>${dots}`;
      })
      .join('');
  return `<svg class="bohr" viewBox="-66 -66 132 132" aria-hidden="true"><circle class="nucleus" r="12"/><text y="3.5">${ELEMENT_SYMBOLS[z - 1]}</text>${rings}</svg>`;
};

/** One cell of the table: a found atom shows its symbol, the rest only their atomic number. */
const elementButton = (/** @type {string} */ sym, /** @type {number} */ k) => {
  const [row, col] = elementCell(k + 1),
    found = state.atoms.includes(sym);
  return `<button class="atom ${elementGroup(k + 1)}${found ? ' found' : ''}${sym === pickedAtom ? ' picked' : ''}" style="grid-area:${row}/${col}"
      ${found ? `data-sym="${sym}"` : 'disabled'}>${found ? sym : k + 1}</button>`;
};

/** The table, then the picked atom's text and its Bohr model. */
const elementsHtml = () => {
  const cells = ELEMENT_SYMBOLS.map(elementButton).join('');
  const a = pickedAtom ? /** @type {any} */ (ATOMS)[pickedAtom] : null,
    z = ELEMENT_SYMBOLS.indexOf(pickedAtom ?? '') + 1;
  return `<p class="note">${state.atoms.length} of ${ELEMENT_SYMBOLS.length} atoms found</p>
    <div class="ptable">${cells}</div>
    <p class="atom-info">${a ? `<b>${pickedAtom}</b> ${a.name} · ${z}<br>${a.how}` : 'Tap an atom.'}</p>
    <div class="atom-card">${a ? `${bohrSvg(z)}<div><b>${pickedAtom}</b> ${a.name} · ${z}<br>${a.how}</div>` : ''}</div>`;
};

// Found atoms show their symbol; the rest show only their atomic number, waiting to be found. The picked atom
// shows its Bohr model and its text under the table.
const renderElements = (/** @type {boolean} */ force = false) => {
  const root = elementsRoot(), // under the atom being built (atombuild.js)
    key = state.atoms.join() + pickedAtom;
  if (!force && root.getAttribute('data-key') === key) return;
  root.setAttribute('data-key', key);
  root.replaceChildren();
  root.insertAdjacentHTML('afterbegin', elementsHtml());
};

document.addEventListener('click', (/** @type {MouseEvent} */ e) => {
  const b = /** @type {HTMLElement} */ (e.target).closest('#elements .atom.found');
  if (!b) return;
  pickedAtom = b.getAttribute('data-sym');
  renderElements();
});
