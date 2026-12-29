// The garage: rickshaw, CNG auto-rickshaw and painted truck. Each function fills the car's parts
// and returns where the driver sits and where the wheels go. Forward is -Z, wheels touch y = 0.
import { THREE, clamp, lerp } from './core.js';
import { G, bigTomato } from './props.js';
const PI = Math.PI, V2 = THREE.Vector2;

/** What the garage sells. `perk` values are read in main.js. */
export const CARS = [
  { id: 'buggy', name: 'Blue buggy', price: 0, text: 'Steady on every road', perk: {}, snd: { g: 1, f: 1 } },
  { id: 'rickshaw', name: 'Rickshaw', price: 60, text: 'Pulls in stars from further away', perk: { magnet: 1.9 }, snd: { g: .12, f: 1.5, bell: 1 } },
  { id: 'cng', name: 'CNG', price: 150, text: 'Turns faster than the others', perk: { turn: 1.3 }, snd: { g: 1.05, f: 1.45 } },
  { id: 'truck', name: 'Painted truck', price: 300, text: 'Gives you one extra life', perk: { lives: 1 }, snd: { g: 1.5, f: .58 } },
  { id: 'gold', name: 'Gold buggy', price: 0, album: 1, text: 'Extra life, sharp turns, star magnet', perk: { lives: 1, turn: 1.2, magnet: 1.6 }, snd: { g: 1.1, f: 1.12 } },
];

export function rbox(w, h, d, r, s = 6) { // box with rounded edges
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    for (let k = 0; k < 3; k++) { const t = p.getComponent(i, k) / H[k], a = Math.abs(t), I = H[k] - r; v[k] = Math.sign(t) * (a > .5 ? I + (a - .5) * 2 * r : a * 2 * I); q[k] = v[k] - clamp(v[k], -I, I); }
    const l = Math.hypot(...q) || 1; for (let k = 0; k < 3; k++) { p.setComponent(i, k, clamp(v[k], -(H[k] - r), H[k] - r) + q[k] / l * r); n.setComponent(i, k, q[k] / l); }
  } return g;
}
// ------------------------------------------------------------ hand-painted panels
const FONT = '"Baloo 2",sans-serif';
function art(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round'; draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function flower(g, x, y, r, a, b, n = 8) {
  for (const [k, c] of [[1, '#fff6df'], [.88, a], [.6, b]]) { g.fillStyle = c; for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate(i / n * PI * 2 + (k < .7 ? .3 : 0)); g.beginPath(); g.ellipse(0, -r * .58 * k, r * .27 * k, r * .45 * k, 0, 0, 7); g.fill(); g.restore(); } }
  g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill(); g.fillStyle = '#c4430a'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(x + Math.cos(i * .9) * r * .11, y + Math.sin(i * .9) * r * .11, r * .025, 0, 7); g.fill(); }
}
function leafy(g, x, y, r, a, c = '#1c8a3c') { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * .5, -r * .38, r, 0); g.quadraticCurveTo(r * .5, r * .38, 0, 0); g.fill(); g.strokeStyle = '#d8f28a'; g.lineWidth = r * .05; g.beginPath(); g.moveTo(r * .08, 0); g.lineTo(r * .85, 0); g.stroke(); g.restore(); }
function peacock(g, x, y, s, f) {
  g.save(); g.translate(x, y); g.scale(s * f, s);
  for (let i = 0; i < 15; i++) { const a = lerp(-2.95, -.75, i / 14), L = 118 + 16 * Math.sin(i / 14 * PI), X = Math.cos(a) * L, Y = Math.sin(a) * L; g.strokeStyle = i % 2 ? '#138a4a' : '#0d6f63'; g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(X * .5, Y * .62, X, Y); g.stroke(); for (const [r, c] of [[15, '#e9c21c'], [11, '#1aa05a'], [7.5, '#1c4fd0'], [3.6, '#0b1746']]) { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, r, r * 1.15, a + 1.57, 0, 7); g.fill(); } }
  g.fillStyle = '#1546d8'; g.beginPath(); g.ellipse(4, 6, 31, 21, .25, 0, 7); g.fill(); g.lineWidth = 17; g.strokeStyle = '#1546d8'; g.beginPath(); g.moveTo(22, 2); g.bezierCurveTo(50, -10, 34, -42, 52, -58); g.stroke(); g.beginPath(); g.arc(54, -60, 11.500, 0, 7); g.fill();
  g.fillStyle = '#f2a516'; g.beginPath(); g.moveTo(63, -65); g.lineTo(80, -57); g.lineTo(62, -54); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(57, -62, 4, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(58, -62, 2, 0, 7); g.fill();
  g.strokeStyle = '#e9c21c'; g.lineWidth = 2; for (const a of [-2, -1.6, -1.200]) { g.beginPath(); g.moveTo(52, -70); g.lineTo(52 + Math.cos(a) * 17, -70 + Math.sin(a) * 17); g.stroke(); } g.lineWidth = 3; for (const k of [-8, 8]) { g.beginPath(); g.moveTo(k, 24); g.lineTo(k + 3, 46); g.stroke(); } g.restore();
}
function border(g, w, h, a, b, t) { g.fillStyle = a; g.fillRect(0, 0, w, t); g.fillRect(0, h - t, w, t); g.fillRect(0, 0, t, h); g.fillRect(w - t, 0, t, h); g.fillStyle = b; const D = (x, y) => { g.beginPath(); g.moveTo(x, y - t * .34); g.lineTo(x + t * .34, y); g.lineTo(x, y + t * .34); g.lineTo(x - t * .34, y); g.fill(); }; const nx = Math.round(w / t), ny = Math.round(h / t); for (let i = 0; i < nx; i++) { D((i + .5) * w / nx, t / 2); D((i + .5) * w / nx, h - t / 2); } for (let i = 1; i < ny - 1; i++) { D(t / 2, (i + .5) * h / ny); D(w - t / 2, (i + .5) * h / ny); } g.strokeStyle = '#fff6df'; g.lineWidth = t * .1; g.strokeRect(t, t, w - 2 * t, h - 2 * t); }
function text(g, s, x, y, size, fill, line, lw = size * .16, max = g.canvas.width * .84) { g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const room = max / g.measureText(s).width; if (room < 1) { g.font = `800 ${size * room}px ${FONT}`; lw *= room; } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); }
function worn(g, w, h, n = 260) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '60,40,24' : '235,225,205'},${(Math.random() * .16).toFixed(3)})`; g.beginPath(); g.ellipse(Math.random() * w, h - Math.random() ** 2 * h, 1 + Math.random() * 7, .6 + Math.random() * 1.8, 0, 0, 7); g.fill(); } }

const ART = {
  back: () => art(1024, 560, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#29b6d8'); k.addColorStop(.62, '#9fe0d2'); k.addColorStop(1, '#2f9a4a'); g.fillStyle = k; g.fillRect(0, 0, w, h); border(g, w, h, '#c4122a', '#ffd21f', 44); peacock(g, 250, 330, 1.32, 1); peacock(g, w - 250, 330, 1.32, -1); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) leafy(g, w / 2, 330, 105 - i * 12, s < 0 ? PI + i * .5 - .5 : -i * .5 + .5); flower(g, w / 2, 315, 88, '#f0307a', '#ffa3c4', 10); text(g, 'MOTHER’S BLESSING', w / 2, h - 96, 92, '#ffe04a', '#a00f22'); for (const s of [-1, 1]) flower(g, w / 2 + s * 400, h - 96, 40, '#ff7a1a', '#ffe04a'); worn(g, w, h); }),
  hood: () => art(1024, 1024, (g, w, h) => {
    const C = ['#d81f3a', '#f7b500', '#0f8f58', '#1b56c8', '#e0418c']; const n = 8; for (let i = 0; i < n; i++) { const y = i * h / n, H = h / n; g.fillStyle = C[i % 5]; g.fillRect(0, y, w, H + 1); g.fillStyle = C[(i + 2) % 5]; for (let x = 0; x < 14; x++) { g.beginPath(); g.moveTo(x * w / 14, y); g.lineTo((x + .5) * w / 14, y + H * .24); g.lineTo((x + 1) * w / 14, y); g.fill(); } for (let x = 0; x < 7; x++) (i % 2 ? flower(g, (x + .5) * w / 7, y + H * .62, H * .34, '#fff6df', C[(i + 3) % 5]) : (g.save(), g.translate((x + .5) * w / 7, y + H * .62), g.rotate(PI / 4), g.fillStyle = '#fff6df', g.fillRect(-H * .23, -H * .23, H * .46, H * .46), g.fillStyle = C[(i + 1) % 5], g.fillRect(-H * .15, -H * .15, H * .3, H * .3), g.restore())); g.fillStyle = '#ffe9a8'; g.fillRect(0, y - 3, w, 6); } worn(g, w, h, 500); }),
  tub: () => art(512, 256, (g, w, h) => { g.fillStyle = '#c4122a'; g.fillRect(0, 0, w, h); border(g, w, h, '#0f8f58', '#ffd21f', 26); for (let i = 0; i < 3; i++) { const x = (i + .5) * w / 3; leafy(g, x, h / 2, 74, .5); leafy(g, x, h / 2, 74, PI - .5); flower(g, x, h / 2, 60, i % 2 ? '#ffe04a' : '#ff9ac0', '#fff'); } worn(g, w, h, 120); }),
  side: () => art(1024, 420, (g, w, h) => { g.fillStyle = '#f2b400'; g.fillRect(0, 0, w, h); border(g, w, h, '#c4122a', '#fff6df', 40); const n = 4, W = (w - 80) / n; for (let i = 0; i < n; i++) { const x = 40 + W * i; g.fillStyle = ['#1b56c8', '#0f8f58', '#1b56c8', '#0f8f58'][i]; g.fillRect(x + 8, 52, W - 16, h - 104); g.strokeStyle = '#fff6df'; g.lineWidth = 5; g.strokeRect(x + 18, 62, W - 36, h - 124); for (let k = 0; k < 4; k++) leafy(g, x + W / 2, h / 2, 96, k * PI / 2 + PI / 4, '#5cc24a'); flower(g, x + W / 2, h / 2, 76, i % 2 ? '#ff7a1a' : '#f0307a', '#ffe04a', 9); } worn(g, w, h, 320); }),
  gate: () => art(1024, 600, (g, w, h) => { g.fillStyle = '#1b56c8'; g.fillRect(0, 0, w, h); border(g, w, h, '#c4122a', '#ffd21f', 44); g.fillStyle = '#f2b400'; g.fillRect(44, 214, w - 88, 176); text(g, 'GREEN BANGLA', w / 2, 132, 92, '#fff', '#8e0d1e'); text(g, 'BANGLADESH', w / 2, 306, 116, '#c4122a', '#fff6df'); text(g, '5 TON', w / 2, 478, 92, '#ffe04a', '#0b2a86'); for (const s of [-1, 1]) flower(g, w / 2 + s * 330, 478, 62, '#f0307a', '#ffe04a', 10); worn(g, w, h, 420); }),
  crown: () => art(1024, 256, (g, w, h) => { g.fillStyle = '#c4122a'; g.fillRect(0, 0, w, h); border(g, w, h, '#0f8f58', '#ffd21f', 28); text(g, 'MOTHER’S BLESSING', w / 2, h / 2 + 6, 118, '#ffe04a', '#5e0712'); for (const s of [-1, 1]) flower(g, w / 2 + s * 390, h / 2, 74, '#ff9ac0', '#fff', 9); }),
  plate: s => art(512, 200, (g, w, h) => { g.fillStyle = '#f4f3ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); text(g, s[0], w / 2, 64, 62, '#15241a'); text(g, s[1], w / 2, 138, 76, '#15241a'); worn(g, w, h, 60); }),
  flap: s => art(256, 256, (g, w, h) => { g.fillStyle = '#141416'; g.fillRect(0, 0, w, h); text(g, s, w / 2, h / 2, 76, '#f4f3ec'); }),
};

// ------------------------------------------------------------ rickshaw
function rickshaw({ M, P, A, tube, cyl, sph, bake, add }) {
  const pic = (t, o) => P({ map: t, roughness: .42, clearcoat: .5, ...o }), hood = pic(ART.hood(), { roughness: .7, clearcoat: 0, side: THREE.DoubleSide }), tub = pic(ART.tub()), back = pic(ART.back()), blue = P({ color: 0x0d6a52, roughness: .35, clearcoat: .8 }), wood = P({ color: 0x8a4a1e, roughness: .6 }), gold = P({ color: 0xf2b21a, metalness: .7, roughness: .3 }), rex = P({ color: 0xb80f28, roughness: .42, clearcoat: .4 });
  // frame, fork, chain and pedals
  A(blue, tube([[0, .69, -.60], [0, .60, -.18]], .022)); A(blue, tube([[0, .62, -.61], [0, .27, -.30]], .024)); A(blue, tube([[0, .66, -.17], [0, .27, -.30]], .02)); A(blue, cyl(.03, .03, .16), 0, .67, -.605, .22);
  for (const s of [-1, 1]) { A(blue, tube([[s * .03, .27, -.30], [s * .1, .29, 0], [s * .3, .31, .5]], .02)); A(blue, tube([[s * .02, .6, -.17], [s * .16, .46, .1], [s * .3, .4, .2]], .016)); A(M.chrome, tube([[s * .03, .3, -.29], [s * .045, .32, .1], [s * .05, .3, .5]], .006)); }
  A(M.black, cyl(.03, .05, .05), 0, .69, -.17); A(M.black, rbox(.17, .05, .24, .022), 0, .725, -.15);
  A(blue, new THREE.BoxGeometry(.66, .035, .035), 0, .36, .16); A(blue, new THREE.BoxGeometry(.66, .035, .035), 0, .36, .76); for (const s of [-1, 1]) A(blue, new THREE.BoxGeometry(.035, .035, .64), s * .31, .36, .46);
  A(M.chrome, cyl(.018, .018, .9, 10), 0, .3, .5, 0, 0, PI / 2);
  // passenger seat, painted tub, footboard
  A(wood, rbox(.64, .025, .3, .01), 0, .385, .12); A(rex, rbox(.62, .1, .3, .045), 0, .63, .44); A(rex, rbox(.62, .3, .09, .04), 0, .80, .66, -.16); for (let i = 0; i < 5; i++) A(gold, sph(.011, 8, 6), -.24 + i * .12, .82, .607);
  A(tub, new THREE.PlaneGeometry(.64, .2), 0, .49, .287, 0, PI); A(M.red, rbox(.68, .24, .5, .03), 0, .49, .54);
  for (const s of [-1, 1]) { A(tub, new THREE.PlaneGeometry(.5, .24), s * .3425, .49, .54, 0, s * PI / 2); A(gold, tube([[s * .335, .62, .27], [s * .345, .76, .34], [s * .345, .78, .62]], .014)); }
  A(M.red, rbox(.76, .43, .03, .012), 0, .60, .806, -.05); A(back, new THREE.PlaneGeometry(.75, .42), 0, .60, .823, -.05); A(gold, tube([[-.38, .38, .83], [.38, .38, .83], [.38, .815, .805], [-.38, .815, .805]], .011, true, 90));
  // folding hood
  { const nu = 44, nv = 26, g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = U.getY(i), u = U.getX(i) * 2 - 1, a = lerp(-.12, 2.3, v), sag = 1 - .03 * Math.abs(Math.sin(v * PI * 5)), R = .47 * sag, e = Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.7), d = Math.max(0, Math.abs(u) - .72) / .28; p.setXYZ(i, e * .385, .86 + Math.sin(a) * R * (1 - .10 * d * d) - .015, .42 + Math.cos(a) * R * (1 - .1 * d * d)); U.setXY(i, U.getX(i), v); } g.computeVertexNormals(); A(hood, g);
    for (const s of [-1, 1]) { const q = new THREE.CircleGeometry(.425, 30, -.12, 2.42).rotateY(-PI / 2), r = q.attributes.position; for (let i = 0; i < r.count; i++) if (r.getY(i) < -.02) r.setY(i, -.02); q.computeVertexNormals(); A(hood, q, s * .384, .86, .42); }
    for (const a of [.02, .75, 1.5, 2.28]) A(wood, tube([[-.4, .86, .42], [-.4, .86 + Math.sin(a) * .47, .42 + Math.cos(a) * .47], [.4, .86 + Math.sin(a) * .47, .42 + Math.cos(a) * .47], [.4, .86, .42]], .011, false, 70));
    for (let i = 0; i < 17; i++) { const a = 2.32, x = -.37 + i * .74 / 16; A([M.red, gold, blue][i % 3], new THREE.ConeGeometry(.02, .07, 6), x, .86 + Math.sin(a) * .47 - .035, .42 + Math.cos(a) * .475); } }
  // mudguards
  for (const s of [-1, 1]) A(M.red, new THREE.CylinderGeometry(.33, .33, .1, 26, 1, true, PI * .02, PI * .72).rotateZ(PI / 2), s * .43, .3, .5, 0, 0, 0); M.red.side = THREE.DoubleSide;
  A(M.rlamp, cyl(.03, .03, .02), -.3, .345, .81, PI / 2); A(M.rlamp, cyl(.03, .03, .02), .3, .345, .81, PI / 2); { const f = P({ map: ART.flap('SLOW'), roughness: .8 }); A(f, new THREE.PlaneGeometry(.16, .12), 0, .30, .815); }
  const steer = new THREE.Group(), L = new Map(), S = (m, g, ...t) => add(L, m, g, ...t); // everything that turns with the handlebar, relative to the steering head
  for (const s of [-1, 1]) { S(M.chrome, tube([[s * .045, .0, 0], [s * .045, -.18, -.06], [s * .045, -.39, -.17]], .014)); S(M.black, cyl(.018, .018, .1, 12), s * .245, .155, .115, 1.35, 0, 0); for (let i = 0; i < 4; i++) S([M.red, gold, M.lime, M.teal][i], tube([[s * .25, .13, .15], [s * (.27 + i * .012), .05, .19], [s * (.28 + i * .016), -.05, .2 + i * .012]], .004)); }
  S(M.chrome, cyl(.022, .022, .16), 0, .06, .01, .2); S(M.chrome, tube([[-.245, .155, .15], [-.23, .165, .02], [0, .13, -.02], [.23, .165, .02], [.245, .155, .15]], .011)); S(M.chrome, new THREE.SphereGeometry(.036, 16, 8, 0, 7, 0, PI / 2), .1, .15, -.01); S(M.chrome, cyl(.045, .03, .05), 0, .03, -.06, PI / 2); S(M.white, sph(.04), 0, .03, -.082, 0, 0, 0, 1, 1, .4);
  S(M.red, new THREE.CylinderGeometry(.33, .33, .06, 24, 1, true, PI * .12, PI * .62).rotateZ(PI / 2), 0, -.39, -.17); { const f = new THREE.PlaneGeometry(.16, .16); S(tub, f, 0, .03, -.105, 0, PI); }
  steer.add(bake(L)); steer.position.set(0, .69, -.61);
  // pedals
  const crank = new THREE.Group(), K = new Map(), k = (m, g, ...t) => add(K, m, g, ...t); k(M.chrome, cyl(.055, .055, .008, 24), .03, 0, 0, 0, 0, PI / 2); for (const s of [-1, 1]) { k(M.chrome, new THREE.BoxGeometry(.014, .1, .014), s * .05, s * .05, 0); k(M.black, new THREE.BoxGeometry(.07, .016, .04), s * .09, s * .1, 0); } crank.add(bake(K)); crank.position.set(0, .27, -.30);
  let ph = 0;
  return { main: [M.red], seat: [0, .72, -.13], hc: .55, extra: [steer, crank], legs: [.62, .62], arm: 1.05, wheels: [[0, -.78, .3, 1, 'spoke'], [-.43, .5, .3, 0, 'spoke'], [.43, .5, .3, 0, 'spoke']],
    anim(car, dt, v, st) { ph += v * dt * 1.15; steer.rotation.y = -st * .42; crank.rotation.x = -ph; car.limbs[1].rotation.x = .62 + Math.sin(ph) * .34; car.limbs[3].rotation.x = .62 - Math.sin(ph) * .34; } };
}
function spokeWheel({ M, P, bake, add, cyl }) {
  const l = new Map(), W = (m, g, ...t) => add(l, m, g, ...t); W(M.tyre, new THREE.TorusGeometry(.278, .022, 10, 48).rotateY(PI / 2)); W(M.rim, new THREE.TorusGeometry(.254, .015, 8, 48).rotateY(PI / 2)); W(M.chrome, cyl(.024, .024, .1, 14), 0, 0, 0, 0, 0, PI / 2);
  for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, s = i % 2 ? 1 : -1; W(M.chrome, cyl(.0028, .0028, .236, 4).translate(0, .136, 0), s * .02, 0, 0, a, 0, s * .07); } for (let i = 0; i < 3; i++) W([M.red, M.amber, M.lime][i], new THREE.TorusGeometry(.034 + i * .009, .005, 6, 24).rotateY(PI / 2), (i - 1) * .03, 0, 0); return bake(l);
}

// ------------------------------------------------------------ CNG auto-rickshaw
function cng({ M, P, A, tube, cyl, sph }) {
  const green = P({ side: THREE.DoubleSide, color: 0x0a7a3c, roughness: .34, clearcoat: 1, clearcoatRoughness: .1 }), roof = P({ color: 0x0c3f26, roughness: .75 }), glass = P({ color: 0x9fc4c0, roughness: .04, transparent: true, opacity: .22, clearcoat: 1, depthWrite: false }), dark = P({ color: 0x0d1412, roughness: .15, clearcoat: 1 }), yellow = P({ color: 0xf2b400, roughness: .4 }), plate = P({ map: ART.plate(['DHAKA METRO-TH', '14-0726']), roughness: .5 });
  const word = (s, c) => P({ map: art(1024, 200, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); text(g, s, w / 2, h / 2 + 6, 120, '#ffe04a'); }), roughness: .4, clearcoat: .6 });
  A(M.black, new THREE.BoxGeometry(.66, .1, 1.2), 0, .2, .1);
  A(green, rbox(.88, .3, .62, .06), 0, .38, .50); A(green, rbox(.88, .5, .12, .05), 0, .64, .765); A(green, rbox(.86, .06, .8, .025), 0, .25, -.1); // tub, back, floor
  // nose: narrow apron that wraps the front wheel
  { const g = rbox(.80, .52, .30, .13, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setX(i, p.getX(i) * (z < 0 ? lerp(1, .80, -z / .15) : 1) * lerp(.9, 1, clamp(y / .5 + .5, 0, 1))); p.setZ(i, z + (y + .26) * .16); } g.computeVertexNormals(); A(green, g, 0, .50, -.64); }
  A(green, new THREE.CylinderGeometry(.225, .225, .17, 26, 1, true, PI * .1, PI * .8).rotateZ(PI / 2), 0, .19, -.80); A(M.chrome, tube([[-.3, .31, -.82], [0, .29, -.87], [.3, .31, -.82]], .014));
  // roof with canvas skin, pillars, windscreen
  A(roof, rbox(.92, .075, 1.42, .036, 8), 0, 1.13, .08, .02); for (let i = 0; i < 5; i++) A(roof, cyl(.012, .012, .9, 8), 0, 1.168 - i * .0045, -.48 + i * .28, 0, 0, PI / 2);
  for (const s of [-1, 1]) { A(M.black, tube([[s * .37, .74, -.62], [s * .40, 1.12, -.46]], .02)); A(green, tube([[s * .42, .5, .20], [s * .425, 1.12, .20]], .02)); A(green, tube([[s * .42, .7, .75], [s * .43, 1.12, .72]], .028)); }
  A(M.black, tube([[-.37, .745, -.62], [.37, .745, -.62]], .018)); A(glass, new THREE.PlaneGeometry(.76, .40), 0, .935, -.55, -.40, PI, 0); A(M.black, tube([[-.04, .76, -.632], [.17, .99, -.548]], .006));
  // cage doors
  for (const s of [-1, 1]) { const x = s * .428; for (let i = 0; i < 8; i++) A(M.chrome, cyl(.006, .006, .5, 6), x, .80, .25 + i * .062); for (let i = 0; i < 5; i++) A(M.chrome, cyl(.006, .006, .5, 6), x, .58 + i * .11, .47, PI / 2); for (let i = 0; i < 5; i++) A(M.chrome, cyl(.006, .006, .56, 6), s * .41, .60 + i * .1, -.10, PI / 2); A(M.chrome, cyl(.006, .006, .5, 6), s * .41, .8, -.12);
    A(green, rbox(.03, .24, .56, .014), s * .41, .44, -.09); A(yellow, new THREE.BoxGeometry(.004, .03, .58), s * .443, .44, .5);
    A(M.chrome, cyl(.055, .04, .05), s * .25, .56, -.775, PI / 2 + .1); A(M.white, sph(.05), s * .25, .56, -.80, 0, 0, 0, 1, 1, .4); A(M.amber, sph(.026), s * .335, .47, -.735); A(M.chrome, tube([[s * .39, .78, -.56], [s * .50, .82, -.60]], .007)); A(M.black, rbox(.025, .1, .07, .01), s * .51, .85, -.60, 0, .3 * s); 
    A(M.rlamp, rbox(.09, .06, .03, .012), s * .355, .52, .83); A(M.amber, rbox(.09, .035, .03, .012), s * .355, .46, .83); }
  // tail: window, vents, number plate, words
  A(dark, rbox(.5, .15, .02, .009), 0, .98, .765, 0, 0, 0); A(green, rbox(.84, .24, .05, .02), 0, .99, .745); for (let i = 0; i < 5; i++) A(M.black, new THREE.BoxGeometry(.36, .012, .012), 0, .31 + i * .026, .812);
  A(plate, new THREE.PlaneGeometry(.26, .1), 0, .50, .829); A(word('DRIVE SLOWLY', '#0a7a3c'), new THREE.PlaneGeometry(.62, .12), 0, .69, .8275); A(M.chrome, tube([[-.42, .27, .80], [-.38, .245, .87], [.38, .245, .87], [.42, .27, .80]], .017)); A(word('FOR HIRE', '#0a7a3c'), new THREE.PlaneGeometry(.36, .07), 0, .66, -.783, .16, PI);
  A(M.white, cyl(.024, .024, .1), .27, .19, .86, PI / 2); A(M.black, cyl(.017, .017, .012), .27, .19, .912, PI / 2);
  // seats and handlebar
  A(M.black, rbox(.3, .08, .24, .035), 0, .42, -.18); A(M.red, rbox(.74, .1, .28, .04), 0, .56, .50); A(M.red, rbox(.74, .3, .08, .035), 0, .74, .67); A(M.black, cyl(.02, .02, .34), 0, .56, -.49, .3); A(M.black, tube([[-.2, .72, -.40], [-.1, .73, -.45], [.1, .73, -.45], [.2, .72, -.40]], .014));
  return { main: [green], seat: [0, .43, -.17], hc: .55, arm: 1.3, wheels: [[0, -.80, .19, 1, 'tyre', .8], [-.41, .5, .19, 0, 'tyre', .85], [.41, .5, .19, 0, 'tyre', .85]] };
}

// ------------------------------------------------------------ painted truck
function truck({ M, P, A, tube, cyl, sph }) {
  const pic = t => P({ map: t, roughness: .4, clearcoat: .6 }), yel = P({ color: 0xf0a800, roughness: .34, clearcoat: 1 }), blue = P({ color: 0x1748b4, roughness: .34, clearcoat: 1 }), red = P({ side: THREE.DoubleSide, color: 0xc4122a, roughness: .34, clearcoat: 1 }), side = pic(ART.side()), gate = pic(ART.gate()), crown = pic(ART.crown()), plank = P({ color: 0x7a4a26, roughness: .8 }), glass = P({ color: 0x9fc4c0, roughness: .04, transparent: true, opacity: .2, clearcoat: 1, depthWrite: false }), flap = pic(ART.flap('HORN')), plate = P({ map: ART.plate(['DHAKA METRO-TA', '11-5526']), roughness: .5 });
  for (const s of [-1, 1]) A(M.black, new THREE.BoxGeometry(.07, .09, 1.85), s * .2, .3, 0);
  // bonnet and cab
  { const g = rbox(.60, .34, .46, .1, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) * lerp(1.1, .9, .5 - z / .46)); p.setY(i, p.getY(i) + (p.getY(i) > 0 ? z * .16 : 0)); } g.computeVertexNormals(); A(yel, g, 0, .50, -.76); }
  A(yel, rbox(.86, .36, .46, .07), 0, .50, -.36); A(yel, rbox(.86, .42, .05, .024), 0, .84, -.145); A(yel, rbox(.92, .075, .60, .035), 0, 1.055, -.38); for (const s of [-1, 1]) { A(yel, tube([[s * .40, .66, -.57], [s * .39, 1.04, -.55]], .024)); A(yel, tube([[s * .41, .66, -.16], [s * .41, 1.04, -.16]], .024)); A(blue, new THREE.BoxGeometry(.006, .06, .40), s * .432, .56, -.37); A(M.chrome, cyl(.008, .008, .08, 8), s * .437, .62, -.24, PI / 2); }
  A(glass, new THREE.PlaneGeometry(.78, .36), 0, .85, -.565, -.05, PI); A(M.black, tube([[-.2, .67, -.60], [-.05, .84, -.592]], .006)); A(M.black, tube([[.08, .67, -.60], [.23, .84, -.592]], .006));
  A(crown, new THREE.PlaneGeometry(.88, .20), 0, 1.185, -.688, -.12, PI); A(red, rbox(.92, .23, .04, .018), 0, 1.185, -.66, -.12); for (let i = 0; i < 7; i++) A([red, yel, blue][i % 3], new THREE.ConeGeometry(.035, .1, 4), -.36 + i * .12, 1.33, -.65); 
  // grille, lamps, bumper, fenders
  A(M.black, rbox(.42, .24, .02, .009), 0, .47, -.985); for (let i = 0; i < 8; i++) A(M.chrome, new THREE.BoxGeometry(.42, .011, .014), 0, .37 + i * .029, -.998); A(M.chrome, tube([[-.22, .35, -.99], [.22, .35, -.99], [.22, .60, -.99], [-.22, .60, -.99]], .013, true, 60));
  A(M.chrome, rbox(.90, .08, .06, .025), 0, .27, -1.02); A(plate, new THREE.PlaneGeometry(.2, .078), 0, .27, -1.052, 0, PI);
  for (const s of [-1, 1]) { A(red, new THREE.CylinderGeometry(.265, .265, .22, 28, 1, true, PI * .06, PI * .88).rotateZ(PI / 2), s * .39, .235, -.66); A(M.chrome, cyl(.062, .045, .06), s * .33, .45, -.965, PI / 2); A(M.white, sph(.056), s * .33, .45, -.99, 0, 0, 0, 1, 1, .4); A(M.amber, sph(.028), s * .40, .55, -.90); A(M.chrome, tube([[s * .42, .72, -.55], [s * .52, .80, -.60]], .008)); A(M.black, rbox(.025, .16, .09, .01), s * .53, .87, -.60, 0, .25 * s); }
  // cargo box with painted panels
  A(plank, new THREE.BoxGeometry(.9, .05, 1.06), 0, .43, .42); const h = .42, y = .455 + h / 2;
  for (const s of [-1, 1]) { A(red, rbox(.04, h, 1.06, .014), s * .455, y, .42); A(side, new THREE.PlaneGeometry(1.04, h - .02), s * .4765, y, .42, 0, s * PI / 2); for (let i = 0; i < 4; i++) A(blue, rbox(.03, h + .08, .035, .01), s * .485, y + .02, -.09 + i * .34); A(yel, rbox(.06, .035, 1.08, .014), s * .455, y + h / 2 + .02, .42); }
  A(red, rbox(.9, h, .04, .014), 0, y, -.09); A(red, rbox(.92, h + .02, .04, .014), 0, y, .955); A(gate, new THREE.PlaneGeometry(.9, h), 0, y, .9765); A(yel, rbox(.95, .035, .06, .014), 0, y + h / 2 + .02, .955);
  for (const s of [-1, 1]) { A(M.chrome, tube([[s * .47, y + .15, .985], [s * .43, y - .02, 1.0], [s * .47, y - .16, .985]], .007)); A(M.rlamp, cyl(.032, .032, .02), s * .36, .345, .97, PI / 2); A(M.amber, cyl(.022, .022, .02), s * .28, .345, .97, PI / 2); A(M.black, rbox(.21, .2, .012, .005), s * .37, .20, .85); A(flap, new THREE.PlaneGeometry(.2, .19), s * .37, .20, .858); }
  A(M.chrome, rbox(.86, .05, .04, .016), 0, .295, .975); A(plate, new THREE.PlaneGeometry(.19, .074), 0, .35, .985);
  // seat and wheel
  A(M.red, rbox(.7, .1, .24, .04), 0, .56, -.27); A(M.black, new THREE.TorusGeometry(.09, .012, 8, 26), 0, .74, -.45, -.9);
  const load = new THREE.Group(); for (const [x, z, Y, r] of [[-.27, .08, 0, .15], [.05, .04, 0, .16], [.3, .12, 0, .14], [-.1, .32, 0, .16], [.22, .38, 0, .155], [-.3, .5, 0, .15], [.02, .6, 0, .16], [.3, .66, 0, .145], [-.26, .78, 0, .15], [.08, .84, 0, .1], [-.12, .15, .17, .14], [.14, .24, .17, .14], [-.14, .47, .17, .15], [.14, .54, .17, .14], [-.1, .7, .16, .13]]) { const t = bigTomato(r); t.position.set(x, .60 + Y, z); t.rotation.set(x * 5, z * 7, Y * 6 + x * 3); load.add(t); }
  return { main: [yel], seat: [0, .585, -.27], hc: .6, arm: 1.2, extra: [load], sc: .86, wheels: [[-.40, -.66, .215, 1, 'tyre', 1], [.40, -.66, .215, 1, 'tyre', 1], [-.38, .52, .215, 0, 'tyre', 1.35], [.38, .52, .215, 0, 'tyre', 1.35]] };
}
export const BUILD = { rickshaw, cng, truck, spokeWheel };
