// The first-person view's ground and sky (design docs: Incarnate), drawn into a small frame of pixels that the
// page scales up: for each column of the screen a ray walks out over the ground (src/core/incarnate/ground.js),
// near to far, and each cell it passes that rises above what is drawn so far fills the column up to it. The far
// cells fade into the haze at the horizon; the night darkens and blues everything. What is left above is sky.
// Each pixel keeps how far away it is, so the plants and animals (billboard.js) hide behind hills.

/** @typedef {import('../../core/incarnate/ground.js').Ground} Ground */
/**
 * The pixels drawn into: colors packed like ImageData, and how far away each one is.
 * @typedef {{ w: number, h: number, px: Uint32Array, depth: Float32Array }} Frame
 */
/**
 * The eye and the light: where it stands and looks, how wide it sees (`focal`, pixels at one cell away), how far,
 * the sky's color for each row, the haze, the night's tint, and the stars.
 * @typedef {object} View
 * @property {number} x @property {number} y @property {number} eye @property {number} yaw @property {number} pitch
 * @property {number} focal @property {number} far
 * @property {Uint32Array} sky @property {number} haze @property {readonly number[]} tint @property {number} stars
 */

/** A new frame of a size. @param {number} w @param {number} h @returns {Frame} */
export const newFrame = (w, h) => ({ w, h, px: new Uint32Array(w * h), depth: new Float32Array(w * h) });

/** The row of the horizon. @param {View} v @param {number} h */
export const horizonOf = (v, h) => Math.round(h * (0.5 + v.pitch));

/**
 * A color at a distance: in the night's tint, faded into the haze the farther it is.
 * @param {View} v
 * @returns {(c: number, z: number) => number}
 */
export const shader = v => {
  const [tr = 1, tg = 1, tb = 1] = v.tint,
    hr = v.haze & 255,
    hg = (v.haze >>> 8) & 255,
    hb = (v.haze >>> 16) & 255,
    near = v.far * 0.3;
  return (c, z) => {
    const f = Math.max(0, Math.min(1, (z - near) / (v.far - near))) ** 1.3,
      r = (c & 255) * tr,
      g = ((c >>> 8) & 255) * tg,
      b = ((c >>> 16) & 255) * tb;
    return (
      ((255 << 24) |
        (Math.round(b + (hb - b) * f) << 16) |
        (Math.round(g + (hg - g) * f) << 8) |
        Math.round(r + (hr - r) * f)) >>>
      0
    );
  };
};

/** A star in the sky at a column's bearing and a row above the horizon, or none. @param {number} bearing @param {number} up @param {number} stars */
const starAt = (bearing, up, stars) => {
  const h = Math.imul(Math.round(bearing * 260) * 374761393 + up * 668265263, 1274126177),
    m = ((Math.imul(h ^ (h >>> 13), 1103515245) >>> 0) % 10000) / 10000;
  return up > 2 && m < 0.004 * stars;
};

/**
 * One column: the ground near to far, then the sky above it.
 * @param {Frame} f @param {Ground} g @param {View} v
 * @param {{ i: number, dx: number, dy: number, horizon: number, shade: (c: number, z: number) => number }} col
 */
const column = (f, g, v, col) => {
  // oxlint-disable-next-line fp/no-let -- the ray's walk out and what it has drawn so far: every column, every frame
  let z = 0.5,
    top = f.h;
  // oxlint-disable-next-line fp/no-loops -- the ray's steps, every column of every frame
  while (z < v.far && top > 0) {
    const cx = Math.floor(v.x + col.dx * z - g.ox),
      cy = Math.floor(v.y + col.dy * z - g.oy);
    if (cx < 0 || cy < 0 || cx >= g.size || cy >= g.size) break;
    const k = cy * g.size + cx,
      sy = Math.max(0, Math.floor(col.horizon + ((v.eye - (g.surface[k] ?? 0)) * v.focal) / z));
    if (sy < top) {
      const c = col.shade(g.color[k] ?? 0, z);
      // oxlint-disable-next-line fp/no-loops, fp/no-let -- the pixels of one step of the column
      for (let y = sy; y < top; y++) {
        // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's pixels, drawn each frame
        f.px[y * f.w + col.i] = c;
        // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's distances, kept with its pixels
        f.depth[y * f.w + col.i] = z;
      }
      top = sy;
    }
    z += 0.25 + z * 0.012;
  }
  sky(f, v, col, top);
};

/**
 * The sky over a column, down to the top of its ground, with the stars at night.
 * @param {Frame} f @param {View} v @param {{ i: number, horizon: number }} col @param {number} top
 */
const sky = (f, v, col, top) => {
  const bearing = v.yaw + Math.atan2(col.i - f.w / 2, v.focal);
  // oxlint-disable-next-line fp/no-loops, fp/no-let -- the sky over the column
  for (let y = 0; y < top; y++) {
    const star = v.stars > 0.05 && starAt(bearing, col.horizon - y, v.stars);
    // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's pixels, drawn each frame
    f.px[y * f.w + col.i] = star ? 0xffffffff : (v.sky[y] ?? v.haze);
    // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's distances: the sky is as far as can be
    f.depth[y * f.w + col.i] = Infinity;
  }
};

/** The ground and the sky, into the frame. @param {Frame} f @param {Ground} g @param {View} v */
export const drawWorld = (f, g, v) => {
  const fx = Math.cos(v.yaw),
    fy = Math.sin(v.yaw),
    horizon = horizonOf(v, f.h),
    shade = shader(v);
  Array.from({ length: f.w }, (_, i) => {
    const s = (i + 0.5 - f.w / 2) / v.focal;
    return column(f, g, v, { i, dx: fx - fy * s, dy: fy + fx * s, horizon, shade });
  });
};

/**
 * The sky's color on each row: from the top of the sky down to the haze at the horizon, and below it (seen only
 * past the patch's edge) the haze.
 * @param {number} h rows @param {number} horizon @param {readonly number[]} stops packed colors: top, middle, haze
 */
export const skyRows = (h, horizon, stops) => {
  const [top = 0, mid = 0, low = 0] = stops,
    mixP = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => {
      const ch = (/** @type {number} */ s) => Math.round(((a >>> s) & 255) * (1 - t) + ((b >>> s) & 255) * t);
      return ((255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
    };
  return Uint32Array.from({ length: h }, (_, y) => {
    const t = Math.max(0, Math.min(1, y / Math.max(1, horizon)));
    return y >= horizon ? low : t < 0.55 ? mixP(top, mid, t / 0.55) : mixP(mid, low, (t - 0.55) / 0.45);
  });
};
