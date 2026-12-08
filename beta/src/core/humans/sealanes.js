// Sea lanes: the ways ships take over the water of the map. A settlement near the sea has a port, the sea texel
// nearest to it; a lane runs over the water from each port to the nearest port before it, round the land; and a
// fishing boat's short lane runs from a port to water near by. Ships sail a lane to its end and back. Pure: the
// settlements and what is sea come in, the lanes go out as texels of the map (v * w + u).
import { apart } from './landmarks.js';

/** The map's size in texels; it wraps round sideways. @typedef {{ w: number, h: number }} Size */
/** Whether a texel of the map is open water. @typedef {(i: number) => boolean} Sea */
/** @typedef {{ u: number, v: number }} Spot */

/** How far from a settlement its port may lie, and how far out its boats fish, in texels. */
const PORT_REACH = 4,
  FISH_REACH = 6;
/** A lane is not shorter than this (a ship needs somewhere to go) and not longer (too far to sail). */
const LANE_MIN = 3,
  LANE_MAX = 140;

/** The steps to the texels within `reach` of one, the nearest first. @param {number} reach */
const within = reach =>
  Array.from({ length: (2 * reach + 1) ** 2 }, (_, k) => ({
    du: (k % (2 * reach + 1)) - reach,
    dv: Math.floor(k / (2 * reach + 1)) - reach,
  })).toSorted((a, b) => Math.hypot(a.du, a.dv) - Math.hypot(b.du, b.dv));
const NEAR_PORT = within(PORT_REACH),
  NEAR_FISH = within(FISH_REACH),
  BESIDE = within(1).slice(1);

/** The texel a step from a spot, or -1 past a pole. @param {Spot} at @param {{ du: number, dv: number }} o @param {Size} size */
const texel = (at, o, size) => {
  const v = at.v + o.dv;
  return v < 0 || v >= size.h ? -1 : v * size.w + ((((at.u + o.du) % size.w) + size.w) % size.w);
};
/** A texel as a spot. @param {number} i @param {Size} size @returns {Spot} */
const spot = (i, size) => ({ u: i % size.w, v: Math.floor(i / size.w) });

/** A settlement's port: the open water nearest to it, or -1 when it is inland. @param {Spot} site @param {Sea} sea @param {Size} size */
export const port = (site, sea, size) => NEAR_PORT.map(o => texel(site, o, size)).find(i => i >= 0 && sea(i)) ?? -1;

/** The texels beside one (-1 for one past a pole). @param {number} i @param {Size} size */
const beside = (i, size) => {
  const u = i % size.w,
    v = (i - u) / size.w;
  return BESIDE.map(o =>
    v + o.dv < 0 || v + o.dv >= size.h ? -1 : (v + o.dv) * size.w + ((u + o.du + size.w) % size.w),
  );
};

/** The way back from a texel to where a search began, as it was found. @param {Int32Array} back @param {number} to @returns {number[]} */
const traced = (back, to) => {
  const path = [to];
  // oxlint-disable-next-line fp/no-loops, fp/no-mutating-methods -- a walk back along the found way, one step each
  while ((back[path[0] ?? 0] ?? 0) - 1 !== path[0]) path.unshift((back[path[0] ?? 0] ?? 0) - 1);
  return path;
};
/**
 * The shortest way over open water from one texel to another, both included, or [] when there is none.
 * @param {number} from @param {number} to @param {Sea} sea @param {Size} size @returns {number[]}
 */
export const lane = (from, to, sea, size) => {
  const back = new Int32Array(size.w * size.h); // for each texel reached, the texel it was reached from, plus 1
  // oxlint-disable-next-line fp/no-mutation -- the search's own map of where each texel was reached from
  back[from] = from + 1;
  /** Reaches a texel from another, once. @param {number} j @param {number} i */
  const reach = (j, i) => {
    if (j < 0 || back[j] !== 0 || !sea(j)) return false;
    // oxlint-disable-next-line fp/no-mutation -- the same map
    back[j] = i + 1;
    return true;
  };
  /** The search, a ring of texels further each time. @param {number[]} edge @returns {number[]} */
  const search = edge =>
    !edge.length || back[to] !== 0 ? edge : search(edge.flatMap(i => beside(i, size).filter(j => reach(j, i))));
  search([from]);
  return back[to] === 0 ? [] : traced(back, to);
};

/** The ports of the settlements, one a port, in the settlements' order. @param {readonly Spot[]} sites @param {Sea} sea @param {Size} size */
const portsOf = (sites, sea, size) =>
  sites.map(s => port(s, sea, size)).filter((i, k, all) => i >= 0 && all.indexOf(i) === k);

/**
 * The lanes ships sail between the settlements by the sea: from each port to the nearest port before it.
 * @param {readonly Spot[]} sites @param {Sea} sea @param {Size} size @returns {number[][]}
 */
export const lanes = (sites, sea, size) => {
  const ports = portsOf(sites, sea, size);
  return ports
    .map((p, k) => {
      const near = ports
        .slice(0, k)
        .toSorted(
          (a, b) => apart(spot(a, size), spot(p, size), size.w) - apart(spot(b, size), spot(p, size), size.w),
        )[0];
      return near === undefined ? [] : lane(near, p, sea, size);
    })
    .filter(path => path.length >= LANE_MIN && path.length <= LANE_MAX);
};

/** A number from 0 to 1 that is always the same for n. @param {number} n */
const hash = n => (Math.imul(n + 0x9e3779b9, 2654435761) >>> 8) / 16777216;

/**
 * The short lanes of the fishing boats: `count` from each port to open water near by.
 * @param {readonly Spot[]} sites @param {Sea} sea @param {Size} size @param {number} count @returns {number[][]}
 */
export const fishing = (sites, sea, size, count) =>
  portsOf(sites, sea, size)
    .flatMap(p => {
      const water = NEAR_FISH.map(o => texel(spot(p, size), o, size)).filter(i => i >= 0 && i !== p && sea(i));
      return Array.from({ length: Math.min(count, water.length) }, (_, k) =>
        lane(p, water[Math.floor(hash(p * 7 + k) * water.length)] ?? p, sea, size),
      );
    })
    .filter(path => path.length >= LANE_MIN && path.length <= 3 * FISH_REACH);

/**
 * The ships on the texel `along` a lane of `len` texels, when ships have sailed `sailed` texels: how far past the
 * texel each is, towards the lane's next one (0 up to 1). There is one ship for every `gap` texels of the lane
 * (one at least), each sailing to the lane's end and back.
 * @param {{ along: number, len: number, gap: number }} on @param {number} sailed
 */
export const afloat = (on, sailed) => {
  const there = Math.max(1, on.len - 1),
    ships = Math.max(1, Math.round(on.len / on.gap));
  return Array.from({ length: ships }, (_, k) => (sailed + (k * 2 * there) / ships) % (2 * there))
    .map(x => (x <= there ? x : 2 * there - x))
    .filter(x => Math.floor(x) === on.along)
    .map(x => x - on.along);
};
