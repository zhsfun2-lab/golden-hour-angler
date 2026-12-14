// Keyboard + mouse input, reduced to per-frame edges the world consumes.
// Space / mouse press = cast charge, hook, reel. L/B/H/M/Esc are keys.
// The world clears the edges each frame after reading them.

export class Input {
  constructor(canvas, onFirstGesture) {
    this.canvas = canvas;
    this.onFirstGesture = onFirstGesture;
    // per-frame edges, consumed by the world then cleared
    this.pressed = false; // space or mouse went down this frame
    this.released = false; // space or mouse went up this frame
    this.held = false; // space or mouse is currently down
    this.click = null; // {x, y} mouse-down point, consumed once
    this.keys = []; // single-letter / named keys pressed this frame
    this.mouse = { x: 0, y: 0 };

    canvas.addEventListener('mousedown', (e) => {
      const p = this.toCanvas(e);
      this.mouse = p;
      if (!this.held) this.pressed = true;
      this.held = true;
      this.click = p;
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('mouseup', () => {
      if (this.held) this.released = true;
      this.held = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      this.mouse = this.toCanvas(e);
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          if (!this.held) this.pressed = true;
          this.held = true;
        }
        if (this.onFirstGesture) this.onFirstGesture();
      } else if (e.key === 'Escape') {
        this.keys.push('Escape');
      } else if (e.key.length === 1) {
        this.keys.push(e.key.toLowerCase());
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        if (this.held) this.released = true;
        this.held = false;
      }
    });
    // Touch: treat like a mouse press so the game works on a trackpad tap.
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const p = this.toCanvas(t);
      this.mouse = p;
      if (!this.held) this.pressed = true;
      this.held = true;
      this.click = p;
      if (this.onFirstGesture) this.onFirstGesture();
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      if (this.held) this.released = true;
      this.held = false;
    }, { passive: false });
  }

  toCanvas(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * this.canvas.width,
      y: ((e.clientY - r.top) / r.height) * this.canvas.height,
    };
  }

  // Snapshot the edges for this frame (the world reads this object).
  frame() {
    return {
      pressed: this.pressed,
      released: this.released,
      held: this.held,
      click: this.click,
      keys: this.keys.slice(),
    };
  }

  // Clear one-frame edges after the world has read them.
  clear() {
    this.pressed = false;
    this.released = false;
    this.click = null;
    this.keys.length = 0;
  }

  // --- scripted input for the auto-playtest (?playtest=1) ---
  // These let shots.js drive the game without real events.
  scriptPress() {
    if (!this.held) this.pressed = true;
    this.held = true;
  }
  scriptRelease() {
    if (this.held) this.released = true;
    this.held = false;
  }
}
