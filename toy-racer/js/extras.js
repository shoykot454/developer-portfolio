// Things that make the ride livelier: prize capsules, goals, butterflies, falling leaves and dust in the sunlight.
import { THREE, MAT, QUALITY, patch, rr, rnd, pick, clamp, smooth } from './core.js';
import { G } from './props.js';
const PI = Math.PI, V3 = THREE.Vector3;

// ------------------------------------------------------------ prize capsules, like the ones from a toy machine
export const PRIZES = { shield: { name: 'Shield', note: 'saves you once', color: 0x1f6cff }, magnet: { name: 'Magnet', note: 'pulls in stars', color: 0xe3202b, time: 10 }, giant: { name: 'Big wheels', note: 'smash everything!', color: 0x18a046, time: 9 }, double: { name: 'Double stars', note: 'every star counts twice', color: 0xffb400, time: 14 }, turbo: { name: 'Turbo', note: 'hold on!', color: 0xff8a00, time: 4 } };
let parts;
function build() {
  const P = o => patch(new THREE.MeshPhysicalMaterial({ roughness: .22, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2, ...o })), S = new THREE.Shape();
  S.moveTo(0, -.27); S.bezierCurveTo(-.2, -.14, -.22, 0, -.21, .17); S.quadraticCurveTo(-.09, .17, 0, .25); S.quadraticCurveTo(.09, .17, .21, .17); S.bezierCurveTo(.22, 0, .2, -.14, 0, -.27);
  const M = new THREE.Shape(); M.moveTo(-.22, -.22); M.lineTo(-.22, .03); M.absarc(0, .03, .22, PI, 0, true); M.lineTo(.22, -.22); M.lineTo(.10, -.22); M.lineTo(.10, .03); M.absarc(0, .03, .10, 0, PI, false); M.lineTo(-.10, -.22); M.closePath();
  const X = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .025, bevelSegments: 3, curveSegments: 14 }).center(), n = QUALITY.slim ? 20 : 40;
  parts = { cup: new THREE.SphereGeometry(.46, n, n / 2, 0, PI * 2, PI * .5, PI * .5), rim: new THREE.TorusGeometry(.462, .028, 8, n).rotateX(PI / 2), dome: new THREE.SphereGeometry(.455, n, n / 2, 0, PI * 2, 0, PI * .5),
    icon: { shield: X(S, .09), magnet: X(M, .11), giant: new THREE.TorusGeometry(.17, .085, 12, n), double: G.star.clone().scale(.85, .85, .85) }, m: {}, glass: P({ color: 0xffffff, transparent: true, opacity: .30, roughness: .04, depthWrite: false }) };
  for (const k in PRIZES) parts.m[k] = P({ color: PRIZES[k].color, side: THREE.DoubleSide }); parts.white = P({ color: 0xf6f4ee }); parts.ico = { shield: P({ color: 0xdfe8f2, metalness: .9, roughness: .2 }), magnet: P({ color: 0xe01822 }), giant: P({ color: 0x1c1e22, roughness: .5 }), double: MAT.gold };
}
export function capsule(kind) {
  if (!parts) build(); const g = new THREE.Group(), add = (a, m) => { const o = new THREE.Mesh(a, m); g.add(o); return o; }; add(parts.cup, parts.m[kind]).castShadow = true; add(parts.rim, parts.white); const i = add(parts.icon[kind], parts.ico[kind]); i.position.y = .06; add(parts.dome, parts.glass).renderOrder = 3; return g;
}
/** Finds a fair spot on a new piece of road: on the racing line, on solid ground, clear of obstacles. */
export function spot(track, m) {
  for (let i = 0; i < 24; i++) {
    const d = m.d0 + 7 + Math.random() * (m.d1 - m.d0 - 14), x = track.lineAt(d) + (Math.random() - .5) * .8, h = track.hit(x, d); if (m.d1 - m.d0 < 20 || !h || h.y > m.y0 + 1.5) continue;
    if ([-2, 2].some(q => { const k = track.hit(x, d + q); return !k || Math.abs(k.y - h.y) > .25; }) || track.O.some(o => !o.wet && Math.abs(o.d - d) < 4 + o.r && Math.abs(o.x - x) < o.r + 1.2) || track.racks.some(r => d > r.d - 2.5 && d < r.d + 4) || track.loops.some(q => Math.abs(d - q.d) < 14) || track.pads.some(q => d > q.d0 - 3 && d < q.d + q.l) || track.coins.some(c => Math.hypot(c.x - x, c.d - d) < 1.3)) continue;
    return { x, d, y: h.y + .62 };
  }
}
/** A clear bubble round the car while a shield is held. */
export function bubble() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec3 n,v,p; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; p=position; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'uniform float t,k; varying vec3 n,v,p; void main(){ vec3 N=normalize(n); float f=pow(1.-abs(dot(N,normalize(v))),2.6); float s=pow(max(0.,dot(N,normalize(vec3(-.4,.75,.5)))),60.); float w=.5+.5*sin(p.y*7.+p.x*4.-t*2.4); vec3 c=mix(vec3(.35,.68,1.),vec3(.75,.85,1.),w); gl_FragColor=vec4(c*(.9+s*2.),clamp(f*.62+s*.9+.03,0.,1.)*k); }' });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), m); o.scale.set(.92, .80, 1.28); o.renderOrder = 5; o.visible = false; return o;
}

// ------------------------------------------------------------ goals: one at a time, each a little harder than the last
const GOALS = [['stars', n => `Collect ${n} stars in one run`, 25], ['caps', n => `Pick up ${n} capsules in one run`, 2], ['dist', n => `Drive ${n} m in one run`, 500], ['close', n => `Pass ${n} things closely in one run`, 4], ['clean', n => `Drive ${n} m without a crash`, 400], ['dodge', n => `Dodge ${n} strikes in one run`, 3], ['pins', n => `Knock down ${n} bowling pins in one run`, 25], ['land', n => `Land ${n} jumps in one run`, 4], ['pass', n => `Overtake ${n} cars in one run`, 3], ['loops', n => `Drive ${n} loops in one run`, 2], ['smash', n => `Smash ${n} things in one run`, 4]];
export function goal(i) { const [key, text, base] = GOALS[i % GOALS.length], lv = Math.floor(i / GOALS.length), v = base * (1 + lv * .6), n = base >= 100 ? Math.round(v / 50) * 50 : Math.ceil(v); return { key, n, text: text(n), pay: 15 + lv * 10 }; }

// ------------------------------------------------------------ life in the air
function wingTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), wing = (f, s) => { g.save(); g.fillStyle = f; g.beginPath(); g.moveTo(6, 128); g.bezierCurveTo(40, 40, 150, -6, 244, 22); g.bezierCurveTo(256, 70, 214, 120, 150, 134); g.bezierCurveTo(196, 150, 206, 206, 160, 238); g.bezierCurveTo(100, 252, 30, 200, 6, 128); if (s) g.clip(); else g.fill(); g.restore(); };
  wing('#17110c'); g.save(); g.beginPath(); g.moveTo(6, 128); g.bezierCurveTo(40, 40, 150, -6, 244, 22); g.bezierCurveTo(256, 70, 214, 120, 150, 134); g.bezierCurveTo(196, 150, 206, 206, 160, 238); g.bezierCurveTo(100, 252, 30, 200, 6, 128); g.clip();
  const cell = (...p) => { const q = g.createRadialGradient(20, 128, 10, 20, 128, 220); q.addColorStop(0, '#fff2d8'); q.addColorStop(1, '#ffffff'); g.fillStyle = q; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.closePath(); g.fill(); };
  cell(22, 116, 60, 52, 128, 34, 120, 70, 92, 92, 60, 112, 22, 116); cell(136, 32, 176, 18, 204, 28, 190, 50, 158, 62, 130, 66, 136, 32); cell(100, 96, 130, 72, 196, 58, 190, 88, 146, 112, 110, 118, 100, 96); cell(28, 128, 90, 112, 138, 126, 120, 140, 84, 146, 50, 146, 28, 128); cell(40, 152, 90, 148, 132, 146, 170, 160, 158, 190, 110, 184, 40, 152); cell(58, 172, 100, 192, 150, 200, 146, 220, 126, 226, 84, 212, 58, 172);
  g.fillStyle = '#fff'; for (const [x, y, r] of [[222, 34, 5], [230, 50, 4], [222, 68, 4], [206, 86, 4], [182, 102, 3], [178, 164, 4], [180, 184, 4], [172, 204, 4], [158, 222, 4], [214, 26, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export class Air {
  constructor(scene) {
    const q = QUALITY.slim, o = this.o = new THREE.Group(); scene.add(o); this.M = new THREE.Matrix4(); this.R = new THREE.Matrix4(); this.e = new THREE.Euler(); this.dummy = new THREE.Object3D();
    // butterflies: two wings each, all in one draw
    this.fly = Array.from({ length: q ? 3 : 6 }, () => ({ t: rr(0, 9), s: rr(.26, .38), p: new V3(0, -99, 0), y: 0 })); const w = new THREE.PlaneGeometry(1, 1, 3, 3).translate(.5, 0, 0).rotateX(-PI / 2), p = w.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .10 * Math.sin(p.getX(i) * PI)); w.computeVertexNormals();
    this.wings = new THREE.InstancedMesh(w, patch(new THREE.MeshStandardMaterial({ map: wingTexture(), alphaTest: .5, side: THREE.DoubleSide, roughness: .75 }), { trans: .22 }), this.fly.length * 2); this.fly.forEach((f, i) => { const c = new THREE.Color(...pick([[1, .36, .04], [1, .72, .10], [.92, .95, .80]])); this.wings.setColorAt(i * 2, c); this.wings.setColorAt(i * 2 + 1, c); }); this.wings.frustumCulled = false; this.wings.castShadow = !q; o.add(this.wings);
    // a few leaves let go of the vines
    this.leaf = Array.from({ length: q ? 7 : 16 }, () => ({ p: new V3(0, -99, 0), a: rr(0, 6), b: rr(.7, 1.5), s: rr(.7, 1.25) })); this.leaves = new THREE.InstancedMesh(G.litter, MAT.sepal, this.leaf.length); this.leaf.forEach((_, i) => this.leaves.setColorAt(i, rnd() < .4 ? new THREE.Color(1.9, 1.25, .45) : new THREE.Color(1.1, 1.25, .9))); this.leaves.frustumCulled = false; o.add(this.leaves);
    // dust that lights up in the sun; it wraps round the camera, so it needs no work here
    const n = q ? 110 : 300, a = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.dust = new THREE.Points(g, this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new V3() }, h: { value: 900 } },
      vertexShader: 'uniform float t,h; uniform vec3 c; varying float a; void main(){ vec3 b=vec3(13.,7.,19.), r=position; vec3 q=r*b+vec3(sin(t*.31+r.y*40.)*.6,-t*.10+sin(t*.5+r.x*30.)*.25,cos(t*.27+r.z*50.)*.6); vec3 o=c+vec3(-6.5,-2.6,-19.5); q=o+mod(q-o,b); vec4 v=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; float s=.010+.020*fract(r.x*17.3); gl_PointSize=max(1.6,s*h*projectionMatrix[1][1]*.5/max(.1,-v.z)); float beam=smoothstep(.1,.9,sin(q.x*.9+q.y*.75+1.)*sin(q.z*.55+q.y*.4)); a=(.10+.75*beam)*(.6+.4*sin(t*(1.+r.z*2.)+r.x*60.))*smoothstep(1.2,3.2,-v.z)*smoothstep(19.,12.,-v.z); }',
      fragmentShader: 'varying float a; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; gl_FragColor=vec4(vec3(1.,.90,.66)*a*(1.-r)*.55,1.); }' })); this.dust.frustumCulled = false; this.dust.renderOrder = 5; o.add(this.dust);
  }
  update(dt, t, cam, C, h, cover = 0) {
    if (!this.o.visible) return; this.m.uniforms.t.value = t; this.m.uniforms.h.value = h; this.m.uniforms.c.value.copy(cam.position); this.dust.visible = cover < .5;
    const D = this.dummy;
    this.fly.forEach((f, i) => { // a wavering path beside the road, gliding between beats
      f.t += dt; if (f.p.z > -C.d + 5 || f.p.y < -50 || f.p.z < -C.d - 60) { const s = pick([-1, 1]); f.p.set(C.x + s * rr(1.8, 4.6), C.y + rr(1, 2.8), -C.d - rr(16, 40)); f.y = rr(0, 6); f.base = f.p.y; }
      f.y += Math.sin(f.t * 1.3 + i) * dt * 1.6; const v = 1.25; f.p.x += Math.sin(f.y) * v * dt + Math.sin(f.t * 5) * .012; f.p.z += Math.cos(f.y) * v * dt; f.p.y += (f.base + .55 * Math.sin(f.t * 1.7) + .12 * Math.sin(f.t * 9) - f.p.y) * Math.min(1, dt * 5);
      const glide = smooth(clamp(Math.sin(f.t * 1.1 + i * 2) * 3 - 1.7, 0, 1)), flap = .35 + (1 - glide) * .85 * Math.sin(f.t * 26); this.R.makeRotationFromEuler(this.e.set(-.25, f.y + PI, 0));
      for (const s of [0, 1]) { this.M.makeRotationZ(s ? PI - flap : flap); if (s) this.M.multiply(D.matrix.makeScale(1, -1, 1)); this.M.premultiply(this.R).scale(new V3(f.s, f.s, f.s)).setPosition(f.p); this.wings.setMatrixAt(i * 2 + s, this.M); } });
    this.wings.instanceMatrix.needsUpdate = true;
    this.leaf.forEach((f, i) => {
      if (f.p.z > -C.d + 3 || f.p.y < C.y - 4) f.p.set(C.x + rr(-5, 5), C.y + rr(f.p.y < -50 ? 0 : 4.5, 7), -C.d - rr(6, 34));
      f.a += dt * f.b * 2.2; f.p.y -= dt * (.55 + .35 * Math.sin(f.a * 1.4)); f.p.x += Math.sin(f.a) * dt * .8; f.p.z += Math.cos(f.a * .7) * dt * .3; D.position.copy(f.p); D.rotation.set(Math.sin(f.a) * .9, f.a * .6, Math.cos(f.a * 1.2) * .8); D.scale.setScalar(f.s); D.updateMatrix(); this.leaves.setMatrixAt(i, D.matrix); }); this.leaves.instanceMatrix.needsUpdate = true;
  }
}
