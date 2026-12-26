// Two extra ways to steer besides dragging: a wheel on the screen, and tilting the phone.
const $ = id => document.getElementById(id), RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** On-screen steering wheel: turn it with a thumb, it springs back when let go. `v` is -1..1 while held. */
export class Wheel {
  constructor(el) {
    this.el = el; this.v = 0; this.max = 85; this.held = false; this.ang = 0; this.id = null; let last = 0;
    const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r.width]; };
    el.addEventListener('pointerdown', e => { if (this.held) return; e.preventDefault(); this.id = e.pointerId; this.held = true; this.v = 0; this.ang = 0; const [x, y] = at(e); last = Math.atan2(y, x); this.lx = e.clientX; try { el.setPointerCapture(e.pointerId); } catch { } });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== this.id) return; const [x, y, w] = at(e), a = Math.atan2(y, x); let d = Math.atan2(Math.sin(a - last), Math.cos(a - last)) / RAD; last = a;
      const dx = (e.clientX - this.lx) / w * 150; this.lx = e.clientX; if (Math.hypot(x, y) < w * .2 || y > 0) d = dx; // near the hub or below it, a sideways push steers
      this.ang = clamp(this.ang + d, -this.max, this.max); this.v = this.ang / this.max;
    });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, e => { if (e.pointerId === this.id) this.drop(); });
  }
  drop() { this.id = null; this.held = false; this.v = 0; }
  draw(steer) { const a = this.held ? this.ang : steer * this.max; if (Math.abs(a - (this.shown ?? 999)) > .3) { this.shown = a; this.el.firstElementChild.style.transform = `rotate(${a.toFixed(1)}deg)`; } }
}

/** How far the right edge of the screen points down, in degrees: works held upright, lying back, or sideways. */
export function lean(beta, gamma, screenAngle) { const b = beta * RAD, g = gamma * RAD, s = screenAngle * RAD; return Math.asin(clamp(Math.cos(b) * Math.sin(g) * Math.cos(s) + Math.sin(b) * Math.sin(s), -1, 1)) / RAD; }

/** Steering by tilting the phone. */
export class Tilt {
  constructor() {
    this.on = false; this.range = 20; this.raw = 0; this.v = 0; this.zero = 0; this.seen = 0; this.perm = null; this.state = null;
    this.hear = e => { if (e.beta == null || e.gamma == null) return; this.raw = lean(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0); this.seen++; };
    // inside claude.ai the page has to ask its frame first; look that up early so the later tap can go straight to the browser
    this.ready = Promise.race([(async () => { this.perm = await window.claude?.use?.('permissions') ?? null; this.state = this.perm ? await this.perm.state('motion') : null; })().catch(() => { }), new Promise(r => setTimeout(r, 4000))]);
  }
  /** Call from a tap. Resolves true once the sensor really delivers. Allowing it inside claude.ai reloads the page. */
  async start() {
    if (this.on) return true; const D = window.DeviceOrientationEvent; if (!D) return false;
    try {
      if (window.claude && this.state === null) await this.ready;
      if (this.perm && this.state !== 'granted') { if (this.state === 'unavailable') return false; await this.perm.request(['motion']); for (let i = 0; i < 8; i++) { this.state = await this.perm.state('motion'); if (this.state !== 'prompt') break; await new Promise(r => setTimeout(r, 200)); } if (this.state !== 'granted') return false; }
      if (D.requestPermission && await D.requestPermission() !== 'granted') return false;
    } catch { return false; }
    this.seen = 0; addEventListener('deviceorientation', this.hear); for (let i = 0; i < 12 && !this.seen; i++) await new Promise(r => setTimeout(r, 100));
    if (!this.seen) { this.stop(); return false; } this.on = true; this.center(); return true;
  }
  stop() { removeEventListener('deviceorientation', this.hear); this.on = false; this.v = 0; }
  /** The way the phone is held now counts as straight ahead, within reason. */
  center() { this.zero = clamp(this.raw, -15, 15); this.v = 0; }
  update(dt) { if (!this.on) return 0; const a = this.raw - this.zero, m = Math.max(0, Math.abs(a) - 1.5) / this.range, t = Math.sign(a) * Math.min(1, m); return this.v += (t - this.v) * (1 - Math.exp(-18 * dt)); }
}
