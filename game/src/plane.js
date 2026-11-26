import { FLIGHT, approach, clamp } from './config.js';

export function makePlane() {
  return {
    x: 0, y: 72, z: 0,
    speed: FLIGHT.cruiseSpeed,
    throttle: FLIGHT.startThrottle,
    bank: 0, pitch: 0, yaw: 0,
    fuel: 100, damage: 0, invulnerable: 0,
    glide: 0, propeller: 0,
  };
}

export function stepPlane(plane, input, dt, time, leg) {
  const speedFactor = clamp(plane.speed / 75, 0.48, 1.4);
  const responsiveness = 2.55 + speedFactor * 1.65;
  const unpowered = plane.fuel <= 0;
  plane.throttle = unpowered ? 0 : clamp(plane.throttle + input.throttle * 0.44 * dt, 0, 1);
  const wind = Math.min(leg - 1, 9);
  const gust = Math.sin(time * 1.3) * Math.sin(time * 0.37 + 1);
  plane.bank = approach(plane.bank, input.bank * FLIGHT.maxBank + gust * wind * 0.032, responsiveness, dt);
  const pitch = input.pitch * (input.pitch >= 0 ? FLIGHT.climbAngle : FLIGHT.diveAngle);
  plane.pitch = approach(plane.pitch, unpowered ? pitch * 0.32 - 0.18 : pitch, responsiveness * 0.8, dt);
  const targetSpeed = unpowered ? 47 : 41 + plane.throttle * 68;
  const acceleration = (targetSpeed - plane.speed) * 0.53 - Math.sin(plane.pitch) * 19 - Math.abs(plane.bank) * 8;
  plane.speed = clamp(plane.speed + acceleration * dt, FLIGHT.minSpeed, FLIGHT.maxSpeed);
  plane.yaw += (Math.sin(plane.bank) * (0.32 + speedFactor * 0.18) + gust * wind * 0.009) * dt;
  plane.yaw = clamp(plane.yaw, -1.02, 1.02);
  const forward = Math.cos(plane.pitch) * plane.speed;
  plane.x += (Math.sin(plane.yaw) * forward + gust * wind * 1.35) * dt;
  plane.z += Math.cos(plane.yaw) * forward * dt;
  const sink = Math.max(0, 57 - plane.speed) * 0.18 + (unpowered ? 3 : 0);
  plane.y = Math.min(FLIGHT.ceiling, plane.y + (Math.sin(plane.pitch) * plane.speed - sink) * dt);
  const burn = 0.57 + plane.throttle ** 2 * 2.32;
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  plane.glide = unpowered ? plane.glide + dt : 0;
  plane.invulnerable = Math.max(0, plane.invulnerable - dt);
  plane.propeller = (plane.propeller + (plane.speed * 0.32 + plane.throttle * 21) * dt) % (Math.PI * 2);
}
