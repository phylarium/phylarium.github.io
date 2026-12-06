'use strict';

// The village in first person (incarnate.js): its huts, fire, woodcutter, spear rack and palisade standing in the
// world, its clearing and fields on the ground, and its people about the fire. The people build it themselves
// (village.js); the player walks round it. The rules are src/core/humans/village.js (VILLAGE) and
// src/core/incarnate/village.js. Loads after incarnate-world.js.

const IncBuild = (() => {
  const V = INCARNATE.village,
    ART = INCARNATE.art,
    CELL = INCARNATE.CELL;

  /** The ground with the village stamped on it, as it was last made. */
  const live = {
    ground:
      /** @type {{ from: unknown, key: string, ground: import('./src/core/incarnate/ground.js').Ground } | null} */ (
        null
      ),
  };
  /** @param {Partial<typeof live>} patch */
  // oxlint-disable-next-line fp/no-mutating-methods -- the one memo of the stamped ground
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
   * The village's boards: its buildings, its stakes and its people.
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
      }));
    return [...built, ...stakes, ...people];
  };

  /** What the body may not walk into. @param {{ x: number, y: number }} me */
  const solids = me => {
    const l = layout(me);
    return l && Math.hypot(me.x - l.fx, me.y - l.fy) < VILLAGE.RING + 20 ? V.solidsOf(l) : [];
  };

  const reset = () => set({ ground: null });

  return { groundOf, boards, solids, reset };
})();
