// Every sound is synthesised with WebAudio: short oscillator blips and chimes, no audio
// files, nothing loaded from anywhere. The context is made on the first user gesture, so
// the page never tries to play before it is allowed to. M mutes everything.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    /** Let the game start sound on the next gesture. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    pickup() {
      tone(660, 0.12, 'sine', 0.12, 990);
    },
    gold() {
      tone(880, 0.14, 'triangle', 0.14, 1320);
      setTimeout(() => tone(1320, 0.18, 'sine', 0.1, 1760), 70);
    },
    dash() {
      tone(300, 0.16, 'sawtooth', 0.06, 90);
    },
    hit() {
      tone(160, 0.25, 'square', 0.14, 55);
    },
    shield() {
      tone(520, 0.2, 'triangle', 0.12, 780);
    },
    slow() {
      tone(440, 0.4, 'sine', 0.08, 220);
    },
    stun() {
      tone(1200, 0.1, 'square', 0.06, 300);
      setTimeout(() => tone(900, 0.12, 'square', 0.05, 240), 90);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.11), i * 90));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.12), i * 170));
    },
    click() {
      tone(700, 0.06, 'sine', 0.08, 900);
    },
  };
}
