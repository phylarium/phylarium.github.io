// The first-person view's drawing, gathered into one frozen toolkit, so the bridge to the old scripts
// (src/app/core-incarnate.js) takes it in one import.
import { boardAt, drawBoards } from './billboard.js';
import { lookAt, treePicture, treeSize } from './look.js';
import { drawWorld, newFrame, shader, skyRows } from './render.js';

export const INCARNATE_ART = Object.freeze({
  boardAt,
  drawBoards,
  drawWorld,
  lookAt,
  newFrame,
  shader,
  skyRows,
  treePicture,
  treeSize,
});
