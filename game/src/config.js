export const VIEW = { width: 1280, height: 800, focal: 700, horizon: 285, near: 1 };

export const FLIGHT = {
  stallSpeed: 42 / 1.943844,
  rotationSpeed: 62 / 1.943844,
  maxSpeed: 73,
  maxBank: 0.83,
  maxDamage: 3,
  gearHeight: 1.5,
  courseWidth: 320,
};

export const COURSE = {
  firstGate: 1100,
  spacing: 300,
  radius: 38,
  bonusRadius: 32,
  firstQuota: 4,
  legs: 3,
  reserve: 8,
  lastGate: 19,
};

export const PALETTE = {
  white: '#fff2df',
  muted: '#c6bfd0',
  gold: '#ffbf79',
  cyan: '#83f6ec',
  red: '#ff887b',
  panel: '#100f24',
};

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const mix = (from, to, amount) => from + (to - from) * amount;
export const approach = (from, to, rate, dt) => mix(from, to, 1 - Math.exp(-rate * dt));
