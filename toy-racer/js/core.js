// Renderer, textures, materials and the post-processing pass.
import * as THREE from 'three';
export { THREE };

export const isTouch = matchMedia('(pointer:coarse)').matches;
// Picture quality. `tier` (0 HD, 1 Medium, 2 Low) can change while playing; `slim` is fixed at start and picks lighter models, textures and shaders.
const saved = k => { try { return +localStorage.getItem('toyrace.' + k) || 0; } catch { return 0; } };
/** Phones with little memory or a small graphics chip start at Low. */
function modest() {
  if ((navigator.deviceMemory || 8) <= 4) return true;
  try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /Mali-(T|4|G3|G5)|Adreno \(TM\) ([2-5]\d\d|6[01]\d)|PowerVR|IMG/i.test(n); } catch { return false; }
}
export const QUALITY = (() => { const pick = saved('gfx') - 1, first = !isTouch ? 0 : modest() ? 2 : 1, auto = pick < 1, tier = auto ? Math.max(first, saved('autoTier') - 1) : pick - 1; return { auto, first, tier, slim: tier > 0 }; })();
const SLIM = QUALITY.slim, ANISO = SLIM ? 4 : 16;
let seed0 = 20260;
export const rnd = () => { seed0 = (seed0 + 0x6D2B79F5) | 0; let t = Math.imul(seed0 ^ seed0 >>> 15, 1 | seed0); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Reads or sets the state of the random numbers; a road piece built from the same state comes out the same. */
export const seed = v => v === undefined ? seed0 : (seed0 = v);
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = a => a[Math.floor(rnd() * a.length)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------ textures
export const TEX = {};
const SURF = ['wood', 'soil', 'pebbles', 'stone', 'moss', 'terracotta', 'paving', 'herb', 'wicker', 'toad', 'skin', 'sand'];
const CUT = ['tomleaf', 'vine', 'lettuce', 'leafs', 'reeds', 'cup', 'dill', 'clover'];
const PLAIN = ['trees', 'backdrop', 'storm', 'day', 'gobo', 'rust'], DATA = ['water_n', 'wood_r', 'surf'];
// Phones share memory with the graphics chip: keep colour sharp there, halve the bump and gloss maps.
function shrink(img, max) {
  const k = Math.min(1, max / Math.max(img.width, img.height)); if (k === 1) return img;
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c;
}
export async function loadTextures(onProgress) {
  const loader = new THREE.TextureLoader(), jobs = [];
  const add = (key, srgb, repeat) => jobs.push(loader.loadAsync(`tex/s/${key}.webp`).then(t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = ANISO; t.userData.file = 1; TEX[key] = t; onProgress(++done / total);
  }));
  let done = 0; const total = SURF.length * 2 + CUT.length * 2 + PLAIN.length + DATA.length;
  SURF.forEach(k => { add(k, true, true); add(k + '_n', false, true); });
  CUT.forEach(k => { add(k, true, false); add(k + '_n', false, false); });
  PLAIN.forEach(k => add(k, k !== 'gobo', true));
  DATA.forEach(k => add(k, false, true));
  await Promise.all(jobs); U.uSurf.value = grain(TEX.surf.image);
}
/** The grain of ten kinds of surface (tools/render/surfaces.py), one above the other in a picture, as a stack the shader can pick from. */
function grain(img) {
  const S = img.width >> 1, n = Math.round(img.height / S), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const p = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(S * S * n * 2);
  for (let y = 0, k = 0; y < S * n; y++) for (let x = 0; x < S; x++) { a[k++] = p[(y * c.width + x) * 4]; a[k++] = p[(y * c.width + x + S) * 4]; }
  const t = new THREE.DataArrayTexture(a, S, S, n); t.format = THREE.RGFormat; t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = SLIM ? 2 : 8; t.needsUpdate = true; return t;
}

/** The game opens with small pictures. For the HD setting the full ones take their place one by one, afterwards. `users` lists every texture in use. */
export function* sharpen(users) {
  if (SLIM) return; for (const [key, t] of Object.entries(TEX)) { if (!t.userData.file) continue;
    const img = new Image(); let ok = false; yield new Promise(f => { img.onload = () => { ok = true; f(); }; img.onerror = f; img.src = `tex/${key}.webp`; }); if (!ok || img.width <= t.image.width) continue; if (key === 'surf') { const old = U.uSurf.value; U.uSurf.value = grain(img); old.dispose(); yield; continue; } yield img.decode?.().catch(() => { });
    const old = t.source, next = new THREE.Source(isTouch ? shrink(img, t.colorSpace === THREE.SRGBColorSpace ? 2048 : 1024) : img); for (const u of new Set([t, ...users()])) if (u.source === old) { u.dispose(); u.source = next; u.needsUpdate = true; } yield;
  }
}

// ------------------------------------------------------------ materials
// Shared uniforms: leaf-shaped sunlight ("gobo"), wind and time.
export const U = { uSurf: { value: null }, uGobo: { value: null }, uGoboK: { value: 1 }, uTime: { value: 0 }, uMoss: { value: null }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirK: { value: 0 }, uMud: { value: 0 }, uTrans: { value: 1 }, uHead: { value: new THREE.Vector4() }, uHeadD: { value: new THREE.Vector3(0, 0, -1) }, uSun: { value: new THREE.Vector3(.5, .8, -.3) } };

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
export function patch(m, { sway = 0, flow = 0, trans = 0, fadeNear = 0, moss = 0, wet = 0, cover = 0, tri = 0, det = 0, dk = .8, mud = 0, surf = 0 } = {}) {
  if (SLIM) det = 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GOBO_FN)
      .replace('#include <lights_fragment_begin>',
        'vec3 gWP = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; float sunDapple = dapple(gWP);' + (cover ? ' sunDapple *= .12 + 1.05*smoothstep(.18,.62, texture2D(uGobo, gWP.zy*.13+gWP.x*.09).r);' : '') + '\n' + LIGHT_CHUNK);
    if (trans) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n{ vec3 wp0 = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; totalEmissiveRadiance += pow(diffuseColor.rgb, vec3(.8)) * vec3(1.22,1.16,.36) * uTrans * ${trans.toFixed(2)} * (.14 + 2.1*pow(dapple(wp0*vec3(1.6,.55,1.6)), 1.6)); }`);
    // the car's own lamps after dark: a warm pool on whatever lies ahead (uHead: place and strength, uHeadD: direction)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHead; uniform vec3 uHeadD; uniform float uTrans;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif (uHead.w > 0.) { vec3 hv = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition - uHead.xyz; float hl = length(hv) + .01, hc = dot(hv/hl, uHeadD); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.86,.62) * uHead.w * smoothstep(.80, .97, hc) * smoothstep(.2, 1.6, hl) / (1. + hl*hl*.012) * (.45 + .55*smoothstep(34., 4., hl)); }`);
    if (fadeNear) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>',
      `if (vViewPosition.z < ${fadeNear.toFixed(1)} && fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.99,78.23)))*43758.5) > vViewPosition.z/${fadeNear.toFixed(1)}) discard;\n#include <alphatest_fragment>`);
    // close up, a second finer copy of the picture adds grain that the big one cannot hold
    if (det) {
      const near = 'smoothstep(15., 3., vViewPosition.z)', q = tri ? 'tP.xz' : 'vMapUv'; s.fragmentShader = s.fragmentShader.replace(tri ? '#include <color_fragment>' : '#include <map_fragment>', `${tri ? '#include <color_fragment>' : '#include <map_fragment>'}
       float dW = ${near}*${dk.toFixed(2)}; vec2 dU = ${tri ? '(tW.y > .5 ? tP.xz : tW.x > tW.z ? tP.zy : tP.xy)' : q}*${det.toFixed(2)} + .37; { vec3 hi = texture2D(map, dU).rgb, lo = texture2D(map, dU, 5.).rgb; diffuseColor.rgb *= mix(vec3(1.), clamp(hi/max(lo, vec3(.02)), .45, 1.7), dW); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n//DN'); }
    // thin leaves lose coverage in the smaller mip maps: win it back so far plants stay full
    if (cover) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>',
      `{ vec2 q = vMapUv * ${cover.toFixed(1)}; float lod = .5*log2(max(dot(dFdx(q),dFdx(q)), dot(dFdy(q),dFdy(q)))); diffuseColor.a = min(1., diffuseColor.a * (1. + .22*max(0., lod))); }\n#include <alphatest_fragment>`);
    if (cover) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .3; material.specularF90 = .25;'); // soft leaf sheen
    // rocks: project the stone from three sides so nothing stretches
    if (tri) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>',
      `vec3 tP = (cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition) * ${tri.toFixed(3)}, tN = normalize((vec4(vNormal, 0.) * viewMatrix).xyz) * (gl_FrontFacing ? 1. : -1.), tW = pow(abs(tN), vec3(5.)); tW /= tW.x + tW.y + tW.z;
       diffuseColor.rgb *= texture2D(map, tP.zy).rgb*tW.x + texture2D(map, tP.xz).rgb*tW.y + texture2D(map, tP.xy).rgb*tW.z;`)
      .replace('#include <normal_fragment_maps>', `{ vec2 a = texture2D(normalMap, tP.zy).xy*2.-1., b = texture2D(normalMap, tP.xz).xy*2.-1., c = texture2D(normalMap, tP.xy).xy*2.-1.;
         vec3 o = vec3(0., a.y, a.x)*tW.x + vec3(b.x, 0., -b.y)*tW.y + vec3(c, 0.)*tW.z; normal = normalize((viewMatrix * vec4(tN + o*normalScale.x*.8, 0.)).xyz); }
       //MOSS`);
    // moss settles on upward faces, stone darkens and shines near the water line
    if (moss) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMoss;').replace(tri ? '//MOSS' : '#include <normal_fragment_maps>',
      `${tri ? '' : '#include <normal_fragment_maps>'}
       { vec3 mp = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; float up = (vec4(normal,0.)*viewMatrix).y;
         float n1 = texture2D(uGobo, mp.xz*.045+mp.y*.03).r, n2 = texture2D(uMoss, mp.xz*.31+mp.y*.17).g;
         float low = smoothstep(.1,-1.3,mp.y);
         float k = smoothstep(.45,.74, n1*.55 + n2*.80 + up*.18 + low*.10 - .22) * ${moss.toFixed(2)};
         diffuseColor.rgb *= mix(1., .62, low*${wet.toFixed(2)}); roughnessFactor *= mix(1., .55, low*${wet.toFixed(2)});
         diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uMoss, mp.xz*.42+mp.yy*.3).rgb*1.05, k); roughnessFactor = mix(roughnessFactor, .95, k); }`);
    if (flow) s.fragmentShader = s.fragmentShader.replace('float dapple(', `uniform sampler2D uMir; uniform mat4 uMirM; uniform float uMirK;
vec2 rings(vec2 p){ vec2 o=vec2(0.); for(int i=0;i<2;i++){ p=p*1.37+7.3; vec2 c=floor(p), f=fract(p)-.5; vec2 r=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5); float t=fract(uTime*(.8+r.x*.5)+r.y); vec2 q=f-(r-.5)*.4; float d=length(q)+1e-4; o+=q/d*sin((d-t*.42)*62.)*smoothstep(.09,0.,abs(d-t*.42))*(1.-t); } return o; }
float dapple(`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.); diffuseColor.a = mix(diffuseColor.a, .96, fr);
       if (uMirK > 0.) { vec3 wN = (vec4(normal,0.)*viewMatrix).xyz; vec4 mq = uMirM * vec4(rp, 1.); float k = (.20 + .78*fr)*uMirK, sp = min(1., 6./vViewPosition.z); vec2 mu = mq.xy/mq.w + wN.xz*vec2(.16,.30)*sp;
         vec3 mr = texture2D(uMir, mu).rgb*.6 + texture2D(uMir, mu + wN.zx*.05*sp).rgb*.4; outgoingLight = mix(outgoingLight, mr*1.15, k); diffuseColor.a = max(diffuseColor.a, k); } }\n#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>',
      `vec3 w1 = texture2D(normalMap, vNormalMapUv + vec2(.02,${flow.toFixed(2)})*uTime).xyz*2.-1.;
       vec3 w2 = texture2D(normalMap, vNormalMapUv*1.73 + vec2(-.05,${(flow * .6).toFixed(2)})*uTime+.4).xyz*2.-1.;
       vec3 rp = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition; vec3 wn = normalize(vec3((w1.xy+w2.xy)*normalScale*(.18+.82*smoothstep(30.,3.,vViewPosition.z)) + rings(rp.xz*1.5)*.22*smoothstep(26.,4.,vViewPosition.z), 1.)); normal = normalize(tbn*wn);`);
    if (det) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `{ vec2 dn = (texture2D(normalMap, dU).xy*2.-1.)*dW*.9; ${tri ? 'normal = normalize((viewMatrix * vec4(normalize((vec4(normal,0.)*viewMatrix).xyz + vec3(dn.x, 0., dn.y)*.7), 0.)).xyz);' : 'normal = normalize(normal + tbn[0]*dn.x + tbn[1]*dn.y);'} }\n#include <lights_physical_fragment>`);
    if (cover) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -.5);'); // keep leaf veins sharp
    // a car that has been through the soil bed carries some of it, thickest low down
    if (mud) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; uniform float uMud;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
       float mudN = texture2D(uGobo, vLP.zy*vec2(.62,.9) + vLP.x*.31).r*.45 + texture2D(uGobo, vLP.zy*3.1 + vLP.x*1.7).r*.35 + texture2D(uGobo, vLP.zx*9. + vLP.y*7.).r*.20;
       float mudK = smoothstep(.50, .66, mudN*.62 + (1. - smoothstep(.12, .56, vLP.y))*uMud*.52) * min(1., uMud*4.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13,.072,.040)*(.55 + mudN), mudK*.94); roughnessFactor = mix(roughnessFactor, .97, mudK);`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - mudK;\n#endif\nmaterial.specularColor *= 1. - .7*mudK;');
    }
    if (surf) grainy(s);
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
  m.customProgramCacheKey = () => [sway, flow, trans, fadeNear, moss, wet, cover, tri, det, dk, mud, surf].join();
  return m;
}
/** What each kind of surface is like: size of the grain, how much it shows in colour and in relief, roughness, metal, gloss coat. The number is in the vertices (aS). */
const KIND = [ // 0 enamel 1 wood 2 clay 3 straw 4 cloth 5 sand 6 fibre 7 metal 8 crumb 9 shell 10 glass 11 leaf 12 skin 13 fruit 14 painted wood 15 onion skin
  [.30, .35, .004, .0, 0, 1], [.34, 1.1, .030, .72, 0, .12], [.45, .9, .022, .85, 0, .06], [.62, 1.3, .060, .95, 0, 0], [1.15, 1.0, .016, .95, 0, 0], [.55, .9, .035, .98, 0, 0], [.55, 1.0, .030, .80, 0, .1], [.40, .5, .004, .30, .85, .4],
  [.60, 1.0, .050, .92, 0, 0], [.50, 1.0, .006, .55, 0, .25], [.30, .25, .0, .06, 0, 1], [.80, .8, .020, .55, 0, .15], [.50, .35, .004, .62, 0, .1], [.55, .7, .008, .32, 0, .8], [.34, .45, .014, .50, 0, .35], [.42, .9, .012, .34, 0, .5]];
const LAYER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 6, 0, 9, 1, 6];
function grainy(s) {
  const f = v => v.toFixed(4); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS; varying vec3 vSP, vSN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vSP = position; vSN = normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform mediump sampler2DArray uSurf; varying float vS; varying vec3 vSP, vSN;
    const vec4 KA[${KIND.length}] = vec4[](${KIND.map((k, i) => `vec4(${f(k[0])},${f(k[1])},${f(k[2])},${f(LAYER[i])})`)}); const vec3 KB[${KIND.length}] = vec3[](${KIND.map(k => `vec3(${f(k[3])},${f(k[4])},${f(k[5])})`)});`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    int kS = int(vS + .5); vec4 kA = KA[kS]; vec3 kB = KB[kS]; vec3 kP = vSP*kA.x, kW = abs(normalize(vSN + vec3(0., 1e-5, 0.))); float kFar = smoothstep(46., 9., vViewPosition.z);
    ${SLIM ? 'vec2 kT = texture(uSurf, vec3(kW.y > max(kW.x, kW.z) ? kP.xz : kW.x > kW.z ? kP.zy : kP.xy, kA.w)).rg;' : 'kW = pow(kW, vec3(6.)); kW /= kW.x + kW.y + kW.z; vec2 kT = texture(uSurf, vec3(kP.zy, kA.w)).rg*kW.x + texture(uSurf, vec3(kP.xz, kA.w)).rg*kW.y + texture(uSurf, vec3(kP.xy, kA.w)).rg*kW.z;'}
    diffuseColor.rgb *= clamp(1. + (kT.r - .5)*2.*kA.y*(.35 + .65*kFar), .25, 1.8);
    if (kS == 10) { float kN = saturate(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb = mix(diffuseColor.rgb*.30, pow(diffuseColor.rgb, vec3(.72))*1.25, smoothstep(.25, .95, kN)); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (kS > 0) roughnessFactor = kB.x; roughnessFactor = clamp(roughnessFactor + (.5 - kT.r)*.35, .04, 1.);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = kB.y;')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= kB.z;\n#endif');
  if (!SLIM) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    if (kFar > 0.) { vec3 kX = dFdx(-vViewPosition), kY = dFdy(-vViewPosition), kR1 = cross(kY, normal), kR2 = cross(normal, kX); float kD = dot(kX, kR1), kH = kT.g*kA.z*kFar; vec3 kG = sign(kD)*(dFdx(kH)*kR1 + dFdy(kH)*kR2); if (abs(kD) > 1e-12) normal = normalize(normal - clamp(kG/abs(kD), -1.2, 1.2)); }`);
}
export const MAT = {};
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t; };
/** Dry bamboo: straw colour, long fibres, a dark ring under every node. */
const cane = () => canvasTex(256, 2048, (g, w, h) => { g.fillStyle = '#c29a5c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? `rgba(110,72,30,${rnd() * .22})` : `rgba(240,215,150,${rnd() * .22})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 40 + rnd() * 300); }
  for (let k = 0; k < 14; k++) { const y = (k + .5) * h / 14, q = g.createLinearGradient(0, y - 26, 0, y + 34); q.addColorStop(0, 'rgba(70,42,16,0)'); q.addColorStop(.42, 'rgba(70,42,16,.85)'); q.addColorStop(.48, 'rgba(236,212,150,.9)'); q.addColorStop(.6, 'rgba(70,42,16,.35)'); q.addColorStop(1, 'rgba(70,42,16,0)'); g.fillStyle = q; g.fillRect(0, y - 26, w, 60); } });
/** Tomato skin: fine pale specks, streaks running down from the stalk, and a bump map of tiny pores. */
function tomatoSkin() {
  const W = 1024, H = 512, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, a = mk(), b = mk(), g = a.getContext('2d'), h = b.getContext('2d'); g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, W, H); h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
  for (let i = 0; i < 170; i++) { const x = rnd() * W, r = 30 + rnd() * 90, y = rnd() * H, k = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < .5 ? '255,205,120' : '205,150,150'; k.addColorStop(0, `rgba(${c},.10)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 420; i++) { const x = rnd() * W, l = 60 + rnd() * 240; const k = g.createLinearGradient(0, 0, 0, l), c = rnd() < .6 ? '255,235,120' : '190,120,110'; k.addColorStop(0, `rgba(${c},${.05 + rnd() * .16})`); k.addColorStop(1, `rgba(${c},0)`); g.strokeStyle = k; g.lineWidth = .8 + rnd() * 3; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + rr(-10, 10), l * .5, x + rr(-16, 16), l); g.stroke(); }
  for (let i = 0; i < 5200; i++) { const y = Math.acos(1 - 2 * rnd()) / Math.PI * H, x = rnd() * W, q = 1 / Math.max(.15, Math.sin(y / H * Math.PI)), r = .5 + rnd() * .9; g.fillStyle = `rgba(255,232,150,${.18 + rnd() * .42})`; g.beginPath(); g.ellipse(x, y, r * q, r, 0, 0, 7); g.fill(); h.fillStyle = rnd() < .5 ? 'rgba(170,170,170,.6)' : 'rgba(90,90,90,.6)'; h.beginPath(); h.ellipse(x, y, r * 1.3 * q, r * 1.3, 0, 0, 7); h.fill(); }
  return [a, b].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}
export function buildMaterials() {
  U.uGobo.value = TEX.gobo; U.uMoss.value = TEX.moss; TEX.rust_n = TEX.stone_n; TEX.wood2_n = TEX.wood_n;
  const S = (key, o = {}, p) => patch(new THREE.MeshStandardMaterial({ map: TEX[key], normalMap: TEX[key + '_n'], roughness: .75, ...o }), p);
  const N = v => new THREE.Vector2(v, v), shiny = o => { if (!SLIM) return new THREE.MeshPhysicalMaterial(o); const { clearcoat, clearcoatRoughness, ...q } = o; return new THREE.MeshStandardMaterial({ ...q, roughness: o.roughness * .8 }); };
  const wood = (color, k, o = {}, p) => patch(new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.wood_n, roughnessMap: TEX.wood_r, color, roughness: k, vertexColors: true, normalScale: N(.8), ...o }), { det: 4.3, dk: .75, ...p });
  MAT.wood = wood(0xf0c6b0, .95, {}, { dk: .4 }); MAT.wood2 = wood(0xf0c4aa, .9, {}, { dk: .4 }); MAT.crate = wood(0xd2bfae, 1.15, { normalScale: N(1.1) });
  MAT.woodwet = wood(0x8b7d72, .42, { normalScale: N(.9) });
  MAT.soil = S('soil', { roughness: 1, normalScale: N(1.35), color: new THREE.Color(1.12, 1.02, .95) }, { det: 3.7, dk: .22 });
  MAT.clod = S('soil', { roughness: 1, normalScale: N(.8), vertexColors: true, color: new THREE.Color(1.75, 1.6, 1.5), envMapIntensity: .4 }, SLIM ? {} : { tri: .3 });
  MAT.pebbles = S('pebbles', { roughness: .34, normalScale: N(1.1) }, { det: 3.1, dk: .5 });
  MAT.stone = S('stone', { color: 0xe4ebf2, roughness: .5, normalScale: N(1.25), vertexColors: true }, { moss: 1, wet: .8, tri: .27, det: 4.1 });
  MAT.moss = S('moss', { roughness: 1, normalScale: N(1.1) }, { det: 3.3 });
  MAT.terracotta = S('terracotta', { color: 0xfff6f0, roughness: .82, normalScale: N(.8), side: THREE.DoubleSide }, { det: 4.7 });
  MAT.terrawet = S('terracotta', { roughness: .3, normalScale: N(.8), color: 0xc4a99c, side: THREE.DoubleSide });
  MAT.rust = S('rust', { roughness: .35, metalness: .25, normalScale: N(1) });
  MAT.wicker = S('wicker', { roughness: .8, normalScale: N(1.2) });
  MAT.toad = S('toad', { roughness: .42, normalScale: N(.9), vertexColors: true, color: new THREE.Color(1.75, 1.7, 1.6) });
  MAT.eye = patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5 }));
  MAT.herb = S('herb', { roughness: .6, normalScale: N(1) }, { trans: .16 });
  MAT.paving = S('paving', { roughness: .9 });
  MAT.yellow = patch(new THREE.MeshStandardMaterial({ color: 0xffba00, normalMap: TEX.wood_n, normalScale: N(.22), roughness: .3 }));
  MAT.orange = patch(new THREE.MeshStandardMaterial({ color: 0xff8a00, roughness: .35, emissive: 0x662a00 }));
  const ts = tomatoSkin(); MAT.tomato = patch(shiny({ color: 0xff4212, map: ts[0], bumpMap: ts[1], bumpScale: .6, roughness: .36, clearcoat: .8, clearcoatRoughness: .12, emissive: 0x3c0a00, vertexColors: true })); MAT.tomatoS = patch(new THREE.MeshStandardMaterial({ color: 0xff4212, map: ts[0], roughness: .25, emissive: 0x3c0a00, vertexColors: true }));
  MAT.calyx = patch(new THREE.MeshStandardMaterial({ map: TEX.skin, normalMap: TEX.skin_n, color: 0xa8c888, roughness: .7, side: THREE.DoubleSide }));
  MAT.cucumber = patch(shiny({ color: 0x2f7a1c, roughness: .42, clearcoat: .3, normalMap: TEX.toad_n }));
  MAT.pepper = patch(shiny({ color: 0xcf1408, roughness: .2, clearcoat: 1, clearcoatRoughness: .1 }));
  MAT.zinc = patch(new THREE.MeshStandardMaterial({ color: 0xb4bcc0, roughness: .8, metalness: .12, roughnessMap: TEX.toad, side: THREE.DoubleSide }));
  MAT.steel = patch(new THREE.MeshStandardMaterial({ color: 0xc6d2da, roughness: .5, metalness: .2 }));
  MAT.screw = patch(new THREE.MeshStandardMaterial({ color: 0x8d9298, roughness: .38, metalness: .85 }));
  MAT.dark = patch(new THREE.MeshStandardMaterial({ color: 0x101010, roughness: .6 }));
  MAT.plastic = patch(new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: .5 }));
  MAT.bamboo = patch(new THREE.MeshStandardMaterial({ map: cane(), color: 0xc4c4ae, roughness: .6 }));
  MAT.hand = patch(new THREE.MeshStandardMaterial({ color: 0xc98a66, roughness: .6 })); MAT.sleeve = patch(new THREE.MeshStandardMaterial({ color: 0xa08a62, roughness: .95, normalMap: TEX.wicker_n, normalScale: N(.35) })); MAT.petal = patch(new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: .6, side: THREE.DoubleSide, emissive: 0x5a3a00 }));
  MAT.water = patch(new THREE.MeshStandardMaterial({ color: 0x2a3438, normalMap: TEX.water_n, normalScale: N(.4), roughness: .12, metalness: 0, transparent: true, opacity: .5, envMapIntensity: 2.4 }), { flow: .16 });
  MAT.mud = S('soil', { roughness: .34, normalScale: N(1.6), color: new THREE.Color(.62, .50, .42), envMapIntensity: 1.1 }, { det: 3.7, dk: .22 });
  MAT.mudpool = patch(new THREE.MeshStandardMaterial({ color: 0x4a2f1c, vertexColors: true, normalMap: TEX.water_n, normalScale: N(.09), roughness: .08, transparent: true, opacity: .9, envMapIntensity: 1.1, depthWrite: false }), { flow: .05 });
  MAT.film = patch(new THREE.MeshStandardMaterial({ color: 0x4a3a2c, normalMap: TEX.water_n, normalScale: N(.2), roughness: .04, transparent: true, opacity: .45, envMapIntensity: 1.1, depthWrite: false }), { flow: .05 });
  MAT.puddle = patch(new THREE.MeshStandardMaterial({ color: 0x1c1108, vertexColors: true, normalMap: TEX.water_n, normalScale: N(.07), roughness: .05, transparent: true, opacity: .80, envMapIntensity: 1.5, depthWrite: false }), { flow: .05 });
  MAT.drops = new THREE.MeshBasicMaterial({ color: 0xdcebf2, transparent: true, opacity: .55 });
  MAT.gold = new THREE.MeshStandardMaterial({ color: 0xffb52a, metalness: .55, roughness: .25, emissive: 0xa86200, envMapIntensity: 1.5 });
  const leaf = (key, trans, sway, o = {}) => patch(new THREE.MeshStandardMaterial({ map: TEX[key], normalMap: TEX[key + '_n'], normalScale: N(.75), alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .62, ...o }), { trans, sway, fadeNear: 1.6, cover: TEX[key].image.width });
  MAT.lettuce = leaf('lettuce', .13, .02, { vertexColors: true, color: new THREE.Color(1.12, 1.22, 1.0), roughness: .42, normalScale: N(1.1), envMapIntensity: .75 }); MAT.vine = leaf('vine', .26, .05, { roughness: .55 });
  MAT.tomleaf = leaf('tomleaf', .30, .06, { color: 0xe2ecb8 }); MAT.heart = MAT.seedling = leaf('leafs', .27, .05, { roughness: .5, normalScale: N(1) }); MAT.sepal = leaf('leafs', .08, 0, { roughness: .6, color: 0xc4d4b0 }); MAT.dill = leaf('dill', .24, .06);
  MAT.reeds = leaf('reeds', .08, .09, { color: 0xc9c4b4, roughness: .72, normalScale: N(.45) }); MAT.cup = leaf('cup', .12, .07, { roughness: .4, color: 0xffd9a0 }); MAT.clover = leaf('clover', .12, .04, { roughness: .6 });
}

/** On a phone that runs smoothly the picture gets sharper in these steps. */
const RISE = [1, 1.18, 1.36, 1.55];
// ------------------------------------------------------------ renderer + post
export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = SLIM ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .15, 260);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.bias = -.0006; sh.normalBias = .035; sh.radius = 3;
    Object.assign(sh.camera, { left: -13, right: 13, top: 22, bottom: -9, near: 1, far: 70 });
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445522, 1); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.auto = QUALITY.auto; this.tier = QUALITY.tier; this.top = saved('sharpTop') || 9; this.scale = this.auto && this.tier && saved('sharp') > 1 ? RISE[saved('sharp') - 1] ?? 1 : 1; this.good = 0; this.ms = []; this.slow = 0;
    this.blur = 0; this.fade = 1; this.flash = 0; this.focus = new THREE.Vector2(.5, .5);
    this._post(); this.resize(); addEventListener('resize', () => this.resize());
  }
  _post() {
    const V = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    // screen-space ambient occlusion: soft contact shadows in every corner
    this.mAO = mk(`uniform sampler2D d; uniform vec2 px; uniform vec4 pj; uniform float rad;
      float Z(vec2 u){ float z=texture2D(d,u).x*2.-1.; return pj.w/(z+pj.z); }
      vec3 P(vec2 u){ float z=Z(u); return vec3((u*2.-1.)*pj.xy*z, z); }
      void main(){
        vec3 p=P(v); if(p.z>70.){ gl_FragColor=vec4(1.,1.,0.,1.); return; }
        vec3 a=P(v+vec2(px.x,0.))-p, b=p-P(v-vec2(px.x,0.)), e=P(v+vec2(0.,px.y))-p, f=p-P(v-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(e.z)<abs(f.z)?e:f)); if(n.z>0.) n=-n;
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), o=0., R=rad*(1.+p.z*.045);
        for(int i=0;i<12;i++){ float k=(float(i)+j)/12., t=k*21.991+j*6.283; vec2 s=vec2(cos(t),sin(t))*k*R/(pj.xy*p.z)*.5;
          vec3 w=P(v+s)-p; float l=dot(w,w); o+=max(0.,dot(w,n)-.02*p.z*.12)/(l+.012)*smoothstep(R*R*1.3,0.,l)*sqrt(l); }
        gl_FragColor=vec4(clamp(1.-o/12.*2.1,0.,1.), p.z/70., 0., 1.); }`, { d: { value: null }, px: { value: new THREE.Vector2() }, pj: { value: new THREE.Vector4() }, rad: { value: .55 } });
    this.mAOb = mk('uniform sampler2D t; uniform vec2 px; void main(){ vec2 c=texture2D(t,v).xy; float s=0.,w=0.; for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){ vec2 q=texture2D(t,v+vec2(x,y)*px).xy; float k=1./(.0006+abs(q.y-c.y)*(1.+0.*c.x)); s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mBright = mk('uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,v).rgb,vec3(12.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.9,2.4,l),1.); }', { t: { value: null } });
    this.mBlur = mk('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mOut = Object.assign(mk(`uniform sampler2D t,b,ao; uniform vec2 px; uniform float blur,fade,flash,sat,expo,asp; uniform vec2 vp,car; uniform vec3 tint;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 dir=v-vp; vec2 e=(v-car)*vec2(asp,1.);
        // keep the car crisp, smear the ground rushing past underneath and beside us
        float w=smoothstep(.13,.5,length(e*vec2(1.,.9)))*smoothstep(.06,.55,length(dir*vec2(asp,1.)));
        float amt=blur*w*(.005+.009*smoothstep(car.y+.05,car.y-.3,v.y)), j=h(gl_FragCoord.xy)-.5; vec3 c=vec3(0.);
        int N = amt*length(dir) < px.y*.7 ? 1 : TAPS; if (N == 1) amt = 0.;
        for(int i=0;i<N;i++){ vec2 u=v-dir*amt*((float(i)+.5+j)/float(TAPS)-.5)*2.; vec3 q=min(texture2D(t,u).rgb,vec3(20.));
          #ifdef AO
          float o=texture2D(ao,u).x; q*=mix(vec3(o),vec3(1.),vec3(.10,.03,0.)*(1.-o));
          #endif
          c+=q; }
        c=c/float(N); // light unsharp mask keeps the still parts of the picture crisp
        vec3 s4=min(texture2D(t,v+vec2(px.x,0.)).rgb,20.)+min(texture2D(t,v-vec2(px.x,0.)).rgb,20.)+min(texture2D(t,v+vec2(0.,px.y)).rgb,20.)+min(texture2D(t,v-vec2(0.,px.y)).rgb,20.);
        vec3 c0=min(texture2D(t,v).rgb,20.); c*=clamp(1.+.62*(1.-smoothstep(.0,.02,amt*length(dir)))*(dot(c0,vec3(1.))-dot(s4,vec3(.25)))/max(.05,dot(c0,vec3(1.))),.72,1.35); c+=texture2D(b,v).rgb*.30;
        c*=expo*tint; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat);
        c=pow(c,vec3(1./2.2)); vec2 q=v-.5; c*=1.-dot(q,q)*.28; c+=(j)*.007; c=mix(c,vec3(1.),flash); c*=fade;
        gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, ao: { value: null }, px: { value: new THREE.Vector2() }, blur: { value: 0 }, fade: { value: 1 }, flash: { value: 0 }, sat: { value: 1.12 }, expo: { value: 1 }, asp: { value: 1 }, vp: { value: new THREE.Vector2(.5, .7) }, car: { value: this.focus }, tint: { value: new THREE.Vector3(1, 1, 1) } }), { defines: {} });
  }
  /** Sharp first: aim for the screen's own pixels, up to what this quality level allows. */
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h; const t = this.tier; this.ao = t === 0;
    const sh = this.sun.shadow, size = [isTouch ? 2048 : 4096, 1024, 768][t]; if (sh.mapSize.x !== size) { sh.mapSize.setScalar(size); sh.map?.dispose(); sh.map = null; }
    const taps = [8, 4, 3][t]; if (this.mOut.defines.TAPS !== taps) { this.mOut.defines = { TAPS: taps, ...(t ? {} : { AO: 1 }) }; this.mOut.needsUpdate = true; }
    const room = Math.sqrt([isTouch ? 2.4e6 : 3.7e6, 1e6, 5.5e5][t] / (w * h)), most = Math.min(devicePixelRatio || 1, 3); this.pr = this.fixed ?? (this.scale > 1 ? Math.min(most, room * this.scale) : Math.min(most, room) * this.scale); this.full = this.pr >= most - .01;
    this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false);
    const W = Math.floor(w * this.pr), H = Math.floor(h * this.pr), T = THREE.HalfFloatType;
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.b1?.dispose(); this.b2?.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: T, samples: t ? 2 : 4 }); if (this.ao) this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.a1?.dispose(); this.a2?.dispose(); this.a1 = this.a2 = null; if (this.ao) { this.a1 = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H / 2), { type: T, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.a2 = new THREE.WebGLRenderTarget(this.a1.width, this.a1.height, { type: T, depthBuffer: false }); }
    const bw = Math.max(2, W >> 3), bh = Math.max(2, H >> 3);
    this.b1 = new THREE.WebGLRenderTarget(bw, bh, { type: T, depthBuffer: false }); this.b2 = this.b1.clone();
    this.cam.aspect = w / h; this.cam.fov = w < h ? 70 : 50; this.cam.updateProjectionMatrix();
  }
  /** Steps down until the game runs smoothly: first sharpness, then the quality level. The level that worked is remembered for the next visit.
   *  When nothing helps and frames sit at exactly 30 per second, the phone itself is holding them there (battery saver), so the picture goes back up. */
  steps() { const s = []; for (let t = this.auto ? QUALITY.first : this.tier; t <= (this.auto ? 2 : this.tier); t++) s.push([t, 1], [t, .82]); s.push([s[s.length - 1][0], .68]); return s; }
  adapt(ms) {
    if (this.lock) return; const a = this.ms; a.push(Math.min(ms, 250)); if (a.length < 40) return;
    const b = a.slice(10).sort((x, y) => x - y), m = b[15], late = b[26]; this.ms = [];
    if (this.scale > 1 && (m > 19 || late > 27)) { if (++this.slow < 2 && m < 28) return; const k = Math.max(0, RISE.indexOf(this.scale) - 1); this.top = k + 1; this.good = 0; this.use(this.tier, RISE[k]); this.onSharp?.(this.top); return; } // that was a little too much: back one step, and stay there
    if (m < 21) { this.slow = 0; this.good = m < 18 && late < 21 ? this.good + 1 : 0; const k = RISE.indexOf(this.scale) + 1; if (this.auto && this.tier && !this.full && this.good > 7 && k > 0 && k < Math.min(RISE.length, this.top)) { this.good = 0; this.use(this.tier, RISE[k]); this.onSharp?.(k + 1, true); } return; }
    if (++this.slow < 2 && m < 40) return; this.slow = 1;
    const S = this.steps(); let k = S.findIndex(([t, v]) => t === this.tier && v === this.scale); this.from ??= [k, m];
    if (k < S.length - 1) k++; else { this.lock = true; if (Math.abs(m - 33.3) < 2 && Math.abs(this.from[1] - 33.3) < 2) k = this.from[0]; else return; }
    this.use(...S[k]); this.onStep?.(this.tier);
  }
  use(tier, scale = 1) { this.tier = QUALITY.tier = tier; this.scale = scale; this.ms = []; this.resize(); }
  /** 0 = automatic, 1 = HD, 2 = Medium, 3 = Low */
  quality(v) { const auto = v === 0, t = auto ? Math.max(QUALITY.first, saved('autoTier') - 1) : v - 1; this.auto = auto; this.lock = false; this.slow = this.good = 0; this.from = undefined; if (t !== this.tier || this.scale !== 1) this.use(t); }
  /** Prepares an object's shaders without stopping the game; it is shown once they are ready. */
  warm(o) {
    const r = this.r, was = r.getRenderTarget(); r.setRenderTarget(this.rt); const p = r.compileAsync(o, this.cam, this.scene); r.setRenderTarget(was); o.visible = false; const on = () => { o.visible = true; }; p.then(on, on); setTimeout(on, 1500);
  }
  /** Draws objects once, tiny and unseen, so that their shapes are already on the graphics chip when the road reaches them. */
  touch(o) {
    const c = this.tc ??= new THREE.OrthographicCamera(-60, 60, 60, -60, .1, 400), r = this.r; if (this.tt?.samples !== this.rt.samples) { this.tt?.dispose(); this.tt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: this.rt.samples }); } // the same kind of target as the real picture, or the chip would prepare everything twice
    c.layers.set(5); for (const l of [this.sun, this.hemi]) l.layers.enable(5);
    o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); o.traverse(q => { q.wasOn = q.visible; q.visible = true; q.wasCull = q.frustumCulled; q.frustumCulled = false; }); c.position.set(b.x, b.y + 200, b.z); c.lookAt(b); o.traverse(q => q.layers.enable(5)); const a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.tt); r.render(this.scene, c); r.setRenderTarget(null); r.shadowMap.autoUpdate = a; o.traverse(q => { q.layers.disable(5); q.visible = q.wasOn; q.frustumCulled = q.wasCull; });
  }
  pass(m, out) { this.q.material = m; this.r.setRenderTarget(out); this.r.render(this.qs, this.qc); }
  /** Draws the scene upside down below the water level, for the wet mirror of banks, sky and car. `plane` is the water height, or null for dry worlds. */
  mirror() {
    const y = this.plane, on = y != null && this.tier === 0, r = this.r; U.uMirK.value = on ? 1 : 0; if (!on) return; if (isTouch && (this.odd = !this.odd) && this.mir) return;
    const w = Math.ceil(this.rt.width * .4), h = Math.ceil(this.rt.height * .4); if (this.mir?.width !== w || this.mir.height !== h) { this.mir?.dispose(); this.mir = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); this.mc ??= new THREE.PerspectiveCamera(); }
    const c = this.cam, m = this.mc, V = THREE.Vector3; c.updateMatrixWorld(); const flip = v => (v.y = 2 * y - v.y, v), at = flip(new V(0, 0, -1).applyMatrix4(c.matrixWorld)), up = new V(0, 1, 0).applyQuaternion(c.quaternion); up.y *= -1; m.position.copy(flip(c.position.clone())); m.up.copy(up.negate()); m.lookAt(at); m.far = c.far; m.updateMatrixWorld(); m.projectionMatrix.copy(c.projectionMatrix);
    U.uMirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const p = new THREE.Plane(new V(0, 1, 0), -y).applyMatrix4(m.matrixWorldInverse), k = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), e = m.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(q)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); // cut off what is under water
    const hid = [MAT.water, MAT.water2, MAT.pebbles, MAT.cobble, MAT.tar, MAT.street, MAT.smear].filter(x => x?.visible); for (const x of hid) x.visible = false; r.shadowMap.autoUpdate = false; U.uMir.value = null; U.uMirK.value = 0; r.setRenderTarget(this.mir); r.clear(); r.render(this.scene, m); r.shadowMap.autoUpdate = true; U.uMir.value = this.mir.texture; U.uMirK.value = 1; for (const x of hid) x.visible = true;
  }
  render() {
    this.mirror(); const r = this.r, u = this.mOut.uniforms;
    r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    u.px.value.set(1 / this.rt.width, 1 / this.rt.height); u.ao.value = this.a2?.texture ?? null;
    if (this.ao) {
      const c = this.cam, m = this.mAO.uniforms, e = c.projectionMatrix.elements; m.d.value = this.rt.depthTexture; m.px.value.set(1 / this.rt.width, 1 / this.rt.height); m.pj.value.set(1 / e[0], 1 / e[5], e[10], e[14]); this.pass(this.mAO, this.a1);
      this.mAOb.uniforms.t.value = this.a1.texture; this.mAOb.uniforms.px.value.set(1 / this.a1.width, 1 / this.a1.height); this.pass(this.mAOb, this.a2);
    }
    this.mBright.uniforms.t.value = this.rt.texture; this.pass(this.mBright, this.b1);
    for (let i = 0; i < 2; i++) {
      this.mBlur.uniforms.t.value = this.b1.texture; this.mBlur.uniforms.d.value.set((1 + i) / this.b1.width, 0); this.pass(this.mBlur, this.b2);
      this.mBlur.uniforms.t.value = this.b2.texture; this.mBlur.uniforms.d.value.set(0, (1 + i) / this.b1.height); this.pass(this.mBlur, this.b1);
    }
    u.t.value = this.rt.texture; u.b.value = this.b1.texture; u.blur.value = this.blur; u.fade.value = this.fade; u.flash.value = this.flash; u.asp.value = this.w / this.h;
    const p = new THREE.Vector3(0, 0, -1).transformDirection(this.cam.matrixWorld); p.y = 0; p.normalize().multiplyScalar(500).add(this.cam.position).project(this.cam); u.vp.value.set(p.x * .5 + .5, p.y * .5 + .5);
    this.pass(this.mOut, null);
  }
  /** Reflections come from the scene itself, captured where the car drives. */
  capture(pos) {
    const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(this.scene, 0, .2, 250, { position: pos, size: 256 }); p.dispose(); return t.texture;
  }
}
