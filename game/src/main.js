// Boot and the one loop: input is read every frame, the garden advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the night. ?shot=cover|wave|powerup|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, DIFFICULTIES, STEP } from './config.js';
import { createSeededRandom } from './random.js';
import { EVENT_COCOON, EVENT_DASH, EVENT_GOLD, EVENT_HIT, EVENT_OVER, EVENT_PETAL, EVENT_SHIELD, EVENT_SLOW, EVENT_STUN, EVENT_WAVE, createGarden, resetGarden, stepGarden } from './garden.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const garden = createGarden(createSeededRandom(seed), DIFFICULTIES[1]);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  // Keep repainting the staged scene on every frame, not just twice: a resize (the
  // screenshot driver's viewport override, a window change) clears the canvas, and a
  // two-paint staging would leave a blank frame behind. The scene is frozen, so the
  // repaints are identical.
  function paint() {
    renderer.draw(garden, scene.screen, scene.best, 1);
    painted += 1;
    if (painted === 2) window.__shotReady = true;
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let difficulty = 1;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    resetGarden(garden, DIFFICULTIES[difficulty]);
    // Swallow the dash the starting press queued (Space or a click): the moth should
    // start flying, not dashing, on its first frame.
    input.takeDash();
    input.takeActions();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing ${DIFFICULTIES[difficulty].name}. Your light is your life.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (garden.score > best) {
      best = garden.score;
      saveBest(best);
    }
    announce(`Game over. ${garden.deathReason} Score ${garden.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const picked = input.takeDifficulty();
    if (picked >= 0 && picked < DIFFICULTIES.length && screen === SCREEN_TITLE) {
      difficulty = picked;
      audio.click();
      announce(`${DIFFICULTIES[difficulty].name} night. ${DIFFICULTIES[difficulty].note}.`);
    }
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function handleEvents(events) {
    if (events & EVENT_PETAL) audio.pickup();
    if (events & EVENT_GOLD) audio.gold();
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Hit! Light ${Math.round(garden.moth.light)}.`);
    }
    if (events & EVENT_SHIELD) {
      audio.shield();
      announce('The cocoon shield saved you!');
    }
    if (events & EVENT_SLOW) {
      audio.slow();
      announce('Dew drop — the night slows down.');
    }
    if (events & EVENT_STUN) {
      audio.stun();
      announce('Flash spore — the hunters are frozen!');
    }
    if (events & EVENT_COCOON) {
      audio.shield();
      announce('Cocoon shield up — it will eat one hit.');
    }
    if (events & EVENT_WAVE) {
      audio.waveClear();
      announce(`Wave ${garden.wave - 1} clear!`);
    }
    if (events & EVENT_OVER) {
      audio.gameOver();
      endGame();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      stepGarden(garden, { steer: { x: 0, y: 0 }, mouse: { x: 640, y: 360, active: false }, dash: false }, STEP, true);
      return;
    }
    const events = stepGarden(
      garden,
      { steer: input.steerVector(), mouse: input.mouse(), dash: input.takeDash() },
      STEP,
      false,
    );
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(garden, screen, best, difficulty);
  }

  // Leaving the tab pauses a running game rather than letting the light drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for play-testing: the live state and screen, read-only from outside.
  window.__lumen = {
    get state() {
      return garden;
    },
    get screen() {
      return screen;
    },
    get difficulty() {
      return difficulty;
    },
  };

  announce('Lumen, last light of the glowmoth. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
