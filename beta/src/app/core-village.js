// The village part of CORE.life: the village people build by themselves, and its own screen.
import { VILLAGE_ART } from '../adapters/scene-art/art.js';
import { allBuilt, buildOn, built, finished, pickSite, toBegin } from '../core/humans/landmarks.js';

import { grown, skyline } from '../core/humans/skyline.js';

export const LANDMARKS = Object.freeze({ allBuilt, buildOn, built, finished, pickSite, toBegin });
export const SKYLINE = Object.freeze({ grown, skyline });
import {
  BUILDINGS,
  BUILDING_ORDER,
  REACH,
  RING,
  build,
  buildable,
  canBuild,
  canPlace,
  fromSave,
  gather,
  grow,
  levelOf,
  needsSpot,
  newVillage,
  nextCost,
  perDay,
  storeOf,
} from '../core/humans/village.js';

export const VILLAGE = Object.freeze({
  BUILDINGS,
  BUILDING_ORDER,
  REACH,
  RING,
  build,
  buildable,
  canBuild,
  canPlace,
  fromSave,
  gather,
  grow,
  levelOf,
  needsSpot,
  newVillage,
  nextCost,
  perDay,
  storeOf,
  villageArt: VILLAGE_ART,
});
