import { COURSE, clamp } from './config.js';
import { seededRandom } from './random.js';

export const quotaForLeg = (leg) => COURSE.firstQuota + (leg - 1) * 2;
export const RUNWAYS = [
  { id: 'HOME', name: 'CAPE AERODROME', x: 0, start: 0, end: 850, width: 56, altitude: 18 },
  { id: 'DEST', name: 'DUSK POINT', x: 0, start: 8100, end: 9300, width: 64, altitude: 18 },
];
export const destination = RUNWAYS[1];
export function runwayAt(x, z) {
  return RUNWAYS.find(r => Math.abs(x - r.x) <= r.width / 2 && z >= r.start && z <= r.end);
}
export function approachAltitude(z) {
  return destination.altitude + 1.5 + Math.max(0, destination.start + 170 - z) * 0.055;
}
export function approachGates() {
  return [6900, 7450, 7860].map(z => ({ x: 0, y: approachAltitude(z), z, angle: 0, radius: 50, approach: true }));
}

export function courseCenter(z) {
  const distance = Math.max(0, z - 1100);
  return 74 * Math.sin(distance / 780) + 36 * Math.sin(distance / 410);
}

function makeGate(world, index) {
  const z = COURSE.firstGate + index * COURSE.spacing;
  const jitter = world.random() - 0.5;
  const rise = world.random() - 0.5;
  const bonus = index > 2 && index % 5 === 4;
  const x = index === 0 ? 0 : courseCenter(z) + 12 * jitter;
  const y = 115 + 17 * Math.sin((z - 1100) / 700) + 6 * rise;
  const angle = Math.atan2(courseCenter(z + 32) - courseCenter(z - 32), 64);
  return { x, y, z, angle, bonus, radius: bonus ? COURSE.bonusRadius : COURSE.radius };
}

export function extendCourse(world) {
  while (!world.missionComplete && world.gates.length < COURSE.reserve && world.nextGate <= COURSE.lastGate) {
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

// The strip and its shoulders share the exact elevation used by ground handling.
export function groundHeight(x, z) {
  for (const r of RUNWAYS) {
    const lateral = Math.max(0, Math.abs(x - r.x) - r.width / 2 - 30) / 100;
    const longitudinal = Math.max(0, r.start - 35 - z, z - r.end - 35) / 130;
    const edge = Math.max(lateral, longitudinal);
    if (edge < 1) return r.altitude * (1 - edge);
  }
  return 0;
}
