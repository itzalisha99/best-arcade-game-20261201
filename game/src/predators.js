// The night's hunters. Four kinds, each with its own way of moving, so the player reads the
// threat from its shape and motion: a bat that swoops in a weaving line, a spider that crawls
// the ground and leaps, an owl that perches, glares, then dives at where you were, and a wind
// gust that shoves you across the garden instead of biting. Predators never damage the moth
// here; the garden checks the touch and calls hurtMoth.

import { FIELD, PREDATORS } from './config.js';

export const PREDATOR_BAT = 'bat';
export const PREDATOR_SPIDER = 'spider';
export const PREDATOR_OWL = 'owl';
export const PREDATOR_GUST = 'gust';

export function createPredator(type, random, wave, speedScale) {
  const def = PREDATORS[type];
  const p = {
    type,
    active: true,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    t: 0,
    state: 'hunt',
    tx: 0,
    ty: 0,
    radius: def.radius,
    speed: (def.baseSpeed ?? def.speed) * speedScale + (def.speedPerWave ?? 0) * (wave - 1),
    wobble: random() * Math.PI * 2,
    leapTimer: 2 + random() * 2,
    stunned: 0,
  };
  if (type === PREDATOR_BAT) {
    const side = random();
    if (side < 0.5) {
      p.x = -30;
      p.y = 80 + random() * 300;
    } else {
      p.x = FIELD.width + 30;
      p.y = 80 + random() * 300;
    }
  } else if (type === PREDATOR_SPIDER) {
    p.x = random() < 0.5 ? -24 : FIELD.width + 24;
    p.y = FIELD.groundY - 14;
  } else if (type === PREDATOR_OWL) {
    p.x = 120 + random() * (FIELD.width - 240);
    p.y = -40;
    p.state = 'perch';
  } else {
    // Gust: a wall of wind that sweeps the whole garden sideways.
    p.left = random() < 0.5;
    p.x = p.left ? -PREDATORS.gust.width : FIELD.width;
    p.y = 120 + random() * (FIELD.groundY - 260);
    p.vx = (p.left ? 1 : -1) * PREDATORS.gust.speed;
    p.radius = 0;
  }
  return p;
}

/** Move one predator for a step. `slow` is the time-scale for predators (dew drop), `stun` freezes them. */
export function updatePredator(p, moth, dt, slow) {
  p.t += dt;
  if (p.stunned > 0) {
    p.stunned = Math.max(0, p.stunned - dt);
    return;
  }
  const step = dt * slow;
  if (p.type === PREDATOR_BAT) {
    const dx = moth.x - p.x;
    const dy = moth.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const wob = Math.sin(p.t * 5 + p.wobble) * 90;
    const px = -dy / dist;
    const py = dx / dist;
    p.vx = (dx / dist) * p.speed + px * wob;
    p.vy = (dy / dist) * p.speed + py * wob;
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.y = Math.min(FIELD.groundY - 20, Math.max(30, p.y));
  } else if (p.type === PREDATOR_SPIDER) {
    const dx = moth.x - p.x;
    const dir = dx === 0 ? 0 : dx / Math.abs(dx);
    p.leapTimer -= step;
    if (p.vy !== 0 || p.y < FIELD.groundY - 14) {
      // Mid-leap: gravity brings the spider back to the ground.
      p.vy += 1400 * step;
      p.y += p.vy * step;
      if (p.y >= FIELD.groundY - 14) {
        p.y = FIELD.groundY - 14;
        p.vy = 0;
      }
    } else if (Math.abs(dx) < 60 && p.leapTimer <= 0) {
      p.vy = -PREDATORS.spider.leapSpeed;
      p.leapTimer = 2 + Math.random() * 1.5;
    }
    p.x += dir * p.speed * step;
  } else if (p.type === PREDATOR_OWL) {
    if (p.state === 'perch') {
      const targetY = 56;
      p.y += (targetY - p.y) * Math.min(1, step * 2);
      p.x += Math.sin(p.t * 1.4) * 18 * step;
      if (p.t > 1.6) {
        p.state = 'aim';
        p.t = 0;
        p.tx = moth.x;
        p.ty = moth.y;
      }
    } else if (p.state === 'aim') {
      // Telegraph: the owl holds still and glares, so the dive can be dodged.
      if (p.t > PREDATORS.owl.telegraph) {
        p.state = 'dive';
        p.t = 0;
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx = (dx / dist) * PREDATORS.owl.diveSpeed;
        p.vy = (dy / dist) * PREDATORS.owl.diveSpeed;
      }
    } else if (p.state === 'dive') {
      p.x += p.vx * step;
      p.y += p.vy * step;
      if (p.y > FIELD.groundY - 30 || p.t > 1.4) {
        p.state = 'climb';
        p.t = 0;
      }
    } else {
      p.y -= 260 * step;
      p.x += Math.sin(p.t * 3) * 40 * step;
      if (p.y < -50) {
        p.active = false;
      }
    }
  } else if (p.type === PREDATOR_GUST) {
    p.x += p.vx * step;
    if ((p.left && p.x > FIELD.width + PREDATORS.gust.width) || (!p.left && p.x < -PREDATORS.gust.width * 2)) {
      p.active = false;
    }
  }
}

/** Is the predator off the field for good (a gust that swept past, an owl that flew home)? */
export function predatorGone(p) {
  return !p.active;
}

/** Push the moth sideways while it stands inside a gust. Returns true while pushing. */
export function gustPush(p, moth, dt) {
  if (p.type !== PREDATOR_GUST || !p.active) return false;
  const half = PREDATORS.gust.width / 2;
  const top = p.y - PREDATORS.gust.height / 2;
  const bottom = p.y + PREDATORS.gust.height / 2;
  if (moth.x > p.x - half && moth.x < p.x + half && moth.y > top && moth.y < bottom) {
    moth.vx += (p.left ? 1 : -1) * PREDATORS.gust.push * dt;
    return true;
  }
  return false;
}
