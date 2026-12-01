// The garden's pickups. Moonpetals are the moth's food and its light; gold petals pay for
// risk by blooming close to a predator; dew slows the night, a flash spore freezes the
// hunters, and a cocoon wraps the moth in a shield that eats one hit. Petals drift, bob and
// fade; none of them hurt anything.

import { FIELD, PETALS } from './config.js';

export const KIND_MOON = 'moon';
export const KIND_GOLD = 'gold';
export const KIND_DEW = 'dew';
export const KIND_SPORE = 'spore';
export const KIND_COCOON = 'cocoon';

export function createPetal(kind, x, y) {
  const def = PETALS[kind];
  return {
    kind,
    active: true,
    x,
    y,
    baseY: y,
    t: 0,
    life: def.life,
    radius: def.radius,
    bob: Math.random() * Math.PI * 2,
  };
}

/** A moonpetal somewhere open in the garden, never right on the ground or the moth's face. */
export function spawnMoonpetal(random, moth) {
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 8; tries += 1) {
    x = 60 + random() * (FIELD.width - 120);
    y = 90 + random() * (FIELD.groundY - 180);
    if (Math.hypot(x - moth.x, y - moth.y) > 120) break;
  }
  return createPetal(KIND_MOON, x, y);
}

/** A gold petal blooms dangerously close to a hunter: the risk is the point. */
export function spawnGoldNear(random, predators) {
  const hunters = predators.filter((p) => p.active && p.type !== 'gust');
  if (hunters.length === 0) return createPetal(KIND_GOLD, 80 + random() * (FIELD.width - 160), 120 + random() * 300);
  const hunter = hunters[Math.floor(random() * hunters.length)];
  const angle = random() * Math.PI * 2;
  const dist = 70 + random() * 60;
  const x = Math.min(FIELD.width - 40, Math.max(40, hunter.x + Math.cos(angle) * dist));
  const y = Math.min(FIELD.groundY - 40, Math.max(70, hunter.y + Math.sin(angle) * dist));
  return createPetal(KIND_GOLD, x, y);
}

/** Anywhere open, for the rare pickups. */
export function spawnAnywhere(random, kind) {
  return createPetal(kind, 70 + random() * (FIELD.width - 140), 90 + random() * (FIELD.groundY - 190));
}

/** Bob and fade one petal; returns false when its life runs out. */
export function updatePetal(petal, dt) {
  petal.t += dt;
  petal.life -= dt;
  petal.y = petal.baseY + Math.sin(petal.t * 2 + petal.bob) * 5;
  if (petal.life <= 0) petal.active = false;
  return petal.active;
}
