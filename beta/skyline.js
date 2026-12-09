'use strict';

// The skyline in the game: what people have built stands on the planet's tiles, as the mountains do. Each
// landmark is a building of its own that rises while it is built, a settlement of houses grows round it (high
// rises in the end), and rails, roads and power lines run between them. At night the windows are lit. What
// stands where is src/core/humans/skyline.js (CORE.life.skyline) with the looks of buildings.yaml; this file
// paints the columns, which the scene draws among its mountains, back to front. Loads after landmarks.js.

const SKYLINE = /** @type {typeof import('./src/app/core-village.js').SKYLINE} */ (CORE.life.skyline);
/** @typedef {import('./src/core/humans/skyline.js').Column} Column */
/** A column being painted: the pen, its tile on the screen (left, the tile's lower edge, width, depth), its
 * height in pixels, and whether it is night there. */
/** @typedef {{ ctx: CanvasRenderingContext2D, col: Column, x: number, base: number, w: number, dy: number, h: number, lit: boolean }} Painting */

/** The looks (buildings.yaml). */
const SKYLINE_LOOKS = /** @type {import('./src/core/humans/skyline.js').Looks} */ (/** @type {any} */ (DATA).buildings);
const WINDOW_LIT = '#ffe08a',
  WINDOW_DARK = '#2c3a4a';

/** Fills a box (left, top, width, height) with a color. @param {CanvasRenderingContext2D} ctx @param {string} color @param {[number, number, number, number]} box */
const fillBox = (ctx, color, box) => {
  // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the canvas's pen
  ctx.fillStyle = color;
  ctx.fillRect(...box);
};
/** 0 to n - 1. @param {number} n */
const upTo = n => Array.from({ length: Math.max(0, n) }, (_, k) => k);
/** The middle pixel of a painting's tile. @param {Painting} p */
const midOf = p => p.x + Math.floor(p.w / 2);

/** A house: a roof over a wall h pixels high, with rows of windows or, at night, one light. @param {Painting} p @param {number} h */
const paintBlock = (p, h) => {
  const { ctx, col, x, base, w } = p,
    inset = w >= 3 ? 1 : 0;
  fillBox(ctx, col.roof, [x, base - h - p.dy, w, p.dy]);
  fillBox(ctx, col.wall, [x, base - h, w, h]);
  if (col.windows)
    upTo(Math.floor(h / 2)).map(k =>
      fillBox(ctx, p.lit ? WINDOW_LIT : WINDOW_DARK, [x + inset, base - h + 1 + 2 * k, w - 2 * inset, 1]),
    );
  else if (p.lit) fillBox(ctx, WINDOW_LIT, [midOf(p), base - Math.min(2, h), 1, 1]);
};
/** A thin tower from the top of a painting down `len` pixels, its tip in the roof's color. @param {Painting} p @param {number} x @param {number} len */
const paintPole = (p, x, len) => {
  fillBox(p.ctx, p.col.wall, [x, p.base - p.h, 1, len]);
  fillBox(p.ctx, p.col.roof, [x, p.base - p.h, 1, 1]);
};

/** How each shape is painted (buildings.yaml). @type {Record<string, (p: Painting) => void>} */
const SKYLINE_SHAPES = {
  flat: p => fillBox(p.ctx, p.col.roof, [p.x, p.base - p.dy, p.w, p.dy]),
  block: p => paintBlock(p, p.h),
  // A tent or a pyramid: wider than its tile when it is high, narrowing to a tip.
  taper: p => {
    const wide = Math.max(p.w, Math.round(p.h * 1.2));
    upTo(p.h).map(k => {
      const w = Math.max(1, Math.round(wide * (1 - k / p.h)));
      return fillBox(p.ctx, k === p.h - 1 ? p.col.roof : p.col.wall, [
        midOf(p) - Math.floor(w / 2),
        p.base - 1 - k,
        w,
        1,
      ]);
    });
  },
  mast: p => paintPole(p, midOf(p), p.h),
  // A works: a low hall with a chimney at its side.
  stack: p => {
    const hall = Math.ceil(p.h / 2);
    paintBlock(p, hall);
    paintPole(p, p.x + p.w - 1, p.h - hall);
  },
  // A hall with a tower in the middle.
  spire: p => {
    const hall = Math.ceil(p.h * 0.6);
    paintBlock(p, hall);
    paintPole(p, midOf(p), p.h - hall);
  },
  dish: p => {
    paintPole(p, midOf(p), p.h);
    fillBox(p.ctx, p.col.roof, [p.x - 1, p.base - p.h, p.w + 2, 1]);
    fillBox(p.ctx, p.col.roof, [p.x, p.base - p.h + 1, p.w, 1]);
  },
};

/**
 * Paints one column where the scene says its tile is (scene.js drawColumn), at the planet's zoom and daylight (0..1).
 * @param {CanvasRenderingContext2D} ctx @param {{ x: number, y: number, w: number, dy: number, col: Column }} m
 * @param {number} zoom @param {number} light
 */
const paintColumn = (ctx, m, zoom, light) =>
  (SKYLINE_SHAPES[m.col.shape] ?? SKYLINE_SHAPES['block'])?.({
    ctx,
    col: m.col,
    x: m.x,
    base: m.y + m.dy,
    w: m.w,
    dy: m.dy,
    h: m.col.h > 0 ? Math.max(1, Math.round(m.col.h * zoom)) : 0,
    lit: light < 0.35,
  });

/** The water on land that rails, roads and power lines cross on a bridge. */
const SKYLINE_BRIDGED = new Set([Terrain.COVER.RIVER, Terrain.COVER.LAKE, Terrain.COVER.FLOOD]);
/** The columns that stand now: those on dry land, and what runs between landmarks over a river or a lake too,
 * each with its painter. */
const skylineNow = () =>
  SKYLINE.skyline(landmarksNow(), SKYLINE_LOOKS, Terrain.TEX_W, citiesNow())
    .filter(c => {
      const cover = Terrain.cover[c.v * Terrain.TEX_W + c.u] ?? -1;
      return VILLAGE_DRY.has(cover) || (!!c.link && SKYLINE_BRIDGED.has(cover));
    })
    .map(c => ({ ...c, paint: paintColumn }));

/** Hands the scene the skyline when it has changed: something was built on, or a few seconds passed (the land
 * under it may have changed). Called each tick (landmarks.js). */
const skylineSync = (() => {
  const last = { key: '', shown: '', at: /** @type {Map<number, Column>} */ (new Map()) };
  return (peek = false) => {
    if (peek) return last.at;
    const built = landmarksNow().map(l => `${l.id}:${l.u}:${l.v}:${Math.round(l.done * 30)}`),
      key = `${Math.floor(state.time / 4)}|${citiesNow()}|${built.join()}`;
    if (key === last.key) return last.at;
    // oxlint-disable-next-line fp/no-mutation -- the one memo of this function
    last.key = key;
    const columns = skylineNow(),
      sea = shipLanes(), // ships.js
      air = planeRoutes(), // planes.js
      shown = `${columns.map(c => `${c.u},${c.v},${c.h},${c.roof}`).join(' ')}|${sea.key}|${air.key}`;
    // The scene works out where every column is on the screen anew when told, so it is told only of a change.
    if (shown === last.shown) return last.at;
    // oxlint-disable-next-line fp/no-mutation -- the same memo: what the scene was last told
    last.shown = shown;
    // oxlint-disable-next-line fp/no-mutation -- the same memo: the columns by texel, for the close-up
    last.at = new Map(columns.map(c => [c.v * Terrain.TEX_W + c.u, c]));
    Scene.setStructures([...columns, ...sea.columns, ...air.columns]);
    return last.at;
  };
})();
/** The column that stands on a texel of the map, if any (the close-up, tile-city.js). @param {number} i */
const skylineAt = i => skylineSync(true).get(i);

/** The texel `du`, `dv` from texel i of the map (round the map sideways), or -1 past a pole. @param {number} i @param {number} du @param {number} dv */
const texelBy = (i, du, dv) => {
  const v = Math.floor(i / Terrain.TEX_W) + dv;
  return v < 0 || v >= Terrain.TEX_H
    ? -1
    : v * Terrain.TEX_W + (((i % Terrain.TEX_W) + du + Terrain.TEX_W) % Terrain.TEX_W);
};
/** The settlements' ground on the map, by texel (humans.js): a town's cover under every house and landmark and one
 * texel out round them, so a city is one place on the planet as in the close-up (tile-city.js). */
const skylineCover = (() => {
  const last = { at: /** @type {unknown} */ (null), cover: /** @type {Record<number, number>} */ ({}) };
  return () => {
    const at = skylineSync(true);
    if (at === last.at) return last.cover;
    const built = [...at].filter(([, c]) => !c.link).map(([i]) => i),
      cover = Object.fromEntries(
        built
          .flatMap(i => [-1, 0, 1].flatMap(dv => [-1, 0, 1].map(du => texelBy(i, du, dv))))
          .filter(i => i >= 0)
          .map(i => [i, Terrain.COVER.TOWN]),
      );
    // oxlint-disable-next-line fp/no-mutating-methods -- the one memo of this function
    Object.assign(last, { at, cover });
    return cover;
  };
})();
