import { FLIGHT, PALETTE, VIEW, clamp } from './config.js';

const { white, muted, gold, cyan, red } = PALETTE;
const sans = 'system-ui, sans-serif';
const mono = 'ui-monospace, monospace';
const border = 'rgba(238, 212, 221, .24)';
const number = new Intl.NumberFormat('en-US');

function text(ctx, value, x, y, { size = 16, color = white, weight = 500, font = sans, align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function label(ctx, value, x, y, color = muted) {
  text(ctx, value, x, y, { size: 12, weight: 600, color, font: mono });
}

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function panel(ctx, x, y, width, height) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fillStyle = 'rgba(11, 13, 29, .77)';
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function readout(ctx, x, name, value, unit) {
  label(ctx, name, x, 61);
  text(ctx, value, x, 89, { size: 24, weight: 600, font: mono });
  text(ctx, unit, x + 51, 89, { size: 12, color: muted });
}

function horizon(ctx, plane) {
  ctx.save();
  ctx.translate(86, 714);
  ctx.beginPath();
  ctx.arc(0, 0, 49, 0, Math.PI * 2);
  ctx.fillStyle = '#121529';
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 39, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-plane.bank);
  const pitch = plane.pitch * 75;
  ctx.fillStyle = '#263c60';
  ctx.fillRect(-65, -65, 130, 130);
  ctx.fillStyle = '#804453';
  ctx.fillRect(-65, pitch, 130, 100);
  line(ctx, -61, pitch, 61, pitch, '#fff1d8', 1.5);
  for (const offset of [-25, -13, 13, 25]) {
    const length = Math.abs(offset) === 13 ? 13 : 8;
    line(ctx, -length, pitch + offset, length, pitch + offset, 'rgba(255, 242, 223, .60)');
  }
  ctx.restore();

  for (const angle of [-60, -30, 0, 30, 60]) {
    ctx.save();
    ctx.rotate(angle * Math.PI / 180);
    line(ctx, 0, -46, 0, angle === 0 ? -40 : -42, muted);
    ctx.restore();
  }
  line(ctx, -24, 0, -9, 0, gold, 2);
  line(ctx, 9, 0, 24, 0, gold, 2);
  line(ctx, -9, 0, -5, 5, gold, 2);
  line(ctx, 9, 0, 5, 5, gold, 2);
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, game) {
  const { plane, score, combo, leg, quota, legRings, event, world } = game;
  const altitude = Math.max(0, Math.round(plane.y * 3.28084));
  const speed = Math.round(plane.speed * 1.94384);
  const heading = (Math.round(plane.yaw * 180 / Math.PI) + 360) % 360;

  panel(ctx, 32, 32, 310, 77);
  line(ctx, 135, 48, 135, 93, border);
  line(ctx, 232, 48, 232, 93, border);
  readout(ctx, 52, 'ALT', String(altitude), 'ft');
  readout(ctx, 151, 'SPD', String(speed), 'kt');
  readout(ctx, 249, 'HDG', String(heading).padStart(3, '0'), 'deg');

  panel(ctx, 978, 32, 270, 116);
  label(ctx, 'SCORE', 998, 57);
  text(ctx, number.format(score), 998, 90, { size: 28, weight: 700, font: mono });
  text(ctx, `×${Math.max(1, Math.min(combo, 8))} COMBO`, 1228, 84,
    { size: 13, color: combo > 1 ? gold : muted, weight: 700, font: mono, align: 'right' });
  line(ctx, 998, 102, 1228, 102, border);
  label(ctx, `LEG ${String(leg).padStart(2, '0')}`, 998, 127, gold);
  text(ctx, `${quota - legRings} RINGS LEFT`, 1228, 127,
    { size: 12, color: white, font: mono, align: 'right' });

  horizon(ctx, plane);
  panel(ctx, 1020, 668, 228, 94);
  const fuelColor = plane.fuel <= 18 ? red : gold;
  label(ctx, 'FUEL', 1038, 693);
  text(ctx, `${Math.ceil(plane.fuel)}%`, 1230, 693,
    { size: 14, color: fuelColor, weight: 650, font: mono, align: 'right' });
  ctx.fillStyle = 'rgba(255, 242, 223, .15)';
  ctx.fillRect(1038, 703, 192, 5);
  ctx.fillStyle = fuelColor;
  ctx.fillRect(1038, 703, 192 * clamp(plane.fuel / 100, 0, 1), 5);
  label(ctx, 'AIRFRAME', 1038, 739);
  for (let index = 0; index < FLIGHT.maxDamage; index++) {
    ctx.fillStyle = index < FLIGHT.maxDamage - plane.damage ? cyan : 'rgba(255, 242, 223, .17)';
    ctx.fillRect(1169 + index * 21, 731, 18, 8);
  }

  if (event && world.time < event.until) {
    const fade = clamp((event.until - world.time) * 3, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = `650 14px ${mono}`;
    const width = ctx.measureText(event.text).width + 38;
    panel(ctx, (VIEW.width - width) / 2, 705, width, 37);
    text(ctx, event.text, VIEW.width / 2, 729,
      { size: 14, weight: 650, font: mono, align: 'center', color: PALETTE[event.color] ?? white });
    ctx.restore();
  }
}

function leftShade(ctx, strength) {
  const shade = ctx.createLinearGradient(0, 0, VIEW.width, 0);
  shade.addColorStop(0, `rgba(8, 10, 26, ${strength})`);
  shade.addColorStop(0.38, `rgba(8, 10, 26, ${strength * 0.78})`);
  shade.addColorStop(0.72, 'rgba(8, 10, 26, .08)');
  shade.addColorStop(1, 'transparent');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function action(ctx, value, x, y, width) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, 46, 5);
  ctx.fillStyle = gold;
  ctx.fill();
  text(ctx, value, x + width / 2, y + 29,
    { size: 14, weight: 800, font: mono, color: '#241528', align: 'center' });
}

export function drawTitle(ctx) {
  leftShade(ctx, 0.93);
  line(ctx, 76, 167, 130, 167, gold, 2);
  text(ctx, 'DUSKLINE', 70, 270, { size: 100, weight: 850 });
  text(ctx, 'SUNSET RING RUN', 77, 315, { size: 23, weight: 750, color: gold, font: mono });
  text(ctx, 'Thread the rings to refuel and build your combo.', 77, 373, { size: 19 });
  text(ctx, 'Clear each leg before the sea goes dark.', 77, 402, { size: 19, color: muted });
  action(ctx, 'ENTER TO FLY', 77, 446, 167);
  text(ctx, 'or click to fly', 262, 475, { size: 14, color: muted });

  panel(ctx, 76, 687, 637, 62);
  const controls = [
    ['ARROWS / WASD', 'Steer'],
    ['MOUSE', 'Steer'],
    ['SHIFT / CTRL', 'Throttle'],
    ['P', 'Pause'],
  ];
  controls.forEach(([key, description], index) => {
    const x = 95 + index * 157;
    if (index) line(ctx, x - 16, 702, x - 16, 734, border);
    label(ctx, key, x, 712, gold);
    text(ctx, description, x, 733, { size: 14 });
  });
}

export function drawEnd(ctx, game) {
  leftShade(ctx, 0.96);
  line(ctx, 77, 150, 131, 150, red, 2);
  text(ctx, 'FLIGHT OVER', 71, 237, { size: 71, weight: 850 });
  text(ctx, game.endReason, 77, 278, { size: 19, color: red });

  panel(ctx, 76, 321, 507, 159);
  label(ctx, 'FINAL SCORE', 96, 350, gold);
  text(ctx, number.format(game.score), 95, 408, { size: 54, weight: 750, font: mono });
  line(ctx, 96, 426, 562, 426, border);
  label(ctx, `RINGS  ${game.totalRings}`, 96, 453, white);
  label(ctx, `BEST CHAIN  ${game.bestCombo}`, 249, 453, white);
  label(ctx, `LEG  ${game.leg}`, 467, 453, white);
  action(ctx, 'R TO FLY AGAIN', 77, 512, 188);
  text(ctx, 'or click to restart', 283, 541, { size: 14, color: muted });
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 26, .66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 465, 321, 350, 152);
  text(ctx, 'PAUSED', VIEW.width / 2, 383, { size: 42, weight: 800, align: 'center' });
  text(ctx, 'P to resume   ·   R to restart', VIEW.width / 2, 426,
    { size: 15, color: gold, font: mono, align: 'center' });
}
