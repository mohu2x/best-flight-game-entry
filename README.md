# DUSKLINE — Cockpit Sortie

A first-person Canvas 2D flight sortie over a coastal dusk world. Take off,
fly three ring-course legs, follow the approach to Dusk Point, and land.

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/mohu2x/best-flight-game-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/mohu2x/best-flight-game-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

## Play

Serve the repository with a static HTTP server, then open `/game/` in a
desktop browser. There is no build step or external asset dependency.

- **Enter / R** — start or restart; **click** — start from title/results
- **W / ↑, S / ↓** — pitch up/down; **A D / ← →** — bank
- **Q / E** — rudder and nose-wheel steering
- **Shift / Ctrl** (or Page Up / Page Down) — increase/decrease throttle
- **Space** — wheel brakes; **P** — pause/resume; **mouse** — gentle pitch/bank

Hold Shift to release the initial brakes and accelerate. At the **62 kt
ROTATE** cue, ease the nose up, then relax the elevator to climb without
losing airspeed. Clear 4, 6, and 8 rings in the three mission legs. Gold
rings give 1% fuel; cyan bonus rings give 2%. Misses reset the combo; two
spare gates allow recovery. Exhausting the course without meeting the
quota still permits landing, with an incomplete-mission verdict.

On **FINAL**, follow the wide approach gates to runway 36. Aim for 60–70 kt,
use power to manage the descent, and raise the nose gently near the runway.
The localizer bar shows the runway direction; the GS mark shows whether
the glide path is above or below you. Touchdown starts automatic braking;
the report appears below taxi speed.

| Landing grade | Descent at contact | Additional limits |
| --- | --- | --- |
| PERFECT | ≤350 fpm | 43–78 kt, slight nose-up attitude, bank <8° |
| SMOOTH | ≤600 fpm | 43–85 kt, gentle pitch, bank <13° |
| HARD | ≤950 fpm | Within aircraft limits; adds one damage and a rough rollout |
| CRASHED | >950 fpm or unsafe contact | Off-runway terrain, <43 or >92 kt, steep pitch/bank, or runway excursion |

Airspeed governs lift and control authority. Below about **42 kt**, or at
excessive angle of attack, the aircraft stalls: lower the nose and add
power to recover. Crosswind changes track, and headwind separates airspeed
from ground speed. Fuel burns with engine power; below 25% the warning
lamp lights. At zero fuel, preserve speed for an engine-out glide. A
successful dead-stick landing receives the same landing grades.

## Implementation and verification

- `game/src/plane.js` — reduced-order lift/drag model, stall, controls,
  wind, fuel, ground roll and braking. SI units internally.
- `game/src/sortie.js` — fixed 60 Hz simulation, DEPART → MISSION →
  RETURN → LANDED → report, contact grading and crash settling.
- `game/src/world.js` — finite seeded course, runway geometry and shared
  terrain elevations, unobstructed approach.
- `game/src/render.js` — pilot-eye projection, dusk sea/ridges, clipped
  runway polygons, markings, lights and approach gates.
- `game/src/cockpit.js` — attitude from pitch/bank; airspeed from air-relative
  speed; altimeter from elevation; heading from yaw; VSI from vertical
  velocity. Fuel, throttle, wind, damage and warning lamps read live state.
  Yoke follows smoothed control input; throttle lever follows engine power.
- `game/src/hud.js`, `input.js`, `main.js` — overlays, controls and browser loop.
- `game/src/shots.js` — deterministic control-only replay. `?shot=title`
  captures rotation; `play` captures cruise; `chase` captures final; `end`
  captures a completed PERFECT landing. No flight-state overrides.

Run `node game/tests/sortie.mjs` for module imports and simulation checks,
including stall recovery, wind, hard contact, engine-out arrival, runway
overrun, alternate seeds and deterministic shot replay. Browser capture
can wait for `window.__SHOT_READY`; `window.__DUSKLINE()` returns diagnostic
state without exposing mutable flight objects.

`main.ts`, `vendor/` and `screenshots/` retain their existing packaging and
capture roles.

## License

MIT — see `LICENSE`.
