// The village part of CORE.life: the village people build by themselves.
import { allBuilt, buildOn, built, finished, pickSite, toBegin } from '../core/humans/landmarks.js';

import { afloat, fishing, lanes } from '../core/humans/sealanes.js';
import { grown, skyline } from '../core/humans/skyline.js';
import { AIRWAYS, DISEASES, ECONOMY } from './core-people.js';

export const LANDMARKS = Object.freeze({ allBuilt, buildOn, built, finished, pickSite, toBegin });
export const SKYLINE = Object.freeze({ grown, skyline });
export { AIRWAYS, DISEASES, ECONOMY };
export const SEALANES = Object.freeze({ afloat, fishing, lanes });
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
});
