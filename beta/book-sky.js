'use strict';

// Astronomy in the book and the night sky: which star sign and planet show tonight, finding them by tapping
// the sky, and the book's pages of the signs and planets found.

// The zodiac game: from the night the planet spins, a star sign shows: the first night for sure, then a sign
// not yet found on one night in five (SIGN_CHANCE), any of those left with an equal chance. Ophiuchus, the hidden 13th, waits until all 12 are found
// and is rarer still. Other nights show a sign already found, or none before the first.
const SIGN_CHANCE = 0.2,
  SIGN_HIDDEN = 0.002;

/** One round of the hash that scatters a night's number. */
const nightMix = (/** @type {number} */ h) => Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;

/** A number in [0, 1) fixed for this world, night and purpose, so a reload shows the same sky. */
const nightRandom = (/** @type {number} */ night, /** @type {number} */ salt) => {
  const h = nightMix(nightMix((state.seed ^ Math.imul(night, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>> 0));
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};

// A night runs from 18:00 to 06:00 and is numbered by the day it ends on. Tonight's sign is picked once.
// The signs come with the Star Signs research, once the planet spins; all twelve found open the Milky Way.
// A world that found a sign before Star Signs was research keeps its signs.
const zodiacOpen = () => state.spinLocked && (has('starsigns') || state.signs.length > 0);
// The planets wander among the stars once Planets is researched; the first one tapped opens their collection.
// A world that found a planet before Planets was research keeps its planets.
const planetsOpen = () => has('wanderers') || state.planets.length > 0;
const mainSigns = () => Sky.SIGNS.filter((/** @type {any} */ s) => !s.hidden); // the twelve, without the hidden thirteenth
const zodiacComplete = () => mainSigns().every((/** @type {any} */ s) => state.signs.includes(s.id));

/** One of a list picked by a random number in [0, 1), or null from an empty list. */
const pickOne = (/** @type {readonly any[]} */ list, /** @type {number} */ r) =>
  list[Math.floor(r * list.length)]?.id ?? null;

/** Tonight's star sign: a new one by chance, else one already found, else none. */
const pickTonightSign = (/** @type {number} */ night) => {
  const left = mainSigns().filter((/** @type {any} */ s) => !state.signs.includes(s.id));
  const pool = left.length ? left : Sky.SIGNS.filter((/** @type {any} */ s) => s.hidden && !state.signs.includes(s.id));
  const chance = !state.signs.length ? 1 : left.length ? SIGN_CHANCE : SIGN_HIDDEN;
  const known = Sky.SIGNS.filter((/** @type {any} */ s) => state.signs.includes(s.id));
  return pool.length && nightRandom(night, 1) < chance
    ? pickOne(pool, nightRandom(night, 2))
    : known.length
      ? pickOne(known, nightRandom(night, 3))
      : null;
};

// Planets work like the star signs: at most one a night, each by its own chance (`find` in sky.yaml), so the
// bright ones come often and the far ones rarely. Tried in a random order each night.
const tonightPlanet = (/** @type {number} */ night) => {
  const order = Sky.PLANETS.map((/** @type {any} */ p, /** @type {number} */ k) => [nightRandom(night, 20 + k), p])
    .toSorted((/** @type {any} */ a, /** @type {any} */ b) => a[0] - b[0])
    .map((/** @type {any} */ [, p]) => p);
  return (
    order.find((/** @type {any} */ p, /** @type {number} */ k) => nightRandom(night, 40 + k) < (p.find ?? 0.3))?.id ||
    null
  );
};

/** Keeps tonight's sky in the save. */
const keepTonight = (/** @type {{ night: number, sign: string | null, planet: string | null }} */ tonight) => {
  // oxlint-disable-next-line fp/no-mutation -- the save's record of tonight, picked once a night
  state.tonight = tonight;
};

function updateTonight() {
  if (!state.spinLocked) return;
  const night = Math.floor((state.clock + 6) / 24);
  if (state.tonight?.night === night && (state.tonight.sign || !zodiacOpen())) return;
  keepTonight({ night, sign: zodiacOpen() ? pickTonightSign(night) : null, planet: tonightPlanet(night) });
}

/** Adds a found sign or planet to the save's list. */
const keepFound = (/** @type {string[]} */ list, /** @type {string} */ id) => {
  // oxlint-disable-next-line fp/no-mutating-methods -- the save's list of what was found, kept as the same array
  list.push(id);
};

// A small picture of a star sign: its stars and dotted lines, for the book.
/** @type {Record<string, string>} */
const signPictures = {};

/** The dots of a sign's lines: every other pixel between two of its stars. */
const signDots = (/** @type {any} */ s) =>
  s.lines.flatMap((/** @type {[number, number]} */ [a, b]) => {
    const [x0, y0] = s.stars[a],
      [x1, y1] = s.stars[b],
      n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    return Array.from({ length: Math.floor(n / 2) }, (_, i) => 1 + 2 * i).map(k => [
      1 + Math.round(x0 + ((x1 - x0) * k) / n),
      1 + Math.round(y0 + ((y1 - y0) * k) / n),
    ]);
  });

/** Draws a sign onto a new canvas: the dotted lines in blue, the stars as small yellow crosses. */
const drawSign = (/** @type {any} */ s) => {
  const c = document.createElement('canvas');
  c.setAttribute('width', String(Sky.SIGN_W + 3));
  c.setAttribute('height', String(Sky.SIGN_H + 3));
  const g = context2d(c);
  // oxlint-disable-next-line fp/no-mutation -- the canvas's pen, the one thing a drawing changes
  g.fillStyle = '#6a8aff';
  signDots(s).map((/** @type {number[]} */ [x, y]) => g.fillRect(x ?? 0, y ?? 0, 1, 1));
  // oxlint-disable-next-line fp/no-mutation -- the canvas's pen, the one thing a drawing changes
  g.fillStyle = '#fff8d0';
  s.stars.map((/** @type {[number, number]} */ [x, y]) => [g.fillRect(x, y + 1, 3, 1), g.fillRect(x + 1, y, 1, 3)]);
  return c.toDataURL();
};

const signPicture = (/** @type {any} */ s) => {
  if (signPictures[s.id]) return signPictures[s.id];
  const url = drawSign(s);
  // oxlint-disable-next-line fp/no-mutation -- the cache of drawn signs, one entry per sign
  signPictures[s.id] = url;
  return url;
};

// Tapping a star of a sign, or a planet, in the night sky finds it. Tapping a found one names it.
const skyFind = (
  /** @type {string} */ kind,
  /** @type {string} */ id,
  /** @type {number} */ x,
  /** @type {number} */ y,
) => {
  const sign = kind === 'sign',
    list = sign ? state.signs : state.planets,
    item = (sign ? Sky.SIGNS : Sky.PLANETS).find((/** @type {any} */ o) => o.id === id);
  floatText(x, y - 12, item.name, 'critter good');
  if (list.includes(id)) return;
  keepFound(list, id);
  Scene.setSky(state.signs);
  const picture = sign
    ? `<img src="${signPicture(item)}" alt="">`
    : planetPicture(item, (/** @type {any} */ c) => Hues.css(c));
  const sub = `${list.length} of ${sign ? mainSigns().length : Sky.PLANETS.length}`;
  queueSplash({ kicker: sign ? 'Star signs' : 'Planets', title: item.name, sub, picture });
  if (sign && zodiacComplete()) collectionComplete('signs', 'Star signs', 'Opens Milky Way.');
};
Scene.onSkyTap(skyFind);

/** Fills a book page with new HTML, unless it was built from the same key already. */
const fillPage = (
  /** @type {Element} */ root,
  /** @type {string} */ key,
  /** @type {boolean} */ force,
  /** @type {() => string} */ html,
) => {
  if (!force && root.getAttribute('data-key') === key) return;
  root.setAttribute('data-key', key);
  root.replaceChildren();
  root.insertAdjacentHTML('afterbegin', html());
};

const UNKNOWN_CARD = '<div class="law-card unknown"><b>?</b><span></span></div>';

// A card per sign; the hidden 13th only shows once found.
const renderSigns = (/** @type {boolean} */ force = false) => {
  const signs = Sky.SIGNS.filter((/** @type {any} */ s) => !s.hidden || state.signs.includes(s.id));
  const main = mainSigns();
  const found = state.signs.filter((/** @type {string} */ id) => main.some((/** @type {any} */ s) => s.id === id));
  fillPage(
    $('#signs'),
    state.signs.join(),
    force,
    () => `<p class="note">${found.length} of ${main.length} star signs found</p>
    <div class="law-grid">${signs
      .map((/** @type {any} */ s) =>
        state.signs.includes(s.id)
          ? `<button class="law-card sign-card" data-id="${s.id}"><img src="${signPicture(s)}" alt=""><span>${s.name}</span></button>`
          : UNKNOWN_CARD,
      )
      .join('')}</div>`,
  );
};

const renderPlanets = (/** @type {boolean} */ force = false) =>
  fillPage(
    $('#planets'),
    state.planets.join() + Hues.key(),
    force,
    () => `<p class="note">${state.planets.length} of ${Sky.PLANETS.length} planets found</p>
    <div class="law-grid">${Sky.PLANETS.map((/** @type {any} */ p) =>
      state.planets.includes(p.id)
        ? `<button class="law-card" data-id="${p.id}"><i class="planet-dot">${planetPicture(p, (/** @type {any} */ c) => Hues.css(c))}</i><span>${p.name}</span></button>`
        : UNKNOWN_CARD,
    ).join('')}</div>`,
  );

// Tapping a found sign or planet in the book draws its page again.
document.addEventListener('click', (/** @type {MouseEvent} */ e) => {
  const card = /** @type {HTMLElement} */ (e.target).closest?.('.law-card[data-id]');
  if (card?.closest('#signs')) renderSigns(true);
  else if (card?.closest('#planets')) renderPlanets(true);
});
