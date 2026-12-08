'use strict';

// Landmarks in the game: what people build on the planet once its card is developed (research.yaml `builds`): the
// camp, a village, a town, a harbor, a factory, a spaceport. Each begins on good land away from the others, is
// built over a minute, and then stands for good: a building on its tile that rises as it is built, with houses
// round it (skyline.js). The cards after it wait for it (the `built` need, game.js). The rules are
// src/core/humans/landmarks.js (CORE.life.landmarks). Loads after village.js.

const LANDMARKS = /** @type {typeof import('./src/app/core-village.js').LANDMARKS} */ (CORE.life.landmarks);
/** @typedef {import('./src/core/humans/landmarks.js').Landmark} Landmark */

/** The cards that build a landmark, in the order of the data. */
const LANDMARK_CARDS = RESEARCH.filter(u => u['builds']).map(u => u.id);

/** The landmarks begun so far. @returns {Landmark[]} */
const landmarksNow = () => state.landmarks ?? [];
/** Whether the landmark of a card stands (the `built` need). @param {string} id */
const landmarkBuilt = id => LANDMARKS.built(landmarksNow(), id);

/** Where a landmark could stand: a spread of the dry land, each spot with how good it is (village.js). */
const landmarkSites = () =>
  villageSpots(200).map(at => ({ ...at, worth: villageWorth(villageLand(at.u, at.v), at.v) }));

/** The landmarks with those of newly developed cards begun: the first at the village, the rest spread out (at the
 * village too when no other dry land is left). */
const landmarksBegun = () => {
  const village = theVillage(),
    fresh = LANDMARKS.toBegin(landmarksNow(), LANDMARK_CARDS, owned),
    sites = fresh.length ? landmarkSites() : [];
  return fresh.reduce((/** @type {Landmark[]} */ list, id) => {
    const at = village && !list.length ? village : (LANDMARKS.pickSite(sites, list, Terrain.TEX_W) ?? village);
    return at ? [...list, { id, u: at.u, v: at.v, done: 0 }] : list;
  }, landmarksNow());
};

/** A landmark stands: a splash shows it. @param {Landmark} l */
const landmarkSplash = l =>
  queueSplash({
    kicker: 'Built',
    title: RESEARCH_BY_ID[l.id]?.['builds'],
    sub: ageBegun(l.id), // a landmark that begins an age names it (economy.js)
    picture: spriteImg(RESEARCH_BY_ID[l.id]?.['icon']),
  });

/** People begin the landmarks of new cards and build on for dt seconds (humans.js). @param {number} dt */
const landmarkTick = dt => {
  const before = landmarksNow(),
    begun = landmarksBegun(),
    after = state.quietLandmarks ? LANDMARKS.allBuilt(begun) : LANDMARKS.buildOn(begun, dt, state.people),
    done = state.quietLandmarks ? [] : LANDMARKS.finished(before, after);
  // oxlint-disable-next-line fp/no-mutation -- the saved state, its one writer
  state.landmarks = after;
  // oxlint-disable-next-line fp/no-mutation -- the save's flag from the step to landmarks, used up here
  state.quietLandmarks = undefined;
  done.map(landmarkSplash);
  if (done.length) renderCategory(true);
  skylineSync(); // skyline.js
};

/** The towns the standing landmarks put on the map, by texel (humans.js). */
const landmarkCover = () =>
  Object.fromEntries(
    landmarksNow()
      .filter(l => l.done >= 1)
      .map(l => [l.v * Terrain.TEX_W + l.u, Terrain.COVER.TOWN]),
  );
