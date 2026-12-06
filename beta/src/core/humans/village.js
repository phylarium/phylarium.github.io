// The village: people settle round a campfire on one spot of the planet and build it up by themselves (grow):
// each building goes up on the ground round the fire once its card is known and the village has the wood and
// food for it, which it gathers from the land round it (forest gives wood, open land food). Its own screen
// (village-view.js) shows what is built, and the player can walk round it in first person (incarnate.js). Pure:
// the village comes in as plain data, a new village goes out.

/** @typedef {'firepit' | 'huts' | 'fields' | 'woodcutter' | 'spearmaker' | 'palisade'} Building */
/** @typedef {{ wood: number, food: number }} Cost */
/** A building put on the ground: which, and where, in cells from the middle of the village's square. */
/** @typedef {{ b: Building, x: number, y: number }} Placed */

/** A cost. @param {number} wood @param {number} food @returns {Cost} */
const c = (wood, food) => ({ wood, food });
/**
 * What can be built: the card that opens it, the cost of each level (one level, one building on the ground), and
 * how far round it the ground must be free, in cells. The palisade is not put anywhere: it rings the village.
 */
export const BUILDINGS = Object.freeze({
  firepit: { card: 'fire', costs: [c(0, 0)], room: 2.5 },
  huts: { card: 'huts', costs: [c(3, 1), c(5, 2), c(8, 4), c(11, 6), c(14, 8), c(18, 10)], room: 3 },
  fields: { card: 'farming', costs: [c(1, 0), c(2, 1), c(4, 2), c(6, 3)], room: 6 },
  woodcutter: { card: 'flint', costs: [c(0, 2), c(3, 5)], room: 3 },
  spearmaker: { card: 'spear', costs: [c(4, 3)], room: 2.5 },
  palisade: { card: 'flint', costs: [c(16, 2)], room: 0 },
});
/** @type {readonly Building[]} */
export const BUILDING_ORDER = ['firepit', 'huts', 'fields', 'woodcutter', 'spearmaker', 'palisade'];

export const REACH = 34, // how far from the fire a building may stand, in cells
  RING = 40, // the palisade's distance from the fire
  STORE = 12, // wood and food the village keeps, and as much again for each hut
  START = 3; // wood and food a new village has

/** The ground round the village: the shares of forest, open land and water. @typedef {{ forest: number, open: number, water: number }} Land */
/**
 * @typedef {{
 *   u: number, v: number, // the map texel it stands on
 *   land: Land,
 *   levels: Readonly<Partial<Record<Building, number>>>,
 *   placed: readonly Placed[],
 *   wood: number, food: number,
 * }} Village
 */

/** A new village on texel (u, v): a campfire. @param {number} u @param {number} v @param {Land} land @returns {Village} */
export const newVillage = (u, v, land) => ({
  u,
  v,
  land,
  levels: { firepit: 1 },
  placed: [{ b: 'firepit', x: 0, y: 0 }],
  wood: START,
  food: START,
});

/** A building's level, 0 if not built. @param {Village} village @param {Building} b */
export const levelOf = (village, b) => village.levels[b] ?? 0;

/** Where the buildings of a village saved before they were put on the ground now stand, round the fire. */
const SPOTS = Object.freeze({
  huts: [
    [7, -6],
    [-8, -5],
    [10, 5],
    [-10, 6],
    [1, -11],
    [2, 12],
  ],
  fields: [
    [-22, -16],
    [-24, 2],
    [-22, 18],
    [22, -18],
  ],
  woodcutter: [
    [20, 12],
    [24, -2],
  ],
  spearmaker: [[-4, 9]],
});
/** The spots a village saved with levels only is given. @param {Village['levels']} levels @returns {Placed[]} */
const spotsOf = levels => [
  { b: 'firepit', x: 0, y: 0 },
  ...Object.entries(SPOTS).flatMap(([b, at]) =>
    at
      .slice(0, levels[/** @type {Building} */ (b)] ?? 0)
      .map(([x = 0, y = 0]) => ({ b: /** @type {Building} */ (b), x, y })),
  ),
];

/**
 * A village as the save keeps it, from any release: one saved before its buildings stood on the ground (its
 * levels, and raids held or wood and food) gets them round the fire, and its store back; one saved as it is now
 * comes back as it was.
 * @param {Pick<Village, 'u' | 'v' | 'land' | 'levels'> & Partial<Village>} saved
 * @returns {Village}
 */
export const fromSave = saved => {
  const levels = { ...saved.levels, firepit: 1 };
  return {
    u: saved.u,
    v: saved.v,
    land: saved.land,
    levels,
    placed: saved.placed ?? spotsOf(levels),
    wood: saved.wood ?? START,
    food: saved.food ?? START,
  };
};

/** What the next level of a building costs, or null at its top. @param {Village} village @param {Building} b */
export const nextCost = (village, b) => BUILDINGS[b].costs[levelOf(village, b)] ?? null;

/** Whether a building can go up a level: its card known, below its top, paid for. @param {Village} village @param {Building} b @param {ReadonlySet<string>} known */
export const canBuild = (village, b, known) => {
  const cost = nextCost(village, b);
  return known.has(BUILDINGS[b].card) && !!cost && village.wood >= cost.wood && village.food >= cost.food;
};
/** The buildings that can go up now. @param {Village} village @param {ReadonlySet<string>} known */
export const buildable = (village, known) => BUILDING_ORDER.filter(b => canBuild(village, b, known));

/** Whether a building that is put down (all but the palisade) needs a spot. @param {Building} b */
export const needsSpot = b => BUILDINGS[b].room > 0;

/**
 * Whether a building may stand at (x, y) from the fire: within reach, and clear of what stands already.
 * @param {Village} village @param {Building} b @param {number} x @param {number} y
 */
export const canPlace = (village, b, x, y) =>
  Math.hypot(x, y) <= REACH &&
  village.placed.every(p => Math.hypot(p.x - x, p.y - y) >= BUILDINGS[p.b].room + BUILDINGS[b].room);

/**
 * The village with a building built (canBuild and, for one put down, canPlace say whether it may be), paid for.
 * @param {Village} village @param {Building} b @param {number} x @param {number} y where it stands
 * @returns {Village}
 */
export const build = (village, b, x, y) => {
  const cost = nextCost(village, b) ?? c(0, 0);
  return {
    ...village,
    levels: { ...village.levels, [b]: levelOf(village, b) + 1 },
    placed: needsSpot(b) ? [...village.placed, { b, x: Math.round(x), y: Math.round(y) }] : village.placed,
    wood: village.wood - cost.wood,
    food: village.food - cost.food,
  };
};

/** Wood and food a day: more from the woodcutter and the fields. @param {Village} village */
export const perDay = village => ({
  wood: (0.6 + 2 * village.land.forest) * (1 + levelOf(village, 'woodcutter')),
  food: (0.6 + 1.4 * village.land.open) * (1 + levelOf(village, 'fields')),
});
/** How much of each the village can keep. @param {Village} village */
export const storeOf = village => STORE * (1 + levelOf(village, 'huts'));

/** The village after `days` of gathering, up to what it can keep. @param {Village} village @param {number} days @returns {Village} */
export const gather = (village, days) => {
  const rate = perDay(village),
    store = storeOf(village),
    up = (/** @type {number} */ has, /** @type {number} */ per) => Math.max(has, Math.min(store, has + per * days));
  return { ...village, wood: up(village.wood, rate.wood), food: up(village.food, rate.food) };
};

/** Spots round the fire, rings going outwards, for a building whose own spots (SPOTS) are taken. */
const RINGS = Object.freeze(
  [10, 16, 22, 28, 34].flatMap(r =>
    Array.from({ length: 12 }, (_, k) => [
      Math.round(r * Math.cos((k * Math.PI) / 6 + r)),
      Math.round(r * Math.sin((k * Math.PI) / 6 + r)),
    ]),
  ),
);
/**
 * Where the people would put a building: the first of its own spots that is free, else of the rings', or null.
 * @param {Village} village @param {Building} b
 * @returns {{ x: number, y: number } | null}
 */
export const spotFor = (village, b) => {
  const own = /** @type {Readonly<Record<string, readonly number[][]>>} */ (SPOTS)[b] ?? [],
    at = [...own, ...RINGS].find(([x = 0, y = 0]) => canPlace(village, b, x, y));
  return at ? { x: at[0] ?? 0, y: at[1] ?? 0 } : null;
};
/**
 * The village after its people build what they can: one building, the first in order that they know, can pay
 * for and have room for. The same village when there is none.
 * @param {Village} village @param {ReadonlySet<string>} known
 * @returns {Village}
 */
export const grow = (village, known) => {
  const b = BUILDING_ORDER.find(one => canBuild(village, one, known) && (!needsSpot(one) || spotFor(village, one))),
    at = b && needsSpot(b) ? spotFor(village, b) : null;
  return b ? build(village, b, at?.x ?? 0, at?.y ?? 0) : village;
};
