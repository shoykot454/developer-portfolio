// The big toy robot. It drops onto the road in front of the car and rolls balls at it. Red balls have to be avoided;
// a blue one bounces back off the car and hits the robot. Three of those and it topples over.
import { THREE, MAT, QUALITY, rnd, rr, pick, clamp, lerp, damp, smooth, patch } from './core.js';
import { plank, beam } from './props.js';
import { J, box, cyl, ball, ring, bar, lathe, METAL } from './kit.js';
import { paintG } from './playroom.js';
const PI = Math.PI, LANE = 2.25, GAP = 17.5, TRIP = 1.32, V = new THREE.Vector3();
const TEAL = 0x1493a0, DARK = 0x20242b, CREAM = 0xf3ead2, YEL = 0xffc21a, RED = 0xd8222a, STEEL = 0xcfd6dc;

/** A long straight road with raised edges for the robot to fight on. */
export function arena(b, mat) {
  const D = b.d, x = b.x * .5, y = b.y, hw = 3.9, n = 7, L = Math.round(b.v * 18); for (let k = 0, d = D; k < n; k++, d += L / n) b.deck({ d0: d, len: L / n - .03, cx: x, hw, y, n: 4 + k % 2, mat });
  for (const s of [-1, 1]) { b.add(mat, plank({ l: x + s * (hw + .02) - .12, r: x + s * (hw + .02) + .12, y: y + .34, d0: D + 3, d1: D + L, th: .62, step: 8, tint: .82 })); for (let q = D + 5; q < D + L; q += 7.5) b.add(mat, beam([x + s * (hw + .2), y - .6, -q], [x + s * (hw + .2), y + .55, -q], .24, .24, .7)); }
  b.L([D, b.x], [D + 8, x], [D + L, x]); b.coins(5, D + L - 26, D + L - 8, x); b.t.boss = { d0: D, d1: D + L, x, y, hw, beaten: false, reward: d => { for (let i = 0; i < 12 && d + i * 4 < D + L - 32; i++) b.coin(x + Math.sin(i * .7) * 1.6, d + i * 4, y + .55); } }; b.x = x; b.d = D + L;
}
function parts() {
  const base = J([...[-1, 1].flatMap(s => [[box(.72, .95, 2.7, s * 1.12, .5, 0, .3), DARK], ...[-1, 0, 1].map(q => [cyl(.30, .30, .78, 0, 0, 0, 18).rotateZ(PI / 2).translate(s * 1.12, .42, q * .82), q ? STEEL : YEL, METAL]), ...Array.from({ length: 9 }, (_, i) => [box(.78, .07, .13, s * 1.12, .99, -1.05 + i * .26, .02), 0x3a4048])]), [box(1.7, .5, 1.7, 0, .85, 0, .12), 0x0f6d78], [cyl(.55, .7, .35, 0, 1.2, 0, 24), STEEL, METAL]]);
  const torso = J([[box(2.55, 1.75, 1.75, 0, .9, 0, .28), TEAL], [box(1.75, 1.05, .14, 0, .98, .87, .1), CREAM], [box(2.62, .16, 1.82, 0, .18, 0, .06), YEL], [cyl(.27, .27, .08).rotateX(PI / 2).translate(-.5, .78, .96), 0xffffff], [ring(.28, .045, 24).translate(-.5, .78, .98), RED], [box(.04, .22, .03, -.44, .85, 1.02, 0).rotateZ(0), DARK], ...[0, 1, 2, 3].map(i => [box(.62, .055, .05, .42, .58 + i * .12, .96, .02), DARK]), ...[-1, 1].flatMap(s => [[ball(.36, s * 1.38, 1.38, 0, 20), RED], ...[0, 1, 2].map(i => [ball(.05, s * 1.12, .4 + i * .5, .86, 8), STEEL, METAL])]),
    [cyl(.09, .09, .7, 0, 0, 0, 12).rotateX(PI / 2).translate(0, 1.0, -1.1), STEEL, METAL], ...[-1, 1].map(s => [ring(.26, .08, 20).translate(s * .3, 1.0, -1.42), STEEL, METAL]), [cyl(.3, .36, .3, 0, 1.85, 0, 20), STEEL, METAL]]);
  const head = J([[box(1.75, 1.2, 1.35, 0, .72, 0, .26), YEL], ...[-1, 1].flatMap(s => [[cyl(.34, .34, .14).rotateX(PI / 2).translate(s * .42, .86, .66), DARK], [cyl(.26, .3, .26).rotateZ(PI / 2).translate(s * .98, .74, 0), RED], [cyl(.05, .05, .5, 0, 0, 0, 10).rotateZ(PI / 2).translate(s * 1.2, .74, 0), STEEL, METAL], [ball(.13, s * 1.46, .74, 0, 14), RED], [box(.62, .13, .16, 0, 0, 0, .04).rotateZ(-s * .32).translate(s * .43, 1.24, .70), DARK]]), [box(1.0, .30, .12, 0, .32, .66, .05), DARK], ...[-2, -1, 0, 1, 2].map(i => [box(.10, .20, .06, i * .18, .32, .73, .02), CREAM]), [cyl(.035, .05, .6, 0, 1.6, 0, 8), STEEL, METAL], [ball(.15, 0, 1.95, 0, 16), RED]]);
  const arm = s => J([[cyl(.17, .17, .95, 0, -.42, 0, 16), STEEL, METAL], ...[0, 1, 2, 3].map(i => [ring(.185, .045, 18).rotateX(PI / 2).translate(0, -.18 - i * .19, 0), DARK]), [ball(.25, 0, -.92, 0, 18), RED], [box(.5, .72, .5, 0, -1.3, .02, .14), TEAL], ...[-1, 1].map(q => [new THREE.TorusGeometry(.27, .085, 10, 18, PI * .85).rotateZ(q > 0 ? -.2 : PI - .45 + .2).translate(q * .06, -1.92, 0), YEL])]);
  const eye = (a => (a.forEach(g => paintG(g, 0xffffff)), a))([-1, 1].map(s => new THREE.CircleGeometry(.25, 26).translate(s * .42, .86, .735)));
  return { base, torso, head, L: arm(-1), R: arm(1), eye };
}
function ballGeo(blue) {
  const n = QUALITY.slim ? 24 : 40; return blue ? J([[ball(.72, 0, 0, 0, n), (x, y, z) => Math.abs(y) < .13 ? 0xffffff : 0x1c7dff], ...[-1, 1].map(s => [ball(.20, 0, s * .62, 0, 14), 0xffd21f])])
    : J([[ball(.72, 0, 0, 0, n), (x, y, z) => Math.abs(y) < .15 ? 0xffd21f : 0xe01c24], ...Array.from({ length: 8 }, (_, i) => { const a = i * PI / 4; return [new THREE.ConeGeometry(.13, .26, 10).rotateX(PI / 2).translate(0, 0, .80).rotateX(i % 2 ? .62 : -.62).rotateY(a), 0x2a2d33]; })]);
}
export class Boss {
  constructor(scene) { this.scene = scene; this.off(); }
  off() { Object.assign(this, { on: false, mode: '', t: 0, hp: 3, gap: GAP, x: 0, h: 0, warn: 0, n: 0, wait: 0, flinch: 0, fall: 0, arm: 0, side: 1, calm: 0 }); this.balls = []; if (this.root) this.show(false); }
  show(v) { this.root.visible = v; for (const m of this.pool) m.visible = false; for (const m of this.lanes) m.visible = false; }
  build() {
    if (this.root) return this.root; const P = parts(), mesh = (g, m = MAT.toy) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }, R = this.root = new THREE.Group(); this.body = new THREE.Group(); this.top = new THREE.Group(); this.head = new THREE.Group(); this.L = mesh(P.L); this.R = mesh(P.R);
    this.top.position.y = 1.3; this.head.position.y = 1.95; this.L.position.set(-1.62, 1.38, 0); this.R.position.set(1.62, 1.38, 0); this.eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.head.add(mesh(P.head), ...P.eye.map(g => { const o = mesh(g, this.eyeM); o.castShadow = false; return o; })); this.top.add(mesh(P.torso), this.L, this.R, this.head); this.body.add(mesh(P.base), this.top); R.add(this.body); R.scale.setScalar(1.5);
    this.lamps = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial()); m.position.set(-.05 + i * .32, 1.28, .95); this.top.add(m); return m; });
    const red = ballGeo(false), blue = ballGeo(true); this.pool = [0, 1, 2, 3, 4, 5].map(i => { const m = mesh(i < 4 ? red : blue); m.userData.blue = i > 3; this.scene.add(m); m.visible = false; return m; });
    const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.35, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = q; g.fillRect(0, 0, 8, 128); const tx = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(1.5, 15).rotateX(-PI / 2);
    this.lanes = [-1, 0, 1].map(() => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 2; m.visible = false; this.scene.add(m); return m; });
    R.visible = false; this.scene.add(R); return R;
  }
  /** Where a good driver would be now. */
  best(C) {
    const z = this.z, L = this.balls.filter(b => !b.back && b.g > -.9).sort((a, b) => a.g - b.g); if (!z) return C.x; if (!L.length) return z.x + clamp(C.x - z.x, -1.2, 1.2); const now = L.filter(b => b.g < L[0].g + 4), blue = now.find(b => b.blue); if (blue) return blue.x;
    let to = C.x, e = 99; for (const l of [-1, 0, 1]) { const X = z.x + l * LANE; if (now.some(b => Math.abs(b.x - X) < 1.4)) continue; const k = Math.abs(X - C.x) + Math.abs(l) * .1; if (k < e) { e = k; to = X; } } return to;
  }
  throw(C, z, round) {
    this.n++; const k = this.n, blue = k % 2 === 0, L = [-1, 0, 1], two = k > 3 || round > 1.5; for (let i = 2; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } if (!two && !blue) { const c = Math.round((C.x - z.x) / LANE); L.sort((a, b) => Math.abs(a - c) - Math.abs(b - c)); } // a single ball always comes at the car
    const add = (l, bl) => this.balls.push({ x: z.x + l * LANE, g: this.gap - 1, t: 0, blue: bl, back: false, y: 0, from: this.side * 2.4, r: rnd() * 6 }); if (blue) { add(L[0], true); if (k > 2) add(L[1], false); } else { add(L[0], false); if (two) add(L[1], false); } this.side = -this.side;
  }
  step(dt, C, track, ev, round) {
    const z = this.z = track.boss; this.warn = Math.max(0, this.warn - dt); if (!z || C.d < z.d0 - 1) return;
    if (!this.on) { if (z.beaten || this.mode === 'done' || C.d < z.d0 + 7 || C.d > z.d1 - 70) return; this.build(); this.show(true); Object.assign(this, { on: true, mode: 'in', t: 0, hp: 3, gap: GAP + 5, x: z.x, h: 16, n: 0, warn: 0, balls: [], fall: 0, vy: 0, wait: .5 }); ev.push('boss'); }
    this.t += dt; const lim = z.hw - .62; if (Math.abs(C.x - z.x) > lim && C.d < z.d1) { C.x = z.x + Math.sign(C.x - z.x) * lim; if (Math.abs(C.vx) > 3) ev.push('rail'); C.vx *= -.15; }
    const m = this.mode, go = q => { this.mode = q; this.t = 0; }; this.flinch = damp(this.flinch, 0, 4, dt);
    if (m === 'in') { this.vy = (this.vy ?? 0) - 26 * dt; this.h += this.vy * dt; if (this.h < 0) { if (this.vy < -6) ev.push('stomp'); this.vy = this.vy < -6 ? 3.2 : 0; this.h = 0; } this.gap = damp(this.gap, GAP, 2, dt); if (this.t > 2) { this.h = 0; go('fight'); } }
    else if (m === 'fight') { this.gap = damp(this.gap, GAP, 3, dt); this.wait -= dt; this.arm = smooth(1 - this.wait / .55); if (this.wait <= 0) { this.throw(C, z, round); this.wait = Math.max(1.0, 1.42 - round * .09); this.arm = 0; this.swing = 1; ev.push('throw'); } if (C.d > z.d1 - 46) { go('leave'); ev.push('bossaway'); } }
    else if (m === 'leave') { this.gap += dt * (4 + this.t * 16); if (this.gap > 70) { this.on = false; this.mode = 'done'; this.show(false); } }
    else if (m === 'down') { this.fall = smooth(this.t / .8); this.gap -= dt * lerp(2, C.v * .85, smooth((this.t - .3) / .8)); this.x = damp(this.x, z.x + this.tip * 7.2, 2.6, dt); if (this.gap < -12) { this.on = false; this.mode = 'done'; this.show(false); } }
    if (m !== 'down') this.x = damp(this.x, z.x + Math.sin(this.t * .9) * .9, 2, dt);
    for (const b of this.balls) { b.t += dt;
      if (b.back) { b.g += dt * 34; if (b.g > this.gap - .8 && !b.done) { b.done = 1; if (this.mode === 'fight') { this.hp--; this.flinch = 1; ev.push(['bosshit', this.hp]); if (this.hp <= 0) { z.beaten = true; this.tip = this.x > z.x ? 1 : -1; go('down'); this.wipe = 1; z.reward(C.d + 34); ev.push('bossdown'); } } } continue; }
      b.g -= dt * (GAP / TRIP); if (Math.abs(b.g) < 1.0 && Math.abs(b.x - C.x) < 1.06 && !b.hit) { b.hit = 1; if (b.blue) { b.back = true; b.t = 0; b.x0 = b.x; ev.push('knockback'); } else if (this.calm <= 0) { this.calm = .8; if (this.warn > 0) { ev.push(['crash', 'caught']); } else { this.warn = 7; C.v *= .82; C.sqv -= 5; C.vx = (Math.sign(C.x - b.x) || 1) * 4; ev.push('bosshurt'); } } } if (b.g < -1.2 && !b.past) { b.past = 1; if (!b.hit && !b.blue && Math.abs(b.x - C.x) < 3.2) ev.push('bossdodge'); }
    }
    this.calm -= dt; if (this.wipe) { this.wipe = 0; this.balls = []; } this.balls = this.balls.filter(b => b.back ? !b.done : b.g > -9);
  }
  /** Puts the robot and the balls where they belong; once per picture. */
  draw(dt, C, t) {
    if (!this.root || !this.on) return; const z = this.z, y = z.y, R = this.root; R.position.set(this.x, y + this.h, -(C.d + this.gap)); R.rotation.y = clamp((C.x - this.x) * .05, -.2, .2); this.body.rotation.z = -this.tip * this.fall * 1.45 || 0; this.body.position.y = this.fall * .9; this.swing = damp(this.swing ?? 0, 0, 6, dt);
    const s = this.side, up = this.arm * 2.7, dn = this.swing * -1.0, idle = Math.sin(t * 5) * .15; this.R.rotation.x = -(s > 0 ? up : idle + .3) + (s < 0 ? dn : 0); this.L.rotation.x = -(s < 0 ? up : -idle + .3) + (s > 0 ? dn : 0); this.R.rotation.z = .16; this.L.rotation.z = -.16; if (this.mode === 'down') this.L.rotation.x = this.R.rotation.x = -2.6 + Math.sin(t * 30) * .3;
    this.top.position.y = 1.3 + Math.abs(Math.sin(t * 9)) * .03; this.top.rotation.set(-this.flinch * .45 + this.arm * -.10 + this.swing * .16, Math.sin(t * 40) * this.flinch * .12, 0); this.head.rotation.set(-this.flinch * .3, clamp((C.x - this.x) * .10, -.4, .4) + Math.sin(t * 34) * this.flinch * .4, 0); this.eyeM.color.setRGB(...(this.flinch > .25 ? [1, 1, 1] : this.mode === 'down' ? [.1, .1, .1] : [2.6, .35, .1])); this.lamps.forEach((m, i) => m.material.color.setRGB(...(i < this.hp ? [.3, 2.4, .5] : [.22, .06, .05])));
    for (const m of this.pool) m.visible = false; for (const m of this.lanes) m.visible = false; let li = 0; for (const b of this.balls) { const m = this.pool.find(m => !m.visible && m.userData.blue === b.blue); if (!m) continue; m.visible = true; const k = clamp(b.t / .34, 0, 1); let X = b.x, Y; if (b.back) { X = lerp(b.x, this.x, clamp(b.g / this.gap, 0, 1)); Y = .72 + Math.sin(clamp(b.g / this.gap, 0, 1) * PI * .72) * 3.2; } else { X = lerp(this.x + b.from, b.x, smooth(k)); Y = k < 1 ? lerp(5.2, .72, k * k) : .72 + Math.abs(Math.sin((b.t - .34) * 7)) * .22 * Math.exp(-(b.t - .34) * 3); } m.position.set(X, y + Y, -(C.d + b.g)); m.rotation.set((b.back ? -1 : 1) * b.t * 13, b.r, 0, 'YXZ'); m.rotation.y = 0;
      if (!b.back && b.g > 0 && li < 3) { const q = this.lanes[li++]; q.visible = true; q.position.set(b.x, y + .03, -(C.d + b.g - 7.5 * clamp(b.g / 12, .15, 1))); q.scale.z = clamp(b.g / 12, .15, 1); q.material.color.set(b.blue ? 0x2f8cff : 0xff2a20); q.material.opacity = .62 * smooth(b.t / .2); } }
  }
}
