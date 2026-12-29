// Photo mode: the game stands still, the camera goes round the car, and the picture can be kept.
import { clamp, damp } from './core.js';
export class Photo {
  constructor(stage, el) {
    this.s = stage; this.p = new Map(); el.style.touchAction = 'none'; el.addEventListener('pointerdown', e => { this.p.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch { } });
    el.addEventListener('pointermove', e => { const a = this.p.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1], n = this.p.size, was = this.span(); a[0] = e.clientX; a[1] = e.clientY; if (n === 1) { this.a -= dx * .0085; this.b = clamp(this.b + dy * .006, .04, 1.35); } else if (was) this.zoom(was / Math.max(20, this.span())); });
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => this.p.delete(e.pointerId)); el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
  }
  span() { const [a, b] = [...this.p.values()]; return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; }
  zoom(k) { this.r = clamp(this.r * k, 2.1, 11); }
  open(ground) { this.p.clear(); this.ground = ground; this.a = this.A = .7; this.b = this.B = .24; this.r = 4.4; this.R = 6; }
  /** Puts the camera in its place, looking at the car. */
  frame(dt, o) {
    const c = this.s.cam; this.A = damp(this.A, this.a, 12, dt); this.B = damp(this.B, this.b, 12, dt); this.R = damp(this.R, this.r, 10, dt); const y = o.y + .45, h = Math.cos(this.B) * this.R; c.up.set(0, 1, 0); c.position.set(o.x - Math.sin(this.A) * h, y + Math.sin(this.B) * this.R, o.z - Math.cos(this.A) * h); const g = this.ground(c.position.x, -c.position.z); if (c.position.y < g + .22) c.position.y = g + .22; c.lookAt(o.x, y + .1, o.z); this.s.focus.set(.5, .5); this.s.blur = 0;
  }
  /** Draws one large picture and gives it as a file. */
  async take() {
    const s = this.s, was = s.fixed; s.fixed = Math.min(3, Math.sqrt(3.6e6 / (s.w * s.h))); s.resize(); let q; try { s.render(); q = new Promise(r => s.r.domElement.toBlob(r, 'image/jpeg', .94)); } finally { s.fixed = was; } const b = await q; s.resize(); return b;
  }
}
/** Offers the file: through Claude where the page runs there, otherwise as an ordinary download. */
export async function save(blob, name) {
  const wait = p => Promise.race([p, new Promise(r => setTimeout(() => r(null), 1500))]);
  try { const d = window.claude?.use && await wait(window.claude.use('downloads')); if (d) { await d.save({ filename: name, data: blob }); return true; } } catch { return false; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); return !window.claude; } catch { return false; }
}
