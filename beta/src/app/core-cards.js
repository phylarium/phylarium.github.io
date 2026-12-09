// The cards, the saves and the planets parts of CORE (see core.js): what cards do, how old saves are brought up
// to date, and the planets beyond Earth with their content filled in.
import { CARD_BEHAVIOUR, cometsPerNight } from '../core/cards/behaviour.js';
import { arrive, habitat, lent, onPlanet, openedBy, planetOf } from '../core/planets/planets.js';
import { STEPS } from '../core/saves/steps.js';
import { dirty, mine, owes, pack, plan, serverId, unpack } from '../core/saves/sync.js';

export const CARDS = Object.freeze({ BEHAVIOUR: CARD_BEHAVIOUR, cometsPerNight });
export const SAVES = Object.freeze({ STEPS, sync: Object.freeze({ dirty, mine, owes, pack, plan, serverId, unpack }) });

/**
 * The planets' rules with the planets of the content in them.
 * @param {readonly import('../content/planets.js').Planet[]} planets
 */
export const buildPlanets = planets =>
  Object.freeze({
    list: planets,
    /** @param {string | null | undefined} id */
    of: id => planetOf(planets, id),
    arrive,
    onPlanet,
    /** @param {ReadonlySet<string>} known */
    openedBy: known => openedBy(planets, known),
    habitat,
    lent,
  });
