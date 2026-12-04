// Walking in first person: the player's body moves by what the keys or fingers ask, at a walk on land and slower
// through water, the eye kept at a person's height over the ground (or just over the water, swimming).
import { cellOf } from './ground.js';

/** @typedef {import('./ground.js').Ground} Ground */
/** Where the player stands and looks: in cells of the world, the way they face, and how far up or down they look. */
/** @typedef {{ x: number, y: number, yaw: number, pitch: number }} Body */
/** What is asked this moment, each from -1 to 1: forward, to the right, turning right, looking up. */
/** @typedef {{ fwd: number, side: number, turn: number, look: number }} Moves */

export const EYE = 1.7,
  SWIM_EYE = 0.6,
  SPEED = 9, // cells a second
  TURN = 2.2, // radians a second
  PITCH = 0.45; // how far up or down the eye looks at most, as a share of the screen's height

/** The way a body faces, and its right hand. @param {number} yaw */
export const facing = yaw => ({ fx: Math.cos(yaw), fy: Math.sin(yaw), rx: -Math.sin(yaw), ry: Math.cos(yaw) });

/** The ground's height at a point, blended between the four cells round it. @param {Ground} g @param {number} wx @param {number} wy */
export const groundHeight = (g, wx, wy) => {
  const x = wx - g.ox - 0.5,
    y = wy - g.oy - 0.5,
    ix = Math.max(0, Math.min(g.size - 2, Math.floor(x))),
    iy = Math.max(0, Math.min(g.size - 2, Math.floor(y))),
    fx = Math.max(0, Math.min(1, x - ix)),
    fy = Math.max(0, Math.min(1, y - iy)),
    s = (/** @type {number} */ dx, /** @type {number} */ dy) => g.surface[(iy + dy) * g.size + ix + dx] ?? 0;
  return (s(0, 0) * (1 - fx) + s(1, 0) * fx) * (1 - fy) + (s(0, 1) * (1 - fx) + s(1, 1) * fx) * fy;
};

/** Whether a point is in the water. @param {Ground} g @param {number} wx @param {number} wy */
export const inWater = (g, wx, wy) => g.wet[Math.max(0, cellOf(g, wx, wy))] === 1;

/** How high the eye is at a point. @param {Ground} g @param {number} wx @param {number} wy */
export const eyeAt = (g, wx, wy) => groundHeight(g, wx, wy) + (inWater(g, wx, wy) ? SWIM_EYE : EYE);

/**
 * The body a moment later.
 * @param {Body} me @param {Moves} moves @param {number} dt seconds @param {Ground} g
 * @returns {Body}
 */
export const walk = (me, moves, dt, g) => {
  const yaw = me.yaw + moves.turn * TURN * dt,
    { fx, fy, rx, ry } = facing(yaw),
    len = Math.max(1, Math.hypot(moves.fwd, moves.side)),
    pace = (SPEED * dt * (inWater(g, me.x, me.y) ? 0.5 : 1)) / len;
  return {
    x: me.x + (fx * moves.fwd + rx * moves.side) * pace,
    y: me.y + (fy * moves.fwd + ry * moves.side) * pace,
    yaw,
    pitch: Math.max(-PITCH, Math.min(PITCH, me.pitch + moves.look * dt)),
  };
};
