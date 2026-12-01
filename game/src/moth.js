// The glowmoth: one entity, and everything about flying it. It steers toward the cursor or
// the held keys, dashes in a burst that costs a little light, and its light is its life: the
// garden drains it every second and a predator's touch tears a chunk out of it. A cocoon
// shield eats one hit instead of the moth. This file knows nothing about predators or petals;
// the garden decides when the moth is hurt or fed.

import { FIELD, MOTH } from './config.js';

export function createMoth() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    light: MOTH.startLight,
    dashTime: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: -1,
    shield: false,
    invuln: 0,
    combo: 0,
    petals: 0,
    gold: 0,
    wingPhase: 0,
  };
}

export function resetMoth(moth) {
  moth.x = FIELD.width / 2;
  moth.y = FIELD.height / 2;
  moth.vx = 0;
  moth.vy = 0;
  moth.angle = -Math.PI / 2;
  moth.light = MOTH.startLight;
  moth.dashTime = 0;
  moth.dashCooldown = 0;
  moth.dashDirX = 0;
  moth.dashDirY = -1;
  moth.shield = false;
  moth.invuln = 0;
  moth.combo = 0;
  moth.petals = 0;
  moth.gold = 0;
  moth.wingPhase = 0;
}

/**
 * Fly one step. `steer` is the normalised key vector (or {0,0}); `mouse` is the cursor in
 * playfield coordinates with an `active` flag; `dash` asks for a dash this step. `drain` is
 * light lost per second. Returns true when a dash fired.
 */
export function updateMoth(moth, steer, mouse, dash, dt, drain) {
  moth.wingPhase += dt * 16;
  if (moth.invuln > 0) moth.invuln = Math.max(0, moth.invuln - dt);
  if (moth.dashCooldown > 0) moth.dashCooldown = Math.max(0, moth.dashCooldown - dt);
  moth.light = Math.max(0, moth.light - drain * dt);

  let fired = false;
  if (dash && moth.dashCooldown <= 0 && moth.light > MOTH.dashCost) {
    // Dash along the steering direction, or toward the cursor, or the way the moth faces.
    let dx = steer.x;
    let dy = steer.y;
    if (dx === 0 && dy === 0 && mouse.active) {
      dx = mouse.x - moth.x;
      dy = mouse.y - moth.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        dx /= len;
        dy /= len;
      } else {
        dx = Math.cos(moth.angle);
        dy = Math.sin(moth.angle);
      }
    } else if (dx === 0 && dy === 0) {
      dx = Math.cos(moth.angle);
      dy = Math.sin(moth.angle);
    }
    moth.dashDirX = dx;
    moth.dashDirY = dy;
    moth.dashTime = MOTH.dashTime;
    moth.dashCooldown = MOTH.dashCooldown;
    moth.light = Math.max(0, moth.light - MOTH.dashCost);
    fired = true;
  }

  if (moth.dashTime > 0) {
    moth.dashTime = Math.max(0, moth.dashTime - dt);
    moth.vx = moth.dashDirX * MOTH.dashSpeed;
    moth.vy = moth.dashDirY * MOTH.dashSpeed;
  } else if (steer.x !== 0 || steer.y !== 0) {
    moth.vx += steer.x * MOTH.accel * dt;
    moth.vy += steer.y * MOTH.accel * dt;
  } else if (mouse.active) {
    const dx = mouse.x - moth.x;
    const dy = mouse.y - moth.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      const pull = Math.min(1, dist / 160);
      moth.vx += (dx / dist) * MOTH.accel * pull * dt;
      moth.vy += (dy / dist) * MOTH.accel * pull * dt;
    }
  }

  // Drag, then clamp to top speed and to the field.
  const drag = Math.max(0, 1 - MOTH.drag * dt);
  moth.vx *= drag;
  moth.vy *= drag;
  const speed = Math.hypot(moth.vx, moth.vy);
  const cap = moth.dashTime > 0 ? MOTH.dashSpeed : MOTH.topSpeed;
  if (speed > cap) {
    moth.vx = (moth.vx / speed) * cap;
    moth.vy = (moth.vy / speed) * cap;
  }
  moth.x = Math.min(FIELD.width - MOTH.radius, Math.max(MOTH.radius, moth.x + moth.vx * dt));
  moth.y = Math.min(FIELD.height - MOTH.radius, Math.max(MOTH.radius, moth.y + moth.vy * dt));
  if (speed > 24) moth.angle = Math.atan2(moth.vy, moth.vx);
  return fired;
}

/**
 * A predator touched the moth. A shield eats the hit; otherwise light is torn away, the combo
 * breaks and the moth is briefly untouchable. Returns 'shield', 'hit' or 'dead'.
 */
export function hurtMoth(moth, reason) {
  if (moth.invuln > 0) return 'none';
  if (moth.shield) {
    moth.shield = false;
    moth.invuln = MOTH.invulnTime;
    return 'shield';
  }
  moth.light = Math.max(0, moth.light - MOTH.hitLoss);
  moth.combo = 0;
  moth.invuln = MOTH.invulnTime;
  return moth.light <= 0 ? 'dead' : 'hit';
}

/** Feed the moth light from a petal, never above the maximum. */
export function feedMoth(moth, light) {
  moth.light = Math.min(MOTH.lightMax, moth.light + light);
}
