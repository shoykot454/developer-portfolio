// The sticker album: three stickers are hidden in every world. All 24 together win the golden buggy.
import { THREE, clamp } from './core.js';
export const STICKERS = [['Garden', 'Tomato', 'Lettuce', 'Watering can'], ['Creek', 'Toad', 'Stone', 'Paper boat'], ['Playroom', 'Train', 'Toy bricks', 'Ball'], ['Kitchen', 'Egg', 'Mug', 'Onion'], ['Fair', 'Clay horse', 'Kite', 'Stall'], ['Beach', 'Crab', 'Sand castle', 'Bucket'], ['Dhaka', 'Rickshaw', 'CNG', 'Tea stall'], ['Snow', 'Snowman', 'Penguin', 'Fir tree']];
export const ALL = STICKERS.length * 3;
let map, back, rim, mats = [];
function kit() {
  if (map) return; map = new THREE.TextureLoader().load('tex/stickers.webp'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, 'rgba(255,176,20,.95)'); q.addColorStop(.45, 'rgba(255,170,20,.6)'); q.addColorStop(1, 'rgba(255,190,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,240,180,.5)'; g.translate(64, 64); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, -62); g.lineTo(3, 0); g.fill(); }
  back = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }); rim = new THREE.PlaneGeometry(1.9, 1.9);
}
export class Album {
  constructor(store) { this.s = store; }
  get bits() { return this.s.get('album'); }
  has(i) { return Math.floor(this.bits / 2 ** i) % 2 === 1; }
  get count() { let n = 0; for (let i = 0; i < ALL; i++) if (this.has(i)) n++; return n; }
  take(i) { if (this.has(i)) return false; this.s.set('album', this.bits + 2 ** i); return true; }
  /** One the player still needs from this world, or -1. */
  missing(w) { const L = [0, 1, 2].map(k => w * 3 + k).filter(i => !this.has(i)); return L.length ? L[Math.floor(Math.random() * L.length)] : -1; }
  /** The sticker as it stands on the road: its picture in front of a soft golden glow, always facing the driver. */
  card(i) {
    kit(); const o = new THREE.Group(), g = new THREE.PlaneGeometry(1.15, 1.15), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 6 + u.getX(k)) / 6, 1 - (Math.floor(i / 6) + 1 - u.getY(k)) / 4);
    const a = new THREE.Mesh(rim, back), b = new THREE.Mesh(g, mats[0] ??= new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .35, fog: false, side: THREE.DoubleSide })); a.position.z = -.06; a.renderOrder = 3; b.renderOrder = 4; o.add(a, b); return o;
  }
  /** Writes the album page. */
  page(el) {
    el.innerHTML = STICKERS.map(([name, ...L], w) => `<div><h3>${name}</h3><p>${L.map((t, k) => { const i = w * 3 + k, on = this.has(i); return `<span class="${on ? 'on' : ''}"><i style="background-position:${i % 6 * 20}% ${(Math.floor(i / 6) * 100 / 3).toFixed(2)}%"></i>${on ? t : '?'}</span>`; }).join('')}</p></div>`).join('');
  }
}
/** A place at the side of the road where a sticker can stand without luring the car into anything. */
export function nook(track, m) {
  if (m.d1 - m.d0 < 24) return null; for (let i = 0; i < 40; i++) {
    const d = m.d0 + 6 + Math.random() * (m.d1 - m.d0 - 12), x = track.lineAt(d) + (Math.random() < .5 ? -1 : 1) * (i < 26 ? 1.1 + Math.random() * .8 : Math.random() * .7), h = track.hit(x, d); if (!h || h.y > m.y0 + 1.5) continue;
    if ([[-.6, 0], [.6, 0], [0, -3], [0, 3]].some(([a, b]) => { const k = track.hit(x + a, d + b); return !k || Math.abs(k.y - h.y) > .3; }) || track.O.some(o => !o.wet && Math.abs(o.d - d) < 7 + o.r && Math.abs(o.x - x) < o.r + 1.7) || track.racks.some(r => d > r.d - 4 && d < r.d + 6) || track.loops.some(q => Math.abs(d - q.d) < 16) || track.pads.some(q => d > q.d0 - 4 && d < q.d + q.l + 4) || track.caps.some(c => Math.abs(c.d - d) < 3) || track.rides.some(q => d > q.d0 - 8 && d < q.d1 + 4)) continue;
    return { x, d, y: h.y + .78 };
  } return null;
}
