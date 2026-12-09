// Airways: the ways aeroplanes fly between the cities of the map. A route runs straight from each city to the
// nearest city before it, over land and sea alike, and from every third city a long one to the farthest city
// before it. Aeroplanes fly a route to its end and back (as ships sail a lane, sealanes.js). Pure: the cities
// come in, the routes go out as texels of the map (v * w + u).
import { apart } from './landmarks.js';

/** The map's size in texels; it wraps round sideways. @typedef {{ w: number, h: number }} Size */
/** @typedef {{ u: number, v: number }} Spot */
/** An aeroplane's look: the card it comes with, its colors, and one aeroplane for every `gap` texels of a route. */
/** @typedef {{ card: string, body: string, wing: string, gap: number }} Plane */
/** The aeroplanes (buildings.yaml): how fast they fly in texels a second, how `high` in pixels, and their looks by card. */
/** @typedef {{ speed: number, high: number, routes: readonly Plane[] }} Planes */

/** A route is not shorter than this: an aeroplane needs somewhere to go. */
const ROUTE_MIN = 4;
/** Every city this many in the cities' order has a long route too. */
const LONG_EVERY = 3;

/** The step in columns from one to another, the short way round a map `wrap` wide. @param {number} from @param {number} to @param {number} wrap */
const across = (from, to, wrap) => ((((to - from) % wrap) + wrap + (wrap >> 1)) % wrap) - (wrap >> 1);

/**
 * The texels on the straight way from one spot to another, both included, round the map's seam when that is shorter.
 * @param {Spot} a @param {Spot} b @param {Size} size @returns {number[]}
 */
export const line = (a, b, size) => {
  const du = across(a.u, b.u, size.w),
    dv = b.v - a.v,
    steps = Math.max(Math.abs(du), Math.abs(dv));
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = steps ? k / steps : 0;
    return Math.round(a.v + dv * t) * size.w + ((((Math.round(a.u + du * t) % size.w) + size.w) % size.w) | 0);
  });
};

/**
 * The routes aeroplanes fly between the cities: from each to the nearest before it, and from every third to the
 * farthest before it as well.
 * @param {readonly Spot[]} cities @param {Size} size @returns {number[][]}
 */
export const routes = (cities, size) =>
  cities
    .flatMap((c, k) => {
      const before = cities.slice(0, k).toSorted((a, b) => apart(a, c, size.w) - apart(b, c, size.w)),
        near = before[0],
        far = k % LONG_EVERY === 0 && before.length > 1 ? before.at(-1) : undefined;
      return [near, far].flatMap(to => (to ? [line(to, c, size)] : []));
    })
    .filter(path => path.length >= ROUTE_MIN);
