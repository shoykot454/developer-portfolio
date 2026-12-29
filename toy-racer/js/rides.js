// Four set pieces for every world: a road that splits in two, a bridge that falls apart behind the car,
// a flight under a bunch of balloons, and a magnet rail that carries the car up the wall and along the ceiling.
import { THREE, MAT, QUALITY, rnd, rr, pick, clamp, lerp } from './core.js';
import { inst, plank, mtx } from './props.js';
import { J, box, cyl, ball, ring, bar, lathe, put, FIBRE, TIMBER, METAL } from './kit.js';
import { paintG, TOY } from './playroom.js';
const PI = Math.PI, RED = 0xd81f26, WHITE = 0xf7f3e8, BLUE = 0x1f5fd8, GOLD = 0xffc21a, V3 = THREE.Vector3;
const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const D = {};
function models() {
  if (D.tyres) return;
  D.tyres = J([...[0, 1, 2].flatMap(i => [[ring(.40, .16, 24).rotateX(PI / 2).translate(0, .16 + i * .31, 0), i === 1 ? WHITE : RED]]), [cyl(.05, .05, 1.9, 0, 1.0, 0, 10), 0xe8edf0, METAL], [ball(.09, 0, 1.98, 0, 10), GOLD],
    ...[-1, 1].map(s => [box(.95, .34, .07, s * .52, 1.62, 0, .03), s < 0 ? 0x1f9a4c : 0xff7a10]), ...[-1, 1].map(s => [new THREE.ConeGeometry(.29, .34, 3).rotateZ(-s * PI / 2).scale(1, 1, .14).translate(s * 1.12, 1.62, 0), s < 0 ? 0x1f9a4c : 0xff7a10])]);
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .25 : .58; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  D.arch = J([...[-1, 1].flatMap(s => [[cyl(.09, .11, 2.7, s * 1.42, 1.35, 0, 14), RED], [cyl(.24, .28, .12, s * 1.42, .06, 0, 16), 0x22252b]]), [box(3.1, .34, .14, 0, 2.75, 0, .05), RED], [new THREE.ExtrudeGeometry(star, { depth: .12, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }).translate(0, 3.2, -.06), GOLD]]);
  // a horseshoe magnet big enough to drive through
  const half = new THREE.TorusGeometry(1.95, .36, 14, 40, PI).translate(0, 1.9, 0); D.magnet = J([[half, RED], ...[-1, 1].flatMap(s => [[cyl(.36, .36, 1.2, s * 1.95, 1.32, 0, 20), RED], [cyl(.37, .37, .75, s * 1.95, .36, 0, 20), 0xe3e8ec, METAL], [cyl(.55, .6, .12, s * 1.95, .02, 0, 20), 0x22252b]])]);
  D.bunch = bunch(9, 1); D.few = bunch(4, .8);
}
/** Balloons on strings that meet at the car's roof. Built once, used by the car, by the other racers and on the road. */
function bunch(n, k) { return J(Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / n) * 1.25 * k, X = Math.cos(a) * r, Z = Math.sin(a) * r * .8, Y = (2.35 - r * .32 + (i % 3) * .16) * k + .5, c = TOY[(i * 3) % 8]; return [[ball(.44 * k, 0, 0, 0, QUALITY.slim ? 14 : 24).scale(1, 1.18, 1).translate(X, Y, Z), c], [new THREE.ConeGeometry(.07, .12, 7).translate(X, Y - .56 * k, Z), c], [bar([0, .85, .05], [X, Y - .58 * k, Z], .011, 4), WHITE]]; }).flat().concat([[ring(.10, .02, 12).translate(0, .85, .05), GOLD]])); }
export const balloons = few => { models(); const m = new THREE.Mesh(few ? D.few : D.bunch, MAT.toy); m.castShadow = true; m.frustumCulled = false; m.visible = false; return m; };
const arrow = (b, X, y, a, w = .42, mat = 'orange') => { const v = (q, z) => [X + q, y + .022, -z], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...v(-w, a), ...v(w, a), ...v(0, a + 1)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals(); b.add(mat, g); };

/** The road splits: a wide easy way, and a narrow high one with many more stars. */
export function fork(b, mat) {
  models(); const x = b.x, y = b.y, D0 = b.d, s = pick([-1, 1]), a = D0 + 14, e = a + 46, L = 76, off = d => sm((d - a - 1) / 13) * sm((e - 1 - d) / 13), up = d => y + .85 * sm((d - a - 3) / 13) * sm((e - 3 - d) / 13);
  const easy = d => x - s * (1.7 + 1.35 * off(d)), hard = d => x + s * (1.7 + 1.45 * off(d) + .42 * Math.sin((d - a - 12) / 22 * 2 * PI) * sm((d - a - 10) / 4) * sm((e - 11 - d) / 4));
  b.deck({ len: 14, hw: 3.35, n: 4, mat }); b.deck({ d0: a, len: e - a, cx: easy, hw: 1.65, n: 2, mat, step: 1.4 }); b.deck({ d0: a, len: e - a, cx: hard, hw: d => 1.65 - .63 * off(d), y: up, n: 2, mat, step: 1.2 }); b.deck({ d0: e, len: D0 + L - e, hw: 3.35, n: 4, mat });
  const t = a + 8; put(b, D.tyres, x, y, t, s < 0 ? PI : 0, 1); b.ob({ x, d: t, r: .5, y0: y - 1, y1: y + 1.6, post: 1, hard: 1 }); put(b, D.tyres, x, y, e - 7, s < 0 ? 0 : PI, .8); put(b, D.arch, hard(a + 16), up(a + 16), a + 16, 0, 1);
  for (let i = 0; i < 3; i++) for (const q of [-1, 1]) arrow(b, x + q * 1.7, y, a - 7 + i * 2.1);
  const way = rnd() < .4, c = way ? hard : easy; b.L([D0 + 2, x]); for (let d = a - 3; d <= e + 2; d += 3) b.L([d, c(clamp(d, a, e))]); b.L([D0 + L, x]); b.coins(3, a + 12, a + 30, easy); b.coins(11, a + 8, e - 8, hard);
  b.live(a, e, { step(dt, C, t, ev) { if (this.done || C.d < e - 9) return; this.done = 1; if (Math.abs(C.x - hard(C.d)) < 1.4) ev.push('fork'); } }); b.d += L;
}

/** A rope bridge whose boards drop away behind the car. Some are missing already. */
export function crumble(b, mat) {
  models(); const x = b.x, y = b.y, D0 = b.d, a = D0 + 11, n = 42, e = a + n, L = 66, s = pick([-1, 1]), W = 2.1; b.deck({ len: 11, hw: 2.8, n: 3, mat }); b.deck({ d0: e, len: D0 + L - e, hw: 2.8, n: 3, mat });
  const holes = [[9, 4, s], [21, 4, -s], [33, 4, s]], gone = (i, q) => holes.some(h => h[2] === q && i >= h[0] && i < h[0] + h[1]);
  for (const q of [-1, 1]) for (let i = 0; i < n;) { if (gone(i, q)) { i++; continue; } let j = i; while (j < n && !gone(j, q)) j++; b.surf(a + i, a + j, x + q * W / 2, W / 2, y, 'wood', .14); i = j; }
  const B = []; for (let i = 0; i < n; i++) for (const q of [-1, 1]) if (!gone(i, q)) B.push({ d: a + i + .5, x: x + q * W / 2 + rr(-.03, .03), r: rr(-.035, .035), t: -1, w: [rr(-2.5, 2.5), rr(-1, 1), rr(-2.5, 2.5)], h: rr(-.012, .012) });
  const g = plank({ l: -.45, r: .45, y: 0, d0: -W / 2 + .03, d1: W / 2 - .03, th: .13, step: 3 }).rotateY(PI / 2), M = new THREE.Matrix4(); if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  const o = inst(g, MAT[mat], B.map(p => mtx(p.x, y + p.h, -p.d, 1, p.r)), { cast: true, colors: B.map(() => { const v = rr(.72, 1.12); return new THREE.Color(v, v, v); }) }); o.frustumCulled = false; b.g.add(o);
  b.later(() => { const R = []; for (const q of [-1, 1]) { const X = x + q * (W + .12); for (let i = 0; i <= n; i += 6) { R.push([cyl(.09, .11, y + 1.1 - b.fy, X, (y + 1.1 + b.fy) / 2, -(a + i), 10), 0x8a5c34, TIMBER]); R.push([ball(.12, X, y + 1.12, -(a + i), 10), RED]); if (i < n) for (let k = 0; k < 4; k++) for (const [h, sag, r] of [[.95, .28, .035], [-.10, .03, .045]]) { const Y = t => y + h - sag * 4 * t * (1 - t); R.push([bar([X, Y(k / 4), -(a + i + k * 1.5)], [X, Y((k + 1) / 4), -(a + i + k * 1.5 + 1.5)], r, 6), 0xc9a45a, FIBRE]); } } } b.mesh(J(R), MAT.toyS); });
  for (const h of holes) arrow(b, x - h[2] * W / 2, y - .005, a + h[0] - 3.4, .34);
  b.L([D0 + 3, x]); for (const [i, k, q] of holes) b.L([a + i - 3, x - q * W / 2], [a + i + k + 1, x - q * W / 2]); b.L([D0 + L, x]); holes.forEach(([i, k, q]) => b.coins(3, a + i - 1, a + i + k, x - q * W / 2));
  let last = -1; b.live(a - 6, e + 26, { step(dt, C, t, ev, track) {
    const tail = track.tail ?? C.d; let fell = false; const draw = Math.abs(t - last) > .012; for (const p of B) if (p.t < 0 && p.d < tail - 1.5) { p.t = 0; fell = true; } if (fell) ev.push('crack'); if (!this.done && C.d > e) { this.done = 1; ev.push('crossed'); }
    if (!draw) return; const q = last < 0 ? 0 : Math.min(.05, Math.max(0, t - last)); last = t; let any = false; B.forEach((p, i) => { if (p.t < 0) { const k = p.d - C.d; if (k > 5 || k < -2) return; any = true; const j = .014 * (1 - Math.max(0, k) / 5); o.setMatrixAt(i, mtx(p.x, y + p.h + Math.sin(t * 60 + i * 3) * j, -p.d, 1, p.r, Math.sin(t * 47 + i) * j * 1.4)); return; } if (p.t > 1.7) return; any = true; p.t += q; const f = p.t; o.setMatrixAt(i, p.t > 1.7 ? M.makeScale(0, 0, 0) : mtx(p.x, y + p.h - 11 * f * f, -p.d, 1, p.r + p.w[1] * f, p.w[0] * f, p.w[2] * f)); }); if (any) o.instanceMatrix.needsUpdate = true;
  } }); b.d += L;
}

/** The road stops, and a bunch of balloons carries the car to where it goes on. */
export function fly(b, mat) {
  models(); const x = b.x, y = b.y, D0 = b.d, a = D0 + 15, len = Math.round(b.v * 3.9), e = a + len, s = pick([-1, 1]), H = b.low ? 1.35 : 2.1, L = e + 17 - D0; b.deck({ len: 18.5, hw: 3, n: 3, mat }); b.deck({ d0: e - 6, len: 23, hw: 3.3, n: 4, mat });
  const Y = d => { const u = (d - a) / len; return y + H * sm(u / .3) * (1 - sm((u - .66) / .34)); }, c = d => x + s * 1.9 * Math.sin((d - a - len * .14) / (len * .72) * 2 * PI) * sm((d - a - len * .08) / 8) * sm((e - len * .10 - d) / 8);
  const m = put(b, D.bunch, x, y, a, .4, 1); for (let i = 0; i < 3; i++) arrow(b, x, y, a - 9 + i * 2.2); for (const q of [-1, 1]) for (const d of [e - 5.6, e + 1]) { put(b, D.flag ??= J([[cyl(.05, .07, 2.4, 0, 1.2, 0, 10), WHITE], [box(.85, .5, .04, .45, 2.05, 0, 0), RED], [ball(.1, 0, 2.45, 0, 10), GOLD]]), x + q * 3.15, y, d, q < 0 ? PI : 0, 1); }
  b.t.rides.push({ kind: 'fly', d0: a, d1: e, x, hw: d => 3.4 - .9 * sm((d - e + 16) / 10), pose: d => ({ y: Y(d), roll: 0, x: null }), take: v => { m.visible = !v; } });
  b.live(a - 40, e, { step(dt, C, t) { if (m.visible) { m.position.y = y + .12 + Math.sin(t * 1.9) * .09; m.rotation.z = Math.sin(t * 1.3) * .05; } } });
  b.L([D0 + 3, x]); for (let d = a; d <= e; d += 2.5) b.L([d, c(d)]); b.L([D0 + L, x]); const n = 13; for (let i = 0; i < n; i++) { const d = lerp(a + len * .16, e - len * .13, i / (n - 1)); b.coin(c(d), d, Y(d) + .5); } b.d += L;
}

/** A rail that turns once round the road's axis. Magnets hold the car on it: up the wall, along the ceiling and down again. */
export function rail(b, mat) {
  models(); const x = b.x, y = b.y, D0 = b.d, a = D0 + 15, s = pick([-1, 1]), R = 2.6, hw = 1.12, F = [[0, 0], [10, .5], [17, .5], [26, 1], [34, 1], [47, 2]], len = 47, e = a + len, L = len + 32;
  const phi = d => { const q = clamp(d - a, 0, len); for (let i = 1; i < F.length; i++) if (q <= F[i][0]) return PI * lerp(F[i - 1][1], F[i][1], sm((q - F[i - 1][0]) / (F[i][0] - F[i - 1][0]))); return 2 * PI; };
  const at = (d, u, h) => { const p = s * phi(d), c = Math.cos(p), q = Math.sin(p), v = h - R; return new V3(x + u * c - v * q, y + R + u * q + v * c, -d); };
  b.deck({ len: 15, hw: d => 3 - 1.75 * sm((d - D0 - 4) / 10), n: 3, mat, step: 1.2 }); b.deck({ d0: e, len: 17, hw: d => 1.25 + 1.9 * sm((d - e - 2) / 9), n: 3, mat, step: 1.2 });
  b.later(() => {
    const n = QUALITY.slim ? 48 : 96, T = [], strip = (u0, u1, h0, h1, col) => { const p = [], N = [], k = [[u0, h1], [u1, h1], [u1, h0], [u0, h0]]; for (let i = 0; i < n; i++) { const A = a + len * i / n, E = a + len * (i + 1) / n; for (let j = 0; j < 4; j++) { const [q, w] = [k[j], k[(j + 1) % 4]], v = [at(A, ...q), at(A, ...w), at(E, ...w), at(E, ...q)]; p.push(v[0], v[1], v[2], v[0], v[2], v[3]); for (const t of [A, A, E, A, E, E]) { const f = s * phi(t), nx = [0, 1, 0, -1][j], ny = [1, 0, -1, 0][j]; N.push(nx * Math.cos(f) - ny * Math.sin(f), nx * Math.sin(f) + ny * Math.cos(f), 0); } } } const g = new THREE.BufferGeometry().setFromPoints(p); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return [paintG(g, col), null]; };
    T.push(strip(-hw, hw, -.12, 0, 0x2457c8)); for (const q of [-1, 1]) { T.push(strip(q * hw - .08, q * hw + .08, -.16, .17, RED)); T.push(strip(q * .5 - .07, q * .5 + .07, -.01, .014, 0xdfe5ea)); }
    for (const q of [1.5, 12, 22, 31, 40, 46]) { const d = a + q, r = R + .52; T.push([ring(r, .1, 40).translate(x, y + R, -d), WHITE]); for (let i = 0; i < 6; i++) T.push([new THREE.TorusGeometry(r, .115, 10, 8, PI / 6).rotateZ(i * PI / 3).translate(x, y + R, -d), i % 2 ? RED : BLUE]); for (const w of [-1, 1]) T.push([bar([x + w * r * .8, y + R - r * .6, -d], [x + w * (r + .25), b.fy, -d], .11, 10), 0xc8ced4]); const f = s * phi(d), h = -R - .30; T.push([box(1.5, .3, .5, 0, 0, 0, .06).rotateZ(f).translate(x - h * Math.sin(f), y + R + h * Math.cos(f), -d), 0x2b2f36]); }
    b.mesh(J(T), MAT.toy);
  });
  put(b, D.magnet, x, y, a - 1.2, 0, .82); put(b, D.magnet, x, y, e + 1.4, 0, .82); for (const d of [a - 1.2, e + 1.4]) for (const q of [-1, 1]) b.ob({ x: x + q * 1.6, d, r: .3, y0: y - 1, y1: y + 3, post: 1, hard: 1 }); for (let i = 0; i < 3; i++) arrow(b, x, y, a - 9 + i * 2.1);
  for (const q of [-1, 1]) for (let i = 0; i < 8; i++) { const d0 = D0 + 4 + i * 1.25, X = d => x + q * (3 - 1.75 * sm((d - D0 - 4) / 10) - .05), A = X(d0), E = X(d0 + 1.25); b.add(mat, plank({ l: d => lerp(A, E, (d - d0) / 1.25) - .08, r: d => lerp(A, E, (d - d0) / 1.25) + .08, y: y + .32, d0, d1: d0 + 1.25, th: .4, step: 1.25, tint: .8 })); }
  b.t.rides.push({ kind: 'rail', d0: a, d1: e, x, y, R, s, u: 0, pose: d => { const f = s * phi(d); return { x: x + R * Math.sin(f), y: y + R * (1 - Math.cos(f)), roll: f }; } });
  b.live(D0 + 2, a, { step(dt, C, t, ev) { const lim = 3 - 1.75 * sm((C.d - D0 - 4) / 10) - .5, q = C.x - x, k = Math.max(.35, lim); if (Math.abs(q) > k) { C.x = x + Math.sign(q) * k; if (C.vx * q > 0) { if (Math.abs(C.vx) > 3) ev.push('rail'); C.vx *= -.1; } } } });
  for (let i = 0; i < 11; i++) { const d = a + 5 + i * (len - 10) / 10, p = at(d, 0, .62); b.coin(p.x, d, p.y); b.t.coins.at(-1).ring = 2; }
  b.L([D0 + 3, x], [D0 + L, x]); b.d += L;
}
/** One step of a ride. The place along the road decides where the car is, so there is nothing to remember. */
export function rideStep(q, dt, C, ev) {
  C.vy = 0; C.air = false; C.wetT = 0; C.kind = 'mat';
  if (q.kind === 'fly') { const lim = q.hw(C.d), w = C.x - q.x; if (Math.abs(w) > lim) { C.x = q.x + Math.sign(w) * lim; if (C.vx * w > 0) C.vx = 0; } C.y = C.g0 = q.pose(C.d).y; if (!q.on) { q.on = 1; ev.push(['ride', q]); } }
  else { if (!q.on) { q.on = 1; q.u = clamp(C.x - q.x, -.5, .5); ev.push(['ride', q]); } q.u *= Math.exp(-2 * dt); C.d -= C.v * dt * .16; const p = q.pose(C.d), c = Math.cos(p.roll), n = Math.sin(p.roll); C.x = p.x + q.u * c; C.y = C.g0 = p.y + q.u * n; C.h = C.vx = 0; }
}
/** Leaves the ride at its end. */
export function rideEnd(q, C, ev) { q.on = 0; if (q.kind === 'rail') { C.x = q.x + q.u; C.y = C.g0 = q.y; } ev.push(['rode', q]); }
