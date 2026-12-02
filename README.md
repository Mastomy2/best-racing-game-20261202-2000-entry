# Coral Coast Circuit — Racing Game

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Mastomy2/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Mastomy2/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

An original top-down racing game for the [make.fun bounty](https://make.fun/c/best-racing-game-20261202-2000): three laps around a coastal circuit against three rival drivers, with braking zones that reward going in slow and coming out fast.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and open http://localhost:8080). Keyboard and mouse, no network, no build step.

| Action | Key |
|---|---|
| Accelerate / brake & reverse | Up / Down or W / S |
| Steer | Left / Right or A / D (or hold the mouse on either side) |
| Drift (handbrake) | Space |
| Start the race | Enter |
| Race again | R |
| Back to title | P |

## The race

- **The track:** a closed coastal loop — a long beach straight, a tight hairpin, a fast sweeper, and a twisty infield. Kerbs mark the sharp corners; the grass slows you down, so stay on the asphalt.
- **The field:** four cars that play differently. Yours is quickest in a straight line but loosest in the corners; REEF, DUNE and MIST trade top speed for grip, so the field stays close for the whole race.
- **The rules:** 3 laps, positions live from total race progress, best lap timed. A lap only counts after you have covered the lap, so cutting the infield never steals a lap.
- **The feel:** brake early for the hairpin, drift the sweeper with Space (watch the smoke and the skid marks), and carry speed out of the last corner onto the beach straight.
- **The HUD:** lap counter and best lap top left, live position top centre, speed in km/h top right, and a minimap with every car bottom right. The checkered finish line is the line that matters.

## Build

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
