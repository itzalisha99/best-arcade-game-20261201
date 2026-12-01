// Drawing only: the garden's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Everything is drawn in canvas code:
// the indigo night, the moon, the plants, the glowing moth and its ring of light, the
// red-eyed hunters, the petals. Text that holds a number is rebuilt only when the number
// changes, so a frame allocates nothing.

import { DIFFICULTIES, FIELD, FONT, MOTH, PALETTE, comboMult } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const LANTERNS = 5;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const petalsLabel = cachedLabel('PETALS EATEN ');
  const waveBestLabel = cachedLabel('BEST WAVE ');
  const lightLabel = cachedLabel('LIGHT ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of state.stars) {
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 1.5 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe6ff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // The moon, high on the right, with a soft halo.
    const moonX = 1120;
    const moonY = 96;
    const halo = context.createRadialGradient(moonX, moonY, 10, moonX, moonY, 130);
    halo.addColorStop(0, 'rgba(245, 239, 200, 0.35)');
    halo.addColorStop(1, 'rgba(245, 239, 200, 0)');
    context.fillStyle = halo;
    context.fillRect(moonX - 130, moonY - 130, 260, 260);
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(moonX, moonY, 44, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(190, 180, 130, 0.5)';
    context.beginPath();
    context.arc(moonX - 14, moonY - 8, 8, 0, Math.PI * 2);
    context.arc(moonX + 12, moonY + 12, 6, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlants(state) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    for (const plant of state.plants) {
      const topY = FIELD.groundY - plant.h;
      context.strokeStyle = plant.bloom ? PALETTE.plant : PALETTE.plantDark;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(plant.x, FIELD.groundY + 8);
      context.quadraticCurveTo(plant.x + plant.lean * 0.4, (FIELD.groundY + topY) / 2, plant.x + plant.lean, topY);
      context.stroke();
      context.fillStyle = plant.bloom ? PALETTE.plant : PALETTE.plantDark;
      context.beginPath();
      context.ellipse(plant.x + plant.lean - 10, topY + 22, 12, 5, -0.6, 0, Math.PI * 2);
      context.ellipse(plant.x + plant.lean + 10, topY + 40, 12, 5, 0.6, 0, Math.PI * 2);
      context.fill();
      if (plant.bloom) {
        context.fillStyle = 'rgba(253, 246, 216, 0.75)';
        context.beginPath();
        context.arc(plant.x + plant.lean, topY, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFireflies(state) {
    for (const fly of state.fireflies) {
      const glow = 0.35 + 0.4 * Math.abs(Math.sin(state.elapsed * 2 + fly.phase));
      context.globalAlpha = glow;
      context.fillStyle = '#ffe9a3';
      context.beginPath();
      context.arc(fly.x, fly.y, fly.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPetals(state) {
    for (const petal of state.petals) {
      if (!petal.active) continue;
      const fade = Math.min(1, petal.life / 2);
      context.globalAlpha = fade;
      const glow = context.createRadialGradient(petal.x, petal.y, 2, petal.x, petal.y, petal.radius + 14);
      if (petal.kind === 'moon') {
        glow.addColorStop(0, 'rgba(253, 246, 216, 0.5)');
        context.fillStyle = PALETTE.petal;
      } else if (petal.kind === 'gold') {
        glow.addColorStop(0, 'rgba(255, 201, 60, 0.55)');
        context.fillStyle = PALETTE.gold;
      } else if (petal.kind === 'dew') {
        glow.addColorStop(0, 'rgba(110, 198, 255, 0.5)');
        context.fillStyle = PALETTE.dew;
      } else if (petal.kind === 'spore') {
        glow.addColorStop(0, 'rgba(199, 125, 255, 0.5)');
        context.fillStyle = PALETTE.spore;
      } else {
        glow.addColorStop(0, 'rgba(184, 242, 138, 0.5)');
        context.fillStyle = PALETTE.cocoon;
      }
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = glow;
      context.fillRect(petal.x - petal.radius - 14, petal.y - petal.radius - 14, (petal.radius + 14) * 2, (petal.radius + 14) * 2);
      context.fillStyle = petal.kind === 'moon' ? PALETTE.petal : petal.kind === 'gold' ? PALETTE.gold : petal.kind === 'dew' ? PALETTE.dew : petal.kind === 'spore' ? PALETTE.spore : PALETTE.cocoon;
      if (petal.kind === 'dew') {
        context.beginPath();
        context.moveTo(petal.x, petal.y - petal.radius);
        context.quadraticCurveTo(petal.x + petal.radius, petal.y + petal.radius * 0.4, petal.x, petal.y + petal.radius);
        context.quadraticCurveTo(petal.x - petal.radius, petal.y + petal.radius * 0.4, petal.x, petal.y - petal.radius);
        context.fill();
      } else if (petal.kind === 'spore') {
        context.beginPath();
        context.arc(petal.x, petal.y, petal.radius, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(255,255,255,0.85)';
        context.beginPath();
        context.arc(petal.x - 4, petal.y - 3, 2.5, 0, Math.PI * 2);
        context.arc(petal.x + 5, petal.y + 2, 2, 0, Math.PI * 2);
        context.fill();
      } else if (petal.kind === 'cocoon') {
        context.beginPath();
        context.ellipse(petal.x, petal.y, petal.radius * 0.8, petal.radius, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(255,255,255,0.7)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(petal.x - 8, petal.y - 6);
        context.lineTo(petal.x + 8, petal.y + 4);
        context.moveTo(petal.x - 8, petal.y + 4);
        context.lineTo(petal.x + 8, petal.y - 6);
        context.stroke();
      } else {
        // Moonpetal and gold petal: a five-petalled bloom.
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2 + petal.t * 0.4;
          context.beginPath();
          context.ellipse(petal.x + Math.cos(a) * petal.radius * 0.55, petal.y + Math.sin(a) * petal.radius * 0.55, petal.radius * 0.55, petal.radius * 0.32, a, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = petal.kind === 'gold' ? '#fff3c4' : '#ffffff';
        context.beginPath();
        context.arc(petal.x, petal.y, petal.radius * 0.32, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  function drawPredator(p, time) {
    if (p.type === 'bat') {
      const flap = Math.sin(time * 14 + p.wobble) * 0.7;
      context.fillStyle = PALETTE.bat;
      context.save();
      context.translate(p.x, p.y);
      context.rotate(Math.sin(p.t * 2) * 0.15);
      context.beginPath();
      context.moveTo(-6, 0);
      context.quadraticCurveTo(-26, -16 - flap * 14, -34, -4 - flap * 10);
      context.quadraticCurveTo(-18, 6, -6, 4);
      context.moveTo(6, 0);
      context.quadraticCurveTo(26, -16 - flap * 14, 34, -4 - flap * 10);
      context.quadraticCurveTo(18, 6, 6, 4);
      context.fill();
      context.beginPath();
      context.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.danger;
      context.beginPath();
      context.arc(-5, -2, 2.6, 0, Math.PI * 2);
      context.arc(5, -2, 2.6, 0, Math.PI * 2);
      context.fill();
      context.restore();
    } else if (p.type === 'spider') {
      const wiggle = Math.sin(time * 10) * 2;
      context.strokeStyle = '#120d1a';
      context.lineWidth = 2.5;
      for (let leg = 0; leg < 4; leg += 1) {
        const spread = (leg - 1.5) * 9;
        context.beginPath();
        context.moveTo(p.x - 8, p.y);
        context.lineTo(p.x - 20, p.y + spread * 0.5 + wiggle);
        context.moveTo(p.x + 8, p.y);
        context.lineTo(p.x + 20, p.y + spread * 0.5 - wiggle);
        context.stroke();
      }
      context.fillStyle = PALETTE.spider;
      context.beginPath();
      context.arc(p.x, p.y, 13, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(p.x, p.y - 12, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.danger;
      context.beginPath();
      context.arc(p.x - 3.5, p.y - 14, 2.2, 0, Math.PI * 2);
      context.arc(p.x + 3.5, p.y - 14, 2.2, 0, Math.PI * 2);
      context.fill();
    } else if (p.type === 'owl') {
      const spread = p.state === 'dive' ? 1 : 0.4;
      context.fillStyle = PALETTE.owl;
      context.save();
      context.translate(p.x, p.y);
      if (p.state === 'aim') {
        context.fillStyle = p.t % 0.2 < 0.1 ? '#ff3b30' : PALETTE.owl;
      }
      context.beginPath();
      context.ellipse(-16, 2, 12, 6 * spread + 4, -0.7, 0, Math.PI * 2);
      context.ellipse(16, 2, 12, 6 * spread + 4, 0.7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.owl;
      context.beginPath();
      context.ellipse(0, 0, 17, 21, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff8e0';
      context.beginPath();
      context.arc(-7, -6, 6, 0, Math.PI * 2);
      context.arc(7, -6, 6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#120d08';
      context.beginPath();
      context.arc(-7, -6, 2.8, 0, Math.PI * 2);
      context.arc(7, -6, 2.8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(-4, 5);
      context.lineTo(4, 5);
      context.fill();
      context.restore();
    } else {
      // Gust: a band of rushing air.
      context.globalAlpha = 0.5;
      context.strokeStyle = '#cfe8ff';
      context.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        const yy = p.y - 80 + i * 55 + Math.sin(p.t * 6 + i) * 8;
        context.beginPath();
        context.moveTo(p.x - 80, yy);
        context.quadraticCurveTo(p.x, yy + 14, p.x + 80, yy - 6);
        context.stroke();
      }
      context.globalAlpha = 1;
    }
  }

  function drawMoth(state) {
    const moth = state.moth;
    const time = state.elapsed;
    const blink = moth.invuln > 0 && Math.floor(moth.invuln * 10) % 2 === 0;
    // The moth's own light: a teal glow that shrinks as the light drains.
    const glowR = 150 + moth.light * 1.7;
    const glow = context.createRadialGradient(moth.x, moth.y, 8, moth.x, moth.y, glowR);
    glow.addColorStop(0, 'rgba(95, 242, 214, 0.28)');
    glow.addColorStop(0.5, 'rgba(95, 242, 214, 0.1)');
    glow.addColorStop(1, 'rgba(95, 242, 214, 0)');
    context.fillStyle = glow;
    context.fillRect(moth.x - glowR, moth.y - glowR, glowR * 2, glowR * 2);
    if (blink) return;
    const flap = Math.sin(moth.wingPhase) * 0.55;
    context.save();
    context.translate(moth.x, moth.y);
    context.rotate(moth.angle + Math.PI / 2);
    context.fillStyle = PALETTE.mothWing;
    context.beginPath();
    context.ellipse(-13, -4, 15, 8, -0.5 - flap * 0.4, 0, Math.PI * 2);
    context.ellipse(13, -4, 15, 8, 0.5 + flap * 0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.moth;
    context.beginPath();
    context.ellipse(-9, -2, 10, 5.5, -0.4 - flap * 0.3, 0, Math.PI * 2);
    context.ellipse(9, -2, 10, 5.5, 0.4 + flap * 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.mothCore;
    context.beginPath();
    context.ellipse(0, 0, 6, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.moth;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(-2, -11);
    context.quadraticCurveTo(-7, -20, -11, -22);
    context.moveTo(2, -11);
    context.quadraticCurveTo(7, -20, 11, -22);
    context.stroke();
    context.fillStyle = '#0b1030';
    context.beginPath();
    context.arc(-2.5, -4, 1.6, 0, Math.PI * 2);
    context.arc(2.5, -4, 1.6, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (moth.shield) {
      context.strokeStyle = 'rgba(184, 242, 138, 0.85)';
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(moth.x, moth.y, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      context.stroke();
    }
    if (moth.dashTime > 0) {
      context.strokeStyle = 'rgba(200, 255, 242, 0.7)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(moth.x - moth.dashDirX * 34, moth.y - moth.dashDirY * 34);
      context.lineTo(moth.x - moth.dashDirX * 58, moth.y - moth.dashDirY * 58);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (state.flashRing > 0) {
      context.strokeStyle = `rgba(199, 125, 255, ${state.flashRing})`;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(state.moth.x, state.moth.y, (1 - state.flashRing) * 320 + 30, 0, Math.PI * 2);
      context.stroke();
    }
  }

  /** The darkness beyond the moth's light: heavy at the edges, gone near the moth. */
  function drawDarkness(state) {
    const moth = state.moth;
    const radius = 170 + moth.light * 1.9;
    const dark = context.createRadialGradient(moth.x, moth.y, radius * 0.45, moth.x, moth.y, radius + 260);
    dark.addColorStop(0, 'rgba(4, 6, 20, 0)');
    dark.addColorStop(1, 'rgba(4, 6, 20, 0.62)');
    context.fillStyle = dark;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawHud(state) {
    const moth = state.moth;
    context.textBaseline = 'top';
    text(scoreLabel(state.score), FIELD.width / 2, 18, 32, PALETTE.text, 'center');
    const mult = comboMult(moth.combo);
    if (mult > 1) {
      const pulse = 1 + Math.sin(state.elapsed * 6) * 0.06;
      context.save();
      context.translate(FIELD.width / 2, 58);
      context.scale(pulse, pulse);
      context.font = `bold 24px ${FONT}`;
      context.fillStyle = PALETTE.banner;
      context.textAlign = 'center';
      context.fillText(`COMBO x${mult}`, 0, 0);
      context.restore();
    }
    // Lanterns: five little lights in the top-left, one per fifth of the moth's light.
    text('LIGHT', 24, 20, 18, PALETTE.muted, 'left');
    for (let i = 0; i < LANTERNS; i += 1) {
      const lit = moth.light > i * (MOTH.lightMax / LANTERNS);
      const lx = 30 + i * 34;
      const ly = 52;
      const glow = context.createRadialGradient(lx, ly, 1, lx, ly, 16);
      glow.addColorStop(0, lit ? 'rgba(255, 214, 106, 0.8)' : 'rgba(120, 120, 120, 0.25)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = glow;
      context.fillRect(lx - 16, ly - 16, 32, 32);
      context.fillStyle = lit ? '#ffd66a' : '#3a3f55';
      context.beginPath();
      context.moveTo(lx - 7, ly - 6);
      context.lineTo(lx + 7, ly - 6);
      context.lineTo(lx + 5, ly + 8);
      context.lineTo(lx - 5, ly + 8);
      context.closePath();
      context.fill();
      context.fillStyle = lit ? '#8a6a1a' : '#2a2f45';
      context.fillRect(lx - 5, ly - 10, 10, 4);
    }
    text(lightLabel(Math.round(moth.light)), 24, 72, 18, PALETTE.text, 'left');
    text(waveLabel(state.wave), FIELD.width - 24, 20, 28, PALETTE.text, 'right');
    const remaining = Math.max(0, state.waveQuota - state.wavePetals);
    text(`NEXT WAVE: ${remaining} PETAL${remaining === 1 ? '' : 'S'}`, FIELD.width - 24, 54, 16, PALETTE.muted, 'right');
    // Dash readiness, a small bar at the bottom centre.
    const ready = moth.dashCooldown <= 0;
    const barW = 120;
    const barX = (FIELD.width - barW) / 2;
    const barY = FIELD.height - 22;
    context.fillStyle = 'rgba(255,255,255,0.14)';
    context.fillRect(barX, barY, barW, 7);
    context.fillStyle = ready ? PALETTE.moth : '#2c3a6e';
    const fill = ready ? 1 : 1 - moth.dashCooldown / MOTH.dashCooldown;
    context.fillRect(barX, barY, barW * Math.max(0, fill), 7);
    text(ready ? 'DASH READY — SPACE' : 'DASH…', FIELD.width / 2, barY - 22, 13, PALETTE.muted, 'center');
    if (state.slowTime > 0) {
      text(`SLOW TIME ${state.slowTime.toFixed(1)}s`, FIELD.width / 2, 92, 18, PALETTE.dew, 'center');
    }
    if (state.gusting) {
      text('THE WIND PUSHES YOU!', FIELD.width / 2, 116, 18, '#cfe8ff', 'center');
    }
  }

  function drawBanner(state) {
    if (state.banner === null || state.bannerTime <= 0) return;
    const alpha = Math.min(1, state.bannerTime);
    context.globalAlpha = alpha;
    text(state.banner.title, FIELD.width / 2, 150, 44, PALETTE.banner, 'center');
    text(state.banner.sub, FIELD.width / 2, 200, 22, PALETTE.text, 'center');
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(7, 10, 30, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.banner, 'center');
  }

  const TITLE_LINES = [
    'You are a glowmoth. Your light IS your life — it drains every second.',
    'Eat moonpetals to feed it. Gold petals bloom near predators: worth the risk.',
    'Bats swoop, spiders leap, owls dive, the wind shoves you. Dash with Space.',
    'Dew slows the night. A flash spore freezes hunters. A cocoon blocks one hit.',
    'Eat petals in a row without a hit to build your combo: x2, x3, x5.',
    '',
  ];

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, difficulty) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state);
    drawPlants(state);
    drawFireflies(state);
    drawPetals(state);
    for (const p of state.predators) if (p.active) drawPredator(p, state.elapsed);
    drawMoth(state);
    drawParticles(state);
    drawDarkness(state);
    if (screen === SCREEN_TITLE) {
      const lines = [...TITLE_LINES];
      lines[5] = `Tonight: ${DIFFICULTIES[difficulty].name} — ${DIFFICULTIES[difficulty].note}  (1 / 2 / 3 to change)`;
      drawPanel('LUMEN', lines, 'Press Enter or click to fly — best ' + best);
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The night waits for you.'], 'Press P to fly again');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        state.deathReason,
        '',
        finalLabel(state.score),
        bestLabel(best),
        waveBestLabel(state.bestWave),
        petalsLabel(state.petalsEaten),
      ];
      drawPanel('GAME OVER', lines, 'Press R or Space to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
