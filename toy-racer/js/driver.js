// Auto mode: steers like a skilled person rather than a machine. It reads the road ahead, corrects in small separate
// moves of the hand, drifts a little where there is room, tightens up near danger, and needs a moment to react.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rr = (a, b) => a + Math.random() * (b - a);

export class Driver {
  constructor() { this.reset(); }
  reset() { this.t = rr(0, 99); this.hand = 0; this.vel = 0; this.goal = 0; this.wait = 0; this.room = 0; this.look = 0; this.side = 0; this.seen = -1; this.style = rr(.8, 1.2); this.want = 0; this.lane = 0; }
  /** Free space either side of the racing line over the next stretch, 0..1: how relaxed the driver can be. */
  space(C, track) {
    let r = 1; const far = 3 + C.v * .95;
    for (let q = 1; q < far; q += 2) { const d = C.d + q, x = track.lineAt(d), h = track.hit(x, d, C.y + 1.8); if (!h) { if (track.ride(d)?.kind === 'fly') continue; r = 0; break; } for (const s of [-1, 1]) { let w = .5, k; while (w < 1.8 && (k = track.hit(x + s * (w + .4), d, C.y + 1.8)) && Math.abs(k.y - h.y) < .4) w += .4; r = Math.min(r, (w - .7) / 1.1); } }
    for (const o of track.O) { if (o.wet || o.ghost) continue; const q = o.d - C.d; if (q < -1 || q > far + 6) continue; r = Math.min(r, (Math.abs(o.x - track.lineAt(o.d)) - o.r - .75) / 1.3); }
    return clamp(r, 0, 1);
  }
  steer(dt, C, track, CH) {
    this.t += dt; const t = this.t; this.look -= dt; this.wait -= dt;
    if (this.look <= 0) { this.look = .07; const s = this.space(C, track); this.room = s < this.room ? s : Math.min(s, this.room + .05); }
    // a lazy wander across the free part of the road, never two runs alike
    const wander = (Math.sin(t * .71 * this.style) * .6 + Math.sin(t * 1.63 + 2) * .3 + Math.sin(t * .29 + 5) * .5) * .62; this.want = wander * this.room; this.lane += (this.want - this.lane) * Math.min(1, dt * (this.room < .25 ? 6 : 2));
    const ahead = 4.2 + C.v * (.12 + .035 * this.room); const lag = .085, px = C.x + C.vx * lag, pd = C.d + C.v * lag; // an expert steers for where the car is about to be
    const now = track.lineAt(C.d), bend = Math.abs(track.lineAt(pd + ahead) - now); let x = track.lineAt(pd + ahead) + this.lane * (bend > .8 ? .5 : 1), urgent = this.room < .3 || bend > .8 || Math.abs(C.x - now) > 1.3;
    const z = track.chase; if (z && CH.on && CH.mode !== 'give' && C.d < z.d1 - 40) {
      const lim = z.hw - .8; if (CH.mode !== 'aim' && CH.mode !== 'hit') x = z.x + (Math.sin(t * .9) * 1.5 + Math.sin(t * 2.1 + 1) * .5);
      if (CH.lock && this.seen !== CH.lx) { this.seen = CH.lx; this.react = CH.warn > 0 ? .04 : rr(.06, .13); const room = s => Math.abs(z.x + s * lim - CH.lx), lean = Math.sign(C.x + C.vx * .25 - CH.lx) || 1; this.side = room(lean) > 2 ? lean : -lean; this.jump = rr(2.3, 2.7); }
      if (!CH.lock) this.seen = -1; else if ((this.react -= dt) <= 0) { x = clamp(CH.lx + this.side * this.jump, z.x - lim, z.x + lim); urgent = true; } else x = px + C.vx * .2;
    }
    if (CH.boss?.on) { const g = CH.boss.best(C); if (g !== this.seen) { this.seen = g; this.react = rr(.05, .12); } if ((this.react -= dt) <= 0) { x = g; urgent = Math.abs(g - px) > .3; } else x = px + C.vx * .2; }
    // the hand: a new decision a few times a second, then a smooth push towards it
    const need = clamp(Math.atan2(x - px, ahead) * 1.95, -1, 1);
    if (this.wait <= 0 || (urgent && Math.abs(need - this.goal) > .10)) { const err = need - this.goal; if (Math.abs(err) > .022) this.goal = need + (urgent ? 0 : err * rr(-.10, .16)); this.wait = urgent ? rr(.02, .045) : rr(.06, .13); }
    const w = urgent ? 26 : 16; this.vel += ((this.goal - this.hand) * w * w - this.vel * 2 * .82 * w) * dt; this.hand = clamp(this.hand + this.vel * dt, -1, 1); return this.hand;
  }
}
