// CORE: the rules of the world that have moved out of the old scripts (the planets among them), as the old scripts call them (see
// legacy.js, which puts it on their scope).
import { runIn } from '../adapters/disaster-effects.js';
import { buildPlanets, CARDS, SAVES } from './core-cards.js';
import { buildDisasters } from './core-disasters.js';
import { LIFE } from './core-life.js';
import { atomOf, buildable, EMPTY, MOST, shells, withPart } from '../core/chemistry/build.js';

/**
 * The rules the old scripts call, with what they need from the content already filled in.
 * @param {import('../content/content.js').Content} content
 */
export const buildCore = content =>
  Object.freeze({
    cards: CARDS,
    saves: SAVES,
    planets: buildPlanets(content.planets),
    effects: Object.freeze({ runIn }),
    life: LIFE,
    chemistry: Object.freeze({ atomOf, buildable, EMPTY, MOST, shells, withPart }),
    disasters: buildDisasters(content),
  });
/** @typedef {ReturnType<typeof buildCore>} Core */
