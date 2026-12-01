// Keyboard and pointer input. Held keys give a steering vector; one-shot presses (start,
// pause, restart, mute, dash) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse steers too: the moth
// chases the cursor when no key is held.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const DASH = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const DIFFICULTY = new Set(['Digit1', 'Digit2', 'Digit3']);

export function createInput(canvas, toLogical) {
  const keys = new Set();
  let actions = 0;
  let dashQueued = false;
  let difficultyQueued = -1;
  let mouse = { x: 0, y: 0, active: false };
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code) || DOWN.has(event.code)) {
      keys.add(event.code);
    } else if (DASH.has(event.code)) {
      if (!event.repeat) {
        // Space dashes in play — and, off the play screen, it is also a confirm, so the
        // game-over panel's "Press R or Space to fly again" actually works.
        dashQueued = true;
        actions |= ACTION_CONFIRM;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (DIFFICULTY.has(event.code)) {
      if (!event.repeat) difficultyQueued = Number(event.code.slice(-1)) - 1;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse = { x: p.x, y: p.y, active: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse = { x: p.x, y: p.y, active: true };
    click = { x: p.x, y: p.y };
    // A click dashes in play — and, off the play screen, it is also a confirm, so the
    // title screen's "click to fly" actually starts the game.
    dashQueued = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Normalised steering vector from the held keys, or {x:0,y:0} when none are held. */
    steerVector() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        if (LEFT.has(code)) x -= 1;
        else if (RIGHT.has(code)) x += 1;
        else if (UP.has(code)) y -= 1;
        else if (DOWN.has(code)) y += 1;
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Whether any steering key is held right now. */
    keysHeld() {
      return keys.size > 0;
    },
    /** The cursor's position in playfield coordinates, and whether it has moved yet. */
    mouse() {
      return mouse;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True once per Space press or click, then clears. */
    takeDash() {
      const taken = dashQueued;
      dashQueued = false;
      return taken;
    },
    /** Difficulty index 0-2 picked with keys 1-3 since the last call, or -1. */
    takeDifficulty() {
      const taken = difficultyQueued;
      difficultyQueued = -1;
      return taken;
    },
    /** The last click position in playfield coordinates, once, then clears. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
