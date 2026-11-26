import { VIEW, clamp, mix } from './config.js';
import { drawCockpit } from './cockpit.js';
import { cameraForGame, viewMix } from './views.js';
import { drawAircraft } from './plane-model.js';
import { RUNWAYS, groundHeight } from './world.js';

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

function project(camera, x, y, z) {
  const dx = x - camera.x, dz = z - camera.z, dy = y - camera.y;
  const forward = dx * camera.sin + dz * camera.cos;
  const depth = forward * camera.cp + dy * camera.sp;
  if (depth < VIEW.near - 0.00001) return null;
  const scale = F / depth;
  return { x: camera.center + (dx * camera.cos - dz * camera.sin) * scale,
    y: VIEW.horizon - (dy * camera.cp - forward * camera.sp) * scale, scale, depth };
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
  ctx.fillRect(-W, -H, W * 3, H + horizon + 13);
  glow(ctx, sunX, horizon - 5, 390, `rgba(255,157,112,${0.54 - night * 0.37})`, 'rgba(244,123,118,.19)');
  const shaft=vertical(ctx,sunY-25,horizon+100,[[0,`rgba(255,217,161,${.065*(1-night)})`],[1,'transparent']]);
  polygon(ctx,[[sunX-19,sunY-25],[sunX+20,sunY-25],[sunX+180,horizon+100],[sunX-115,horizon+100]],shaft);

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
    glow(ctx, sunX, sunY, 167, 'rgba(255,184,119,.90)', 'rgba(255,139,105,.38)');
    glow(ctx, sunX, sunY, 82, 'rgba(255,226,160,.92)', 'rgba(255,174,115,.52)');
    oval(ctx, sunX, sunY, sunRadius, sunRadius, vertical(ctx, sunY - sunRadius, sunY + sunRadius, [
      [0, '#fff2b7'], [0.55, '#ffd393'], [1, '#ff9d72'],
    ]));
    ctx.restore();
  }
  return { sunX, night };
}

function sea(ctx, world, camera, light, external) {
  const horizon = camera.horizon;
  ctx.fillStyle = vertical(ctx, horizon, H, [
    [0, hue([122, 75, 105], [46, 42, 76], light.night)],
    [0.22, hue([64, 51, 86], [25, 31, 62], light.night)],
    [0.55, hue([33, 35, 65], [12, 20, 44], light.night)],
    [1, '#0a1429'],
  ]);
  ctx.fillRect(-W, horizon, W * 3, H * 3);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-W, horizon, W * 3, H * 3);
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

  for (let i = 0; i < 61 + (external > 0 ? 24 : 0); i++) {
    const wave = world.waves[i];
    const foreground = i >= 61;
    const depth = foreground ? 0.65 + wave.depth * 0.35 : wave.depth ** 1.7;
    const x = light.sunX + (wave.x - 0.5) * (18 + depth * 210);
    const y = horizon + 3 + depth * (H - horizon) * (foreground ? 0.98 : 0.81);
    const width = (3 + wave.length ** 2 * (17 + depth * 37)) * (1 + external * depth ** 3 * 0.3);
    const shine = ctx.createLinearGradient(x - width, y, x + width, y);
    shine.addColorStop(0, 'transparent');
    const shimmer=.82+.18*Math.sin(world.time*1.7+wave.phase);
    shine.addColorStop(.35, `rgba(255,184,132,${.13*(1-light.night)})`);
    shine.addColorStop(0.5, `rgba(255,218,166,${(0.47 - depth * 0.26) * (1 - light.night)*shimmer})`);
    shine.addColorStop(1, 'transparent');
    if (foreground) { ctx.save(); ctx.globalAlpha *= external * 0.75; }
    line(ctx, [[x - width, y], [x + width, y]], shine, 0.6 + depth);
    if (foreground) ctx.restore();
  }
}

function ridges(ctx, world, camera) {
  const fills = [
    [[115, 68, 99], [55, 44, 76]],
    [[76, 49, 80], [33, 32, 59]],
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

// Clip world polygons at the eye plane, so the runway stays visible under the nose.
function worldPolygon(ctx, camera, vertices, fill, edge) {
  let clipped = [];
  const depth = p => ((p[0] - camera.x) * camera.sin + (p[2] - camera.z) * camera.cos) * camera.cp + (p[1] - camera.y) * camera.sp;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i], b = vertices[(i + 1) % vertices.length];
    const da = depth(a), db = depth(b);
    if (da >= VIEW.near) clipped.push(a);
    if ((da >= VIEW.near) !== (db >= VIEW.near)) {
      const t = (VIEW.near - da) / (db - da);
      clipped.push(a.map((v, j) => mix(v, b[j], t)));
    }
  }
  if (clipped.length < 3) return;
  const points = clipped.map(p => project(camera, ...p));
  if (points.some(p => !p)) return;
  polygon(ctx, points.map(p => [p.x, p.y]), fill, edge, 0.8);
}

function terrain(ctx, camera) {
  for (const r of [...RUNWAYS].reverse()) {
    if (r.end < camera.z - 100 || r.start > camera.z + 10000) continue;
    const quad = (x1, z1, x2, z2, y, fill, edge) => worldPolygon(ctx, camera,
      [[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]], fill, edge);
    // A low coastal headland, sampled from the same surface as the physics.
    for (let z = r.end + 165; z > r.start - 165; z -= 55) {
      for (let x = -170; x < 170; x += 34) {
        const points = [[x,z],[x+34,z],[x+34,z-55],[x,z-55]].map(([px,pz]) => [px,groundHeight(px,pz),pz]);
        worldPolygon(ctx, camera, points, groundHeight(x+17,z-27) > 15 ? '#353944' : '#514451');
      }
    }
    quad(-r.width/2-2,r.start,r.width/2+2,r.end,r.altitude+0.02,'#99847d');
    quad(-r.width/2,r.start,r.width/2,r.end,r.altitude+0.03,'#222b36');
    for (const x of [-r.width/2+1.3, r.width/2-1.7]) quad(x,r.start,x+0.4,r.end,r.altitude+0.05,'#bfb8ab');
    for (let z = r.start + 110; z < r.end - 70; z += 55) quad(-0.65,z,0.65,z+24,r.altitude+0.05,'#e6d8bb');
    for (const end of [r.start+12, r.end-37]) {
      for (const x of [-24,-19,-14,-9,7,12,17,22]) quad(x,end,x+2,end+23,r.altitude+0.05,'#dfd6c2');
    }
    // Runway 36, laid out as painted seven-segment numerals in world space.
    const segments = [[0,0,4,1],[3,0,4,5],[3,5,4,10],[0,9,4,10],[0,5,1,10],[0,0,1,5],[0,4.5,4,5.5]];
    [[-6,[0,1,2,3,6]],[2,[0,2,3,4,5,6]]].forEach(([offset, list]) => {
      for (const i of list) {
        const [a,b,c,d] = segments[i];
        quad(offset+a,r.start+78-b*2,offset+c,r.start+78-d*2,r.altitude+0.06,'#e8dcc7');
      }
    });
    for (let z = r.start; z <= r.end; z += 55) {
      for (const x of [-r.width/2-1, r.width/2+1]) {
        const lamp = project(camera,x,r.altitude+0.2,z);
        if (!lamp) continue;
        const radius = clamp(lamp.scale*0.15,0.65,3);
        glow(ctx,lamp.x,lamp.y,radius*4,'rgba(255,205,145,.55)');
        oval(ctx,lamp.x,lamp.y,radius,radius*0.7,'#ffe2ab');
      }
    }
    for (const x of [-24,-16,-8,0,8,16,24]) {
      const lamp = project(camera,x,r.altitude+0.25,r.start);
      if (lamp) { glow(ctx,lamp.x,lamp.y,4,'rgba(119,255,199,.5)'); oval(ctx,lamp.x,lamp.y,1.4,1,'#b8ffdc'); }
    }
    if (r.id === 'DEST') {
      for (let z=r.start-80;z>=r.start-500;z-=80) {
        for (const x of [-7,0,7]) {
          const lamp=project(camera,x,2,z);
          if (lamp) { glow(ctx,lamp.x,lamp.y,4,'rgba(255,206,151,.35)'); oval(ctx,lamp.x,lamp.y,1,1,'#ffe8be'); }
        }
      }
    }
  }
}

function gateRing(ctx, gate, camera, active, time) {
  const core = project(camera, gate.x, gate.y, gate.z);
  if (!core || core.depth > 2150) return;
  const radius = core.scale * gate.radius;
  if (core.x + radius < -80 || core.x - radius > W + 80 || core.y + radius < -80 || core.y - radius > H + 80) return;

  if (gate.approach) {
    ctx.save(); ctx.globalAlpha = clamp(1 - core.depth / 3200, 0.14, 0.7);
    const rw = radius * 1.3, rh = radius * 0.52, corner = Math.min(24, rw * 0.3);
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      line(ctx, [[core.x+sx*(rw-corner),core.y+sy*rh],[core.x+sx*rw,core.y+sy*rh],[core.x+sx*rw,core.y+sy*(rh-corner)]], '#ade0cd', 1.5);
    }
    ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#c3e6d4';
    ctx.fillText('36  /  FINAL', core.x, core.y-rh-10); ctx.restore(); return true;
  }
  const cyan = gate.bonus;
  const tint = cyan ? '#64f6ec' : '#ffc175';
  const bright = cyan ? '#e1fffa' : '#fff4cc';
  const dark = cyan ? '#276474' : '#a04b4f';
  const alpha = clamp(1.16 - core.depth / 2050, 0.17, 1) * (active ? 1 : 0.72);
  const thickness = clamp(radius * 0.041, 1.15, 9.5);
  const horizontal = Math.max(0.42, Math.cos(gate.angle - camera.yaw));
  ctx.save();ctx.globalAlpha = alpha;ctx.translate(core.x, core.y);ctx.scale(horizontal, 1);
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

export function drawFlight(ctx, game) {
  const camera = cameraForGame(game);
  const { cockpit, external } = viewMix(game);
  ctx.fillStyle = '#10182b'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W/2, VIEW.horizon); ctx.rotate(-game.plane.bank * cockpit); ctx.translate(-W/2, -VIEW.horizon);
  const light = sky(ctx, game.world, camera);
  sea(ctx, game.world, camera, light, external);
  ridges(ctx, game.world, camera);
  terrain(ctx, camera);
  const gates = game.phase === 'RETURN' ? game.world.approach ?? [] : game.world.gates;
  // The nearest visible gate ahead is the single final target in every view.
  // Cockpit final approach had the same overlapping labels; its styling stays intact.
  if (game.phase === 'RETURN') {
    for (const gate of gates) {
      if (gate.z > game.plane.z && gateRing(ctx, gate, camera, true, game.world.time)) break;
    }
  } else for (let index = gates.length - 1; index >= 0; index--)
    gateRing(ctx, gates[index], camera, index === 0, game.world.time);
  if (external > 0) drawAircraft(ctx, game, camera, project, external);
  ctx.restore();
  const shade = ctx.createRadialGradient(W*.5,H*.4,230,W*.5,H*.4,770);
  shade.addColorStop(0,'transparent'); shade.addColorStop(1,'rgba(5,8,24,.48)');
  ctx.fillStyle=shade; ctx.fillRect(0,0,W,H);
  if (cockpit === 1) drawCockpit(ctx, game);
  else if (cockpit > 0) {
    ctx.save(); ctx.globalAlpha = cockpit; ctx.translate(0, (1 - cockpit) * H * .48);
    drawCockpit(ctx, game); ctx.restore();
  }
}
