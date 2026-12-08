'use strict';

// Ships on the sea: once ships are developed, trade ships sail between the settlements by the sea, to the next
// one and back, round the land; and once people fish, fishing boats work the water off each such settlement.
// A lane is a row of columns on the map's sea texels (the scene draws them among the mountains and buildings,
// skyline.js), and a column paints a ship only while one is on its texel. The close-up shows the same ships
// (tiles.js). The lanes are src/core/humans/sealanes.js (CORE.life.sealanes), the looks buildings.yaml `ships`.
// Loads after skyline.js.

const SEALANES = /** @type {typeof import('./src/app/core-village.js').SEALANES} */ (CORE.life.sealanes);
const SHIP_LOOKS = SKYLINE_LOOKS.ships;
/** A lane's texel: where it is `along` a lane of `len` texels, the step (du, dv) to the lane's next texel, how the lane's ships sail and look, and its painter. */
/** @typedef {import('./src/core/humans/skyline.js').Ship & { u: number, v: number, du: number, dv: number, along: number, len: number, gap: number, speed: number, paint: typeof paintShip }} ShipColumn */

/** Open water a ship can sail: the sea without its ice. */
const SHIP_WATER = new Set(
  [Terrain.COVER.DEEP, Terrain.COVER.SHALLOW, Terrain.COVER.REEF, Terrain.COVER.BLEACHED, Terrain.COVER.RED_TIDE].map(
    Number,
  ),
);
/** Whether a texel of the map is open water now. @param {number} i */
const shipWater = i => SHIP_WATER.has(Terrain.cover[i] ?? -1);
/** How far the ship on a lane's texel now is on its way to the lane's next texel (0 up to 1), -1 with no ship there. @param {ShipColumn} c */
const shipPast = c => (shipWater(c.v * Terrain.TEX_W + c.u) ? (SEALANES.afloat(c, state.time * c.speed)[0] ?? -1) : -1);
/** Whether a ship is on a lane's texel now. @param {ShipColumn} c */
const shipHere = c => shipPast(c) >= 0;

/**
 * Paints a lane's texel where the scene says it is (scene.js drawColumn): a ship, when one is there, as far on
 * its way to the next texel as it has sailed.
 * @param {CanvasRenderingContext2D} ctx @param {{ x: number, y: number, w: number, dy: number, col: ShipColumn }} m
 * @param {number} zoom @param {number} light
 */
const paintShip = (ctx, m, zoom, light) => {
  const past = shipPast(m.col);
  if (past < 0) return;
  const z = Math.max(1, Math.round(zoom)),
    mid = m.x + (m.w >> 1) + Math.round(past * m.col.du * m.w),
    base = m.y + m.dy + Math.round(past * m.col.dv * m.dy);
  fillBox(ctx, m.col.hull, [mid - z, base - z, 3 * z, z]);
  fillBox(ctx, light < 0.35 ? WINDOW_LIT : m.col.top, [mid, base - z - m.col.h * z, z, m.col.h * z]);
};

/** The step from one texel of the map to the next of a lane, round the map's seam. @param {number} i @param {number} next */
const shipStep = (i, next) => {
  const W = Terrain.TEX_W;
  return { du: (((next % W) - (i % W) + W + (W >> 1)) % W) - (W >> 1), dv: Math.floor(next / W) - Math.floor(i / W) };
};
/** Lanes as columns, with how their ships sail and look. @param {readonly number[][]} paths @param {import('./src/core/humans/skyline.js').Ship} look @param {number} speed @returns {ShipColumn[]} */
const shipColumnsOf = (paths, look, speed) =>
  paths.flatMap(path =>
    path.map((i, along) => ({
      ...look,
      u: i % Terrain.TEX_W,
      v: Math.floor(i / Terrain.TEX_W),
      ...shipStep(i, path[along + 1] ?? i),
      along,
      len: path.length,
      gap: SHIP_LOOKS.gap,
      speed,
      paint: paintShip,
    })),
  );
/** The trade ships' look now: the last ship card developed, if any. */
const shipLook = () => SHIP_LOOKS.lanes.findLast(l => has(l.card));

/** Every lane's columns now, and the same by texel. Found anew when a landmark stands, a ship card is developed,
 * or ten minutes of play have passed (the sea may have risen, or frozen). */
const shipLanes = (() => {
  const last = {
    key: '',
    columns: /** @type {ShipColumn[]} */ ([]),
    at: /** @type {Map<number, ShipColumn[]>} */ (new Map()),
  };
  return () => {
    const sites = landmarksNow().filter(l => l.done >= 1),
      look = shipLook(),
      fish = has(SHIP_LOOKS.fishing.card),
      key = `${sites.map(l => `${l.u},${l.v}`).join(' ')}|${look?.card}|${fish}|${Math.floor(state.time / 600)}`;
    if (key === last.key) return last;
    const size = { w: Terrain.TEX_W, h: Terrain.TEX_H },
      open = Uint8Array.from(Terrain.cover, c => (SHIP_WATER.has(c) ? 1 : 0)), // the sea as it is now, looked up fast
      water = (/** @type {number} */ i) => open[i] === 1,
      columns = [
        ...(look ? shipColumnsOf(SEALANES.lanes(sites, water, size), look, SHIP_LOOKS.speed) : []),
        ...(fish
          ? shipColumnsOf(
              SEALANES.fishing(sites, water, size, SHIP_LOOKS.fishing.boats),
              SHIP_LOOKS.fishing,
              SHIP_LOOKS.fishing.speed,
            )
          : []),
      ];
    // oxlint-disable-next-line fp/no-mutating-methods -- the one memo of this function
    Object.assign(last, { key, columns, at: Map.groupBy(columns, c => c.v * Terrain.TEX_W + c.u) });
    return last;
  };
})();

/** A ship in the close-up, its middle on the water at (x, y). @param {CanvasRenderingContext2D} g @param {ShipColumn} c @param {number} x @param {number} y */
const shipOnTile = (g, c, x, y) => {
  fillBox(g, c.hull, [x - 4, y - 1, 9, 2]);
  fillBox(g, c.hull, [x - 3, y + 1, 7, 1]);
  fillBox(g, c.top, [x - 1, y - 1 - 3 * c.h, 3, 3 * c.h]);
};
/** Draws the ships on the close-up's squares, each as far on its way to the next square as it has sailed (tile-moving.js). @param {CanvasRenderingContext2D} g */
const shipsOnTiles = g => {
  const at = shipLanes().at,
    half = TileBlocks.W / 2;
  return (at.size ? (Tiles.model()?.tiles ?? []) : []).map(t => {
    const ship = (at.get(t.i) ?? []).find(shipHere),
      past = ship ? shipPast(ship) : 0,
      [x = 0, y = 0] = Tiles.top(t);
    return (
      ship &&
      shipOnTile(
        g,
        ship,
        x + Math.round((ship.du - ship.dv) * half * past),
        y + Math.round(((ship.du + ship.dv) * half * past) / 2),
      )
    );
  });
};
