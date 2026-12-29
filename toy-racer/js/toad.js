// A toad with real limbs: one skinned mesh (a single draw), bent legs solved from where the feet are.
import { THREE, MAT, QUALITY, clamp, lerp, smooth, rr, rnd } from './core.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import DATA from './toad-mesh.js';
const V3 = THREE.Vector3, PI = Math.PI;
// bones: 0 body, then for each side thigh, shank, foot, upper arm, forearm, hand
const BONE = { body: 0, thigh: 1, shank: 2, foot: 3, arm: 4, hand: 5 }, WRIST = .43;
const HIP = [.50, .47, .56], SHO = [.50, .56, -.44], L1 = .74, L2 = .76, A1 = .42, A2 = .44;
let skin, eyes;

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
function part(name, side, set) {
  const [p, c, t] = set[name].map(bytes), P = Float32Array.from(new Int16Array(p), v => v / 12000), C = Uint16Array.from(new Uint8Array(c), v => (v / 255) ** 2.2 * 65535), T = [...new Uint16Array(t)], n = P.length / 3;
  const uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b0 = BONE[name] + (side > 0 && name !== 'body' ? 6 : 0), flat = name === 'foot' || name === 'hand';
  for (let i = 0; i < n; i++) {
    if (side < 0) P[i * 3] *= -1; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; uv[i * 2] = flat ? x * 1.6 : Math.atan2(x, y) * .35; uv[i * 2 + 1] = z * 1.6;
    if (name === 'body') { const Y = y - .6, Q = z * .62, r = Math.hypot(x, Q) || 1e-5, a = Math.atan2(r, Y) * 1.25 / r; uv[i * 2] = x * a; uv[i * 2 + 1] = Q * a; } // unrolled from the back, so nothing smears at the rump or snout
    const w = name === 'hand' ? smooth(clamp((z - WRIST + .06) / .12, 0, 1)) : 0; si[i * 4] = b0; si[i * 4 + 1] = b0 + (w ? 1 : 0); sw[i * 4] = 1 - w; sw[i * 4 + 1] = w;
  }
  if (side < 0) for (let i = 0; i < T.length; i += 3) [T[i], T[i + 1]] = [T[i + 1], T[i]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(T); g.computeVertexNormals(); return g;
}
function eyeball(s) { // gold iris with a level, dark pupil
  const g = new THREE.SphereGeometry(.150, QUALITY.slim ? 18 : 30, QUALITY.slim ? 14 : 24), p = g.attributes.position, c = new Float32Array(p.count * 3), out = new V3(s * .80, .20, -.56).normalize(), side = new V3().crossVectors(new V3(0, 1, 0), out).normalize(), v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const u = v.dot(side), w = v.y - out.y * .8, f = v.dot(out), pupil = f > 0 && Math.hypot(u / .52, w / .27) < 1, r = Math.hypot(u, w), k = pupil ? [.004, .004, .005] : r < .78 && f > 0 ? [.62 - r * .35, .33 - r * .22, .05] : [.05, .035, .015], q = pupil ? 1 : .75 + .25 * Math.sin(Math.atan2(w, u) * 23); c.set(k.map(x => x * q), i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.translate(s * .435, 1.215, -.90);
}
function build() {
  const set = DATA[QUALITY.slim ? 'lo' : 'hi'], L = [part('body', 1, set)]; for (const s of [-1, 1]) for (const n of ['thigh', 'shank', 'foot', 'arm', 'hand']) L.push(part(n, s, set));
  skin = mergeGeometries(L); eyes = mergeGeometries([eyeball(-1), eyeball(1)]);
}
const X = new V3(), Y = new V3(), Z = new V3(), M = new THREE.Matrix4(), K = new V3(), D = new V3(), P0 = new V3();
/** Point a bone's +z from a to b, keeping its top towards up. */
function aim(b, a, to, up) { b.position.copy(a); Z.subVectors(to, a).normalize(); X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X); b.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
/** Where the knee or elbow goes for a limb from a to b that bends towards pole. */
function joint(a, b, l1, l2, pole) { D.subVectors(b, a); let r = D.length(); const m = (l1 + l2) * .995; if (r > m) { b.copy(a).addScaledVector(D, m / r); D.subVectors(b, a); r = m; } D.divideScalar(r); const h = (l1 * l1 - l2 * l2 + r * r) / (2 * r), q = Math.sqrt(Math.max(0, l1 * l1 - h * h)); P0.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); return K.copy(a).addScaledVector(D, h).addScaledVector(P0, q).clone(); }
const mix = (a, b, k) => new V3(...a.map((v, i) => lerp(v, b[i], k))), UP = new V3(0, 1, 0);

export function makeToad() {
  if (!skin) build();
  const root = new THREE.Group(), bones = Array.from({ length: 13 }, () => new THREE.Bone()), mesh = new THREE.SkinnedMesh(skin, MAT.toad), eye = new THREE.Mesh(eyes, MAT.eye), seed = rnd() * 9;
  bones.forEach(b => root.add(b)); root.add(mesh); mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(new V3(0, .7, .3), 3); bones[0].add(eye);
  /** air 0 sitting .. 1 stretched in a leap; tuck 0..1 brings the legs forward to land; crouch lowers the body. */
  const pose = (t, air = 0, tuck = 0, crouch = 0, pitch = 0) => {
    const B = bones[0], br = 1 + .012 * Math.sin(t * 5.3 + seed) * (1 - air); B.position.set(0, -.10 * crouch + .10 * air, 0); B.rotation.set(pitch, 0, 0); B.scale.set(br, br, 1); B.updateMatrix();
    const bl = (t * .37 + seed) % 1; eye.position.y = -.10 * (bl > .96 ? Math.sin((bl - .96) / .04 * PI) : 0); eye.scale.setScalar(1);
    [-1, 1].forEach((s, i) => {
      const o = 1 + i * 6, st = air * (1 - tuck), hip = new V3(s * HIP[0], HIP[1], HIP[2]).applyMatrix4(B.matrix), sho = new V3(s * SHO[0], SHO[1], SHO[2]).applyMatrix4(B.matrix);
      const heel = mix([s * .80, .10, .86], [s * .42, .30, 2.02], st), knee = joint(hip, heel, L1, L2, new V3(s * lerp(.75, .9, st), lerp(.25, .1, st), lerp(-1, -.2, st)));
      aim(bones[o], hip, knee, UP); aim(bones[o + 1], knee, heel, UP); aim(bones[o + 2], heel, K.copy(heel).add(D.set(s * lerp(.55, .10, st), lerp(-.045, -.25, st), lerp(-.85, 1, st))), UP);
      const w = mix([s * .74, .10, -.74], [s * .62, .34, lerp(.10, -.98, tuck)], air), el = joint(sho, w, A1, A2, new V3(s * 1, -.1, .75)); aim(bones[o + 3], sho, el, UP); aim(bones[o + 4], el, w, UP);
      // the hand bone carries fingers that were modelled in line with the forearm, past the wrist
      const h = bones[o + 5]; aim(h, w, K.copy(w).add(D.set(s * lerp(-.30, .2, air), lerp(-.13, -.3, air), lerp(-1, lerp(1, -1, tuck), air))), UP); h.position.addScaledVector(Z, -WRIST);
    });
  };
  pose(0); return { root, mesh, pose };
}
/** Phase of one hop: 0..1 -> how far along, how high, and the pose. */
export function hop(p) {
  const a = clamp((p - .20) / .62, 0, 1), fly = p > .20 && p < .82; return { go: a, h: 4 * a * (1 - a), air: fly ? smooth(clamp(a / .16, 0, 1)) * (1 - .8 * smooth(clamp((a - .80) / .20, 0, 1))) : 0, tuck: smooth(clamp((a - .45) / .4, 0, 1)), crouch: p <= .20 ? smooth(p / .16) : p >= .82 ? 1.2 * (1 - smooth((p - .82) / .18)) : 0, pitch: fly ? lerp(.42, -.30, smooth(a)) : 0 };
}
