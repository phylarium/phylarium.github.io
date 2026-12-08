// People: how many humans live on the planet, as one number beside their species' share. The planet holds as many
// as the least of three allows: the food (the hunt, the gathering and later the fields), the homes (economy.js) and
// their health (diseases.js); the people grow towards that (logistic growth) or shrink back to it. Pure: the world comes in as plain numbers, a new count goes out.

import { factor, housed } from './economy.js';

/** How many the first band of Homo erectus can grow to, and Homo sapiens, before any card. */
const BASE = Object.freeze({ erectus: 1e5, sapiens: 1e6 });
/** The most people the planet carries, whatever the cards. */
const MOST = 1e10;
/** How much more food each level of huts in the village brings. */
const HUT_FOOD = 0.05;
/** Growth per second while there is room: ten times as many in about four minutes. */
export const PEOPLE_RATE = 0.01;
/** The band that starts it, once there is food for it. */
export const PEOPLE_SEED = 1000;

/**
 * The world as people see it.
 * @typedef {object} PeopleView
 * @property {number} erectus share of a full population of Homo erectus (0..1)
 * @property {number} sapiens the same for Homo sapiens
 * @property {ReadonlySet<string>} known the cards developed
 * @property {number} grazers share of a full population of grazing mammals, the hunt's prey (0..1)
 * @property {number} green share of the land that is green, what gathering lives on (0..1)
 * @property {number} [huts] the level of the village's huts (village.js): each feeds a few more
 * @property {number} [habitat] on another planet, the people its homes and food carry (src/core/planets)
 * @property {import('./economy.js').PeopleRules} rules the numbers of data/people.yaml
 * @property {number} [cities] the cities people have built (economy.js); without it, homes do not hold people back
 * @property {number} [health] the most people their health allows (diseases.js)
 */

/**
 * How many people the planet can feed now.
 * @param {PeopleView} view
 */
export const fed = view => {
  const base = Math.max(BASE.erectus * view.erectus, BASE.sapiens * view.sapiens),
    hunt = view.known.has('hunting') ? 1 + 0.5 * view.grazers : 1,
    gather = view.known.has('gathering') ? 1 + 0.5 * view.green : 1;
  return base * factor(view.rules.food, view.known) * hunt * gather * (1 + HUT_FOOD * (view.huts ?? 0));
};

/**
 * How many people the planet holds now: as many as it feeds, houses and keeps in health.
 * @param {PeopleView} view
 */
export const carrying = view => {
  const food = fed(view),
    homes = view.cities === undefined || food < 1 ? Infinity : housed(view.cities, view.rules, view.known);
  return Math.min(MOST, Math.max(Math.min(food, homes, view.health ?? Infinity), view.habitat ?? 0));
};

/**
 * People after dt seconds: towards what the planet carries, never past it; none where it carries none.
 * @param {number} people
 * @param {number} carry
 * @param {number} dt
 */
export const peopleStep = (people, carry, dt) => {
  if (carry < 1) return 0;
  const now = people > 0 ? people : Math.min(carry, PEOPLE_SEED),
    next = now + PEOPLE_RATE * now * (1 - now / carry) * dt;
  return Math.min(Math.max(next, Math.min(now, carry)), Math.max(now, carry));
};

/** The share of the green land farmed at most, the people that farm it all, and of the farmland the share in towns. */
const FARM = Object.freeze({ most: 0.4, people: 3e9, towns: 0.15 });

/**
 * Fields and towns on the map: from Farming on, a share of the green land grows into fields as people grow; from
 * Villages on, the share of the fields nearest the water is towns. Rounded, so the map changes in steps.
 * @param {number} people
 * @param {ReadonlySet<string>} known
 */
export const settlement = (people, known) => ({
  settled: known.has('farming') ? Math.round(100 * Math.min(FARM.most, (FARM.most * people) / FARM.people)) / 100 : 0,
  towns: known.has('villages') ? FARM.towns : 0,
});

/** The climate zones of the land, which fields and towns take from wild life. */
const LAND_ZONES = new Set(['cold', 'wet', 'moist', 'dry', 'fresh']);
/**
 * The zones' shares of the land as wild species have them: less by the share people farm.
 * @param {Readonly<Record<string, number>>} shares
 * @param {number} farmed share of the land that is fields and towns
 */
export const wildShares = (shares, farmed) =>
  Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, LAND_ZONES.has(k) ? v * (1 - farmed) : v]));
