// The economy of people: how rich they are, how many cities that builds, how many people those cities house, and
// which age it is. With the food (people.js) and the diseases (diseases.js) this decides how many people the planet
// holds. The numbers are data/people.yaml. Pure: cards and counts come in, numbers go out.

/** A table of what cards multiply: a card's id and its factor. @typedef {Readonly<Record<string, number>>} Factors */
/** An age of people: its name and the card it begins with. @typedef {{ name: string, card: string }} Age */
/**
 * The rules of data/people.yaml.
 * @typedef {object} PeopleRules
 * @property {readonly Age[]} ages
 * @property {Factors} food
 * @property {number} band the people who live without a city
 * @property {number} home the people one city houses before any card
 * @property {Factors} homes
 * @property {number} income what one person makes before any card
 * @property {Factors} wealth
 * @property {{ first: number, each: number, most: number }} cities
 * @property {{ every: number }} outbreak
 */

/** All the factors of the cards developed, multiplied. @param {Factors} table @param {ReadonlySet<string>} known */
export const factor = (table, known) => Object.entries(table).reduce((n, [id, k]) => (known.has(id) ? n * k : n), 1);

/** The GDP: what all the people make. @param {number} people @param {PeopleRules} rules @param {ReadonlySet<string>} known */
export const gdp = (people, rules, known) => people * rules.income * factor(rules.wealth, known);

/** The cities a GDP builds: the first at `first`, one more each time it is `each` times as large. @param {number} money @param {PeopleRules['cities']} rule */
export const citiesFor = (money, rule) =>
  money < rule.first ? 0 : Math.min(rule.most, 1 + Math.floor(Math.log(money / rule.first) / Math.log(rule.each)));

/** The people so many cities house; a band's worth at least. @param {number} cities @param {PeopleRules} rules @param {ReadonlySet<string>} known */
export const housed = (cities, rules, known) => Math.max(rules.band, cities * rules.home * factor(rules.homes, known));

/** The age it is: the last whose card is developed, if any. @param {readonly Age[]} ages @param {ReadonlySet<string>} known */
export const ageOf = (ages, known) => ages.findLast(a => known.has(a.card));
