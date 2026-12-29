// The toy car, its driver, tyre tracks and particles. Forward is -Z; the car is about 1 unit wide.
import { THREE, clamp, lerp, damp, smooth, TEX, patch } from './core.js';
import { BUILD } from './vehicles.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
const spow = (v, p) => Math.sign(v) * Math.abs(v) ** p;

function bodyGeometry() {
  const NU = 72, NV = 132, L = .87, pos = [], uv = [], idx = [];
  const topY = z => { // roofline from nose (-z) to tail (+z)
    const k = [[-1, .40], [-.7, .475], [-.35, .53], [-.1, .56], [.35, .565], [.62, .55], [.85, .49], [1, .42]], t = z / L;
    for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], smooth((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
    return .42;
  };
  for (let j = 0; j <= NV; j++) {
    const s = j / NV * 2 - 1, t = spow(Math.sin(s * Math.PI / 2), .92), z = t * L, a = Math.abs(t);
    const end = Math.pow(Math.max(0, 1 - a ** 7), 1 / 2.6), w = (.40 - .035 * a * a) * (.55 + .45 * end), yc = .33;
    for (let i = 0; i <= NU; i++) {
      const th = i / NU * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      let x = w * spow(c, .55), y = sn > 0 ? yc + (topY(z) - yc) * end * spow(sn, .6) : yc + (.165 - yc) * end * spow(-sn, .5);
      // fenders swell over each wheel
      for (const zc of [-.53, .53]) {
        const f = Math.exp(-(((z - zc) / .235) ** 4)) * end;
        x += Math.sign(x) * .055 * f * smooth((Math.abs(x) - .2) / .15);
        if (sn > 0) y += .075 * f * Math.exp(-(((Math.abs(x) - .37) / .1) ** 2));
      }
      if (sn > .2) { // cockpit
        const inX = smooth((.305 - Math.abs(x)) / .035), inZ = smooth((z + .23) / .05) * smooth((.36 - z) / .05);
        y = lerp(y, .27, inX * inZ);
      }
      pos.push(x, y, z); uv.push(x + .5, z / (2 * L) + .5);
      if (i < NU && j < NV) { const p = j * (NU + 1) + i, q = p + NU + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; // weld the seam at i=0 / i=NU
  for (let j = 0; j <= NV; j++) { const p = j * (NU + 1), q = p + NU, v = new V3(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize(); n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z); }
  return g;
}
/** Paint and matching bump map, seen from above: stripes, shut lines, vents, rivets, fine scratches and road dust. */
function paint(base = '#0049c0') {
  const W = 2048, H = 2048, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, a = mk(), b = mk(), g = a.getContext('2d'), h = b.getContext('2d'), X = x => (x + .5) * W, Z = z => (.5 - z / 1.74) * H, R = Math.random;
  g.fillStyle = base; g.fillRect(0, 0, W, H); h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
  for (const s of [-1, 1]) { const l = Math.min(X(s * .05), X(s * .165)), w = W * .115; g.fillStyle = '#fbfbf6'; g.fillRect(l, 0, w, H); g.fillStyle = '#fbfbf6'; for (const q of [l - 14, l + w + 8]) g.fillRect(q, 0, 6, H); }
  const line = f => { h.strokeStyle = '#1c1c1c'; h.lineWidth = 7; h.beginPath(); f(h); h.stroke(); g.strokeStyle = 'rgba(4,10,30,.85)'; g.lineWidth = 4; g.beginPath(); f(g); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.save(); g.translate(3, 3); g.beginPath(); f(g); g.stroke(); g.restore(); };
  const box = (x0, z0, x1, z1, r) => line(c => c.roundRect(X(x0), Z(z1), X(x1) - X(x0), Z(z0) - Z(z1), r));
  box(-.255, .47, .255, .80, 60); box(-.27, -.74, .27, -.30, 70); // boot and bonnet lids
  for (const s of [-1, 1]) { line(c => { c.moveTo(X(s * .33), Z(-.2)); c.lineTo(X(s * .5), Z(-.2)); }); line(c => { c.moveTo(X(s * .33), Z(.24)); c.lineTo(X(s * .5), Z(.24)); });
    for (let i = 0; i < 6; i++) { const x = X(s * .21) - 32, y = Z(.52 + i * .022); g.fillStyle = '#060a14'; g.beginPath(); g.roundRect(x, y, 64, 9, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 4, y + 10, 56, 2); h.fillStyle = '#101010'; h.fillRect(x, y, 64, 9); h.fillStyle = '#d0d0d0'; h.fillRect(x, y - 7, 64, 6); } }
  for (const [x, z] of [[-.235, .49], [.235, .49], [-.235, .78], [.235, .78], [-.245, -.33], [.245, -.33], [-.245, -.71], [.245, -.71]]) { const u = X(x), v = Z(z), q = g.createRadialGradient(u - 2, v - 3, 0, u, v, 9); q.addColorStop(0, '#fff'); q.addColorStop(.7, '#9aa3ab'); q.addColorStop(1, '#30363c'); g.fillStyle = q; g.beginPath(); g.arc(u, v, 9, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(u - 6, v - 1, 12, 2); h.fillStyle = '#e0e0e0'; h.beginPath(); h.arc(u, v, 9, 0, 7); h.fill(); }
  for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, l = 10 + R() * 70, t = R() * 6; g.strokeStyle = `rgba(255,255,255,${(.03 + R() * .10).toFixed(3)})`; g.lineWidth = .7 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
  for (let i = 0; i < 5200; i++) { const y = R(), k = y > .84 || y < .10 ? 1 : .22; g.fillStyle = `rgba(150,118,84,${(R() * .30 * k).toFixed(3)})`; g.beginPath(); g.ellipse(R() * W, y * H, .8 + R() * 5, .8 + R() * 3, R() * 3, 0, 7); g.fill(); }
  return [a, b].map((c, i) => { const t = new THREE.CanvasTexture(c); t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 16; return t; });
}
export const paintMap = c => paint(c)[0];
function plate() { const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#ffc914'; g.fillRect(0, 0, 512, 192); g.strokeStyle = '#16181c'; g.lineWidth = 9; g.beginPath(); g.roundRect(14, 14, 484, 164, 22); g.stroke(); g.fillStyle = '#16181c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 112px "Baloo 2",sans-serif'; g.fillText('TOY 1', 256, 106); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
/** Woven cloth, used as a bump map. */
function weave() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = (x + y) % 2, k = o ? g.createLinearGradient(x * 8, 0, x * 8 + 8, 0) : g.createLinearGradient(0, y * 8, 0, y * 8 + 8); k.addColorStop(0, '#333'); k.addColorStop(.5, o ? '#fff' : '#ccc'); k.addColorStop(1, '#333'); g.fillStyle = k; g.fillRect(x * 8, y * 8, 8, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); t.anisotropy = 8; return t; }

/** Builds one of the cars in the garage (see vehicles.js); the blue buggy is made here. */
export function buildCar(kind = 'buggy') {
  const P = (o, mud = 1) => patch(new THREE.MeshPhysicalMaterial({ envMapIntensity: 1.35, ...o }), { mud });
  const buggy = kind === 'buggy' || kind === 'gold', pt = kind === 'buggy' ? paint() : [], wv = weave();
  const M = {
    body: P({ map: pt[0] ?? null, bumpMap: pt[1] ?? null, bumpScale: 1.6, roughness: .32, clearcoat: 1, clearcoatRoughness: .07 }),
    red: P({ color: 0xd3101c, roughness: .3, clearcoat: .8 }), chrome: P({ color: 0xe8edf0, metalness: 1, roughness: .16 }),
    white: P({ color: 0xf4f3ec, roughness: .4 }), black: P({ color: 0x0b0b0c, roughness: .55 }), tyre: P({ color: 0x17171a, roughness: .88 }),
    rim: P({ color: 0xe8edf0, metalness: 1, roughness: .16 }, .6),
    amber: P({ color: 0xff8400, roughness: .2, clearcoat: 1, emissive: 0x9a3c00, envMapIntensity: .7 }), rlamp: P({ color: 0xe01010, roughness: .2, emissive: 0x700000 }),
    skin: P({ color: 0xe2b48e, roughness: .6 }, 0), vest: P({ color: 0xd0151a, roughness: .8, bumpMap: wv, bumpScale: 1.5 }, 0), shirt: P({ color: 0xefe6d6, roughness: .9, bumpMap: wv, bumpScale: 1.5 }, 0), hair: P({ color: 0x3a2010, roughness: .7 }, 0), strap: P({ color: 0x3b2a1c, roughness: .65 }, 0),
    teal: P({ color: 0x0f8fd0, roughness: .8, bumpMap: wv, bumpScale: 1.2 }, 0), lime: P({ color: 0x2fc45a, roughness: .8, bumpMap: wv, bumpScale: 1.2 }, 0),
  };
  if (kind === 'gold') { Object.assign(M.body, { metalness: 1, roughness: .2, clearcoat: .6, envMapIntensity: 1.7 }); M.body.color.set(0xffb52e); M.red.color.set(0x14161c); M.chrome.color.set(0xffd98a); }
  const bucket = new Map(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  const add = (list, mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(m4.compose(new V3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new V3(sx, sy, sz)));
    if (!list.has(mat)) list.set(mat, []); list.get(mat).push(g);
  };
  const bake = list => { const G = new THREE.Group(); for (const [mat, gs] of list) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.castShadow = m.receiveShadow = true; G.add(m); } return G; };
  const tube = (pts, r, closed = false, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), closed, 'catmullrom', .35), n, r, 9, closed);
  const cyl = (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n), sph = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b), PI = Math.PI;
  const A = (mat, g, ...t) => add(bucket, mat, g, ...t);

  const spec = buggy ? { seat: [0, .5, .12], hc: .35, wheels: [-.53, .53].flatMap(z => [-1, 1].map(s => [s * .425, z, .212, z < 0, 'tyre', 1])) } : BUILD[kind]({ M, P, A, tube, cyl, sph, bake, add });
  if (buggy) {
  const bg = bodyGeometry(), top = (x, z) => { const p = bg.attributes.position; let k = 0, e = 9; for (let i = 0; i < p.count; i++) { if (p.getY(i) < .34) continue; const d = Math.hypot(p.getX(i) - x, p.getZ(i) - z); if (d < e) { e = d; k = i; } } return p.getY(k); };
  A(M.body, bg.clone());
  // plate, badge, boot handle and hinges, lamp rims, filler cap, wing mirrors
  A(P({ map: plate(), roughness: .4, clearcoat: .5 }), new THREE.PlaneGeometry(.20, .075), 0, .243, .909, -.12); A(M.black, new THREE.BoxGeometry(.212, .086, .06), 0, .243, .878, -.12); for (const s of [-1, 1]) for (const q of [-1, 1]) A(M.chrome, cyl(.006, .006, .006, 10), s * .092, .243 + q * .029, .911 - q * .003, PI / 2);
  A(M.chrome, tube([[-.05, top(-.05, .76) - .004, .76], [-.04, top(0, .76) + .018, .765], [.04, top(0, .76) + .018, .765], [.05, top(.05, .76) - .004, .76]], .007, false, 24));
  for (const s of [-1, 1]) { A(M.chrome, new THREE.BoxGeometry(.05, .012, .04), s * .16, top(s * .16, .475) + .003, .475); A(M.chrome, cyl(.008, .008, .056, 10), s * .16, top(s * .16, .455) + .006, .455, 0, 0, PI / 2);
    A(M.chrome, new THREE.TorusGeometry(.032, .006, 8, 24), s * .315, .40, .778); for (const y of [.235, .29]) A(M.black, cyl(.007, .007, .006, 6), s * .25, y, .876, PI / 2);
    A(M.chrome, cyl(.006, .006, .08, 8), s * .345, .61, -.17, 0, 0, -s * .5); A(M.red, sph(.034), s * .372, .65, -.17, 0, 0, 0, 1, .75, .5); A(M.chrome, sph(.028), s * .372, .65, -.158, 0, 0, 0, 1, .75, .35); }
  A(M.chrome, cyl(.030, .033, .016, 24), .31, top(.31, .30) + .004, .33); A(M.black, new THREE.TorusGeometry(.020, .003, 6, 20), .31, top(.31, .30) + .013, .33, PI / 2);
  A(M.black, new THREE.BoxGeometry(.7, .1, 1.35), 0, .17, 0);
  A(M.red, tube([[-.3, .575, -.2], [-.31, .585, .1], [-.3, .585, .34], [0, .605, .385], [.3, .585, .34], [.31, .585, .1], [.3, .575, -.2], [0, .59, -.26]], .017, true, 70)); // cockpit trim
  A(M.red, tube([[-.35, .60, .40], [-.2, .605, .425], [.2, .605, .425], [.35, .60, .40]], .022)); // rear bar
  A(M.chrome, tube([[-.34, .56, .36], [-.29, .70, .32], [-.24, .795, .29], [0, .81, .285], [.24, .795, .29], [.29, .70, .32], [.34, .56, .36]], .016, false, 60)); // roll hoop
  A(M.chrome, tube([[-.3, .56, -.2], [-.27, .73, -.13], [0, .755, -.12], [.27, .73, -.13], [.3, .56, -.2]], .012, false, 50)); // windscreen
  // tail: smile bumper, lower plate, exhausts, lamps on red pods with twin pipes
  A(M.chrome, tube([[-.235, .405, .872], [-.15, .365, .895], [0, .338, .902], [.15, .365, .895], [.235, .405, .872]], .017));
  A(M.chrome, sph(.024), -.235, .405, .872); A(M.chrome, sph(.024), .235, .405, .872);
  A(M.chrome, new THREE.BoxGeometry(.58, .07, .05), 0, .262, .83);
  for (const s of [-1, 1]) {
    A(M.chrome, new THREE.BoxGeometry(.075, .095, .07), s * .25, .262, .84);
    A(M.white, cyl(.036, .036, .1), s * .15, .2, .86, PI / 2); A(M.black, cyl(.025, .025, .012), s * .15, .2, .912, PI / 2);
    A(M.rlamp, sph(.03), s * .315, .40, .775);
    A(M.red, new THREE.CapsuleGeometry(.05, .1, 6, 14), s * .415, .57, .44, PI / 2);
    A(M.chrome, cyl(.074, .06, .05), s * .395, .565, .53, PI / 2); A(M.chrome, new THREE.TorusGeometry(.069, .011, 10, 32), s * .395, .565, .556); A(M.chrome, new THREE.TorusGeometry(.03, .006, 8, 24), s * .395, .565, .574); A(M.amber, sph(.062), s * .395, .565, .552, 0, 0, 0, 1, 1, .45);
    for (const [dx, dy] of [[.075, .085], [.105, -.012]]) { A(M.red, cyl(.03, .03, .16, 16), s * (.4 + dx), .6 + dy, .43, PI / 2); A(M.white, cyl(.034, .034, .03, 18), s * (.4 + dx), .6 + dy, .52, PI / 2); A(M.black, cyl(.023, .023, .006, 16), s * (.4 + dx), .6 + dy, .538, PI / 2); }
    A(M.chrome, cyl(.068, .05, .05), s * .27, .43, -.80, PI / 2); A(M.white, sph(.06), s * .27, .43, -.822, 0, 0, 0, 1, 1, .45);
    A(M.chrome, tube([[s * .30, .2, -.28], [s * .43, .2, -.2], [s * .43, .2, .2], [s * .30, .2, .28]], .016));
    for (const z of [-.53, .53]) A(M.black, cyl(.215, .215, .1, 30), s * .335, .215, z, 0, 0, PI / 2);
  }
  A(M.chrome, tube([[-.3, .3, -.86], [0, .27, -.915], [.3, .3, -.86]], .022));
  A(M.black, new THREE.BoxGeometry(.3, .09, .02), 0, .37, -.862);
  A(M.black, sph(.05, 16, 8), 0, .52, -.55, 0, 0, 0, 1.4, .5, 1.6);
  // underside, seen when the car flips
  A(M.chrome, new THREE.BoxGeometry(.3, .02, .5), 0, .115, 0); for (const s of [-1, 1]) A(M.chrome, tube([[s * .15, .13, -.3], [s * .19, .105, .1], [s * .15, .13, .8]], .022));
  for (const z of [-.53, .53]) { A(M.chrome, cyl(.022, .022, .78, 10), 0, .2, z, 0, 0, PI / 2); A(M.black, new THREE.BoxGeometry(.2, .1, .2), 0, .16, z); for (const s of [-1, 1]) A(M.red, cyl(.03, .03, .2, 10), s * .25, .17, z, .5, 0, 0); }
  // seat
  A(M.red, new THREE.CapsuleGeometry(.075, .13, 6, 16), 0, .54, .265, 0, 0, PI / 2, 2.1, 1, .7); A(M.red, new THREE.BoxGeometry(.28, .09, .27), 0, .33, .13);
  A(M.black, new THREE.TorusGeometry(.075, .012, 8, 26), 0, .53, -.09, -.45);
  }
  const body = bake(bucket); if (spec.extra) body.add(...spec.extra);

  // antenna with a red ball, bends as the car accelerates
  const ant = new THREE.Group(); ant.position.set(.33, .56, .30); if (buggy) body.add(ant); const aseg = []; let par = ant; ant.visible = buggy;
  for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.position.y = i ? .085 : 0; const m = new THREE.Mesh(cyl(.0075, .0085, .088, 7).translate(0, .043, 0), M.black); m.castShadow = true; s.add(m); par.add(s); par = s; aseg.push(s); }
  const ball = new THREE.Mesh(sph(.036), M.red); ball.position.y = .1; ball.castShadow = true; par.add(ball);

  // wheels
  const wl = new Map(), W = (mat, g, ...t) => add(wl, mat, g, ...t);
  const prof = [[.105, -.08], [.17, -.085], [.196, -.074], [.207, -.052], [.209, 0], [.207, .052], [.196, .074], [.17, .085], [.105, .08]].map(p => new THREE.Vector2(...p));
  W(M.tyre, new THREE.LatheGeometry(prof, 64), 0, 0, 0, 0, 0, PI / 2);
  for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2, at = (g, x, o, r, ry = 0) => W(M.tyre, g, x, Math.cos(a + o) * r, Math.sin(a + o) * r, a + o, ry, 0);
    for (const s of [-1, 1]) { at(new THREE.BoxGeometry(.036, .02, .030), s * .062, s * .05, .211, s * .3); at(new THREE.BoxGeometry(.026, .02, .021), s * .021, s * .05 + .11, .212, s * .5); at(new THREE.BoxGeometry(.014, .034, .018), s * .080, s * .05, .188); at(new THREE.BoxGeometry(.004, .028, .004), s * .0855, .05, .150); } } // chunky tread, shoulder lugs, sidewall ribs
  for (const s of [-1, 1]) for (const r of [.134, .166]) W(M.tyre, new THREE.TorusGeometry(r, .0035, 6, 48), s * .0845, 0, 0, 0, PI / 2);
  for (const s of [-1, 1]) {
    W(M.rim, new THREE.TorusGeometry(.108, .012, 8, 32), s * .075, 0, 0, 0, PI / 2); W(M.chrome, cyl(.03, .034, .04), s * .065, 0, 0, 0, 0, PI / 2); W(M.red, cyl(.018, .018, .01), s * .088, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PI * 2; W(M.black, cyl(.006, .006, .01, 6), s * .078, Math.cos(a) * .088, Math.sin(a) * .088, 0, 0, PI / 2); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; W(M.rim, new THREE.BoxGeometry(.018, .1, .024), s * .06, Math.cos(a) * .058, Math.sin(a) * .058, a); }
  }
  W(M.black, cyl(.104, .104, .09), 0, 0, 0, 0, 0, PI / 2);
  const wheelProto = bake(wl), wheels = [];
  const spoke = kind === 'rickshaw' && BUILD.spokeWheel({ M, P, bake, add, cyl });
  for (const [x, z, r, front, style, wide] of spec.wheels) { const h = new THREE.Group(), w = (style === 'spoke' ? spoke : wheelProto).clone(); if (style === 'tyre') w.scale.set(wide, r / .212, r / .212); h.position.set(x, r, z); h.add(w); h.spin = w; h.front = front; h.by = r; h.r = r; wheels.push(h); }

  // driver
  const dl = new Map(), D = (mat, g, ...t) => add(dl, mat, g, ...t), limb = (mat, r, l, ...t) => D(mat, new THREE.CapsuleGeometry(r, l, 5, 12), ...t);
  D(M.shirt, new THREE.CapsuleGeometry(.078, .1, 6, 16), 0, .15, 0, 0, 0, 0, 1.15, 1, .85); D(M.vest, new THREE.CapsuleGeometry(.083, .055, 6, 16), 0, .125, 0, 0, 0, 0, 1.12, 1, .87);
  limb(M.skin, .03, .03, 0, .27, 0); D(M.skin, sph(.078, 24, 18), 0, .345, 0, 0, 0, 0, .95, 1.05, 1); D(M.skin, sph(.015), -.075, .345, 0); D(M.skin, sph(.015), .075, .345, 0); D(M.skin, sph(.014), 0, .34, -.078);
  D(M.black, sph(.01), -.028, .36, -.071); D(M.black, sph(.01), .028, .36, -.071);
  for (let i = 0; i < 6; i++) D(i % 2 ? M.lime : M.teal, new THREE.SphereGeometry(.084, 6, 12, i * PI / 3, PI / 3, 0, PI * .5), 0, .362, 0, -.16, 0, 0);
  D(M.teal, new THREE.TorusGeometry(.081, .011, 8, 28), 0, .366, 0, PI / 2 - .16); D(M.red, sph(.016), 0, .45, .012);
  for (let i = 0; i < 3; i++) D(M.shirt, new THREE.TorusGeometry(.0848, .0014, 5, 40, PI), 0, .362, 0, 0, i * PI / 3 + .1, 0); // cap seams
  D(M.teal, new THREE.CylinderGeometry(.075, .082, .010, 28, 1, false, PI * .62, PI * .76), 0, .372, -.040, .16, 0, 0, 1, 1, 1.25);
  D(M.hair, new THREE.SphereGeometry(.082, 28, 16, PI, PI, PI * .45, PI * .27), 0, .350, .004, 0, PI, 0); for (let i = 0; i < 13; i++) { const a = (i / 12 - .5) * 2.7; D(M.hair, new THREE.ConeGeometry(.013, .045, 6), Math.sin(a) * .073, .303 + Math.abs(a) * .012, Math.cos(a) * .073 + .003, PI + .15, 0, Math.sin(a) * .2); }
  for (const s of [-1, 1]) { D(M.strap, new THREE.TorusGeometry(.089, .008, 6, 30, PI * 1.05), s * .042, .13, 0, 0, PI / 2, 0, .9, 1.62, 1); D(M.chrome, new THREE.BoxGeometry(.02, .016, .006), s * .042, .17, .080, .2, 0, 0); } D(M.strap, new THREE.TorusGeometry(.0935, .009, 6, 36), 0, .078, 0, PI / 2, 0, 0, 1.06, .84, 1);
  const driver = bake(dl); driver.position.set(...spec.seat); driver.scale.setScalar(spec.sc ?? 1);
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * .095, .2, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .15, 5, 10).translate(0, -.09, 0), M.shirt), h = new THREE.Mesh(sph(.03, 12, 10).translate(0, -.195, 0), M.skin); a.castShadow = h.castShadow = true; arm.add(a, h); arm.rotation.set(1.25, 0, s * .22); driver.add(arm); limbs.push(arm);
    const leg = new THREE.Group(); leg.position.set(s * .045, .05, 0); const l = new THREE.Mesh(new THREE.CapsuleGeometry(.032, .17, 5, 10).translate(0, -.1, 0), M.skin), f = new THREE.Mesh(sph(.036, 12, 10).translate(0, -.225, -.02), M.black); l.castShadow = f.castShadow = true; leg.add(l, f); leg.rotation.x = 1.45; driver.add(leg); limbs.push(leg);
  }
  const root = new THREE.Group(), tilt = new THREE.Group(); root.rotation.order = 'YXZ'; tilt.add(body, driver, ...wheels); root.add(tilt);
  return { kind, mats: { rim: M.rim, body: M.body, main: spec.main ?? (kind === 'gold' ? [M.body] : []) }, seat: spec.seat, hc: spec.hc, arm: spec.arm ?? 1.25, leg: spec.legs?.[0] ?? 1.45, anim: spec.anim, root, tilt, body, wheels, driver, limbs, aseg, ax: 0, az: 0, avx: 0, avz: 0 };
}

/** Two tread ribbons that follow the rear wheels. */
export class Tracks {
  constructor(scene) {
    this.N = 150; const n = this.N * 4; this.soil = { col: [.05, .02, .01], kind: 0 }; this.g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['uv', 2], ['aA', 1], ['aC', 4]]) this.g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    const id = []; for (let i = 0; i < this.N - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o; id.push(a, a + 1, a + 4, a + 4, a + 1, a + 5); } this.g.setIndex(id);
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#8f8f8f'; x.fillRect(4, 0, 56, 64); x.fillStyle = '#f4f4f4'; for (const [a, w] of [[4, 9], [17, 13], [34, 13], [51, 9]]) x.fillRect(a, 0, w, 64); x.fillStyle = 'rgba(70,70,70,.75)'; for (let i = 0; i < 8; i++) { x.fillRect(4, i * 8 + 1, 9, 2); x.fillRect(51, i * 8 + 5, 9, 2); if (i % 2) { x.fillRect(17, i * 8 + 3, 13, 2); x.fillRect(34, i * 8, 13, 2); } } // ribs along the tyre, small blocks across
    const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { t: { value: t }, lum: { value: 1 } },
      vertexShader: 'attribute float aA; attribute vec4 aC; varying vec2 u; varying float a; varying vec4 c; void main(){ u=uv; a=aA; c=aC; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      // aC.w: 0 a dry print, 1 mud or paint carried on the wheels, 2 water
      fragmentShader: `uniform sampler2D t; uniform float lum; varying vec2 u; varying float a; varying vec4 c;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float k=texture2D(t,u).r, e=smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x), b=n(u*vec2(7.,9.))*.55+n(u*vec2(17.,23.))*.45;
          if(c.w<.5){ gl_FragColor=vec4(c.rgb*lum,a*k*e); return; }
          if(c.w<1.5){ float q=.10*(n(u*vec2(1.5,5.))-.4), w=smoothstep(q-.02,q+.12,u.x)*smoothstep(1.02-q,.88-q,u.x), cov=smoothstep(1.02-a*1.15,1.18-a*.95,b*.72+k*.42), rim=smoothstep(.22,.06,u.x)+smoothstep(.78,.94,u.x); gl_FragColor=vec4(c.rgb*lum*(.45+.95*k*b+1.1*rim*b*b),w*min(1.,cov*1.25)*min(1.,a*2.5)); return; }
          gl_FragColor=vec4(c.rgb*lum,e*smoothstep(.75-a*.8,1.05-a*.55,b*.6+k*.45)*.46*min(1.,a*2.)); }` });
    this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.reset();
  }
  reset() { this.pts = []; this.v = 0; this.last = null; this.g.attributes.aA.array.fill(0); this.g.attributes.aA.needsUpdate = true; }
  /** Moves every mark, for the change of world in the tunnel. */
  shift(dx, dy, dd) { for (const p of this.pts) if (p) for (let k = 0; k < 4; k++) { p[0][k * 4] += dx; p[0][k * 4 + 1] += dy; p[0][k * 4 + 2] += dd; } if (this.last) { this.last[0] += dx; this.last[1] -= dd; } }
  update(x, d, h, ground, on, strength, ink = this.soil) {
    if (!this.last || Math.hypot(x - this.last[0], d - this.last[1]) > .24) { if (this.last) this.v += .24 * 2.6; this.last = [x, d]; this.pts.push(null); if (this.pts.length > this.N) this.pts.shift(); }
    const row = [], c = Math.cos(h), s = Math.sin(h);
    for (const o of [-.51, -.34, .34, .51]) { const px = x + o * c - s * .5, pd = d - o * s - c * .5, y = ground(px, pd); row.push(px, (y ?? -99) + .012, -pd, on && y != null ? strength : 0); }
    if (!this.pts.length) this.pts.push(null); this.pts[this.pts.length - 1] = [row, this.v + (this.last ? Math.hypot(x - this.last[0], d - this.last[1]) * 2.6 : 0), ink.col, ink.kind];
    const P = this.g.attributes.position.array, Q = this.g.attributes.uv.array, A = this.g.attributes.aA.array, K = this.g.attributes.aC.array, n = this.pts.length; let lastRow = null;
    for (let i = 0; i < this.N; i++) { const p = this.pts[Math.min(i, n - 1)], edge = Math.min(1, i / 24);
      for (let k = 0; k < 4; k++) { const j = i * 4 + k; let y = p[0][k * 4 + 1], a = p[0][k * 4 + 3]; if (y < -50) { y = lastRow ? P[(j - 4) * 3 + 1] : 0; a = 0; }
        P[j * 3] = p[0][k * 4]; P[j * 3 + 1] = y; P[j * 3 + 2] = p[0][k * 4 + 2]; Q[j * 2] = k % 2; Q[j * 2 + 1] = p[1]; A[j] = a * edge; K[j * 4] = p[2][0]; K[j * 4 + 1] = p[2][1]; K[j * 4 + 2] = p[2][2]; K[j * 4 + 3] = p[3]; } lastRow = p; }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

/** Dirt, dust, water spray, smoke and leaf bits. */
export class Particles {
  constructor(scene, n = 1100) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.g = new THREE.BufferGeometry();
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); this.g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 } },
      vertexShader: 'attribute vec4 c; attribute vec2 s; uniform float h; varying vec4 k; varying float f,q; void main(){ k=c; f=s.y; q=fract(float(gl_VertexID)*.618); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=s.x*h*projectionMatrix[1][1]*.5/max(.1,-p.z)*(f>1.5?2.6:1.); }',
      // f: 0 a crumb with a broken outline, 1 a soft puff, 2 a glint of light, between .3 and .9 a drop of water
      fragmentShader: `varying vec4 k; varying float f,q; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard;
        if(f>1.5){ float a=q*3.; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; float g=max(0.,1.-abs(p.x))*max(0.,1.-abs(p.y)); g=pow(g,7.)+.55*pow(max(0.,1.-abs(p.x)*9.)*(1.-r),2.)+.55*pow(max(0.,1.-abs(p.y)*9.)*(1.-r),2.); gl_FragColor=vec4(k.rgb*1.5+.35,min(1.,g*1.5)*k.a); return; }
        if(f<.25){ float a=atan(p.y,p.x)+q*40.; float e=.62+.16*sin(a*2.+q*9.)+.10*sin(a*3.+q*31.)+.06*sin(a*7.+q*17.); float d=sqrt(r)/e; if(d>1.) discard; vec2 n=p/e+.35*vec2(sin(a*3.),cos(a*4.)); float l=.55+.65*clamp(-n.y*.8-n.x*.5+.25,0.,1.); gl_FragColor=vec4(k.rgb*l*(.7+.6*q),k.a*smoothstep(1.,.86,d)); return; }
        if(f<.9){ float e=smoothstep(.25,.95,r), hi=smoothstep(.16,.04,dot(p-vec2(-.32,-.38),p-vec2(-.32,-.38))); hi*=min(1.,.12+dot(k.rgb,vec3(.5))); gl_FragColor=vec4(k.rgb*(.55+.55*max(0.,p.y))+hi,(.16+.50*e*(.45+.55*max(0.,p.y+.3))+hi*.9)*smoothstep(1.,.86,r)*min(1.,k.a*1.25)); return; }
        float a=mix(smoothstep(1.,.7,r),(1.-r)*(1.-r),f), l=mix(.65+.5*(-p.y-p.x*.6)*.7,1.,f); gl_FragColor=vec4(k.rgb*l,k.a*a); }` });
    this.o = new THREE.Points(this.g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 4; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, size, life, col, a = 1, soft = 0, grav = 14, grow = 0) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, col, a, soft, grav, grow }); }
  shift(dx, dy, dd) { for (const p of this.p) if (p.life > 0) { p.x += dx; p.y += dy; p.z += dd; } }
  update(dt, h) {
    this.m.uniforms.h.value = h; const P = this.g.attributes.position.array, C = this.g.attributes.c.array, S = this.g.attributes.s.array;
    this.p.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; const t = Math.max(0, p.life / p.max); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; C.set(p.col, i * 4); C[i * 4 + 3] = p.a * Math.min(1, t * 2.2); S[i * 2] = p.size; S[i * 2 + 1] = p.soft; } else S[i * 2] = 0; });
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}
