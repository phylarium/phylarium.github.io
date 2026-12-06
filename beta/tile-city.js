'use strict';

// What people have built, in the close-up (tiles.js): each column of the skyline (skyline.js) opens up on its
// square as a forest opens up into trees. A square of houses shows a few huts, then houses, then a block, then
// a high rise; a landmark is its own building; rails and roads run from square to square, and cross a river or a
// lake on a bridge. Drawn over the squares once they are drawn, back to front. The helpers fillBox and upTo and
// the columns (skylineAt) are skyline.js's, used only when a close-up is drawn. Loads after tiles.js.

/** @typedef {import('./src/core/humans/skyline.js').Column} CityColumn */
/** Where something is drawn: the pen and the point on the canvas its foot stands on. */
/** @typedef {{ g: CanvasRenderingContext2D, x: number, y: number }} CityPen */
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
 * @param {CityPen} pen @param {{ u: number, v: number, water: boolean }} t @param {CityColumn} col
 */
const cityLink = (pen, t, col) => {
  if (col.shape !== 'flat') return cityPole(pen, { ...col, r: 1, h: col.h * CITY_K });
  if (!t.water) return cityTrack(pen, t, col);
  cityFlat(cityAt(pen, 0, -3), { r: 6, h: 0, roof: CITY_DECK, wall: CITY_DECK });
  [-4, 4].map(dx => fillBox(pen.g, cityShade(CITY_DECK, 0.7), [pen.x + dx, pen.y - 2, 1, 4]));
  return cityTrack(cityAt(pen, 0, -3), t, col);
};

/** What stands on one square. @param {CityPen} pen @param {{ u: number, v: number, water: boolean }} t @param {CityColumn} col */
const cityTile = (pen, t, col) =>
  col.link
    ? cityLink(pen, t, col)
    : col.card
      ? (CITY_SHAPES[col.shape] ?? CITY_SHAPES['block'])?.(pen, { ...col, r: 6, h: col.h * CITY_K })
      : cityHouses(pen, col);

/** @type {HTMLElement} */ (document.getElementById('tiles')).addEventListener('drawn', () => {
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.querySelector('#tiles canvas')),
    tiles = Tiles.model()?.tiles ?? [];
  if (!canvas) return;
  const g = context2d(canvas);
  tiles.map(t => {
    const col = skylineAt(t.i),
      [x = 0, y = 0] = Tiles.top(t);
    return col && cityTile({ g, x, y }, t, col);
  });
});
