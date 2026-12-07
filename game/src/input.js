// Keyboard + mouse input. Tracks held keys, edge-triggered presses (consumed
// once per frame by the game loop) and the last click position in canvas pixels.
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.click = null;
    this.aimX = 1;
    this.aimY = 0;
    window.addEventListener('keydown', (event) => {
      if (GAME_KEYS.includes(event.code) || GAME_KEYS.includes(event.key)) event.preventDefault();
      const code = event.code || event.key;
      if (!event.repeat) this.pressed.add(code);
      this.held.add(code);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code || event.key);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.click = { x, y };
      this.pressed.add('MouseClick');
    });
  }

  isDown(...codes) {
    return codes.some((code) => this.held.has(code));
  }

  wasPressed(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  takeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  // Normalised move direction from WASD / arrow keys; (0, 0) when idle.
  moveDirection() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA', 'ArrowLeft')) x -= 1;
    if (this.isDown('KeyD', 'ArrowRight')) x += 1;
    if (this.isDown('KeyW', 'ArrowUp')) y -= 1;
    if (this.isDown('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  endFrame() {
    this.pressed.clear();
  }
}
