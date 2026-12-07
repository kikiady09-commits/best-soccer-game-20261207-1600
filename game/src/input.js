// Keyboard and pointer input. Held keys give a move direction; one-shot
// presses (shoot, pass, pause, confirm) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. A mouse click on the pitch is a pass toward that spot
// (or to the teammate standing there); clicks on menu buttons confirm.

export const ACTION_SHOOT = 1;
export const ACTION_PASS = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_TACKLE = 16;
export const ACTION_MUTE = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SHOOT = new Set(['Space', 'KeyZ']);
const PASS = new Set(['KeyX', 'KeyC']);
const TACKLE = new Set(['KeyV']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Enter']);
const MUTE = new Set(['KeyM']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let click = null; // { x, y } in canvas CSS pixels, taken once
  let sprinting = false;

  function press(action, event) {
    if (!event.repeat) actions |= action;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (SHOOT.has(event.code)) {
      press(ACTION_SHOOT, event);
      // Space is also the confirm key on the menus: without this second
      // flag the title screen would never start on Space, because the
      // shoot branch above wins the if-else chain. During play the
      // confirm flag is harmless — the world ignores it.
      if (event.code === 'Space') press(ACTION_CONFIRM, event);
    } else if (PASS.has(event.code)) press(ACTION_PASS, event);
    else if (TACKLE.has(event.code)) press(ACTION_TACKLE, event);
    else if (PAUSE.has(event.code)) press(ACTION_PAUSE, event);
    else if (CONFIRM.has(event.code)) press(ACTION_CONFIRM, event);
    else if (MUTE.has(event.code)) press(ACTION_MUTE, event);
    else if (SPRINT.has(event.code)) sprinting = true;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (SPRINT.has(event.code)) sprinting = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    sprinting = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  function hasAny(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Normalised move vector from the held keys, { x, y } in [-1, 1]. */
    move() {
      const x = (hasAny(RIGHT) ? 1 : 0) - (hasAny(LEFT) ? 1 : 0);
      const y = (hasAny(DOWN) ? 1 : 0) - (hasAny(UP) ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    get sprinting() {
      return sprinting;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer click since the last call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
