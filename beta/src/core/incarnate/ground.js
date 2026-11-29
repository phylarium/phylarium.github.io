// The ground round the player in first person (design docs: Incarnate): a patch of the map, n × n squares, each
// cut into `cell` × `cell` cells with a height and a color. A square's height is its height in the close-up; the
// heights are blended between squares and roughened with noise (much more on mountains), so hills roll and coasts
// wind. Each cell takes its color from the nearest square, the borders between them frayed by noise. Below the
// water line lies the sea, darker where it is deep; a lake or a river is a sheet of water at its own height.
import { fractal, hash2, smooth } from './noise.js';

/** Cells along a side of one square of the map. */
export const CELL = 32;

/**
 * A square of the map as the ground needs it.
 * @typedef {object} Texel
 * @property {number} h its height, in cells: above 0 on land, below it in the sea
 * @property {number} color its color, packed like ImageData (ABGR)
 * @property {boolean} sea open water, whose shore is where the ground dips under 0
 * @property {boolean} lake water standing on land, at the square's own height
 * @property {number} rough how rough the ground is, 0 flat to 1 a mountain
 * @property {boolean} snow snow on its heights
 * @property {number} trees how many cells in one hold a tree
 * @property {number} tree the trees' color, packed
 */
/**
 * @typedef {object} Patch
 * @property {number} ox @property {number} oy where its first cell is, in cells of the world
 * @property {number} n squares along a side
 * @property {number} seed the world's
 * @property {readonly Texel[]} texels row by row
 * @property {number} sand the color of a beach, packed
 */
/**
 * @typedef {object} Ground
 * @property {number} ox @property {number} oy @property {number} size cells along a side
 * @property {Float32Array} surface the height of the top of each cell: the ground, or the water over it
 * @property {Uint8Array} wet 1 where the top is water
 * @property {Uint32Array} color each cell's top, packed and lit
 */

const clampTo = (/** @type {number} */ n, /** @type {number} */ k) => Math.max(0, Math.min(n - 1, k));
const ease = (/** @type {number} */ t) => t * t * (3 - 2 * t);
/** The square at (a, b) of the patch, the nearest one past its edge. @param {Patch} p @param {number} a @param {number} b */
const texel = (p, a, b) => /** @type {Texel} */ (p.texels[clampTo(p.n, b) * p.n + clampTo(p.n, a)]);

/**
 * A number of the squares blended smoothly at a cell. @param {Patch} p @param {number} fx @param {number} fy
 * @param {(t: Texel) => number} of
 */
const blend = (p, fx, fy, of) => {
  const a = Math.floor(fx),
    b = Math.floor(fy),
    s = ease(fx - a),
    t = ease(fy - b),
    top = of(texel(p, a, b)) * (1 - s) + of(texel(p, a + 1, b)) * s,
    low = of(texel(p, a, b + 1)) * (1 - s) + of(texel(p, a + 1, b + 1)) * s;
  return top * (1 - t) + low * t;
};

/** The ground's height at a cell of the patch, before any water. @param {Patch} p @param {number} x @param {number} y */
export const heightAt = (p, x, y) => {
  const fx = (x + 0.5) / CELL - 0.5,
    fy = (y + 0.5) / CELL - 0.5,
    wx = p.ox + x,
    wy = p.oy + y,
    rough = blend(p, fx, fy, t => t.rough),
    big = fractal(wx / 40, wy / 40, p.seed) - 0.5,
    fine = smooth(wx / 5, wy / 5, p.seed + 9) - 0.5;
  return blend(p, fx, fy, t => t.h) + big * (2.5 + rough * 16) + fine * (0.6 + rough * 3);
};

/** The square whose color a cell takes: the nearest, with frayed borders. @param {Patch} p @param {number} x @param {number} y */
const ownerOf = (p, x, y) => {
  const wx = p.ox + x,
    wy = p.oy + y,
    jx = (smooth(wx / 9, wy / 9, p.seed + 5) - 0.5) * 0.9,
    jy = (smooth(wx / 9, wy / 9, p.seed + 6) - 0.5) * 0.9;
  return texel(p, Math.round((x + 0.5) / CELL - 0.5 + jx), Math.round((y + 0.5) / CELL - 0.5 + jy));
};

/** A packed color times f, with its alpha kept full. @param {number} c @param {number} f */
export const scale = (c, f) => {
  const ch = (/** @type {number} */ s) => Math.max(0, Math.min(255, Math.round(((c >>> s) & 255) * f)));
  return ((255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
};
/** Two packed colors mixed, f of the way from a to b. @param {number} a @param {number} b @param {number} f */
export const mixPacked = (a, b, f) => {
  const ch = (/** @type {number} */ s) => Math.round(((a >>> s) & 255) * (1 - f) + ((b >>> s) & 255) * f);
  return ((255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
};
const SNOW = 0xfff4f0ee,
  DEEP = 0xff3a2210;

/** What one cell is: the height of its top, whether it is water, and its color before the light. @param {Patch} p @param {number} x @param {number} y */
export const cellAt = (p, x, y) => {
  const t = ownerOf(p, x, y),
    h = heightAt(p, x, y);
  if (t.lake) return { surface: Math.max(0.2, t.h - 0.6), wet: true, color: t.color };
  if (h < 0) {
    const sea = t.sea ? t.color : p.sand;
    return { surface: 0, wet: true, color: mixPacked(sea, DEEP, Math.min(0.6, -h / 14)) };
  }
  const snowy = t.snow && h > t.h - 4 + (smooth((p.ox + x) / 4, (p.oy + y) / 4, p.seed + 3) - 0.5) * 6;
  return { surface: h, wet: false, color: snowy ? SNOW : t.sea ? p.sand : t.color };
};

/** The light on a land cell: brighter where the ground falls to the right and away, with a grain. */
const lightAt = (/** @type {Float32Array} */ s, /** @type {number} */ size, /** @type {number} */ k) => {
  const at = (/** @type {number} */ j) => s[Math.max(0, Math.min(s.length - 1, j))] ?? 0,
    fall = (at(k - 1) - at(k + 1)) * 0.35 + (at(k - size) - at(k + size)) * 0.18;
  return Math.max(0.6, Math.min(1.35, 1 + fall));
};

/** The patch's ground, every cell of it. @param {Patch} p @returns {Ground} */
export const buildGround = p => {
  const size = p.n * CELL,
    cells = Array.from({ length: size * size }, (_, k) => cellAt(p, k % size, Math.floor(k / size))),
    surface = Float32Array.from(cells, c => c.surface),
    wet = Uint8Array.from(cells, c => (c.wet ? 1 : 0)),
    color = Uint32Array.from(cells, (c, k) =>
      c.wet
        ? scale(c.color, 0.96 + hash2((k % size) >> 1, k / size / 3, p.seed) * 0.08)
        : scale(
            c.color,
            lightAt(surface, size, k) *
              (0.86 +
                hash2(k % size, k / size, p.seed) * 0.14 +
                smooth((p.ox + (k % size)) / 3, (p.oy + k / size) / 3, p.seed + 4) * 0.1),
          ),
    );
  return { ox: p.ox, oy: p.oy, size, surface, wet, color };
};

/** The cell under a point of the world, or null off the patch. @param {Ground} g @param {number} wx @param {number} wy */
export const cellOf = (g, wx, wy) => {
  const x = Math.floor(wx - g.ox),
    y = Math.floor(wy - g.oy);
  return x < 0 || y < 0 || x >= g.size || y >= g.size ? -1 : y * g.size + x;
};
/** The height of the top under a point, the edge's past the patch. @param {Ground} g @param {number} wx @param {number} wy */
export const surfaceAt = (g, wx, wy) => g.surface[Math.max(0, cellOf(g, wx, wy))] ?? 0;

/**
 * The trees on the patch: on every other cell, one where its square's trees say, off the water.
 * @param {Patch} p @param {Ground} g
 * @returns {{ x: number, y: number, z: number, color: number, kind: number }[]}
 */
export const treesOf = (p, g) => {
  const half = g.size / 2;
  return Array.from({ length: half * half }, (_, k) => ({ x: (k % half) * 2, y: Math.floor(k / half) * 2 }))
    .filter(c => !g.wet[c.y * g.size + c.x])
    .map(c => ({ ...c, t: ownerOf(p, c.x, c.y), r: hash2(p.ox + c.x, p.oy + c.y, p.seed + 11) }))
    .filter(c => c.r < c.t.trees * 4)
    .map(c => ({
      x: p.ox + c.x + hash2(c.x, c.y, p.seed + 12) * 2,
      y: p.oy + c.y + hash2(c.x, c.y, p.seed + 13) * 2,
      z: g.surface[c.y * g.size + c.x] ?? 0,
      color: c.t.tree,
      kind: Math.floor(hash2(c.x, c.y, p.seed + 14) * 3),
    }));
};
