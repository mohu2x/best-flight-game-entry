# DUSKLINE — Sunset Ring Run

A Canvas 2D chase-view flight game for the make.fun
[best flight game](https://make.fun/bounty/best-flight-game-20261126-0057)
bounty.

![Competition](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![Rank](https://make.fun/badge/best-flight-game-20261126-0057/mohu2x/best-flight-game-entry/rank.svg)
![Reward](https://make.fun/badge/best-flight-game-20261126-0057/mohu2x/best-flight-game-entry/reward.svg)

Thread glowing rings over a sunset sea to refuel and build your combo.
Clear each leg before the sea goes dark: throttle discipline keeps the
tank alive, banked turns bleed speed, and every ring you thread extends
the run a little further into the night.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server). No build step, no network requests.

- **Arrows / WASD** — steer (pitch and bank)
- **Mouse** — steer gently toward the pointer
- **Shift / Ctrl** — throttle up / down
- **Enter / click** — start, **R** — fly again, **P** — pause

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via the vendored
  make.fun library.
- `game/` — the game itself: `index.html` plus ES modules under
  `game/src/` (flight model, world/course generation, renderer, HUD,
  input, shot scenes), each file with one clear job.
- `screenshots/` — renders of the game's own shot modes.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see `LICENSE`.
