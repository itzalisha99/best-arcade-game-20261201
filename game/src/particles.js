// Sparks and drifting light: the burst when a petal is eaten, the flash of a hit, the
// fireflies that wander the garden all night. Particles are a fixed pool, allocated once, so
// a busy frame never allocates.

import { FIELD } from './config.js';

const POOL = 240;

export function createParticles() {
  const pool = [];
  for (let i = 0; i < POOL; i += 1) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  return pool;
}

function freeParticle(pool) {
  for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
  return null;
}

/** A burst of sparks from a point, in one colour. */
export function burst(pool, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const p = freeParticle(pool);
    if (p === null) return;
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * v;
    p.vy = Math.sin(angle) * v;
    p.maxLife = 0.5 + Math.random() * 0.5;
    p.life = p.maxLife;
    p.size = 2 + Math.random() * 3;
    p.color = color;
  }
}

export function updateParticles(pool, dt) {
  for (let i = 0; i < pool.length; i += 1) {
    const p = pool[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
}

/** The garden's fireflies: slow, wandering points of light that never interact with play. */
export function createFireflies(random, count) {
  const flies = [];
  for (let i = 0; i < count; i += 1) {
    flies.push({
      x: random() * FIELD.width,
      y: 60 + random() * (FIELD.groundY - 120),
      phase: random() * Math.PI * 2,
      speed: 0.3 + random() * 0.7,
      size: 1.5 + random() * 2,
    });
  }
  return flies;
}

export function updateFireflies(flies, dt, time) {
  for (const fly of flies) {
    fly.x += Math.sin(time * fly.speed + fly.phase) * 14 * dt;
    fly.y += Math.cos(time * fly.speed * 0.8 + fly.phase) * 10 * dt;
    if (fly.x < 0) fly.x = FIELD.width;
    if (fly.x > FIELD.width) fly.x = 0;
    if (fly.y < 40) fly.y = 40;
    if (fly.y > FIELD.groundY) fly.y = FIELD.groundY;
  }
}
