// All sound is synthesised, no audio files.
export class Sound {
  constructor() { this.on = true; }
  init() {
    if (this.c) { this.c.resume(); return; }
    try { this.c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } const c = this.c;
    this.m = c.createGain(); this.m.gain.value = this.on ? .8 : 0; const k = c.createDynamicsCompressor(); this.m.connect(k); k.connect(c.destination);
    const n = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.eg = c.createGain(); this.eg.gain.value = 0; this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 700; this.ef.Q.value = 2; this.ef.connect(this.eg); this.eg.connect(this.m);
    this.os = [['sawtooth', 1, .5], ['square', .5, .35], ['triangle', 2.01, .4]].map(([t, r, g]) => { const o = c.createOscillator(), a = c.createGain(); o.type = t; o.frequency.value = 80 * r; a.gain.value = g; o.connect(a); a.connect(this.ef); o.start(); o.r = r; return o; });
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.m); s.start(); return { b, g }; };
    this.road = loop('bandpass', 300, .8); this.rain = loop('highpass', 2600, .3); this.wind = loop('lowpass', 420, .5);
  }
  mute(v) { this.on = !v; if (this.m) this.m.gain.value = v ? 0 : .8; }
  drive(v, air, kind, active) {
    if (!this.c) return; const t = this.c.currentTime, S = (p, x, k = .06) => p.setTargetAtTime(x, t, k), n = v / 15;
    const E = this.eng ?? { g: 1, f: 1 }; S(this.eg.gain, active ? .085 * E.g : 0, .1); for (const o of this.os) S(o.frequency, (62 + 58 * n + (air ? 46 : 0)) * o.r * E.f); S(this.ef.frequency, 420 + 700 * n + (air ? 500 : 0));
    const K = { wood: [260, .22], soil: [520, .2], leaf: [2600, .16], stone: [420, .2], pipe: [180, .3], metal: [900, .16], water: [1500, .26], wet: [1200, .24] }[kind] || [300, .2]; S(this.road.b.frequency, K[0]); S(this.road.g.gain, active && !air ? K[1] * n : 0); S(this.wind.g.gain, active ? .05 * n : .02);
  }
  world(w) { this.w = w; if (this.c) this.rain.g.gain.setTargetAtTime(w ? .075 : 0, this.c.currentTime, .5); }
  tone(f0, f1, len, g = .2, type = 'sine', at = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a); a.connect(this.m); o.start(t); o.stop(t + len + .02); }
  noise(f, len, g = .3, type = 'lowpass', q = .7, at = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(60, f * .4), t + len); b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b); b.connect(a); a.connect(this.m); s.start(t, Math.random()); s.stop(t + len); }
  coin(n = 0) { const f = 990 * 2 ** ((n % 8) / 12); this.tone(f, f, .09, .12, 'triangle'); this.tone(f * 1.5, f * 1.5, .22, .12, 'triangle', .06); }
  land(p) { this.noise(260, .16, .5 * p); this.tone(130, 50, .14, .4 * p); }
  jump() { this.tone(260, 520, .22, .07, 'triangle'); }
  leaf() { this.noise(3400, .16, .18, 'bandpass', .8); }
  splash() { this.noise(1800, .5, .45, 'bandpass', .5); }
  bump() { this.noise(700, .12, .4); this.tone(200, 90, .12, .3); }
  crash() { this.noise(900, .5, .8); this.tone(160, 40, .3, .6); [.1, .19, .31, .5].forEach((t, i) => { this.noise(1600 - i * 200, .1, .35 / (i + 1), 'bandpass', 3, t); this.tone(420 - i * 60, 200, .07, .16, 'square', t); }); }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, .3, .16, 'triangle', i * .12)); }
  bell() { for (const t of [0, .16]) { this.tone(2100, 2080, .32, .07, 'sine', t); this.tone(3170, 3150, .22, .04, 'sine', t); } }
  buy() { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, f, .22, .14, 'triangle', i * .08)); }
  dodge() { this.noise(2400, .22, .22, 'bandpass', 1); this.tone(660, 1320, .16, .1, 'triangle', .05); }
  strike(k) { this.noise(k === 'vacuum' ? 500 : 420, .22, .75); this.tone(k === 'hen' ? 300 : 170, 55, .2, .5); }
  /** Voices of the chasers: loud on arrival, short when aiming. */
  voice(k, loud) {
    if (k === 'hen') { const n = loud ? 6 : 2; for (let i = 0; i < n; i++) { const l = loud && i === n - 1, f = l ? 620 : 430 + Math.random() * 60; this.tone(f, l ? 900 : f * .72, l ? .42 : .085, .12, 'sawtooth', i * .13); this.noise(1500, l ? .3 : .07, .10, 'bandpass', 4, i * .13); } }
    else if (k === 'cat') { if (loud) { this.tone(520, 880, .28, .12, 'sawtooth'); this.tone(880, 380, .55, .13, 'sawtooth', .26); this.tone(1040, 760, .7, .05, 'triangle', .1); } else { this.noise(3800, .4, .30, 'bandpass', .7); this.tone(300, 240, .3, .06, 'sawtooth'); } }
    else { this.tone(loud ? 120 : 420, loud ? 460 : 640, loud ? .9 : .16, .09, 'sawtooth'); this.noise(900, loud ? 1.2 : .3, .2, 'bandpass', 1.4); if (!loud) this.tone(980, 980, .07, .08, 'square', .1); }
  }
  bird() { const f = 2400 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(f * (1 + Math.random() * .2), f * .8, .08, .018, 'sine', i * .12); }
}
