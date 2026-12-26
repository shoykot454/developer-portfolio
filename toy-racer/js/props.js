// Geometry library: planks, rocks, tomatoes, pots, plants ...
import { THREE, MAT, QUALITY, rnd, rr, pick, lerp, smooth, clamp } from './core.js';
import { mergeGeometries, mergeVertices } from '../lib/BufferGeometryUtils.js';
export { mergeGeometries };
const PI = Math.PI, V3 = THREE.Vector3;
export const f = v => typeof v === 'function' ? v : () => v;

const vn = (x, y, z) => { // smooth value noise, -1..1
  const h = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z), L = lerp;
  return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), u), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
};
export const noise = (x, y = 0, z = 0) => vn(x, y, z) * .65 + vn(x * 2.1 + 9, y * 2.1, z * 2.1) * .35;

/** A bevelled board that follows left(d), right(d), y(d,x) for d in [d0,d1]. */
export function plank({ l, r, y, d0, d1, th = .22, step = 60, tint = 1, bevel = .02, seed = rnd(), uvS = 4 }) {
  l = f(l); r = f(r); y = f(y); const n = Math.max(1, Math.ceil((d1 - d0) / step)), pos = [], uv = [], col = [], idx = [];
  const prof = [[0, -th, .45], [0, -bevel, .8], [0, -bevel, .9], [bevel, 0, .92], [bevel, 0, 1], [1 - 0, 0, 1], [1, 0, .92], [2, -bevel, .9], [2, -bevel, .8], [2, -th, .45], [2, -th, .35], [0, -th, .35]];
  const V = seed * 5.1, P = prof.length, slot = Math.floor(seed * 997) % 6, off = (seed * 31.7) % 1; // each board uses one of the six photographed planks
  const uu = (s, w) => { const k = Math.min(1, w / 1.7); return (slot + .05 + .9 * (off * (1 - k) + s * k)) / 6; };
  for (let i = 0; i <= n; i++) {
    const d = lerp(d0, d1, i / n), a = l(d), b = r(d); let acc = 0, px = a, py = -th;
    prof.forEach(([k, dy, c], j) => {
      const x = j === 3 || j === 4 ? a + bevel : j === 5 || j === 6 ? b - bevel : k === 0 ? a : b, yy = y(d, x) + dy; acc += Math.hypot(x - px, dy - py); px = x; py = dy;
      pos.push(x, yy, -d); uv.push(j >= 3 && j <= 6 ? uu((x - a) / (b - a), b - a) : uu(clamp(.5 + dy / 1.7, 0, 1), 1.7), V + d / 10); const cc = c * tint; col.push(cc, cc, cc);
      if (i < n && j < P - 1 && j % 2 === 0) { const p = i * P + j, q = p + P; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    });
  }
  for (const i of [0, n]) { // end caps show end grain
    const d = i ? d1 : d0, a = l(d), b = r(d), o = pos.length / 3; for (const [x, dy] of [[a, -th], [b, -th], [b, -.01], [a, -.01]]) { pos.push(x, y(d, x) + dy, -d); uv.push(uu(clamp(.5 + dy, 0, 1), 1.7), V + x / 10); const c = (dy < -.05 ? .5 : .85) * tint; col.push(c, c, c); }
    i ? idx.push(o, o + 2, o + 1, o, o + 3, o + 2) : idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Straight timber between two points. */
export function beam(a, b, w, h, tint = 1) {
  a = new V3(...a); b = new V3(...b); const L = a.distanceTo(b), g = plank({ l: -w / 2, r: w / 2, y: h / 2, d0: 0, d1: L, th: h, tint, bevel: .025 }), o = new THREE.Object3D(); o.position.copy(a);
  const dir = b.clone().sub(a).normalize(); o.up.set(0, Math.abs(dir.y) > .9 ? 0 : 1, Math.abs(dir.y) > .9 ? 1 : 0); o.lookAt(a.clone().sub(dir)); o.updateMatrix(); return g.applyMatrix4(o.matrix);
}
/** Lumpy soil surface. */
export function soil(l, r, y, d0, d1, amp = .11) {
  l = f(l); r = f(r); y = f(y); const nx = SLIM ? 18 : 26, nz = Math.ceil((d1 - d0) / (SLIM ? .62 : .42)), pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const d = lerp(d0, d1, j / nz), x = lerp(l(d), r(d), i / nx), e = Math.min(i, nx - i) / 3; pos.push(x, y(d, x) + noise(x * 1.25, 3, d * 1.25) * amp - .02 + (e < 1 ? -.06 * (1 - e) : 0), -d); uv.push(x / 4.6, d / 4.6); if (i < nx && j < nz) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Open pipe or gutter. a0..a1 is the arc covered, measured from straight down. */
export function pipe({ cx, y, r, d0, d1, a0 = -PI, a1 = PI, th = .16, step = 1.5, uvS = 4 }) {
  cx = f(cx); y = f(y); r = f(r); const nz = Math.max(1, Math.ceil((d1 - d0) / step)), na = 40, gs = [];
  const sheet = (off, flip) => { const pos = [], uv = [], idx = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= na; i++) { const d = lerp(d0, d1, j / nz), a = lerp(a0, a1, i / na), R = r(d) + off; pos.push(cx(d) + Math.sin(a) * R, y(d) + r(d) - Math.cos(a) * R, -d); uv.push(a * R / uvS, d / uvS); if (i < na && j < nz) { const p = j * (na + 1) + i, q = p + na + 1; flip ? idx.push(p, q, p + 1, q, q + 1, p + 1) : idx.push(p, p + 1, q, q, p + 1, q + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); gs.push(g); };
  sheet(0, false); sheet(th, true);
  const strip = (P) => { const pos = [], uv = [], idx = []; P.forEach(([a, b], i) => { pos.push(...a, ...b); uv.push(i * .1, 0, i * .1, .05); if (i < P.length - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); gs.push(g); };
  const at = (d, a, o) => [cx(d) + Math.sin(a) * (r(d) + o), y(d) + r(d) - Math.cos(a) * (r(d) + o), -d];
  for (const d of [d0, d1]) strip(Array.from({ length: na + 1 }, (_, i) => { const a = lerp(a0, a1, i / na); return [at(d, a, 0), at(d, a, th)]; }));
  if (a1 - a0 < 6.2) for (const a of [a0, a1]) strip(Array.from({ length: nz + 1 }, (_, j) => { const d = lerp(d0, d1, j / nz); return [at(d, a, 0), at(d, a, th)]; }));
  return mergeGeometries(gs);
}
/** Rounded, chipped stone block. */
export function slab(x0, x1, y0, y1, d0, d1, rough = .09) {
  const w = x1 - x0, h = y1 - y0, l = d1 - d0, g = new THREE.BoxGeometry(w, h, l, clamp(Math.ceil(w * 2.2), 3, 30), clamp(Math.ceil(h * 3), 2, 12), clamp(Math.ceil(l * 2.2), 3, 44)), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal, col = [];
  const cX = (x0 + x1) / 2, cY = (y0 + y1) / 2, cZ = -(d0 + d1) / 2, R = Math.min(.22, w * .2, h * .3, l * .2);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = n.getX(i), ny = n.getY(i), W = [x + cX, y + cY, z + cZ];
    u.setXY(i, Math.abs(nx) > .5 ? W[2] / 4.5 : W[0] / 4.5, Math.abs(ny) > .5 ? W[2] / 4.5 : W[1] / 4.5);
    const q = new V3(clamp(x, -w / 2 + R, w / 2 - R), clamp(y, -h / 2 + R, h / 2 - R), clamp(z, -l / 2 + R, l / 2 - R)), o = new V3(x, y, z).sub(q); if (o.lengthSq() > 1e-6) o.setLength(R); q.add(o);
    const k = noise(W[0] * 1.3, W[1] * 1.3, W[2] * 1.3) * rough; const top = q.y > h / 2 - .02 ? .25 : 1; q.x += k; q.z += noise(W[2] * 1.3, W[0] * 1.3, 4) * rough; q.y += k * top - (top < 1 ? .01 : 0);
    p.setXYZ(i, q.x + cX, q.y + cY, q.z + cZ); const c = clamp(.6 + .4 * (q.y + h / 2) / h, .45, 1); col.push(c, c, c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export const G = {}, SLIM = QUALITY.slim;
const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const scaleUV = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); return g; };
function card(w, h, bend = .25, x = 0, seg = 4) { // foliage card: base at origin, bent back, normals tilted up for soft light
  const g = new THREE.PlaneGeometry(w, h, 2, seg).translate(x, h / 2, 0), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h, s = p.getX(i) / w; p.setZ(i, -bend * h * t * t + Math.abs(s) * bend * h * -.35); n.setXYZ(i, s * .8, .75, .55); } return g;
}
// ---- plants modelled leaf by leaf. Cells of the leaf sheet as [u, v, width, height], v from the bottom.
const LEAF = { tomato: [0, .5, .5, .5], tomato3: [.5, .5, .5, .5], cuke: [0, 0, .5, .5], basil: [.5, 0, .367, .5], blade: [.873, .004, .121, .49] };
function leaflet(cell, w, l, { bend = .7, cup = .3, wave = .05, nx = 4, ny = 6, seed = rnd() * 9 } = {}) {
  if (SLIM) { nx = 2; ny = Math.min(ny, 4); } // base at origin, grows along +Y, upper side +Z
  const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, u = g.attributes.uv, [a, b, c, d] = LEAF[cell]; const Y = [0], Z = [0]; for (let j = 1; j <= ny; j++) { const an = -bend * (j / ny) ** 1.3; Y.push(Y[j - 1] + Math.cos(an) / ny); Z.push(Z[j - 1] + Math.sin(an) / ny); }
  for (let i = 0; i < p.count; i++) { const s = p.getX(i) * 2, t = p.getY(i) + .5, j = Math.round(t * ny); u.setXY(i, a + (s * .5 + .5) * c, b + t * d); p.setXYZ(i, s * .5 * w * (1 - .12 * cup), Y[j] * l, Z[j] * l + (Math.abs(s) ** 1.4 * cup * .30 + wave * Math.sin(t * 10 + seed + (s > 0 ? 2 : 0)) * s * s) * w); }
  g.computeVertexNormals(); return g;
}
const lay = (g, pos, dir, up, roll = 0) => { const y = new V3(...dir).normalize(), z = new V3(...up); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize(); const x = y.clone().cross(z); return g.rotateY(roll).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(...pos)); };
const stalk = (pts, r0, r1, n = 8, k = 5) => { const c = new THREE.CatmullRomCurve3(pts.map(q => new V3(...q))), g = new THREE.TubeGeometry(c, n, 1, k), p = g.attributes.position, u = g.attributes.uv, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { const t = u.getX(i), q = c.getPointAt(Math.min(1, t)), r = lerp(r0, r1, t); p.setXYZ(i, q.x + m.getX(i) * r, q.y + m.getY(i) * r, q.z + m.getZ(i) * r); u.setXY(i, .247 + u.getY(i) * .006, .52 + t * .2); } return g; };
/** Soft light: lean the true leaf normals a little towards the sky. */
const soft = (g, k = .45) => { const n = g.attributes.normal, v = new V3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.z < 0) v.negate(); v.lerp(new V3(0, .8, .6), k).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
function sprig() { // compound tomato leaf: reaches out along +Z and droops
  const P = [[0, 0, 0], [.02, .12, .28], [-.02, .13, .58], [.01, -.03, .86]], c = new THREE.CatmullRomCurve3(P.map(q => new V3(...q))), L = [stalk(P, .017, .006, 9)];
  for (const [t, z] of [[.26, .17], [.42, .44], [.54, .15], [.68, .48], [.82, .30]]) for (const s of [-1, 1]) { const q = c.getPointAt(t), T = c.getTangentAt(t), l = z * rr(.88, 1.12), d = [s * rr(.8, 1.05), rr(-.35, .02) + T.y, .45 + T.z * .3], b = [q.x + s * .05, q.y, q.z + .02]; L.push(stalk([q.toArray(), b], .006, .005, 2, 4), lay(leaflet(rnd() < .5 ? 'tomato' : 'tomato3', l * 1.0, l, { bend: rr(.6, 1.2), cup: rr(.2, .6), nx: z < .2 ? 2 : 4, ny: z < .2 ? 3 : 6 }), b, d, [s * rr(-.1, .3), 1, .5])); }
  const e = c.getPointAt(1); L.push(lay(leaflet('tomato3', .56, .56, { bend: .8, cup: .4 }), e.toArray(), [rr(-.1, .1), -.55, .8], [0, .8, .6])); return soft(mergeGeometries(L));
}
function heartPlant() { // long-stalked cucumber leaves facing +Z
  const L = []; for (const [x, y, z, s] of [[-.27, .34, .10, .46], [.28, .42, .02, .48], [-.18, .70, .04, .46], [.22, .78, .10, .42], [0, .52, .24, .44], [.02, .93, -.05, .32]]) { L.push(stalk([[0, 0, 0], [x * .45, y * .75, z * .4], [x, y + .05, z]], .011, .006, 6, 4)); const g = leaflet('cuke', s, s, { bend: .5, cup: -.35, wave: .04, nx: 6, ny: 6 }).translate(0, -s * .31, 0); L.push(lay(g, [x, y + .05, z], [x * 1.1 + rr(-.1, .1), -.75, .35], [x * .5, .45, 1])); } return soft(mergeGeometries(L), .35);
}
function basil() {
  const L = [stalk([[0, 0, 0], [.02, .35, .01], [-.01, .78, 0]], .02, .009, 6, 6)]; [[.14, .36, .25], [.27, .44, .2], [.40, .46, .35], [.53, .42, .55], [.64, .32, .8], [.72, .22, 1.3]].forEach(([y, s, el], n) => { for (const q of [0, 1]) { const a = n * 1.4 + q * PI + rr(-.2, .2), d = [Math.cos(a), el, Math.sin(a)], b = [d[0] * .05, y + .02, d[2] * .05]; L.push(stalk([[0, y, 0], b], .008, .007, 1, 4), lay(leaflet('basil', s * .72, s, { bend: rr(.7, 1.2), cup: .55, wave: .025, nx: 4, ny: 5 }), b, d, [0, 1, 0])); } }); const g = mergeGeometries(L), n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g;
}
function blades() { // tuft of reed leaves, one unit tall
  const L = []; for (let k = 0; k < 11; k++) { const h = rr(.5, 1.02), a = rnd() * 6.28, lean = rr(.08, .42), droop = rr(.1, 1.0), w = rr(.020, .036), ny = SLIM ? 5 : 9, g = new THREE.PlaneGeometry(1, 1, 2, ny), p = g.attributes.position, u = g.attributes.uv, [U, V, c, d] = LEAF.blade, tw = rr(-1, 1); let y = 0, o = 0; const R = [[0, 0]]; for (let j = 1; j <= ny; j++) { const t = j / ny, an = lean * (.3 + t) + droop * Math.max(0, t - .45) ** 1.4 * 3.4; y += Math.cos(an) * h / ny; o += Math.sin(an) * h / ny; R.push([y, o]); }
    for (let i = 0; i < p.count; i++) { const s = p.getX(i) * 2, t = p.getY(i) + .5, [Y, O] = R[Math.round(t * ny)], W = w * Math.min(1, (1 - t) * 2.4 + .02) ** .8 * (.7 + .3 * Math.min(1, t * 3)), f = tw * t; u.setXY(i, U + (s * .5 + .5) * c, V + t * d); p.setXYZ(i, s * W * Math.cos(f), Y, O + s * W * Math.sin(f) - (s ? 0 : W * .4)); } L.push(g.rotateY(a).translate(Math.cos(a * 3) * .05, 0, Math.sin(a * 2) * .05)); } const g = mergeGeometries(L); g.computeVertexNormals(); return soft(g, .5);
}
const plant = (w, h, k = 2, b = .12) => { const gs = []; for (let i = 0; i < k; i++) gs.push(card(w, h, b).rotateY(i * PI / k + .3)); return mergeGeometries(gs); };
function rock(seed, detail = 5, flat = .75) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, uv = [], col = [], v = new V3();
  const cuts = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + seed, y = Math.sin(seed * 7 + i * 1.9); return [new V3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)), .72 + .2 * Math.abs(Math.sin(seed * 3 + i))]; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .85); } const k = 1 + noise(v.x * 1.7 + seed * 9, v.y * 1.7, v.z * 1.7) * .16 + noise(v.x * 6 + seed, v.y * 6, v.z * 6) * .035; v.multiplyScalar(k); v.y *= flat; p.setXYZ(i, v.x, v.y, v.z); uv.push((v.x + v.y * .5) * .5 + seed, (v.z - v.y * .5) * .5 + seed); const c = clamp(.86 + v.y * .4, .6, 1); col.push(c, c, c); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/** Water-worn stone or crumb of soil: a softly dented ball, r = 1. */
function pebble(seed, rough, a = 18, b = 11) { const g = new THREE.SphereGeometry(1, a, b), p = g.attributes.position, u = g.attributes.uv, v = new V3(), sx = 1 + .3 * noise(seed, 1, 5), sz = 1 + .3 * noise(3, seed, 1); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + noise(v.x * 1.3 + seed * 7, v.y * 1.3, v.z * 1.3) * .22 + noise(v.x * 4 + seed, v.y * 4, v.z * 4) * rough; p.setXYZ(i, v.x * k * sx, v.y * k * .74, v.z * k * sz); u.setXY(i, (v.x + v.y * .6) * .07 + seed * .13, (v.z - v.y * .6) * .07 + seed * .29); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g; }
function lettuce(nx = 22, ny = 13) { // loose-leaf head: upright leaves around a pale heart, rims gathered into frills, lowest ones lying open
  const gs = [];
  for (const [n, len, a0, curl, wide, b] of [[4, .95, 1.0, .8, 1.05, .74], [5, 1.12, .55, .75, 1.1, .92], [5, 1.18, .30, .5, 1.05, 1.06], [3, 1.08, .12, .3, .9, 1.16]]) for (let k = 0; k < n; k++) {
    const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, col = [], ph = rnd() * 9, L = len * rr(.84, 1.12), W = L * wide * rr(.9, 1.12), lean = a0 * rr(.85, 1.2), R = [[0, .05]], round = .55 - lean * .35;
    for (let j = 1; j <= ny; j++) { const t = j / ny, an = lean * (.55 + .5 * t) + curl * Math.max(0, t - .5) ** 1.5 * 3.2; R.push([R[j - 1][0] + Math.cos(an) * L / ny, R[j - 1][1] + Math.sin(an) * L / ny]); }
    for (let i = 0; i < p.count; i++) {
      const s = p.getX(i) * 2, t = p.getY(i) + .5, [Y, Z] = R[Math.round(t * ny)], A = Math.atan2(s * .5, t - .5), e = smooth((Math.hypot(s * .5, t - .5) - .16) / .32) * smooth((t - .12) / .3);
      const w = Math.sin(A * 6 + ph) * .55 + Math.sin(A * 11 + ph * 2.3) * .5 + Math.sin(A * 17 + ph * 4.1) * .28, ruf = w * .098 * e * L, puff = noise(s * 3 + ph, t * 5, ph) * .05 * L, th = s * W * .5;
      p.setXYZ(i, th * (1 - .10 * e) + Math.cos(A * 11 + ph) * .035 * e, Y + ruf * Math.sin(lean + .35), Z - th * th * round + ruf * .95 + puff); const c = b * (.22 + .95 * smooth(t * 1.1 + .12 * e)) * (1 + w * .30 * e); col.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); { const n = g.attributes.normal, v = new V3(), o = new V3(0, .55, .75); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.dot(o) < 0) v.negate(); v.lerp(o, .42).normalize(); n.setXYZ(i, v.x, v.y, v.z); } } g.rotateY(k / n * PI * 2 + a0 * 5 + rr(-.2, .2)); gs.push(g);
  } return mergeGeometries(gs);
}
function hand() { // gardener's fist round the can handle, forearm and rolled sleeve towards +x; the handle runs along x at the origin
  const S = [], C = (r, l, x, y, z, rx, ry, rz, sx = 1) => { const g = new THREE.CapsuleGeometry(r, l, 8, 18); g.scale(sx, 1, 1); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); S.push(g); };
  for (let i = 0; i < 4; i++) { const x = -.27 + i * .165, r = .088 - (i === 0 ? .010 : 0); C(r, .17, x, .13, .13, -.5, 0, 0); C(r * .96, .15, x, -.02, .19, .25, 0, 0); C(r * .9, .12, x, -.15, .10, 1.2, 0, 0); }
  C(.10, .24, -.24, .06, -.16, .5, 0, .5); C(.17, .36, .02, .17, -.05, 0, 0, PI / 2, 1.05); C(.155, .30, .30, .24, -.03, 0, 0, PI / 2 + .25); C(.15, .9, .85, .42, -.02, 0, 0, PI / 2 + .33);
  const A = mergeGeometries(S.map(g => g.toNonIndexed())), T = new THREE.CylinderGeometry(.21, .34, 2.6, 28, 14, true), p = T.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .05 * Math.sin(y * 9 + Math.sin(a * 2) * 1.5) + (y > 1.2 ? .10 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } T.rotateZ(PI / 2 + .33); T.translate(2.35, .94, -.02); T.computeVertexNormals(); return [A, T];
}
const flower = () => { const L = []; for (let i = 0; i < 5; i++) { const g = new THREE.PlaneGeometry(1, 1, 2, 3), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), t = p.getY(k) + .5; p.setXYZ(k, x * .38 * Math.sin(Math.min(1, t * .85 + .12) * PI), t * .5, .10 * t - t * t * .22 + x * x * .2); } L.push(g.rotateZ(i * PI * .4)); } const g = mergeGeometries(L); g.computeVertexNormals(); return g; };
function tomato(nx = 96, ny = 64) {
  const g = new THREE.SphereGeometry(1, nx, ny), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), e = Math.sqrt(x * x + z * z), lob = 1 + (.012 + .03 * Math.max(0, y)) * Math.cos(a * 5 + .4) * e + .012 * Math.cos(a * 3 + 1) * e; const dip = y > 0 ? .19 * Math.exp(-((e / .34) ** 2)) : .06 * Math.exp(-((e / .25) ** 2)); p.setXYZ(i, x * lob * 1.05, y * .88 - Math.sign(y) * dip, z * lob * 1.05); const t = Math.exp(-((e / .42) ** 2)) * (y > 0 ? 1 : 0); col.push(1, 1 + t * 5, 1 + t * 1.2); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= ny; j++) { const A = j * (nx + 1), B = A + nx, v = new V3().fromBufferAttribute(N, A).add(new V3().fromBufferAttribute(N, B)).normalize(); N.setXYZ(A, v.x, v.y, v.z); N.setXYZ(B, v.x, v.y, v.z); } return g;
}
function calyx(sx = 4, sy = 12) {
  const gs = []; for (let k = 0; k < 6; k++) { const g = new THREE.PlaneGeometry(.2, .62, sx, sy), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + .31) / .62, x = p.getX(i) * (Math.sin(Math.min(1, t + .12) * PI) ** .8 + .04) * 1.2; p.setXYZ(i, x, .72 + .11 * Math.sin(t * PI * 1.1) + (t > .45 ? (t - .45) ** 1.5 * (.55 + .5 * Math.sin(k * 2.7)) : 0) - Math.abs(x) * .5, t * .62); } g.rotateY(k * PI / 3 + rr(-.1, .1)); gs.push(g); }
  for (const g of gs) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .25 + (u.getX(i) - .5) * .11, .54 + u.getY(i) * .36); } const S = stalk([[0, .66, 0], [.01, .80, 0], [.03, .92, .02], [.10, 1.02, .05]], .058, .05, sx > 2 ? 10 : 3, sx > 2 ? 12 : 5); { const p = S.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .5 * Math.exp(-(((p.getY(i) - .90) / .03) ** 2)); p.setX(i, .02 + (p.getX(i) - .02) * k); p.setZ(i, p.getZ(i) * k); } } gs.push(S); const m = mergeGeometries(gs); m.computeVertexNormals(); return m;
}
export function buildGeometry() {
  const RS = [1, 2.3, 3.7, 5.2], q = SLIM; G.rocks = RS.map(s => rock(s, q ? 3 : 5)); G.rocksM = RS.map(s => rock(s, q ? 2 : 3)); G.rocksS = RS.map(s => rock(s, 1)); G.lettuce = q ? lettuce(14, 8) : lettuce(); G.pebble = [1, 2.3, 3.7, 5.2].map(s => pebble(s, .02, q ? 8 : 13, q ? 5 : 8)); G.clod = [1.4, 2.9, 4.1, 6.3].map(s => pebble(s, .16, q ? 7 : 11, q ? 5 : 7)); G.crumb = [1.9, 3.3, 5.7].map(s => pebble(s, .3, q ? 5 : 7, q ? 3 : 4)); G.flower = flower(); [G.hand, G.sleeve] = hand(); G.tomato = q ? tomato(40, 28) : tomato(); G.calyx = q ? calyx(2, 6) : calyx(); G.calyxS = calyx(1, 3);
  G.tomN = q ? tomato(16, 10) : tomato(24, 16); G.tomS = q ? tomato(9, 6) : tomato(12, 8); G.drop = q ? new THREE.SphereGeometry(1, 6, 4) : new THREE.SphereGeometry(1, 12, 8); 
  G.vine = card(1, 1.15, .3); G.strip = [0, 1].map(k => { const g = card(1, 2, .05, 0, 8), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * .5 + k * .5); return g; }); G.big = heartPlant(); G.sprout = basil(); G.sprigs = [0, 1, 2].map(sprig); G.blades = [0, 1].map(blades); G.litter = lay(leaflet('tomato', .5, .5, { bend: .5, cup: .5 }), [0, .03, 0], [0, .05, 1], [0, 1, 0]);
  { const H = new THREE.CylinderGeometry(.034, .034, .006, 14).translate(0, .003, 0), R = new THREE.TorusGeometry(.034, .004, 4, 14).rotateX(PI / 2).translate(0, .003, 0); G.screw = mergeGeometries([H, R]); G.slot = mergeGeometries([new THREE.BoxGeometry(.042, .002, .007), new THREE.BoxGeometry(.007, .002, .042)]).translate(0, .0068, 0); } G.dill = plant(1, 1); G.reed = card(.75, 1, .1, 0, 6); G.cup = card(1, 1, .1); G.clover = plant(1.1, .72, 2, .2); { const u = G.clover.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, .32 + u.getY(i) * .68); }
  G.pot = scaleUV(lathe([[0, 0], [.62, 0], [.66, .03], [.9, 1.42], [1.02, 1.42], [1.06, 1.46], [1.09, 1.92], [1.05, 1.97], [.96, 1.97], [.93, 1.9], [.9, 1.5]]), 2, 1); G.potSoil = scaleUV(lathe([[.93, 1.78], [.6, 1.9], [0, 1.98]].reverse().map(p => p)), 1, .4); G.potSoil = G.potSoil.toNonIndexed(); G.potSoil.computeVertexNormals();
  G.basket = scaleUV(mergeGeometries([lathe([[0, 0], [.55, 0], [.75, .2], [.95, .95], [.88, .95], [.85, .8]]), new THREE.TorusGeometry(.95, .06, 8, 40).rotateX(PI / 2).translate(0, .95, 0)]), 3, 1.2);
  G.cuke = new THREE.CapsuleGeometry(.2, 1.25, SLIM ? 4 : 8, SLIM ? 10 : 20); { const p = G.cuke.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - .12 * y) + y * y * .12); p.setZ(i, p.getZ(i) * (1 - .12 * y)); } G.cuke.computeVertexNormals(); }
  G.pepper = lathe([[0, -1], [.06, -.93], [.17, -.5], [.25, 0], [.28, .32], [.2, .45], [0, .4]].map(p => p), 20);
  { const q = []; const K = SLIM ? 7 : 14; for (let k = 0; k < K; k++) { const y = (k + .5) / K; q.push([.074, y - .010], [.092, y - .001], [.076, y + .004]); } G.pole = new THREE.LatheGeometry([[.078, 0], ...q, [.07, 1]].map(p => new THREE.Vector2(...p)), SLIM ? 6 : 9); } G.string = new THREE.CylinderGeometry(.012, .012, 1, 5).translate(0, .5, 0);
  { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? .13 : .27; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } G.star = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 5 }).center(); const k = new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .02, bevelSegments: 4 }).center().scale(.60, .60, 2.1); G.star = mergeGeometries([G.star, k]); }
  { const T = (p, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new V3(...q))), 36, r, 9); // watering can, spout towards -x
    G.can = mergeGeometries([lathe([[0, 0], [.95, 0], [1, .04], [1, .5], [1.035, .52], [1.035, .58], [1, .6], [1, 1.5], [1.035, 1.52], [1.035, 1.58], [.95, 1.68], [.5, 1.8], [.5, 1.9]]), T([[-.9, .3, 0], [-1.6, .8, 0], [-2.35, 1.75, 0]], .13), new THREE.CylinderGeometry(.42, .13, .42, 24).rotateZ(PI / 2 - .85).translate(-2.45, 1.88, 0), T([[.95, .4, 0], [1.6, .8, 0], [1.55, 1.8, 0], [.5, 2.6, 0], [-.4, 2.3, 0], [-.55, 1.75, 0]], .07)].map(g => g.index ? g.toNonIndexed() : g)); }
  { // toad
    const b = new THREE.SphereGeometry(1, 34, 24), p = b.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = -z; x *= 1.02 - .3 * smooth(t); y = y * .72 + smooth((t + .2)) * .3 * (y > 0 ? 1 : .6); const k = 1 + noise(x * 5, y * 5, z * 5) * .06; p.setXYZ(i, x * k, y * k + .62, z * 1.22 * k); } b.computeVertexNormals(); scaleUV(b, 2.4, 1.2);
    const S = (r, x, y, z, a = 1, c = 1, d = 1) => new THREE.SphereGeometry(r, 18, 12).scale(a, c, d).translate(x, y, z), L = [b];
    for (const s of [-1, 1]) L.push(S(.24, s * .46, 1.24, -.72), S(.5, s * .92, .42, .55, .75, .8, 1.35), S(.2, s * 1.12, .1, .0, 1.1, .5, 2.2), S(.19, s * .78, .42, -.72, .85, 2.0, .85), S(.2, s * .86, .08, -.95, 1.3, .4, 1.5)); G.toad = mergeGeometries(L); G.toadEye = mergeGeometries([-1, 1].map(s => S(.17, s * .56, 1.28, -.8))); }
}
const M4 = new THREE.Matrix4(), O = new THREE.Object3D();
export const mtx = (x, y, z, s = 1, ry = 0, rx = 0, rz = 0, sy) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz, 'YXZ'); O.scale.set(s, sy ?? s, s); O.updateMatrix(); return O.matrix.clone(); };
export function inst(geo, mat, list, { cast = false, receive = true, colors } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); if (colors) list.forEach((_, i) => m.setColorAt(i, colors[i])); m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); m.userData.inst = true; return m;
}
export const tint = (a, b) => { const v = rr(a, b); return new THREE.Color(v * rr(.86, 1.03), v, v * rr(.78, .98)); };
export function bigTomato(r) { const g = new THREE.Group(), a = new THREE.Mesh(G.tomato, MAT.tomato), c = new THREE.Mesh(G.calyx, MAT.sepal); a.castShadow = c.castShadow = a.receiveShadow = true; g.add(a, c); g.scale.setScalar(r); return g; }
