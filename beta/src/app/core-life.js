// The life part of CORE: who lives on a square of the close-up, and the tree of life (where each species sits,
// and the tree drawn as HTML), how many people the planet feeds, their village and their landmarks.
import { treeCentre, treeHtml } from '../adapters/tree-view.js';
import { animalAt, dweller } from '../core/life/habitat.js';
import { treeLayout } from '../core/life/tree-layout.js';
import { carrying, fed, peopleStep, settlement, wildShares } from '../core/humans/people.js';
import { AIRWAYS, DISEASES, ECONOMY, LANDMARKS, SEALANES, SKYLINE, VILLAGE } from './core-village.js';

export const LIFE = Object.freeze({
  dweller,
  animalAt,
  treeLayout,
  treeHtml,
  treeCentre,
  carrying,
  fed,
  peopleStep,
  settlement,
  wildShares,
  village: VILLAGE,
  landmarks: LANDMARKS,
  skyline: SKYLINE,
  sealanes: SEALANES,
  airways: AIRWAYS,
  economy: ECONOMY,
  diseases: DISEASES,
});
