// Keyboard and mouse: arrows/WASD to drive, Space to drift, P to pause,
// M to mute, Enter/R to start again, and clickable on-screen buttons.

import { CANVAS } from './config.js';

const keys = new Set();

export function bindInput(canvas, handlers) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.key.toLowerCase());
    handlers.onKey(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS.width;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS.height;
    handlers.onClick(x, y);
  });
}

function down(...names) {
  return names.some((n) => keys.has(n));
}

// The driving input for this frame, from whatever keys are held.
export function readDrivingInput() {
  return {
    throttle: down('w', 'arrowup') ? 1 : 0,
    brake: down('s', 'arrowdown') ? 1 : 0,
    steer: (down('a', 'arrowleft') ? -1 : 0) + (down('d', 'arrowright') ? 1 : 0),
    handbrake: down(' '),
  };
}

export function anyKey() {
  return keys.size > 0;
}
