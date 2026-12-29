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
