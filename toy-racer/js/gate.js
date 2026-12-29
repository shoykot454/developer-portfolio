// The play tunnel between two worlds. Every course ends half way through one and the next course begins half way through
// the same one, so the change of world happens inside it, out of sight, while the car keeps running.
import { THREE, MAT, patch, clamp, lerp, smooth, QUALITY } from './core.js';
import { mergeGeometries } from './props.js';
const PI = Math.PI;
export const HALF = 20, R = 2.75, FLOOR = .80; // half its length, its radius, and how far the flat floor lies above its lowest point
const BAND = [0xff3b30, 0xff9a1f, 0xffd21f, 0x35c759, 0x1fa2ff, 0x9a5cff];
let geo;
function build() {
  if (geo) return; const pos = [], col = [], idx = [], N = QUALITY.slim ? 28 : 48, S = 2.5, sub = QUALITY.slim ? 6 : 10, n = HALF * 2 / S * sub, c = new THREE.Color(), k = new THREE.Color();
  const sheet = (off, flip, lit) => { const o = pos.length / 3; for (let j = 0; j <= n; j++) { const d = j / n * HALF * 2, t = j / sub % 1, rad = R + off + .13 * Math.sin(t * PI), b = Math.min(HALF * 2 / S - 1, Math.floor(j / sub)); c.set(BAND[b % BAND.length]);
    for (let i = 0; i <= N; i++) { const a = (i / N * 2 - 1) * PI, x = Math.sin(a) * rad, y = R - Math.cos(a) * rad, fl = off < 0 ? 0 : y < FLOOR; pos.push(x, lit && y < FLOOR - .1 ? FLOOR - .1 : y, -d); const top = .5 - .5 * Math.cos(a), seam = Math.min(1, (.5 - Math.abs(t - .5)) * 5), f = lit ? lerp(.50, 1.28, top) * lerp(.55, 1, smooth(seam)) : lerp(.35, 1, top) * lerp(.6, 1, smooth(seam)); k.copy(c).lerp(WHITE, .16 * top * seam).multiplyScalar(f); col.push(k.r, k.g, k.b); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < N; i++) { const p = o + j * (N + 1) + i, q = p + N + 1; flip ? idx.push(p, q, p + 1, q, q + 1, p + 1) : idx.push(p, p + 1, q, q, p + 1, q + 1); } };
  const WHITE = new THREE.Color(0xffffff); sheet(0, false, true); sheet(.05, true, false);
  const tube = new THREE.BufferGeometry(); tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tube.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tube.setIndex(idx);
  const paint = (g, h, f = 1) => { g = g.index ? g.toNonIndexed() : g; const q = new THREE.Color(h).multiplyScalar(f), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) q.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const ribs = []; for (let d = 0; d <= HALF * 2; d += S) ribs.push(paint(new THREE.TorusGeometry(R - .01, .045, 6, N).translate(0, R, -d), 0xffffff, .82));
  // soft foam tiles on the floor, and a striped hoop at each mouth
  const tiles = [], w = Math.sqrt(R * R - (R - FLOOR) ** 2) + .1, T = 2.5; for (let j = 0; j < HALF * 2 / T; j++) for (let i = 0; i < 3; i++) { const a = -w + i * 2 * w / 3, g = new THREE.BoxGeometry(2 * w / 3 - .025, .06, T - .025).translate(a + w / 3, FLOOR - .03, -(j + .5) * T); tiles.push(paint(g, (i + j) % 2 ? 0x2d6fd0 : 0x3d86ea, 1)); } tiles.push(paint(new THREE.BoxGeometry(w * 2, .04, HALF * 2).translate(0, FLOOR - .055, -HALF), 0x123a78));
  const hoop = []; for (const d of [0, HALF * 2]) for (let i = 0; i < 20; i++) { const g = new THREE.TorusGeometry(R + .16, .26, QUALITY.slim ? 8 : 14, 6, PI / 10).rotateZ(i * PI / 10).translate(0, R, -d); hoop.push(paint(g, i % 2 ? 0xffffff : 0xe8262c)); }
  geo = { tube, ribs: mergeGeometries(ribs), tiles: mergeGeometries(tiles), hoop: mergeGeometries(hoop), veil: new THREE.CircleGeometry(R + .1, 48), halo: new THREE.CircleGeometry(R * 1.02, 48) }; for (const g of Object.values(geo)) g.userData.keep = true;
  MAT.gateTube = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); MAT.gateRib = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, color: 0xd8d8d8 });
  MAT.gateMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .5 })); MAT.gateHoop = patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .8, clearcoatRoughness: .1 }));
}
/** Puts a tunnel with its middle at road distance `mid`. `into` is true for the half that ends a course. */
export function gate(b, mid, into) {
  build(); const x = b.x, y = b.y, d0 = mid - HALF, d1 = mid + HALF, at = m => { m.position.set(x, y - FLOOR + .012, -d0); b.g.add(m); return m; };
  at(new THREE.Mesh(geo.tube, MAT.gateTube)); at(new THREE.Mesh(geo.ribs, MAT.gateRib)); const f = at(new THREE.Mesh(geo.tiles, MAT.gateMat)); f.receiveShadow = true; const h = at(new THREE.Mesh(geo.hoop, MAT.gateHoop)); h.castShadow = h.receiveShadow = true;
  const veil = new THREE.Mesh(geo.veil, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, depthWrite: false })); veil.position.set(x, y - FLOOR + R, -d1 + .02); veil.renderOrder = 8; b.g.add(veil);
  // daylight that spills in along the walls near the far mouth
  const halo = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(geo.halo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y - FLOOR + R, -d1 + 1.2 + i * 1.8); m.renderOrder = 9; b.g.add(m); return m; });
  for (const d of [d0 + .3, d0 + 8, d0 + 16, d0 + 24, d0 + 32, d1 - .3]) for (const s of [-1, 1]) b.post(x + s * 2.1, y - .45, d);
  b.surf(d0 - .1, d1 + .1, x, 2.2, y + .012, 'mat', .3); b.t.gates.push({ d0, d1, mid, x, into, veil, halo });
}
/** How far inside a tunnel the car is, 0..1, and the light at its far end. */
export function gateState(t, d, glow) {
  let k = 0; for (const g of t.gates) {
    const q = g.d1 - d; if (g.into) k = Math.max(k, smooth((d - g.d0 - 1) / 13)); else if (d < g.d1 + 2) k = Math.max(k, smooth((q + 1) / 13));
    const o = g.into ? 1 : smooth((q - 3.5) / 13); g.veil.visible = o > .01 && q > -3; g.veil.material.opacity = o; g.veil.material.color.set(glow).multiplyScalar(1.12); for (const [i, h] of g.halo.entries()) { h.visible = g.veil.visible && q - 1.2 - i * 1.8 > .6; h.material.opacity = o * (.20 - i * .042); h.material.color.set(glow); }
  } return clamp(k, 0, 1);
}
/** Keeps the car on the floor of the tunnel; a funnel in front of the mouth leads it in. */
export function gateHold(t, C) { for (const g of t.gates) if (C.d > g.d0 - 9 && C.d < g.d1) { const lim = lerp(1.5, 2.6, clamp((g.d0 - 1.5 - C.d) / 7, 0, 1)), q = C.x - g.x; if (Math.abs(q) > lim) { C.x = g.x + Math.sign(q) * lim; if (C.vx * q > 0) C.vx *= -.1; return true; } } return false; }
