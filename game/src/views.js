import { VIEW, clamp, mix } from './config.js';
import { destination } from './world.js';

const { width: W, focal: F } = VIEW;

// Preserve the original pilot-eye camera exactly.
export function cockpitCamera(plane) {
  const yaw = plane.yaw;
  return {
    x: plane.x, y: plane.y + 0.65 + Math.sin(plane.bounce * 24) * plane.bounce * 0.08, z: plane.z,
    sin: Math.sin(yaw), cos: Math.cos(yaw), yaw,
    sp: Math.sin(plane.pitch), cp: Math.cos(plane.pitch),
    horizon: VIEW.horizon + Math.tan(plane.pitch) * F,
    center: W / 2,
  };
}

function orientedCamera(position, yaw, pitch) {
  return { ...position, yaw, sin: Math.sin(yaw), cos: Math.cos(yaw),
    sp: Math.sin(pitch), cp: Math.cos(pitch), center: W / 2,
    horizon: VIEW.horizon + Math.tan(pitch) * F };
}

function lookAt(position, target) {
  const dx = target.x - position.x, dz = target.z - position.z;
  return orientedCamera(position, Math.atan2(dx, dz),
    Math.atan2(target.y - position.y, Math.hypot(dx, dz)));
}

export function cameraForView(plane, view) {
  if (view === 'chase') {
    // Attitude is already damped by the aircraft. Use a restrained fraction of
    // pitch/bank for the camera boom, without introducing simulation state.
    const sy = Math.sin(plane.yaw), cy = Math.cos(plane.yaw);
    const pitch = plane.pitch * .25, side = Math.sin(plane.bank) * .35;
    const position = { x: plane.x - sy * 11 + cy * side,
      y: plane.y + 3 - Math.sin(pitch) * 11, z: plane.z - cy * 11 - sy * side };
    return lookAt(position, { x: plane.x + sy * 28,
      y: plane.y + 1.5 + Math.sin(pitch) * 28, z: plane.z + cy * 28 });
  }
  if (view === 'tower') {
    return lookAt({ x: destination.x + destination.width / 2 + 24,
      y: destination.altitude + 9, z: destination.start + 36 }, plane);
  }
  return cockpitCamera(plane);
}

export function viewMix(game) {
  const progress = clamp(game.viewBlend ?? 1, 0, 1);
  const blend = progress * progress * (3 - 2 * progress);
  const from = game.viewFrom ?? 'cockpit', to = game.view ?? 'cockpit';
  const cockpit = mix(Number(from === 'cockpit'), Number(to === 'cockpit'), blend);
  return { blend, cockpit, external: 1 - cockpit };
}

const mixAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export function cameraForGame(game) {
  const to = cameraForView(game.plane, game.view);
  const { blend } = viewMix(game);
  if (blend === 1) return to;
  const from = cameraForView(game.plane, game.viewFrom);
  if (blend === 0) return from;
  return orientedCamera({ x: mix(from.x, to.x, blend), y: mix(from.y, to.y, blend),
    z: mix(from.z, to.z, blend) }, mixAngle(from.yaw, to.yaw, blend),
    mixAngle(Math.atan2(from.sp, from.cp), Math.atan2(to.sp, to.cp), blend));
}
