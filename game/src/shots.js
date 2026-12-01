// The screenshot scenes behind ?shot=cover|wave|powerup|end. Each one plays the real rules
// forward from a fresh garden for a fixed time, steered by a simple autopilot (chase the
// nearest petal, dash away when a hunter closes in), so the frame is what a real game looks
// like and the same seed always gives the same frame. The cover scene then nudges the real
// entities into a photogenic arrangement — a gold petal ahead of a mid-dash moth, a bat
// closing in, the combo lit — without inventing anything the game cannot do.

import { FIELD, MOTH, STEP } from './config.js';
import { resetGarden, stepGarden } from './garden.js';
import { createPredator } from './predators.js';
import { createPetal } from './petals.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 42;
const WAVE_SECONDS = 78;
const POWERUP_SECONDS = 30;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest petal, or away from a hunter that gets too close. */
function autopilot(state, reckless) {
  const moth = state.moth;
  let target = null;
  for (const petal of state.petals) {
    if (!petal.active) continue;
    const score = petal.kind === 'gold' ? 0 : 1;
    if (target === null || (score < target.score) || (score === target.score && petal.y > target.petal.y)) {
      target = { petal, score };
    }
  }
  let dx = 0;
  let dy = 0;
  if (target !== null) {
    dx = target.petal.x - moth.x;
    dy = target.petal.y - moth.y;
  }
  let dash = false;
  if (!reckless) {
    for (const p of state.predators) {
      if (!p.active || p.type === 'gust') continue;
      const dist = Math.hypot(p.x - moth.x, p.y - moth.y);
      if (dist < 150) {
        dx = moth.x - p.x;
        dy = moth.y - p.y;
        if (dist < 110 && moth.dashCooldown <= 0) dash = true;
      }
    }
  }
  const len = Math.hypot(dx, dy);
  const steer = len > 4 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
  return { steer, mouse: { x: moth.x, y: moth.y, active: false }, dash };
}

function runFor(state, seconds, reckless) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const control = autopilot(state, reckless);
    if (stepGarden(state, control, STEP, false) & 32) return true;
  }
  return state.over;
}

function nearestPetal(state, kind) {
  let best = null;
  for (const petal of state.petals) {
    if (!petal.active || (kind !== undefined && petal.kind !== kind)) continue;
    if (best === null || petal.y > best.y) best = petal;
  }
  return best;
}

/**
 * Set the garden to the named scene and return the screen to draw over it and the best score
 * to show. Any other name stages the title backdrop.
 */
export function stageShot(name, state) {
  resetGarden(state, state.difficulty);
  if (name === 'cover') {
    runFor(state, COVER_SECONDS, false);
    // Photogenic nudge: a gold petal ahead of the moth, the moth mid-dash toward it, a bat
    // closing in, and a live combo.
    const moth = state.moth;
    const gold = nearestPetal(state, 'gold') ?? createPetal('gold', moth.x + 150, moth.y - 60);
    if (!state.petals.includes(gold)) state.petals.push(gold);
    gold.x = Math.min(FIELD.width - 60, moth.x + 150);
    gold.y = Math.max(80, moth.y - 60);
    moth.dashDirX = 0.85;
    moth.dashDirY = -0.5;
    moth.dashTime = MOTH.dashTime * 0.7;
    moth.dashCooldown = MOTH.dashCooldown * 0.5;
    moth.combo = 6;
    moth.light = Math.max(moth.light, 68);
    const bat = createPredator('bat', state.random, Math.max(3, state.wave), state.difficulty.speed);
    bat.x = moth.x - 240;
    bat.y = moth.y - 90;
    state.predators.push(bat);
    state.score = Math.max(state.score, 1240);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'wave') {
    runFor(state, WAVE_SECONDS, false);
    // A later wave, several hunters, and a flash burst going off.
    while (state.predators.filter((p) => p.active).length < 5) {
      state.predators.push(createPredator('bat', state.random, state.wave, state.difficulty.speed));
    }
    state.flashRing = 1;
    for (const p of state.predators) p.stunned = 2;
    state.moth.combo = 4;
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'powerup') {
    runFor(state, POWERUP_SECONDS, false);
    // The cocoon shield up and dew's slow time running.
    state.moth.shield = true;
    state.slowTime = 4;
    const dew = createPetal('dew', state.moth.x + 120, state.moth.y - 40);
    state.petals.push(dew);
    state.moth.combo = 3;
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    const died = runFor(state, END_LIMIT_SECONDS, true);
    if (!died) {
      // The reckless pilot survived the cap: end it honestly, by starving the light.
      state.moth.light = 0;
      stepGarden(state, autopilot(state, true), STEP, false);
    }
    return { screen: SCREEN_OVER, best: Math.max(state.score, 0) };
  }
  for (let i = 0; i < 5 / STEP; i += 1) {
    stepGarden(state, { steer: { x: 0, y: 0 }, mouse: { x: FIELD.width / 2, y: FIELD.height / 2, active: false }, dash: false }, STEP, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
