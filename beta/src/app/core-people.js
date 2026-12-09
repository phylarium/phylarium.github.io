// The people part of CORE.life: their economy, their diseases and their airways.
import { citiesFor, gdp, housed } from '../core/humans/economy.js';
import { routes } from '../core/humans/airways.js';
import { healthy, outbreaks, rife } from '../core/humans/diseases.js';

export const ECONOMY = Object.freeze({ citiesFor, gdp, housed });
export const DISEASES = Object.freeze({ healthy, outbreaks, rife });
export const AIRWAYS = Object.freeze({ routes });
