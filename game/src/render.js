import { VIEW, clamp, mix } from './config.js';
import { runwayNear } from './world.js';

const { width: W, height: H, focal: F } = VIEW;
const TAU = Math.PI * 2;

function polygon(ctx, points, fill, edge, weight = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}

function line(ctx, points, color, weight = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function vertical(ctx, top, bottom, stops) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  stops.forEach(([position, color]) => gradient.addColorStop(position, color));
  return gradient;
}

function hue(a, b, t) {
  const rgb = a.map((channel, i) => Math.round(mix(channel, b[i], t)));
  return `rgb(${rgb.join(',')})`;
}

function glow(ctx, x, y, radius, center, fade) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, center);
  if (fade) light.addColorStop(0.38, fade);
  light.addColorStop(1, 'transparent');
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function cameraFor(plane, framing) {
  const yaw = framing.yaw ?? plane.yaw * 0.79;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const distance = 33;
  return {
    x: plane.x - sin * distance + cos * (framing.side ?? 0),
    y: plane.y + 8.5,
    z: plane.z - cos * distance - sin * (framing.side ?? 0),
    sin, cos, yaw,
    horizon: VIEW.horizon + plane.pitch * 52 + (framing.horizon ?? 0),
    center: W / 2 + (framing.center ?? 0),
  };
}

function project(camera, x, y, z) {
  const dx = x - camera.x;
  const dz = z - camera.z;
  const depth = dx * camera.sin + dz * camera.cos;
  if (depth < VIEW.near) return null;
  const scale = F / depth;
  return {
    x: camera.center + (dx * camera.cos - dz * camera.sin) * scale,
    y: camera.horizon + (camera.y - y) * scale,
    scale, depth,
  };
}

function sky(ctx, world, camera) {
  const { horizon } = camera;
  const night = world.night;
  const sunX = W * 0.352 - camera.yaw * 490;
  const sunY = horizon - 39 + night * 50;
  const skyStops = [
    [0, [13, 17, 44], [5, 10, 27]],
    [0.33, [44, 38, 82], [21, 24, 61]],
    [0.62, [112, 59, 105], [51, 37, 82]],
    [0.82, [186, 89, 119], [96, 49, 95]],
    [1, [255, 159, 104], [161, 80, 105]],
  ];
  ctx.fillStyle = vertical(ctx, 0, horizon + 9, skyStops.map(([stop, a, b]) => [stop, hue(a, b, night)]));
  ctx.fillRect(0, 0, W, horizon + 13);
  glow(ctx, sunX, horizon - 5, 330, `rgba(255,148,107,${0.48 - night * 0.33})`, 'rgba(244,123,118,.18)');

  for (const star of world.stars) {
    const x = ((star.x - camera.yaw * 158 + 1660) % 1660) - 160;
    const y = star.y + (horizon - VIEW.horizon) * 0.23;
    const intensity = star.alpha * (0.58 + night * 0.6) * clamp((horizon - y - 55) / 165, 0, 1);
    oval(ctx, x, y, star.radius, star.radius * 0.85, `rgba(255,231,220,${intensity})`);
    if (star.radius > 1.26 && y < horizon * 0.51) {
      line(ctx, [[x - 3, y], [x + 3, y]], `rgba(255,226,217,${intensity * 0.46})`, 0.65);
      line(ctx, [[x, y - 3], [x, y + 3]], `rgba(255,226,217,${intensity * 0.46})`, 0.65);
    }
  }

  for (const cloud of world.clouds) {
    const x = cloud.x - camera.yaw * (145 + cloud.y * 0.39);
    const y = cloud.y + horizon - VIEW.horizon;
    const streak = ctx.createLinearGradient(x, y, x + cloud.width, y);
    streak.addColorStop(0, 'transparent');
    streak.addColorStop(0.43, `rgba(255,180,158,${cloud.alpha * 0.28})`);
    streak.addColorStop(0.77, `rgba(67,41,87,${cloud.alpha * 0.55})`);
    streak.addColorStop(1, 'transparent');
    polygon(ctx, [[x, y], [x + cloud.width * 0.4, y - cloud.height], [x + cloud.width, y + 1], [x + cloud.width * 0.6, y + cloud.height * 0.22]], streak);
  }

  const sunRadius = 39;
  if (sunX > -190 && sunX < W + 190 && night < 0.99) {
    ctx.save();
    ctx.globalAlpha = 1 - night ** 1.5;
    glow(ctx, sunX, sunY, 143, 'rgba(255,179,111,.86)', 'rgba(255,120,99,.34)');
    glow(ctx, sunX, sunY, 74, 'rgba(255,226,160,.88)', 'rgba(255,163,106,.48)');
    oval(ctx, sunX, sunY, sunRadius, sunRadius, vertical(ctx, sunY - sunRadius, sunY + sunRadius, [
      [0, '#fff2b7'], [0.55, '#ffd393'], [1, '#ff9d72'],
    ]));
    ctx.restore();
  }
  return { sunX, night };
}

function sea(ctx, world, camera, light) {
  const horizon = camera.horizon;
  ctx.fillStyle = vertical(ctx, horizon, H, [
    [0, hue([122, 75, 105], [46, 42, 76], light.night)],
    [0.22, hue([64, 51, 86], [25, 31, 62], light.night)],
    [0.55, hue([33, 35, 65], [12, 20, 44], light.night)],
    [1, '#0a1429'],
  ]);
  ctx.fillRect(0, horizon, W, H - horizon);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, W, H - horizon);
  ctx.clip();
  ctx.translate(light.sunX, horizon);
  ctx.scale(1.05, 0.54);
  glow(ctx, 0, 75, 370, `rgba(255,149,123,${0.3 * (1 - light.night)})`, 'rgba(255,104,115,.12)');
  ctx.restore();

  const waterHeight = H - horizon;
  const drift = world.time * 0.035 * clamp(68 / camera.y, 0.4, 1.8);
  for (const wave of world.waves) {
    const distance = (wave.depth + drift) % 1;
    const depth = 1 - distance;
    const spread = 0.55 + depth * 0.78;
    const x = W / 2 + (wave.x - 0.5) * (W + 210) * spread - camera.yaw * (44 + depth * 135);
    const y = horizon + 1 + depth ** 2.16 * waterHeight;
    const pulse = 0.62 + Math.sin(world.time * 2 + wave.phase) * 0.24;
    const reflection = clamp(1 - Math.abs(x - light.sunX) / (24 + depth * 168), 0, 1) * (1 - light.night);
    const alpha = (0.075 + depth * 0.16) * pulse + reflection * (0.22 + wave.tint * 0.32);
    const length = (2 + wave.length ** 2 * (18 + depth * 84)) * (0.22 + depth * 0.78);
    const color = reflection > 0.09 ? `rgba(255,166,128,${alpha})`
      : wave.tint < 0.53 ? `rgba(135,128,174,${alpha * 0.83})` : `rgba(12,15,37,${alpha * 1.5})`;
    line(ctx, [[x - length * 0.5, y], [x + length * 0.5, y - 0.2]], color, 0.48 + depth * 1.25);
  }

  for (let i = 0; i < 61; i++) {
    const wave = world.waves[i];
    const depth = wave.depth ** 1.7;
    const x = light.sunX + (wave.x - 0.5) * (23 + depth * 255);
    const y = horizon + 3 + depth * (H - horizon) * 0.81;
    const width = 3 + wave.length ** 2 * (17 + depth * 37);
    const shine = ctx.createLinearGradient(x - width, y, x + width, y);
    shine.addColorStop(0, 'transparent');
    shine.addColorStop(0.5, `rgba(255,192,143,${(0.29 - depth * 0.17) * (1 - light.night)})`);
    shine.addColorStop(1, 'transparent');
    line(ctx, [[x - width, y], [x + width, y]], shine, 0.6 + depth);
  }
}

function ridges(ctx, world, camera) {
  const fills = [
    [[128, 77, 108], [63, 50, 82]],
    [[85, 54, 86], [37, 37, 65]],
    [[40, 37, 65], [22, 27, 51]],
  ];
  world.ridges.forEach((ridge, index) => {
    const shift = 730 + camera.yaw * (135 + index * 147) + camera.x * (0.065 + index * 0.06);
    const base = camera.horizon + 6 + index * 12;
    const stretch = 0.83 + index * 0.12;
    const profile = ridge.map(([x, height]) => [x - shift, base - height * stretch]);
    const left = profile[0][0];
    const right = profile.at(-1)[0];
    const color = hue(...fills[index], world.night);
    const ground = vertical(ctx, base - 60, base + 12, [[0, color], [0.83, color], [1, 'transparent']]);
    polygon(ctx, [[left - 1100, base + 11], ...profile, [right + 1100, base + 11]], ground);
    if (index < 2) line(ctx, profile, `rgba(255,151,144,${0.18 - 0.065 * index})`, 0.9);
  });
}

function islandShape(x, z, height, geometry) {
  return geometry.map(([dx, dz]) => [x + dx, height, z + dz]);
}

function terrain(ctx, camera, world) {
  let runway = runwayNear(camera.z);
  if (runway + 260 < camera.z + 130) runway += 2400;
  const local = (height, shape) => islandShape(252, runway, height, shape);
  const projectAll = (vertices) => {
    const points = vertices.map(([x, y, z]) => project(camera, x, y, z));
    return points.every(Boolean) ? points.map(({ x, y }) => [x, y]) : null;
  };
  const shape = [[-161,-274],[-107,-337],[-25,-356],[76,-318],[145,-242],[156,-131],[144,4],[124,153],[72,255],[-11,302],[-94,270],[-136,139],[-164,18],[-175,-140]];
  const shore = projectAll(local(0.5, shape));
  if (!shore) return;
  const beach = projectAll(local(5, shape.map(([x,z]) => [x * 0.96, z * 0.96])));
  const grass = projectAll(local(10, shape.map(([x,z]) => [x * 0.9, z * 0.91])));
  if (!beach || !grass) return;
  polygon(ctx, shore, '#634e66', 'rgba(245,158,139,.43)', 1.5);
  polygon(ctx, beach, '#443745');
  const bounds = grass.map((point) => point[1]);
  polygon(ctx, grass, vertical(ctx, Math.min(...bounds), Math.max(...bounds) + 1, [[0, '#443c50'], [1, '#232638']]), 'rgba(255,170,142,.19)');
  const strip = projectAll(local(11, [[-23,-270],[23,-270],[23,218],[-23,218]]));
  if (!strip) return;
  polygon(ctx, strip, '#242638', '#9f746a', 1.2);
  const paved = projectAll(local(11, [[23,-144],[95,-144],[98,-109],[23,-108]]));
  if (paved) polygon(ctx, paved, '#2d2938', 'rgba(195,137,126,.45)', 0.8);
  for (let z = -255; z < 214; z += 30) {
    const dash = projectAll(local(11.3, [[-1,z],[1,z],[1,z+12],[-1,z+12]]));
    if (dash) polygon(ctx, dash, '#cbb3ac');
    for (const x of [-24, 24]) {
      const lamp = project(camera, 252 + x, 11.5, runway + z);
      if (!lamp) continue;
      const radius = clamp(lamp.scale * 0.8, 0.7, 2.8);
      glow(ctx, lamp.x, lamp.y, radius * 5, 'rgba(255,185,114,.8)');
      oval(ctx, lamp.x, lamp.y, radius, radius * 0.65, '#ffde9c');
    }
  }
  for (const x of [-18, -12, -6, 0, 6, 12, 18]) {
    const lamp = project(camera, 252 + x, 11.7, runway - 275);
    if (!lamp) continue;
    glow(ctx, lamp.x, lamp.y, 6, 'rgba(132,255,214,.8)');
    oval(ctx, lamp.x, lamp.y, 1.2, 0.85, '#c5ffdf');
  }
  const beacon = project(camera, 345, 18, runway - 122);
  if (beacon) {
    const intensity = 0.38 + 0.34 * Math.cos(world.time * 3);
    glow(ctx, beacon.x, beacon.y, 15, `rgba(255,111,119,${intensity})`);
    oval(ctx, beacon.x, beacon.y, 1.7, 1.2, '#ff9c9c');
  }
}

function gateRing(ctx, gate, camera, active, time) {
  const core = project(camera, gate.x, gate.y, gate.z);
  if (!core || core.depth > 2150) return;
  const radius = core.scale * gate.radius;
  if (core.x + radius < -80 || core.x - radius > W + 80 || core.y + radius < -80 || core.y - radius > H + 80) return;

  const cyan = gate.bonus;
  const tint = cyan ? '#64f6ec' : '#ffc175';
  const bright = cyan ? '#e1fffa' : '#fff4cc';
  const dark = cyan ? '#276474' : '#a04b4f';
  const alpha = clamp(1.16 - core.depth / 2050, 0.17, 1) * (active ? 1 : 0.72);
  const thickness = clamp(radius * 0.041, 1.15, 9.5);
  const horizontal = Math.max(0.42, Math.cos(gate.angle - camera.yaw));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(core.x, core.y);
  ctx.scale(horizontal, 1);

  const stroke = (r, color, weight, from = 0, to = TAU) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, from, to);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  };
  ctx.shadowColor = tint;
  ctx.shadowBlur = active ? 31 : 14;
  stroke(radius, tint, thickness * 1.5);
  ctx.shadowBlur = 0;
  stroke(radius + thickness * 0.72, dark, thickness * 0.55);
  const enamel = vertical(ctx, -radius, radius, [[0, bright], [0.25, tint], [0.62, dark], [1, tint]]);
  stroke(radius, enamel, thickness * 1.45);
  stroke(radius - thickness * 0.26, bright, Math.max(0.68, thickness * 0.25));
  if (radius > 24) {
    ctx.lineCap = 'round';
    stroke(radius - thickness * 1.55, tint, 1, -Math.PI * 0.98, -Math.PI * 0.68);
    stroke(radius - thickness * 1.55, tint, 1, 0.08, 1.43);
    for (let i = 0; i < 8; i++) {
      const angle = i * TAU / 8;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      stroke(radius, dark, thickness * 1.44, angle - 0.04, angle + 0.04);
      ctx.shadowColor = tint;
      ctx.shadowBlur = 9 + 4 * Math.sin(time * 3 + i);
      oval(ctx, x, y, thickness * 0.67, thickness * 0.67, bright);
      ctx.shadowBlur = 0;
    }
  }
  ctx.restore();
}

function navigationLight(ctx, x, y, color, core, intensity) {
  ctx.save();
  ctx.globalAlpha = intensity;
  glow(ctx, x, y, 19, color);
  line(ctx, [[x - 9, y], [x + 9, y]], color, 0.65);
  oval(ctx, x, y, 3.1, 2.1, core);
  ctx.restore();
}

function aircraft(ctx, plane, anchor, world, framing) {
  const scale = framing.planeScale ?? 1;
  ctx.save();
  ctx.translate(anchor.x, anchor.y + 4);
  ctx.rotate(plane.bank * 0.53);
  ctx.scale(scale, scale * (1 + plane.pitch * 0.25));
  const pitch = plane.pitch * 33;
  ctx.translate(0, -pitch * 0.25);
  ctx.lineJoin = 'round';
  const metal = vertical(ctx, -53, 44,
    [[0, '#d8b6b0'], [0.31, '#887584'], [0.58, '#473f56'], [1, '#221e34']]);
  const edge = 'rgba(244,181,148,.65)';
  const narrow = new Path2D('M -11 -57 Q -16 -46 -13 -30 L -19 5 Q -18 35 -6 63 Q 0 72 7 63 Q 18 35 19 5 L 13 -30 Q 16 -46 11 -57 Z');
  const wing = [[10,-30],[40,-20],[91,-4],[174,11],[180,20],[174,30],[134,30],[54,21],[17,20]];
  const flap = [[27,12],[75,15],[136,24],[172,23],[173,28],[135,28],[57,20]];
  const tail = [[7,39],[29,41],[66,51],[70,58],[64,64],[37,62],[8,55]];
  oval(ctx, 0, -56 - pitch, 51, 10, 'rgba(227,179,159,.18)');
  oval(ctx, 0, -56 - pitch, 42, 3.8, 'rgba(255,215,178,.17)');
  const blade = Math.cos(plane.propeller) * 45;
  line(ctx, [[-blade, -59 - pitch], [blade, -53 - pitch]], 'rgba(255,226,195,.43)', 1.25);
  oval(ctx, 0, -55 - pitch, 7, 5, '#d0a8a4');

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    polygon(ctx, tail, metal, edge, 0.9);
    polygon(ctx, [[12,48],[37,53],[65,55],[67,60],[62,63],[31,60],[10,53]], '#373046');
    polygon(ctx, wing.map(([x, y]) => [x, y - pitch * 0.35]), metal, edge, 1.05);
    ctx.translate(0, -pitch * 0.35);
    polygon(ctx, [[17,-20],[46,-15],[134,9],[173,14],[178,20],[173,22],[127,15],[41,-8]], 'rgba(235,174,149,.23)');
    polygon(ctx, flap, '#343049', '#686078', 0.65);
    polygon(ctx, [[148,8],[174,12],[179,20],[174,28],[150,29],[155,23]], side === 1 ? '#647b81' : '#96565e');
    line(ctx, [[29,-14],[62,-5],[119,8],[167,16]], 'rgba(251,210,178,.60)', 1);
    line(ctx, [[92,1],[88,17],[92,25]], '#66586e', 0.8);
    line(ctx, [[132,8],[127,21],[133,29]], '#55485f', 0.8);
    line(ctx, [[55,-11],[50,12]], 'rgba(32,29,54,.64)', 1.05);
    for (const x of [45, 53, 61, 69, 77, 85]) {
      oval(ctx, x, 4 + x * 0.09, 0.8, 0.65, '#bc9c9d');
    }
    navigationLight(ctx, 177, 19, side === 1 ? 'rgba(62,255,182,.76)' : 'rgba(255,83,111,.85)',
      side === 1 ? '#c1ffdb' : '#ffe0cf', 0.84 + Math.sin(world.time * 4 + side) * 0.14);
    ctx.restore();
  }

  ctx.save();
  ctx.scale(1, 1 + plane.pitch * 0.15);
  ctx.fillStyle = metal;
  ctx.fill(narrow);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.stroke(narrow);
  polygon(ctx, [[-10,-52],[-13,-26],[-17,-2],[-10,37],[-5,61],[-4,9],[-7,-20]], '#3e3550');
  polygon(ctx, [[9,-46],[12,-29],[17,-3],[13,30],[5,62],[8,22],[10,-5]], 'rgba(224,172,154,.34)');
  const canopy = new Path2D('M -4 -43 Q 2 -46 7 -41 L 12 -19 Q 11 -9 0 -5 Q -11 -9 -12 -18 L -8 -36 Z');
  ctx.fillStyle = vertical(ctx, -44, -5, [[0, '#c3d8dd'], [0.19, '#8e8ca4'], [0.5, '#393854'], [1, '#171c34']]);
  ctx.fill(canopy);
  ctx.strokeStyle = '#d2aba5';
  ctx.lineWidth = 1.2;
  ctx.stroke(canopy);
  line(ctx, [[-10,-23],[0,-28],[9,-25]], '#d3a9a5');
  line(ctx, [[-5,-38],[-8,-28],[-8,-19]], 'rgba(247,223,207,.75)', 1.4);
  line(ctx, [[-12,1],[-7,12],[-5,32]], '#9d7780', 1);
  line(ctx, [[10,-2],[8,17],[5,29]], '#ddaaa2', 1.3);
  polygon(ctx, [[-6,53],[-3,7],[2,-3],[7,10],[6,53],[2,65]], '#6b5367', edge, 0.85);
  polygon(ctx, [[2,3],[7,11],[6,48],[2,61]], '#352b44');
  line(ctx, [[-2,10],[-4,41],[0,60]], '#c08d8f', 0.9);
  navigationLight(ctx, 1, 63, 'rgba(255,220,189,.7)', '#fff4dc', 0.88);
  ctx.restore();

  if (plane.damage > 0) {
    for (let i = 8; i >= 0; i--) {
      const offset = Math.sin(world.time * 10 - i * 0.68) * (1 + i);
      oval(ctx, -32 + offset, 19 + i * 8, 4 + i * 1.7, 2 + i * 1.03, `rgba(44,34,51,${(0.23 - i * 0.019) * plane.damage})`);
    }
  }
  ctx.restore();
}

export function drawFlight(ctx, game) {
  const framing = game.framing ?? {};
  const camera = cameraFor(game.plane, framing);
  const light = sky(ctx, game.world, camera);
  sea(ctx, game.world, camera, light);
  ridges(ctx, game.world, camera);
  terrain(ctx, camera, game.world);
  for (let index = game.world.gates.length - 1; index >= 0; index--) {
    gateRing(ctx, game.world.gates[index], camera, index === 0, game.world.time);
  }
  const plane = game.plane;
  const anchor = project(camera, plane.x, plane.y, plane.z);
  aircraft(ctx, plane, anchor, game.world, framing);

  const shade = ctx.createRadialGradient(W * 0.5, H * 0.46, 268, W * 0.5, H * 0.46, 745);
  shade.addColorStop(0, 'transparent');
  shade.addColorStop(1, 'rgba(5,8,24,.56)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
}
