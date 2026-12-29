// Work that used to keep the loading picture up. Now it is done in small steps between pictures, while the title is shown
// or the car drives. Each step is one `yield`; a step that comes too late is simply done when it is needed.
import { THREE } from './core.js';
export class Later {
  constructor() { this.q = []; this.n = 0; this.now = null; }
  add(fn) { this.q.push(fn); }
  get idle() { return !this.now && !this.q.length; }
  /** One step. A step may yield a promise: the work goes on once that has settled. */
  step(every = 1) {
    if (this.wait || ++this.n % every) return false; this.now ??= this.q.shift()?.() ?? null; if (!this.now) return false;
    try { const r = this.now.next(); if (r.done) this.now = null; else if (r.value?.then) { this.wait = true; const on = () => { this.wait = false; }; Promise.race([r.value, new Promise(f => setTimeout(f, 4000))]).then(on, on); } } catch (e) { console.error(e); this.now = null; } return true;
  }
}
/** Takes the picture for the reflections one side at a time, so that no single frame has to draw all six. `inside(fn)` puts the wanted world in place while fn runs. */
export function* capture(stage, pos, inside, done) {
  const r = stage.r, t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), c = new THREE.CubeCamera(.2, 250, t); c.position.copy(pos); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true);
  for (let i = 0; i < 6; i++) { inside(() => { const tone = r.toneMapping, sh = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.setRenderTarget(t, i); r.clear(); r.render(stage.scene, c.children[i]); r.setRenderTarget(null); r.toneMapping = tone; r.shadowMap.autoUpdate = sh; }); yield; }
  const p = new THREE.PMREMGenerator(r), e = p.fromCubemap(t.texture); p.dispose(); t.dispose(); done(e.texture);
}
