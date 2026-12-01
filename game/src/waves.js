// The wave plan: what each wave asks for and what it throws at the moth. A wave is cleared
// by eating its quota of moonpetals; each wave adds a predator kind, quickens the hunters and
// shortens the time between them. After the eighth wave the night never ends — it only gets
// faster — and the wave number keeps climbing.

import { WAVES } from './config.js';

export function waveQuota(wave) {
  return WAVES.quotaBase + WAVES.quotaPerWave * wave;
}

/** Which hunters may appear in this wave. */
export function wavePredatorTypes(wave) {
  const types = ['bat'];
  if (wave >= 2) types.push('spider');
  if (wave >= 3) types.push('owl');
  if (wave >= 4) types.push('gust');
  return types;
}

/** Seconds between predator arrivals, shorter every wave. */
export function predatorInterval(wave, spawnScale) {
  return Math.max(WAVES.predatorMin, WAVES.predatorBase - WAVES.predatorPerWave * wave) * spawnScale;
}

export function maxPredators(wave) {
  return Math.min(WAVES.maxPredators, 2 + wave);
}

/** Points for clearing a wave: the wave itself plus the light the moth still carries. */
export function waveClearBonus(wave, light) {
  return 100 * wave + Math.round(light) * 2;
}
