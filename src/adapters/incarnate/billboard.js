// The plants, animals and trees of the first-person view, each a flat picture standing up from the ground and
// turned to face the eye, larger the nearer it is. They are drawn far to near after the ground (render.js), and
// a pixel shows only where nothing nearer is drawn, so a hill or a tree in front hides them. Those not found
// yet twinkle, as in the close-up. What is drawn where is given back, for a tap.
import { horizonOf } from './render.js';

/** @typedef {import('./render.js').Frame} Frame */
/** @typedef {import('./render.js').View} View */
/** A sprite's pixels, packed like ImageData. @typedef {{ w: number, h: number, data: Uint32Array }} Picture */
/**
 * Something standing in the world: where its foot is, how tall it is (in cells), its picture, whether it looks
 * the other way, whether it is new to the book, which thing it is, for a tap (-1 for none), and whether it gives
 * its own light (a fire, unshaded by the night).
 * @typedef {{ x: number, y: number, z: number, size: number, pic: Picture, flip: boolean, fresh: boolean, key: number, lit?: boolean }} Board
 */
/** Where a board was drawn on the screen. @typedef {{ left: number, top: number, w: number, h: number, d: number, key: number }} Spot */

/** Where a board falls on the screen, or null when it is behind the eye, too far, or off the screen. @param {Frame} f @param {View} v @param {Board} b */
const placeOf = (f, v, b) => {
  const dx = b.x - v.x,
    dy = b.y - v.y,
    d = dx * Math.cos(v.yaw) + dy * Math.sin(v.yaw),
    s = -dx * Math.sin(v.yaw) + dy * Math.cos(v.yaw);
  if (d < 0.6 || d > v.far) return null;
  const k = (b.size / b.pic.h) * (v.focal / d),
    w = b.pic.w * k,
    h = b.pic.h * k,
    left = f.w / 2 + (s / d) * v.focal - w / 2,
    top = horizonOf(v, f.h) + ((v.eye - b.z - b.size) * v.focal) / d;
  return left > f.w || left + w < 0 || top > f.h || top + h < 0 || h > f.h * 3 ? null : { left, top, w, h, d, k };
};

/**
 * One board's pixels, each where nothing nearer stands.
 * @param {Frame} f @param {Board} b
 * @param {{ left: number, top: number, w: number, h: number, d: number, k: number }} at
 * @param {(c: number, z: number) => number} shade
 */
const paint = (f, b, at, shade) => {
  const x0 = Math.max(0, Math.floor(at.left)),
    x1 = Math.min(f.w, Math.ceil(at.left + at.w)),
    y0 = Math.max(0, Math.floor(at.top)),
    y1 = Math.min(f.h, Math.ceil(at.top + at.h));
  // oxlint-disable-next-line fp/no-loops, fp/no-let -- every pixel of every board, every frame
  for (let y = y0; y < y1; y++) {
    const sy = Math.min(b.pic.h - 1, Math.floor((y - at.top) / at.k));
    // oxlint-disable-next-line fp/no-loops, fp/no-let -- every pixel of every board, every frame
    for (let x = x0; x < x1; x++) {
      const sx = Math.min(b.pic.w - 1, Math.floor((x - at.left) / at.k)),
        c = b.pic.data[sy * b.pic.w + (b.flip ? b.pic.w - 1 - sx : sx)] ?? 0,
        k = y * f.w + x;
      if (c >>> 24 < 128 || at.d >= (f.depth[k] ?? 0)) continue;
      // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's pixels, drawn each frame
      f.px[k] = b.lit ? c : shade(c, at.d);
      // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's distances, kept with its pixels
      f.depth[k] = at.d;
    }
  }
};

/** The twinkle's arms, a step at a time, and where on the board it shines. */
const TWINKLE = [0, 1, 2, 1, 0, -1],
  TWINKLE_AT = [
    [0.85, 0.1],
    [0.15, 0.25],
    [0.75, 0.45],
    [0.25, 0.05],
  ];
/** A twinkle over a board not found yet: a white heart and yellow arms. @param {Frame} f @param {Spot} s @param {number} step */
const twinkle = (f, s, step) => {
  const size = TWINKLE[step % TWINKLE.length] ?? -1,
    [ax = 0, ay = 0] = TWINKLE_AT[Math.floor(step / TWINKLE.length) % TWINKLE_AT.length] ?? [],
    x = Math.round(s.left + ax * s.w),
    y = Math.round(s.top + ay * s.h),
    put = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ c) => {
      // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the frame's pixels, drawn each frame
      if (px >= 0 && py >= 0 && px < f.w && py < f.h && s.d <= (f.depth[py * f.w + px] ?? 0)) f.px[py * f.w + px] = c;
    };
  Array.from({ length: Math.max(0, size) }, (_, k) => k + 1).map(d =>
    [
      [x - d, y],
      [x + d, y],
      [x, y - d],
      [x, y + d],
    ].map(([px = 0, py = 0]) => put(px, py, 0xff3fd2ff)),
  );
  return size >= 0 && put(x, y, 0xffffffff);
};

/**
 * The boards, far to near, and where each was drawn, nearest first.
 * @param {Frame} f @param {View} v @param {readonly Board[]} boards
 * @param {{ shade: (c: number, z: number) => number, step: number }} at the shading, and the twinkles' step
 * @returns {Spot[]}
 */
export const drawBoards = (f, v, boards, at) => {
  const placed = boards
    .flatMap(b => {
      const p = placeOf(f, v, b);
      return p ? [{ b, p }] : [];
    })
    .toSorted((a, b) => b.p.d - a.p.d);
  placed.map(({ b, p }) => paint(f, b, p, at.shade));
  const spots = placed.map(({ b, p }) => ({ left: p.left, top: p.top, w: p.w, h: p.h, d: p.d, key: b.key }));
  placed
    .filter(({ b, p }) => b.fresh && p.d < v.far * 0.6)
    .map(({ b, p }) => twinkle(f, { ...p, key: b.key }, at.step + ((b.key * 7) % 24)));
  return spots.toReversed();
};

/** The board under a point of the frame, the nearest one that can be tapped (not a tree), with a margin for a finger. @param {readonly Spot[]} spots @param {number} x @param {number} y */
export const boardAt = (spots, x, y) => {
  const pad = 2;
  return spots.find(
    s => s.key >= 0 && x >= s.left - pad && x < s.left + s.w + pad && y >= s.top - pad && y < s.top + s.h + pad,
  );
};
