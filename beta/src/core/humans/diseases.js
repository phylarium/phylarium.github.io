// Diseases of people: a disease appears by itself once people are many enough (research.yaml `disease`, a card
// found by itself). Until its cure is developed, people cannot grow past the number it appeared at, and it strikes
// again and again, each time taking its toll. Pure: the diseases and the cards come in, numbers go out.

/** A disease: its card, the people it appears at and holds them to, the card that beats it, and the share an outbreak kills. */
/** @typedef {{ id: string, cap: number, cure: string, toll: number }} Disease */

/** The diseases about: found and not beaten. @param {readonly Disease[]} diseases @param {ReadonlySet<string>} known */
export const rife = (diseases, known) => diseases.filter(d => known.has(d.id) && !known.has(d.cure));

/** The most people their health allows: the least any disease about holds them to. @param {readonly Disease[]} about */
export const healthy = about => Math.min(Infinity, ...about.map(d => d.cap));

/**
 * The outbreaks at a time of play: each disease about strikes when it is due (at once when new) and is due again
 * `every` seconds on. Gives the people left, when each is due next, and the diseases that struck.
 * @param {{ people: number, due: Readonly<Record<string, number>> }} now @param {readonly Disease[]} about
 * @param {{ time: number, every: number }} clock
 */
export const outbreaks = (now, about, clock) => {
  const struck = about.filter(d => (now.due[d.id] ?? 0) <= clock.time);
  return {
    people: struck.reduce((n, d) => n * (1 - d.toll), now.people),
    due: Object.fromEntries(
      about.map(d => [d.id, struck.includes(d) ? clock.time + clock.every : (now.due[d.id] ?? 0)]),
    ),
    struck,
  };
};
