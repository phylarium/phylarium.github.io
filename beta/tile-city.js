'use strict';

// What people have built, in the close-up (tiles.js): each column of the skyline (skyline.js) opens up on its
// square as a forest opens up into trees. A square of houses shows a few huts, then houses, then a block, then
// a high rise; a landmark is its own building; rails and roads run from square to square, and cross a river or a
// lake on a bridge. Drawn over the squares once they are drawn, back to front. The helpers fillBox and upTo and
// the columns (skylineAt) are skyline.js's, used only when a close-up is drawn. Loads after tiles.js.

/** @typedef {import('./src/core/humans/skyline.js').Column} CityColumn */
/** Where something is drawn: the pen and the point on the canvas its foot stands on. */
/** @typedef {{ g: CanvasRenderingContext2D, x: number, y: number }} CityPen */
/** A square of the close-up, as far as this file needs it. @typedef {{ i: number, u: number, v: number, water: boolean }} CitySquare */
/** A box seen from the corner: half its width, its height, its colors. */
/** @typedef {{ r: number, h: number, roof: string, wall: string, windows?: boolean }} CityBox */

const CITY_K = 2, // close-up pixels for each pixel a column is high on the planet
  CITY_GLASS = '#2c3a4a',
  CITY_DECK = '#9a958a'; // a bridge's stone

/** A color (#rrggbb) made darker or lighter. @param {string} hex @param {number} f */
const cityShade = (hex, f) =>
  `rgb(${[1, 3, 5].map(k => Math.min(255, Math.round(parseInt(hex.slice(k, k + 2), 16) * f))).join()})`;
/** The pen moved. @param {CityPen} pen @param {number} dx @param {number} dy @returns {CityPen} */
const cityAt = (pen, dx, dy) => ({ ...pen, x: pen.x + dx, y: pen.y + dy });

/** A box: its roof, a wall in shade on the left and one in light on the right. @param {CityPen} pen @param {CityBox} box */
const cityBox = (pen, box) =>
  upTo(2 * box.r).map(n => {
    const dx = n - box.r,
      k = dx < 0 ? -dx - 1 : dx,
      e = Math.floor((box.r - k) / 2),
      top = pen.y - box.h;
    fillBox(pen.g, cityShade(box.wall, dx < 0 ? 0.72 : 1), [pen.x + dx, top + e, 1, box.h]);
    fillBox(pen.g, box.roof, [pen.x + dx, top - e, 1, Math.max(1, 2 * e)]);
    return (
      box.windows &&
      k % 2 === 1 &&
      upTo(Math.floor((box.h - 2) / 3)).map(j => fillBox(pen.g, CITY_GLASS, [pen.x + dx, top + e + 2 + 3 * j, 1, 1]))
    );
  });
/** A thin tower w pixels wide, its tip in the roof's color. @param {CityPen} pen @param {CityBox} pole */
const cityPole = (pen, pole) => {
  fillBox(pen.g, pole.wall, [pen.x - (pole.r >> 1), pen.y - pole.h, pole.r, pole.h]);
  fillBox(pen.g, pole.roof, [pen.x - (pole.r >> 1), pen.y - pole.h, pole.r, 1]);
};
/** A tent or a pyramid: rows that narrow to a tip, in shade on the left. @param {CityPen} pen @param {CityBox} box */
const cityTaper = (pen, box) =>
  upTo(box.h).map(j => {
    const w = Math.max(1, Math.round(box.r * (1 - j / box.h))),
      tip = j === box.h - 1;
    fillBox(pen.g, tip ? box.roof : cityShade(box.wall, 0.72), [pen.x - w, pen.y + 2 - j, w, 1]);
    return fillBox(pen.g, tip ? box.roof : box.wall, [pen.x, pen.y + 2 - j, w, 1]);
  });
/** Something flat on the ground: a diamond in the roof's color. @param {CityPen} pen @param {CityBox} box */
const cityFlat = (pen, box) => cityBox(cityAt(pen, 0, 0), { ...box, h: 0, wall: box.roof });

/** A square of houses, by how high its column is: huts, houses, a block, a high rise. @param {CityPen} pen @param {CityColumn} col */
const cityHouses = (pen, col) => {
  const h = col.h * CITY_K,
    low = { roof: col.roof, wall: col.wall };
  if (col.h <= 2)
    return [cityAt(pen, 3, -2), cityAt(pen, -4, 0), cityAt(pen, 2, 3)].map(p => cityBox(p, { ...low, r: 2, h: 2 }));
  if (col.h <= 4)
    return [cityAt(pen, 4, -1), cityAt(pen, -4, 0), cityAt(pen, 1, 3)].map((p, k) =>
      cityBox(p, { ...low, r: 3, h: h - 2 - k }),
    );
  cityBox(cityAt(pen, -1, 0), { ...col, r: col.h <= 7 ? 6 : 5, h });
  return cityBox(cityAt(pen, 6, 2), { ...low, r: 2, h: 4 });
};

/** A landmark's building by its shape (buildings.yaml), h pixels high. @type {Record<string, (pen: CityPen, box: CityBox) => unknown>} */
const CITY_SHAPES = {
  flat: (pen, box) => cityFlat(pen, { ...box, r: 7 }),
  block: (pen, box) => cityBox(pen, { ...box, r: 6 }),
  taper: (pen, box) => cityTaper(pen, { ...box, r: Math.max(3, Math.min(9, Math.round(box.h * 0.6))) }),
  mast: (pen, box) => cityPole(pen, { ...box, r: 2 }),
  stack: (pen, box) => {
    cityBox(pen, { ...box, r: 6, h: Math.ceil(box.h / 2) });
    cityPole(cityAt(pen, 3, -1), { ...box, r: 2 });
  },
  spire: (pen, box) => {
    cityBox(pen, { ...box, r: 6, h: Math.ceil(box.h * 0.6) });
    cityPole(pen, { ...box, r: 2 });
  },
  dish: (pen, box) => {
    cityPole(pen, { ...box, r: 1 });
    [0, 1, 2].map(k => fillBox(pen.g, box.roof, [pen.x - 4 + k, pen.y - box.h + k, 9 - 2 * k, 1]));
  },
};

/** The squares round one, as steps along the map (u, v). */
const CITY_ROUND = [-1, 0, 1].flatMap(dv => [-1, 0, 1].map(du => ({ du, dv }))).filter(o => o.du || o.dv);
/** Where a link on a square goes on to: the squares round it that hold the same link. @param {{ u: number, v: number }} t @param {string} link */
const cityWays = (t, link) =>
  CITY_ROUND.filter(o => {
    const v = t.v + o.dv,
      u = (t.u + o.du + Terrain.TEX_W) % Terrain.TEX_W;
    return v >= 0 && v < Terrain.TEX_H && skylineAt(v * Terrain.TEX_W + u)?.link === link;
  });
/**
 * A rail or a road across a square: from its middle half way to each square it goes on to, a road two pixels
 * thick, a rail with sleepers.
 * @param {CityPen} pen @param {{ u: number, v: number }} t @param {CityColumn} col
 */
const cityTrack = (pen, t, col) =>
  [{ du: 0, dv: 0 }, ...cityWays(t, col.link ?? '')].map(o => {
    const dx = (o.du - o.dv) * 5,
      dy = (o.du + o.dv) * 2.5,
      n = Math.max(1, Math.abs(dx), Math.abs(dy));
    return upTo(n + 1).map(k =>
      fillBox(pen.g, col.link === 'railway' && k % 2 ? cityShade(col.roof, 1.9) : col.roof, [
        pen.x + Math.round((dx * k) / n),
        pen.y + Math.round((dy * k) / n),
        col.link === 'railway' ? 1 : 2,
        col.link === 'railway' ? 1 : 2,
      ]),
    );
  });
/**
 * What runs between landmarks, on its square: a pole for a power line, else a track, on a bridge over water.
 * @param {CityPen} pen @param {CitySquare} t @param {CityColumn} col
 */
const cityLink = (pen, t, col) => {
  if (col.shape !== 'flat') return cityPole(pen, { ...col, r: 1, h: col.h * CITY_K });
  if (!t.water) return cityTrack(pen, t, col);
  cityFlat(cityAt(pen, 0, -3), { r: 6, h: 0, roof: CITY_DECK, wall: CITY_DECK });
  [-4, 4].map(dx => fillBox(pen.g, cityShade(CITY_DECK, 0.7), [pen.x + dx, pen.y - 2, 1, 4]));
  return cityTrack(cityAt(pen, 0, -3), t, col);
};

// Traffic: cars on the roads and trains on the rails, moving along the way from square to square, a square in
// CAR_MS (drawn many times a second, tile-moving.js). A car comes every CAR_GAP squares; a train is rarer and has wagons.
const CAR_MS = 1600,
  CAR_GAP = 6,
  TRAIN_GAP = 34,
  TRAIN_WAGONS = 4,
  CAR_PAINTS = ['#d8473a', '#e8c63a', '#3a7bd8', '#f0f0f0', '#2f2f36'],
  TRAIN_PAINTS = ['#2f2f36', '#8a4a3a', '#8a4a3a', '#6a6f78'];
/**
 * The vehicles on the square `along` the way when the traffic has gone `gone` squares: how far across it each is (0..1), and its color.
 * @param {number} along @param {number} gone @param {string} link
 * @returns {{ f: number, color: string }[]}
 */
const cityVehicles = (along, gone, link) => {
  const train = link === 'railway',
    gap = train ? TRAIN_GAP : CAR_GAP,
    d = (((gone - along) % gap) + gap) % gap,
    which = Math.abs(Math.floor((gone - along) / gap));
  return upTo(train ? TRAIN_WAGONS : 1)
    .map(w => ({ f: d - 0.5 * w, color: (train ? TRAIN_PAINTS[w] : CAR_PAINTS[which % CAR_PAINTS.length]) ?? '#888' }))
    .filter(one => one.f >= 0 && one.f < 1);
};
/** The step (u, v) from a square to the one a step further `along` its link, if it is beside it. @param {CitySquare} t @param {CityColumn} col @param {number} step */
const cityNext = (t, col, step) =>
  cityWays(t, col.link ?? '').find(o => {
    const there = skylineAt((t.v + o.dv) * Terrain.TEX_W + ((t.u + o.du + Terrain.TEX_W) % Terrain.TEX_W));
    return there?.along === (col.along ?? 0) + step;
  });
/** The traffic on a square: each vehicle on the way in from the square before or out to the one after. @param {CityPen} pen @param {CitySquare} t @param {CityColumn} col @param {number} gone */
const cityTraffic = (pen, t, col, gone) =>
  cityVehicles(col.along ?? 0, gone, col.link ?? '').map(one => {
    const o = cityNext(t, col, one.f < 0.5 ? -1 : 1) ?? { du: 0, dv: 0 },
      far = Math.abs(2 * one.f - 1),
      x = pen.x + Math.round((o.du - o.dv) * 5 * far),
      y = pen.y + Math.round((o.du + o.dv) * 2.5 * far);
    fillBox(pen.g, cityShade(one.color, 0.6), [x - 1, y, 3, 2]);
    return fillBox(pen.g, one.color, [x - 1, y - 1, 3, 2]);
  });

// The ground of a settlement: the squares its houses and landmarks stand on, and one square out round them, are
// trodden earth, later paving stones, then asphalt (buildings.yaml `ground`), so a town is one place and not
// houses dropped on a forest. Nothing wild grows or lives on it (tiles.js, tile-life.js).
/** Whether houses or a landmark stand on texel i of the map or on a texel beside it. @param {number} i */
const cityNear = i =>
  [{ du: 0, dv: 0 }, ...CITY_ROUND].some(o => {
    const v = Math.floor(i / Terrain.TEX_W) + o.dv,
      col = skylineAt(v * Terrain.TEX_W + (((i % Terrain.TEX_W) + o.du + Terrain.TEX_W) % Terrain.TEX_W));
    return v >= 0 && v < Terrain.TEX_H && !!col && !col.link;
  });
/** A texel's cover in the close-up when it is a settlement's ground: a town's. Fields stay fields. @param {number} i */
const cityCover = i => {
  const cover = Terrain.cover[i] ?? -1;
  return cover !== Terrain.COVER.FIELD && VILLAGE_DRY.has(cover) && cityNear(i) ? Terrain.COVER.TOWN : undefined;
};
/** How far the settlements have grown, in steps (buildings.yaml `grows`). */
const cityStep = () => SKYLINE.grown(landmarksNow(), SKYLINE_LOOKS.grows);
/** The settlements' ground now (buildings.yaml `ground`): its color and what a settlement is called. */
const cityGroundNow = () => SKYLINE_LOOKS.ground.findLast(g => cityStep() >= g.from);
/** The color of a settlement's ground on texel i, as a pixel of the close-up in the light there, if it is one. @param {number} i @param {number} light */
const cityGround = (i, light) => {
  const hex = cityCover(i) === undefined ? undefined : cityGroundNow()?.color;
  if (!hex) return undefined;
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(k =>
    Math.min(255, Math.round(parseInt(hex.slice(k, k + 2), 16) * light)),
  );
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};
/** What a square of a settlement's ground is called: a village, a town, a city. @param {{ cover: number }} tile */
const cityName = tile => (tile.cover === Terrain.COVER.TOWN ? cityGroundNow()?.name : undefined);

/** What stands on one square. @param {CityPen} pen @param {CitySquare} t @param {CityColumn} col */
const cityTile = (pen, t, col) =>
  col.link
    ? cityLink(pen, t, col)
    : col.card
      ? (CITY_SHAPES[col.shape] ?? CITY_SHAPES['block'])?.(pen, { ...col, r: 6, h: col.h * CITY_K })
      : cityHouses(pen, col);

/** @type {HTMLElement} */ (document.getElementById('tiles')).addEventListener('drawn', () => {
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.querySelector('#tiles canvas'));
  if (!canvas) return;
  const g = context2d(canvas);
  (Tiles.model()?.tiles ?? []).map(t => {
    const col = skylineAt(t.i),
      [x = 0, y = 0] = Tiles.top(t);
    return col && cityTile({ g, x, y }, t, col);
  });
});
/** Draws the traffic over every track of the close-up as it is at `now` (ms), a bridge's deck three pixels up (tile-moving.js). @param {CanvasRenderingContext2D} g @param {number} now */
const cityTrafficOnTiles = (g, now) =>
  (Tiles.model()?.tiles ?? []).map(t => {
    const col = skylineAt(t.i),
      [x = 0, y = 0] = Tiles.top(t);
    return col?.link && col.shape === 'flat' && cityTraffic({ g, x, y: y - (t.water ? 3 : 0) }, t, col, now / CAR_MS);
  });
