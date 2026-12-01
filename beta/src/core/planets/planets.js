// The planets beyond Earth (data/planets.yaml): what a world on one starts with, which cards are its own, how many
// people it carries, and what the planets of one system lend each other. Pure: data in, data out.

/** @typedef {import('../../content/planets.js').Planet} Planet */

/** Every color of the spectrum: people who came from Earth see them all. */
const COLORS = Object.freeze(['red', 'orange', 'yellow', 'green', 'blue', 'violet']);
/**
 * What a world on any planet but Earth starts with: the opening over, the sun lit, the planet turning with its
 * ground cool, no moon of its own in the sky, and the cards of the opening (the stars, the sun) already known.
 */
const ARRIVED = Object.freeze({
  bang: 1,
  banged: true,
  opened: true,
  ignition: 1,
  spin: 1,
  spinLocked: true,
  crust: 1,
  moonBorn: false,
  sunAge: 4.6,
  clock: 9,
  happened: Object.freeze(['sunlit']),
  upgrades: Object.freeze(['starlight', 'sunshown']),
});

/**
 * How many more people each card of a planet lets it carry: homes, air, water, food. Open Sky (Mars) lets people
 * out of the domes.
 */
const HABITAT = Object.freeze({
  lunarhab: 2,
  lunarice: 1.5,
  lunaroxygen: 1.5,
  regolithbricks: 1.5,
  lavatubes: 2,
  lunarfarm: 3,
  mooncity: 4,
  marsdomes: 2,
  marsice: 1.5,
  moxie: 1.5,
  marsbricks: 1.5,
  marsgreenhouse: 3,
  marsshelters: 2,
  opensky: 100,
});

/**
 * The planet with this id; Earth when there is none.
 * @param {readonly Planet[]} planets
 * @param {string | null | undefined} id
 * @returns {Planet | undefined}
 */
export const planetOf = (planets, id) => planets.find(one => one.id === (id ?? 'earth')) ?? planets[0];

/**
 * A new world's saved state on `planet`: on Earth the state as it is.
 * @template {Readonly<{ found?: Readonly<Record<string, readonly string[]>> }>} S
 * @param {S} state
 * @param {Planet | undefined} planet
 */
export const arrive = (state, planet) =>
  !planet || planet.id === 'earth'
    ? state
    : {
        ...state,
        ...ARRIVED,
        // New arrays: the game adds to these as it plays.
        happened: [...ARRIVED.happened],
        upgrades: [...ARRIVED.upgrades],
        found: { ...state.found, colors: [...COLORS] },
        people: planet.people,
        ...planet.start,
        planet: planet.id,
      };

/**
 * Whether a card belongs to the planet. Earth's cards name no planet.
 * @param {Readonly<{ planet?: string | undefined }>} card
 * @param {string | null | undefined} planetId
 */
export const onPlanet = (card, planetId) => (card.planet ?? 'earth') === (planetId ?? 'earth');

/**
 * The planets the cards known on a world have opened, in the order of the file; planned ones stay closed.
 * @param {readonly Planet[]} planets
 * @param {ReadonlySet<string>} known
 */
export const openedBy = (planets, known) => planets.filter(one => !one.hidden && !!one.opens && known.has(one.opens));

/**
 * How many people the planet's homes, air and food carry: its crew, more with each card that houses or feeds them.
 * @param {number} crew
 * @param {ReadonlySet<string>} known
 */
export const habitat = (crew, known) =>
  Object.entries(HABITAT).reduce((n, [id, k]) => (known.has(id) ? n * k : n), crew);

/**
 * What the planets of a system lend each other, from the cards known on any of them: Helium-3, mined on the Moon,
 * powers development everywhere; the Mass Driver throws the Moon's ice and rock to Mars, doubling its air cards.
 * @param {(id: string) => boolean} known whether a card is known on any planet of the system
 */
export const lent = known => Object.freeze({ develop: known('helium3') ? 1.25 : 1, air: known('massdriver') ? 2 : 1 });
