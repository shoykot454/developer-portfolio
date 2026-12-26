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
function paint() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; // stripes, edge lines and a little road dust
  const g = c.getContext('2d'), X = x => (x + .5) * 1024;
  g.fillStyle = '#0b52cc'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#fbfbf6'; for (const s of [-1, 1]) { const a = X(s * .05), b = X(s * .165); g.fillRect(Math.min(a, b), 0, Math.abs(b - a), 256); }
  for (let i = 0; i < 900; i++) { const y = Math.random(), k = y > .8 || y < .16 ? 1 : .25; g.fillStyle = `rgba(150,118,84,${(Math.random() * .16 * k).toFixed(3)})`; g.beginPath(); g.ellipse(Math.random() * 1024, y * 256, 1 + Math.random() * 7, .6 + Math.random() * 1.6, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Builds one of the cars in the garage (see vehicles.js); the blue buggy is made here. */
export function buildCar(kind = 'buggy') {
  const P = o => patch(new THREE.MeshPhysicalMaterial({ envMapIntensity: 1.35, ...o }));
  const M = {
    body: P({ map: paint(), roughness: .32, clearcoat: 1, clearcoatRoughness: .07 }),
    red: P({ color: 0xd3101c, roughness: .3, clearcoat: .8 }), chrome: P({ color: 0xe8edf0, metalness: 1, roughness: .16 }),
    white: P({ color: 0xf4f3ec, roughness: .4 }), black: P({ color: 0x0b0b0c, roughness: .55 }), tyre: P({ color: 0x17171a, roughness: .88 }),
    amber: P({ color: 0xff8400, roughness: .2, clearcoat: 1, emissive: 0x9a3c00, envMapIntensity: .7 }), rlamp: P({ color: 0xe01010, roughness: .2, emissive: 0x700000 }),
    skin: P({ color: 0xe2b48e, roughness: .6 }), vest: P({ color: 0xd0151a, roughness: .7 }), shirt: P({ color: 0xefe6d6, roughness: .8 }),
    teal: P({ color: 0x0f8fd0, roughness: .55 }), lime: P({ color: 0x2fc45a, roughness: .55 }),
  };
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

  const spec = kind === 'buggy' ? { seat: [0, .5, .12], hc: .35, wheels: [-.53, .53].flatMap(z => [-1, 1].map(s => [s * .425, z, .212, z < 0, 'tyre', 1])) } : BUILD[kind]({ M, P, A, tube, cyl, sph, bake, add });
  if (kind === 'buggy') {
  A(M.body, bodyGeometry());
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
  const ant = new THREE.Group(); ant.position.set(.33, .56, .30); if (kind === 'buggy') body.add(ant); const aseg = []; let par = ant; ant.visible = kind === 'buggy';
  for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.position.y = i ? .085 : 0; const m = new THREE.Mesh(cyl(.0075, .0085, .088, 7).translate(0, .043, 0), M.black); m.castShadow = true; s.add(m); par.add(s); par = s; aseg.push(s); }
  const ball = new THREE.Mesh(sph(.036), M.red); ball.position.y = .1; ball.castShadow = true; par.add(ball);

  // wheels
  const wl = new Map(), W = (mat, g, ...t) => add(wl, mat, g, ...t);
  const prof = [[.105, -.08], [.17, -.085], [.196, -.074], [.207, -.052], [.209, 0], [.207, .052], [.196, .074], [.17, .085], [.105, .08]].map(p => new THREE.Vector2(...p));
  W(M.tyre, new THREE.LatheGeometry(prof, 40), 0, 0, 0, 0, 0, PI / 2);
  for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; for (const s of [-1, 1]) W(M.tyre, new THREE.BoxGeometry(.075, .02, .024), s * .042, Math.cos(a + s * .06) * .211, Math.sin(a + s * .06) * .211, a, s * .35, 0); }
  for (const s of [-1, 1]) {
    W(M.chrome, new THREE.TorusGeometry(.108, .012, 8, 32), s * .075, 0, 0, 0, PI / 2); W(M.chrome, cyl(.03, .034, .04), s * .065, 0, 0, 0, 0, PI / 2);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; W(M.chrome, new THREE.BoxGeometry(.018, .1, .024), s * .06, Math.cos(a) * .058, Math.sin(a) * .058, a); }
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
  const driver = bake(dl); driver.position.set(...spec.seat); driver.scale.setScalar(spec.sc ?? 1);
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * .095, .2, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .15, 5, 10).translate(0, -.09, 0), M.shirt), h = new THREE.Mesh(sph(.03, 12, 10).translate(0, -.195, 0), M.skin); a.castShadow = h.castShadow = true; arm.add(a, h); arm.rotation.set(1.25, 0, s * .22); driver.add(arm); limbs.push(arm);
    const leg = new THREE.Group(); leg.position.set(s * .045, .05, 0); const l = new THREE.Mesh(new THREE.CapsuleGeometry(.032, .17, 5, 10).translate(0, -.1, 0), M.skin), f = new THREE.Mesh(sph(.036, 12, 10).translate(0, -.225, -.02), M.black); l.castShadow = f.castShadow = true; leg.add(l, f); leg.rotation.x = 1.45; driver.add(leg); limbs.push(leg);
  }
  const root = new THREE.Group(), tilt = new THREE.Group(); root.rotation.order = 'YXZ'; tilt.add(body, driver, ...wheels); root.add(tilt);
  return { kind, seat: spec.seat, hc: spec.hc, arm: spec.arm ?? 1.25, leg: spec.legs?.[0] ?? 1.45, anim: spec.anim, root, tilt, body, wheels, driver, limbs, aseg, ax: 0, az: 0, avx: 0, avz: 0 };
}

/** Two tread ribbons that follow the rear wheels. */
export class Tracks {
  constructor(scene) {
    this.N = 150; const n = this.N * 4; this.g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['uv', 2], ['aA', 1]]) this.g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    const id = []; for (let i = 0; i < this.N - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o; id.push(a, a + 1, a + 4, a + 4, a + 1, a + 5); } this.g.setIndex(id);
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#a8a8a8'; x.fillRect(5, 0, 54, 64); x.strokeStyle = '#fff'; x.lineWidth = 9; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(3, i * 32 + 22); x.lineTo(28, i * 32 + 6); x.stroke(); x.beginPath(); x.moveTo(61, i * 32 + 38); x.lineTo(36, i * 32 + 22); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { t: { value: t }, col: { value: new THREE.Color(.05, .02, .008) } },
      vertexShader: 'attribute float aA; varying vec2 u; varying float a; void main(){ u=uv; a=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D t; uniform vec3 col; varying vec2 u; varying float a; void main(){ float k=texture2D(t,u).r; gl_FragColor=vec4(col, a*k*smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x)); }' });
    this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.reset();
  }
  reset() { this.pts = []; this.v = 0; this.last = null; this.g.attributes.aA.array.fill(0); this.g.attributes.aA.needsUpdate = true; }
  update(x, d, h, ground, on, strength) {
    if (!this.last || Math.hypot(x - this.last[0], d - this.last[1]) > .24) { if (this.last) this.v += .24 * 2.6; this.last = [x, d]; this.pts.push(null); if (this.pts.length > this.N) this.pts.shift(); }
    const row = [], c = Math.cos(h), s = Math.sin(h);
    for (const o of [-.51, -.34, .34, .51]) { const px = x + o * c - s * .5, pd = d - o * s - c * .5, y = ground(px, pd); row.push(px, (y ?? -99) + .012, -pd, on && y != null ? strength : 0); }
    if (!this.pts.length) this.pts.push(null); this.pts[this.pts.length - 1] = [row, this.v + (this.last ? Math.hypot(x - this.last[0], d - this.last[1]) * 2.6 : 0)];
    const P = this.g.attributes.position.array, Q = this.g.attributes.uv.array, A = this.g.attributes.aA.array, n = this.pts.length; let lastRow = null;
    for (let i = 0; i < this.N; i++) { const p = this.pts[Math.min(i, n - 1)], edge = Math.min(1, i / 24);
      for (let k = 0; k < 4; k++) { const j = i * 4 + k; let y = p[0][k * 4 + 1], a = p[0][k * 4 + 3]; if (y < -50) { y = lastRow ? P[(j - 4) * 3 + 1] : 0; a = 0; }
        P[j * 3] = p[0][k * 4]; P[j * 3 + 1] = y; P[j * 3 + 2] = p[0][k * 4 + 2]; Q[j * 2] = k % 2; Q[j * 2 + 1] = p[1]; A[j] = a * edge; } lastRow = p; }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

/** Dirt, dust, water spray, smoke and leaf bits. */
export class Particles {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.g = new THREE.BufferGeometry();
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); this.g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 } },
      vertexShader: 'attribute vec4 c; attribute vec2 s; uniform float h; varying vec4 k; varying float f; void main(){ k=c; f=s.y; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=s.x*h*projectionMatrix[1][1]*.5/max(.1,-q.z); }',
      fragmentShader: 'varying vec4 k; varying float f; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; float a=mix(smoothstep(1.,.7,r),(1.-r)*(1.-r),f); float l=mix(.65+.5*(-p.y-p.x*.6)*.7,1.,f); gl_FragColor=vec4(k.rgb*l,k.a*a); }' });
    this.o = new THREE.Points(this.g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 4; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, size, life, col, a = 1, soft = 0, grav = 14, grow = 0) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, col, a, soft, grav, grow }); }
  update(dt, h) {
    this.m.uniforms.h.value = h; const P = this.g.attributes.position.array, C = this.g.attributes.c.array, S = this.g.attributes.s.array;
    this.p.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; const t = Math.max(0, p.life / p.max); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; C.set(p.col, i * 4); C[i * 4 + 3] = p.a * Math.min(1, t * 2.2); S[i * 2] = p.size; S[i * 2 + 1] = p.soft; } else S[i * 2] = 0; });
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}
