// The planets (data/planets.yaml): Earth, and the worlds people reach from it, each opened by a card.

/**
 * @typedef {object} Planet
 * @property {string} id
 * @property {string} name
 * @property {string} [opens] the card that opens it, on the planet that holds that card
 * @property {string} [icon]
 * @property {boolean} [hidden] planned, not in the game yet
 * @property {number} light sunlight, a share of Earth's
 * @property {boolean} dry no seas, whatever comets bring
 * @property {number} people the crew it starts with
 * @property {Readonly<Record<string, string>>} look ground colors by cover name
 * @property {Readonly<Record<string, number | boolean>>} start fields of the saved state it starts with
 */

/** @typedef {{ planets: readonly Partial<Planet>[] }} RawPlanets */

/**
 * Every planet with its defaults filled in. Earth comes first.
 * @param {RawPlanets | undefined} raw
 * @returns {readonly Planet[]}
 */
export const planetModel = raw =>
  (raw?.planets ?? [{ id: 'earth', name: 'Earth' }]).map(one => ({
    id: one.id ?? 'earth',
    name: one.name ?? one.id ?? 'Earth',
    ...(one.opens && { opens: one.opens }),
    ...(one.icon && { icon: one.icon }),
    ...(one.hidden && { hidden: true }),
    light: one.light ?? 1,
    dry: !!one.dry,
    people: one.people ?? 0,
    look: one.look ?? {},
    start: one.start ?? {},
  }));
