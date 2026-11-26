import { approach, clamp, FLIGHT, mix, VIEW } from './config.js';
import { createInput } from './input.js';
import { drawEnd, drawHud, drawPause, drawTitle } from './hud.js';
import { makePlane, stepPlane } from './plane.js';
import { drawFlight } from './render.js';
import { makeShot } from './shots.js';
import { courseCenter, extendCourse, groundHeight, makeWorld, quotaForLeg } from './world.js';

const STEP = 1 / 60;
const DEFAULT_SEED = 73017;
const shots = new Set(['title', 'play', 'chase', 'end']);

function makeRun(seed) {
  return {
    mode: 'play',
    plane: makePlane(),
    world: makeWorld(seed),
    score: 0,
    combo: 0,
    bestCombo: 0,
    totalRings: 0,
    legRings: 0,
    leg: 1,
    quota: quotaForLeg(1),
    event: null,
    endReason: '',
  };
}

function notify(game, text, color = 'white', duration = 2.35) {
  game.event = { text, color, until: game.world.time + duration };
}

function endRun(game, reason) {
  game.mode = 'end';
  game.endReason = reason;
}

function clearGate(game, gate) {
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.legRings++;
  game.totalRings++;
  const gained = (gate.bonus ? 175 : 100) * Math.min(game.combo, 8);
  game.score += gained;
  game.plane.fuel = Math.min(100, game.plane.fuel + (gate.bonus ? 16 : 7));

  if (game.legRings === game.quota) {
    game.leg++;
    game.legRings = 0;
    game.quota = quotaForLeg(game.leg);
    game.plane.fuel = Math.min(100, game.plane.fuel + 14);
    notify(game, `LEG ${String(game.leg).padStart(2, '0')}  ·  STRONGER GUSTS`, 'gold', 3.7);
  } else {
    notify(game, gate.bonus ? `BONUS RING  +${gained}  ·  FUEL BOOST` : `RING CLEARED  +${gained}`,
      gate.bonus ? 'cyan' : 'gold');
  }
}

function checkGate(game, previousX, previousY, previousZ) {
  const { plane, world } = game;
  const gate = world.gates[0];
  const sin = Math.sin(gate.angle);
  const cos = Math.cos(gate.angle);
  const past = (plane.x - gate.x) * sin + (plane.z - gate.z) * cos;
  if (past < 0) return;

  const before = (previousX - gate.x) * sin + (previousZ - gate.z) * cos;
  const fraction = before < 0 ? -before / (past - before) : 0;
  const x = mix(previousX, plane.x, fraction) - gate.x;
  const y = mix(previousY, plane.y, fraction) - gate.y;
  const z = mix(previousZ, plane.z, fraction) - gate.z;
  const inside = Math.hypot(x * cos - z * sin, y) <= gate.radius;
  world.gates.shift();
  extendCourse(world);

  if (inside) clearGate(game, gate);
  else {
    game.combo = 0;
    notify(game, 'RING MISSED  ·  COMBO RESET', 'red');
  }
}

function damage(game, amount, message, reason) {
  const { plane } = game;
  if (plane.invulnerable > 0) return;
  plane.damage = Math.min(FLIGHT.maxDamage, plane.damage + amount);
  plane.invulnerable = 2.1;
  game.combo = 0;
  if (plane.damage >= FLIGHT.maxDamage) endRun(game, reason);
  else notify(game, message, 'red');
}

function stepRun(game, controls) {
  const { plane, world } = game;
  const { x, y, z, fuel } = plane;
  world.time += STEP;
  world.night = approach(world.night, Math.min(0.92, (game.leg - 1) * 0.19), 0.34, STEP);
  stepPlane(plane, controls, STEP, world.time, game.leg);
  checkGate(game, x, y, z);

  const floor = Math.max(FLIGHT.floor, groundHeight(plane.x, plane.z) + 4);
  if (plane.y <= floor) {
    if (plane.fuel <= 0) {
      endRun(game, 'Fuel exhausted during the glide.');
      return;
    }
    const impact = plane.pitch < -0.32 ? 2 : 1;
    plane.y = floor + 1;
    plane.pitch = Math.max(plane.pitch, 0.10);
    damage(game, impact, 'LOW ALTITUDE IMPACT  ·  CLIMB', 'The airframe failed after an impact.');
  }
  if (game.mode === 'end') return;
  if (plane.glide >= 7 && plane.fuel <= 0) {
    endRun(game, 'Fuel exhausted over open water.');
    return;
  }
  if (fuel > 0 && plane.fuel <= 0) {
    notify(game, 'ENGINE OUT  ·  GLIDE THROUGH A RING', 'red', 7);
  }

  const deviation = Math.abs(plane.x - courseCenter(plane.z));
  if (deviation > FLIGHT.courseWidth) {
    damage(game, 1, 'OUTSIDE THE COURSE  ·  TURN TOWARD THE RINGS', 'You strayed too far from the course.');
  } else if (deviation > FLIGHT.courseWidth * 0.72 && (!game.event || game.event.until <= world.time)) {
    notify(game, 'TURN TOWARD THE RINGS', 'gold');
  }
}

function launch() {
  const canvas = document.querySelector('#flight');
  const ctx = canvas.getContext('2d', { alpha: false });
  const params = new URLSearchParams(window.location.search);
  const requestedShot = params.get('shot');
  const seedText = params.get('seed')?.trim();
  const requestedSeed = Number(seedText);
  const seed = seedText && Number.isSafeInteger(requestedSeed) ? requestedSeed : DEFAULT_SEED;
  const frozen = shots.has(requestedShot);
  let game = makeShot(frozen ? requestedShot : 'title', seed, makeRun, stepRun);
  let previousFrame = null;
  let accumulated = 0;

  function paint() {
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawFlight(ctx, game);
    if (game.mode === 'title') drawTitle(ctx);
    else if (game.mode === 'end') drawEnd(ctx, game);
    else {
      drawHud(ctx, game);
      if (game.mode === 'paused') drawPause(ctx);
    }
  }

  function resize() {
    const fit = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const width = Math.max(1, Math.round(VIEW.width * fit));
    const height = Math.max(1, Math.round(VIEW.height * fit));
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    paint();
  }

  resize();
  window.addEventListener('resize', resize);
  if (frozen) {
    window.__SHOT_READY = true;
    return;
  }

  const start = () => {
    game = makeRun(seed);
    notify(game, 'THREAD THE GOLD RINGS', 'gold', 3.1);
    input.resetPointer();
    previousFrame = null;
    accumulated = 0;
  };
  const input = createInput(canvas, (command) => {
    if (command === 'restart' || (command === 'start' && (game.mode === 'title' || game.mode === 'end'))) {
      start();
    } else if (command === 'pause' && (game.mode === 'play' || game.mode === 'paused')) {
      game.mode = game.mode === 'play' ? 'paused' : 'play';
      input.resetPointer();
      previousFrame = null;
      accumulated = 0;
    }
  });

  function frame(now) {
    const elapsed = previousFrame === null ? 0 : Math.min((now - previousFrame) / 1000, 0.1);
    previousFrame = now;
    if (game.mode === 'play') {
      accumulated += elapsed;
      const controls = input.read(now);
      while (accumulated >= STEP && game.mode === 'play') {
        stepRun(game, controls);
        accumulated -= STEP;
      }
    }
    paint();
    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}

launch();
