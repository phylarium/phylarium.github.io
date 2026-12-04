// The village in first person (design docs: Incarnate): where its buildings stand in the world round the player,
// the ground they stand on (a clearing of trodden earth round the fire and the huts, fields in furrows), the
// palisade's stakes in a ring with a gate, the villagers walking about, and the body kept out of what is solid.
// Everything follows from the village (src/core/humans/village.js) and the time, so nothing needs to be kept.
import { mixPacked } from './ground.js';
import { hash2, smooth } from './noise.js';

/** @typedef {import('./ground.js').Ground} Ground */
/** @typedef {import('../humans/village.js').Placed} Placed */
/** @typedef {{ x: number, y: number, r: number }} Solid */
/**
 * The village in the world's cells: its fire, its buildings, and whether it has a palisade.
 * @typedef {{ fx: number, fy: number, placed: readonly Placed[], palisade: boolean, ring: number }} Layout
 */

/** How far round each building is solid, in cells. */
const SOLID = Object.freeze({ firepit: 1, huts: 2.2, fields: 0, woodcutter: 1.3, spearmaker: 0.8, palisade: 0 });
const EARTH = 0xff4e6e8a,
  SOIL = 0xff2c4a6b,
  GRAIN = 0xff4cb4d0,
  STONE = 0xff7a7a80;
/** Half a field's size, in cells. */
export const FIELD = Object.freeze({ w: 5, h: 3 });
/** How far apart the palisade's stakes stand, and the half-width of its gate (radians, facing +y). */
const STAKE = 0.8,
  GATE = 0.1;

/**
 * The village laid out near a point: its fire at the copy of its square nearest the player, for the world wraps
 * round the planet every `wrap` cells.
 * @param {{ u: number, v: number, placed: readonly Placed[], levels: Readonly<Partial<Record<string, number>>> }} village
 * @param {{ cell: number, wrap: number, ring: number }} at
 * @param {number} nearX where the player is
 * @returns {Layout}
 */
export const layoutOf = (village, at, nearX) => {
  const x = (village.u + 0.5) * at.cell;
  return {
    fx: x + Math.round((nearX - x) / at.wrap) * at.wrap,
    fy: (village.v + 0.5) * at.cell,
    placed: village.placed,
    palisade: (village.levels['palisade'] ?? 0) > 0,
    ring: at.ring,
  };
};

/** Where the palisade's stakes stand, round the fire, with a gap for the gate. @param {Layout} l */
export const stakesOf = l =>
  l.palisade
    ? Array.from({ length: Math.round((2 * Math.PI * l.ring) / STAKE) }, (_, k) => (k * STAKE) / l.ring)
        .filter(a => Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) > GATE)
        .map(a => ({ x: l.fx + Math.cos(a) * l.ring, y: l.fy + Math.sin(a) * l.ring }))
    : [];

/** What the body may not walk into: the buildings, and the palisade. @param {Layout} l @returns {Solid[]} */
export const solidsOf = l => [
  ...l.placed.filter(p => SOLID[p.b] > 0).map(p => ({ x: l.fx + p.x, y: l.fy + p.y, r: SOLID[p.b] })),
  ...stakesOf(l).map(s => ({ ...s, r: 0.45 })),
];

/** A body pushed out of whatever solid it has walked into. @template {{ x: number, y: number }} B @param {B} me @param {readonly Solid[]} solids @returns {B} */
export const pushOut = (me, solids) =>
  solids.reduce((b, s) => {
    const dx = b.x - s.x,
      dy = b.y - s.y,
      d = Math.hypot(dx, dy),
      room = s.r + 0.35;
    return d >= room
      ? b
      : d < 1e-6
        ? { ...b, x: s.x + room }
        : { ...b, x: s.x + (dx / d) * room, y: s.y + (dy / d) * room };
  }, me);

/** The ground's color at a cell under the village, or the color it had. @param {Layout} l @param {number} wx @param {number} wy @param {number} was */
const colorAt = (l, wx, wy, was) => {
  const fx = wx + 0.5 - l.fx,
    fy = wy + 0.5 - l.fy,
    fray = (smooth(wx / 3, wy / 3, 17) - 0.5) * 2.4,
    field = l.placed.find(p => p.b === 'fields' && Math.abs(fx - p.x) < FIELD.w && Math.abs(fy - p.y) < FIELD.h);
  if (field) return Math.floor(fy - field.y + FIELD.h) % 2 ? SOIL : mixPacked(GRAIN, SOIL, hash2(wx, wy, 3) * 0.3);
  if (Math.hypot(fx, fy) < 1.6) return STONE;
  const trodden = Math.hypot(fx, fy) < 7 + fray || l.placed.some(p => Math.hypot(fx - p.x, fy - p.y) < 3.2 + fray);
  return trodden ? mixPacked(was, EARTH, 0.75 + hash2(wx, wy, 5) * 0.2) : was;
};

/** The ground with the village on it: the clearing, the fire's stones and the fields. @param {Ground} g @param {Layout} l @returns {Ground} */
export const stampGround = (g, l) => {
  const reach = l.ring + 6,
    near = (/** @type {number} */ k) => {
      const wx = g.ox + (k % g.size),
        wy = g.oy + Math.floor(k / g.size);
      return Math.abs(wx - l.fx) < reach && Math.abs(wy - l.fy) < reach && !g.wet[k];
    };
  const color = Uint32Array.from(g.color, (c, k) =>
    near(k) ? colorAt(l, g.ox + (k % g.size), g.oy + Math.floor(k / g.size), c) : c,
  );
  return { ...g, color };
};

/**
 * Where the villagers are at a time: each walks between the fire and a hut of its own, and stops a while at each.
 * @param {Layout} l @param {number} n how many @param {number} t seconds
 */
export const villagersAt = (l, n, t) => {
  const huts = l.placed.filter(p => p.b === 'huts');
  return Array.from({ length: n }, (_, j) => {
    const home = huts[j % Math.max(1, huts.length)] ?? { x: 4, y: 4 },
      a = hash2(j, 1, 9) * 6.283,
      sit = { x: Math.cos(a) * 2.6, y: Math.sin(a) * 2.6 },
      door = { x: home.x + Math.cos(a) * 3, y: home.y + Math.sin(a) * 3 },
      phase = (t / (14 + hash2(j, 2, 9) * 10) + hash2(j, 3, 9)) % 1,
      go = Math.max(0, Math.min(1, phase < 0.5 ? (phase - 0.15) / 0.35 : 1 - (phase - 0.65) / 0.35)),
      dir = phase < 0.5 ? 1 : -1;
    return {
      x: l.fx + sit.x + (door.x - sit.x) * go,
      y: l.fy + sit.y + (door.y - sit.y) * go,
      vx: (door.x - sit.x) * dir,
      vy: (door.y - sit.y) * dir,
    };
  });
};
