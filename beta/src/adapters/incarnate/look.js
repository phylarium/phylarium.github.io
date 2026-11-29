// How the first-person view looks at an hour: the sky and its haze from the human era's palette (shared with the
// village and the raids, scene-art/palette.js), the night's tint and its stars; and the trees, small pictures in
// the color of the forest they stand in.
import { hourToT, paletteAt, rgb } from '../scene-art/palette.js';

/** @typedef {import('./billboard.js').Picture} Picture */

/** A "#rrggbb" color packed like ImageData. @param {string} hex */
const packed = hex => {
  const [r = 0, g = 0, b = 0] = rgb(hex);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};

/** The sky, the haze, the tint and the stars at an hour of the day, 0 to 24. @param {number} hour */
export const lookAt = hour => {
  const p = paletteAt(hourToT(hour));
  return {
    sky: [p.skyTop, p.skyMid, p.skyHor].map(packed),
    haze: packed(p.skyHor),
    tint: [1 - 0.72 * p.light, 1 - 0.66 * p.light, 1 - 0.45 * p.light],
    stars: p.stars,
  };
};

/** The trees: a fir, a round broadleaf and a bush, and how tall each stands in cells. */
const TREES = [
  {
    size: 7,
    rows: [
      '....m....',
      '...mmm...',
      '...mgm...',
      '..mmmmm..',
      '...mgm...',
      '..mmgmd..',
      '.mmmmmdm.',
      '..mmgmd..',
      '.mmgmmdm.',
      'mmgmmmmdd',
      '..ddddd..',
      '....t....',
      '....t....',
    ],
  },
  {
    size: 6,
    rows: [
      '...mmm...',
      '.mmgmmmm.',
      'mmggmmmdm',
      'mgmmmmmdm',
      'mmmmmmddm',
      '.mmmmddm.',
      '..mdddm..',
      '....t....',
      '...tt....',
      '....t....',
    ],
  },
  { size: 3, rows: ['..mmm..', '.mgmmm.', 'mggmmdm', 'mmmmmdm', '.mmmdd.', '..dtd..'] },
];
/** How tall a kind of tree stands, in cells. @param {number} kind */
export const treeSize = kind => TREES[kind]?.size ?? 5;

/** A packed color times f. @param {number} c @param {number} f */
const times = (c, f) => {
  const ch = (/** @type {number} */ s) => Math.max(0, Math.min(255, Math.round(((c >>> s) & 255) * f)));
  return ((255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
};

/** A tree's picture in its forest's color. @param {number} kind @param {number} color packed @returns {Picture} */
export const treePicture = (kind, color) => {
  const rows = TREES[kind]?.rows ?? [],
    w = Math.max(...rows.map(r => r.length)),
    ink = { m: color, g: times(color, 1.22), d: times(color, 0.72), t: 0xff28405a };
  return {
    w,
    h: rows.length,
    data: Uint32Array.from({ length: w * rows.length }, (_, k) => {
      const ch = rows[Math.floor(k / w)]?.[k % w] ?? '.';
      return /** @type {Record<string, number>} */ (ink)[ch] ?? 0;
    }),
  };
};
