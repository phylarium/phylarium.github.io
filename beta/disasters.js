'use strict';

// The old scripts' side of the natural disasters. The rules are in src/core/disasters (when one can strike, what
// it does, how the odds are scaled) and reach here as CORE.disasters; this file shows them the world as it is
// now (disasterView), gives them the hands to change it (WORLD), and keeps the names the rest of the
// game and the tests call. Loads after book.js; disasterTick (play.js) runs it.

// The collections whose full set softens a disaster.
const DISASTER_SETS = ['flowers', 'meteorites'];
/** The world as the disaster rules read it. @returns {import('./src/core/disasters/rules.js').WorldView} */
const disasterView = () => ({
  tempC: tempC(),
  openOcean: openOcean(),
  ice: state.ice,
  clouds: state.clouds,
  volcanoes: volcanoes(),
  stormCloud: state.cloudList.some(c => c.storm),
  surgePending: !!state.surge,
  lifeSeen: seen('life'),
  burst: stormBurst,
  spells: {
    drought: state.drought,
    solarStorm: state.solarStorm,
    redTide: state.redTide,
    iceAge: state.iceAge,
    supernova: state.supernova,
    blizzard: state.blizzard || 0,
  },
  struck: state.disasters,
  known: owned,
  open: new Set(RESEARCH.filter(disasterOpen).map((/** @type {{ id: string }} */ u) => u.id)),
  setsDone: new Set(DISASTER_SETS.filter(setDone)),
  zodiacComplete: zodiacComplete(),
  controls: Object.fromEntries(CONTROLS.map(card => [card.id, controlMult(card.id) ?? 1])),
  crowded: crowdedAnimal(),
  gemWaiting: !!state.gemWaiting,
});
/** A disaster's card whose time has come: found, or everything before it is developed and its needs hold. */
const disasterOpen = (/** @type {any} */ u) =>
  !!u.disaster && (has(u.id) || (researchVisible(u) && (u.needs || []).every(needMet)));
/** A card nobody develops has come: a disaster that has struck, an `auto` card whose chain and needs hold. */
const comesByItself = (/** @type {any} */ u) =>
  u.disaster
    ? Number(Reflect.get(state.disasters, u.id) ?? 0) > 0
    : !!u.auto && chainOpen(u) && (u.needs || []).every(needMet);
/** The animal that has filled its home the most (90% or more of a full population), if any. */
function crowdedAnimal() {
  const pop = /** @type {Record<string, number>} */ (state.species),
    full = SPECIES.filter(s => !s['microbe'] && !s['flora'] && (pop[s.id] ?? 0) >= 0.9).map(s => s.id);
  return full.reduce((a, id) => ((pop[id] ?? 0) > (pop[a] ?? 0) ? id : a), full[0] ?? '') || null;
}

// What carries out effects (src/adapters/disaster-effects.js) may do to the game: a disaster's, a card's.
/** @type {import('./src/adapters/disaster-effects.js').DisasterWorld} */
const WORLD = {
  read: () => state,
  // The one place a disaster writes the saved state: whole fields, never parts of them.
  write: patch => {
    // oxlint-disable-next-line fp/no-mutating-methods -- the saved state is the game's one mutable thing
    Object.assign(state, patch);
  },
  living: who =>
    SPECIES.filter(
      s => evolved(s.id) && (s['domain'] !== 'ocean' || (who === 'landAndReef' && (s['home'] || []).includes('reef'))),
    ).map(s => s.id),
  findSpot: kind => /** @type {{ u: number, v: number } | null} */ (Terrain.findSpot(kind, Scene.centre())),
  spread: (what, spot, size) => Terrain.spread(what, spot.u, spot.v, size),
  show: {
    shake: seconds => Scene.shake(seconds),
    aurora: seconds => Scene.aurora(seconds),
    supernova: seconds => Scene.supernova(seconds),
    blizzard: on => Scene.blizzard(on),
    hurricane: spot => Scene.hurricane(spot, 6),
    tide: way => Scene.rollTide(way),
  },
  burst: strikes => {
    stormBurst = strikes;
  },
  // The fault opens: a gem waits in the crack until found (quakeGem in gems.js).
  gems: () => quakeGem(),
  erupt: () => {
    erupt(-1, true);
  },
  asteroid: () => asteroidImpact(),
  announce: id => disaster(id),
  planet: id => openPlanet(id), // planets.js
};
const strikeEffects = CORE.disasters.strikeIn(WORLD);
// Carries out effects that are no disaster (a card's climax, cards.js).
const runEffects = CORE.effects.runIn(WORLD);
/** Makes a disaster happen now; answers whether it did. @param {string} id */
const strikeDisaster = id => {
  const rule = CORE.disasters.RULES[id];
  return !!rule && strikeEffects(id, rule.strike(disasterView(), Math.random));
};

// The names the game and the tests know the disasters by.
/** How the odds of a disaster are scaled now. @param {string} id */
const disasterOdds = id => CORE.disasters.oddsFactor(id, disasterView());
const DISASTER_ODDS = Object.fromEntries(
  CONTENT.disasters.list.flatMap(d =>
    d.every ? [[d.id, { rate: 1 / d.every, when: () => CORE.disasters.canStrike(d.id, disasterView()) }]] : [],
  ),
);
const CONTROL_OF_DISASTER = Object.fromEntries(
  Object.entries(CORE.disasters.RULES).flatMap(([id, rule]) => (rule.control ? [[id, rule.control]] : [])),
);
const ULTRA_ODDS = CORE.disasters.ODDS.ultra;
const SOLAR_STORM_S = CORE.disasters.SPELL_S.solarStorm;
const quake = () => strikeDisaster('earthquake');
const stormSurge = () => strikeDisaster('stormsurge');
const iceAge = () => strikeDisaster('iceage');
const redTide = () => strikeDisaster('redtide');
const supernova = () => strikeDisaster('supernova');
const solarStorm = () => strikeDisaster('solarstorm');
