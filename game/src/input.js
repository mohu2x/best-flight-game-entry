import { clamp } from './config.js';

const commands = {
  Enter: 'restart',
  KeyR: 'restart',
  KeyP: 'pause',
  KeyV: 'view',
};

const bindings = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  climb: ['ArrowUp', 'KeyW'],
  dive: ['ArrowDown', 'KeyS'],
  rudderLeft: ['KeyQ'],
  rudderRight: ['KeyE'],
  brake: ['Space'],
  more: ['ShiftLeft', 'ShiftRight', 'PageUp'],
  less: ['ControlLeft', 'ControlRight', 'PageDown'],
};
const handled = new Set([...Object.keys(commands), ...Object.values(bindings).flat()]);

export function createInput(canvas, command) {
  const held = new Set();
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (!handled.has(event.code)) return;
    event.preventDefault();
    held.add(event.code);
    if (!event.repeat && commands[event.code]) command(commands[event.code]);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    pointer = null;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' && event.buttons === 0) return;
    const bounds = canvas.getBoundingClientRect();
    pointer = {
      x: clamp(((event.clientX - bounds.left) / bounds.width - 0.5) * 2.1, -1, 1),
      y: clamp((0.53 - (event.clientY - bounds.top) / bounds.height) * 2, -1, 1),
      time: performance.now(),
    };
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('pointerdown', () => {
    canvas.focus();
    command('start');
  });

  const down = (key) => Number(bindings[key].some((code) => held.has(code)));
  return {
    read(now) {
      const bank = down('right') - down('left');
      const pitch = down('climb') - down('dive');
      const influence = pointer ? clamp(1 - (now - pointer.time - 850) / 650, 0, 1) : 0;
      return {
        bank: bank || (pointer?.x ?? 0) * 0.56 * influence,
        pitch: pitch || (pointer?.y ?? 0) * 0.48 * influence,
        throttle: down('more') - down('less'),
        rudder: down('rudderRight') - down('rudderLeft'),
        brake: down('brake'),
      };
    },
    resetPointer() { pointer = null; },
  };
}
