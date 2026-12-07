// input.js — keyboard (arrows / WASD to move, Space to pass, X to shoot,
// Shift to sprint, M to mute, R to restart at full time) and mouse click to
// pass toward the pointer. Tracks held keys, edge-triggered presses, and the
// pointer position in canvas coordinates.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed once per tick
    this.pointer = { x: 0, y: 0, clicked: false, down: false };
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointer.down = false; });

    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    };
    canvas.addEventListener('pointermove', (e) => { this.pointer = { ...this.pointer, ...toCanvas(e) }; });
    canvas.addEventListener('pointerdown', (e) => {
      this.pointer = { ...toCanvas(e), clicked: true, down: true };
    });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
  }

  /** Movement vector from arrows or WASD, normalized. */
  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) x -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) x += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) y -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  get sprint() { return this.keys.has('shift'); }

  /** True once on the tick the key went down; call once per tick. */
  wasPressed(...keys) {
    return keys.some((k) => this.pressed.has(k));
  }

  consumeClick() {
    const c = this.pointer.clicked;
    this.pointer.clicked = false;
    return c;
  }

  endTick() { this.pressed.clear(); }
}
