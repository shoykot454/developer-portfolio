// The ghost: the player's best run drives along as a see-through car. The run is kept as its distance and its place
// beside the racing line four times a second, so it fits any road the game lays.
import { THREE, QUALITY, clamp, lerp, damp } from './core.js';
import { mergeGeometries } from './props.js';
import { racer, wheel } from './rivals.js';
const STEP = .25, MOST = 7200, KEY = 'toyrace.ghost';
export class Ghost {
  constructor(scene) {
    this.on = true; this.rec = []; this.best = this.read(); const w = wheel(), g = mergeGeometries([racer(0xffffff, 0xffffff), ...[[-.44, -.55], [.44, -.55], [-.44, .52], [.44, .52]].map(([x, z]) => w.clone().translate(x, .205, z))]); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { a: { value: 0 }, c: { value: new THREE.Color(.06, .42, 1.25) } }, vertexShader: 'varying float f; varying float y; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); f=1.-abs(dot(n,normalize(-v.xyz))); y=position.y; gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform float a; uniform vec3 c; varying float f; varying float y; void main(){ gl_FragColor=vec4(c*(.55+1.7*f*f)+vec3(.10,.2,.25)*y,a*(.34+.66*f)); }' })); this.o.frustumCulled = false; this.o.renderOrder = 3; this.o.visible = false; scene.add(this.o);
  }
  read() { try { const [n, t] = (localStorage.getItem(KEY) || '').split('|'); if (!t) return null; let d = 0; const L = t.split(',').map(q => { const [a, b] = q.split('.'); d += parseInt(a, 36); return [d / 10, parseInt(b, 36) / 20]; }); return L.length > 20 && L.every(q => isFinite(q[0]) && isFinite(q[1])) ? { score: +n, L } : null; } catch { return null; } }
  begin() { this.rec = []; this.t = 0; this.x = this.y = null; this.k = 0; this.won = 0; this.lead = 0; }
  /** Once per picture while the player drives. True at the moment the ghost's whole run has been beaten. */
  note(dt, total, off) { this.t += dt; while (this.rec.length * STEP <= this.t && this.rec.length < MOST) { const p = this.rec.at(-1); this.rec.push([Math.max(p?.[0] ?? 0, total), clamp(off, -6, 6)]); } }
  /** Keeps this run if it set a record. */
  keep(score) { if (this.rec.length < 24) return; this.best = { score, L: this.rec.slice() }; let was = 0; try { localStorage.setItem(KEY, score + '|' + this.best.L.map(([d, x]) => { const q = Math.round(d * 10), s = (q - was).toString(36) + '.' + Math.round(x * 20).toString(36); was = q; return s; }).join(',')); } catch { } }
  draw(dt, base, C, track, show) {
    const o = this.o, L = this.best?.L; if (!show || !this.on || !L) { o.visible = false; return; } const k = this.t / STEP, i = Math.floor(k); if (i >= L.length - 1) { o.visible = false; return; }
    const A = L[i], B = L[i + 1], f = k - i, d = lerp(A[0], B[0], f) - base, gap = d - C.d; if (gap < -7 || gap > (QUALITY.tier ? 48 : 80) || d < .5 || d > track.end - 30) { o.visible = false; this.x = null; return; }
    const r = track.ride(d), p = r?.pose(d), X = p ? p.x : track.lineAt(d) + lerp(A[1], B[1], f), h = p ? p.y : track.hit(X, d)?.y; const x = this.x === null ? X : damp(this.x, X, 9, dt), y = h === undefined ? this.y ?? C.y : this.x === null ? h : damp(this.y ?? h, h, 12, dt), side = this.x === null ? 0 : (x - this.x) / Math.max(dt, .004); this.x = x; this.y = y;
    o.position.set(x, y + .02, -d); o.rotation.set(0, damp(o.rotation.y, clamp(-side * .06, -.5, .5), 8, dt), p?.roll ?? 0); const near = clamp(Math.hypot(gap, (x - C.x) * 1.6) / 2.6, .22, 1), far = clamp((QUALITY.tier ? 48 : 80) - gap, 0, 12) / 12; o.material.uniforms.a.value = .85 * near * far; o.visible = true;
  }
}
