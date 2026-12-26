// Everything the player can choose, in one list. Each choice is kept in localStorage as its number + 1 (0 = never set).
const ON = ['চালু', 'বন্ধ'], reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
export const GROUPS = [
  ['গাড়ি চালানো', [
    ['finger', 'আঙুল টেনে', ON, 0],
    ['wheel', 'স্টিয়ারিং চাকা', ON, touch ? 0 : 1],
    ['tilt', 'জাইরো (ফোন কাত করে)', ON, touch ? 0 : 1],
    ['turn', 'আঙুল ও চাকায় কতটা ঘুরবে', ['কম', 'মাঝারি', 'বেশি'], 1],
    ['gyro', 'জাইরোতে কতটা ঘুরবে', ['কম', 'মাঝারি', 'বেশি'], 1]]],
  ['চাকা কেমন হবে', [
    ['wpos', 'কোথায় থাকবে', ['বামে', 'মাঝে', 'ডানে'], 1],
    ['wsize', 'কত বড়', ['ছোট', 'মাঝারি', 'বড়'], 1]]],
  ['শব্দ', [
    ['vol', 'গেমের আওয়াজ', ['বন্ধ', 'কম', 'মাঝারি', 'জোরে'], 3],
    ['engine', 'ইঞ্জিনের আওয়াজ', ['বন্ধ', 'কম', 'পুরো'], 2]]],
  ['ছবি', [
    ['pic', 'ছবির মান', ['HD', 'দ্রুত'], 0],
    ['blur', 'জোরে চললে ঝাপসা ভাব', ON, reduced ? 1 : 0],
    ['shake', 'ধাক্কায় স্ক্রিন কাঁপা', ON, reduced ? 1 : 0]]]];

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
