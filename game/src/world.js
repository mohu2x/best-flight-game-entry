import { COURSE, clamp } from './config.js';
import { seededRandom } from './random.js';

export const quotaForLeg = (leg) => COURSE.firstQuota + Math.min(leg - 1, 8) * 2;

export function courseCenter(z) {
  const distance = Math.max(0, z - 165);
  return 66 * Math.sin(distance / 510) + 37 * Math.sin(distance / 217);
}

function makeGate(world, index) {
  const z = COURSE.firstGate + index * COURSE.spacing;
  const jitter = world.random() - 0.5;
  const rise = world.random() - 0.5;
  const bonus = index > 2 && index % 5 === 4;
  const x = index === 0 ? 0 : courseCenter(z) + 12 * jitter;
  const y = index === 0 ? 72 : 74 + 26 * Math.sin((z - 270) / 380) + 12 * Math.sin(z / 183) + 10 * rise;
  const angle = Math.atan2(courseCenter(z + 32) - courseCenter(z - 32), 64);
  return { x, y, z, angle, bonus, radius: bonus ? COURSE.bonusRadius : COURSE.radius };
}

export function extendCourse(world) {
  while (world.gates.length < COURSE.reserve) {
    world.gates.push(makeGate(world, world.nextGate));
    world.nextGate++;
  }
}

function makeRidge(random, spacing, profile, detail) {
  const points = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const start = profile[i];
    const end = profile[i + 1];
    for (let j = 0; j < 5; j++) {
      const blend = j / 5;
      const height = start + (end - start) * blend;
      const cut = j ? (random() - 0.53) * Math.min(height, detail) : 0;
      points.push([i * spacing + blend * spacing, height + cut]);
    }
  }
  points.push([(profile.length - 1) * spacing, profile.at(-1)]);
  return points;
}

export function makeWorld(seed) {
  const random = seededRandom(seed ^ 0xe183aa67);
  const ridgeRandom = seededRandom(seed ^ 0x63b08142);
  const world = {
    random: seededRandom(seed),
    gates: [],
    nextGate: 0,
    time: 0,
    night: 0,
    ridges: [
      makeRidge(ridgeRandom, 113, [6, 23, 44, 21, 26, 71, 59, 32, 7, 12, 0, 0, 15, 21, 48, 64, 38, 32, 53, 26, 10, 4, 16], 15),
      makeRidge(ridgeRandom, 113, [12, 37, 65, 38, 48, 38, 17, 31, 8, 0, 0, 0, 0, 10, 22, 46, 27, 67, 56, 73, 31, 10, 20], 19),
      makeRidge(ridgeRandom, 113, [18, 26, 33, 59, 28, 17, 20, 4, 0, 0, 0, 0, 0, 0, 4, 14, 11, 20, 43, 28, 37, 13, 16], 13),
    ],
    stars: Array.from({ length: 210 }, () => ({
      x: random() * 1660, y: 10 + random() ** 1.27 * 280,
      radius: 0.35 + random() ** 4 * 1.15, alpha: 0.22 + random() * 0.65,
    })),
    clouds: Array.from({ length: 38 }, () => ({
      x: random() * 1540 - 120, y: 95 + random() ** 0.65 * 258,
      width: 48 + random() ** 1.4 * 297, height: 0.7 + random() ** 1.3 * 5.5,
      alpha: 0.14 + random() * 0.42,
    })),
    waves: Array.from({ length: 1400 }, () => ({
      x: random(), depth: random(), length: random(), tint: random(), phase: random() * 6.283,
    })),
  };
  extendCourse(world);
  return world;
}

export function runwayNear(z) {
  return Math.floor((z + 250) / 2400) * 2400 + 890;
}

export function groundHeight(x, z) {
  const runway = runwayNear(z);
  const dx = (x - 252) / 142;
  const dz = (z - runway) / 340;
  return 11 * clamp((1 - dx * dx - dz * dz) * 2, 0, 1);
}
