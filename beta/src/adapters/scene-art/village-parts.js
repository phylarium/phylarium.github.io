// Pieces of the village's own screen that its layers share (village-scene.js, village-built.js, village-live.js):
// the hour's shade on a color, a warm round light, a thatched hut, the fire with its smoke, and the grass.
import { bayer, hash, mix, vnoise } from './palette.js';
import { box } from './pen.js';

/** @typedef {import('./palette.js').Palette} Palette */
/** @typedef {CanvasRenderingContext2D} G */

/** A color in the hour's light: darker towards night. @param {Palette} p @param {string} c */
export const shade = (p, c) => mix(c, p.near, p.light * 0.55);

/** A round warm light, dithered so it fades out. @param {G} g @param {Palette} p @param {{ x: number, y: number, r: number }} at */
export const glow = (g, p, at) =>
  Array.from({ length: (2 * at.r + 1) ** 2 }, (_, i) => ({
    dx: (i % (2 * at.r + 1)) - at.r,
    dy: Math.floor(i / (2 * at.r + 1)) - at.r,
  }))
    .map(o => ({ ...o, d: Math.hypot(o.dx, o.dy * 1.3) / at.r }))
    .filter(o => o.d < 1 && bayer(o.dx, o.dy) < (1 - o.d) * 0.5 * p.light)
    .map(o => box(g, mix(p.win, '#ff6a3c', o.d), [at.x + o.dx, at.y + o.dy]));

/** A thatched hut, `s` rows tall, its door lit at dusk and night. @param {G} g @param {Palette} p @param {{ x: number, y: number, s: number }} at */
export const hut = (g, p, at) => {
  const thatch = shade(p, '#b08a48'),
    dark = mix(thatch, p.fg, 0.45),
    lit = mix(thatch, p.cloudL, 0.3);
  Array.from({ length: at.s }, (_, k) =>
    Array.from({ length: k * 2 + 1 }, (__, i) =>
      box(g, k < 2 ? lit : (i + k) % 3 === 0 ? dark : thatch, [at.x - k + i, at.y - at.s + k]),
    ),
  );
  box(g, p.light > 0.3 ? p.win : mix(p.fg, thatch, 0.2), [at.x - 2, at.y - 6, 4, 6]);
};

/** A fire: logs and flickering flames, and smoke rising and thinning. @param {G} g @param {Palette} p @param {{ x: number, y: number, now: number }} at now in milliseconds */
export const drawFire = (g, p, at) => {
  const { x: fx, y: fy, now } = at,
    k = Math.floor(now / 100);
  box(g, shade(p, '#5a4030'), [fx - 5, fy + 2, 10, 2]);
  Array.from({ length: 7 }, (_, i) => {
    const h = 3 + ((k * 7 + i * 5) % 5);
    return box(g, i % 2 ? '#ffd23f' : '#ff6a3c', [fx - 3 + i, fy + 2 - h, 1, h]);
  });
  Array.from({ length: 18 }, (_, s) => {
    const age = ((now / 80 + s * 7) % 126) / 126,
      y = fy - 8 - age * 90,
      x = fx + Math.sin(age * 6 + s) * (2 + age * 9);
    return bayer(x, y) < 0.75 - age * 0.7 ? box(g, mix(p.cloudM, p.skyMid, 0.3 + age * 0.5), [x, y]) : null;
  });
};

/** The grass's color at a pixel: three tones in patches, blades two pixels tall, a rare flower. @param {Palette} p @param {number} x @param {number} y */
export const grassAt = (p, x, y) => {
  const tone = 0.65 * vnoise(x, y, 26) + 0.35 * vnoise(x + 99, y, 8) + (bayer(x, y) - 0.5) * 0.18,
    light = mix(p.ground, p.cloudL, 0.12),
    n = hash(x, y);
  if (n > 0.9985) return mix(p.win, p.ground, 0.45 + p.light * 0.4);
  if (n > 0.975 || hash(x, y + 1) > 0.975) return tone > 0.5 ? mix(light, p.cloudL, 0.2) : light;
  return tone < 0.36 ? mix(p.ground, p.fg, 0.28) : tone > 0.64 ? light : p.ground;
};
