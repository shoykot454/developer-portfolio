// All sound is synthesised, no audio files.
export class Sound {
  constructor() { this.vol = 1.1; this.ev = 1; }
  init(ctx) {
    if (this.c) { this.c.resume?.(); return; }
    try { this.c = ctx ?? new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } const c = this.c;
    this.m = c.createGain(); this.m.gain.value = this.vol; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = .004; this.m.connect(k); k.connect(c.destination);
    const n = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // echo inside pipes and tunnels
    const ir = c.createBuffer(2, c.sampleRate * .9, c.sampleRate); for (let q = 0; q < 2; q++) { const e = ir.getChannelData(q); for (let i = 0; i < e.length; i++) { const t = i / c.sampleRate; e[i] = (Math.random() * 2 - 1) * Math.exp(-t * 7) * (t < .012 ? .2 : 1); } }
    const cv = c.createConvolver(); cv.buffer = ir; this.echo = c.createGain(); this.echo.gain.value = 0; this.echo.connect(cv); cv.connect(this.m); this.dry = c.createGain(); this.dry.connect(this.m); this.dry.connect(this.echo);
    // motor: harmonic levels in dB, measured from the reference video. Rolling = low putter rich in overtones, in the air the free wheels sing much higher
    const wave = L => { const re = new Float32Array(L.length + 1), im = new Float32Array(L.length + 1); L.forEach((v, i) => { const q = 10 ** (v / 20); im[i + 1] = q * Math.cos(i * 1.7); re[i + 1] = q * Math.sin(i * 1.7); }); return c.createPeriodicWave(re, im); };
    this.eg = c.createGain(); this.eg.gain.value = 0; this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 2600; this.ef.connect(this.eg); this.eg.connect(this.dry);
    const osc = (w, det) => { const o = c.createOscillator(), g = c.createGain(); o.setPeriodicWave(w); o.frequency.value = 45; o.detune.value = det; g.gain.value = 0; o.connect(g); g.connect(this.ef); o.start(); return { o, g }; };
    const A = wave([-10, -1, 0, -1, -3, -4, -6, -7, -9, -9, -11, -12, -13, -15, -16, -17, -19, -20, -22, -24]), B = wave([0, -8, -12, -15, -18, -20, -21, -23, -24, -25, -25, -26]); this.ga = [osc(A, 0), osc(A, 9)]; this.gb = [osc(B, 0), osc(B, -7)];
    const loop = (type, f, q, to = this.dry) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; s.loopStart = Math.random() * .2; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(to); s.start(0, Math.random()); return { b, g }; };
    this.road = loop('lowpass', 700, .4); this.grit = loop('highpass', 3500, .3); this.wind = loop('bandpass', 500, .3, this.m);
    this.rain = loop('lowpass', 750, .2, this.m); this.patter = loop('bandpass', 2600, .3, this.m); this.air = loop('highpass', 900, .2, this.m); this.spray = loop('bandpass', 1500, .25, this.m);
    // tyre squeal: a wavering note near 870 Hz with its octave
    this.sq = c.createGain(); this.sq.gain.value = 0; this.sq.connect(this.dry); this.so = [[1, .7], [2.01, .3]].map(([r, g]) => { const o = c.createOscillator(), q = c.createGain(); o.type = 'triangle'; o.frequency.value = 860 * r; q.gain.value = g; o.connect(q); q.connect(this.sq); o.start(); o.r = r; return o; });
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 27; lg.gain.value = 26; l.connect(lg); for (const o of this.so) lg.connect(o.frequency); l.start();
    if (this.w != null) this.world(this.w);
  }
  volume(v) { this.vol = v; if (this.m) this.m.gain.value = v; }
  /** Called every frame. skid: how hard the tyres slide, spray: closeness of falling water. */
  drive(v, air, kind, active, skid = 0, spray = 0) {
    if (!this.c) return; const t = this.c.currentTime, S = (p, x, k = .06) => p.setTargetAtTime(x, t, k), n = v / 15, dt = Math.min(.1, t - (this.lt ?? t)); this.lt = t;
    const E = this.eng ?? { g: 1, f: 1 }, up = air && active; if (up && !this.up) this.ut = t; this.up = up; const since = up ? t - this.ut : 0;
    const tb = this.boost || 0, lo = (39 + 9 * n) * E.f * (1 + .14 * tb) * (1 + .012 * Math.sin(t * 2.3) + .008 * Math.sin(t * 7.1)), hi = (since < .3 ? 212 : 212 - Math.min(48, (since - .3) * 55)) * E.f;
    S(this.eg.gain, active ? .30 * E.g * this.ev * (1 + .5 * tb) : 0, .1); S(this.ef.frequency, up ? 3400 : 1500 + 900 * n + 1300 * tb, .08);
    for (const g of this.ga) { S(g.o.frequency, up ? lo * 2.4 : lo, up ? .12 : .05); S(g.g.gain, up ? .02 : .17, up ? .05 : .04); }
    for (const g of this.gb) { S(g.o.frequency, up ? hi : lo * 4.9, up ? .09 : .05); S(g.g.gain, up ? .15 : .055, up ? .07 : .04); }
    const K = { wood: [520, .10, .004], soil: [480, .13, .024], earth: [520, .13, .02], sand: [760, .13, .03], leaf: [1500, .10, .075], stone: [560, .12, .008], pipe: [330, .17, .004], metal: [900, .17, .02], water: [1300, .24, .09], wet: [1000, .20, .06] }[kind] || [600, .16, .01], on = active && !air;
    S(this.road.b.frequency, K[0]); S(this.road.g.gain, on ? K[1] * n * .8 : 0, on ? .05 : .02); S(this.grit.g.gain, on ? K[2] * n : 0, .04); S(this.wind.g.gain, active ? .035 * n * (air ? 1.6 : 1) + .05 * tb : .008);
    S(this.echo.gain, kind === 'pipe' && !air ? .9 : 0, .12); S(this.spray.g.gain, spray * .34, .1);
    const k = on && !/soil|leaf|water|earth|sand/.test(kind) ? Math.max(0, skid) : 0; S(this.sq.gain, k * .055, k ? .03 : .06); for (const o of this.so) S(o.frequency, (830 + 110 * k) * o.r, .15);
    if (on) { this.run = (this.run || 0) + v * dt; const L = { wood: 3.1, stone: 2.2, metal: 4 }[kind]; if (L && this.run > L) { this.run = Math.random() * .5; const g = .12 * n * (.6 + Math.random() * .6); this.knock(g, 0); this.knock(g * .8, 1.05 / Math.max(6, v)); } // both axles cross a board joint
      if (/soil|leaf|earth|sand/.test(kind) && Math.random() < dt * 26 * n) this.noise(2500 + Math.random() * 5000, .02 + Math.random() * .03, .05 + Math.random() * .07, 'bandpass', 2); }
  }
  knock(g, at) { this.noise(520, .045, g, 'bandpass', 1.2, at); this.tone(170, 95, .05, g * .8, 'sine', at); }
  world(w) { this.w = w; if (!this.c) return; const S = (p, x) => p.setTargetAtTime(x, this.c.currentTime, .5); S(this.rain.g.gain, w ? .15 : 0); S(this.patter.g.gain, w ? .006 : 0); S(this.air.g.gain, w ? 0 : .0045); }
  /** Thunder: a blow that starts at once, highs die first, the low roll stays. */
  thunder() { this.noise(5000, .35, .10, 'lowpass', .3, .02); this.noise(900, 1.0, .30, 'lowpass', .4); this.noise(170, 2.6, 1.0, 'lowpass', .6, .05); this.tone(62, 34, 1.5, .28); }
  tone(f0, f1, len, g = .2, type = 'sine', at = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a); a.connect(this.m); o.start(t); o.stop(t + len + .02); }
  noise(f, len, g = .3, type = 'lowpass', q = .7, at = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.nb; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(60, f * .4), t + len); b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b); b.connect(a); a.connect(this.m); s.start(t, Math.random()); s.stop(t + len); }
  coin(n = 0) { const f = 990 * 2 ** ((n % 8) / 12); this.tone(f, f, .09, .12, 'triangle'); this.tone(f * 1.5, f * 1.5, .22, .12, 'triangle', .06); }
  land(p) { this.noise(3800, .06, .5 * p, 'bandpass', .5); this.noise(900, .16, 1.3 * p); this.tone(62, 40, .24, .5 * p, 'sine', .01); this.tone(118, 48, .19, .75 * p, 'sine', .015); this.noise(1500, .05, .22 * p, 'bandpass', 1.4, .085); this.tone(92, 55, .10, .35 * p, 'sine', .095); }
  jump() { this.noise(900, .09, .16, 'bandpass', .8); this.knock(.22, .01); }
  leaf() { for (let i = 0; i < 9; i++) this.noise(2200 + Math.random() * 6000, .025 + Math.random() * .04, .07 + Math.random() * .12, 'bandpass', 1.6, i * .022 + Math.random() * .03); }
  splash() { this.noise(1500, .16, .5, 'bandpass', .5); this.noise(3800, .55, .20, 'highpass', .4, .03); for (let i = 0; i < 8; i++) { const f = 500 + Math.random() * 1300; this.tone(f, f * 1.7, .045, .05, 'sine', .08 + Math.random() * .4); } }
  bump() { this.noise(700, .12, .4); this.tone(200, 90, .12, .3); }
  crash() { this.noise(4200, .10, .8, 'bandpass', .5); this.noise(1400, .32, 1.4, 'bandpass', .4); this.noise(420, .4, 1.4); this.tone(55, 36, .4, .5); this.tone(96, 42, .32, .85, 'sine', .02); [.5, .66, .84, 1.03, 1.09, 1.28, 1.36].forEach((t, i) => { const g = 1.25 * .85 ** i; this.noise(2600 - i * 170, .035, g, 'bandpass', 2.2, t); this.noise(420, .07, g * 1.1, 'lowpass', 1, t + .004); this.tone(640 - i * 45, 300, .035, g * .22, 'triangle', t); }); }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, .3, .16, 'triangle', i * .12)); }
  bell() { for (const t of [0, .16]) { this.tone(2100, 2080, .32, .07, 'sine', t); this.tone(3170, 3150, .22, .04, 'sine', t); } }
  buy() { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, f, .22, .14, 'triangle', i * .08)); }
  dodge() { this.noise(2400, .22, .22, 'bandpass', 1); this.tone(660, 1320, .16, .1, 'triangle', .05); }
  prize() { [784, 1175, 1568].forEach((f, i) => { this.tone(f, f, .18, .12, 'triangle', i * .06); this.tone(f * 2, f * 2, .25, .03, 'sine', i * .06); }); this.noise(5200, .10, .10, 'highpass', .6); }
  pin(g = 1) { const f = 820 + Math.random() * 520; this.tone(f, f * .82, .07, .13 * g, 'triangle'); this.tone(f * 2.35, f * 2.2, .035, .06 * g, 'sine'); this.noise(2300 + Math.random() * 1200, .035, .32 * g, 'bandpass', 1.6); this.tone(230, 150, .05, .12 * g, 'sine'); }
  strikeAll() { [659, 784, 988, 1319, 1568].forEach((f, i) => { this.tone(f, f, .24, .13, 'triangle', i * .07); this.tone(f * 2, f * 2, .3, .03, 'sine', i * .07); }); this.noise(4200, .5, .10, 'highpass', .5, .1); }
  combo(k) { [0, 4, 7].forEach((n, i) => { const f = 440 * 2 ** ((n + k * 2) / 12); this.tone(f, f, .16, .12, 'triangle', i * .05); this.tone(f * 2, f * 2, .2, .03, 'sine', i * .05); }); }
  smash() { this.noise(1800, .16, .8, 'bandpass', .5); this.noise(500, .2, .9); this.tone(150, 60, .18, .5); for (let i = 0; i < 6; i++) this.knock(.12, .06 + Math.random() * .3); }
  whoosh() { this.noise(700, .5, .28, 'bandpass', .8); this.noise(2600, .6, .12, 'bandpass', .7, .12); this.tone(210, 520, .55, .06, 'sine'); }
  pass() { this.noise(1300, .3, .22, 'bandpass', .9); [784, 1175].forEach((f, i) => this.tone(f, f, .14, .12, 'triangle', .04 + i * .08)); }
  boss() { [110, 104, 98, 92].forEach((f, i) => { this.tone(f, f * .96, .34, .20, 'sawtooth', i * .30); this.tone(f * 2, f * 1.9, .30, .05, 'square', i * .30); }); this.noise(300, 1.0, .2, 'lowpass', .6); }
  magnet() { this.tone(90, 340, .5, .14, 'triangle'); this.tone(180, 690, .45, .05, 'sine', .03); this.knock(.5, .02); }
  nudge() { this.noise(900, .07, .3, 'bandpass', 1); this.tone(260, 130, .08, .18); }
  horn(k) {
    if (k === 1) { for (const t of [0, .16]) for (const [f, g] of [[2350, .14], [3720, .07], [5180, .035]]) this.tone(f, f * .995, .5, g, 'sine', t); return; }
    if (k === 2) { for (const t of [0, .2]) { this.tone(420, 250, .13, .22, 'sawtooth', t); this.noise(1100, .12, .3, 'bandpass', 4, t); } return; }
    if (k === 3) { for (const f of [147, 185, 220]) { this.tone(f, f, .75, .13, 'sawtooth'); this.tone(f * 1.005, f, .75, .08, 'square'); } return; }
    if (k === 4) { [523, 523, 523, 659, 784, 659, 784].forEach((f, i) => { const t = [0, .1, .2, .3, .45, .6, .7][i]; this.tone(f, f, .13, .12, 'square', t); this.tone(f * 1.5, f * 1.5, .13, .05, 'sawtooth', t); }); return; }
    for (const t of [0, .17]) for (const f of [415, 523]) { this.tone(f, f, .13, .11, 'square', t); this.tone(f * 2, f * 2, .13, .04, 'sawtooth', t); }
  }
  turbo() { this.tone(70, 260, .55, .22, 'sawtooth'); this.tone(140, 620, .5, .07, 'triangle'); for (let i = 0; i < 5; i++) this.noise(700 + i * 900, .16, .16 + i * .03, 'bandpass', .8, i * .07); this.noise(2600, .9, .22, 'bandpass', .5, .34); [988, 1319, 1976].forEach((f, i) => this.tone(f, f, .2, .09, 'triangle', i * .05)); }
  pop() { this.tone(520, 1500, .10, .22, 'sine'); this.noise(2600, .16, .35, 'bandpass', .7, .02); this.tone(900, 300, .25, .08, 'triangle', .06); }
  close() { this.noise(900, .10, .16, 'bandpass', 1.2); this.noise(1700, .22, .24, 'bandpass', 1.1, .05); this.tone(1320, 1760, .10, .07, 'triangle', .12); }
  strike(k) { this.noise(k === 'vacuum' ? 500 : 420, .22, .75); this.tone(k === 'hen' ? 300 : 170, 55, .2, .5); }
  /** Voices of the chasers: loud on arrival, short when aiming. */
  voice(k, loud) {
    if (k === 'hen') { const n = loud ? 6 : 2; for (let i = 0; i < n; i++) { const l = loud && i === n - 1, f = l ? 620 : 430 + Math.random() * 60; this.tone(f, l ? 900 : f * .72, l ? .42 : .085, .12, 'sawtooth', i * .13); this.noise(1500, l ? .3 : .07, .10, 'bandpass', 4, i * .13); } }
    else if (k === 'cat') { if (loud) { this.tone(520, 880, .28, .12, 'sawtooth'); this.tone(880, 380, .55, .13, 'sawtooth', .26); this.tone(1040, 760, .7, .05, 'triangle', .1); } else { this.noise(3800, .4, .30, 'bandpass', .7); this.tone(300, 240, .3, .06, 'sawtooth'); } }
    else { this.tone(loud ? 120 : 420, loud ? 460 : 640, loud ? .9 : .16, .09, 'sawtooth'); this.noise(900, loud ? 1.2 : .3, .2, 'bandpass', 1.4); if (!loud) this.tone(980, 980, .07, .08, 'square', .1); }
  }
  bird() { const f = 2400 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(f * (1 + Math.random() * .2), f * .8, .08, .018, 'sine', i * .12); }
}
