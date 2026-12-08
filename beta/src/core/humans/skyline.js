// The skyline: what people's landmarks and towns look like on the map, as columns on its texels (drawn like the
// mountains, skyline.js). Each landmark is a building of its own that rises while it is built; round it a
// settlement of houses grows with the cards that make towns grow (buildings.yaml `grows`), taller towards the
// middle; and rails, roads and power lines run between the landmarks. Pure: landmarks and looks in, columns out.
import { apart } from './landmarks.js';

/** @typedef {import('./landmarks.js').Landmark} Landmark */
/** A column on a texel: its height in pixels and how it is drawn; a landmark's own building names its `card`, and
 * what runs between landmarks its `link` (the card of the railway, the highway, the power lines) and how far
 * `along` the ways it lies, in texels (traffic follows that). */
/** @typedef {{ u: number, v: number, h: number, shape: string, roof: string, wall: string, windows?: boolean, card?: string, link?: string, along?: number }} Column */
/** @typedef {{ shape: string, h: number, roof: string, wall: string, windows?: boolean }} Look */
/** @typedef {{ shape: string, h: number, color: string, every: number, dv: number }} Link */
/** @typedef {{ upTo: number, roof: string, wall: string, windows?: boolean }} House */
/** A ship's look: the card it comes with, its hull and what stands on it (a sail, a funnel, boxes), `h` pixels high. */
/** @typedef {{ card: string, hull: string, top: string, h: number }} Ship */
/** The ships (buildings.yaml): how fast they sail and how far apart, the trade ships by card, and the fishing boats. */
/** @typedef {{ speed: number, gap: number, lanes: readonly Ship[], fishing: Ship & { boats: number, speed: number } }} Ships */
/** The looks (buildings.yaml). */
/** @typedef {{ grows: readonly string[], size: readonly number[], tall: readonly number[], ground: readonly { from: number, color: string, name: string }[], houses: readonly House[], looks: Record<string, Look>, links: Record<string, Link>, ships: Ships }} Looks */

/** A number from 0 to 1 that is always the same for n. @param {number} n */
const hash = n => (Math.imul(n + 0x9e3779b9, 2654435761) >>> 8) / 16777216;

/** The texels round a settlement's middle, the nearest first, a little uneven so a town is not a square. */
const REACH = 5;
const AROUND = Array.from({ length: (2 * REACH + 1) ** 2 }, (_, k) => ({
  du: (k % (2 * REACH + 1)) - REACH,
  dv: Math.floor(k / (2 * REACH + 1)) - REACH,
}))
  .filter(o => o.du || o.dv)
  .map(o => ({ ...o, far: Math.hypot(o.du, o.dv) + 1.2 * hash(o.du * 31 + o.dv) }))
  .toSorted((a, b) => a.far - b.far);

/** A table's value at a step between its entries. @param {readonly number[]} table @param {number} at */
const between = (table, at) => {
  const k = Math.min(table.length - 1, Math.max(0, at)),
    i = Math.floor(k);
  return (table[i] ?? 0) + ((table[Math.min(table.length - 1, i + 1)] ?? 0) - (table[i] ?? 0)) * (k - i);
};

/** Column u on a map that wraps round at `wrap`. @param {number} u @param {number} wrap */
const round = (u, wrap) => ((u % wrap) + wrap) % wrap;

/** How far the settlements have grown: one step for each `grows` landmark, part of one while it is built. @param {readonly Landmark[]} list @param {readonly string[]} grows */
export const grown = (list, grows) => grows.reduce((sum, id) => sum + (list.find(l => l.id === id)?.done ?? 0), 0);

/**
 * The houses of a settlement grown `step` steps round a landmark: the taller the nearer the middle.
 * @param {Landmark} site @param {number} step @param {Looks} looks @param {number} wrap
 * @returns {Column[]}
 */
const housesOf = (site, step, looks, wrap) => {
  const n = Math.round(between(looks.size, step)),
    tall = between(looks.tall, step);
  return AROUND.slice(0, n).map((o, k) => {
    const u = round(site.u + o.du, wrap),
      v = site.v + o.dv,
      h = Math.max(1, Math.round(tall * (1 - k / n) ** 1.3 * (0.6 + 0.6 * hash(v * wrap + u)))),
      { upTo: _, ...house } = looks.houses.find(b => h <= b.upTo) ?? { upTo: 0, roof: '#888', wall: '#666' };
    return { u, v, h, shape: 'block', ...house };
  });
};

/** The texels on the straight way from a to b, the short way round. @param {{ u: number, v: number }} a @param {{ u: number, v: number }} b @param {number} wrap */
const way = (a, b, wrap) => {
  const du = ((b.u - a.u + wrap * 1.5) % wrap) - wrap / 2,
    dv = b.v - a.v,
    n = Math.max(1, Math.abs(du), Math.abs(dv));
  return Array.from({ length: n + 1 }, (_, k) => ({
    u: round(a.u + Math.round((du * k) / n), wrap),
    v: a.v + Math.round((dv * k) / n),
  }));
};

/** The ways between the standing landmarks: from each to the nearest one begun before it. @param {readonly Landmark[]} list @param {number} wrap */
const ways = (list, wrap) => {
  const standing = list.filter(l => l.done >= 1);
  return standing.flatMap((l, k) => {
    const near = standing.slice(0, k).toSorted((a, b) => apart(a, l, wrap) - apart(b, l, wrap))[0];
    return near ? way(near, l, wrap) : [];
  });
};

/** What runs along the ways: each link as far as its own landmark is built. @param {readonly Landmark[]} list @param {Looks} looks @param {number} wrap @returns {Column[]} */
const linksOf = (list, looks, wrap) => {
  const along = ways(list, wrap);
  return Object.entries(looks.links).flatMap(([id, link]) =>
    along
      .slice(0, Math.round(along.length * (list.find(l => l.id === id)?.done ?? 0)))
      .map((at, k) => ({ ...at, k }))
      .filter(at => at.k % link.every === 0)
      .map(at => ({
        u: at.u,
        v: at.v + link.dv,
        h: link.h,
        shape: link.shape,
        roof: link.color,
        wall: link.color,
        link: id,
        along: at.k,
      })),
  );
};

/** A landmark's own building, as high as it is built so far. @param {Landmark} l @param {Looks} looks @returns {Column[]} */
const buildingOf = (l, looks) => {
  const look = looks.looks[l.id];
  return look ? [{ ...look, u: l.u, v: l.v, h: Math.ceil(look.h * Math.min(1, l.done)), card: l.id }] : [];
};

/**
 * Every column people have put on the map, one a texel: links lowest, houses over them, a landmark's own building
 * over those. The first landmark's settlement is the biggest; the others are a third to four fifths of it. Only
 * the first `cities` landmarks have a settlement; the rest stand alone until people can afford more cities.
 * @param {readonly Landmark[]} list @param {Looks} looks @param {number} wrap @param {number} [cities]
 * @returns {Column[]}
 */
export const skyline = (list, looks, wrap, cities = Infinity) => {
  const step = grown(list, looks.grows),
    share = (/** @type {Landmark} */ l, /** @type {number} */ k) =>
      Math.min(1, l.done) * (k ? 0.3 + 0.5 * hash(l.v * wrap + l.u + 7) : 1),
    houses = list.slice(0, Math.max(1, cities)).flatMap((l, k) => housesOf(l, step * share(l, k), looks, wrap)),
    all = [
      ...linksOf(list, looks, wrap),
      ...houses.toSorted((a, b) => a.h - b.h),
      ...list.flatMap(l => buildingOf(l, looks)),
    ];
  return Object.values(Object.fromEntries(all.map(c => [c.v * wrap + c.u, c])));
};
