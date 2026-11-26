import { approach, clamp, COURSE, FLIGHT, mix } from './config.js';
import { makePlane, stepPlane, KNOTS, FPM } from './plane.js';
import { approachGates, extendCourse, groundHeight, makeWorld, quotaForLeg, runwayAt } from './world.js';

export const STEP = 1 / 60;
export function makeRun(seed = 73017) {
  return {
    mode: 'play', phase: 'DEPART', plane: makePlane(), world: makeWorld(seed),
    view: 'cockpit', viewFrom: 'cockpit', viewBlend: 1,
    score: 0, combo: 0, bestCombo: 0, totalRings: 0, legRings: 0, leg: 1,
    quota: quotaForLeg(1), event: null, endReason: '', landing: null,
    flightTime: 0, missionComplete: false, crashTime: 0,
  };
}
export function notify(game, text, color = 'white', duration = 2.8) {
  game.event = { text, color, until: game.world.time + duration };
}

export function judgeTouchdown({ speed, verticalSpeed, pitch, bank }, runway) {
  const knots = speed * KNOTS;
  const sink = Math.max(0, -verticalSpeed * FPM);
  let grade = 'CRASHED';
  if (runway && knots >= 43 && knots <= 92 && pitch >= -0.10 && pitch < 0.30 && Math.abs(bank) < 0.30 && sink <= 950) {
    grade = sink <= 350 && knots <= 78 && pitch >= 0.025 && Math.abs(bank) < 0.14 ? 'PERFECT'
      : sink <= 600 && knots <= 85 && pitch >= -0.035 && Math.abs(bank) < 0.22 ? 'SMOOTH' : 'HARD';
  }
  return { grade, speed: knots, descent: sink, pitch, bank, runway: runway?.id ?? null };
}

function crash(game, reason) {
  const p = game.plane;
  if (p.crashed) return;
  game.phase = 'CRASHED';
  game.landing = { ...(game.landing ?? { speed: p.speed * KNOTS, descent: Math.max(0, -p.verticalSpeed * FPM) }), grade: 'CRASHED' };
  game.endReason = reason;
  game.flightTime = game.world.time;
  p.crashed = true;
  p.throttle = 0;
  p.damage = FLIGHT.maxDamage;
  p.controls = { bank: 0, pitch: 0, rudder: 0 };
}

function finalApproach(game) {
  game.phase = 'RETURN';
  game.world.missionComplete = true;
  game.world.gates = [];
  game.world.approach = approachGates();
  notify(game, game.missionComplete ? 'FINAL · DUSK POINT / RUNWAY 36' : 'FINAL · QUOTA INCOMPLETE / RETURN TO LAND', 'cyan', 6);
}

function clearGate(game, gate) {
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.legRings++;
  game.totalRings++;
  const gained = (gate.bonus ? 175 : 100) * Math.min(game.combo, 8);
  game.score += gained;
  game.plane.fuel = Math.min(100, game.plane.fuel + (gate.bonus ? 2 : 1));
  if (game.legRings === game.quota) {
    if (game.leg === COURSE.legs) {
      game.missionComplete = true;
      finalApproach(game);
    } else {
      game.leg++;
      game.legRings = 0;
      game.quota = quotaForLeg(game.leg);
      notify(game, `LEG ${String(game.leg).padStart(2, '0')} · ${game.quota} RINGS / GUSTS BUILDING`, 'gold', 4);
    }
  } else notify(game, `RING +${gained} · ×${Math.min(game.combo, 8)} · FUEL +${gate.bonus ? 2 : 1}%`, gate.bonus ? 'cyan' : 'gold');
}

function checkGate(game, before) {
  const { plane: p, world } = game;
  const gate = world.gates[0];
  if (!gate) { finalApproach(game); return; }
  const sin = Math.sin(gate.angle), cos = Math.cos(gate.angle);
  const past = (p.x - gate.x) * sin + (p.z - gate.z) * cos;
  const prior = (before.x - gate.x) * sin + (before.z - gate.z) * cos;
  if (past < 0 || prior > 0) return;
  const f = clamp(-prior / (past - prior), 0, 1);
  const x = mix(before.x, p.x, f) - gate.x;
  const y = mix(before.y, p.y, f) - gate.y;
  const z = mix(before.z, p.z, f) - gate.z;
  world.gates.shift();
  if (Math.hypot(x * cos - z * sin, y) <= gate.radius) clearGate(game, gate);
  else {
    game.combo = 0;
    notify(game, 'RING MISSED · COMBO RESET', 'red');
  }
  if (game.phase === 'MISSION') {
    extendCourse(world);
    if (!world.gates.length) finalApproach(game);
  }
}

export function stepRun(game, controls = {}) {
  if (game.mode !== 'play') return;
  const { plane: p, world } = game;
  world.time += STEP;
  game.viewBlend = Math.min(1, game.viewBlend + STEP / 0.5);
  if (p.crashed) {
    game.crashTime += STEP;
    p.speed = approach(p.speed, 0, 3, STEP);
    p.groundSpeed = p.speed;
    p.pitch = approach(p.pitch, -0.075, 2, STEP);
    p.bank = approach(p.bank, 0.12, 2, STEP);
    p.y = approach(p.y, groundHeight(p.x, p.z) + 0.8, 3, STEP);
    if (game.crashTime > 2.4) game.mode = 'end';
    return;
  }
  const before = { x: p.x, y: p.y, z: p.z, onGround: p.onGround, fuel: p.fuel, verticalSpeed: p.verticalSpeed };
  world.night = approach(world.night, (game.leg - 1) * 0.10, 0.1, STEP);
  stepPlane(p, controls, STEP, world.time, game.leg);
  if (before.onGround && !p.onGround && game.phase === 'DEPART') {
    game.phase = 'MISSION';
    notify(game, 'POSITIVE CLIMB · FOLLOW THE GOLD RINGS', 'gold', 5);
  }
  const strip = runwayAt(p.x, p.z);
  if (before.onGround && !strip && p.groundSpeed > 3) {
    crash(game, 'Runway excursion. Keep the roll on the centreline.');
    return;
  }
  const surface = groundHeight(p.x, p.z) + FLIGHT.gearHeight;
  if (p.onGround) p.y = surface;
  else if (p.y <= surface && p.verticalSpeed < 0) {
    // Interpolate to contact; record impact BEFORE ground handling zeroes vertical speed.
    const fraction = clamp((before.y - surface) / Math.max(0.0001, before.y - p.y), 0, 1);
    const contact = { ...p, verticalSpeed: mix(before.verticalSpeed, p.verticalSpeed, fraction) };
    game.landing = judgeTouchdown(contact, strip);
    p.y = surface;
    game.flightTime = world.time;
    if (game.landing.grade === 'CRASHED') {
      crash(game, strip ? 'Impact exceeded the aircraft limits. Slow down and flare gently.' : 'Terrain contact. Touch down inside the marked runway.');
      return;
    }
    if (game.landing.grade === 'HARD') { p.damage++; p.bounce = 1.6; }
    if (p.damage >= FLIGHT.maxDamage) { crash(game, 'The airframe failed on touchdown.'); return; }
    game.phase = 'LANDED';
    p.onGround = true;
    p.landed = true;
    p.verticalSpeed = 0;
    p.throttle = 0;
    p.groundSpeed = Math.max(0, p.speed + p.wind.z);
    game.score += game.landing.grade === 'PERFECT' ? 1500 : game.landing.grade === 'SMOOTH' ? 900 : 250;
    notify(game, `${game.landing.grade} LANDING · BRAKING`, 'cyan', 8);
  }
  if (game.phase === 'MISSION') checkGate(game, before);
  if (game.phase === 'LANDED' && p.groundSpeed < 2.5) {
    game.mode = 'end';
    game.endReason = !game.missionComplete ? 'Safe on the ground. The ring quota is still unfinished.'
      : p.fuel <= 0 ? 'Dead-stick arrival. A cool head brought you home.'
      : game.landing.grade === 'PERFECT' ? 'A patient flare. A perfect finish to the sortie.'
      : game.landing.grade === 'SMOOTH' ? 'Steady hands. All checkpoints cleared, safely home.'
      : 'Mission complete. Give the flare a little more time next flight.';
  }
  if (before.fuel > 0 && p.fuel <= 0) notify(game, 'ENGINE OUT · MAINTAIN 65 KT / GLIDE TO RUNWAY', 'red', 7);
}
