# Velocity Loop

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/maelaozera/velocity-loop-20261203/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/maelaozera/velocity-loop-20261203/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down circuit racer for the make.fun "Make the best racing game" bounty, entered on [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000).
Five laps around the Loop Circuit against three AI rivals — start last, hunt
them down, and take the chequered flag first.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network request is made; every file the game loads sits under
`game/`.

- **Drive:** Arrow keys or WASD — up accelerates, down brakes/reverses, left
  and right steer. Space also accelerates. Or hold the mouse on the track to
  drive, steering toward the pointer.
- **Race:** 5 laps. The lap counter, position, speed (km/h), race time and best
  lap are always on screen. Checkpoints must be passed in order, so cutting a
  corner cannot skip a lap. Grass slows you down; the wall scrubs your speed.
- **Keys:** `P` pause, `R` restart, `M` mute, `Enter` start.
- **Sound:** synthesized engine hum, countdown beeps and a finish fanfare
  (WebAudio, no audio files).

## Layout

- `main.ts` — entry program (Node 22): copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/*.js` — the game (ES modules).
- `screenshots/` — 4 real renders of the game in a browser (start, mid-race,
  battle, finish).
- `vendor/makefun-game.ts` — the kit library, copied unchanged.

## Run locally

```sh
node serve.ts        # serves game/ on http://localhost:8080 (dev only)
MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in under out/
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
