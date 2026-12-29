// Something new every day: a gift that grows with the days in a row, and three small jobs that count over all runs of the day.
const KIND = [['stars', n => `Collect ${n} stars`, 60], ['dist', n => `Drive ${n} m`, 1500], ['pins', n => `Knock down ${n} pins`, 40], ['land', n => `Land ${n} jumps`, 8], ['close', n => `Pass ${n} things closely`, 8], ['caps', n => `Pick up ${n} capsules`, 5], ['loops', n => `Drive ${n} loops`, 3], ['smash', n => `Smash ${n} things with big wheels`, 6], ['pass', n => `Overtake ${n} cars`, 5]];
export const GIFTS = [20, 30, 40, 50, 65, 80, 120], PAY = [20, 30, 40];
export class Daily {
  constructor(store) { this.s = store; this.last = {}; this.roll(); }
  today() { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); }
  roll() {
    const s = this.s, d = this.day = this.today(); if (s.get('dDay') !== d) { s.set('dDay', d); s.set('dDone', 0); for (const i of [0, 1, 2]) s.set('dp' + i, 0); }
    const pool = KIND.slice(); let r = d * 7919 % 10007; this.jobs = [0, 1, 2].map(i => { r = (r * 48271 + 11) % 2147483647; const [key, text, n] = pool.splice(r % pool.length, 1)[0]; return { key, n, text: text(n), pay: PAY[i], have: s.get('dp' + i), done: !!(s.get('dDone') >> i & 1) }; });
    const g = s.get('dGift'); this.open = g !== d; const row = g === d || g === d - 1 ? s.get('dRow') : 0; this.at = this.open ? row % 7 : (row + 6) % 7; this.row = row;
  }
  claim() { if (!this.open) return 0; const n = GIFTS[this.at]; this.s.set('dGift', this.day); this.s.set('dRow', this.row + 1); this.roll(); return n; }
  begin() { this.last = {}; this.roll(); }
  /** Counts what the run has added since the last call; returns the jobs that were finished by it. */
  count(run) { const out = []; this.jobs.forEach((j, i) => { const v = run[j.key] ?? 0, a = v - (this.last[j.key] ?? 0); if (a <= 0) return; this.last[j.key] = v; if (j.done) return; j.have += a; if (j.have >= j.n) { j.done = true; this.s.set('dDone', this.s.get('dDone') | 1 << i); this.s.set('dp' + i, j.n); out.push(j); } }); return out; }
  save() { this.jobs.forEach((j, i) => this.s.set('dp' + i, Math.min(j.n, Math.floor(j.have)))); }
  get news() { return this.open; }
}
