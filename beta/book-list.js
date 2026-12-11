'use strict';

// A page's list of cards in the book: what is found on it, what can be developed now, what is found by doing
// something in the world, and the next step past those, a padlock and ???. A disaster is never developed: it
// stays a padlock until it strikes. The list is rebuilt only when which
// cards it holds changes; otherwise only their words are updated.

/** @typedef {'researched' | 'research' | 'discover' | 'locked'} CardKind */
/** @typedef {{ kind: CardKind, item: any, next?: boolean, li?: HTMLElement }} CardEntry */

/** Each tab's list as it was last built, so it is rebuilt only when that changes. @type {Record<string, string>} */
const tabKeys = {};

// The next step, a padlock and ???: one step past what can be started (all it requires is done or open). A card
// held back by anything else (an event, a story, a chapter) stays hidden, so an ultra shows only after its disaster.
const researchNext = (/** @type {any} */ u) =>
  !u.auto &&
  !has(u.id) &&
  !researchVisible(u) &&
  tabReached(u.tab) &&
  chainOpen({ ...u, requires: [] }) &&
  cardReached(u) &&
  (u.requires || []).every((/** @type {string} */ id) => has(id) || researchVisible(RESEARCH_BY_ID[id]));

/** The cards on a page, in order: found, open now (or found by doing, `auto`), then the next step. */
const tabEntries = (/** @type {string} */ tab) => {
  const here = RESEARCH.filter((/** @type {any} */ u) => u.tab === tab);
  return /** @type {CardEntry[]} */ ([
    ...here
      .filter((/** @type {any} */ u) => has(u.id))
      .map((/** @type {any} */ item) => ({ kind: 'researched', item })),
    ...here
      .filter((/** @type {any} */ u) => !has(u.id) && !u.invisible && researchVisible(u))
      .map((/** @type {any} */ item) => ({
        kind: item.disaster ? 'locked' : item.auto ? 'discover' : 'research',
        item,
      })),
    ...here.filter(researchNext).map((/** @type {any} */ item) => ({ kind: 'locked', item, next: true })),
  ]);
};

/** A card's name in the book, its title first when it has one: "Water H₂O". */
const bookName = (/** @type {any} */ u) => (u.title ? `${u.title} ${u.name}` : u.name);

/** A card's marks for its kind: an ultra and a disaster card look different. */
const marks = (/** @type {any} */ item) => `${item.ultra ? ' ultra' : ''}${item.disaster ? ' disaster' : ''}`;

/** What a card in the list shows now: its class, name, verb, the line under the name, and its progress. */
const cardLook = (/** @type {CardEntry} */ e) => {
  const { item } = e;
  if (e.kind === 'researched') return { cls: `item researched${marks(item)}`, name: bookName(item) };
  if (e.kind === 'locked')
    return {
      cls: `item locked${marks(item)}`,
      name: '???',
      verb: item.disaster ? '' : 'Develop',
      meta: requiresText(item),
    };
  if (e.kind === 'discover') return { cls: 'item discover', name: bookName(item), verb: 'Discover' };
  const running = researchingNow(item.id),
    ready = item.puzzle ? puzzleReady(item) : canResearch(item);
  return {
    cls: `item${ready ? ' affordable' : ''}${marks(item)}`,
    name: bookName(item),
    verb: running ? '' : 'Develop',
    meta: running ? '' : needsText(item),
    done: running ? pct(running.done) : '',
  };
};

/** Writes a card's look into its list item. @param {HTMLElement} li @param {ReturnType<typeof cardLook>} look */
const paintCard = (li, look) => {
  const part = (/** @type {string} */ name) => li.querySelector(`.${name}`);
  li.setAttribute('class', look.cls);
  part('name')?.replaceChildren(look.name);
  part('verb')?.replaceChildren(look.verb ?? '');
  part('meta')?.replaceChildren(look.meta ?? '');
  part('cost')?.replaceChildren(look.done ?? '');
  if (look.done)
    part('meta')?.insertAdjacentHTML('afterbegin', `<div class="meter"><i style="width:${look.done}"></i></div>`);
};

/** A new list item for a card; one that can be developed is tapped to start it. */
const cardItem = (/** @type {CardEntry} */ e) => {
  const li = document.createElement('li');
  li.setAttribute('class', 'item');
  li.insertAdjacentHTML(
    'afterbegin',
    `<div class="icon">${spriteImg(e.kind === 'locked' ? 'lock' : e.item.icon)}</div>
    <div class="info"><div class="name"></div><div class="desc"></div><div class="meta"></div></div>
    <div class="side"><div class="count"></div><div class="cost"></div><div class="verb"></div></div>`,
  );
  if (e.kind === 'research') li.addEventListener('click', () => choose(e));
  return li;
};

/** Updates the words on a page's cards. @param {string} _tab @param {any} root */
const updateTab = (_tab, root) =>
  (root._entries ?? []).map((/** @type {CardEntry} */ e) => e.li && paintCard(e.li, cardLook(e)));

/** Draws a page's list, rebuilding it when the cards on it changed (or `force`). */
const renderTab = (/** @type {string} */ tab, force = false) => {
  const root = /** @type {any} */ (document.getElementById(tab));
  if (!root || tab === 'world' || tab === 'life') return;
  const entries = tabEntries(tab);
  const key = `${state.happened.length}|${has('volcano')}|${has('magnet')}|${state.eruptions > 0}|${state.spinLocked}|${entries.map(e => e.kind + e.item.id).join()}`;
  if (force || tabKeys[tab] !== key) {
    const shown = entries.map(e => ({ ...e, li: cardItem(e) })),
      list = document.createElement('ul');
    list.setAttribute('class', 'list');
    list.replaceChildren(...shown.map(e => e.li));
    root.replaceChildren(list);
    // oxlint-disable-next-line fp/no-mutation -- the cache of what each tab was built from, one entry per tab
    tabKeys[tab] = key;
    // oxlint-disable-next-line fp/no-mutation -- the built cards kept on the page, read by the updates and add-ons
    root._entries = shown;
  }
  updateTab(tab, root);
};

/** A tap on a card that can be developed: start it, or open its puzzle (an ultra's). */
const choose = (/** @type {CardEntry} */ e) => {
  const { item } = e;
  if (e.kind !== 'research') return;
  if (item.puzzle) return void (puzzleReady(item) && openPuzzle(item));
  if (!canResearch(item)) return;
  // oxlint-disable-next-line fp/no-mutating-methods -- the saved list of cards being developed, shared with the game
  state.researching.push({ id: item.id, done: 0 });
  buzz(10);
  recalc();
  renderCategory();
};
