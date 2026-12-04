'use strict';

// Building atoms, on the lab's Chemistry page above the periodic table (Lab › Particles): tap a proton, a neutron or
// an electron and it is pulled into place, protons and neutrons into the nucleus, electrons onto the shells. When
// the parts make a real atom (CORE.chemistry.atomOf) it is found. Hydrogen to neon are found only this way
// (data/atoms.yaml `neutrons`); the rules are in src/core/chemistry/build.js, the screen is here.

/** The atoms that can be built, with their atomic number and usual neutrons. */
const BUILDABLE = CORE.chemistry.buildable(
  /** @type {{ id: string, neutrons?: number }[]} */ (/** @type {{ atoms: unknown }} */ (DATA).atoms),
  ELEMENT_SYMBOLS,
);
/** The card that lets each part be used, and how it looks. */
const PARTS = Object.freeze([
  { part: /** @type {const} */ ('p'), card: 'proton' },
  { part: /** @type {const} */ ('n'), card: 'neutron' },
  { part: /** @type {const} */ ('e'), card: 'electron' },
]);
/** The bench, in pixels: its middle, and the radius of each electron shell. */
const BENCH = Object.freeze({ size: 200, shells: [44, 76] });

/** @typedef {'p' | 'n' | 'e'} Part */

/**
 * Puts new HTML into a box on screen (the edge where this page is drawn).
 * @param {Element} el
 * @param {string} html
 */
const fill = (el, html) => {
  el.replaceChildren();
  el.insertAdjacentHTML('afterbegin', html);
};
// oxlint-disable-next-line fp/no-let -- the atom on the bench, changed by taps and not saved
let bench = /** @type {readonly Part[]} */ ([]);

/** @param {readonly Part[]} parts */
const countOf = parts => ({
  p: parts.filter(x => x === 'p').length,
  n: parts.filter(x => x === 'n').length,
  e: parts.filter(x => x === 'e').length,
});

/**
 * Where each part on the bench sits, from the middle: nucleons in a tight spiral, electrons evenly round their
 * shell.
 * @param {readonly Part[]} parts
 * @returns {{ part: Part, x: number, y: number }[]}
 */
const placesOf = parts => {
  const nucleons = parts.filter(x => x !== 'e'),
    rings = /** @type {number[]} */ (CORE.chemistry.shells(countOf(parts).e));
  const core = nucleons.map((part, k) => ({
    part,
    x: 4.5 * Math.sqrt(k) * Math.cos(k * 2.4),
    y: 4.5 * Math.sqrt(k) * Math.sin(k * 2.4),
  }));
  const shell = rings.flatMap((n, s) =>
    Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return {
        part: /** @type {Part} */ ('e'),
        x: (BENCH.shells[s] ?? 0) * Math.cos(a),
        y: (BENCH.shells[s] ?? 0) * Math.sin(a),
      };
    }),
  );
  return [...core, ...shell];
};

/** The bench's box inside the elements section, and the box the periodic table draws into below it. */
const chemistryBoxes = () => {
  const root = $('#elements');
  if (!root.querySelector('.atom-build'))
    fill(
      root,
      `<div class="atom-build"><div class="bench"></div><div class="bench-parts"></div></div>
      <div class="elements-table"></div>`,
    );
  return {
    bench: /** @type {HTMLElement} */ (root.querySelector('.bench')),
    parts: /** @type {HTMLElement} */ (root.querySelector('.bench-parts')),
    table: /** @type {HTMLElement} */ (root.querySelector('.elements-table')),
  };
};
/** Where the periodic table draws (book.js renderElements), once the boxes are there. */
const elementsRoot = () => {
  chemistryBoxes();
  return $('#elements .elements-table');
};

/** The bench drawn: the shells, every part in its place, and the atom's symbol once it is one. */
const drawBench = () => {
  const box = chemistryBoxes().bench,
    atom = CORE.chemistry.atomOf(countOf(bench), BUILDABLE),
    c = BENCH.size / 2;
  const rings = BENCH.shells.map(r => `<i class="shell" style="--r:${r}px"></i>`).join('');
  const dots = placesOf(bench)
    .map(d => `<i class="bit ${d.part}" style="left:${(c + d.x).toFixed(1)}px;top:${(c + d.y).toFixed(1)}px"></i>`)
    .join('');
  fill(box, `${rings}${dots}${atom ? `<b class="made">${atom.id}</b>` : ''}`);
  box.classList.toggle('whole', !!atom);
};

/** The part buttons, each once its card is developed, and the button that empties the bench. */
const drawParts = () => {
  const box = chemistryBoxes().parts,
    key = PARTS.map(p => has(p.card)).join();
  if (box.getAttribute('data-key') === key) return;
  box.setAttribute('data-key', key);
  fill(
    box,
    PARTS.filter(p => has(p.card))
      .map(p => `<button type="button" class="bench-part" data-part="${p.part}">${spriteImg(p.card)}</button>`)
      .join('') + '<button type="button" class="bench-clear" aria-label="Clear">✕</button>',
  );
};

/** The part just added flies in from its button: it starts there and is pulled to its place. */
const pullIn = (/** @type {HTMLElement} */ from) => {
  const dots = chemistryBoxes().bench.querySelectorAll('.bit'),
    last = /** @type {HTMLElement | undefined} */ ([...dots].findLast(d => d.classList.contains(bench.at(-1) ?? ''))),
    a = from.getBoundingClientRect(),
    b = last?.getBoundingClientRect();
  if (!last || !b) return;
  last.style.setProperty('--dx', `${a.x + a.width / 2 - (b.x + b.width / 2)}px`);
  last.style.setProperty('--dy', `${a.y + a.height / 2 - (b.y + b.height / 2)}px`);
  last.classList.toggle('pulled', true);
};

/** An atom the bench makes is found, once. */
const findBuilt = () => {
  const atom = CORE.chemistry.atomOf(countOf(bench), BUILDABLE);
  if (!atom || state.atoms.includes(atom.id)) return;
  // oxlint-disable-next-line fp/no-mutation -- the one write of a built atom into the saved state
  state.atoms = [...state.atoms, atom.id];
  const r = chemistryBoxes().bench.getBoundingClientRect();
  floatText(r.x + r.width / 2, r.y + r.height / 2, `${ATOMS[atom.id].name} found`, 'atom');
  buzz([20, 30, 20]);
  renderElements(true);
};

/** A tap on a part: it goes onto the bench, unless that part is full. */
const tapPart = (/** @type {HTMLElement} */ button, /** @type {Part} */ part) => {
  const counts = countOf(bench);
  if (CORE.chemistry.withPart(counts, part) === counts) {
    buzz(10);
    return;
  }
  bench = [...bench, part];
  drawBench();
  pullIn(button);
  buzz(5);
  findBuilt();
};

/** The atom being built, drawn above the periodic table (book.js, the elements section). */
const renderAtomBuild = () => {
  chemistryBoxes().bench.parentElement?.classList.toggle('hidden', !has('proton'));
  drawParts();
  if (!chemistryBoxes().bench.childElementCount) drawBench();
};
/** The Chemistry page's elements section: the atom being built, then the table. */
const renderChemistry = (/** @type {boolean | undefined} */ force) => {
  renderAtomBuild();
  renderElements(force);
};

document.addEventListener('click', (/** @type {MouseEvent} */ e) => {
  const t = /** @type {HTMLElement} */ (e.target),
    part = /** @type {HTMLElement | null} */ (t.closest('.bench-part')),
    clear = t.closest('.bench-clear');
  if (part) tapPart(part, /** @type {Part} */ (part.dataset['part']));
  else if (clear) {
    bench = [];
    drawBench();
  }
});
