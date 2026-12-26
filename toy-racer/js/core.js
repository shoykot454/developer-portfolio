// Renderer, textures, materials and the post-processing pass.
import * as THREE from 'three';
export { THREE };

export const isTouch = matchMedia('(pointer:coarse)').matches;
export const rnd = (seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(20260);
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = a => a[Math.floor(rnd() * a.length)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------ textures
export const TEX = {};
const SURF = ['wood', 'wood2', 'woodwet', 'soil', 'pebbles', 'stone', 'moss', 'terracotta', 'rust', 'wicker', 'toad'];
const CUT = ['tomleaf', 'lettuce', 'seedling', 'heart', 'reeds', 'cup', 'dill', 'clover'];
const PLAIN = ['paving', 'herb', 'backdrop', 'storm', 'day', 'gobo'];
export async function loadTextures(onProgress) {
  const loader = new THREE.TextureLoader(), jobs = [];
  const add = (key, srgb, repeat) => jobs.push(loader.loadAsync(`tex/${key}.webp`).then(t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8; TEX[key] = t; onProgress(++done / total);
  }));
  let done = 0; const total = SURF.length * 2 + CUT.length + PLAIN.length + 1;
  SURF.forEach(k => { add(k, true, true); add(k + '_n', false, true); });
  CUT.forEach(k => add(k, true, false));
  PLAIN.forEach(k => add(k, k !== 'gobo', true));
  add('water_n', false, true);
  await Promise.all(jobs);
}

// ------------------------------------------------------------ materials
// Shared uniforms: leaf-shaped sunlight ("gobo"), wind and time.
export const U = { uGobo: { value: null }, uGoboK: { value: 1 }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.5, .8, -.3) } };

const LIGHT_CHUNK = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunDapple;');
const GOBO_FN = `
uniform sampler2D uGobo; uniform float uGoboK, uTime; uniform vec3 uSun;
float dapple(vec3 wp){
  vec2 p = wp.xz - uSun.xz / uSun.y * wp.y;
  p += .05*vec2(sin(uTime*1.1+p.y*.4), cos(uTime*.9+p.x*.5));
  float g = texture2D(uGobo, p*.085).r;
  float h = texture2D(uGobo, p*.031+.37).r;
  return mix(1., clamp(g*.95+h*.7-.36,0.02,1.)*1.12, uGoboK);
}`;
/** Standard material with dappled sunlight; opts.sway bends foliage, opts.flow scrolls water. */
export function patch(m, { sway = 0, flow = 0, trans = 0, fadeNear = 0 } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GOBO_FN)
      .replace('#include <lights_fragment_begin>',
        'vec3 gWP = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; float sunDapple = dapple(gWP);\n' + LIGHT_CHUNK);
    if (trans) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n{ vec3 wp0 = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; totalEmissiveRadiance += pow(diffuseColor.rgb, vec3(.8)) * vec3(1.12,1.1,.5) * ${trans.toFixed(2)} * (.35 + dapple(wp0*vec3(1.6,.55,1.6))); }`);
    if (fadeNear) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>',
      `if (vViewPosition.z < ${fadeNear.toFixed(1)} && fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.99,78.23)))*43758.5) > vViewPosition.z/${fadeNear.toFixed(1)}) discard;\n#include <alphatest_fragment>`);
    if (flow) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>',
      `vec3 w1 = texture2D(normalMap, vNormalMapUv + vec2(.02,${flow.toFixed(2)})*uTime).xyz*2.-1.;
       vec3 w2 = texture2D(normalMap, vNormalMapUv*1.73 + vec2(-.05,${(flow * .6).toFixed(2)})*uTime+.4).xyz*2.-1.;
       vec3 wn = normalize(vec3((w1.xy+w2.xy)*normalScale, 1.)); normal = normalize(tbn*wn);`);
    if (sway) s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3][0]*1.7 + instanceMatrix[3][2]*.9;
        #else
          float ph = modelMatrix[3][2];
        #endif
        transformed.x += sin(uTime*1.9+ph)*${sway.toFixed(3)}*uv.y; transformed.z += cos(uTime*1.4+ph)*${(sway * .6).toFixed(3)}*uv.y;`);
  };
  m.customProgramCacheKey = () => [sway, flow, trans, fadeNear].join();
  return m;
}
export const MAT = {};
export function buildMaterials() {
  U.uGobo.value = TEX.gobo;
  const S = (key, o = {}, p) => patch(new THREE.MeshStandardMaterial({ map: TEX[key], normalMap: TEX[key + '_n'], roughness: .75, ...o }), p);
  const N = v => new THREE.Vector2(v, v);
  MAT.wood = S('wood', { color: 0xe6b897, roughness: .5, normalScale: N(.55), vertexColors: true });
  MAT.wood2 = S('wood2', { color: 0xe3b08c, roughness: .5, normalScale: N(.55), vertexColors: true });
  MAT.crate = S('wood', { roughness: .8, normalScale: N(.9), color: 0xb98a6c, vertexColors: true });
  MAT.woodglaze = S('wood', { roughness: .16, normalScale: N(.35), color: 0xb08a70, vertexColors: true, envMapIntensity: 1.5 });
  MAT.woodwet = S('woodwet', { roughness: .24, normalScale: N(.7), vertexColors: true, envMapIntensity: 1.3 });
  MAT.soil = S('soil', { roughness: 1, normalScale: N(1.5), envMapIntensity: .5 });
  MAT.pebbles = S('pebbles', { roughness: .4, normalScale: N(1.4) });
  MAT.stone = S('stone', { color: 0xb2b1aa, roughness: .36, normalScale: N(1.3), vertexColors: true });
  MAT.moss = S('moss', { roughness: 1, normalScale: N(1.4) });
  MAT.terracotta = S('terracotta', { roughness: .72, normalScale: N(.5), side: THREE.DoubleSide });
  MAT.terrawet = S('terracotta', { roughness: .22, normalScale: N(.7), color: 0xcf9a8a, side: THREE.DoubleSide });
  MAT.rust = S('rust', { roughness: .35, metalness: .25, normalScale: N(1) });
  MAT.wicker = S('wicker', { roughness: .8, normalScale: N(1.2) });
  MAT.toad = S('toad', { roughness: .3, normalScale: N(1.4) });
  MAT.herb = patch(new THREE.MeshStandardMaterial({ map: TEX.herb, roughness: .8 }), { trans: .25 });
  MAT.paving = patch(new THREE.MeshStandardMaterial({ map: TEX.paving, roughness: .95 }));
  MAT.yellow = patch(new THREE.MeshStandardMaterial({ color: 0xffc800, normalMap: TEX.wood_n, normalScale: N(.35), roughness: .34 }));
  MAT.orange = patch(new THREE.MeshStandardMaterial({ color: 0xff8a00, roughness: .35, emissive: 0x662a00 }));
  MAT.tomato = patch(new THREE.MeshPhysicalMaterial({ color: 0xe01c08, roughness: .26, clearcoat: .8, clearcoatRoughness: .12, emissive: 0x4a0500, envMapIntensity: 2.6, vertexColors: true }));
  MAT.calyx = patch(new THREE.MeshStandardMaterial({ color: 0x3f7a22, roughness: .8, side: THREE.DoubleSide }));
  MAT.cucumber = patch(new THREE.MeshPhysicalMaterial({ color: 0x2f7a1c, roughness: .42, clearcoat: .3, normalMap: TEX.toad_n }));
  MAT.pepper = patch(new THREE.MeshPhysicalMaterial({ color: 0xcf1408, roughness: .2, clearcoat: 1, clearcoatRoughness: .1 }));
  MAT.zinc = patch(new THREE.MeshStandardMaterial({ color: 0xa9b2b8, roughness: .36, metalness: .7, envMapIntensity: 4, roughnessMap: TEX.toad, side: THREE.DoubleSide }));
  MAT.steel = patch(new THREE.MeshStandardMaterial({ color: 0xc3ccd2, roughness: .5, metalness: .2 }));
  MAT.dark = patch(new THREE.MeshStandardMaterial({ color: 0x101010, roughness: .6 }));
  MAT.plastic = patch(new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: .5 }));
  MAT.bamboo = patch(new THREE.MeshStandardMaterial({ map: TEX.wood2, color: 0xc8a86a, roughness: .7 }));
  MAT.water = patch(new THREE.MeshStandardMaterial({ color: 0x2b3d40, normalMap: TEX.water_n, normalScale: N(.32), roughness: .05, metalness: 0, transparent: true, opacity: .62, envMapIntensity: 1.7 }), { flow: .16 });
  MAT.puddle = patch(new THREE.MeshStandardMaterial({ color: 0x4a3a2c, normalMap: TEX.water_n, normalScale: N(.2), roughness: .04, transparent: true, opacity: .55, envMapIntensity: 1.8, depthWrite: false }), { flow: .05 });
  MAT.drops = new THREE.MeshBasicMaterial({ color: 0xdcebf2, transparent: true, opacity: .75 });
  MAT.gold = new THREE.MeshStandardMaterial({ color: 0xffb52a, metalness: .55, roughness: .25, emissive: 0xc27400, envMapIntensity: 4 });
  const leaf = (key, trans, sway, o = {}) => patch(new THREE.MeshStandardMaterial({ map: TEX[key], alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .8, ...o }), { trans, sway, fadeNear: 1.6 });
  MAT.tomleaf = leaf('tomleaf', .34, .06, { color: 0xc4e87c }); MAT.heart = leaf('heart', .3, .05); MAT.lettuce = leaf('lettuce', .3, .03);
  MAT.seedling = leaf('seedling', .32, .05); MAT.dill = leaf('dill', .3, .06, { alphaTest: .62 });
  MAT.reeds = leaf('reeds', .22, .09, { roughness: .8 }); MAT.cup = leaf('cup', .4, .07); MAT.clover = leaf('clover', .3, .04, { roughness: .6 });
  for (const k in TEX) if (['tomleaf', 'heart', 'lettuce', 'seedling', 'dill', 'reeds', 'cup', 'clover'].includes(k)) TEX[k].generateMipmaps = true;
}

// ------------------------------------------------------------ renderer + post
export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .15, 260);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.mapSize.setScalar(isTouch ? 1536 : 2048); sh.bias = -.0006; sh.normalBias = .035; sh.radius = 3;
    Object.assign(sh.camera, { left: -13, right: 13, top: 22, bottom: -9, near: 1, far: 70 });
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445522, 1); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.pr = 1; this.maxPr = Math.min(devicePixelRatio || 1, isTouch ? 1.6 : 1.75); this.pr = this.maxPr;
    this.blur = 0; this.fade = 1; this.flash = 0; this.focus = new THREE.Vector2(.5, .5);
    this._post(); this.resize(); addEventListener('resize', () => this.resize());
  }
  _post() {
    const V = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    this.mBright = mk('uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,v).rgb,vec3(12.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.9,2.4,l),1.); }', { t: { value: null } });
    this.mBlur = mk('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mOut = mk(`uniform sampler2D t,b; uniform float blur,fade,flash,sat,expo,asp; uniform vec2 vp,car; uniform vec3 tint;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 dir=v-vp; vec2 e=(v-car)*vec2(asp,1.);
        // keep the car crisp, smear the ground rushing past underneath and beside us
        float w=smoothstep(.13,.5,length(e*vec2(1.,.9)))*smoothstep(.06,.55,length(dir*vec2(asp,1.)));
        float amt=blur*w*(.03+.05*smoothstep(car.y+.05,car.y-.3,v.y)), j=h(gl_FragCoord.xy)-.5; vec3 c=vec3(0.);
        for(int i=0;i<8;i++){ c+=min(texture2D(t,v-dir*amt*((float(i)+.5+j)/8.-.5)*2.).rgb,vec3(20.)); }
        c=c/8.; c+=texture2D(b,v).rgb*.42;
        c*=expo*tint; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat);
        c=pow(c,vec3(1./2.2)); vec2 q=v-.5; c*=1.-dot(q,q)*.42; c+=(j)*.012; c=mix(c,vec3(1.),flash); c*=fade;
        gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, blur: { value: 0 }, fade: { value: 1 }, flash: { value: 0 }, sat: { value: 1.12 }, expo: { value: 1 }, asp: { value: 1 }, vp: { value: new THREE.Vector2(.5, .7) }, car: { value: this.focus }, tint: { value: new THREE.Vector3(1, 1, 1) } });
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h;
    this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false);
    const W = Math.floor(w * this.pr), H = Math.floor(h * this.pr), T = THREE.HalfFloatType;
    this.rt?.dispose(); this.b1?.dispose(); this.b2?.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: T, samples: 4 });
    const bw = Math.max(2, W >> 3), bh = Math.max(2, H >> 3);
    this.b1 = new THREE.WebGLRenderTarget(bw, bh, { type: T, depthBuffer: false }); this.b2 = this.b1.clone();
    this.cam.aspect = w / h; this.cam.fov = w < h ? 70 : 50; this.cam.updateProjectionMatrix();
  }
  /** Drop resolution on slow phones, raise it again when there is headroom. */
  adapt(ms) {
    this.avg = this.avg ? lerp(this.avg, ms, .04) : ms; if ((this.hold = (this.hold || 0) + 1) < 70) return;
    if (this.avg > 21 && this.pr > .7) { this.pr = Math.max(.7, this.pr * .84); this.hold = 0; this.avg = 0; this.resize(); }
  }
  pass(m, out) { this.q.material = m; this.r.setRenderTarget(out); this.r.render(this.qs, this.qc); }
  render() {
    const r = this.r, u = this.mOut.uniforms;
    r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    this.mBright.uniforms.t.value = this.rt.texture; this.pass(this.mBright, this.b1);
    for (let i = 0; i < 2; i++) {
      this.mBlur.uniforms.t.value = this.b1.texture; this.mBlur.uniforms.d.value.set((1 + i) / this.b1.width, 0); this.pass(this.mBlur, this.b2);
      this.mBlur.uniforms.t.value = this.b2.texture; this.mBlur.uniforms.d.value.set(0, (1 + i) / this.b1.height); this.pass(this.mBlur, this.b1);
    }
    u.t.value = this.rt.texture; u.b.value = this.b1.texture; u.blur.value = this.blur; u.fade.value = this.fade; u.flash.value = this.flash; u.asp.value = this.w / this.h;
    const p = new THREE.Vector3(0, 0, -1).transformDirection(this.cam.matrixWorld); p.y = 0; p.normalize().multiplyScalar(500).add(this.cam.position).project(this.cam); u.vp.value.set(p.x * .5 + .5, p.y * .5 + .5);
    this.pass(this.mOut, null);
  }
}
