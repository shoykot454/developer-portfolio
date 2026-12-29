// Two set pieces that belong to every world: racks of bowling pins to knock over, and a jump ramp with a landing target.
import { THREE, MAT, QUALITY, rnd, rr, pick, clamp } from './core.js';
import { inst, mergeGeometries } from './props.js';
import { paintG } from './playroom.js';
const PI = Math.PI, V3 = THREE.Vector3, UP = new V3(0, 1, 0), RED = 0xd81f26, WHITE = 0xf7f3e8, BLUE = 0x1f5fd8;

let G; const H = .95, MID = .42;
function build() {
  const P = [[0, 0], [.095, 0], [.108, .02], [.135, .12], [.162, .26], [.168, .36], [.150, .47], [.112, .57], [.076, .65], [.064, .70], [.066, .75], [.082, .81], [.088, .86], [.078, .91], [.045, .943], [0, .95]], K = new THREE.SplineCurve(P.slice(1, -1).map(p => new THREE.Vector2(...p))).getPoints(QUALITY.slim ? 26 : 52), pin = new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...K, new THREE.Vector2(0, H)], QUALITY.slim ? 14 : 28);
  const p = pin.attributes.position, c = new Float32Array(p.count * 3), w = new THREE.Color(WHITE), r = new THREE.Color(RED); for (let i = 0; i < p.count; i++) { const y = p.getY(i); (y > .60 && y < .655 || y > .70 && y < .755 ? r : w).toArray(c, i * 3); } pin.setAttribute('color', new THREE.BufferAttribute(c, 3)); pin.translate(0, -MID, 0);
  const ring = (a, b, k, h) => paintG(new THREE.RingGeometry(a, b, 48, 1).rotateX(-PI / 2).scale(1, 1, 2.1).translate(0, h, 0), k), target = mergeGeometries([ring(.001, .42, RED, 0), ring(.42, .78, WHITE, 0), ring(.78, 1.14, RED, 0), ring(1.14, 1.42, WHITE, 0), ring(1.42, 1.5, BLUE, 0)]);
  G = { pin, target }; pin.userData.keep = target.userData.keep = true;
}

/** Ten pins in a triangle. They stand until something touches them, then tumble and knock each other down. */
export class Rack {
  constructor(b, x, d, y, cx, hw) {
    if (!G) build(); Object.assign(this, { d, y, cx, hw, t: -1, done: false, down: 0, turbo: false }); this.p = [];
    for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) this.p.push({ x: x + (i - r / 2) * .58, d: d + r * .52, y: y + MID, vx: 0, vy: 0, vd: 0, q: new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6), w: new V3(), up: false, k: 0, m: new THREE.Matrix4() });
    this.o = inst(G.pin, MAT.toy, this.p.map(p => p.m.compose(new V3(p.x, p.y, -p.d), p.q, ONE)), { cast: true }); b.g.add(this.o); b.t.racks.push(this);
  }
  knock(p, vx, vy, vd, ev) {
    if (!p.up) { p.up = true; this.down++; if (this.t < 0) { this.t = 0; this.o.frustumCulled = false; } ev?.push(['pin', p]); } p.k = .14; p.vx = vx; p.vy = Math.max(p.vy, vy); p.vd = vd; const s = Math.hypot(vx, vd) || 1; p.w.set(-vd / s, rr(-.5, .5), -vx / s).multiplyScalar(rr(6, 13)); // tips over the way it flies
  }
  /** car: null while the car itself is tumbling. */
  step(dt, car, ev, turbo) {
    const far = car && (car.d < this.d - 4 || car.d > this.d + 60); if (this.t < 0 && far || this.t > 5) return;
    if (car && car.y < this.y + .75) for (const p of this.p) { const dx = p.x - car.x, dd = p.d - car.d; if (p.k > 0 || Math.abs(dx) > .58 || dd > .92 || dd < -.8 || p.y > this.y + 1.1 || p.up && p.vd > car.v * .95) continue; if (this.t < 0) this.turbo = turbo; if (!p.up) { car.v *= .994; car.sqv -= .25; } this.knock(p, dx * rr(5, 9) + car.vx * .4 + rr(-.9, .9), p.up ? rr(.4, 1.6) : rr(1.4, 4), car.v * rr(1.04, 1.28), ev); }
    if (this.t < 0) return; this.t += dt; const X = new V3(), D = new THREE.Quaternion();
    for (const p of this.p) {
      if (!p.up) continue; p.k -= dt; p.vy -= 19 * dt; p.x += p.vx * dt; p.d += p.vd * dt; p.y += p.vy * dt;
      const a = p.w.length(); if (a > .01) p.q.premultiply(D.setFromAxisAngle(X.copy(p.w).divideScalar(a), a * dt)); X.set(0, 1, 0).applyQuaternion(p.q); const on = Math.abs(p.x - this.cx) < this.hw, low = this.y + Math.abs(X.y) * .42 + .155 * Math.sqrt(1 - X.y * X.y);
      if (on && p.y < low && p.y > this.y - .5) { p.y = low; if (p.vy < -1.4) { p.vy *= -.34; p.w.multiplyScalar(.8); } else p.vy = 0; const f = Math.exp(-1.5 * dt); p.vx *= f; p.vd *= f; const u = X.clone(); if (Math.abs(u.y) > .12) { X.crossVectors(UP, u); if (u.y < 0) X.negate(); if (X.lengthSq() < 1e-3) X.set(1, 0, 0); p.w.addScaledVector(X.normalize(), 42 * dt); } else p.w.multiplyScalar(Math.exp(-7 * dt)); }
      if (Math.hypot(p.vx, p.vd) > 1.5 && p.y < this.y + 1.1) for (const o of this.p) { if (o.up) continue; const ex = o.x - p.x, ed = o.d - p.d, l = Math.hypot(ex, ed); if (l < .40) { this.knock(o, p.vx * .55 + ex / (l || 1) * 2.6, rr(.6, 2.2), p.vd * .7 + ed / (l || 1) * 1.5, ev); p.vx -= ex / (l || 1) * 2; p.vd *= .85; } }
    }
    if (!this.done && this.t > .85) { this.done = true; ev?.push(['pins', this]); }
  }
  /** Puts the pins where the simulation has them; called once per picture. */
  draw() { if (this.t < 0 || this.t > 5.2) return; this.p.forEach((p, i) => { if (p.up) this.o.setMatrixAt(i, p.m.compose(P.set(p.x, p.y, -p.d), p.q, ONE)); }); this.o.instanceMatrix.needsUpdate = true; }
}
const ONE = new V3(1, 1, 1), P = new V3();

/** A bowling lane: two racks of pins, one on each side of the road. */
export function lane(b, mat) {
  const x = b.x, y = b.y, D = b.d, s = pick([-1, 1]), hw = 3.2, L = 62; b.deck({ len: L, hw, n: 4, mat });
  const A = [[s * 1.05, 21], [-s * 1.05, 43]]; for (const [q, d] of A) { new Rack(b, x + q, D + d, y, x, hw); // arrows on the boards show the way in
    for (let i = 0; i < 3; i++) { const g = new THREE.BufferGeometry(), a = D + d - 9 + i * 1.7, v = (X, Z) => [x + q + X, y + .022, -Z]; g.setAttribute('position', new THREE.Float32BufferAttribute([...v(-.42, a), ...v(.42, a), ...v(0, a + 1)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals(); b.add('orange', g); } }
  const [p, q] = A.map(a => x + a[0]); b.L([D + 3, x], [D + 13, p], [D + 27, p], [D + 35, q], [D + 49, q], [D + L, x]); b.coins(3, D + 12, D + 17, p); b.coins(3, D + 34.5, D + 39.5, q); b.d += L;
}

/** A ramp in the middle of a wide road: jump off it and come down on the target. Whoever drives past it misses only the bonus. */
export function kicker(b, mat) {
  const x = b.x, y = b.y, D = b.d, s = pick([-1, 0, 1]), X = x + s * .9, hw = 1.35, len = 5, a = D + 15, h = clamp(7 / b.v, .3, .53) * len / 1.25, L = 66; b.deck({ len: L, hw: 3.3, n: 4, mat }); const R = b.ramp({ d: a, len, h, x: X, hw, chev: true }), Y = d => y + .06 + h * clamp((d - a) / len, 0, 1) ** 1.25;
  if (!G) build(); const T = [], n = 7; for (let i = 1; i < n; i++) { const d = a + (i + .5) * len / n, t = Y(d - len / n / 2) - y - .15; if (t > .06) for (const q of [-1, 1]) T.push(paintG(new THREE.BoxGeometry(.09, t, len / n), i % 2 ? RED : WHITE).translate(X + q * (hw - .06), y + t / 2, -d)); }
  for (let i = 0; i < 6; i++) T.push(paintG(new THREE.BoxGeometry(2 * hw / 6, h - .15, .08), i % 2 ? WHITE : RED).translate(X - hw + (i + .5) * 2 * hw / 6, y + (h - .15) / 2, -(a + len - .06))); b.mesh(mergeGeometries(T), MAT.toy);
  for (const q of [-1, 1]) for (const e of [2.6, 3.7, 4.7]) b.ob({ x: X + q * (hw - .35), d: a + e, r: .3, y0: y - 1, y1: Y(a + e - 1.2) - .04 }); // its sides nudge a car away
  const d = R.d1 + b.air(R.slope, R.y1 - y) * .97, m = b.mesh(G.target, MAT.toyS, false); m.position.set(X, y + .024, -d); b.t.pads.push({ x: X, d, r: 1.0, l: 3.4, d0: a, d1: D + L });
  b.L([D + 3, x], [D + 11, X], [d + 6, X], [D + L, x]); b.coins(5, R.d1 + 1, d - 2, X, q => { const t = (q - R.d1) / b.v; return R.y1 + b.v * R.slope * t - 11.5 * t * t + .5; }); b.d += L;
}

/** A looping on one side of a wide road. A car in its lane goes round, one beside it drives past. */
export function looping(b, mat) {
  const x = b.x, y = b.y, D = b.d, s = pick([-1, 1]), L = 58, R = 2.75, d0 = D + 27, shift = 2.4, X = x - s * .55, hw = .95; b.deck({ len: L, cx: x + s * .25, hw: 3.75, n: 5, mat });
  const n = QUALITY.slim ? 46 : 84, T = [], at = (a, u, h) => { const c = Math.cos(a), q = Math.sin(a), r = R - h; return new V3(X + s * shift * sm(a / (2 * PI)) + u, y + .03 + R - r * c, -(d0 + r * q)); };
  const strip = (u0, u1, h0, h1, col) => { // a bar with four sides that follows the ring
    const p = [], N = [], quad = (a, b, c, d) => p.push(a, b, c, a, c, d); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, e = (i + 1) / n * 2 * PI, k = [[u0, h1], [u1, h1], [u1, h0], [u0, h0]]; for (let j = 0; j < 4; j++) { const [q, w] = [k[j], k[(j + 1) % 4]]; quad(at(a, ...q), at(a, ...w), at(e, ...w), at(e, ...q)); const o = [1, 0, -1, 0][j], m = t => [[0, 1, 0, -1][j], o * Math.cos(t), o * Math.sin(t)]; for (const t of [a, a, e, a, e, e]) N.push(...m(t)); } }
    const g = new THREE.BufferGeometry().setFromPoints(p); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return paintG(g, col); };
  const O = 0xff7a10, B = BLUE; T.push(strip(-hw, hw, -.10, 0, O)); for (const q of [-1, 1]) T.push(strip(q * hw - .07, q * hw + .07, -.13, .15, B)); for (const q of [-.42, .42]) T.push(strip(q - .05, q + .05, -.01, .012, WHITE));
  const bare = g => { g.deleteAttribute('uv'); return g; }, post = (px, h, c, dz = 0) => T.push(bare(paintG(new THREE.CylinderGeometry(.11, .14, h, 16).translate(px, y + h / 2, -(d0 + dz)), c)), bare(paintG(new THREE.CylinderGeometry(.3, .36, .14, 20).translate(px, y + .07, -(d0 + dz)), 0x22252b)));
  const p0 = X - s * 1.3, p1 = X + s * (shift + 1.3), top = 2 * R + .5; post(p0, top, B); post(p1, top, B); T.push(bare(paintG(new THREE.CylinderGeometry(.12, .12, Math.abs(p1 - p0) + .3, 16).rotateZ(PI / 2).translate((p0 + p1) / 2, y + top, -d0), WHITE)), bare(paintG(new THREE.CylinderGeometry(.07, .07, .42, 10).translate(X + s * shift / 2, y + top - .22, -d0), 0x22252b)));
  for (const q of [p0, p1]) T.push(bare(paintG(new THREE.SphereGeometry(.24, 20, 14).translate(q, y + top + .1, -d0), RED)));
  for (let i = 0; i < 10; i++) { const u = e => .98 + 2.3 * sm(e / 10), a = i, e = i + 1, A = new V3(X + s * u(a), y + .2, -(d0 - 1.2 - a)), C = new V3(X + s * u(e), y + .2, -(d0 - 1.2 - e)), l = A.distanceTo(C); T.push(bare(paintG(new THREE.BoxGeometry(.16, .4, l + .03).rotateY(Math.atan2(C.x - A.x, C.z - A.z)).translate((A.x + C.x) / 2, y + .2, (A.z + C.z) / 2), i % 2 ? RED : WHITE))); }
  b.later(() => b.mesh(mergeGeometries(T), MAT.toy));
  for (let i = 0; i < 4; i++) { const a = d0 - 13 + i * 2.6, v = (q, z) => [X + q, y + .022, -z], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...v(-.5, a), ...v(.5, a), ...v(0, a + 1.1)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals(); b.add('orange', g); }
  b.t.loops.push({ x: X, d: d0, y, s, R, shift }); b.ob({ x: p0, d: d0, r: .16, y0: y, y1: y + 6, post: 1 });
  for (let i = 1; i < 8; i++) { const a = i / 8 * 2 * PI, q = at(a, 0, .6); b.coin(q.x, -q.z, q.y); b.t.coins.at(-1).ring = 1; }
  b.L([D + 3, x], [D + 13, X], [d0 + .2, X], [d0 + 3, X + s * shift], [d0 + 12, X + s * shift], [D + L, x]); b.coins(3, D + 12, D + 18, X); b.coins(4, d0 + 8, d0 + 16, d => X + s * shift - s * (shift - .55) * sm((d - d0 - 9) / 14)); b.d += L;
}
const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Keeps a car on the way it has chosen, and starts the ride once it is in the lane. Returns true when it hits the rail. */
export function loopGate(track, C) {
  for (const q of track.loops) {
    const e = q.d - C.d; if (e > 12 || e < -2) continue; const u = (C.x - q.x) * q.s; let hit = false;
    if (e > 0 && !C.air) { const lim = e < 1.2 ? .5 : .5 + 2.3 * sm((e - 1.2) / 10); if (u > lim) { C.x = q.x + q.s * lim; if (C.vx * q.s > 0) C.vx *= -.1; hit = u > lim + .05; } if (e < 5 && u < -.55 && u > -1.9) C.x += (u < -1.1 ? -1 : 1) * q.s * .05; }
    if (e <= 0 && !q.done) { q.done = 1; if (u > -1.15 && C.y < q.y + .5) C.loop = { q, a: 0, x0: C.x, v: C.v }; } return hit;
  } return false;
}
/** One step round the ring. Returns true when the car is back on the road. */
export function loopRide(dt, C) {
  const l = C.loop, q = l.q; C.v = Math.max(C.v, 13); l.a += C.v * (1 - .22 * Math.sin(l.a / 2) ** 2) * dt / q.R; const a = Math.min(l.a, 2 * PI);
  C.x = l.x0 + (q.x - l.x0) * sm(a / 2) + q.s * q.shift * sm(a / (2 * PI)); C.d = q.d + q.R * Math.sin(a); C.y = q.y + .03 + q.R * (1 - Math.cos(a)); C.g0 = C.y; C.h = 0; C.vx = 0; C.vy = 0; C.air = false; C.kind = 'mat';
  if (l.a < 2 * PI) return false; C.loop = null; C.d = q.d + .01; C.y = C.g0 = q.y; C.x = q.x + q.s * q.shift; C.pitch = 0; return true;
}
