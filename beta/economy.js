'use strict';

// People's economy and health in the game: the GDP, the cities it builds, the homes those give, the diseases about
// and the ages. The rules are src/core/humans/economy.js and diseases.js (CORE.life) with the numbers of
// data/people.yaml; a disease is a card found by itself (research.yaml `disease`). humans.js lets people grow
// to what the food, the homes and their health allow. Loads before game.js, which lists PEOPLE_SERIES.

const PEOPLE_RULES = /** @type {import('./src/core/humans/economy.js').PeopleRules} */ (
  /** @type {any} */ (DATA).people
);
const ECONOMY = /** @type {typeof import('./src/app/core-people.js').ECONOMY} */ (CORE.life.economy);
const DISEASES = /** @type {typeof import('./src/app/core-people.js').DISEASES} */ (CORE.life.diseases);

/** The cards developed, as the rules read them. */
const cardsKnown = () => /** @type {ReadonlySet<string>} */ (owned);
/** What all the people make now. */
const gdpNow = () => ECONOMY.gdp(state.people, PEOPLE_RULES, cardsKnown());
/** The cities people have built. */
const citiesNow = () => state.cities ?? 0;
/** The people the cities house now. */
const housedNow = () => ECONOMY.housed(citiesNow(), PEOPLE_RULES, cardsKnown());
/** The name of the age a card begins, '' for any other card. @param {string} id */
const ageBegun = id => PEOPLE_RULES.ages.find(a => a.card === id)?.name ?? '';

/** Every disease there is (research.yaml `disease`). @returns {import('./src/core/humans/diseases.js').Disease[]} */
const diseasesAll = () => RESEARCH.filter(u => u['disease']).map(u => ({ id: u.id, ...u['disease'] }));
/** The diseases about now: found and not beaten. */
const diseasesAbout = () => DISEASES.rife(diseasesAll(), cardsKnown());
/** The most people their health allows now. */
const healthNow = () => DISEASES.healthy(diseasesAbout());

/** A disease strikes again: a splash names it. @param {{ id: string }} d */
const outbreakSplash = d =>
  queueSplash({
    kicker: 'Outbreak',
    title: RESEARCH_BY_ID[d.id]?.name ?? '',
    sub: '',
    picture: spriteImg(RESEARCH_BY_ID[d.id]?.['icon']),
  });

/** The economy moves on: the diseases about strike when due, and the GDP builds cities (humans.js). */
const economyTick = () => {
  const due = state.outbreaks ?? {},
    hit = DISEASES.outbreaks({ people: state.people, due }, diseasesAbout(), {
      time: state.time,
      every: PEOPLE_RULES.outbreak.every,
    });
  // oxlint-disable-next-line fp/no-mutating-methods -- the saved state, its one writer for these three
  Object.assign(state, {
    people: hit.people,
    outbreaks: hit.due,
    cities: Math.max(citiesNow(), ECONOMY.citiesFor(gdpNow(), PEOPLE_RULES.cities)),
  });
  hit.struck.filter(d => d.id in due).map(outbreakSplash); // a new disease has its own splash, as a new card
};

/** A number of people, in words: "50 million people" (a need of the human cards). @param {number} v */
const peopleText = v =>
  `${v >= 1e9 ? `${+(v / 1e9).toFixed(1)} billion` : v >= 1e6 ? `${+(v / 1e6).toFixed(1)} million` : fmt(v)} people`;

/** The people's numbers on the book's climate page (game.js CLIMATE). */
const PEOPLE_SERIES = [
  { id: 'people', name: 'People', now: () => state.people },
  { id: 'fed', name: 'Food for', now: () => peopleFed() },
  { id: 'housed', name: 'Homes for', now: () => housedNow() },
  { id: 'gdp', name: 'GDP', now: () => gdpNow() },
  { id: 'cities', name: 'Cities', now: () => citiesNow() },
].map(s => ({ ...s, section: 'ground', show: (/** @type {any} */ v) => fmt(v), known: () => state.people > 0 }));
