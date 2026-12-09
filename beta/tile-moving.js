'use strict';

// What moves in the close-up: the traffic on the roads and rails (tile-city.js) the ships on the sea (ships.js)
// and the aeroplanes over both (planes.js). The squares are drawn anew only now and then (tiles.js); to move smoothly, what moves is drawn many
// times a second over a copy of the picture kept from the last time the squares were drawn. Loads after
// everything else that draws on the close-up, so the copy holds all of it.

const MOVING_MS = 50; // what moves is drawn this often, while the close-up is open

/** The picture of the close-up without what moves, and when what moves was last drawn over it. */
const tileStill = { canvas: document.createElement('canvas'), at: 0, running: false };

/** Draws the kept picture and what moves on it now. @param {HTMLCanvasElement} canvas @param {number} now */
const drawMoving = (canvas, now) => {
  const g = context2d(canvas);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(tileStill.canvas, 0, 0);
  cityTrafficOnTiles(g, now);
  shipsOnTiles(g);
  planesOnTiles(g);
  // oxlint-disable-next-line fp/no-mutating-methods -- the one record of this file
  Object.assign(tileStill, { at: now });
};

/** Draws what moves again and again while the close-up is open. @param {number} now */
const keepMoving = now => {
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.querySelector('#tiles canvas'));
  // oxlint-disable-next-line fp/no-mutating-methods -- the one record of this file
  Object.assign(tileStill, { running: !!canvas && Tiles.isOpen() });
  if (!canvas || !tileStill.running) return;
  if (now - tileStill.at >= MOVING_MS) drawMoving(canvas, now);
  requestAnimationFrame(keepMoving);
};

/** @type {HTMLElement} */ (document.getElementById('tiles')).addEventListener('drawn', e => {
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.querySelector('#tiles canvas'));
  if (!canvas) return;
  // oxlint-disable-next-line fp/no-mutating-methods -- the kept picture is as large as the close-up
  Object.assign(tileStill.canvas, { width: canvas.width, height: canvas.height });
  context2d(tileStill.canvas).drawImage(canvas, 0, 0);
  drawMoving(canvas, /** @type {CustomEvent<number>} */ (e).detail);
  if (!tileStill.running) keepMoving(tileStill.at);
});
