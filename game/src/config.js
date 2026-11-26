export const VIEW = { width: 1280, height: 800, focal: 750, horizon: 365, near: 14 };

export const FLIGHT = {
  minSpeed: 37,
  maxSpeed: 125,
  cruiseSpeed: 69,
  startThrottle: 0.57,
  maxBank: 0.91,
  climbAngle: 0.43,
  diveAngle: 0.53,
  maxDamage: 3,
  courseWidth: 245,
  floor: 8,
  ceiling: 365,
};

export const COURSE = {
  firstGate: 248,
  spacing: 182,
  radius: 29,
  bonusRadius: 22,
  firstQuota: 6,
  reserve: 12,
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
