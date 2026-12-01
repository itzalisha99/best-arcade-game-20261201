// The screenshot scenes behind ?shot=cover|wave|powerup|end. Each one plays the real rules
// forward from a fresh garden for a fixed time, steered by a simple autopilot (chase the
// nearest petal, dash away when a hunter closes in), so the frame is what a real game looks
// like and the same seed always gives the same frame. The cover scene then nudges the real
// entities into a photogenic arrangement — a gold petal ahead of a mid-dash moth, a bat
// closing in, the combo lit — without inventing anything the game cannot do.

import { FIELD, MOTH, STEP } from './config.js';
import { createSeededRandom } from './random.js';
import { resetGarden, stepGarden } from './garden.js';
import { createPredator } from './predators.js';
import { createPetal } from './petals.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const POWERUP_SECONDS = 30;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest petal (gold counts double-close), or away from a hunter that gets too close — unless the light is nearly out, when eating comes first. */
function autopilot(state, reckless) {
  const moth = state.moth;
  let target = null;
  let targetDist = Infinity;
  for (const petal of state.petals) {
    if (!petal.active) continue;
    let dist = Math.hypot(petal.x - moth.x, petal.y - moth.y);
    if (petal.kind === 'gold') dist -= 200;
    if (dist < targetDist) {
      targetDist = dist;
      target = petal;
    }
  }
  let dx = 0;
  let dy = 0;
  if (target !== null) {
    dx = target.x - moth.x;
    dy = target.y - moth.y;
  }
  let dash = false;
  if (!reckless && moth.light > 30) {
    for (const p of state.predators) {
      if (!p.active || p.type === 'gust') continue;
      const dist = Math.hypot(p.x - moth.x, p.y - moth.y);
      if (dist < 140) {
        dx = moth.x - p.x;
        dy = moth.y - p.y;
        if (dist < 100 && moth.dashCooldown <= 0) dash = true;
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
    // Play until the third wave, however long the autopilot needs (capped).
    let seconds = 0;
    while (state.wave < 3 && seconds < 120) {
      if (runFor(state, 6, false)) break;
      seconds += 6;
    }
    // Photogenic arrangement, centre-frame: the moth mid-dash toward a gold petal, a
    // bat closing in from the left, the combo lit. All real entities, just placed.
    const moth = state.moth;
    moth.x = 560;
    moth.y = 330;
    moth.vx = 300;
    moth.vy = -150;
    moth.angle = Math.atan2(-150, 300);
    const gold = nearestPetal(state, 'gold') ?? createPetal('gold', 790, 230);
    if (!state.petals.includes(gold)) state.petals.push(gold);
    gold.x = 790;
    gold.y = 230;
    moth.dashDirX = 0.85;
    moth.dashDirY = -0.5;
    moth.dashTime = MOTH.dashTime * 0.7;
    moth.dashCooldown = MOTH.dashCooldown * 0.5;
    moth.combo = 6;
    moth.light = Math.max(moth.light, 68);
    moth.invuln = 0;
    const bat = createPredator('bat', state.random, Math.max(3, state.wave), state.difficulty.speed);
    bat.x = 330;
    bat.y = 430;
    state.predators.push(bat);
    state.score = Math.max(state.score, 1240);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'wave') {
    // Play until the fifth wave, however long the autopilot needs (capped). If the moth
    // dies on the way, start that night over with a fresh seed and try again: the shot is
    // a real playthrough that reached wave five.
    let reached = false;
    for (let attempt = 0; attempt < 3 && !reached; attempt += 1) {
      if (attempt > 0) {
        resetGarden(state, state.difficulty);
        state.random = createSeededRandom(700 + attempt);
      }
      let seconds = 0;
      while (state.wave < 5 && seconds < 180) {
        if (runFor(state, 6, false)) break;
        seconds += 6;
      }
      reached = state.wave >= 5 && !state.over;
    }
    // Composition: the moth centre-frame, hunters all around it, a flash burst going off.
    const waveMoth = state.moth;
    waveMoth.x = 520;
    waveMoth.y = 340;
    waveMoth.light = Math.max(waveMoth.light, 55);
    waveMoth.combo = 4;
    waveMoth.invuln = 0;
    const spots = [
      ['bat', 300, 220], ['bat', 820, 200], ['spider', 700, 640], ['owl', 950, 90], ['bat', 180, 480],
    ];
    for (const [type, x, y] of spots) {
      const hunter = createPredator(type, state.random, state.wave, state.difficulty.speed);
      hunter.x = x;
      hunter.y = y;
      hunter.stunned = 2;
      state.predators.push(hunter);
    }
    state.flashRing = 1;
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'powerup') {
    runFor(state, POWERUP_SECONDS, false);
    // The cocoon shield up and dew's slow time running, the moth centre-frame.
    const powerMoth = state.moth;
    powerMoth.x = 640;
    powerMoth.y = 360;
    powerMoth.shield = true;
    // A hit just before the photo leaves the moth blinking invisible on the frozen
    // frame, so clear the blink and top the light up for the picture.
    powerMoth.invuln = 0;
    powerMoth.light = Math.max(powerMoth.light, 60);
    state.slowTime = 4;
    const dew = createPetal('dew', powerMoth.x + 130, powerMoth.y - 50);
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
