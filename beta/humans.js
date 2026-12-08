'use strict';

// People on the planet: how many humans live, beside their species' share. The rule is in
// src/core/humans/people.js (CORE.life): the planet holds as many as the food, the homes and their health allow
// (economy.js), and people grow towards that. Loads after evolve.js.

/** A species' share of a full population, 0 when it does not live. @param {string} id */
const shareOf = id => Math.max(0, /** @type {Record<string, number>} */ (state.species)[id] ?? 0);
/** The world as people see it now. */
const peopleView = () => ({
  erectus: shareOf('erectus'),
  sapiens: shareOf('sapiens'),
  known: /** @type {ReadonlySet<string>} */ (owned),
  grazers: shareOf('grazer'),
  green: Terrain.biomes().green,
  huts: villageHuts(), // village.js
  habitat: planetHabitat(), // planets.js
  rules: PEOPLE_RULES, // economy.js, as the cities and the health are
  cities: citiesNow(),
  health: healthNow(),
});
/** How many people the planet feeds now. */
const peopleFed = () => CORE.life.fed(peopleView());
/** How many people the planet holds now. */
const peopleCarried = () => CORE.life.carrying(peopleView());
/** People move on by dt seconds, and their village gathers (village.js). @param {number} dt */
const peopleTick = dt => {
  economyTick();
  ({ people: state.people } = { people: CORE.life.peopleStep(state.people, peopleCarried(), dt) });
  villageTick(dt);
  landmarkTick(dt); // landmarks.js
};
/** Fields and towns for the map (Terrain features), and the village's own (village.js). */
const settlement = () => ({
  ...CORE.life.settlement(state.people, /** @type {ReadonlySet<string>} */ (owned)),
  village: { ...skylineCover(), ...landmarkCover(), ...villageCover() },
});
/** The species of people themselves: they live on their own fields and towns. */
const PEOPLE_SPECIES = new Set(['erectus', 'sapiens']);
/**
 * The zones' shares of the land for a species: wild life loses what people farm.
 * @param {{ id: string }} s
 */
const zoneSharesFor = s =>
  PEOPLE_SPECIES.has(s.id) ? Terrain.zones() : CORE.life.wildShares(Terrain.zones(), Terrain.biomes().farm);
