'use strict';

// Perks: a completed ultra card or collection gives one fixed perk for good (data/perks.yaml). A perk is not
// saved: it holds while its ultra is developed or its collection is full. A splash names each one as it is won,
// and the computer's Perks page lists them.

/** @typedef {{ id: string, name: string, control?: string }} PerkKind */
/** @typedef {{ from: string, perk: string }} Perk */

const PERK_DATA = /** @type {{ kinds: PerkKind[], won: Perk[] }} */ (/** @type {any} */ (DATA).perks);
const PERK_KINDS = /** @type {Record<string, PerkKind>} */ (Object.fromEntries(PERK_DATA.kinds.map(k => [k.id, k])));
const PERK_STEP = 1.1; // how much quicker one Quicker development or Quicker evolution perk makes it

/** What gives a perk, by name: the collection, the ultra card, or the star signs. (A collection can share its
 * id with the card that opens it, Fossils; no ultra does.) */
const perkFromName = (/** @type {string} */ from) =>
  from === 'signs' ? 'Star signs' : (COLLECTION_BY_ID[from] ?? RESEARCH_BY_ID[from]).name;

/** Whether what gives a perk is complete. */
const perkFromDone = (/** @type {string} */ from) =>
  from === 'signs' ? zodiacComplete() : COLLECTION_BY_ID[from] ? setDone(from) : has(from);

/** The perks won, in the order of the data. @returns {Perk[]} */
const perksWon = () => PERK_DATA.won.filter(p => perkFromDone(p.from));

/** How many perks of a kind are won. */
const perkCount = (/** @type {string} */ kind) => perksWon().filter(p => p.perk === kind).length;

/** How much quicker the perks of a kind make something: 10% each. */
const perkMult = (/** @type {string} */ kind) => PERK_STEP ** perkCount(kind);

/** The perks won that no splash has named yet. */
const perksNew = () => perksWon().filter(p => !state.perksSeen.includes(p.from));

/** Names each newly won perk in a splash, once. A world from before fixed perks keeps quiet about the ones it has. */
const perkTick = () => {
  const fresh = perksNew(),
    quiet = !!state.quietPerks;
  if (!fresh.length && !quiet) return;
  // oxlint-disable-next-line fp/no-mutation -- the save's list of perks already named, added to as they are won
  state.perksSeen = [...state.perksSeen, ...fresh.map(p => p.from)];
  // oxlint-disable-next-line fp/no-mutation -- the save's flag from the step to fixed perks, used up here
  state.quietPerks = undefined;
  if (quiet) return;
  fresh.map(p => queueSplash({ kicker: 'Perk', title: PERK_KINDS[p.perk]?.name, sub: perkFromName(p.from) }));
  recalc();
  save();
};

const perkRowHtml = (/** @type {Perk} */ p) =>
  `<div class="perk-row"><span>${PERK_KINDS[p.perk]?.name}</span><b>${perkFromName(p.from)}</b></div>`;

/** Draws the computer's Perks page: each perk won and what gave it. Redrawn only when the perks won change. */
const renderPerks = () => {
  const root = $('#perks'),
    won = perksWon(),
    key = won.map(p => p.from).join();
  if (!root || root.getAttribute('data-key') === key) return;
  root.setAttribute('data-key', key);
  root.replaceChildren();
  root.insertAdjacentHTML('afterbegin', won.map(perkRowHtml).join(''));
};
