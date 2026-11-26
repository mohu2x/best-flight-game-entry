import { FLIGHT, approach, clamp } from './config.js';

// Positions are metres; speed is true airspeed in m/s; attitude is radians.
export const KNOTS = 1.943844;
export const FEET = 3.28084;
export const FPM = 196.8504;
const G = 9.81;

export function makePlane() {
  return {
    x: 0, y: 19.5, z: 65, speed: 0, groundSpeed: 0, verticalSpeed: 0,
    throttle: 0, bank: 0, pitch: 0, yaw: 0, fuel: 100, damage: 0,
    onGround: true, brakes: true, stalled: false, crashed: false,
    controls: { bank: 0, pitch: 0, rudder: 0 }, wind: { x: 0, z: 0 },
    lift: 0, effectiveness: 0, glide: 0, propeller: 0, bounce: 0,
  };
}

export function windAt(time, leg) {
  const gust = Math.sin(time * 0.47) * Math.sin(time * 0.19 + 1);
  return { x: 0.65 + leg * 0.48 + gust * (0.25 + leg * 0.22), z: -2.2 - leg * 0.55 + gust * 0.6 };
}

export function stepPlane(p, input, dt, time, leg) {
  if (p.crashed) return;
  p.wind = windAt(time, leg);
  const powered = p.fuel > 0;
  p.throttle = powered && !p.landed ? clamp(p.throttle + (input.throttle || 0) * 0.38 * dt, 0, 1) : 0;
  if ((input.throttle || 0) > 0) p.brakes = false;
  for (const axis of ['bank', 'pitch', 'rudder']) {
    p.controls[axis] = approach(p.controls[axis], clamp(input[axis] || 0, -1, 1), 5, dt);
  }
  p.effectiveness = clamp((p.speed / 39) ** 2, 0.09, 1.35);
  p.bounce = Math.max(0, p.bounce - dt);
  const headwind = -(p.wind.x * Math.sin(p.yaw) + p.wind.z * Math.cos(p.yaw));
  if (p.onGround) {
    // Nose-wheel steering, rolling resistance and braking. Ailerons cannot turn the aircraft on the ground.
    p.bank = approach(p.bank, 0, 5, dt);
    p.yaw += p.controls.rudder * 0.24 * clamp(p.groundSpeed / 20, 0, 1) * dt;
    const braking = p.brakes || input.brake || p.landed;
    const accel = 4.6 * p.throttle - 0.00165 * p.speed ** 2 - 0.26 - (braking ? 3.4 : 0);
    p.groundSpeed = Math.max(0, p.groundSpeed + accel * dt);
    p.speed = Math.max(0, p.groundSpeed + headwind);
    p.pitch = approach(p.pitch, p.landed ? 0 : Math.max(0, p.controls.pitch) * 0.21 * p.effectiveness, 2.4, dt);
    p.lift = 0.0105 * p.speed ** 2 * clamp(0.24 + 4.6 * p.pitch, 0, 1.45);
    p.verticalSpeed = 0;
    p.x += Math.sin(p.yaw) * p.groundSpeed * dt;
    p.z += Math.cos(p.yaw) * p.groundSpeed * dt;
    p.stalled = false;
    if (!p.landed && p.speed >= FLIGHT.rotationSpeed && p.lift > G && p.pitch > 0.09) {
      p.onGround = false;
      p.verticalSpeed = Math.max(0.45, (p.lift - G) * dt);
      p.y += p.verticalSpeed * dt;
    }
  } else {
    // A reduced-order aerodynamic model: lift acts normal to the air-relative flight path.
    const gamma = Math.asin(clamp(p.verticalSpeed / Math.max(10, p.speed), -0.75, 0.75));
    const alpha = p.pitch - gamma;
    const slow = p.speed < FLIGHT.stallSpeed;
    p.stalled = slow || alpha > 0.31;
    const authority = p.effectiveness * (p.stalled ? 0.28 : 1);
    let targetPitch = 0.065 + p.controls.pitch * (p.controls.pitch >= 0 ? 0.32 : 0.44);
    if (p.stalled) targetPitch = -0.23 + p.controls.pitch * 0.09;
    p.pitch = approach(p.pitch, targetPitch, 1.9 * authority, dt);
    p.bank = approach(p.bank, p.controls.bank * FLIGHT.maxBank, 2.7 * authority, dt);
    let cl = clamp(0.24 + 4.6 * alpha, -0.6, 1.55);
    if (p.stalled) cl *= slow ? clamp(p.speed / FLIGHT.stallSpeed, 0.2, 0.72) : 0.48;
    p.lift = 0.0105 * p.speed ** 2 * cl;
    const drag = 0.00125 * p.speed ** 2 + 0.36 + 0.34 * cl * cl + p.damage * 0.12;
    p.speed = clamp(p.speed + (5.3 * p.throttle - drag - G * Math.sin(gamma)) * dt, 5, FLIGHT.maxSpeed);
    p.verticalSpeed = clamp(p.verticalSpeed + (p.lift * Math.cos(p.bank) * Math.cos(gamma) - G) * dt, -48, 24);
    p.yaw += (G * Math.tan(p.bank) / Math.max(16, p.speed) + p.controls.rudder * 0.075 * authority) * dt;
    const forward = Math.sqrt(Math.max(1, p.speed ** 2 - p.verticalSpeed ** 2));
    const vx = Math.sin(p.yaw) * forward + p.wind.x;
    const vz = Math.cos(p.yaw) * forward + p.wind.z;
    p.groundSpeed = Math.hypot(vx, vz);
    p.x += vx * dt;
    p.z += vz * dt;
    p.y += p.verticalSpeed * dt;
  }
  p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
  p.fuel = Math.max(0, p.fuel - (powered ? 0.07 + 0.45 * p.throttle ** 1.7 : 0) * dt);
  p.glide = powered ? 0 : p.glide + dt;
  p.propeller = (p.propeller + (p.speed * 0.32 + p.throttle * 30) * dt) % (Math.PI * 2);
}
