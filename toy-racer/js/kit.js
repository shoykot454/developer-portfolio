// What the kitchen, the village fair and the beach share: painted models, scenery that repeats, and road pieces made of simple parts.
import { THREE, MAT, TEX, QUALITY, rnd, rr, pick, clamp, lerp, smooth, patch } from './core.js';
import { mtx, noise, mergeGeometries, f } from './props.js';
import { paintG, sheet, rbox, TOY } from './playroom.js';
import { envFrom, L as light, sky, lod, detail } from './scenery.js';
export { lod, paintG, sheet, rbox, TOY, envFrom, light, sky, mtx, noise, mergeGeometries };
export const PI = Math.PI, LEN = 26, COUNT = 10, SLIM = QUALITY.slim;
let far = false; // while true, shapes are made plain, for looking at from far away
export const N = (a, b) => far ? Math.max(5, Math.round(b * .5)) : SLIM ? b : a;
const less = n => far ? Math.max(5, Math.min(n, 9) - 2) : n;
/** On phones every model also gets a plain twin (`userData.far`) that the scenery shows further down the road. */
export const twice = (D, make) => { make(); if (!SLIM) return; const near = { ...D }; far = true; try { make(); } finally { far = false; } for (const k in near) { const a = [near[k]].flat(), b = [D[k]].flat(); a.forEach((g, i) => { if (g?.isBufferGeometry && b[i]?.isBufferGeometry && b[i].attributes.position.count < g.attributes.position.count * .7) g.userData.far = b[i]; }); } Object.assign(D, near); };
const bare = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color', 'aS'].includes(k)) q.deleteAttribute(k); return q; };
/** Kinds of surface (KIND in core.js), and which colour stands for which kind where a model does not say. */
export const ENAMEL = 0, TIMBER = 1, EARTH = 2, THATCH = 3, CLOTH = 4, SANDY = 5, FIBRE = 6, METAL = 7, CRUMB = 8, SHELL = 9, GLASS = 10, LEAFY = 11, FLESH = 12, FRUIT = 13, PAINTED = 14, ONION = 15;
/** Joins [shape, colour, kind of surface] into one model. A colour may be a function of the place on the shape. `K`: colour -> kind. Things that stand on the ground get darker towards it. */
export const J = (list, K = {}) => {
  if (far && list.length > 3) { const L = list.filter(([q]) => { q.computeBoundingSphere(); return q.boundingSphere.radius > .11; }); if (L.length) list = L; }
  const own = list.some(l => l[1] != null), g = mergeGeometries(list.map(([q, c, kind]) => {
    q = bare(q); const p = q.attributes.position, n = p.count, had = q.attributes.aS; let s = kind ?? (typeof c === 'number' ? K[c] : undefined) ?? 0;
    if (c != null || !had) { const S = new Float32Array(n); if (typeof c === 'function') { const a = new Float32Array(n * 3), k = new THREE.Color(); for (let i = 0; i < n; i++) { const v = c(p.getX(i), p.getY(i), p.getZ(i)); k.set(v); k.toArray(a, i * 3); S[i] = kind ?? K[v] ?? 0; } for (let i = 0; i < n; i += 3) S[i + 1] = S[i + 2] = S[i]; q.setAttribute('color', new THREE.BufferAttribute(a, 3)); } else { S.fill(s); if (c != null || !q.attributes.color) paintG(q, c ?? 0xffffff); } q.setAttribute('aS', new THREE.BufferAttribute(S, 1)); }
    return q; }));
  if (own) { g.computeBoundingBox(); const { min, max } = g.boundingBox, h = Math.min(2.6, max.y - min.y) * .24; if (Math.abs(min.y) < .2 && h > .1) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const k = lerp(.58, 1, smooth((p.getY(i) - min.y) / h)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } } }
  g.userData.keep = true; return g; };
export const box = (w, h, d, x = 0, y = 0, z = 0, r = .05) => (r && !far ? rbox(w, h, d, r, 1) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z);
export const cyl = (a, b, h, x = 0, y = 0, z = 0, n = N(28, 14), open) => new THREE.CylinderGeometry(a, b, h, less(n), 1, !!open).translate(x, y, z);
export const ball = (r, x = 0, y = 0, z = 0, n = N(24, 14)) => new THREE.SphereGeometry(r, less(n), Math.round(less(n) * .65)).translate(x, y, z);
export const lathe = (pts, n = N(36, 20)) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export const ring = (r, t, n = N(36, 20)) => new THREE.TorusGeometry(r, t, N(10, 6), n);
export const bar = (a, b, r, n = 8) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r, r, l, far ? 4 : n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x + (b[0] - a[0]) / 2, A.y + (b[1] - a[1]) / 2, A.z + (b[2] - a[2]) / 2); };
/** A flat shape that can be seen from both sides. */
export const both = g => { const a = bare(g), b = a.clone(), p = b.attributes.position, n = b.attributes.normal; for (let i = 0; i < p.count; i += 3) { const t = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...t); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return mergeGeometries([a, b]); };
export const put = (b, g, x, y, d, ry = 0, s = 1, mat = MAT.toy) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y, -d); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; b.g.add(m); return m; };
/** Tells the big wheels that these obstacles are all one model. */
export const whole = (m, ...all) => { for (const o of all) o.whole = { m, all }; };
/** A wooden post, standing. */
export const post = (b, x, y0, y1, d, r = .17, c = 0x8a5c34) => put(b, J([[cyl(r, r * 1.1, y1 - y0, 0, (y0 + y1) / 2, 0, 12), c]]), x, 0, d, 0, 1, MAT.toyS);
/** Collects models for one stretch of scenery and joins them, so that a whole stretch is a handful of draws. */
export class Pile {
  constructor() { this.m = new Map(); }
  add(g, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, mat = MAT.toyS) { if (!this.m.has(mat)) this.m.set(mat, []); const k = mat.isMeshBasicMaterial ? 1 : rr(.86, 1.08), M = mtx(x, y, z, s, ry, rx, rz), at = g => { const q = g.clone().applyMatrix4(M), c = q.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] *= k; return q; }, q = at(g); this.m.get(mat).push([q, g.userData.far ? at(g.userData.far) : q]); }
  into(g, cast = !SLIM) { for (const [mat, l] of this.m) { const two = l.some(([a, b]) => a !== b); for (const i of two ? [0, 1] : [0]) { const o = new THREE.Mesh(mergeGeometries(l.map(p => p[i])), mat); o.castShadow = cast && !mat.isMeshBasicMaterial; if (mat.transparent) o.renderOrder = 1; o.receiveShadow = true; g.add(two ? lod(i ? 'lo' : 'hi', o) : o); } } return g; }
}
/** Scenery made of three different stretches that take turns for ever. */
export class Land {
  build() { const P = [0, 1, 2].map(i => this.chunk(i)); this.items = []; for (let i = 0; i < COUNT; i++) { const c = P[i % 3].clone(); c.userData.i = i - 3; this.items.push(c); this.root.add(c); } }
  reset() { this.items.forEach((c, i) => c.userData.i = i - 3); }
  update(d) { for (const c of this.items) { while ((c.userData.i + 1) * LEN < d - 66) c.userData.i += COUNT; c.position.z = -c.userData.i * LEN; detail(c, d); } this.move?.(d); }
}
export function farTrees(root, tones) { const g = new THREE.Group(); [[.0, 24, 118], [.37, 15, 96]].forEach(([o, h, z], i) => { const m = TEX.trees.clone(); m.offset.x = o; m.repeat.set(1.76 + i * 1.05, 1); m.wrapT = THREE.ClampToEdgeWrapping; m.needsUpdate = true; const q = new THREE.Mesh(new THREE.PlaneGeometry(150, h), new THREE.MeshBasicMaterial({ map: m, color: new THREE.Color(...tones[i]), fog: false, transparent: true, alphaTest: .05, depthWrite: false })); q.position.set(0, h / 2 - 3, -z); q.renderOrder = -5 + i; g.add(q); }); root.add(g); return g; }
let ready = false;
export function landMaterials() {
  if (ready) return; ready = true; const S = o => patch(new THREE.MeshStandardMaterial({ roughness: .95, ...o }));
  MAT.sand = S({ map: TEX.sand, normalMap: TEX.sand_n, normalScale: new THREE.Vector2(.9, .9), vertexColors: true, color: new THREE.Color(1.22, 1.2, 1.16) }); patch(MAT.sand, { det: 5.3, dk: .5 });
  MAT.earth = S({ map: TEX.soil, normalMap: TEX.soil_n, normalScale: new THREE.Vector2(.75, .75), vertexColors: true, color: new THREE.Color(3.1, 2.7, 2.25) }); patch(MAT.earth, { det: 3.7, dk: .5 });
  MAT.view = new THREE.MeshBasicMaterial({ map: TEX.backdrop, fog: false });
  MAT.cloth = S({ map: sheet(256, 256, (g, W) => { g.fillStyle = '#f6efe2'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(196,40,38,.52)'; for (const k of [0, 128]) { g.fillRect(k, 0, 64, W); g.fillRect(0, k, W, 64); } g.fillStyle = 'rgba(255,255,255,.10)'; for (let i = 0; i < W; i += 4) { g.fillRect(i, 0, 1, W); g.fillRect(0, i, W, 1); } }, true) });
  MAT.tiles = S({ roughness: .3, map: sheet(512, 512, (g, W) => { g.fillStyle = '#b9c3bd'; g.fillRect(0, 0, W, W); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const q = (i * 3 + j * 5) % 7; g.fillStyle = q === 2 ? '#7fb4a6' : q === 5 ? '#f0cf8e' : ['#f4f1e8', '#eeeae0', '#f8f5ee'][q % 3]; g.fillRect(i * 128 + 4, j * 128 + 4, 120, 120); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i * 128 + 8, j * 128 + 8, 112, 10); } }, true) });
}
/** One palm frond along +z: a rib with narrow leaflets hanging from both sides. */
const tri3 = L => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.computeVertexNormals(); return g; };
export function frond(l, drop, c, n = N(17, 9)) {
  const P = [], rib = t => [0, Math.sin(t * 1.75) * l * .30 - t * t * drop, t * l * (1 - .10 * t * t)]; for (let i = 0; i < n; i++) { const t = (i + .6) / n, a = rib(t - .5 / n), e = rib(t + .5 / n), m = rib(t), L = l * .27 * Math.sin(Math.min(1, t * .86 + .16) * PI) ** .7, z = L * (.35 + t * .5), y = L * (.38 + .25 * ((i * 7) % 5) / 5); for (const s of [-1, 1]) { const tip = [s * L, m[1] - y, m[2] + z], mid = [s * L * .5, m[1] + L * .06, m[2] + z * .5 + l * .018], mi2 = [s * L * .5, m[1] + L * .02, m[2] + z * .5 - l * .022]; P.push(...(s > 0 ? [a, e, mid, a, mid, mi2, mi2, mid, tip] : [e, a, mid, mid, a, mi2, mid, mi2, tip]).flat()); } }
  const g = both(tri3(P)); return J([[g, (x, y, z) => c, LEAFY]]);
}
/** A coconut palm: bent, ringed trunk, fronds of every age, nuts. */
export function palm(h = 8.6, lean = 1.6) {
  const at = t => [lean * t * t, h * t], T = new THREE.CylinderGeometry(.17, .30, h, N(12, 8), N(26, 13)).translate(0, h / 2, 0), p = T.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / h, k = 1 + .09 * Math.abs(((y * 2.6) % 1) - .5) + .55 * Math.max(0, 1 - y / .7); p.setX(i, p.getX(i) * k + lean * t * t); p.setZ(i, p.getZ(i) * k); } T.computeVertexNormals();
  const [X, Y] = at(1), L = [[T, (x, y) => (y * 2.6) % 1 < .16 ? 0x4d3b2b : (y * 1.3) % 1 < .5 ? 0x8b7358 : 0x7c654c, FIBRE], [ball(.36, X, Y + .05, 0, 10), 0x6d5a34, FIBRE]], n = N(17, 12);
  for (let i = 0; i < n; i++) { const a = i * 2.4, k = i / n, old = i === 0; L.push([frond(3.7 + (i % 3) * .35, old ? 3.4 : 2.9 - k * 2.2, old ? 0x9a7b3e : [0x3c7a2c, 0x4b8f33, 0x5aa03a, 0x7db548][Math.min(3, Math.floor(k * 4))]).rotateX(old ? .25 : -k * .95).rotateY(a).translate(X, Y + .1, 0), null]); }
  for (let i = 0; i < 6; i++) L.push([ball(.25, X + Math.cos(i * 1.05) * .38, Y - .28 - (i % 2) * .16, Math.sin(i * 1.05) * .38, 10).scale(1, 1, 1), i % 3 ? 0x7d9a35 : 0x9a7236, FRUIT]); return J(L);
}
/** A banana plant: stout sheathed stem, broad leaves split by the wind. */
export function banana() {
  const leaf = (l, w, drop, c) => { const P = [], n = N(13, 7), W = t => w * Math.sin(Math.min(1, t * .96 + .06) * PI) ** .55, Y = t => Math.sin(t * 2) * l * .36 - t * t * drop, S = [Y, W]; for (let i = 0; i < n; i++) { const a = i / n, e = (i + 1) / n; for (const s of [-1, 1]) { const cut = (i * 5 + s) % 3 === 0 ? .035 : 0, A = [0, Y(a), a * l], E = [0, Y(e), e * l], B = [s * W(a), Y(a) - W(a) * .28, (a + .05) * l], C = [s * W(e), Y(e) - W(e) * .28 - cut * 4, (e + .05 - cut) * l]; P.push(...(s > 0 ? [A, E, B, B, E, C] : [E, A, B, E, B, C]).flat()); } } return J([[both(tri3(P)), c, LEAFY], [bar([0, 0, 0], [0, Y(.45), .45 * l], .045, 5), 0x9fb868, LEAFY]]); };
  return J([[cyl(.20, .34, 3.3, 0, 1.65, 0, 12), 0x8c9a52, FIBRE], [cyl(.27, .37, 1.4, 0, .7, 0, 12), 0x86683f, FIBRE], ...Array.from({ length: 9 }, (_, i) => [leaf(3.3 + (i % 3) * .5, .52, 1.0 + (i % 3) * .9, i === 0 ? 0xa58a45 : [0x4c8f2f, 0x5fa338, 0x74b345][i % 3]).rotateX(i > 6 ? -.7 : 0).rotateY(i * 2.4).translate(0, 3.15, 0), null])]);
}
// ------------------------------------------------------------ road pieces
/** A bank of earth or sand with two wheel ruts, sloping down at both sides. */
export function bed(b, { d0 = b.d, len, cx = b.x, hw = 3.6, y = b.y, mat = 'sand', kind = 'sand', rut = .07 }) {
  const uv = mat === 'earth' ? 3.4 : 5, shade = (u, hw, h, rut, X, d) => { const n = noise(X + u, 7, d * .4) * .10, k = Math.abs(h + rut) < .001 && rut ? .70 : Math.abs(u) > hw ? .84 : 1; return mat === 'earth' ? [k + n, (k + n) * (Math.abs(u) > hw ? 1.04 : 1), (k + n) * .98] : [k + n * .6, k + n * .6, k + n * .55]; };
  cx = f(cx); const d1 = d0 + len, drop = y - b.fy + .3, U = [[-hw - 2.8, -drop], [-hw - 1.3, -drop * .55], [-hw - .35, -.14], [-hw * .8, .03], [-1.1, .01], [-.66, 0], [-.43, -rut], [-.2, 0], [0, 0], [.2, 0], [.43, -rut], [.66, 0], [1.1, .01], [hw * .8, .03], [hw + .35, -.14], [hw + 1.3, -drop * .55], [hw + 2.8, -drop]];
  b.later(() => {
    const n = Math.ceil(len / (SLIM ? 1.7 : .9)), W = U.length, P = [], T = [], I = [], C = []; for (let i = 0; i <= n; i++) { const d = d0 + len * i / n, X = cx(d), e = i === 0 || i === n ? 0 : 1; U.forEach(([u, h], j) => { const side = Math.abs(u) > hw, x = X + u + (side ? noise(d * .5, j, 2) * .45 * e : 0); C.push(...shade(u, hw, h, rut, X, d)); P.push(x, y + h + noise(x * 1.4, 4, d * .8) * (side ? .16 : .014) - (side ? 0 : .012), -d); T.push(x / uv, d / uv); }); }
    for (let i = 0; i < n; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); b.mesh(g, MAT[mat], false);
  });
  b.surf(d0, d1, cx, hw + .2, y, kind, 1.4);
}
/** Things to steer round, left and right in turn. `make(x, d, i, side)` puts each one down. */
export function weave(b, L, at, make, { off = 1.75, lane = 1.35, r = .8, h = 1.6, s = pick([-1, 1]) } = {}) {
  const D = b.d, x = b.x; b.L([D + 4, x]); at.forEach((q, i) => { const k = i % 2 ? -s : s, X = x + k * off, d = D + q, o = make(X, d, i, k); if (o !== false) b.ob({ x: X, d, r, y0: b.y, y1: b.y + h, ...o }); b.L([d - 4.5, x - k * lane], [d + 3, x - k * lane]); b.coins(3, d - 3, d + 2, x - k * lane); }); b.L([D + L, x]); b.d = D + L; return s;
}
/** Something that crosses the road and is out of the way when the car keeps to the lane behind it. */
export function across(b, m, d, x0, x1, { r = .8, h = 1.5, turn, y = b.y } = {}) { m.position.set(x0, y, -d); return b.ob({ x: x0, d, r, y0: y, y1: y + h, upd: (o, car, t) => { const k = smooth(clamp((d - car.d - 3) / 30, 0, 1)), X = lerp(x1, x0, k); o.x = X; m.position.x = X; turn?.(m, X - x0, t, 1 - k); } }); }
/** A ramp, a gap and a new stretch of road. `land(d0, len, y)` builds the far side. */
export function leap(b, near, land, { h = .95, drop = .25, tail = 20 } = {}) {
  const x = b.x, D = b.d, y = b.y - drop; near(D, 23.2); const R = b.ramp({ d: D + 18.6, len: 4.4, h }), F = b.air(R.slope, R.y1 - y), g = R.d1 + F * .56, len = F * .5 + tail; land(g, len, y);
  b.L([D + 4, x], [g + len, x]); b.coins(4, R.d1 + F * .2, R.d1 + F * .85, x, d => { const q = (d - R.d1) / b.v; return R.y1 + b.v * R.slope * q - 23 * q * q / 2 + .45; }); b.y = y; b.d = g + len;
}
/** Road pieces make sure their models exist: the road into a world is built before its scenery. */
export function needs(W, ready) { for (const [k, f] of Object.entries(W)) W[k] = b => { ready(); f(b); }; }
