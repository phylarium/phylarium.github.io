'use strict';

// The village in first person (incarnate.js): its huts, fire, woodcutter, spear rack and palisade standing in the
// world, its clearing and fields on the ground, its people about the fire, and building it. Near the village a
// Build button opens a bar of the buildings (village-view.js draws its cards); one picked stands as a shadow on
// the ground before the player, who walks to where it should go and puts it down. The rules are
// src/core/humans/village.js (VILLAGE) and src/core/incarnate/village.js. Loads after incarnate-world.js.

const IncBuild = (() => {
  const V = INCARNATE.village,
    ART = INCARNATE.art,
    CELL = INCARNATE.CELL,
    AHEAD = 7, // cells before the player that a building is put down
    NEAR = VILLAGE.RING + 10; // how near the fire the Build button shows
  const bar = document.createElement('div'),
    stock = document.createElement('div'),
    act = document.createElement('button'),
    back = document.createElement('button');
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(bar, { className: 'incarnate-builds hidden' });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(stock, { className: 'incarnate-stock hidden' });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(act, { className: 'incarnate-do incarnate-act hidden', type: 'button', textContent: 'Build' });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(back, { className: 'incarnate-do incarnate-back hidden', type: 'button', textContent: '✕' });

  /** What is being built: the bar open, or a building picked and its shadow on the ground. */
  const live = {
    open: false,
    picking: /** @type {VillageBuilding | null} */ (null),
    spot: /** @type {{ x: number, y: number, ok: boolean } | null} */ (null),
    ground:
      /** @type {{ from: unknown, key: string, ground: import('./src/core/incarnate/ground.js').Ground } | null} */ (
        null
      ),
  };
  /** @param {Partial<typeof live>} patch */
  // oxlint-disable-next-line fp/no-mutating-methods -- the one place the building's state changes
  const set = patch => Object.assign(live, patch);

  /** The village laid out near the player, or null without one. @param {{ x: number }} me */
  const layout = me => {
    const village = theVillage();
    return village ? V.layoutOf(village, { cell: CELL, wrap: Terrain.TEX_W * CELL, ring: VILLAGE.RING }, me.x) : null;
  };

  /** The ground with the village on it, stamped again only when the land or the village changes. */
  const groundOf = (
    /** @type {import('./src/core/incarnate/ground.js').Ground} */ g,
    /** @type {{ x: number }} */ me,
  ) => {
    const l = layout(me);
    if (!l) return g;
    const key = `${l.fx}|${JSON.stringify(l.placed)}|${l.palisade}`;
    if (live.ground?.from === g && live.ground.key === key) return live.ground.ground;
    const ground = V.stampGround(g, l);
    set({ ground: { from: g, key, ground } });
    return ground;
  };

  /** A board of the village's. @param {import('./src/adapters/incarnate/houses.js').House} h @param {number} x @param {number} y @param {import('./src/core/incarnate/ground.js').Ground} g */
  const board = (h, x, y, g) => ({
    ...ART.houseOf(h),
    x,
    y,
    z: INCARNATE.groundHeight(g, x, y) - 0.15,
    flip: false,
    fresh: false,
    key: -1,
  });
  /** The pictures a building stands as. @param {VillageBuilding} b */
  const houseFor = (b, /** @type {number} */ now) =>
    b === 'huts'
      ? 'hut'
      : b === 'firepit'
        ? Math.floor(now / 180) % 2
          ? 'fire'
          : 'fire2'
        : b === 'woodcutter' || b === 'spearmaker'
          ? b
          : null;
  const PERSON = () => incPicture(String(SPECIES_BY_ID['sapiens']?.['icon'] ?? 'sapiens'));

  /**
   * The village's boards: its buildings, its stakes, its people, and the shadow of one being put down.
   * @param {{ x: number, y: number }} me @param {import('./src/core/incarnate/ground.js').Ground} g
   * @param {{ now: number, rx: number, ry: number }} at
   */
  const boards = (me, g, at) => {
    const l = layout(me),
      village = theVillage();
    if (!l || !village || Math.hypot(me.x - l.fx, me.y - l.fy) > 140) return [];
    const built = l.placed.flatMap(p => {
        const h = houseFor(p.b, at.now);
        return h ? [{ ...board(h, l.fx + p.x, l.fy + p.y, g), lit: p.b === 'firepit' }] : [];
      }),
      stakes = V.stakesOf(l).map(s => board('stake', s.x, s.y, g)),
      pic = PERSON(),
      people = V.villagersAt(l, Math.max(3, VILLAGE.levelOf(village, 'huts')), at.now / 1000).map(p => ({
        ...board('stake', p.x, p.y, g),
        pic,
        size: pic.h * 0.2,
        flip: p.vx * at.rx + p.vy * at.ry > 0,
      })),
      h = live.picking && live.spot?.ok && Math.floor(at.now / 250) % 2 ? houseFor(live.picking, at.now) : null,
      shadow = h && live.spot ? [board(h, l.fx + live.spot.x, l.fy + live.spot.y, g)] : [];
    return [...built, ...stakes, ...people, ...shadow];
  };

  /** What the body may not walk into. @param {{ x: number, y: number }} me */
  const solids = me => {
    const l = layout(me);
    return l && Math.hypot(me.x - l.fx, me.y - l.fy) < VILLAGE.RING + 20 ? V.solidsOf(l) : [];
  };

  /** Where a building picked would go: before the player, from the fire, and whether it may. */
  const spotOf = (
    /** @type {VillageBuilding} */ b,
    /** @type {{ x: number, y: number, yaw: number }} */ me,
    /** @type {import('./src/core/incarnate/ground.js').Ground} */ g,
  ) => {
    const l = layout(me),
      village = theVillage();
    if (!l || !village) return null;
    const { fx, fy } = INCARNATE.facing(me.yaw),
      wx = me.x + fx * AHEAD,
      wy = me.y + fy * AHEAD,
      x = wx - l.fx,
      y = wy - l.fy;
    return { x, y, ok: !INCARNATE.inWater(g, wx, wy) && VILLAGE.canPlace(village, b, x, y) };
  };

  /** Whether the player is near enough the village to build it. @param {{ x: number, y: number }} me */
  const nearIt = me => {
    const l = layout(me);
    return !!l && Math.hypot(me.x - l.fx, me.y - l.fy) < NEAR;
  };
  /** The buttons and the bar, shown as the building stands. @param {boolean} near */
  const show = near => {
    const busy = live.open || !!live.picking;
    stock.classList.toggle('hidden', !near);
    act.classList.toggle('hidden', !near);
    back.classList.toggle('hidden', !near || !busy);
    bar.classList.toggle('hidden', !near || !live.open);
    // oxlint-disable-next-line fp/no-mutation -- the DOM: the button says what it does now
    act.textContent = live.picking ? 'Put down' : 'Build';
    // oxlint-disable-next-line fp/no-mutation -- the DOM: the button is lit when the spot will do
    act.disabled = !!live.picking && !live.spot?.ok;
  };
  /** What is in store, and the bar's cards. @param {Village} village */
  const fill = village => {
    const html = `${villageCost(village)} / ${VILLAGE.storeOf(village)}`,
      cards = live.open ? villageButtons(village, true) : '';
    // oxlint-disable-next-line fp/no-mutation -- the DOM, redrawn only when it changes
    if (stock.innerHTML !== html) stock.innerHTML = html;
    // oxlint-disable-next-line fp/no-mutation -- the DOM, redrawn only when it changes, so a card is not swapped under a finger
    if (live.open && bar.innerHTML !== cards) bar.innerHTML = cards;
  };
  /** The bar, the stock and the buttons as they are now: once a frame. @param {{ x: number, y: number, yaw: number }} me @param {import('./src/core/incarnate/ground.js').Ground} g */
  const update = (me, g) => {
    const village = theVillage(),
      near = !!village && nearIt(me);
    if (!near && (live.open || live.picking)) set({ open: false, picking: null });
    set({ spot: near && live.picking ? spotOf(live.picking, me, g) : null });
    show(near);
    if (near && village) fill(village);
  };

  /** Puts the building picked down where its shadow is. */
  const putDown = () => {
    const b = live.picking,
      spot = live.spot;
    if (!b || !spot?.ok || !villageBuild(b, spot.x, spot.y)) return buzz(30);
    set({ picking: null });
    return buzz([10, 20, 10]);
  };
  act.addEventListener('click', () => (live.picking ? putDown() : set({ open: !live.open })));
  back.addEventListener('click', () => set({ open: false, picking: null }));
  bar.addEventListener('click', e => {
    const b = /** @type {VillageBuilding | undefined} */ (
      /** @type {HTMLElement} */ (e.target).closest('[data-build]')?.getAttribute('data-build') ?? undefined
    );
    if (!b || !VILLAGE.canBuild(/** @type {Village} */ (theVillage()), b, owned)) return;
    set({ open: false });
    if (VILLAGE.needsSpot(b)) set({ picking: b });
    else if (villageBuild(b, 0, 0)) buzz([10, 20, 10]); // the palisade rings the village
  });

  /** Puts the bar and its buttons in the first-person view. @param {HTMLElement} box */
  const mount = box => box.append(stock, bar, act, back);
  const reset = () => set({ open: false, picking: null, spot: null, ground: null });

  return { mount, groundOf, boards, solids, update, reset };
})();
