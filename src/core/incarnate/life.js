// Who lives round the player in first person: the plants and animals of the close-up's squares (tile-life.js says
// who lives on which), set out in the square. Plants stand still, scattered over it; animals wander about the
// middle of it, each on a path of its own that follows from the time alone, so nothing needs to be kept.
import { CELL } from './ground.js';
import { hash2 } from './noise.js';

/**
 * Someone living on a square of the patch.
 * @typedef {object} Dweller
 * @property {number} a @property {number} b the square, in the patch
 * @property {string} icon the sprite
 * @property {boolean} flora a plant
 * @property {number} count how many of them are seen there
 * @property {number} key which of the square's things it is, for a tap
 */
/**
 * One of them, where it is now.
 * @typedef {{ x: number, y: number, vx: number, vy: number, icon: string, flora: boolean, key: number }} Living
 */

/** How far an animal strays from its home, in cells. */
const ROAM = 7;

/** Where one of them is: a plant where it grows, an animal on its way about. @param {Dweller} d @param {number} j @param {{ ox: number, oy: number, seed: number, t: number }} at */
const oneOf = (d, j, at) => {
  const r = (/** @type {number} */ s) => hash2(d.a * 31 + d.b, j * 7 + s, at.seed),
    hx = at.ox + (d.a + 0.1 + r(1) * 0.8) * CELL,
    hy = at.oy + (d.b + 0.1 + r(2) * 0.8) * CELL;
  if (d.flora) return { x: hx, y: hy, vx: 0, vy: 0, icon: d.icon, flora: true, key: d.key };
  const w = 0.04 + r(3) * 0.06,
    p = r(4) * 6.283,
    q = r(5) * 6.283,
    t = at.t * w;
  return {
    x: hx + ROAM * (Math.sin(t + p) + 0.4 * Math.sin(t * 2.3 + q)),
    y: hy + ROAM * (Math.cos(t * 0.8 + q) + 0.4 * Math.sin(t * 1.7 + p)),
    vx: Math.cos(t + p) + 0.92 * Math.cos(t * 2.3 + q),
    vy: -0.8 * Math.sin(t * 0.8 + q) + 0.68 * Math.cos(t * 1.7 + p),
    icon: d.icon,
    flora: false,
    key: d.key,
  };
};

/**
 * Everyone on the patch at a time.
 * @param {readonly Dweller[]} dwellers
 * @param {{ ox: number, oy: number, seed: number, t: number }} at the patch's first cell, the world's seed, seconds
 * @returns {Living[]}
 */
export const livingAt = (dwellers, at) =>
  dwellers.flatMap(d => Array.from({ length: d.count }, (_, j) => oneOf(d, j, at)));
