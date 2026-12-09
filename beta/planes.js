'use strict';

// Aeroplanes in the air: once the aeroplane is developed, aeroplanes fly between the cities, there and back,
// straight over land and sea. A route is a row of columns on the map's texels, as a ship's lane is (ships.js),
// and a column paints an aeroplane only while one is over its texel, above the ground. The close-up shows the
// same aeroplanes, each with its shadow (tile-moving.js). The routes are src/core/humans/airways.js
// (CORE.life.airways), the looks buildings.yaml `planes`. Loads after ships.js.

const AIRWAYS = /** @type {typeof import('./src/app/core-people.js').AIRWAYS} */ (CORE.life.airways);
const PLANE_LOOKS = /** @type {import('./src/core/humans/airways.js').Planes} */ (
  /** @type {any} */ (DATA).buildings.planes
);
/** A route's texel: where it is `along` a route of `len` texels, the step (du, dv) to the route's next texel, how the route's aeroplanes fly and look, and its painter. */
/** @typedef {import('./src/core/humans/airways.js').Plane & { u: number, v: number, du: number, dv: number, along: number, len: number, speed: number, paint: typeof paintPlane }} PlaneColumn */

/** How far the aeroplane over a route's texel now is on its way to the route's next texel (0 up to 1), -1 with none there. @param {PlaneColumn} c */
const planePast = c => SEALANES.afloat(c, state.time * c.speed)[0] ?? -1;

/** An aeroplane seen from above, its middle at (x, y): a long body, wings across it, `z` pixels thick. @param {CanvasRenderingContext2D} g @param {{ body: string, wing: string }} look @param {[number, number, number]} at */
const planeShape = (g, look, [x, y, z]) => {
  fillBox(g, look.wing, [x, y - z, z, 3 * z]);
  fillBox(g, look.body, [x - 2 * z, y, 5 * z, z]);
};

/**
 * Paints a route's texel where the scene says it is (scene.js drawColumn): an aeroplane, when one is there, above
 * the ground and as far on its way to the next texel as it has flown. At night only its light shows.
 * @param {CanvasRenderingContext2D} ctx @param {{ x: number, y: number, w: number, dy: number, col: PlaneColumn }} m
 * @param {number} zoom @param {number} light
 */
const paintPlane = (ctx, m, zoom, light) => {
  const past = planePast(m.col);
  if (past < 0) return;
  const z = Math.max(1, Math.round(zoom)),
    x = m.x + (m.w >> 1) + Math.round(past * m.col.du * m.w),
    y = m.y + m.dy + Math.round(past * m.col.dv * m.dy) - Math.round(PLANE_LOOKS.high * zoom);
  return light < 0.35 ? fillBox(ctx, WINDOW_LIT, [x, y, z, z]) : planeShape(ctx, m.col, [x, y, z]);
};

/** Routes as columns, with how their aeroplanes fly and look. @param {readonly number[][]} paths @param {import('./src/core/humans/airways.js').Plane} look @returns {PlaneColumn[]} */
const planeColumnsOf = (paths, look) =>
  paths.flatMap(path =>
    path.map((i, along) => ({
      ...look,
      u: i % Terrain.TEX_W,
      v: Math.floor(i / Terrain.TEX_W),
      ...shipStep(i, path[along + 1] ?? i),
      along,
      len: path.length,
      speed: PLANE_LOOKS.speed,
      paint: paintPlane,
    })),
  );

/** The cities now: the landmarks that stand and have a settlement round them (skyline.js). */
const planeCities = () =>
  landmarksNow()
    .slice(0, Math.max(1, citiesNow()))
    .filter(l => l.done >= 1);

/** Every route's columns now, and the same by texel. Found anew when a city is founded or an aeroplane card is developed. */
const planeRoutes = (() => {
  const last = {
    key: '',
    columns: /** @type {PlaneColumn[]} */ ([]),
    at: /** @type {Map<number, PlaneColumn[]>} */ (new Map()),
  };
  return () => {
    const cities = planeCities(),
      look = PLANE_LOOKS.routes.findLast(l => has(l.card)),
      key = `${cities.map(l => `${l.u},${l.v}`).join(' ')}|${look?.card}`;
    if (key === last.key) return last;
    const columns = look ? planeColumnsOf(AIRWAYS.routes(cities, { w: Terrain.TEX_W, h: Terrain.TEX_H }), look) : [];
    // oxlint-disable-next-line fp/no-mutating-methods -- the one memo of this function
    Object.assign(last, { key, columns, at: Map.groupBy(columns, c => c.v * Terrain.TEX_W + c.u) });
    return last;
  };
})();

const PLANE_UP = 34; // how far above its square an aeroplane flies in the close-up, in pixels

/** Draws the aeroplanes over the close-up's squares, each as far on its way to the next square as it has flown, and its shadow on the ground under it. @param {CanvasRenderingContext2D} g */
const planesOnTiles = g => {
  const at = planeRoutes().at,
    half = TileBlocks.W / 2;
  return (at.size ? (Tiles.model()?.tiles ?? []) : []).map(t => {
    const plane = (at.get(t.i) ?? []).find(c => planePast(c) >= 0);
    if (!plane) return false;
    const past = planePast(plane),
      [x0 = 0, y0 = 0] = Tiles.top(t),
      x = x0 + Math.round((plane.du - plane.dv) * half * past),
      y = y0 + Math.round(((plane.du + plane.dv) * half * past) / 2);
    planeShape(g, { body: 'rgba(0,0,0,0.25)', wing: 'rgba(0,0,0,0.25)' }, [x, y, 2]);
    planeShape(g, plane, [x - 1, y - PLANE_UP, 3]);
    return true;
  });
};
