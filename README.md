[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/itzalisha99/best-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/itzalisha99/best-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# LUMEN — Last Light of the Glowmoth

You are a glowmoth in a dark night garden. **Your light IS your life**: it drains every
second. Eat moonpetals to feed it. If your light dies, you die. Dash through the dark to
escape the hunters — and risk the gold petals that bloom right beside them.

## How to play

- **Steer** with the mouse (the moth chases your cursor) or with **WASD / arrow keys**.
- **Dash** with **Space** or a click — a burst of speed that costs a little light.
- **P** pauses, **R** restarts instantly, **M** mutes, **Enter** starts.
- Pick a night on the title screen with **1 / 2 / 3**: Dusk, Midnight, or Eclipse.

## The depth

- **8 waves, then endless night.** Each wave is cleared by eating its quota of moonpetals.
  The wave-clear bonus pays for the light you still carry.
- **4 hunters, each moving its own way.** Bats swoop in a weaving line, spiders crawl the
  ground and leap, owls perch, glare, then dive at where you were, and wind gusts shove
  you across the garden.
- **5 pickups.** Moonpetal (+light, +points), gold petal (+50, blooms near predators —
  the risk is the point), dew drop (slows time for 5s), flash spore (freezes all hunters
  for 3s), cocoon (a shield that eats one hit).
- **Combo multiplier.** Eat petals in a row without taking a hit: x2 at 3, x3 at 6, x5 at 10.
  One touch breaks it.
- **3 difficulties** change the drain rate, the hunters' speed, and how fast they arrive.

Every death tells you why: "Your light faded out", "The bat caught you in the dark",
"The owl dived out of the night and took you".

## Play it

Open `game/index.html` in a desktop browser, or serve the folder with `node serve.ts`
and open http://localhost:8080. No build step, no network requests — all art is drawn in
canvas code and all sound is synthesised with WebAudio.

## Structure

- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — the seeded random generator
- `game/src/input.js` — keyboard and mouse
- `game/src/moth.js` — the glowmoth: flying, dashing, light, damage
- `game/src/predators.js` — the four hunters and how each moves
- `game/src/petals.js` — the five pickups and where they bloom
- `game/src/waves.js` — the wave plan: quotas, unlocks, bonuses
- `game/src/particles.js` — sparks and fireflies
- `game/src/audio.js` — synthesised sounds
- `game/src/garden.js` — the whole night: state, rules, score, waves, deaths
- `game/src/render.js` — all drawing: garden, moth, hunters, HUD, panels
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot, the fixed-step loop, the four screens

`main.ts` hands the game in: it copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
