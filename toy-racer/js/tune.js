// Upgrades: every car has six parts with five levels each, bought with stars. A part changes how the car drives and can be seen on it.
import { THREE, MAT, QUALITY } from './core.js';
import { mergeGeometries } from './props.js';
import { paintG } from './playroom.js';
import { rbox, CARS } from './vehicles.js';
export const TOP = 5, COST = [40, 90, 160, 260, 400];
const pc = v => `${Math.round(v * 100)}%`, GUARD = [0, 0, 1500, 1100, 800, 500], up = (t, f) => l => l ? `${t} +${f(l)}` : t;
/** key, name, icon, what level l gives. */
export const PARTS = [
  ['engine', 'Engine', 'M4 9h3l2-3h6l2 3h3v8h-4l-2 2H8l-2-2H4zM9 6V3h6v3', up('Top speed', l => pc(l * .02))],
  ['tires', 'Tires', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 3v5.500M12 15.500V21M3 12h5.500M15.500 12H21', up('Grip', l => pc(l * .05))],
  ['turbo', 'Turbo', 'M13 2L5 14h6l-1 8 9-13h-6z', up('Turbo time', l => `${(l * .6).toFixed(1)} s`)],
  ['springs', 'Springs', 'M6 3h12M6 21h12M7 6l10 3-10 3 10 3-10 3', up('Steering in the air', l => pc(l * .25))],
  ['magnet', 'Magnet', 'M5 4h4v8a3 3 0 006 0V4h4v8a7 7 0 01-14 0zM5 8h4M15 8h4', up('Star reach', l => pc(l * .12))],
  ['armor', 'Armor', 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', l => l === 0 ? 'Shield at the start' : l === 1 ? 'Shield at the start of a run' : `New shield every ${GUARD[l]} m`],
];
const N = PARTS.length, B = TOP + 1;
/** The levels of car i, kept as one number. */
export function levels(store, i) { let v = store.get('u_' + CARS[i].id); return PARTS.map(() => { const l = v % B; v = Math.floor(v / B); return l; }); }
export function raise(store, i, k) { const L = levels(store, i); if (L[k] >= TOP) return; L[k]++; store.set('u_' + CARS[i].id, L.reduceRight((v, l) => v * B + l, 0)); }
/** What the car can do with its own gifts and its parts together. */
export function power(store, i) {
  const [e, t, b, s, m, a] = levels(store, i), p = CARS[i].perk;
  return { speed: 1 + e * .02, pull: 1 + e * .12, turn: (p.turn || 1) * (1 + t * .05), slip: 1 - t * .12, rough: .9 + t * .02, turbo: 4 + b * .6, air: 1 + s * .25, magnet: (p.magnet || 1) * (1 + m * .12), lives: p.lives || 0, shield: a > 0, guard: GUARD[a] };
}

// ------------------------------------------------------------ the parts as models
// e: place, size and turn of the motor; f: front bumper (y, z); w: half width of the side rails, from z a to b; t: height of the exhaust; s: shock absorbers (x, y); m: magnet
const AT = {
  buggy: { e: [0, .515, -.44, 1], f: [.19, -.95, .40], w: [.535, -.27, .27, .17], z: .90, s: [.30, .16], m: [0, .30, -1.0] },
  rickshaw: { e: [0, .36, .98, .85], f: [.42, -.98, .16], w: [.44, -.02, .30, .30], z: .93, s: [.27, .22], m: [0, .60, -1.06] },
  cng: { e: [0, .32, 1.0, .85], f: [.40, -1.0, .30], w: [.52, -.50, .22, .20], z: .95, s: [.36, .22], m: [0, .52, -1.04] },
  truck: { e: [0, .765, -.74, .95], f: [.17, -1.07, .44], w: [.51, -.22, .36, .22], z: 1.03, s: [.26, .16], m: [0, .30, -1.13] },
};
const PI = Math.PI, STEEL = 0xcfd6db, DARK = 0x1d2026, RED = 0xd5202a, GOLD = 0xf5b81f, BLUE = 0x1f6cff;
function build(kind, [e, , b, s, m, a]) {
  const A = AT[kind === 'gold' ? 'buggy' : kind], q = QUALITY.slim ? 12 : 20, L = [], put = (g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => L.push(paintG(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c)), cyl = (r, h, r2 = r, n = q) => new THREE.CylinderGeometry(r, r2, h, n);
  if (e) { // a small motor: block, heads, pipes and, from level 3, a blower with a scoop
    const [x, y, z, k] = A.e, from = L.length, w = .20 + e * .012; put(rbox(w, .10, .24, .02, 3), DARK, 0, 0, 0); for (const i of [-1, 1]) { put(rbox(.07, .07, .24, .018, 3), e > 4 ? GOLD : RED, i * (w / 2 + .01), .065, 0, 0, 0, -i * .5); for (let j = 0; j < 2 + (e > 1); j++) { const Z = -.085 + j * (e > 1 ? .085 : .16); put(new THREE.TorusGeometry(.05, .013, 8, q, PI * .6), STEEL, i * (w / 2 + .05), .02, Z, 0, 0, i > 0 ? -PI * .12 : PI * .52); } }
    put(cyl(.05, .035), STEEL, 0, .075, 0); if (e > 1) put(cyl(.085, .045), e > 3 ? GOLD : STEEL, 0, .105, 0); if (e > 2) { put(rbox(.15, .07, .17, .02, 3), STEEL, 0, .15, 0); put(rbox(.17, .075, .15, .03, 3), e > 3 ? BLUE : RED, 0, .215, -.01); put(rbox(.13, .045, .02, .008, 2), 0x0a0b0d, 0, .218, -.083); } if (e > 4) for (const i of [-1, 1]) put(cyl(.018, .16), GOLD, i * .11, .14, .09, .5, 0, 0);
    for (const g of L.slice(from)) g.scale(k, k, k).translate(x, y, z);
  }
  if (b) for (const i of [-1, 1]) { const r = .062 + b * .007, l = .15 + b * .02; put(cyl(r, l, r * .86), b > 4 ? GOLD : STEEL, i * .15, .2, A.z - l / 2 + .07, PI / 2); put(new THREE.TorusGeometry(r, .012, 8, q), b > 2 ? BLUE : DARK, i * .15, .2, A.z + .07); put(cyl(r * .86, .006), 0x08090b, i * .15, .2, A.z + .071, PI / 2); if (b > 1) put(new THREE.TorusGeometry(r + .004, .009, 6, q), RED, i * .15, .2, A.z + .02); if (b > 3) { put(cyl(r * .62, l * .8), STEEL, i * .30, .225, A.z - .02, PI / 2); put(cyl(r * .5, .006), 0x08090b, i * .30, .225, A.z - .02 + l * .4, PI / 2); } }
  if (s) for (const i of [-1, 1]) { const x = i * A.s[0], y = A.s[1], h = .22, n = 4 + (s > 2), c = [0, 0xf2d21a, 0xf2d21a, 0x28c04a, BLUE, RED][s]; put(cyl(.014, h + .06), STEEL, x, y + h / 2 + .1, A.z - .02); for (let j = 0; j < n; j++) put(new THREE.TorusGeometry(.040 + s * .003, .010 + s * .0012, 6, q), c, x, y + .12 + j * h / n, A.z - .02, PI / 2 + .16); for (const j of [0, 1]) put(cyl(.05 + s * .003, .016), DARK, x, y + .095 + j * h, A.z - .02); }
  if (m) { const [x, y, z] = A.m, r = .055 + m * .008, t = .018 + m * .002, h = .05 + m * .008; put(new THREE.TorusGeometry(r, t, 10, q, PI), m > 4 ? GOLD : RED, x, y, z + .03, PI / 2, 0, 0); for (const i of [-1, 1]) { put(cyl(t, h), m > 4 ? GOLD : RED, x + i * r, y, z + .03 - h / 2, PI / 2); put(cyl(t * 1.04, .035), 0xf4f6f8, x + i * r, y, z + .03 - h - .012, PI / 2); } put(rbox(.03, .03, .09, .008, 2), DARK, x, y, z + .03 + r + .03); }
  if (a) { // a bull bar in front and guard rails along the sides
    const [y, z, w] = A.f, c = a > 4 ? GOLD : a > 2 ? STEEL : 0x8b949c, r = .014 + a * .002; for (let j = 0; j < 1 + (a > 1) + (a > 3); j++) put(new THREE.CapsuleGeometry(r, w * 2 - j * .12, 4, 10), c, 0, y + j * .085, z, 0, 0, PI / 2); for (const i of [-1, 1]) put(new THREE.CapsuleGeometry(r, .12 + a * .02, 4, 10), c, i * w * .55, y + .05, z + .012), put(cyl(r * .8, .2), DARK, i * w * .55, y + .02, z + .10, PI / 2);
    const [X, p, n, Y] = A.w; for (const i of [-1, 1]) { put(new THREE.CapsuleGeometry(r + .004, n - p, 4, 10), c, i * X, Y, (p + n) / 2, PI / 2); for (const j of [.15, .85]) put(cyl(.012, .16), DARK, i * (X - .08), Y + .01, p + (n - p) * j, 0, 0, PI / 2); if (a > 1) put(rbox(.018, .07 + a * .008, (n - p) * .92, .008, 2), a > 4 ? 0xc98a10 : 0x3a4048, i * (X - .02), Y + .06, (p + n) / 2); if (a > 2) for (let j = 0; j < 4; j++) put(new THREE.SphereGeometry(.011, 8, 6), 0xf4f6f8, i * (X - .008), Y + .07, p + (n - p) * (.14 + j * .24)); }
  }
  return L.length ? mergeGeometries(L) : null;
}
/** Shows the levels on the car. Cheap when nothing has changed. */
export function mount(car, L) {
  const key = L.join(''); if (car.tuned === key) return; car.tuned = key; if (car.parts) { car.parts.removeFromParent(); car.parts.geometry.dispose(); car.parts = null; }
  const g = build(car.kind, L); if (g) { car.parts = new THREE.Mesh(g, MAT.toy); car.parts.castShadow = car.parts.receiveShadow = true; car.body.add(car.parts); }
  for (const w of car.wheels) { w.wide ??= w.spin.scale.x; w.spin.scale.x = w.wide * (1 + L[1] * (car.kind === 'rickshaw' ? .22 : .07)); }
}
