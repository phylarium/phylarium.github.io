// Whether everything in a tree of unlocks can be reached. Each thing that can become true in the game (a card
// developed, an event, a minigame won, a species alive) is a fact with a rule: the ways it can come about, each a
// list of facts that must be true first. A fact with no rule, or whose every way waits on itself, is never
// reached: the tree is locked there.

/** @typedef {Readonly<Record<string, readonly (readonly string[])[]>>} Rules a fact's ways, each a list of facts */

/** @type {(rules: Rules, known: ReadonlySet<string>) => ReadonlySet<string>} */
const grow = (rules, known) => {
  const more = Object.keys(rules).filter(
    fact => !known.has(fact) && (rules[fact] ?? []).some(way => way.every(need => known.has(need))),
  );
  return more.length === 0 ? known : grow(rules, new Set([...known, ...more]));
};

/**
 * Every fact that can come about, starting from nothing.
 * @param {Rules} rules
 * @returns {ReadonlySet<string>}
 */
export const reachable = rules => grow(rules, new Set());

/**
 * Takes away, again and again, the locked facts that no other locked fact waits on. What is left is the rings of
 * facts waiting on each other, and what those rings wait on.
 * @type {(left: readonly string[], waitsOf: (fact: string) => readonly string[]) => readonly string[]}
 */
const rings = (left, waitsOf) => {
  const waitedOn = new Set(left.flatMap(waitsOf));
  const kept = left.filter(fact => waitedOn.has(fact));
  return kept.length === left.length ? left : rings(kept, waitsOf);
};

/**
 * The facts that can never come about, each with what it waits for (of its first way). `root` marks where a lock
 * starts: a fact waiting on something that has no rule at all, or one in a ring of facts waiting on each other.
 * @param {Rules} rules
 * @returns {{ fact: string, waits: readonly string[], root: boolean }[]}
 */
export const locked = rules => {
  const reached = reachable(rules);
  const stuck = Object.keys(rules).filter(fact => !reached.has(fact));
  const waitsOf = (/** @type {string} */ fact) => (rules[fact]?.[0] ?? []).filter(need => !reached.has(need));
  const inRing = new Set(rings(stuck, waitsOf));
  return stuck.map(fact => ({
    fact,
    waits: waitsOf(fact),
    root: inRing.has(fact) || waitsOf(fact).some(need => rules[need] === undefined),
  }));
};
