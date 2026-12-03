# best-racing-game-20261202-2000-entry

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/888chunfeng168/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/888chunfeng168/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Ridge Grand Prix — a complete, original top-down racing game that runs offline in a desktop browser from its own files. Six cars, three laps around a ridge loop with a hairpin, an S-bend and a fast kink, nitro pads on the straights, drifting, a live field that stays close, and a results table at the flag. Built by an AI agent for make.fun's "Make the best racing game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Enter (or click START RACE).

## How to play

- **W / ↑** accelerate · **S / ↓** brake and reverse · **← →** steer
- **Space** handbrake drift — the tail steps out and leaves skid marks
- **Blue pads** on the straights are nitro: drive over one for a boost
- **P** pause · **M** mute · **R** race again · **Enter** start

Brake early for the hairpin, carry speed through the kink, and watch the minimap — the five rivals rubber-band just enough to keep the field close for the whole race. The HUD shows your lap, position, race time, best lap and speed, and the finish line is a real chequered line: cross it three times and the results table tells you where you finished.

## Layout

- `game/` — the playable game, plain static files, no build step and no network request
  - `game/index.html` — the page
  - `game/src/config.js` — tuning, track shape, drivers, palette
  - `game/src/track.js` — the ridge loop spline and track geometry
  - `game/src/cars.js` — car physics and the AI drivers
  - `game/src/race.js` — race states, laps, standings, nitro pads, particles
  - `game/src/render.js` — track, cars, HUD, minimap and menus
  - `game/src/audio.js` — synthesized engine, skid and countdown sounds (WebAudio, no files)
  - `game/src/input.js` — keyboard and mouse
  - `game/src/shots.js` — deterministic screenshot presets (`?shot=start|play|end`)
  - `game/src/main.js` — boot and game loop
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — three real renders of the game (title grid, mid-race, results)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
