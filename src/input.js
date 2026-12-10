// Keyboard + touch joystick input, merged into one state object.

export class Input {
  constructor() {
    this.keys = new Set();
    this.joy = { x: 0, y: 0, active: false };
    this.handlers = {}; // one-shot actions: interact, reset, escape, night
    this.enabled = true;

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'e' || k === 'enter') this.fire('interact');
        if (k === 'r') this.fire('reset');
        if (k === 'escape') this.fire('escape');
        if (k === 'n') this.fire('night');
        if (k === 'h') this.fire('horn');
        if (k === 'm') this.fire('mute');
        if (k === 'c') this.fire('paint');
        if (k === 'q') this.fire('rain');
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    this.setupJoystick();
  }

  on(name, fn) {
    this.handlers[name] = fn;
  }

  fire(name) {
    this.handlers[name]?.();
  }

  has(...ks) {
    return ks.some((k) => this.keys.has(k));
  }

  get throttle() {
    if (!this.enabled) return 0;
    let t = 0;
    if (this.has('w', 'arrowup')) t += 1;
    if (this.has('s', 'arrowdown')) t -= 1;
    if (this.joy.active) t += this.joy.y;
    return Math.max(-1, Math.min(1, t));
  }

  get steer() {
    if (!this.enabled) return 0;
    let s = 0;
    if (this.has('a', 'arrowleft')) s += 1;
    if (this.has('d', 'arrowright')) s -= 1;
    if (this.joy.active) s -= this.joy.x;
    return Math.max(-1, Math.min(1, s));
  }

  get handbrake() {
    return this.enabled && this.has(' ');
  }

  get boost() {
    return this.enabled && (this.has('shift') || (this.joy.active && Math.hypot(this.joy.x, this.joy.y) > 0.95));
  }

  setupJoystick() {
    const base = document.getElementById('joystick');
    const knob = document.getElementById('joystick-knob');
    if (!base) return;
    let id = null;
    let cx = 0;
    let cy = 0;
    const R = 50;
    const move = (x, y) => {
      let dx = x - cx;
      let dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        dx = (dx / d) * R;
        dy = (dy / d) * R;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy.x = dx / R;
      this.joy.y = -dy / R;
    };
    base.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      base.setPointerCapture(id);
      const r = base.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      this.joy.active = true;
      move(e.clientX, e.clientY);
    });
    base.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) move(e.clientX, e.clientY);
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.joy.active = false;
      this.joy.x = this.joy.y = 0;
      knob.style.transform = '';
    };
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
  }
}
