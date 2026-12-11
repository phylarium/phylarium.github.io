'use strict';

// The dots and badges on the book's buttons. A dot says a subject holds more than the player has seen; a green
// badge says something in it can be developed now (or an ultra's puzzle played). Each button shows once there is
// something behind it.

/** How much one section holds: atoms, cards of a collection, signs, planets, species, or cards on a page. */
const sectionSize = (/** @type {string} */ sec) => {
  const s = /** @type {any} */ (state),
    collection = COLLECTION_BY_SECTION[sec];
  if (sec === 'elements') return s.atoms.length;
  if (collection) return (s.found[collection.id] || []).length;
  /** @type {Record<string, () => number>} */
  const sizes = {
    signs: () => s.signs.length,
    planets: () => s.planets.length,
    life: () => SPECIES.filter(known).length,
    world: () => 0,
  };
  return (sizes[sec] ?? (() => tabEntries(sec).length))();
};

/** How much a subject holds. When it grows past what the player has seen, its button gets a dot. */
const subjectSize = (/** @type {string} */ cat) =>
  visibleSections(cat).reduce((/** @type {number} */ n, /** @type {string} */ sec) => n + sectionSize(sec), 0);

/** A card whose conditions hold now (even while other cards are being developed). */
const researchable = (/** @type {any} */ u) =>
  !u.auto && !u.disaster && !has(u.id) && researchVisible(u) && (u.needs || []).every(needMet);
/** The sections with such a card, found once per update for every subject. */
const readySections = () => new Set(RESEARCH.filter(researchable).map(sectionOf));
const subjectReady = (/** @type {string} */ cat, ready = readySections()) =>
  visibleSections(cat).some((/** @type {string} */ sec) => ready.has(sec));

/** The book button's dot and badge, the lab's badge, and which buttons show at all. */
const updateDots = () => {
  const ready = readySections(),
    size = subjectSize('book'),
    seen = /** @type {any} */ (state).bookSeen;
  // oxlint-disable-next-line fp/no-mutation -- the saved count of what the player has seen in the open book
  if (bookOpen && currentCat === 'book') seen.book = size;
  $('#book-btn .dot').classList.toggle('hidden', size <= (seen.book || 0));
  $('#book-btn .ready-badge')?.classList.toggle('hidden', !subjectReady('book', ready));
  $('#computer-btn').classList.toggle('none', visibleSections('climate').length === 0);
  $('#lab-btn').classList.toggle('none', visibleSections('lab').length === 0);
  $('#lab-btn .ready-badge').classList.toggle('hidden', !subjectReady('lab', ready));
};
