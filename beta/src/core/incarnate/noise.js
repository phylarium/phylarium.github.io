// Noise for the ground seen in first person (ground.js): the same number for the same place and seed, so the land
// stays put as the player walks and the patch round them is built again.

/** A number from 0 to 1 that is the same for the same whole numbers. @param {number} x @param {number} y @param {number} seed */
export const hash2 = (x, y, seed) => {
  const h = Math.imul((x | 0) * 374761393 + (y | 0) * 668265263 + (seed | 0) * 2246822519, 1274126177),
    m = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((m ^ (m >>> 16)) >>> 0) / 4294967296;
};

/** Smooth noise from 0 to 1, in patches one unit across. @param {number} x @param {number} y @param {number} seed */
export const smooth = (x, y, seed) => {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    a = hash2(ix, iy, seed),
    b = hash2(ix + 1, iy, seed),
    c = hash2(ix, iy + 1, seed),
    d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** Smooth noise with finer layers over it, from about 0 to 1. @param {number} x @param {number} y @param {number} seed */
export const fractal = (x, y, seed) =>
  smooth(x, y, seed) * 0.55 + smooth(x * 2.1, y * 2.1, seed + 1) * 0.3 + smooth(x * 4.3, y * 4.3, seed + 2) * 0.15;
