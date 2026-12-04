// The village's own screen (village-view.js) as the game uses it: a set of layers drawn still once and moving each
// frame, gathered into one frozen toolkit, so the bridge to the old scripts (src/app/core-village.js) takes it in
// one import.
import { VH, VILLAGE_LAYERS, VW, V_CLOUDS, drawVillageBack, frameOf } from './village-scene.js';
import { drawBuilt } from './village-built.js';
import { drawLive } from './village-live.js';

/** The village screen's layers and how to draw them: the still ones, what is built, and the moving ones. */
export const VILLAGE_ART = Object.freeze({
  LAYERS: VILLAGE_LAYERS,
  PIC: Object.freeze({ w: VW, h: VH }),
  CLOUD_BAND: V_CLOUDS,
  frameOf,
  drawBack: drawVillageBack,
  drawBuilt,
  drawLive,
});
