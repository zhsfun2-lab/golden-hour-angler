// Keyboard and mouse, reduced to the few intents the game needs:
// press (a fresh tap), hold (still down) and click position.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys tapped since the last frame was read
    this.mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
    this.onFirstGesture = null;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
  }

  /** True while Space (or the mouse button) is held down. */
  get actionHeld() {
    return this.keys.has('Space') || this.mouse.down;
  }

  /** True once for each fresh tap of Space / click, until the frame is read. */
  get actionPressed() {
    return this.pressed.has('Space') || this.mouse.clicked;
  }

  /** True once for each fresh tap of the named key code. */
  keyPressed(code) {
    return this.pressed.has(code);
  }

  /** True while the named key is held. */
  keyHeld(code) {
    return this.keys.has(code);
  }

  /** Call at the end of each frame: a tap counts for exactly one frame. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
