'use strict';

// The colors found. The world starts in black and white shapes. Starlight brings the shades of grey, and each
// color developed in Space › Physics › Spectrum is found by tapping where nature shows it, then fades into the
// scene, the book and its icons (Hues, in sprites.js). Old worlds get the colors their planet already shows.

// The six colors of the Spectrum collection (data/collections.yaml), found by tapping where nature shows them.
const COLOR_NAMES = ['red', 'orange', 'yellow', 'green', 'blue', 'violet'];
const colorFound = (/** @type {string} */ name) => found('colors').includes(name);

/**
 * Where each color shows on the planet: what a tap must hit, and whether that is there now. Old worlds get the
 * colors their planet already shows (grantSeenColors).
 * @type {Record<string, () => boolean>}
 */
const COLOR_SOURCES = {
  // The burning sun gives the warm colors together, so the molten planet glows in them from the start.
  yellow: () => state.ignition >= 1 || seen('sunlit'), // tap the burning sun
  red: () => state.ignition >= 1 || has('lava') || (state.banged && state.crust < 1), // the sun, the glowing young planet, a volcano
  orange: () => state.ignition >= 1 || state.comets > 0, // the sun, or a comet burning up
  blue: () => state.pressure >= 0.5, // tap the sky when the air is thick enough to scatter blue
  green: () => state.terminalIn, // log in to the computer (the password is a hex color), or tap it once in
  violet: () => state.strikes > 0, // tap a lightning storm
};

/** A tap where a color shows finds it, once that color is developed (its card, colorRed and so on). */
function findColor(/** @type {string} */ name, /** @type {number} */ x, /** @type {number} */ y) {
  if (!has(`color${name[0]?.toUpperCase()}${name.slice(1)}`) || colorFound(name) || !COLOR_SOURCES[name]?.()) {
    return false;
  }
  return collect('colors', x, y, name);
}

const COLOR_FADE_S = 3;
const UI_COLORS = [
  '--panel',
  '--panel-2',
  '--line',
  '--text',
  '--muted',
  '--accent',
  '--good',
  '--bad',
  '--paper',
  '--paper-line',
];
/** The page's own colors as the style sheet gives them, before any are taken away. @type {Record<string, string>} */
const uiBase = Object.fromEntries(
  UI_COLORS.map(v => [v, getComputedStyle(document.documentElement).getPropertyValue(v).trim()]),
);

/** @typedef {Record<string, number>} ColorLevels */

// oxlint-disable-next-line fp/no-let -- the colors as shown now, fading toward the colors found frame by frame
let colorsShown = /** @type {ColorLevels | null} */ (null);
// oxlint-disable-next-line fp/no-let -- the colors the page was last painted in, so it is repainted only on a change
let paintedKey = /** @type {string | null} */ (null);

/** One color's level a step of dt seconds nearer its target. */
const fadeToward = (/** @type {number} */ shown, /** @type {number} */ target, /** @type {number} */ dt) =>
  Math.abs(target - shown) <= dt / COLOR_FADE_S ? target : shown + (Math.sign(target - shown) * dt) / COLOR_FADE_S;

/** Fades the colors shown toward the colors found, and repaints the page when the colors found change. */
function updateColors(/** @type {number} */ dt) {
  const target = /** @type {ColorLevels} */ (
    Object.fromEntries(COLOR_NAMES.map(name => [name, colorFound(name) ? 1 : 0]))
  );
  const before = colorsShown ?? target;
  const shown = /** @type {ColorLevels} */ (
    Object.fromEntries(COLOR_NAMES.map(name => [name, fadeToward(before[name] ?? 0, target[name] ?? 0, dt)]))
  );
  colorsShown = shown;
  // oxlint-disable-next-line fp/no-mutating-methods -- Hues.set is the palette's own setter, not a Map's
  Hues.set(shown, target, !has('starlight'));
  document.body.classList.toggle('colors-unseen', !Hues.full());
  if (Hues.key() !== paintedKey) {
    paintedKey = Hues.key();
    paintPage();
  }
}

/** Sets one CSS property on an element (the page's colors are edges: they must change). */
const paintStyle = (/** @type {HTMLElement} */ node, /** @type {string} */ prop, /** @type {string} */ value) =>
  node.style.setProperty(prop, value);

const paintIcon = (/** @type {string} */ id) => $(`#${id}-btn .sprite`).setAttribute('src', Sprites.icon(id));

/** Repaints everything outside the scene in the colors found. */
function paintPage() {
  UI_COLORS.filter(v => uiBase[v]).map(v => paintStyle(document.documentElement, v, Hues.css(uiBase[v])));
  ['book', 'computer', 'lab', 'settings'].map(paintIcon);
  [...document.querySelectorAll('.group-title')].map(h =>
    paintStyle(/** @type {HTMLElement} */ (h), 'color', Hues.css(h.getAttribute('data-color'))),
  );
  if (bookOpen) {
    const subject = SUBJECT_BY_ID[currentCat]; // the book itself (`book`) is no subject and has no title color
    paintStyle($('#book-title'), 'color', subject ? Hues.css(subject.color) : '');
    renderCategory(true);
  }
  updateDots();
}

// Worlds from before colors had to be found get Starlight and every color their planet already shows.
// Worlds where the first cell already lives get First Cell.

/** The save as it is, fields of old saves included (any: an old save may hold fields the new one has not). */
const oldSave = () => /** @type {any} */ (state);

function grantFirstCell() {
  // oxlint-disable-next-line fp/no-mutating-methods -- the cards owned are the save's own set
  if (oldSave().species.cell !== undefined) owned.add('firstcell');
}

function grantSeenColors() {
  if (!oldSave().grantColors) return;
  // oxlint-disable-next-line fp/no-mutation -- the save's one-time flag, used up
  delete oldSave().grantColors;
  if (!state.banged) return;
  // oxlint-disable-next-line fp/no-mutating-methods -- the cards owned are the save's own set
  owned.add('starlight');
  const seenNow = COLOR_NAMES.filter(name => COLOR_SOURCES[name]?.());
  // oxlint-disable-next-line fp/no-mutation -- the colors found are written to the save
  oldSave().found.colors = [...new Set([...found('colors'), ...seenNow])];
}
