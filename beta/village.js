'use strict';

// The village in the game: from Fire on, people settle by themselves where the land is best, round a campfire, and
// build the village up themselves with the wood and food it gathers. The player watches: it shows on the
// planet and in the close-up (skyline.js, tile-city.js), and they can walk round it in first person (incarnate-build.js). The rules are in src/core/humans/village.js
// (CORE.life.village); this file gives them the world as it is, keeps the village in the save, and shows it on the
// planet as a town with its fields. Loads after humans.js.

const VILLAGE = /** @type {typeof import('./src/app/core-village.js').VILLAGE} */ (CORE.life.village);
/** @typedef {import('./src/core/humans/village.js').Village} Village */
/** @typedef {import('./src/core/humans/village.js').Building} VillageBuilding */
/** @typedef {import('./src/core/humans/village.js').Land} VillageLand */

const { COVER: VILLAGE_COVER } = Terrain;
const VILLAGE_WATER = new Set([
  VILLAGE_COVER.DEEP,
  VILLAGE_COVER.SHALLOW,
  VILLAGE_COVER.REEF,
  VILLAGE_COVER.BLEACHED,
  VILLAGE_COVER.RED_TIDE,
  VILLAGE_COVER.SEA_ICE,
  VILLAGE_COVER.RIVER,
  VILLAGE_COVER.LAKE,
  VILLAGE_COVER.FLOOD,
]);
/** The ground people can settle on. */
const VILLAGE_DRY = new Set([
  VILLAGE_COVER.BARE,
  VILLAGE_COVER.TUNDRA,
  VILLAGE_COVER.WETLAND,
  VILLAGE_COVER.FOREST,
  VILLAGE_COVER.GRASS,
  VILLAGE_COVER.SAVANNA,
  VILLAGE_COVER.SAND,
  VILLAGE_COVER.BURNT,
  VILLAGE_COVER.FIELD,
  VILLAGE_COVER.TOWN,
]);
/** Texels out from the middle that count as the village's ground: the square the close-up shows. */
const VILLAGE_HALF = 4;
/** The map texel (du, dv) from texel (u, v), or -1 past a pole. @param {number} u @param {number} v @param {number} du @param {number} dv */
const villageTexel = (u, v, du, dv) => {
  const tv = v + dv,
    tu = (((u + du) % Terrain.TEX_W) + Terrain.TEX_W) % Terrain.TEX_W;
  return tv < 0 || tv >= Terrain.TEX_H ? -1 : tv * Terrain.TEX_W + tu;
};
const VILLAGE_AROUND = Array.from({ length: (2 * VILLAGE_HALF + 1) ** 2 }, (_, k) => ({
  du: (k % (2 * VILLAGE_HALF + 1)) - VILLAGE_HALF,
  dv: Math.floor(k / (2 * VILLAGE_HALF + 1)) - VILLAGE_HALF,
}));
/** The ground round texel (u, v): the shares of forest, open land and water. @param {number} u @param {number} v @returns {VillageLand} */
const villageLand = (u, v) => {
  const covers = VILLAGE_AROUND.map(({ du, dv }) => Terrain.cover[villageTexel(u, v, du, dv)] ?? VILLAGE_COVER.DEEP),
    share = (/** @type {(c: number) => boolean} */ f) => covers.filter(f).length / covers.length;
  return {
    forest: share(c => c === VILLAGE_COVER.FOREST),
    water: share(c => VILLAGE_WATER.has(c)),
    open: share(c => c === VILLAGE_COVER.GRASS || c === VILLAGE_COVER.FIELD || c === VILLAGE_COVER.SAVANNA),
  };
};

/** The village, if people have founded one. @returns {Village | null} */
const theVillage = () => (state.village ? VILLAGE.fromSave(state.village) : null);
/** The level of the village's huts, 0 without one (more food for the planet's people, humans.js). */
const villageHuts = () => {
  const village = theVillage();
  return village ? VILLAGE.levelOf(village, 'huts') : 0;
};
/** Every nth of the dry texels, at most `most` of them, as (u, v). @param {number} most */
const villageSpots = most => {
  const dry = [...Terrain.cover.keys()].filter(i => VILLAGE_DRY.has(Terrain.cover[i] ?? VILLAGE_COVER.DEEP)),
    step = Math.max(1, Math.ceil(dry.length / most));
  return dry.filter((_, k) => k % step === 0).map(i => ({ u: i % Terrain.TEX_W, v: Math.floor(i / Terrain.TEX_W) }));
};
/**
 * How good the land on row v of the map is to settle on: open land to farm, wood, and some water near, but not
 * a shore of little land, and not near a pole.
 * @param {VillageLand} land @param {number} v
 */
const villageWorth = (land, v) =>
  land.open +
  0.5 * land.forest +
  (land.water > 0 ? 0.3 : 0) -
  land.water -
  3 * ((2 * (v + 0.5)) / Terrain.TEX_H - 1) ** 4;
/** Where people settle: of a spread of dry spots the best land, or null on a planet with no dry land. */
const villageSite = () =>
  villageSpots(60)
    .map(at => ({ ...at, land: villageLand(at.u, at.v) }))
    .reduce(
      (/** @type {{ u: number, v: number, land: VillageLand } | null} */ best, at) =>
        !best || villageWorth(at.land, at.v) > villageWorth(best.land, best.v) ? at : best,
      null,
    );
/** From Fire on people settle by themselves, once, round a campfire: the new village, or null while they cannot. */
const settleVillage = () => {
  const at = has('fire') ? villageSite() : null;
  return at ? VILLAGE.newVillage(at.u, at.v, at.land) : null;
};
/** People settle if they have not, and the village gathers and builds for dt seconds (humans.js). @param {number} dt */
function villageTick(dt) {
  const village = theVillage() ?? settleVillage();
  // oxlint-disable-next-line fp/no-mutation -- the saved state, its one writer
  if (village) state.village = VILLAGE.grow(VILLAGE.gather(village, dt / DAY_S), owned);
}

/** The covers the village puts on the planet, by texel: a town, more of it with more huts, and its fields. */
const villageCover = (() => {
  /** @type {{ key: unknown, cover: Record<number, number> }} */
  const last = { key: null, cover: {} };
  const RING = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
  return () => {
    const village = theVillage();
    if (last.key === village?.levels) return last.cover;
    const huts = village ? VILLAGE.levelOf(village, 'huts') : 0,
      fields = village ? VILLAGE.levelOf(village, 'fields') : 0,
      towns = RING.slice(0, Math.max(0, huts - 1)).map(() => VILLAGE_COVER.TOWN),
      around = [...towns, ...RING.slice(towns.length, towns.length + 2 * fields).map(() => VILLAGE_COVER.FIELD)],
      cover = village
        ? Object.fromEntries([
            [villageTexel(village.u, village.v, 0, 0), VILLAGE_COVER.TOWN],
            ...around.map((c, n) => [villageTexel(village.u, village.v, RING[n]?.[0] ?? 0, RING[n]?.[1] ?? 0), c]),
          ])
        : {};
    // oxlint-disable-next-line fp/no-mutating-methods -- the one memo of this function
    Object.assign(last, { key: village?.levels, cover });
    return cover;
  };
})();

/** Whether texel (u, v) is the village or right beside it (a tap there opens it). @param {number} u @param {number} v */
const villageAt = (u, v) => {
  const village = theVillage(),
    du = Math.abs(((u - (village?.u ?? 0) + Terrain.TEX_W * 1.5) % Terrain.TEX_W) - Terrain.TEX_W / 2);
  return !!village && du <= 2 && Math.abs(v - village.v) <= 2;
};
