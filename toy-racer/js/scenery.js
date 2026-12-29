// Two of the worlds around the track, built as recycled chunks.
import { THREE, MAT, QUALITY, TEX, rnd, rr, pick, patch } from './core.js';
import { G, mtx, inst, tint, beam, mergeGeometries, noise } from './props.js';
const PI = Math.PI, LEN = 26, COUNT = 10;
export const lod = (n, o) => { o.name = n; return o; }; // 'hi' parts are drawn close to the car, 'lo' parts further away
export const detail = (c, d) => { const a = c.userData.i * LEN - d, hi = a < [46, 24, 12][QUALITY.tier] && a > -34; if (c.userData.hi !== hi) { c.userData.hi = hi; for (const o of c.children) if (o.name) o.visible = (o.name === 'hi') === hi; } };

export function sky(tex, tintHex, k = 1, con = 1) {
  const g = new THREE.SphereGeometry(200, 40, 20, 0, PI * 2, 0, PI * .56), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: tex }, k: { value: k }, n: { value: con }, c: { value: new THREE.Color(tintHex) } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t; uniform float k,n; uniform vec3 c; varying vec2 u; void main(){ vec3 s=texture2D(t,vec2(u.x*2.,u.y)).rgb; s=max(vec3(.02),mix(vec3(.31,.35,.41),s,n)); gl_FragColor=vec4(s*c*k,1.);}' });
  const o = new THREE.Mesh(g, m); o.renderOrder = -10; o.frustumCulled = false; return o;
}
export function envFrom(renderer, stops, spots) { // small lighting rig baked into a reflection map
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: stops.map(c => new THREE.Vector3(...c)) } }, vertexShader: 'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a[4]; varying vec3 p; void main(){ float y=normalize(p).y; vec3 c=y<0.?mix(a[1],a[0],min(1.,-y*2.5)):y<.4?mix(a[1],a[2],smoothstep(.02,.4,y)):mix(a[2],a[3],(y-.4)/.6); gl_FragColor=vec4(c,1.); }' });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), m)); for (const [x, y, z, w, h, v] of spots) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}

export const L = (sun, sunI, dir, hemi, hemiI, envI, gobo, expo, sat, tint, trans = 1) => ({ sun, sunI, dir, hemi, hemiI, envI, gobo, expo, sat, tint, trans });
export class Greenhouse {
  constructor(stage) {
    this.fog = new THREE.Fog(0xdde8e2, 50, 400); this.floorY = -6;
    this.env = envFrom(stage.r, [[.32, .2, .12], [.35, .55, .2], [1.1, 1.25, 1.0], [2.0, 2.3, 2.6]], [[-6, 12, -4, 2, 12, 9], [0, 13, -4, 2, 12, 9], [6, 12, -4, 2, 12, 9], [9, 10, -9, 4, 4, 26]]);
    this.light = { sun: 0xffe6bd, sunI: 4.3, dir: [.62, .9, -.5], hemi: [0xeaf4ff, 0x6a7a34], hemiI: .15, envI: .55, gobo: .95, expo: 1, sat: .95, tint: [1.02, 1.0, .985] };
    this.motes = 1; this.looks = [
      { name: 'The greenhouse', fog: [0xdde8e2, 50, 400], sky: 0xffffff, back: 0xf2ffd8, glass: 0xe6f1fa, glow: 0xf6fbf0, light: { ...this.light, trans: 1 } },
      { name: 'The greenhouse at sunset', fog: [0xeab183, 40, 260], sky: 0xffa062, back: 0xe8a060, glass: 0xffb878, glow: 0xffd2a0, light: L(0xffcf9c, 4.1, [.80, .52, -.42], [0xffc6a4, 0x5c4a2c], .28, .42, .92, 1, 1.02, [1.03, .99, .95], .8) },
      { name: 'Night in the greenhouse', fog: [0x101a30, 16, 120], sky: 0x1c2a52, back: 0x141f30, glass: 0x1c2a4c, glow: 0x8fa8e8, head: 3.4, light: L(0x9fbcff, 1.25, [-.45, .95, -.42], [0x7088d0, 0x1c2a24], .85, .30, .85, 1.35, .92, [.95, 1, 1.08], .10) }];
    this.root = new THREE.Group(); this.sky = sky(TEX.day, 0xffffff, 1.5); this.root.add(this.sky);
    // far wall of plants
    const bt = TEX.backdrop.clone(); bt.repeat.set(4, 2.35); bt.needsUpdate = true; this.back = new THREE.Mesh(new THREE.PlaneGeometry(34, 20), new THREE.MeshBasicMaterial({ map: bt, color: 0xf2ffd8 })); this.back.rotation.y = PI; this.end = this.gable(); this.root.add(this.end, this.back);
    this.wallTex = TEX.backdrop.clone(); this.wallTex.repeat.set(LEN / 9, 1); this.wallTex.needsUpdate = true; this.wallMat = patch(new THREE.MeshStandardMaterial({ map: this.wallTex, roughness: 1, color: 0xb0b0b0 }), { trans: .1 });
    const protos = [0, 1, 2].map(() => this.chunk()); this.items = [];
    for (let i = 0; i < COUNT; i++) { const c = protos[i % 3].clone(); c.userData.i = i - 3; this.items.push(c); this.root.add(c); }
  }
  /** The far end of the house: a bright glass gable with its frame, and rows of tall vines in front of it. */
  look(l) { this.sky.material.uniforms.c.value.set(l.sky); this.back.material.color.set(l.back); this.end.children[0].material.color.set(l.glass); }
  gable() {
    const g = new THREE.Group(), gl = new THREE.Mesh(new THREE.PlaneGeometry(24, 27), new THREE.MeshBasicMaterial({ color: 0xe6f1fa, fog: false })), bar = [], v = [[], []], c = [[], []]; gl.position.set(0, 3, -2); g.add(gl);
    for (let x = -11; x <= 11; x += 2.75) bar.push(new THREE.BoxGeometry(.16, 26, .2).translate(x, 3, -1.6)); for (const y of [-2, 1.5, 5, 7.6, 11]) bar.push(new THREE.BoxGeometry(24, .2, .2).translate(0, y, -1.6)); g.add(new THREE.Mesh(mergeGeometries(bar), new THREE.MeshStandardMaterial({ color: 0x93a2a8, roughness: .6 })));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 17; i++) { const x = (i - 8) * 1.3 + rr(-.4, .4), top = .5 + Math.abs(x) * .55 + rr(-1.2, 2.2) - r * 1.2, k = i & 1; for (let y = top; y > -8; y -= 3.8) { v[k].push(mtx(x, y - 4 - 4, r * 2.2, 1, rr(-.4, .4), 0, rr(-.05, .05)).multiply(new THREE.Matrix4().makeScale(rr(1.7, 2.4), 2.15, 2))); c[k].push(tint(.6 + r * .1, 1.15)); } }
    g.add(...v.map((l, i) => inst(G.strip[i], MAT.vine, l, { colors: c[i], cast: false, receive: false }))); return g;
  }
  chunk() {
    const g = new THREE.Group(), floor = new THREE.Mesh(new THREE.PlaneGeometry(30, LEN), MAT.paving); floor.geometry.rotateX(-PI / 2); { const u = floor.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3.4, u.getY(i) * LEN / 8.8); }
    floor.position.set(0, this.floorY, -LEN / 2); floor.receiveShadow = true; g.add(floor);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 9), this.wallMat); w.rotation.y = -s * PI / 2; w.position.set(s * 10.6, -1.6, -LEN / 2); g.add(w); }
    const strip = [[], []], sc = [[], []], fl = [], ck = [], near = [[], [], []], nc = [[], [], []], leaf = [], lc = [], tom = [], tc = [], pole = [], cal = [], big = [], bc = [], str = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 44; i++) { const row = i % 4, z = -(Math.floor(i / 4) + .5 + rr(-.42, .42)) * LEN / 11, x = s * [6.9, 7.9, 8.9, 9.8][row] + rr(-.35, .35), top = 5.5 + row * 1.7 + 3 * noise(z * .3, row, s) + rr(-1, 1.6), yaw = -s * rr(.15, 1.15); for (let y = top; y > -6; y -= 3.9) { const w = rr(1.9, 2.5), k = pick([0, 1]); strip[k].push(mtx(x + rr(-.15, .15), y - 4.2, z + rr(-.2, .2), 1, yaw + rr(-.3, .3), rr(-.05, .05), rr(-.07, .07)).multiply(new THREE.Matrix4().makeScale(w * (rnd() < .5 ? -1 : 1), 2.15, w))); sc[k].push(tint([.55, .38, .28, .22][row] * rr(.7, 1.2), [1.2, .95, .75, .6][row])); } }
      for (let i = 0; i < 40; i++) { const layer = Math.sqrt(i / 40), x = s * (6.3 + layer * 3.3 + rr(0, .5)), z = -rr(0, LEN), y = -6 + (15.5 - (1 - layer) * 3 + 2.6 * Math.sin(z * 1.45 + s) + 1.6 * Math.sin(z * .72)) * rnd() ** 1.15, sz = rr(2.1, 3.6); leaf.push(mtx(x, y - sz * .35, z, sz, -s * rr(.1, 1.35) + (rnd() < .3 ? s * .9 : 0), rr(-.25, .35), rr(-.6, .6))); lc.push(tint(.16 + .42 * (1 - layer), .5 + .75 * (1 - layer))); }
      for (let i = 0; i < 80; i++) { const x = s * rr(6.0, 7.5), y = i < 56 ? rr(-3, 6.5) : rr(-5.5, 11), z = -rr(0, LEN); near[i % 3].push(mtx(x, y, z, rr(1.5, 2.5), -s * PI / 2 + rr(-.8, .8), rr(-.3, .35), rr(-.25, .25))); nc[i % 3].push(tint(.28, 1.15)); }
      for (let i = 0; i < 12; i++) { const x = s * rr(6.0, 7.6), y = rr(-4, 9), z = -rr(0, LEN), sz = rr(1.2, 2); big.push(mtx(x, y - sz * .5, z, sz, -s * rr(.2, 1.2), rr(0, .5), rr(-.5, .5))); bc.push(tint(.8, 1.15)); }
      for (let i = 0; i < 11; i++) { const x = s * rr(5.8, 7.3), y = rr(-3, 9), z = -rr(0, LEN), n = 2 + Math.floor(rnd() * 5), un = rnd() < .22; for (let k = 0; k < n; k++) { const q = rr(.28, .46), X = x + rr(-.35, .35), Y = y - k * .4, Z = z + rr(-.35, .35); tom.push(mtx(X, Y, Z, q)); tc.push(un ? new THREE.Color(.25, 6.5, 2.4) : new THREE.Color(1, rr(.8, 2), 1)); cal.push(mtx(X, Y, Z, q, rnd() * 6)); } }
      for (let i = 0; i < 34; i++) { fl.push(mtx(s * rr(5.8, 7.0), rr(-3, 8.5), -rr(0, LEN), rr(.35, .62), -s * PI / 2 + rr(-.7, .7), rr(-.6, .4), rnd() * 6)); }
      for (let i = 0; i < 4; i++) { ck.push(mtx(s * rr(5.7, 6.9), rr(0, 6), -rr(0, LEN), rr(.8, 1.25), rnd() * 6, rr(-.1, .1), rr(-.1, .1))); }
      for (let i = 0; i < 7; i++) { const x = s * rr(5.9, 7.4), z = -(i + rnd()) * LEN / 7; pole.push(mtx(x, this.floorY, z, rr(.8, 1.2), 0, rr(-.03, .03), rr(-.03, .03), 20)); str.push(mtx(x + rr(-.6, .6), this.floorY, z + 1.4, 1, 0, 0, rr(-.02, .02), 20)); }
    }
    g.add(...strip.map((l, i) => inst(G.strip[i], MAT.vine, l, { colors: sc[i], receive: false })), inst(G.vine, MAT.tomleaf, leaf, { colors: lc, receive: false }), inst(G.big, MAT.heart, big, { colors: bc, receive: false }), lod('hi', inst(G.tomN, MAT.tomatoS, tom, { colors: tc, receive: true })), lod('lo', inst(G.tomS, MAT.tomatoS, tom, { colors: tc, receive: false })), lod('hi', inst(G.calyxS, MAT.sepal, cal, { receive: false })), ...near.map((l, i) => lod('hi', inst(G.sprigs[i], MAT.heart, l, { colors: nc[i], receive: true }))), lod('hi', inst(G.flower, MAT.petal, fl, { receive: false })), inst(G.cuke, MAT.cucumber, ck, { receive: false }), inst(G.pole, MAT.bamboo, pole, { receive: false }), inst(G.string, MAT.wicker, str, { receive: false }));
    // glass roof frame
    const T = [], tube = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), c = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6); c.translate(0, A.distanceTo(B) / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); c.applyQuaternion(q); c.translate(...a); T.push(c); };
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) { const z = -LEN * (k + .5) / 2, E = [s * 11, 11.5, z], R = [0, 18.5, z]; tube(E, R, .13); tube([s * 11, -6, z], E, .15); tube(E, [0, 11.8, z], .07); tube([s * 5.5, 11.6, z], [s * 5.5, 15, z], .06); tube([s * 5.5, 11.6, z], [0, 18.5, z], .06); tube([s * 5.5, 11.6, z], [s * 8.3, 13.2, z], .05); }
      for (let i = 0; i < 6; i++) { const t = i / 5, x = s * 11 * (1 - t), y = 11.5 + 7 * t; tube([x, y + .1, 0], [x, y + .1, -LEN], i === 5 ? .12 : .05); }
      for (let i = 0; i < 9; i++) { const z = -LEN * i / 9; tube([s * 11, 11.6, z], [0, 18.6, z], .035); }
    }
    g.add(new THREE.Mesh(mergeGeometries(T), MAT.steel));
    // a hanging basket or two
    for (let k = this.bk = 1 - (this.bk ?? 0), one = 1; one; one = 0) { const x = rr(-4.2, 4.2), y = rr(8.2, 10), z = -LEN * rnd(), B = new THREE.Mesh(k ? G.basket : G.pot, k ? MAT.wicker : MAT.terracotta); B.scale.setScalar(k ? 1.05 : .75); B.position.set(x, y, z); const L = [], C = []; for (let i = 0; i < 16; i++) { const a = rnd() * 6.28; L.push(mtx(x + Math.cos(a) * .6, y + (k ? .7 : 1.2), z + Math.sin(a) * .6, rr(1, 1.7), a, rr(-1.1, -.1), 0)); C.push(tint(.8, 1.2)); } g.add(B, inst(G.big, k ? MAT.heart : MAT.seedling, L, { colors: C, receive: false }), inst(G.string, MAT.dark, [0, 1, 2].map(i => mtx(x + Math.cos(i * 2.1) * .8, y + .9, z + Math.sin(i * 2.1) * .8, 1, 0, -Math.sin(i * 2.1) * .1, Math.cos(i * 2.1) * .1, 8)))); }
    return g;
  }
  reset() { this.items.forEach((c, i) => c.userData.i = i - 3); }
  update(d) { for (const c of this.items) { while ((c.userData.i + 1) * LEN < d - 66) c.userData.i += COUNT; c.position.z = -c.userData.i * LEN; detail(c, d); } this.end.position.set(0, 4, -d - 146); this.back.position.set(0, 4, -d + 66); this.sky.position.set(0, -6, -d); }
}

export class Creek {
  constructor(stage) {
    this.fog = new THREE.Fog(0x6a747e, 18, 150); this.floorY = -2.6; this.waterY = -1;
    this.env = envFrom(stage.r, [[.05, .06, .05], [.16, .22, .16], [.62, .74, .84], [.5, .6, .72]], [[-5, 10, -9, 12, 4, 1.8], [8, 9, 6, 8, 4, 1.1]]);
    this.light = { sun: 0xd4e2ee, sunI: 1.5, dir: [.42, .95, -.42], hemi: [0xb6c8d8, 0x2c3622], hemiI: .85, envI: .85, gobo: 0, expo: 1.32, sat: .9, tint: [1.03, 1, .985] };
    this.looks = [
      { name: 'The rainy creek', rain: 1, fog: [0x6a747e, 18, 150], sky: [TEX.storm, 0x969ca8, .92, 2.3], glow: 0xdfe8ee, light: { ...this.light, trans: 1 } },
      { name: 'The creek after the rain', motes: 1, fog: [0xf0c79c, 35, 210], sky: [TEX.day, 0xffc48c, 1.25, 1.2], glow: 0xffe2b8, light: L(0xffd8ac, 3.8, [.72, .62, -.45], [0xffdcc0, 0x3c4a26], .40, .6, .35, 1.02, 1.04, [1.04, 1, .95], .9) },
      { name: 'Night on the creek', rain: 1, storm: 2, fog: [0x0f1722, 14, 95], sky: [TEX.storm, 0x26324a, .8, 2.0], glow: 0x9ab4dc, head: 3.6, light: L(0x9db6e6, .9, [.35, .95, -.42], [0x6c84b8, 0x141c1c], .85, .40, 0, 1.45, .88, [.96, 1, 1.07], .12) }];
    this.root = new THREE.Group(); this.sky = sky(TEX.storm, 0x969ca8, .92, 2.3); this.root.add(this.sky);
    const bed = new THREE.PlaneGeometry(26, 54 * 200 / 38).rotateX(-PI / 2), u = bed.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i) * 54); this.bed = new THREE.Mesh(bed, MAT.pebbles); this.bed.position.y = this.floorY + .7;
    const w = bed.clone(), v = w.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, v.getX(i) * .8, v.getY(i) * .8); this.wn = MAT.water.normalMap = TEX.water_n.clone(); this.wn.needsUpdate = true; this.water = new THREE.Mesh(w, MAT.water); this.water.position.y = this.waterY; this.water.receiveShadow = true; this.root.add(this.bed, this.water); { const t = TEX.trees; this.trees = new THREE.Group(); [[.0, 24, 118, [1.05, 1.25, 1.6]], [.37, 15, 96, [.8, .95, 1.05]]].forEach(([o, h, z, tc], i) => { const m = t.clone(); m.offset.x = o; m.repeat.set(1.76 + i * 1.05, 1); m.wrapT = THREE.ClampToEdgeWrapping; m.needsUpdate = true; const q = new THREE.Mesh(new THREE.PlaneGeometry(130, h), new THREE.MeshBasicMaterial({ map: m, color: new THREE.Color(...tc), fog: false, transparent: true, alphaTest: .05, depthWrite: false })); q.position.set(0, h / 2 - 3, -z); q.renderOrder = -5 + i; this.trees.add(q); }); this.root.add(this.trees); }
    const protos = [0, 1, 2].map(() => this.chunk()); this.items = [];
    for (let i = 0; i < COUNT; i++) { const c = protos[i % 3].clone(); c.userData.i = i - 3; this.items.push(c); this.root.add(c); }
  }
  chunk() {
    const bl = [[], []], bc = [[], []], g = new THREE.Group(), reed = [], rc = [], cup = [], clo = [], cc = [], rocks = [[], [], [], []], bh = (x, z) => -1.5 + Math.max(0, Math.abs(x) - 5.6) * .62 + noise(x * .5, 1, z * .5) * .35;
    for (const s of [-1, 1]) {
      const b = new THREE.PlaneGeometry(20, LEN + .1, 26, 30).rotateX(-PI / 2), p = b.attributes.position, u = b.attributes.uv; for (let i = 0; i < p.count; i++) { const x = s * 15 + p.getX(i), z = p.getZ(i); const e = Math.abs(z) > LEN / 2 - .2 ? 0 : 1; p.setXYZ(i, x, -1.5 + Math.max(0, Math.abs(x) - 5.6) * .62 + noise(x * .5, 1, z * .5) * .35 * e, z); u.setXY(i, x / 5, z / 5.2); } b.computeVertexNormals(); const m = new THREE.Mesh(b, MAT.moss); m.position.z = -LEN / 2; m.receiveShadow = true; g.add(m);
      for (let i = 0; i < 62; i++) { const z = -rr(0, LEN), k = .5 + .5 * Math.sin(z * 2 * PI / LEN * 2 + s * 1.3 + rr(-.5, .5)); if (rnd() > .25 + k) continue; const x = s * (7.4 + (1 - k) * 2.4 + rnd() ** 1.3 * 7), h = rr(2.6, 4.4) + k * 2.6; reed.push(mtx(x, bh(x, z) - .2, z, h, rr(-.7, .7), rr(-.08, .12), -s * rr(-.05, .16))); rc.push(tint(.45, 1)); }
      for (let i = 0; i < 40; i++) { const x = s * rr(6.6, 9.4), z = -rr(0, LEN); bl[i % 2].push(mtx(x, bh(x, z) - .15, z, rr(2.4, 5), rnd() * 6, rr(-.1, .1), rr(-.1, .1))); bc[i % 2].push(tint(.26, .55)); }
      for (let i = 0; i < 12; i++) { const x = s * rr(5.9, 9.5), z = -rr(0, LEN), h = rr(1.8, 3.6); cup.push(mtx(x, bh(x, z) - .1, z, h, rr(-.5, .5), rr(-.1, .25), rr(-.2, .2))); }
      for (let i = 0; i < 52; i++) { const x = s * rr(5.5, 8.6), z = -rr(0, LEN); clo.push(mtx(x, bh(x, z) - .1, z, rr(.9, 2.1), rnd() * 6, rr(-.2, .3), 0)); cc.push(tint(.65, 1.1)); }
      for (let i = 0; i < 26; i++) { const x = s * (4.7 + rnd() ** 1.6 * 3.6), z = -rr(0, LEN), r = rr(.35, 1.25); rocks[i % 4].push(mtx(x, -1.25 + Math.max(0, Math.abs(x) - 5.6) * .4, z, r, rnd() * 6, rr(-.3, .3), rr(-.3, .3))); }
      for (let i = 0; i < 9; i++) { const x = s * rr(5.4, 7.2), z = -rr(0, LEN); rocks[i % 4].push(mtx(x, -1.0, z, rr(1.0, 1.9), rnd() * 6, rr(-.2, .2), rr(-.2, .2))); }
      for (let i = 0; i < 40; i++) { const x = s * (3.9 + rnd() * 2.2), z = -rr(0, LEN); rocks[i % 4].push(mtx(x, -1.02, z, rr(.14, .42), rnd() * 6)); }
    }
    for (let i = 0; i < 9; i++) rocks[i % 4].push(mtx(rr(-4.6, 4.6), -1.75, -rr(0, LEN), rr(.35, .75), rnd() * 6));
    g.add(inst(G.reed, MAT.reeds, reed, { colors: rc, receive: false }), inst(G.cup, MAT.cup, cup, { receive: false }), ...bl.map((l, i) => lod('hi', inst(G.blades[i], MAT.heart, l, { colors: bc[i], receive: true }))), inst(G.clover, MAT.clover, clo, { colors: cc, receive: false })); rocks.forEach((l, i) => g.add(inst(G.rocksM[i], MAT.stone, l))); return g;
  }
  look(l) { const u = this.sky.material.uniforms, [t, c, k, n] = l.sky; u.t.value = t; u.c.value.set(c); u.k.value = k; u.n.value = n; }
  reset() { this.items.forEach((c, i) => c.userData.i = i - 3); }
  update(d) { for (const c of this.items) { while ((c.userData.i + 1) * LEN < d - 66) c.userData.i += COUNT; c.position.z = -c.userData.i * LEN; detail(c, d); } this.sky.position.set(0, -18, -d); this.trees.position.z = -d; this.bed.position.z = -Math.floor(d / (200 / 38)) * (200 / 38) - 48; this.water.position.z = -d - 48; this.wn.offset.y = (d % 1000) * .152; }
}
/** Rain streaks that wrap around the camera. */
export class Rain {
  constructor(scene, n = 900) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('r', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, o: { value: .92 }, c: { value: new THREE.Vector3() }, v: { value: 0 } }, vertexShader: 'attribute vec4 r; uniform float t,v,o; uniform vec3 c; varying float a; void main(){ vec3 B=vec3(18.,13.,26.); vec3 p=r.xyz*B; p.y-=t*(20.+r.w*6.); p=mod(p-c,B)-B*vec3(.5,.35,o); vec3 w=p+c; float L=.35+r.w*.4; vec3 q=w+vec3(position.x*.0055,position.y*L,position.y*L*v*.35); a=(1.-abs(position.y*2.-1.))*smoothstep(0.,2.5,abs(p.z)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.86,.93,1.,a*.42); }' });
    this.o = new THREE.Mesh(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 6; scene.add(this.o);
  }
  update(t, cam, v, ahead = .92) { this.m.uniforms.o.value = ahead; this.m.uniforms.t.value = t; this.m.uniforms.c.value.copy(cam.position); this.m.uniforms.v.value = v; }
}
