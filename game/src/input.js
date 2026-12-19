// Keyboard and mouse input, gathered once per frame into a plain object
// the game logic reads. Arrow keys and WASD fly; Enter confirms; P pauses;
// M mutes; H toggles the help card; Escape goes back to the route list.

/** Keys held down right now, by code. */
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.onFirstGesture = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.gesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.gesture();
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  gesture() {
    if (this.onFirstGesture) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  held(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  /** True only on the frame the key went down. */
  hit(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  /** True only on the frame the mouse was pressed. */
  clicked() {
    return this.mouse.clicked;
  }

  /** Call at the end of each frame so hits and clicks do not repeat. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
