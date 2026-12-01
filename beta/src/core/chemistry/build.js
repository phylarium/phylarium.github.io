// Building atoms (the lab's Chemistry page): protons and neutrons go into the nucleus, electrons onto the shells.
// When the counts make a real atom (as many electrons as protons, and its usual number of neutrons), that atom is
// found. Only the light atoms are built this way (data/atoms.yaml `neutrons`). Pure: data in, data out.

/** @typedef {{ p: number, n: number, e: number }} Build */
/** @typedef {'p' | 'n' | 'e'} Part */
/** @typedef {{ id: string, z: number, neutrons: number }} Buildable */

/** Nothing in it yet. */
export const EMPTY = Object.freeze({ p: 0, n: 0, e: 0 });
/** The most of each part an atom being built holds: enough for neon, the last atom built here. */
export const MOST = Object.freeze({ p: 10, n: 12, e: 10 });
/** How many electrons each shell holds, from the inside out (the first two shells are all a light atom needs). */
const SHELL = Object.freeze([2, 8]);

/**
 * The build with one more part, or the same build when that part is full.
 * @param {Readonly<Build>} build
 * @param {Part} part
 * @returns {Readonly<Build>}
 */
export const withPart = (build, part) => (build[part] >= MOST[part] ? build : { ...build, [part]: build[part] + 1 });

/**
 * The atom a build makes, if it makes one of those that can be built.
 * @param {Readonly<Build>} build
 * @param {readonly Buildable[]} table
 * @returns {Buildable | undefined}
 */
export const atomOf = (build, table) =>
  table.find(a => a.z === build.p && build.e === build.p && build.n === a.neutrons);

/**
 * The electrons on each shell, filled from the inside.
 * @param {number} electrons
 * @returns {number[]}
 */
export const shells = electrons =>
  SHELL.map((room, k) => Math.max(0, Math.min(room, electrons - SHELL.slice(0, k).reduce((s, r) => s + r, 0)))).filter(
    n => n > 0,
  );

/**
 * The atoms that can be built, from the atoms of data/atoms.yaml (those with `neutrons`), with their number.
 * @param {readonly { id: string, neutrons?: number }[]} atoms
 * @param {readonly string[]} symbols every element's symbol, in order of atomic number
 * @returns {Buildable[]}
 */
export const buildable = (atoms, symbols) =>
  atoms.flatMap(a =>
    a.neutrons === undefined ? [] : [{ id: a.id, z: symbols.indexOf(a.id) + 1, neutrons: a.neutrons }],
  );
