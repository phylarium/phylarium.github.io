// What the cards of the other planets do as time passes and the moment they are developed (data/planets.yaml,
// research.yaml). The cards of Mars thicken its air, bring water and seed life; their numbers beyond these (the
// mirrors' sun, the dark dust, the gene bank) are plain fields in research.yaml. Merged into CARD_BEHAVIOUR.

/** @typedef {import('./behaviour.js').CardBehaviour} CardBehaviour */

/** Per second: frozen carbon dioxide out of the polar caps, air from them, and air shipped in as nitrogen. */
const RATE = Object.freeze({ co2: 20, poles: 0.0002, nitrogen: 0.002, o2: 0.01 });
/** A full soup (SOUP_FULL in game.js): the event `life`. */
const SOUP_FULL = 100;
/** The most air the poles give (bar), and the most oxygen the algae make (percent, today's Earth). */
const MOST = Object.freeze({ poles: 0.1, air: 1, o2: 21 });

/** @type {Readonly<Record<string, CardBehaviour>>} */
export const PLANET_BEHAVIOUR = {
  // The cards on Earth that open another planet (`opens` in data/planets.yaml): the moment one is developed.
  moonbase: { climax: () => [{ kind: 'planet', id: 'moon' }] },
  marsbase: { climax: () => [{ kind: 'planet', id: 'mars' }] },
  // The caps thaw: their carbon dioxide into the air, and a thin air with it.
  marspoles: {
    tick: (view, dt) => {
      const out = Math.min(view.co2Ice, RATE.co2 * view.airHelp * dt);
      const pressure = Math.max(view.pressure, Math.min(MOST.poles, view.pressure + RATE.poles * view.airHelp * dt));
      return { co2Ice: view.co2Ice - out, co2: view.co2 + out, pressure };
    },
  },
  // Steered comets bring water: the basins fill (frozen until the thaw).
  marscomets: { climax: view => [{ kind: 'patch', fields: { comets: Math.max(1, view.comets) } }] },
  // Nitrogen shipped in builds up a real air.
  marsnitrogen: {
    tick: (view, dt) => ({
      pressure: Math.max(view.pressure, Math.min(MOST.air, view.pressure + RATE.nitrogen * view.airHelp * dt)),
    }),
  },
  // The first life of Mars: a little in its water, and the soup full, so the tree of life opens and evolution goes
  // on from there as it did on Earth (the event `life`).
  marsmicrobes: {
    climax: view => [
      {
        kind: 'patch',
        fields: {
          strikes: Math.max(1, view.strikes), // the events come in order: storms, then life
          soup: SOUP_FULL,
          species: { ...view.species, cell: view.species['cell'] ?? 0.02 },
        },
      },
    ],
  },
  // Algae breathe oxygen into the air.
  marsalgae: { tick: (view, dt) => ({ o2: Math.max(view.o2, Math.min(MOST.o2, view.o2 + RATE.o2 * dt)) }) },
};
