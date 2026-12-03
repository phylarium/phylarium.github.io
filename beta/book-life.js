'use strict';

// The Biology page's tree of life: every species as a small square, the first cell at the bottom, with a line
// on the one tapped saying how it does. Also when a species counts as found, named, and ready to evolve.

// A parent is ready once it is established: half a full population, or half of what its home allows if smaller.
const parentReady = (/** @type {any} */ s) => pop(s.parent) >= 0.5 * Math.min(1, habitat(SPECIES_BY_ID[s.parent]));
const opened = (/** @type {any} */ s) => !s.research || has(s.research);

// A species counts as found for the Biology page once it has evolved, even if it died out since.
const known = (/** @type {any} */ s) => evolved(s.id) || isExtinct(s.id);

/* ================= Life tab: the tree of life ================= */

// The tree as small squares, the first cell at the bottom, scrolling sideways (CORE.life). A square shows its
// picture once found (namedSpecies), a "?" once evolved, grey before; a tap says how it does, named if found.
// Evolution takes no taps: it runs by itself (evolveTick).
const TREE = CORE.life.treeLayout(SPECIES);
/** @type {Readonly<Record<string, string>>} */
const STATUS_TEXT = { alive: 'Alive', extinct: 'Extinct', evolving: 'Evolving', available: 'Ready', waiting: 'Later' };

const knownSpecies = (/** @type {any} */ s) =>
  speciesStatus(s) !== 'waiting' || evolved(s.parent) || isExtinct(s.parent);
/** The plants and animals found on the tiles, by kind. @type {(kind: string) => readonly string[] | undefined} */
const foundOnTiles = kind => /** @type {Record<string, string[] | undefined>} */ (state.found)[kind];
// The tree names a plant or an animal once found on the tiles (Flora, Fauna), a microbe once known; else "?".
const namedSpecies = (/** @type {any} */ s) =>
  s.microbe ? knownSpecies(s) : (foundOnTiles(s.flora ? 'flora' : 'fauna') ?? []).includes(s.id);
const speciesName = (/** @type {any} */ s) => (namedSpecies(s) ? s.name : '???');

// Why a species cannot evolve yet, in a few words.
const waitReason = (/** @type {any} */ s) =>
  !evolved(s.parent)
    ? `after ${speciesName(SPECIES_BY_ID[s.parent])}`
    : !seen(/** @type {Record<string, string>} */ (DOMAIN_OPENS)[s.domain]) || !opened(s)
      ? '???'
      : !parentReady(s)
        ? `more ${speciesName(SPECIES_BY_ID[s.parent])}`
        : '???';

// How a living species is doing: its share of a full population, and whether it is dying.
const aliveDetail = (/** @type {any} */ s, /** @type {number} */ p) =>
  fitness(s, tempC()) < 0 || p > habitat(s) + 0.01 ? `dying, ${pct(p)}` : pct(p);

// How one species is doing, in a few words.
const lifeDetail = (/** @type {any} */ s) => {
  const status = speciesStatus(s);
  if (status === 'alive') return aliveDetail(s, pop(s.id));
  if (status === 'evolving') return pct(evolvingNow(s.id)?.done ?? 0);
  if (status === 'available') return homeFits(s) ? 'next' : 'no home that suits it';
  if (status === 'waiting') return knownSpecies(s) ? waitReason(s) : '';
  if (status === 'extinct')
    return evolved(s.parent) || !s.parent ? 'died out' : `died out, back after ${speciesName(SPECIES_BY_ID[s.parent])}`;
  return `${s.temp[0]}–${s.temp[1]}°C`;
};

const lifeSquare = (/** @type {string} */ id) => {
  const s = /** @type {any} */ (SPECIES_BY_ID[id]),
    status = speciesStatus(s),
    fill = status === 'alive' ? pop(id) : status === 'evolving' ? (evolvingNow(id)?.done ?? 0) : 0;
  return { status, fill, picture: !known(s) ? '' : namedSpecies(s) ? spriteImg(s.icon) : '<span class="q">?</span>' };
};

const lifeInfo = (/** @type {any} */ s) => {
  if (!s) return '';
  const detail = lifeDetail(s);
  return `<b>${speciesName(s)}</b> · ${STATUS_TEXT[speciesStatus(s)]}${detail ? ` · ${detail}` : ''}`;
};

// The tree redraws twice a second, but never while a finger is down on it, so a tap is never lost to a redraw.
// oxlint-disable-next-line fp/no-let -- whether a finger is down on the tree now, set by the pointer events
let lifePressed = false;
const targetEl = (/** @type {Event} */ e) => /** @type {HTMLElement} */ (e.target);
document.addEventListener('pointerdown', e => (lifePressed = !!targetEl(e).closest?.('#life')));
addEventListener('pointerup', () => (lifePressed = false));
addEventListener('pointercancel', () => (lifePressed = false));
document.addEventListener('click', e => {
  const n = /** @type {HTMLElement | null} */ (targetEl(e).closest?.('#life .tol-node'));
  if (!n) return;
  $('#life').setAttribute('data-picked', n.getAttribute('data-id') ?? '');
  renderLife(true);
});

/** Puts the redrawn tree back where it was scrolled to, and the panel too. */
const lifeScrollBack = (
  /** @type {HTMLElement} */ root,
  /** @type {number | undefined} */ left,
  /** @type {number} */ scroll,
) => {
  const box = /** @type {HTMLElement} */ (root.querySelector('.tol-scroll'));
  // oxlint-disable-next-line fp/no-mutation -- the DOM's scroll position; the first time the first cell is in the middle
  box.scrollLeft = left ?? CORE.life.treeCentre(TREE, box.clientWidth);
  // oxlint-disable-next-line fp/no-mutation -- the DOM's scroll position, kept across the redraw
  $('#panel').scrollTop = scroll;
};

const renderLife = (force = false) => {
  if (lifePressed && !force) return;
  const root = $('#life'),
    t = treeSummary(),
    picked = root.getAttribute('data-picked') || '',
    left = root.querySelector('.tol-scroll')?.scrollLeft,
    scroll = $('#panel').scrollTop;
  root.replaceChildren();
  root.insertAdjacentHTML(
    'beforeend',
    `
    <p class="note">${state.evolving ? `Evolving: ${speciesName(SPECIES_BY_ID[state.evolving.id])}, ${pct(state.evolving.done)}` : 'Nothing evolving now'}</p>
    <div class="tree-summary">
      <span class="alive">${t.alive} alive</span>
      <span class="available">${t.available} ready</span>
      <span class="waiting">${t.waiting} later</span>
      <span class="extinct">${t.extinct} extinct</span>
    </div>
    <p class="tol-info">${lifeInfo(SPECIES_BY_ID[picked])}</p>
    <div class="tol-scroll">${CORE.life.treeHtml(TREE, lifeSquare, picked)}</div>`,
  );
  lifeScrollBack(root, left, scroll);
};
