// What the kitchen, the village fair and the beach share: painted models, scenery that repeats, and road pieces made of simple parts.
import { THREE, MAT, TEX, QUALITY, rnd, rr, pick, clamp, lerp, smooth, patch } from './core.js';
import { mtx, noise, mergeGeometries, f } from './props.js';
import { paintG, sheet, rbox, TOY } from './playroom.js';
import { envFrom, L as light, sky } from './scenery.js';
export { paintG, sheet, rbox, TOY, envFrom, light, sky, mtx, noise, mergeGeometries };
export const PI = Math.PI, LEN = 26, COUNT = 10, SLIM = QUALITY.slim, N = (a, b) => SLIM ? b : a;
const bare = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; };
/** Joins [shape, colour] pairs into one model. A colour may be a function of the place on the shape. */
export const J = list => { const g = mergeGeometries(list.map(([q, c]) => { q = bare(q); if (typeof c !== 'function') return c == null ? q.attributes.color ? q : paintG(q, 0xffffff) : paintG(q, c); const p = q.attributes.position, a = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.set(c(p.getX(i), p.getY(i), p.getZ(i))); k.toArray(a, i * 3); } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; })); g.userData.keep = true; return g; };
export const box = (w, h, d, x = 0, y = 0, z = 0, r = .05) => (r ? rbox(w, h, d, r, 1) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z);
export const cyl = (a, b, h, x = 0, y = 0, z = 0, n = N(28, 14), open) => new THREE.CylinderGeometry(a, b, h, n, 1, !!open).translate(x, y, z);
export const ball = (r, x = 0, y = 0, z = 0, n = N(24, 14)) => new THREE.SphereGeometry(r, n, Math.round(n * .65)).translate(x, y, z);
export const lathe = (pts, n = N(36, 20)) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export const ring = (r, t, n = N(36, 20)) => new THREE.TorusGeometry(r, t, N(10, 6), n);
export const bar = (a, b, r, n = 8) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r, r, l, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x + (b[0] - a[0]) / 2, A.y + (b[1] - a[1]) / 2, A.z + (b[2] - a[2]) / 2); };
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
  add(g, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, mat = MAT.toyS) { if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g.clone().applyMatrix4(mtx(x, y, z, s, ry, rx, rz))); }
  into(g, cast = !SLIM) { for (const [mat, l] of this.m) { const o = new THREE.Mesh(mergeGeometries(l), mat); o.castShadow = cast && mat !== MAT.lampG; o.receiveShadow = true; g.add(o); } return g; }
}
/** Scenery made of three different stretches that take turns for ever. */
export class Land {
  build() { const P = [0, 1, 2].map(i => this.chunk(i)); this.items = []; for (let i = 0; i < COUNT; i++) { const c = P[i % 3].clone(); c.userData.i = i - 3; this.items.push(c); this.root.add(c); } }
  reset() { this.items.forEach((c, i) => c.userData.i = i - 3); }
  update(d) { for (const c of this.items) { while ((c.userData.i + 1) * LEN < d - 66) c.userData.i += COUNT; c.position.z = -c.userData.i * LEN; } this.move?.(d); }
}
export function farTrees(root, tones) { const g = new THREE.Group(); [[.0, 24, 118], [.37, 15, 96]].forEach(([o, h, z], i) => { const m = TEX.trees.clone(); m.offset.x = o; m.repeat.set(1.76 + i * 1.05, 1); m.wrapT = THREE.ClampToEdgeWrapping; m.needsUpdate = true; const q = new THREE.Mesh(new THREE.PlaneGeometry(150, h), new THREE.MeshBasicMaterial({ map: m, color: new THREE.Color(...tones[i]), fog: false, transparent: true, alphaTest: .05, depthWrite: false })); q.position.set(0, h / 2 - 3, -z); q.renderOrder = -5 + i; g.add(q); }); root.add(g); return g; }
let ready = false;
export function landMaterials() {
  if (ready) return; ready = true; const S = o => patch(new THREE.MeshStandardMaterial({ roughness: .95, ...o }));
  const sand = sheet(512, 512, (g, W, H) => { g.fillStyle = '#e3c795'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { g.fillStyle = ['rgba(255,240,205,.5)', 'rgba(160,120,70,.35)', 'rgba(120,86,50,.3)', 'rgba(255,255,245,.6)'][i % 4]; const s = Math.random() * 1.8 + .5; g.fillRect(Math.random() * W, Math.random() * H, s, s); } }, true);
  MAT.sand = S({ map: sand, normalMap: TEX.soil_n, normalScale: new THREE.Vector2(.45, .45) }); MAT.earth = S({ map: TEX.soil, normalMap: TEX.soil_n, normalScale: new THREE.Vector2(.8, .8), color: new THREE.Color(3.3, 2.75, 2.3) });
  MAT.cloth = S({ map: sheet(256, 256, (g, W) => { g.fillStyle = '#f6efe2'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(196,40,38,.52)'; for (const k of [0, 128]) { g.fillRect(k, 0, 64, W); g.fillRect(0, k, W, 64); } g.fillStyle = 'rgba(255,255,255,.10)'; for (let i = 0; i < W; i += 4) { g.fillRect(i, 0, 1, W); g.fillRect(0, i, W, 1); } }, true) });
  MAT.tiles = S({ roughness: .3, map: sheet(512, 512, (g, W) => { g.fillStyle = '#b9c3bd'; g.fillRect(0, 0, W, W); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const q = (i * 3 + j * 5) % 7; g.fillStyle = q === 2 ? '#7fb4a6' : q === 5 ? '#f0cf8e' : ['#f4f1e8', '#eeeae0', '#f8f5ee'][q % 3]; g.fillRect(i * 128 + 4, j * 128 + 4, 120, 120); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i * 128 + 8, j * 128 + 8, 112, 10); } }, true) });
}
// ------------------------------------------------------------ road pieces
/** A bank of earth or sand with two wheel ruts, sloping down at both sides. */
export function bed(b, { d0 = b.d, len, cx = b.x, hw = 3.6, y = b.y, mat = 'sand', kind = 'sand', rut = .07 }) {
  cx = f(cx); const d1 = d0 + len, drop = y - b.fy + .3, U = [[-hw - 2.8, -drop], [-hw - 1.3, -drop * .55], [-hw - .35, -.14], [-hw * .8, .03], [-1.1, .01], [-.66, 0], [-.43, -rut], [-.2, 0], [0, 0], [.2, 0], [.43, -rut], [.66, 0], [1.1, .01], [hw * .8, .03], [hw + .35, -.14], [hw + 1.3, -drop * .55], [hw + 2.8, -drop]];
  b.later(() => {
    const n = Math.ceil(len / (SLIM ? 1.7 : .9)), W = U.length, P = [], T = [], I = [], C = []; for (let i = 0; i <= n; i++) { const d = d0 + len * i / n, X = cx(d), e = i === 0 || i === n ? 0 : 1; U.forEach(([u, h], j) => { const side = Math.abs(u) > hw, x = X + u + (side ? noise(d * .5, j, 2) * .45 * e : 0); P.push(x, y + h + noise(x * 1.4, 4, d * .8) * (side ? .16 : .014) - (side ? 0 : .012), -d); T.push(x / 5, d / 5); }); }
    for (let i = 0; i < n; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); b.mesh(g, MAT[mat], false);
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
