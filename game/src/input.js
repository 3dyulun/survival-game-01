// Keyboard, mouse and touch: WASD or arrows to walk, E or click to gather,
// click elsewhere to swing, number keys and on-screen buttons for the rest.
// The canvas never needs focus for the keys to work.

import { VIEW_H, VIEW_W } from './config.js';

/**
 * Wire up input on the canvas and the document. `actions` is the set of
 * callbacks the game provides; the module only translates events into them.
 */
export function bindInput(canvas, actions) {
  const keys = new Set();
  const held = { gather: false };

  const keyFor = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    return k;
  };

  window.addEventListener('keydown', (e) => {
    const k = keyFor(e);
    if (e.repeat) return;
    keys.add(k);
    if (k === 'e') {
      held.gather = true;
      actions.gatherStart();
    }
    if (k === '1') actions.craft('campfire');
    if (k === '2') actions.craft('torch');
    if (k === '3') actions.craft('shelter');
    if (k === '4') actions.eat('berry');
    if (k === '5') actions.eat('cookedBerry');
    if (k === '6') actions.eat('cookedMeat');
    if (k === 'c') actions.cook();
    if (k === 'f') actions.refuel();
    if (k === 'r') actions.sleep();
    if (k === 'm') actions.toggleMute();
    if (k === 'enter') actions.confirm();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === 'e') {
      held.gather = false;
      actions.gatherStop();
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    held.gather = false;
    actions.gatherStop();
  });

  // Pointer: a click on a node gathers it; anywhere else swings the tool.
  const toWorld = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const ox = (rect.width - VIEW_W * scale) / 2;
    const oy = (rect.height - VIEW_H * scale) / 2;
    const vx = (clientX - rect.left - ox) / scale;
    const vy = (clientY - rect.top - oy) / scale;
    return actions.screenToWorld(vx, vy);
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.focus();
    const at = toWorld(e.clientX, e.clientY);
    actions.pointerDown(at.x, at.y);
  });
  canvas.addEventListener('pointerup', (e) => {
    e.preventDefault();
    actions.pointerUp();
  });

  return {
    /** The walk direction this frame, from the keys held down. */
    moveDirection() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      return { dx, dy };
    },
    get gatherHeld() {
      return held.gather;
    },
  };
}
