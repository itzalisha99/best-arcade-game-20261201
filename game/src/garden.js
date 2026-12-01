// The garden: the whole night in one state, and the one step that advances it. It owns the
// moth, the hunters, the petals, the sparks and the fireflies, and it decides the score, the
// waves, the combo and the deaths. It draws nothing and hears nothing; the renderer and the
// audio answer to the events it returns.

import { FIELD, MOTH, PETALS, WAVES, comboMult } from './config.js';
import { createMoth, feedMoth, hurtMoth, resetMoth, updateMoth } from './moth.js';
import { createPredator, gustPush, predatorGone, updatePredator } from './predators.js';
import { KIND_COCOON, KIND_DEW, KIND_GOLD, KIND_MOON, KIND_SPORE, spawnAnywhere, spawnGoldNear, spawnMoonpetal, updatePetal } from './petals.js';
import { maxPredators, predatorInterval, waveClearBonus, wavePredatorTypes, waveQuota } from './waves.js';
import { burst, createFireflies, createParticles, updateFireflies, updateParticles } from './particles.js';

export const EVENT_PETAL = 1;
export const EVENT_GOLD = 2;
export const EVENT_HIT = 4;
export const EVENT_SHIELD = 8;
export const EVENT_WAVE = 16;
export const EVENT_OVER = 32;
export const EVENT_DASH = 64;
export const EVENT_SLOW = 128;
export const EVENT_STUN = 256;
export const EVENT_COCOON = 512;
export const EVENT_GUST = 1024;

export function createGarden(random, difficulty) {
  const moth = createMoth();
  const state = {
    random,
    difficulty,
    moth,
    predators: [],
    petals: [],
    particles: createParticles(),
    fireflies: createFireflies(random, 28),
    plants: [],
    stars: [],
    score: 0,
    wave: 1,
    wavePetals: 0,
    waveQuota: waveQuota(1),
    bestWave: 1,
    petalsEaten: 0,
    goldEaten: 0,
    elapsed: 0,
    over: false,
    deathReason: '',
    slowTime: 0,
    banner: null,
    bannerTime: 0,
    flashRing: 0,
    shake: 0,
    petalTimer: 0,
    predatorTimer: 4.0,
    goldTimer: WAVES.goldInterval,
    dewTimer: WAVES.dewInterval,
    sporeTimer: WAVES.sporeInterval,
    cocoonTimer: WAVES.cocoonInterval,
    gusting: false,
  };
  // The garden's scenery is fixed for a seed: plant stems and stars placed once.
  for (let i = 0; i < 16; i += 1) {
    state.plants.push({ x: 30 + random() * (FIELD.width - 60), h: 40 + random() * 110, lean: (random() - 0.5) * 24, bloom: random() < 0.45 });
  }
  for (let i = 0; i < 90; i += 1) {
    state.stars.push({ x: random() * FIELD.width, y: random() * 300, r: 0.6 + random() * 1.4, phase: random() * Math.PI * 2 });
  }
  return state;
}

export function resetGarden(state, difficulty) {
  state.difficulty = difficulty;
  state.predators = [];
  state.petals = [];
  state.particles = createParticles();
  state.score = 0;
  state.wave = 1;
  state.wavePetals = 0;
  state.waveQuota = waveQuota(1);
  state.bestWave = 1;
  state.petalsEaten = 0;
  state.goldEaten = 0;
  state.elapsed = 0;
  state.over = false;
  state.deathReason = '';
  state.slowTime = 0;
  state.banner = null;
  state.bannerTime = 0;
  state.flashRing = 0;
  state.shake = 0;
  state.petalTimer = 0;
  state.predatorTimer = 4.0;
  state.goldTimer = WAVES.goldInterval;
  state.dewTimer = WAVES.dewInterval;
  state.sporeTimer = WAVES.sporeInterval;
  state.cocoonTimer = WAVES.cocoonInterval;
  state.gusting = false;
  resetMoth(state.moth);
  for (let i = 0; i < 3; i += 1) state.petals.push(spawnMoonpetal(state.random, state.moth));
}

function finishNight(state, reason) {
  state.over = true;
  state.deathReason = reason;
  state.bestWave = Math.max(state.bestWave, state.wave);
}

function clearWave(state) {
  const bonus = waveClearBonus(state.wave, state.moth.light);
  state.score += bonus;
  state.wave += 1;
  state.bestWave = Math.max(state.bestWave, state.wave);
  state.wavePetals = 0;
  state.waveQuota = waveQuota(state.wave);
  state.banner = { title: `WAVE ${state.wave - 1} CLEAR`, sub: `+${bonus} bonus light`, kind: 'clear' };
  state.bannerTime = 1.8;
  burst(state.particles, state.moth.x, state.moth.y, '#ffd76a', 26, 260);
  for (let i = 0; i < 2; i += 1) state.petals.push(spawnMoonpetal(state.random, state.moth));
}

function eatPetal(state, petal) {
  const moth = state.moth;
  const def = PETALS[petal.kind];
  moth.combo += 1;
  moth.petals += 1;
  state.petalsEaten += 1;
  const mult = comboMult(moth.combo);
  state.score += def.points * mult;
  feedMoth(moth, def.light);
  let event = EVENT_PETAL;
  if (petal.kind === KIND_GOLD) {
    state.goldEaten += 1;
    moth.gold += 1;
    burst(state.particles, petal.x, petal.y, '#ffc93c', 22, 240);
    event = EVENT_GOLD;
  } else if (petal.kind === KIND_DEW) {
    state.slowTime = 5;
    burst(state.particles, petal.x, petal.y, '#6ec6ff', 18, 200);
    event = EVENT_SLOW;
  } else if (petal.kind === KIND_SPORE) {
    for (const p of state.predators) p.stunned = 3;
    state.flashRing = 1;
    burst(state.particles, petal.x, petal.y, '#c77dff', 24, 260);
    event = EVENT_STUN;
  } else if (petal.kind === KIND_COCOON) {
    moth.shield = true;
    burst(state.particles, petal.x, petal.y, '#b8f28a', 18, 200);
    event = EVENT_COCOON;
  } else {
    burst(state.particles, petal.x, petal.y, '#fdf6d8', 12, 160);
  }
  if (petal.kind === KIND_MOON) {
    state.wavePetals += 1;
    if (state.wavePetals >= state.waveQuota) {
      clearWave(state);
      return event | EVENT_WAVE;
    }
  }
  return event;
}

/**
 * One fixed step. `control` is { steer, mouse, dash }. With `harmless` set (the title
 * screen's backdrop) the moth flies, petals drift and hunters circle, but nothing is eaten,
 * nothing hurts and nothing scores.
 */
export function stepGarden(state, control, dt, harmless) {
  let events = 0;
  const moth = state.moth;
  const diff = state.difficulty;
  state.elapsed += dt;
  if (state.bannerTime > 0) state.bannerTime = Math.max(0, state.bannerTime - dt);
  if (state.slowTime > 0) state.slowTime = Math.max(0, state.slowTime - dt);
  if (state.flashRing > 0) state.flashRing = Math.max(0, state.flashRing - dt * 0.7);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
  updateFireflies(state.fireflies, dt, state.elapsed);
  updateParticles(state.particles, dt);

  const drain = harmless ? 0 : diff.drain + state.wave * 0.06;
  if (updateMoth(moth, control.steer, control.mouse, control.dash, dt, drain)) events |= EVENT_DASH;
  if (!harmless && moth.light <= 0) {
    finishNight(state, 'Your light faded out — the garden went dark.');
    return events | EVENT_OVER;
  }

  // Moonpetals: keep the field fed.
  state.petalTimer -= dt;
  const moons = state.petals.filter((p) => p.active && p.kind === KIND_MOON).length;
  if (state.petalTimer <= 0 && moons < WAVES.petalKeep) {
    state.petals.push(spawnMoonpetal(state.random, moth));
    state.petalTimer = WAVES.petalInterval;
  }
  // The rare pickups, each on its own clock.
  state.goldTimer -= dt;
  if (state.goldTimer <= 0) {
    state.petals.push(spawnGoldNear(state.random, state.predators));
    state.goldTimer = WAVES.goldInterval;
  }
  state.dewTimer -= dt;
  if (state.dewTimer <= 0) {
    state.petals.push(spawnAnywhere(state.random, KIND_DEW));
    state.dewTimer = WAVES.dewInterval;
  }
  state.sporeTimer -= dt;
  if (state.sporeTimer <= 0) {
    state.petals.push(spawnAnywhere(state.random, KIND_SPORE));
    state.sporeTimer = WAVES.sporeInterval;
  }
  state.cocoonTimer -= dt;
  if (state.cocoonTimer <= 0 && !moth.shield) {
    state.petals.push(spawnAnywhere(state.random, KIND_COCOON));
    state.cocoonTimer = WAVES.cocoonInterval;
  }

  // Hunters arrive faster every wave.
  state.predatorTimer -= dt;
  if (state.predatorTimer <= 0) {
    const alive = state.predators.filter((p) => p.active).length;
    if (alive < maxPredators(state.wave)) {
      const types = wavePredatorTypes(state.wave);
      const type = types[Math.floor(state.random() * types.length)];
      state.predators.push(createPredator(type, state.random, state.wave, diff.speed));
    }
    state.predatorTimer = predatorInterval(state.wave, diff.spawn);
  }

  const slow = state.slowTime > 0 ? 0.45 : 1;
  state.gusting = false;
  for (const p of state.predators) {
    if (!p.active) continue;
    updatePredator(p, moth, dt, slow);
    if (gustPush(p, moth, dt)) {
      state.gusting = true;
      events |= EVENT_GUST;
    }
  }
  state.predators = state.predators.filter((p) => !predatorGone(p));

  // Petals drift, fade, and are eaten.
  for (const petal of state.petals) {
    if (!petal.active) continue;
    updatePetal(petal, dt);
    if (!petal.active) continue;
    if (harmless) continue;
    const dx = petal.x - moth.x;
    const dy = petal.y - moth.y;
    const reach = petal.radius + MOTH.radius;
    if (dx * dx + dy * dy < reach * reach) {
      petal.active = false;
      events |= eatPetal(state, petal);
      if (state.over) return events | EVENT_OVER;
    }
  }
  state.petals = state.petals.filter((p) => p.active);

  // A hunter's touch.
  if (!harmless) {
    for (const p of state.predators) {
      if (!p.active || p.type === 'gust') continue;
      const dx = p.x - moth.x;
      const dy = p.y - moth.y;
      const reach = p.radius + MOTH.radius - 6;
      if (dx * dx + dy * dy < reach * reach) {
        const result = hurtMoth(moth, p.type);
        if (result === 'shield') {
          events |= EVENT_SHIELD;
          burst(state.particles, moth.x, moth.y, '#b8f28a', 20, 220);
        } else if (result === 'hit') {
          events |= EVENT_HIT;
          state.shake = 1;
          burst(state.particles, moth.x, moth.y, '#ff3b30', 18, 240);
        } else if (result === 'dead') {
          const names = { bat: 'The bat caught you in the dark', spider: 'The spider snatched you from the ground', owl: 'The owl dived out of the night and took you' };
          finishNight(state, `${names[p.type] ?? 'The night caught you'}.`);
          return events | EVENT_OVER;
        }
        break;
      }
    }
  }
  return events;
}
