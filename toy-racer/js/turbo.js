// Turbo: the lightning bolt on the road and the blue flames behind the car.
import { THREE, patch, QUALITY, clamp } from './core.js';

let B;
function build() {
  const S = new THREE.Shape(); [[.10, .46], [-.27, -.05], [-.03, -.05], [-.13, -.46], [.27, .10], [.03, .10], [.21, .46]].forEach(([x, y], i) => i ? S.lineTo(x, y) : S.moveTo(x, y)); S.closePath();
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,190,60,.85)'); q.addColorStop(.35, 'rgba(255,140,20,.34)'); q.addColorStop(1, 'rgba(255,110,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  B = { g: new THREE.ExtrudeGeometry(S, { depth: .11, bevelEnabled: true, bevelSize: .03, bevelThickness: .035, bevelSegments: QUALITY.slim ? 2 : 4 }).center(), m: patch(new THREE.MeshPhysicalMaterial({ color: 0xff9a08, emissive: 0xff7a00, emissiveIntensity: .75, roughness: .25, clearcoat: 1, clearcoatRoughness: .06 })),
    halo: new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }) };
}
/** The lightning bolt that stands on the road. */
export function bolt() { if (!B) build(); const g = new THREE.Group(), o = new THREE.Mesh(B.g, B.m), h = new THREE.Sprite(B.halo); o.castShadow = true; o.scale.setScalar(1.12); h.scale.setScalar(2.1); h.renderOrder = 3; g.add(o, h); return g; }

/** Two exhaust flames, one draw call. `k` 0..1 is how strong they burn. */
export function flames() {
  const n = 20, m = 9, P = [], U = [], I = []; for (const [s, r0, len] of [[-1, .062, 1], [1, .062, 1], [-1, .036, .62], [1, .036, .62]]) { const b = P.length / 3, core = r0 < .05 ? 1 : 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = j / m, a = i / n * Math.PI * 2, r = r0 * (1 + 1.1 * Math.sin(Math.min(1, v * 2.4) * Math.PI * .5) * (1 - v)) * Math.pow(1 - v, .55); P.push(Math.cos(a) * r, Math.sin(a) * r, v * len); U.push(v, s, core); if (i < n && j < m) { const q = b + j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I); g.computeVertexNormals();
  const M = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, k: { value: 0 }, x: { value: .15 }, fa: { value: new THREE.Vector3(.35, .85, 2.6) }, fb: { value: new THREE.Vector3(.10, .22, 1.7) } },
    vertexShader: 'attribute vec3 w; uniform float t,k,x; varying vec3 q,n,e; void main(){ q=w; float f=.86+.14*sin(t*47.+w.y*2.)+.10*sin(t*83.+w.y); vec3 p=position; p.z*=k*f*1.5; p.xy*=.55+.55*k; p.xy+=vec2(sin(t*31.+w.x*9.+w.y),cos(t*37.+w.x*8.))*.022*w.x; p.x+=w.y*x; vec4 c=modelViewMatrix*vec4(p,1.); e=-c.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*c; }',
    fragmentShader: 'uniform float t,k; uniform vec3 fa,fb; varying vec3 q,n,e; void main(){ float f=abs(dot(normalize(n),normalize(e))), v=q.x, a=pow(1.-v,1.1)*smoothstep(.02,.75,f)*k; a*=.82+.18*sin(v*22.-t*60.); vec3 c=mix(fa,fb,v); c=mix(c,(vec3(1.7)+fa*.45),max(q.z*.9,smoothstep(.22,.0,v)*.7)); gl_FragColor=vec4(c*a,a*.55); }' });
  const o = new THREE.Mesh(g, M); o.frustumCulled = false; o.renderOrder = 4; o.visible = false;
  /** Sits on the tail of a car: finds how far back its body reaches. */
  o.fit = car => { if (car.tail == null) { const r = car.root, p = r.position.clone(), q = r.quaternion.clone(); r.position.set(0, 0, 0); r.quaternion.identity(); r.updateMatrixWorld(true); car.tail = car.kind === 'buggy' ? .91 : new THREE.Box3().setFromObject(r).max.z; r.position.copy(p); r.quaternion.copy(q); r.updateMatrixWorld(true); } car.body.add(o); o.position.set(0, .2, car.tail); };
  o.burn = (k, t) => { o.visible = k > .02; M.uniforms.k.value = clamp(k, 0, 1); M.uniforms.t.value = t; }; return o;
}
