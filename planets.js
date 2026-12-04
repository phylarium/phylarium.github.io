'use strict';

// The other planets (data/planets.yaml), the old scripts' side. The rules are in src/core/planets (CORE.planets).
// A planet is a world of its own: an entry in the worlds list that names its `planet` and its `home` (the world
// whose card opened it), and a save like any world. The worlds of one home are a system; a bar on screen switches
// between them. Only the world on screen runs: the others catch up the time they were away when they are opened
// again (load in game.js). Loads before game.js; everything here runs once the game has started.

/** The planet this world's save names (none on Earth). @returns {string | undefined} */
const planetId = () => /** @type {{ planet?: string }} */ (state).planet;
/** This world's planet (Earth when it names none). */
const planetHere = () => CORE.planets.of(planetId());
/** Whether a card belongs to this world's planet: Earth's cards name none. @param {{ planet?: string }} u */
const onPlanet = u => CORE.planets.onPlanet(u, planetId());
/**
 * Whether a section of the book belongs on this planet: one that holds cards belongs to their planet; one without
 * (the computer's screens, the collections) is on every planet.
 * @param {string} tab
 */
const sectionHere = tab => {
  const of = SECTION_PLANET[tab];
  return !of || of === (planetId() ?? 'earth');
};
/** The planet of each section that holds cards, worked out once. @type {Readonly<Record<string, string>>} */
const SECTION_PLANET = Object.fromEntries(
  CONTENT.research.filter(r => r['tab']).map(r => [r['tab'], r['planet'] ?? 'earth']),
);
/** Sunlight on this planet, a share of Earth's. */
const planetLight = () => planetHere()?.light ?? 1;
/** Whether comets fill this planet's basins with seas (the Moon stays dry). */
const planetWet = () => !planetHere()?.dry;
/** On another planet, the people its homes and food carry (humans.js); none on Earth, where food decides. */
const planetHabitat = () => (planetId() ? CORE.planets.habitat(planetHere()?.people ?? 0, owned) : 0);

/** The worlds of the start menu: a planet shows in its home world. */
const homeWorlds = () => readWorlds().filter(o => !o.home);
/** Whether a card's section is in a chapter reached (game.js). @param {{ tab?: string }} u */
const tabOk = u => tabReached(u.tab);
/** This world's entry in the worlds list. */
const worldEntry = () => readWorlds().find(o => o.id === worldId);
/** This world's name, as the player gave it. */
const worldName = () => worldEntry()?.name;
/**
 * The state of a world as it opens: a new world (no map yet) whose entry names a planet starts there.
 * @template {{ map: unknown }} S
 * @param {S} s
 * @returns {S}
 */
const planetStart = s => (s.map || !worldId ? s : CORE.planets.arrive(s, CORE.planets.of(worldEntry()?.planet)));

/** The worlds of this world's system: its home and every world that home has opened, home first. */
const systemWorlds = () => {
  const list = readWorlds(),
    home = worldEntry()?.home ?? worldId;
  return list.filter(o => o.id === home || (!!home && o.home === home));
};
/**
 * The cards known on the other worlds of the system, read from their saves once: they do not change while this
 * world runs.
 * @returns {ReadonlySet<string>}
 */
const otherKnown = (() => {
  /** @type {ReadonlySet<string> | null} */
  // oxlint-disable-next-line fp/no-let -- read once, the first time it is asked, after the worlds have loaded
  let known = null;
  const read = () =>
    new Set(
      systemWorlds()
        .filter(o => o.id !== worldId)
        .flatMap(o => {
          try {
            return JSON.parse(store.get(`${CHANNEL_SAVE_KEY}-w-${o.id}`) ?? '{}').upgrades ?? [];
          } catch {
            return [];
          }
        }),
    );
  return () => (known ??= read());
})();
/** What the planets of the system lend this one: faster development, stronger air cards (CORE.planets.lent). */
const planetsLent = () => CORE.planets.lent((/** @type {string} */ id) => owned.has(id) || otherKnown().has(id));

/**
 * A ground color on this planet, as [r, g, b] (scene.js): its own from planets.yaml, else Earth's.
 * @param {string} cover rock, bare, mountain, basalt or sand
 * @param {number[]} earth
 */
const planetGround = (cover, earth) => {
  const own = planetHere()?.look[cover];
  const n = own ? parseInt(own.slice(1), 16) : -1;
  return n < 0 ? earth : [n >> 16, (n >> 8) & 255, n & 255];
};

/**
 * Opens a planet, the moment a card on a home world opens it (an effect, src/core/cards/planets.js): a new world for
 * it in the worlds list, unless the system has it already. Its save is made when it is first opened.
 * @param {string} id
 */
function openPlanet(id) {
  const p = CORE.planets.of(id);
  if (!worldId || planetId() || !p || p.id !== id || systemWorlds().some(o => o.planet === id)) return;
  // oxlint-disable-next-line fp/no-nondeterminism -- when the world was made, for the start menu
  const now = Date.now();
  writeWorlds([
    ...readWorlds(),
    { id: newWorldId(), name: p.name, planet: id, home: worldId, created: now, played: now, summary: '' },
  ]);
  renderPlanetBar();
}

/** The switch between the planets of the system, once there is more than one: a button each, this one marked. */
function renderPlanetBar() {
  const worlds = systemWorlds(),
    bar = document.getElementById('planet-bar') ?? makePlanetBar();
  const key = worlds.map(o => o.id).join();
  if (bar.dataset['key'] === key) return;
  // oxlint-disable-next-line fp/no-mutation -- the DOM: remembers what the bar shows, so it is built once
  bar.dataset['key'] = key;
  bar.classList.toggle('hidden', worlds.length < 2);
  // oxlint-disable-next-line fp/no-mutation -- the DOM, rebuilt when the system changes
  bar.innerHTML = worlds
    .map(o => {
      const p = CORE.planets.of(o.planet);
      const here = o.id === worldId ? ' here' : '';
      return `<button type="button" class="planet${here}" data-world="${o.id}" aria-label="${p?.name ?? ''}"><img src="${Sprites.icon(p?.icon ?? 'planetEarth')}" alt=""><span>${p?.name ?? ''}</span></button>`;
    })
    .join('');
}
function makePlanetBar() {
  const bar = document.createElement('nav');
  // oxlint-disable-next-line fp/no-mutation -- the DOM, built once
  bar.id = 'planet-bar';
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once
  bar.classList.add('hidden');
  bar.addEventListener('click', e => {
    const id = /** @type {HTMLElement} */ (e.target).closest('button')?.dataset['world'];
    if (!id || id === worldId) return;
    save();
    openWorld(id);
  });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once
  document.body.appendChild(bar);
  return bar;
}

// The bar, kept in step with the worlds list (another tab may change it); it is rebuilt only when that changes.
setInterval(() => typeof state === 'object' && worldId && renderPlanetBar(), 2000);
