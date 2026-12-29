// Races: two toy racing cars overtake the player, and the player tries to catch them before the finish.
import { THREE, MAT, QUALITY, clamp, damp, smooth, rr } from './core.js';
import { mergeGeometries } from './props.js';
import { paintG } from './playroom.js';
import { rbox } from './vehicles.js';
import { GRAV } from './track.js';
import { balloons } from './rides.js';
const PI = Math.PI, N = 2, PLACE = ['1st', '2nd', '3rd'], M4 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();

/** A little racing car in one mesh; forward is -z. */
export function racer(main, trim) {
  const L = [], a = (g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => L.push(paintG(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c)), s = QUALITY.slim ? 4 : 6, cyl = (r, h, n = 20) => new THREE.CylinderGeometry(r, r, h, n);
  { const g = rbox(.62, .26, 1.62, .11, s + 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = clamp((-p.getZ(i) - .1) / .75, 0, 1); p.setX(i, p.getX(i) * (1 - .48 * k * k)); p.setY(i, p.getY(i) * (1 - .38 * k) - .03 * k); } g.computeVertexNormals(); a(g, main, 0, .30); }
  a(rbox(.17, .05, 1.2, .02, 4), trim, 0, .425, -.05); for (const q of [-1, 1]) { a(rbox(.17, .2, .72, .07, s), main, q * .36, .27, .14); a(rbox(.03, .05, .6, .012, 3), trim, q * .45, .30, .14); a(cyl(.045, .12, 14), 0xe8edf0, q * .13, .27, .84, PI / 2); }
  a(rbox(.84, .035, .2, .015, 3), trim, 0, .15, -.80); a(rbox(.86, .04, .24, .018, 3), trim, 0, .72, .72, -.12); for (const q of [-1, 1]) a(rbox(.035, .32, .18, .012, 3), 0x1b1d22, q * .27, .56, .72);
  a(cyl(.18, .10, 24), 0x15171b, 0, .43, .16); a(new THREE.SphereGeometry(.145, 24, 16), trim, 0, .60, .16); a(new THREE.SphereGeometry(.128, 20, 12, PI * 1.12, PI * .76, PI * .34, PI * .24).scale(1.18, 1.18, 1.18), 0x101318, 0, .60, .16); a(rbox(.2, .22, .08, .03, 4), 0x1b1d22, 0, .52, .36);
  for (const z of [-.55, .52]) a(cyl(.02, .9, 8), 0x9aa3ab, 0, .19, z, 0, 0, PI / 2); a(cyl(.13, .012, 26), 0xffffff, 0, .438, -.32);
  return mergeGeometries(L);
}
export function wheel() {
  const L = [], a = (g, c, x = 0) => L.push(paintG(g.rotateZ(PI / 2).translate(x, 0, 0), c)), n = QUALITY.slim ? 18 : 30; a(new THREE.CylinderGeometry(.20, .20, .19, n), 0x17181b); for (const s of [-1, 1]) { a(new THREE.CylinderGeometry(.115, .115, .02, n), 0xf2c230, s * .092); a(new THREE.CylinderGeometry(.035, .035, .03, 10), 0xe8edf0, s * .098); for (let i = 0; i < 5; i++) L.push(paintG(new THREE.BoxGeometry(.012, .15, .03).translate(s * .104, .05, 0).rotateX(i * PI * .4), 0x8a6410)); }
  for (let i = 0; i < 14; i++) L.push(paintG(new THREE.BoxGeometry(.19, .022, .035).translate(0, .205, 0).rotateX(i / 14 * PI * 2), 0x0c0d0f)); return mergeGeometries(L);
}
export class Rivals {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.cars = [[0xd81f26, 0xffc21a], [0x7a2fc0, 0x35d07a]].map(c => { const o = new THREE.Mesh(racer(...c), MAT.toy); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.root.add(o); const up = balloons(true); this.root.add(up); return { o, up, spin: 0 }; });
    this.w = new THREE.InstancedMesh(wheel(), MAT.toy, N * 4); this.w.castShadow = true; this.w.frustumCulled = false; this.root.add(this.w); this.off();
  }
  off() { this.on = false; this.live = false; this.root.visible = false; this.draft = 0; }
  start(C) {
    this.on = this.live = true; this.root.visible = true; this.t = 0; this.d0 = C.d; this.len = 330; this.tip = false;
    this.cars.forEach((r, i) => Object.assign(r, { x: C.x + (i ? 1.3 : -1.3), y: C.y, d: C.d - 9 - i * 3, gy: C.y, vx: 0, vy: 0, air: false, lane: i ? 1 : -1, goal: 13 + i * 8, in: true, passed: false, ahead: false, aside: 0, ph: rr(0, 6), dead: false }));
  }
  /** The player went back to a checkpoint. */
  back(C) { if (!this.live) return; this.cars.forEach((r, i) => Object.assign(r, { x: C.x, y: C.y + .5, d: C.d + 9 + i * 7, gy: C.y, vy: 0, air: true })); }
  place() { return 1 + this.cars.filter(r => !r.dead && r.ahead).length; }
  honk(C) { let n = 0; for (const r of this.cars) { const g = r.d - C.d; if (this.live && g > 0 && g < 13) { r.aside = 1.6; r.lane = r.x > C.x ? 1 : -1; n++; } } return n; }
  step(dt, C, track, ev) {
    if (!this.live) return; this.t += dt; this.draft = 0; const run = C.d - this.d0, z = track.chase ?? track.boss, over = run > this.len || z && C.d > z.d0 - 42 || C.d > track.end - 48;
    if (this.on && over) { this.on = false; ev.push(['race', this.place()]); }
    let any = false; for (const [i, r] of this.cars.entries()) {
      if (r.dead) continue; any = true; const gap = r.d - C.d, dx = r.x - C.x; r.aside -= dt;
      let rel = r.in ? 7.5 : gap > 0 ? -1.55 - gap * .05 + Math.sin(this.t * .55 + r.ph) * 1.1 - (C.boost || 0) * 5 - (this.pull || 0) * 2.4 : gap < -8 ? 1.5 : Math.sin(this.t * .7 + r.ph) * 1.1 - .1; if (r.in && gap > r.goal) r.in = false;
      if (!r.in && gap < 0 && this.on && run > this.len * .55 && this.t % 9 < 4.5 === !i) rel = 1.9; if (gap < -1.5 && gap > -4 && Math.abs(dx) < .9) rel = Math.min(rel, 0); // the player may hold a car up
      if (!this.on) rel = gap > 1 ? 7 : -5; let v = C.v * (C.loop ? .22 : 1) + rel; if (r.push > 0) { r.push -= dt; v += 4; }
      if (gap > .7) { if (!r.ahead) r.ahead = true; } else if (gap < -.7 && r.ahead) { r.ahead = false; if (this.on && !r.in && !r.passed) { r.passed = true; ev.push(['pass', this.place()]); } }
      if (this.on && gap > 2.2 && gap < 9.5 && Math.abs(dx) < .65 && !C.air) this.draft = 1;
      r.d += v * dt; if (gap < -17 || gap > 62) { if (!this.on) { r.dead = true; r.o.visible = false; continue; } r.d = C.d + clamp(gap, -17, 62); }
      // where to drive: the racing line, on its own side of it where there is room
      const at = d => { const q = track.loops.find(q => d > q.d - 15 && d < q.d + 8); if (q) return q.x - q.s * 2.35; const k = track.racks.find(k => k.t < 0 && d > k.d - 14 && d < k.d + 4); return k ? k.cx - Math.sign(k.p[0].x - k.cx) * 1.5 : track.lineAt(d); }, look = r.d + 2.5, base = at(look); let off = 0; if (!track.loops.some(q => Math.abs(q.d - r.d) < 18) && !track.racks.some(k => k.t < 0 && Math.abs(k.d - r.d) < 14) && !track.zones.some(q => r.d > q.d0 - 5 && r.d < q.d1)) for (const k of [r.aside > 0 ? 1.9 : 1.15, .6]) { const X = base + r.lane * k, h = track.hit(X + r.lane * .4, look, r.gy + 1), q = track.hit(X, r.d, r.gy + 1); if (h && q && !track.O.some(o => !o.wet && !o.ghost && o.d - r.d > -1 && o.d - r.d < 7 && Math.abs(o.x - X) < o.r + .6)) { off = r.lane * k; break; } }
      const was = r.x; r.x = damp(r.x, base + off, 4.2, dt);
      if (Math.abs(gap) < 1.5 && Math.abs(dx) < .88 && Math.abs(r.y - C.y) < .8) { const s = Math.sign(dx) || r.lane; if (track.hit(C.x + s * 1.25, r.d, r.gy + .6)) r.x = damp(r.x, C.x + s * .95, 14, dt); r.lane = s; if (gap > .4 && Math.abs(dx) < .6) { r.push = .35; C.v *= .992; } if (!(r.hit > this.t)) { r.hit = this.t + .7; ev.push('nudge'); } }
      const fl = track.ride(r.d), pose = fl?.pose(r.d); r.fl = fl?.kind === 'fly'; r.roll = pose?.roll ?? 0; if (fl) { if (pose.x !== null) r.x = pose.x; else r.x = clamp(r.x, fl.x - 2.9, fl.x + 2.9); r.y = r.low = r.gy = pose.y; r.vy = 0; r.air = false; r.vx = pose.x === null ? (r.x - was) / dt : 0; r.spin -= v * dt / .2; continue; }
      r.vx = (r.x - was) / dt; const g = track.hit(r.x, r.d, r.y + (r.vy < 0 ? 1.4 : .6)), gy = g ? g.y : -99;
      if (!r.air) { if (gy < r.y - .12) { r.air = true; } else { r.vy = damp(r.vy, clamp((gy - r.gy) / dt, -8, 7), 30, dt); r.y = gy; } } if (r.air) { r.vy -= GRAV * dt; r.y += r.vy * dt; if (gy > -90 && r.y <= gy) { r.y = gy; r.air = false; r.vy = 0; } else if (r.y < r.low - 1.1) { r.vy = 7.5; } } else r.low = r.y; if (gy > -90) r.gy = gy;
      r.spin -= v * dt / .2;
    }
    this.pull = this.draft; if (!any) this.off();
  }
  draw(dt) {
    if (!this.live) return; let n = 0; for (const r of this.cars) { r.o.visible = !r.dead; r.ry = damp(r.ry ?? 0, clamp(-r.vx * .055, -.4, .4), 9, dt); r.rx = damp(r.rx ?? 0, clamp(r.vy * .05, -.35, .35), 9, dt); r.o.position.set(r.x, r.y + .01, -r.d); r.o.rotation.set(r.rx, r.ry, r.roll ? r.roll : -r.ry * .25, 'YXZ'); r.o.updateMatrix(); r.up.visible = r.fl && !r.dead; if (r.up.visible) r.up.position.copy(r.o.position);
      for (const [x, z] of [[-.46, -.55], [.46, -.55], [-.46, .52], [.46, .52]]) { M4.compose(P.set(x, .205, z), Q.setFromEuler(E.set(r.spin, z < 0 ? r.ry * 1.2 : 0, 0)), r.dead ? P.clone().set(1e-4, 1e-4, 1e-4) : ONE); this.w.setMatrixAt(n++, M4.premultiply(r.o.matrix)); } } this.w.instanceMatrix.needsUpdate = true;
  }
  label() { return PLACE[this.place() - 1]; }
}
