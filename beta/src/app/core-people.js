// The people part of CORE.life: their economy and their diseases.
import { citiesFor, gdp, housed } from '../core/humans/economy.js';
import { healthy, outbreaks, rife } from '../core/humans/diseases.js';

export const ECONOMY = Object.freeze({ citiesFor, gdp, housed });
export const DISEASES = Object.freeze({ healthy, outbreaks, rife });
