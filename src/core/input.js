
// input.js
// Translates raw keyboard and other input events into named actions.
// The rest of the game never needs to know which physical input was used.
//
// Supports WASD and arrow keys simultaneously.
// Up/W are mapped to the shared "up" action.
// P toggles the gameplay pause state.
//
// The main menu can selectively ignore keys so menu-only input,
// such as the PENGUIN cheat code, cannot trigger gameplay actions.

const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',

  ArrowRight: 'right',
  KeyD: 'right',

  ArrowUp: 'up',
  KeyW: 'up',

  ArrowDown: 'down',
  KeyS: 'down',

  Space: 'jump',

  Enter: 'confirm',
  Escape: 'back',

  KeyJ: 'attack',
  KeyX: 'attack',

  KeyP: 'pause',
};

export class InputHandler {
  constructor({ shouldIgnoreKey = () => false } = {}) {
    this.actions = {};
    this.justPressed = {};

    window.addEventListener('keydown', (event) => {
      // Ignore keys that belong exclusively to another screen.
      if (shouldIgnoreKey(event)) return;

      const action = KEY_MAP[event.code];

      if (!action) return;

      if (!this.actions[action]) {
        this.justPressed[action] = true;
      }

      this.actions[action] = true;
      event.preventDefault();
    });

    window.addEventListener('keyup', (event) => {
      if (shouldIgnoreKey(event)) return;

      const action = KEY_MAP[event.code];

      if (!action) return;

      this.actions[action] = false;
    });
  }

  isDown(action) {
    return this.actions[action] === true;
  }

  consumeJustPressed(action) {
    if (!this.justPressed[action]) {
      return false;
    }

    this.justPressed[action] = false;
    return true;
  }

  // Allows other input devices, such as the mouse, to trigger an action.
  triggerJustPressed(action) {
    this.justPressed[action] = true;
  }

  // Clears held actions and pending key presses.
  // Useful when transitioning between menus and gameplay.
  clearInput() {
    this.actions = {};
    this.justPressed = {};
  }

  getHorizontalAxis() {
    const left = this.isDown('left');
    const right = this.isDown('right');

    if (left && right) return 0;

    if (left) return -1;
    if (right) return 1;

    return 0;
  }
}
