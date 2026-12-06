// Landmarks: what people build on the planet once its card is developed (research.yaml `builds`): a camp, a
// village, a town, a harbor, a factory, a spaceport. Each takes a while to build and then stands for good; the
// cards after it wait for it to stand (the `built` need), so the human era moves at the pace of what is seen
// being built. Pure: the landmarks come in as plain data, new ones go out.

/** A landmark: the card that builds it, the map texel it stands on, and how far it is built (0..1). */
/** @typedef {{ id: string, u: number, v: number, done: number }} Landmark */
/** A place a landmark could stand: its texel and how good the land is (about -2 to 2). @typedef {{ u: number, v: number, worth: number }} Site */

/** Seconds people take to build one. */
export const BUILD_S = 60;
/** How far apart landmarks try to stand, in texels: past this, only the land decides. */
const APART = 24;

/** Whether the landmark of a card stands. @param {readonly Landmark[]} list @param {string} id */
export const built = (list, id) => list.some(l => l.id === id && l.done >= 1);

/** The cards whose landmark is not begun yet, of those developed. @param {readonly Landmark[]} list @param {readonly string[]} cards @param {ReadonlySet<string>} known */
export const toBegin = (list, cards, known) => cards.filter(id => known.has(id) && !list.some(l => l.id === id));

/** Texels between two spots on a map that wraps round at `wrap`. @param {{ u: number, v: number }} a @param {{ u: number, v: number }} b @param {number} wrap */
export const apart = (a, b, wrap) => {
  const du = Math.abs(a.u - b.u);
  return Math.hypot(Math.min(du, wrap - du), a.v - b.v);
};

/**
 * Where the next landmark goes: the site with the best land that is away from what stands (being APART or more
 * counts as much as the best land does). Null when there is no site.
 * @param {readonly Site[]} sites @param {readonly { u: number, v: number }[]} taken @param {number} wrap
 * @returns {Site | null}
 */
export const pickSite = (sites, taken, wrap) => {
  const score = (/** @type {Site} */ s) => 2 * Math.min(1, ...taken.map(t => apart(s, t, wrap) / APART)) + s.worth;
  return sites.reduce((/** @type {Site | null} */ best, s) => (!best || score(s) > score(best) ? s : best), null);
};

/**
 * The landmarks after dt seconds: those not finished are built on, all at once, while there are people to build.
 * @param {readonly Landmark[]} list @param {number} dt @param {number} people
 * @returns {Landmark[]}
 */
export const buildOn = (list, dt, people) =>
  list.map(l => (l.done >= 1 || people < 1 ? l : { ...l, done: Math.min(1, l.done + dt / BUILD_S) }));

/** The landmarks finished between two moments. @param {readonly Landmark[]} before @param {readonly Landmark[]} after */
export const finished = (before, after) => after.filter(l => l.done >= 1 && !built(before, l.id));

/** Every landmark of the cards developed, standing at once, each on its site (a world from before landmarks). */
export const allBuilt = (/** @type {readonly Landmark[]} */ list) => list.map(l => ({ ...l, done: 1 }));
