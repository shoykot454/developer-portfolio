// The best moment of a run, shown again in slow motion. While driving, the last seconds are kept as a list of where the
// car was. For the replay the same pieces of road are built again from the same random numbers.
import { THREE, clamp, lerp, damp, smooth } from './core.js';
const KEEP = 4, BEFORE = 1.5, AFTER = 1.25, NUM = ['x', 'd', 'y', 'h', 'vx', 'v', 'vy', 'steer', 'slip', 'boost', 'big', 'pitch', 'roll'], V = new THREE.Vector3();
export class Replay {
  constructor() { this.clear(); }
  clear() { this.s = []; this.pend = null; this.best = null; }
  /** Called once per picture while the player drives. */
  note(t, C, track, where) {
    const q = { t, air: C.air, kind: C.kind, wetT: C.wetT, a: C.loop ? C.loop.a : 0, ld: C.loop?.q.d ?? 0 }; for (const k of NUM) q[k] = C[k]; const s = this.s; if (s.length && (t < s.at(-1).t || Math.abs(q.d - s.at(-1).d) > 6)) { this.keep(track, where); s.length = 0; } s.push(q); while (s[0].t < t - KEEP) s.shift(); if (this.pend && t > this.pend.t + AFTER) this.keep(track, where);
  }
  /** Something worth seeing again has just happened. */
  mark(score, name, t) { if (score <= Math.max(this.best?.score ?? 0, this.pend?.score ?? 0)) return; this.pend = { score, name, t }; }
  keep(track, where) {
    const p = this.pend; this.pend = null; if (!p) return; const s = this.s.filter(q => q.t > p.t - BEFORE && q.t < p.t + AFTER); if (s.length < 30 || s.at(-1).t - s[0].t < 1.2) return; const a = Math.min(...s.map(q => q.d)) - 34, b = Math.max(...s.map(q => q.d)) + 60;
    this.best = { ...p, s, road: track.mods.filter(m => m.d1 > a && m.d0 < b).map(m => m.re), round: track.round, ...where };
  }
  start() { this.t = 0; this.shot = 0; this.len = this.best.s.at(-1).t - this.best.s[0].t; this.i = 0; }
  /** Moves on by dt of slow time and puts the car in its place. False at the end. */
  play(dt, C) {
    const s = this.best.s; this.t += dt; let again = false; if (this.t >= this.len) { if (this.shot) return 0; this.shot = 1; this.t = 0; this.i = 0; again = true; } const t = s[0].t + this.t; while (this.i < s.length - 2 && s[this.i + 1].t < t) this.i++; const a = s[this.i], b = s[this.i + 1], k = clamp((t - a.t) / Math.max(.001, b.t - a.t), 0, 1);
    for (const n of NUM) C[n] = lerp(a[n], b[n], k); C.air = a.air; C.kind = a.kind; C.wetT = a.wetT; C.g0 = C.y; C.loop = a.a && b.a ? { a: lerp(a.a, b.a, k), q: { d: a.ld } } : null; return again ? 2 : 1;
  }
  /** First from the front, low over the road, then from the side. */
  film(cam, C, track) { const k = smooth(this.t / this.len), q = track.loops.find(q => Math.abs(q.d - C.d) < 26); cam.up.set(0, 1, 0);
    if (q && this.best.name.includes('oop')) { cam.position.set(q.x - q.s * (this.shot ? 3.6 : 3.4), q.y + (this.shot ? lerp(1.2, 2.2, k) : lerp(3.0, 2.0, k)), -(q.d + (this.shot ? lerp(-7.5, -5.5, k) : lerp(8.2, 7, k)))); cam.lookAt(V.set(q.x + q.s * .8, q.y + 2.3 + (C.y - q.y) * .12, -(q.d + (C.d - q.d) * .25))); return; } const z = C.d; if (!this.shot) cam.position.set(C.x * .6 + lerp(-1.7, 1.5, k), Math.max(.2, C.y * .5) + lerp(.95, 1.6, k), -(z + lerp(6.4, 4.4, k))); else cam.position.set(C.x * .5 + lerp(3.4, 2.4, k), C.y * .5 + lerp(1.1, 2.1, k), -(z + lerp(5.2, 3.2, k))); cam.lookAt(V.set(C.x, C.y * .8 + .45, -C.d)); }
}
