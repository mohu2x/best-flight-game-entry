import { VIEW } from './config.js';
import { createInput } from './input.js';
import { drawEnd, drawHud, drawPause, drawTitle } from './hud.js';
import { drawFlight } from './render.js';
import { makeShot } from './shots.js';
import { makeRun, stepRun, notify, STEP } from './sortie.js';

const DEFAULT_SEED = 73017;
const shots = new Set(['title', 'play', 'chase', 'end']);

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
  // Read-only diagnostics for the capture harness and browser verification.
  window.__DUSKLINE = () => ({ mode: game.mode, phase: game.phase, time: game.world.time,
    speed: game.plane.speed, throttle: game.plane.throttle, onGround: game.plane.onGround,
    rings: game.totalRings, landing: game.landing ? { ...game.landing } : null });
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
    notify(game, 'DEPART · HOLD SHIFT FOR THROTTLE / ROTATE AT 62 KT', 'gold', 3.1);
    input.resetPointer();
    previousFrame = null;
    accumulated = 0;
  };
  const input = createInput(canvas, (command) => {
    if (command === 'restart' || (command === 'start' && (game.mode === 'title' || game.mode === 'end' || game.mode === 'paused'))) {
      start();
    } else if (command === 'view' && (game.mode === 'play' || game.mode === 'paused')) {
      game.viewFrom = game.view;
      game.view = { cockpit: 'chase', chase: 'tower', tower: 'cockpit' }[game.view];
      game.viewBlend = 0;
      notify(game, `VIEW · ${game.view.toUpperCase()}`, 'gold', 1.8);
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

if (typeof document !== 'undefined') launch();
