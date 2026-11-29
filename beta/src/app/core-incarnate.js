// INCARNATE: walking the planet in first person (incarnate.js), as the old scripts call it: the ground round the
// player, how they walk, who lives there, the village standing in it, and how it is all drawn.
import { INCARNATE_ART } from '../adapters/incarnate/kit.js';
import { CELL, buildGround, treesOf } from '../core/incarnate/ground.js';
import { livingAt } from '../core/incarnate/life.js';
import { eyeAt, facing, groundHeight, inWater, walk } from '../core/incarnate/walk.js';
import { FIELD, layoutOf, pushOut, solidsOf, stakesOf, stampGround, villagersAt } from '../core/incarnate/village.js';

export const INCARNATE = Object.freeze({
  CELL,
  buildGround,
  treesOf,
  livingAt,
  eyeAt,
  facing,
  groundHeight,
  inWater,
  walk,
  village: Object.freeze({ FIELD, layoutOf, pushOut, solidsOf, stakesOf, stampGround, villagersAt }),
  art: INCARNATE_ART,
});
