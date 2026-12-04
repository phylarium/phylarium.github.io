'use strict';

// Gems of the plates: once Gemstones is developed, each earthquake leaves one gem in the opened ground. It stays
// until found, and no earthquake comes while it waits (state.gemWaiting). Volcanic rocks: once Rocks is developed,
// now and then an eruption leaves one glinting (see erupt; its spot is `treasure`).
const quakeGem = () => {
  // oxlint-disable-next-line fp/no-mutation -- the saved flag: a gem waits to be found
  if (has('gemstone') && !setDone('gems')) state.gemWaiting = true;
};
/** The waiting gem is on the planet: put back after a reload, or when its spot could not be placed at first. */
const gemTick = (/** @type {number} */ _dt) => {
  if (state.gemWaiting && Scene.spotCount('gem') === 0) Scene.spawnSpot('gem');
};
/** The waiting gem is tapped: it joins the set, and earthquakes can come again. */
const findGem = (/** @type {number} */ x, /** @type {number} */ y) => {
  // oxlint-disable-next-line fp/no-mutation -- the saved flag, cleared once the gem is found
  state.gemWaiting = false;
  return collect('gems', x, y);
};
