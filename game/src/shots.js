import { approach, clamp, FLIGHT } from './config.js';

const idle = { bank: 0, pitch: 0, throttle: 0 };

function followGate({ plane, world }) {
  const gate = world.gates[0];
  const distance = gate.z - plane.z;
  const bearing = Math.atan2(gate.x - plane.x, Math.max(34, distance));
  const bank = clamp((bearing - plane.yaw) * 3.6, -0.83, 0.83);
  const slope = Math.atan2(gate.y - plane.y, Math.max(37, distance));
  const pitchLimit = slope > 0 ? FLIGHT.climbAngle : FLIGHT.diveAngle;
  return { bank, pitch: clamp(slope / pitchLimit, -0.65, 0.65), throttle: 0 };
}

function flyToGate(run, index, distance, advance) {
  while (run.mode === 'play' && run.world.time < 100) {
    const { plane, world } = run;
    const gateIndex = world.nextGate - world.gates.length;
    const gate = world.gates[0];
    if (gateIndex >= index && gate.z - plane.z <= distance) break;
    advance(run, followGate(run));
  }
}

function flyFor(run, seconds, advance, steer) {
  const until = run.world.time + seconds;
  while (run.mode === 'play' && run.world.time < until) advance(run, steer(run));
}

export function makeShot(name, seed, makeRun, advance) {
  const run = makeRun(seed);
  if (name === 'title') {
    flyFor(run, 0.82, advance, () => ({ ...idle, bank: 0.21, pitch: 0.07 }));
    run.framing = { yaw: -0.075, center: 223, side: -19, horizon: -5, planeScale: 1.04 };
    run.mode = 'title';
  } else if (name === 'play') {
    flyToGate(run, 3, 108, advance);
    run.world.night = 0;
    run.framing = { center: 32, horizon: 12 };
  } else if (name === 'chase') {
    flyToGate(run, 9, 102, advance);
    flyFor(run, 0.38, advance, (flight) => ({ ...followGate(flight), bank: -0.86 }));
    run.world.night = 0.54;
    run.framing = { side: 3, center: -37, horizon: -28, planeScale: 1.16 };
  } else {
    flyToGate(run, 17, 147, advance);
    run.plane.fuel = 0;
    flyFor(run, 8, advance, () => ({ ...idle, pitch: 0.45 }));
    run.world.night = approach(run.world.night, 0.89, 1, 3);
    run.framing = { yaw: -0.125, side: -16, center: 234, horizon: -18, planeScale: 0.99 };
  }
  return run;
}
