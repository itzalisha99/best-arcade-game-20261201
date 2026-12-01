// Every tuning number and colour for Lumen lives here, so the feel of the game can be
// retuned without touching the rules. The playfield is a fixed 1280x720 logical area; the
// renderer scales it to the window, so no number below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 656 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** The three nights. Drain is light lost per second; speed scales every predator; spawn scales how fast new predators arrive. */
export const DIFFICULTIES = [
  { name: 'Dusk', drain: 1.0, speed: 1.0, spawn: 1.0, note: 'a gentle first night' },
  { name: 'Midnight', drain: 1.5, speed: 1.25, spawn: 0.85, note: 'the garden grows hungry' },
  { name: 'Eclipse', drain: 2.2, speed: 1.5, spawn: 0.7, note: 'the dark is starving' },
];

export const MOTH = {
  radius: 16,
  accel: 2600,
  topSpeed: 350,
  drag: 2.4,
  dashSpeed: 820,
  dashTime: 0.18,
  dashCooldown: 1.1,
  dashCost: 2,
  lightMax: 100,
  startLight: 72,
  hitLoss: 22,
  invulnTime: 1.5,
};

/** What each pickup is worth: points, light restored, size and how long it stays on the field. */
export const PETALS = {
  moon: { points: 10, light: 14, radius: 13, life: 14 },
  gold: { points: 50, light: 30, radius: 15, life: 9 },
  dew: { points: 25, light: 8, radius: 14, life: 10 },
  spore: { points: 25, light: 8, radius: 14, life: 10 },
  cocoon: { points: 25, light: 8, radius: 15, life: 10 },
};

/** Combo multiplier by petals eaten in a row without taking a hit. */
export const COMBO_STEPS = [
  { at: 10, mult: 5 },
  { at: 6, mult: 3 },
  { at: 3, mult: 2 },
];

export function comboMult(count) {
  for (const step of COMBO_STEPS) if (count >= step.at) return step.mult;
  return 1;
}

export const PREDATORS = {
  bat: { name: 'bat', radius: 20, baseSpeed: 150, speedPerWave: 9 },
  spider: { name: 'spider', radius: 16, baseSpeed: 120, speedPerWave: 6, leapSpeed: 430 },
  owl: { name: 'owl', radius: 24, diveSpeed: 540, telegraph: 0.9 },
  gust: { name: 'wind gust', radius: 0, speed: 280, width: 170, height: 230, push: 950 },
};

/** Wave plan: petals to eat to clear a wave, how many moonpetals the field keeps, pickup timers, predator pacing. */
export const WAVES = {
  quotaBase: 4,
  quotaPerWave: 1,
  maxWave: 8,
  petalKeep: 5,
  petalInterval: 1.5,
  goldInterval: 13,
  dewInterval: 19,
  sporeInterval: 23,
  cocoonInterval: 27,
  predatorBase: 4.6,
  predatorPerWave: 0.35,
  predatorMin: 2.0,
  maxPredators: 10,
};

export const PALETTE = {
  backdrop: '#070a1e',
  skyTop: '#0b1030',
  skyBottom: '#1a1440',
  ground: '#0d1a12',
  plant: '#122b1c',
  plantDark: '#0a1f14',
  moon: '#f5efc8',
  moth: '#5ff2d6',
  mothCore: '#c8fff2',
  mothWing: '#2fbfa4',
  petal: '#fdf6d8',
  gold: '#ffc93c',
  dew: '#6ec6ff',
  spore: '#c77dff',
  cocoon: '#b8f28a',
  bat: '#3a2b52',
  spider: '#241a2e',
  owl: '#5a3d24',
  danger: '#ff3b30',
  panel: '#12162e',
  panelEdge: '#2c3a6e',
  text: '#eef1ff',
  muted: '#9aa3c7',
  banner: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen.best';
