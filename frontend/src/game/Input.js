// Keyboard + touch controls → one simple input state.
//  W/↑ gas · S/↓ brake · A/← D/→ steer · SHIFT/N nitro · SPACE ability · P/ESC pause
export class Input {
  constructor() {
    this.keys = new Set();
    this.touch = new Set();
    this.pressed = new Set(); // one-shot actions (ability, pause)
    this.enabled = true;
    const map = {
      KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake',
      KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
      ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro',
      Space: 'ability', KeyP: 'pause', Escape: 'pause',
    };
    window.addEventListener('keydown', (e) => {
      const a = map[e.code];
      if (!a) return;
      if (e.target && e.target.tagName === 'INPUT') return;
      e.preventDefault();
      if (!this.keys.has(a) && (a === 'ability' || a === 'pause')) this.pressed.add(a);
      this.keys.add(a);
    });
    window.addEventListener('keyup', (e) => {
      const a = map[e.code];
      if (a) this.keys.delete(a);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touch.clear();
    });
  }

  /** Wire on-screen buttons that have data-act="gas|brake|left|right|nitro|ability|pause". */
  bindTouch(root) {
    root.querySelectorAll('[data-act]').forEach((el) => {
      const a = el.dataset.act;
      const down = (e) => {
        e.preventDefault();
        if (a === 'ability' || a === 'pause') this.pressed.add(a);
        this.touch.add(a);
        el.classList.add('down');
      };
      const up = (e) => {
        e.preventDefault();
        this.touch.delete(a);
        el.classList.remove('down');
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    });
  }

  has(a) {
    return this.keys.has(a) || this.touch.has(a);
  }

  /** Returns true once per press. */
  take(a) {
    const p = this.pressed.has(a);
    this.pressed.delete(a);
    return p;
  }

  state() {
    if (!this.enabled) return { throttle: 0, brake: 0, steer: 0, nitro: false };
    return {
      throttle: this.has('gas') ? 1 : 0,
      brake: this.has('brake') ? 1 : 0,
      steer: (this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0),
      nitro: this.has('nitro'),
    };
  }

  clear() {
    this.keys.clear();
    this.touch.clear();
    this.pressed.clear();
  }
}
