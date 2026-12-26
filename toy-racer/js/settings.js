// Everything the player can choose, in one list. Each choice is kept in localStorage as its number + 1 (0 = never set).
const ON = ['On', 'Off'], reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
export const GROUPS = [
  ['Steering', [
    ['finger', 'Drag with a finger', ON, 0],
    ['wheel', 'Steering wheel', ON, touch ? 0 : 1],
    ['tilt', 'Tilt the phone (gyro)', ON, touch ? 0 : 1],
    ['turn', 'Finger and wheel strength', ['Low', 'Medium', 'High'], 1],
    ['gyro', 'Tilt strength', ['Low', 'Medium', 'High'], 1]]],
  ['Wheel on screen', [
    ['wpos', 'Position', ['Left', 'Middle', 'Right'], 1],
    ['wsize', 'Size', ['Small', 'Medium', 'Large'], 1]]],
  ['Sound', [
    ['vol', 'Game volume', ['Off', 'Low', 'Medium', 'Loud'], 3],
    ['engine', 'Engine volume', ['Off', 'Low', 'Full'], 2]]],
  ['Picture', [
    ['gfx', 'Quality', ['Auto', 'HD', 'Medium', 'Low'], 0],
    ['blur', 'Speed blur', ON, reduced ? 1 : 0],
    ['shake', 'Screen shake', ON, reduced ? 1 : 0]]]];

export class Settings {
  /** apply(key, value, byPlayer) puts one choice into effect. */
  constructor(el, store, apply) {
    this.store = store; this.apply = apply; this.v = {}; this.def = {}; this.row = {};
    for (const [title, rows] of GROUPS) {
      const h = document.createElement('h3'); h.textContent = title; el.append(h);
      for (const [k, name, opts, def] of rows) {
        this.def[k] = def; this.v[k] = Math.min((store.get(k) || def + 1) - 1, opts.length - 1);
        const r = document.createElement('div'), l = document.createElement('span'), g = document.createElement('div'); r.className = 'row'; l.textContent = name; l.id = 'set-' + k; g.className = 'seg'; g.setAttribute('role', 'group'); g.setAttribute('aria-labelledby', l.id);
        opts.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o; b.dataset.k = k; b.dataset.i = i; b.onclick = () => this.set(k, i, true); g.append(b); });
        r.append(l, g); el.append(r); this.row[k] = r; this.mark(k);
      }
    }
  }
  mark(k) { for (const b of this.row[k].querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.i === this.v[k]); }
  /** keep = false changes it for this visit only. */
  set(k, i, byPlayer = false, keep = true) { this.v[k] = i; if (keep) this.store.set(k, i + 1); this.mark(k); this.apply(k, i, byPlayer); }
  on(k) { return this.v[k] === 0; }
  all() { for (const k in this.v) this.apply(k, this.v[k], false); }
  reset() { for (const k in this.v) if (this.v[k] !== this.def[k]) this.set(k, this.def[k], true); }
}
