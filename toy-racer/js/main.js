import { THREE, Stage, loadTextures, sharpen, buildMaterials, patch, TEX, MAT, U, clamp, lerp, damp, smooth, rr, rnd, seed, isTouch, QUALITY } from './core.js';
import { buildGeometry } from './props.js';
import { buildCar, Tracks, Particles } from './car.js';
import { Track, course, extraMaterials, speedAt, GRAV, WORLDS, ORDER } from './track.js';
import { Greenhouse, Creek, Rain, envFrom } from './scenery.js';
import { Playroom, playMaterials } from './playroom.js';
import { Kitchen } from './kitchen.js';
import { Fair } from './fair.js';
import { Beach } from './beach.js';
import { Dhaka } from './dhaka.js';
import { Snow } from './snow.js';
import { gateState, gateHold } from './gate.js';
import { CARS } from './vehicles.js';
import { CHASERS, marker } from './chasers.js';
import { Sound } from './audio.js';
import { Driver } from './driver.js';
import { Air, PRIZES, capsule, spot, bubble, goal } from './extras.js';

const $ = id => document.getElementById(id), bn = String;
import { bolt, flames } from './turbo.js';
import { Tilt } from './steer.js';
import { loopGate, loopRide } from './stunts.js';
import { rideStep, rideEnd, balloons } from './rides.js';
import { Boss } from './boss.js';
import { Album, nook, ALL, STICKERS } from './album.js';
import { Ghost } from './ghost.js';
import { Photo, save } from './photo.js';
import { Ads } from './ads.js';
import { PARTS, COST, TOP, levels, raise, power, mount } from './tune.js';
import { Rivals } from './rivals.js';
import { Later, capture } from './warm.js';
import { Replay } from './replay.js';
import { Daily, GIFTS } from './daily.js';
import { STYLE, chosen, owns, own, dress } from './style.js';
import { Settings } from './settings.js';
const store = { get: k => { try { return +localStorage.getItem('toyrace.' + k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem('toyrace.' + k, v); } catch { } } };
const V3 = THREE.Vector3, snd = new Sound(), fxOn = { blur: true, shake: true, buzz: true }, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let stage, next = null, track, car, trail, fx, rain, air, shell, worlds = [], W;

const G = { mode: 'load', world: 0, round: 0, lives: 3, stars: 0, base: 0, t: 0, best: store.get('best'), bank: store.get('bank'), own: store.get('own') | 1, car: 0, pick: 0 };
G.car = clamp(store.get('car'), 0, CARS.length - 1); if (!(G.own >> G.car & 1)) G.car = 0;
let T = power(store, G.car); // what the chosen car can do, with its upgrades (js/tune.js)
const C = { x: 0, d: 0, y: 0, vy: 0, h: 0, vx: 0, v: 0, air: false, airT: 0, kind: 'wood', slip: 0, g0: 0, pitch: 0, roll: 0, sq: 0, sqv: 0, steer: 0, wetT: 0, combo: 0, carry: 0, boost: 0, big: 0, loop: null };
// the chase: one of the CHASERS runs behind the car and strikes at the circle on the ground
const CH = { on: false, mode: '', t: 0, gap: 20, x: 0, lx: 0, lock: 0, aim: 0, hit: 0, warn: 0, n: 0, kind: 0, auto: 0, f: 0, spin: 0 };
let tilt, startGame;
// what the player holds: a shield (0 or 1), and seconds left of the magnet and of double stars
const P = { shield: 0, magnet: 0, double: 0, turbo: 0, giant: 0 }, driver = new Driver(), replay = new Replay(), daily = new Daily(store); const ads = new Ads(), album = new Album(store); let ghost, photo; if (album.count === ALL) G.own |= 1 << CARS.findIndex(c => c.album); let rivals, boss, races = true, wear = chosen(store), glow = [.45, .75, 1];
// the combo: good things done one after another multiply every star that follows
const M = { p: 0, t: 0, k: 1 }, NEED = [0, 10, 24, 44];
function link(n) { if (G.mode !== 'play') return; M.p += n; M.t = 4; const k = NEED.filter(v => M.p >= v).length; if (k > M.k) { M.k = k; snd.combo(k); const e = $('p-combo'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }
const pay = n => { n *= M.k; earn(n); return n; }, comboOff = () => Object.assign(M, { p: 0, t: 0, k: 1 });
const RUN = () => ({ stars: 0, caps: 0, close: 0, dodge: 0, pins: 0, land: 0, loops: 0, smash: 0, pass: 0, dist: 0, clean: 0, from: 0 }); let run = RUN(), aim = goal(store.get('goal')), near = 0;
const buzz = p => { if (fxOn.buzz && isTouch && G.mode !== 'title') try { navigator.vibrate?.(p); } catch { } };
// to: where across the road the finger wants the car, or null when it does not steer; bend: how fast the road itself moves sideways there
const inp = { dx: 0, key: 0, touch: null, gain: 1.35, to: null, left: 0, moved: 0, bend: 0, on: true };

// what the wheels carry on to the next stretch of road: mud, paint or water
const coat = { k: 0, col: [0, 0, 0], kind: 1, far: 40 };
const dip = (k, col, kind, far) => { if (k >= coat.k * .8 || kind === 1 && coat.kind === 2) Object.assign(coat, { k: Math.max(k, coat.kind === kind ? coat.k : 0), col, kind, far }); };

// ------------------------------------------------------------ simulation (fixed step)
function place(p) { inp.to = null; P.turbo = 0; for (const q of track.rides) q.on = 0; Object.assign(C, { boost: 0, loop: null, ride: null, x: p.x, d: p.d + 1.5, y: p.y, vy: 0, h: 0, vx: 0, v: speedAt(p.d, G.round) * .72, air: false, airT: 0, pitch: 0, roll: 0, steer: 0, slip: 0, wetT: 0, combo: 0, carry: 0, pool: null, cp: p }); coat.k = 0; C.y = track.hit(C.x, C.d)?.y ?? p.y; C.g0 = C.y; trail.reset(); chaseOff(); driver.reset(); rivals?.back(C); }
export function bot() { // follows the course's racing line; used for the title screen and for testing
  const look = 4.2 + C.v * .12; let tx = track.lineAt(C.d + look); const z = track.chase;
  if (z && CH.on && CH.lock) tx = CH.lx + (CH.lx > z.x ? -2.3 : 2.3); if (boss.on) tx = boss.best(C); return clamp((Math.atan2(tx - C.x, look) * 1.9), -1, 1);
}
function chaseOff() { Object.assign(CH, { on: false, mode: '', aim: 0, hit: 0, lock: 0, warn: 0, auto: 0, f: 0, n: 0 }); boss?.off(); }
function chaseStep(dt, ev) {
  const z = track.chase; if (!z || C.d < z.d0 - 1) return; CH.auto = Math.max(0, CH.auto - dt); CH.warn = Math.max(0, CH.warn - dt);
  if (!CH.on) { if (CH.mode === 'done' || C.d < z.d0 + 7 || C.d > z.d1 - 60) return; Object.assign(CH, { on: true, mode: 'in', t: 0, gap: 24, x: z.x, auto: 1.5, f: 1, n: 0, kind: G.stage % CHASERS.length }); ev.push('chase'); }
  CH.t += dt; const T = CH.t, lim = z.hw - .62, hurry = Math.max(.42, .62 - G.round * .05);
  if (Math.abs(C.x - z.x) > lim && C.d < z.d1) { C.x = z.x + Math.sign(C.x - z.x) * lim; if (Math.abs(C.vx) > 3) ev.push('rail'); C.vx *= -.15; }
  if (C.d > z.d1 - 34 && CH.mode !== 'give' && CH.mode !== 'hit') { CH.mode = 'give'; CH.t = 0; CH.f = 0; CH.auto = 1.0; CH.lock = 0; ev.push('safe'); }
  const next = m => { CH.mode = m; CH.t = 0; };
  if (CH.mode === 'in') { CH.gap = damp(CH.gap, 5.6, 2.2, dt); if (T > 2.1) next('run'); }
  else if (CH.mode === 'run') { CH.gap = damp(CH.gap, CH.warn > 0 ? 4.7 : 5.6, 3, dt); if (T > CH.wait) { next('aim'); ev.push('aim'); } }
  else if (CH.mode === 'aim') { CH.aim = smooth(T / .3); if (T < .24) { CH.lx = clamp(C.x + C.vx * .1, z.x - lim, z.x + lim); CH.lock = 0; } else CH.lock = 1; if (T > .24 + hurry) next('hit'); }
  else if (CH.mode === 'hit') { CH.hit = smooth(T / .13); if (CH.lock && T > .13) { CH.lock = 0; const near = Math.abs(C.x - CH.lx) < 1.02; ev.push(near ? 'caught' : 'dodge'); if (near) { if (CH.warn > 0) ev.push(['crash', 'caught']); else { CH.warn = 6; C.v *= .8; C.sqv -= 6; C.vx = (Math.sign(C.x - CH.lx) || 1) * 5; } } } if (T > .3) next('back'); }
  else if (CH.mode === 'back') { CH.aim = 0; CH.hit = 1 - smooth(T / .35); if (T > .4) { CH.hit = 0; CH.wait = Math.max(.3, rr(.55, 1.05) - G.round * .08); next('run'); } }
  else if (CH.mode === 'give') { CH.aim = CH.hit = 0; CH.gap += dt * (3 + T * 9); if (CH.gap > 34) { CH.on = false; CH.mode = 'done'; } }
  CH.wait ??= .8; CH.x = damp(CH.x, CH.lock || CH.hit > .3 ? CH.lx : lerp(z.x, C.x, .8), CH.lock ? 9 : 4, dt);
}
function step(dt, steer, to = null) {
  const ev = [];
  if (CH.auto > 0) { steer = bot(); if (to !== null) to = null; inp.to = null; } const turn = T.turn, calm = track.mods.some(m => m.calm && C.d > m.d0 - 18 && C.d < m.d1), turbo = P.turbo > 0 && !CH.on && !boss.on && !calm; C.calm = calm;
  let want = 0, grip = 0; if (to !== null) { // the finger says where to be: go there quickly and stop there
    grip = C.air ? 2.6 * T.air : (C.ride ? 9 : lerp(40, 16, C.slip)) * (1 + (turn - 1) * .6); const M = Math.min(11, C.v * .7); want = clamp((to - C.x) * grip / 3.6 + inp.bend, -M, M); steer = clamp(C.vx / (C.v * .5), -1, 1);
  } C.steer = damp(C.steer, steer, 13 * turn, dt);
  C.carry = Math.max(0, C.carry - 1.3 * dt); let target = Math.max(speedAt(C.d, G.round) * (['soil', 'leaf', 'mud', 'sand', 'earth', 'snow'].includes(C.kind) ? T.rough : 1), C.carry); if (!calm && !CH.on && !boss.on) target = Math.max(target, Math.min(target * T.speed, 24)); if (turbo) target = Math.max(target, Math.min(target * 1.4, 26)); if (rivals?.draft && !turbo) target = Math.max(target, Math.min(target * 1.15, 25)); C.boost = damp(C.boost, turbo ? 1 : 0, turbo ? 7 : 3, dt);
  C.big = damp(C.big, P.giant > 0 ? track.zones.some(z => C.d > z.d0 - 5 && C.d < z.d1 + 1) || track.gates.some(g => C.d > g.d0 - 8 && C.d < g.d1) ? .12 : 1 : 0, 6, dt); const mag = T.magnet;
  if (C.loop) { if (loopRide(dt, C)) { if (inp.to !== null) inp.to = C.x; ev.push('loop'); } grab(ev, mag, dt); track.extend(C.d); return ev; } C.v = damp(C.v, target, C.v < target ? turbo ? 3.2 : 1.1 * T.pull : C.boost > .05 && !calm ? 1.3 : 2.4, dt);
  C.slip = damp(C.slip, (C.wetT > 0 ? 1 : C.kind === 'ice' ? .85 : C.kind === 'snow' ? .4 : 0) * T.slip, 5, dt); C.wetT -= dt;
  C.h = damp(C.h, to !== null ? Math.asin(clamp(C.vx / C.v, -.6, .6)) : C.steer * .62 * (1 + (turn - 1) * .5), C.air ? 2.5 : to !== null ? 13 : 11 * turn, dt);
  C.vx = to !== null ? damp(C.vx, want, grip, dt) : damp(C.vx, Math.sin(C.h) * C.v, C.air ? .8 * T.air : lerp(15, 3.2, C.slip), dt);
  if (!C.air) { const L = track.hit(C.x - .3, C.d, C.y + .5), R = track.hit(C.x + .3, C.d, C.y + .5); if (L && R && L.s === R.s) C.vx -= clamp((R.y - L.y) / .6, -1, 1) * 13 * dt; }
  C.x += C.vx * dt; C.d += Math.cos(C.h) * C.v * dt;
  { const q = track.ride(C.d); if (C.ride && C.ride !== q) { rideEnd(C.ride, C, ev); if (inp.to !== null) inp.to = C.x; } C.ride = q; if (q) { rideStep(q, dt, C, ev); lives(dt, ev); grab(ev, mag, dt); track.extend(C.d); return ev; } }
  const g = track.hit(C.x, C.d, C.y + .42), gy = g ? g.y : -99;
  if (!C.air) {
    const sl = clamp((gy - C.g0) / dt, -9, 9);
    if (gy < C.y - .1 || (gy < C.y - .012 && C.vy > .9)) { C.air = true; C.airT = 0; if (C.vy > 1.2) ev.push('jump'); } else { C.vy = damp(C.vy, sl, 40, dt); if (gy - C.g0 > .06 && C.vy < 3) { C.vy = 0; C.sqv -= 1.5; } C.y = gy; C.kind = g.s.kind; }
  }
  if (C.air) { C.airT += dt; C.vy -= GRAV * dt; C.y += C.vy * dt; if (gy > -90 && C.y <= gy && C.vy <= 1) { const im = clamp(-C.vy / 9, 0, 1); C.y = gy; C.air = false; C.kind = g.s.kind; C.sqv -= im * 5; if (C.airT > .12) ev.push(['land', im, C.airT]); C.vy = 0; } }
  C.g0 = gy;
  lives(dt, ev); const x0 = C.x; if (gateHold(track, C) || loopGate(track, C)) ev.push('rail'); if (inp.to !== null) inp.to += C.x - x0; // a rail moves the finger's place too
  if (track.wall(C.x, C.d + .6, C.y)) ev.push(['crash', 'front']);
  if (C.y < (G.world === 1 ? -1.25 : WORLDS[G.world].low ? W.ground?.(C.x) > -1.1 ? -.95 : -1.6 : -3.4)) ev.push(['crash', G.world === 1 || wet() && C.x < 0 ? 'splash' : 'fall']);
  for (const o of track.O) {
    const dd = o.d - C.d; if (dd > 40 || dd < -3) continue; o.upd?.(o, C, G.t); if (o.ghost) continue;
    if (dd < 0 && !o.past) { o.past = 1; const gap = Math.abs(o.x - C.x) - o.r - .4; if (!o.wet && !o.soft && !o.hit && gap > 0 && gap < .5 && C.y < o.y1 && C.y + .75 > o.y0) ev.push('close'); }
    if (o.wet) { if (!C.air && Math.hypot(o.x - C.x, dd) < o.r) { if (C.wetT < .2) ev.push('splash'); C.wetT = .55; C.pool = o; } continue; }
    if (C.y > o.y1 || C.y + .75 < o.y0) continue;
    if (P.giant > 0 && C.big > .3 && !o.hard && dd < o.r + 1.15 && dd > -1 && Math.abs(o.x - C.x) < o.r + .72) { if (shatter(o)) { ev.push(['smash', o]); continue; } o.hard = 1; }
    for (const f of [.42, -.42]) { const px = C.x + Math.sin(C.h) * f, pd = C.d + f, dx = o.x - px, dz = o.d - pd, dist = Math.hypot(dx, dz), R = o.r + .4; if (dist > R) continue;
      if (o.soft) { if (!o.hit) { o.hit = 1; ev.push('leaf'); C.v *= .82; } C.vx -= Math.sign(dx || 1) * 9 * dt; break; }
      if (Math.abs(dx) > R * .74 || f < 0 || o.post) { C.x -= Math.sign(dx) * (R - dist + .02); C.vx = -Math.sign(dx) * 2.2; if (!o.hit) { o.hit = 1; ev.push('bump'); } } else ev.push(['crash', 'front', o]); break; }
  }
  chaseStep(dt, ev); boss.step(dt, C, track, ev, G.round); grab(ev, mag, dt);
  for (const r of track.racks) r.step(dt, C, ev, turbo); track.extend(C.d); return ev;
}
/** The parts of the road that move or watch the car. */
function lives(dt, ev) { track.tail = C.d; if (rivals?.live) for (const r of rivals.cars) if (!r.dead && r.d > C.d - 17) track.tail = Math.min(track.tail, r.d); for (const q of track.lives) if (C.d > q.d0 && C.d < q.d1) q.step(dt, C, G.t, ev, track); }
/** Big wheels: takes whatever stands at an obstacle's place out of the picture. False when it is part of something larger. */
function shatter(o) {
  if (o.whole) { const { m, all } = o.whole; o.look ??= m.material; m.visible = false; m.scale.setScalar(1e-4); for (const q of all) q.ghost = 1; return true; } // one model that several places on the road stand for
  let n = 0; const no = [MAT.screw, MAT.dark, MAT.sepal, MAT.clod, MAT.drops, MAT.gold], R = Math.max(.35, o.r * .8), M4 = new THREE.Matrix4(), caps = track.caps.map(c => c.m), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const m of track.mods) { if (m.d0 > o.d + 1 || m.d1 < o.d - 1) continue; for (const q of m.g.children.flatMap(w => w.isGroup && !w.position.z ? w.children : [w])) { if (no.includes(q.material) || caps.includes(q) || q.renderOrder || q.scale.x < .001) continue;
    if (q.isInstancedMesh) { for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, M4); const e = M4.elements; if (e[0] || e[2]) if (Math.hypot(e[12] - o.x, -e[14] - o.d) < R) { q.setMatrixAt(i, zero.clone().setPosition(e[12], -50, e[14])); q.instanceMatrix.needsUpdate = true; n++; } } }
    else if (q.position.z && Math.hypot(q.position.x - o.x, -q.position.z - o.d) < R) { q.visible = false; q.scale.setScalar(1e-4); o.look ??= q.material ?? q.children[0]?.material; n++; } } }
  if (n) o.ghost = 1; return n > 0;
}
function grab(ev, mag, dt) {
  for (const c of track.coins) if (!c.got && Math.abs(c.d - C.d) < .9 && Math.abs(c.x - C.x) < .95 * mag && (c.ring === 2 ? C.ride : C.loop ? c.ring : Math.abs(c.y - C.y - .5) < 1.1)) { c.got = 1; ev.push(['coin', c]); }
  if (P.magnet > 0) for (const c of track.coins) { const q = c.d - C.d, w = c.x - C.x; if (c.got || q > 8 || q < -1 || Math.abs(w) > 4.5) continue; const k = Math.min(1, dt * 9 * (1 - q / 9)); c.x -= w * k; c.d -= q * k * .5; c.y += (C.y + .5 - c.y) * k; c.pull = 1; }
  for (const c of track.caps) if (!c.got && !(c.kind === 'sticker' && G.ai) && Math.abs(c.d - C.d) < 1 && Math.abs(c.x - C.x) < 1.05 && Math.abs(c.y - C.y - .5) < 1.2) { c.got = 1; ev.push(['prize', c]); }
}

// ------------------------------------------------------------ worlds and flow
let wish = 0; // the player's choice of first map, taken up when a new game starts
const wet = () => !!WORLDS[G.world].wet, LOOKS = 3, NW = WORLDS.length, PICK = [0, 4, 1, 3, 2, 5, 6, 7], first = () => ORDER[G.first = ORDER.indexOf(PICK[wish])]; // the creek and the beach have water beside the road
const stageOf = n => ({ world: ORDER[(n + (G.first || 0)) % NW], visit: Math.floor(n / NW), look: Math.floor(n / NW) % LOOKS, round: Math.min(4, n * .4) });
const makeWorld = w => worlds[w] ??= w === 2 ? new Playroom(stage, playEnv()) : new [Greenhouse, Creek, , Kitchen, Fair, Beach, Dhaka, Snow][w](stage);
const playEnv = () => envFrom(stage.r, [[.42, .28, .18], [.6, .52, .42], [1.0, .98, .95], [1.3, 1.3, 1.3]], [[9, 7, -3, 7, 8, 5], [9, 7, 6, 7, 8, 5], [-6, 10, 2, 3, 3, 3]]);
// the even light inside a tunnel, the same in every world
const MID = { sun: new THREE.Color(0xffffff), hemi: [new THREE.Color(0xffffff), new THREE.Color(0xd8d0ff)], hemiI: 2.1, envI: .16, expo: 1, sat: 1.04, tint: [1, 1, 1] }, NOW = { sun: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color() };
function setWorld(w, look = 0, quiet) {
  G.world = w; if (W) stage.scene.remove(W.root); W = makeWorld(w); stage.scene.add(W.root); const K = W.now = W.looks[look], L = W.light = K.light, s = stage;
  W.fog.color.set(K.fog[0]); W.fog.near = K.fog[1]; W.fog.far = K.fog[2]; W.look(K); s.scene.fog = W.fog; W.shots ??= []; s.scene.environment = W.shots[look] ?? W.env; NOW.sun.set(L.sun); NOW.a.set(L.hemi[0]); NOW.b.set(L.hemi[1]);
  U.uGoboK.value = L.gobo; U.uSun.value.set(...L.dir).normalize(); U.uTrans.value = L.trans ?? 1; U.uHead.value.w = 0; trail.m.uniforms.lum.value = K.lum ?? (K.head ? .3 : 1); s.plane = W.plane ?? (G.world === 1 ? W.waterY + .22 : null); if (!quiet) snd.world(K.rain ? 1 : 0); light(0, 0);
}
/** Blends the light of this world into that of the tunnel (g: how far inside, low: how much is overhead). */
function light(g, low) {
  const s = stage, L = W.light, u = s.mOut.uniforms; s.sun.color.copy(NOW.sun).lerp(MID.sun, g); s.sun.intensity = L.sunI * (1 - low * .3) * (1 - g); s.hemi.color.copy(NOW.a).lerp(MID.hemi[0], g); s.hemi.groundColor.copy(NOW.b).lerp(MID.hemi[1], g); s.hemi.intensity = lerp(L.hemiI * (1 - low * .4), MID.hemiI, g); s.scene.environmentIntensity = lerp(L.envI * (1 - low * .5), MID.envI, g);
  u.expo.value = lerp(L.expo, MID.expo, g); u.sat.value = lerp(L.sat, MID.sat, g); u.tint.value.set(...L.tint.map((v, i) => lerp(v, MID.tint[i], g)));
}
const fresh = () => { const t = new Track(stage.scene); t.show = o => stage.warm(o); t.built = (m, k) => { prize(m, k, t); hide(m, k, t); }; return t; };
/** Back to the start of the road piece. The surroundings only ever move forward, so they are laid out again. */
function again() { place(C.cp0); W.reset(); W.update(C.d); }
function load(world, visit = 0, look = visit % LOOKS) { G.stage = visit * NW + (ORDER.indexOf(world) - (G.first || 0) + NW) % NW; G.round = stageOf(G.stage).round; G.visit = visit; next?.clear(); next = null; setWorld(world, look); W.reset(); track.start(world, G.round, course(world, visit)); place({ x: 0, d: 0, y: 0 }); mountDriver(); reflect(look); camSnap = true; }
function reflect(look) { // capture this world's own light once and use it for reflections and fill light
  const s = stage; if (!W.shots[look]) { W.update(0); const v = car.root.visible; car.root.visible = false; s.scene.environment = W.env; light(0, 0); W.shots[look] = s.capture(new V3(0, W.light.eye ?? 2, -10)); car.root.visible = v; } s.scene.environment = W.shots[look];
}
// ---- what the loading picture no longer waits for
const later = new Later(), REST = -4000;
/** Puts another world in the scene for the length of one call. */
function inside(w, look, fn) {
  const was = [G.world, W.looks.indexOf(W.now)], off = stage.scene.children.filter(o => o.visible && o !== W.root && !o.isLight && o !== stage.sun.target); off.forEach(o => o.visible = false); setWorld(w, look, true); W.update(0); stage.scene.environment = W.env;
  try { return fn(); } finally { setWorld(...was, true); W.update(C.d); off.forEach(o => o.visible = true); }
}
const compile = o => { const r = stage.r, was = r.getRenderTarget(); r.setRenderTarget(stage.rt); const p = r.compileAsync(o, stage.cam, stage.scene); r.setRenderTarget(was); return p; };
const known = new Set();
/** Draws a thing once, unseen: every material that is new gets a step of its own. */
function* dab(o, go = f => f()) { const L = []; o.traverse(q => { if (q.isMesh && !known.has(q.material)) { known.add(q.material); L.push(q); } }); for (const q of L) { go(() => stage.touch(q)); yield; } go(() => stage.touch(o)); yield; }
/** Draws every kind of road piece of a world once, unseen. */
function* rehearse(w) {
  const t = new Track(stage.scene); t.begin(w, 0, [...new Set(Object.values(WORLDS[w].names))], true); t.cur.d = REST;
  while (t.k < t.list.length) { const m = t.piece(); m.g.visible = false; yield; while (m.work(false)) yield; yield compile(m.g); yield* dab(m.g); t.drop(m); t.mods.length = 0; } t.clear();
}
function* prepare(n) {
  const q = stageOf(n); if (!worlds[q.world]) { yield; makeWorld(q.world); yield; const g = worlds[q.world].root; yield inside(q.world, q.look, () => compile(g)); for (const o of [...g.children]) { if (o.isLight) continue; yield* dab(o, f => inside(q.world, q.look, f)); } }
  if (!worlds[q.world].shots?.[q.look]) yield* capture(stage, new V3(0, worlds[q.world].looks[q.look].light.eye ?? 2, -10), fn => inside(q.world, q.look, fn), t => { (worlds[q.world].shots ??= [])[q.look] ??= t; });
}
function* wake(i) { if (beasts[i]) return; const b = beast(i); yield compile(b.root); if (!CH.on) yield* dab(b.root); }
function* rouse() { const r = boss.build(); yield compile(r); if (!boss.on) yield* dab(r); for (const m of [...boss.pool.slice(3, 5), boss.lanes[0]]) { if (!boss.on) stage.touch(m); yield; } }
const pictures = () => { const L = new Set(), see = m => { for (const v of Object.values(m)) if (v?.isTexture) L.add(v); }; Object.values(MAT).forEach(see); for (const w of worlds) w?.root.traverse(o => { if (o.material) [o.material].flat().forEach(see); }); stage.scene.traverse(o => { if (o.material) [o.material].flat().forEach(see); }); return L; };
/** Everything there is to get ready, in the order it is likely to be needed. */
function plan() { later.add(() => wake(0)); later.add(() => rehearse(stageOf(0).world)); later.add(rouse); later.add(function* () { const o = album.card(0); stage.scene.add(o); yield compile(o); yield* dab(o); stage.scene.remove(o); const v = ghost.o.visible; yield compile(ghost.o); stage.touch(ghost.o); ghost.o.visible = v; }); for (let n = 1; n < WORLDS.length * LOOKS; n++) { if (n < CHASERS.length) later.add(() => wake(n)); later.add(() => prepare(n)); if (n < WORLDS.length) later.add(() => rehearse(stageOf(n).world)); } later.add(() => sharpen(pictures)); }
/** While the car drives, the next road is built bit by bit far behind it. */
function ahead() {
  if (track.end > 1e8 || G.mode === 'crash') return; if (!next) { const q = stageOf(G.stage + 1); next = fresh(); next.stage = G.stage + 1; next.begin(q.world, q.round, course(q.world, q.visit), true); return; }
  if (!next.ready) next.ready = next.prepare(g => { const r = stage.r, was = r.getRenderTarget(); r.setRenderTarget(stage.rt); const p = r.compileAsync(g, stage.cam, stage.scene), on = () => { (next?.warmed ?? []).push(g); }; next.warmed ??= []; r.setRenderTarget(was); p.then(on, on); }); if (next.warmed?.length) stage.touch(next.warmed.shift());
}
/** Half way through the tunnel: the old world goes, the new one takes its place, and the car notices nothing. */
function cross() {
  replay.keep(track, where()); replay.s.length = 0; rivals.off();
  while (!next || !next.ready) { ahead(); if (!next) break; } const n = next, q = stageOf(n.stage), dd = track.end, dx = -track.endAt.x, dy = -track.endAt.y; next = null; track.clear(); track = n; G.base += dd; G.stage = n.stage; G.round = q.round; G.visit = q.visit; C.carry = C.v;
  C.d -= dd; C.x += dx; C.y += dy; C.g0 += dy; if (inp.to !== null) inp.to += dx; cam.x += dx; cam.y += dy; cam.d -= dd; trail.shift(dx, dy, dd); fx.shift(dx, dy, dd); chaseOff(); CH.x = C.x; C.cp0 = C.cp = { x: 0, d: 0, y: 0 }; setWorld(q.world, q.look); W.reset(); W.update(C.d); reflect(q.look);
  if (G.mode === 'play') { snd.win(); banner(W.now.name); earn(5); }
}
function newGame() { snd.init(); first(); makeWorld(stageOf(1).world); T = power(store, G.car); G.max = 3 + T.lives; G.lives = G.max; G.stars = 0; G.base = 0; run = RUN(); G.aided = false; G.more = 0; G.paid = 0; Object.assign(P, { shield: T.shield ? 1 : 0, magnet: 0, double: 0, turbo: 0, giant: 0 }); G.guard = 0; comboOff(); C.big = 0; replay.clear(); ghost.begin(); daily.begin(); rivals.off(); G.raced = -1; U.uMud.value = 0; load(first(), 0); go('play'); banner(W.now.name); hud(); }

// every third piece of road carries a prize capsule
let turnP = 0;
const CALM = [WORLDS[1].names.mud, WORLDS[1].names.bridge]; // too tight for turbo: it fades out before them
function prize(m, k, track) { if (CALM.includes(track.list[k - 1])) m.calm = true; if (k % 3 === 2) { if (![track.list[k - 1], track.list[k]].some(f => CALM.includes(f))) lightning(m, track); return; } if (k < 3 || k % 3 || (track.chase ?? track.boss) && m.d1 > (track.chase ?? track.boss).d0 || m.d1 > track.end) return; const p = spot(track, m); if (!p) return; const kind = ['shield', 'giant', 'magnet', 'double'][turnP++ % 4], c = capsule(kind); c.position.set(p.x, p.y, -p.d); m.g.add(c); track.caps.push({ ...p, kind, m: c }); }
/** One sticker that the player does not have yet stands somewhere in every course. */
function hide(m, k, track) {
  if (k === 1) track.hides = 2 + Math.floor(Math.random() * Math.max(1, track.list.length - 5)); if (k < 2 || track.hides === undefined || k <= track.hides || m.d1 > track.end || (track.chase ?? track.boss) && m.d1 > (track.chase ?? track.boss).d0) return;
  const i = album.missing(track.world); if (i < 0) { track.hides = undefined; return; } const p = nook(track, m); if (!p) return; track.hides = undefined; const o = album.card(i); o.position.set(p.x, p.y, -p.d); m.g.add(o); track.caps.push({ ...p, kind: 'sticker', i, m: o });
}
// and every third one, in between, a lightning bolt
function lightning(m, track) { if ((track.chase ?? track.boss) && m.d1 > (track.chase ?? track.boss).d0 - 40 || m.d1 > track.end) return; const p = spot(track, m); if (!p) return; const o = bolt(); p.y += .08; o.position.set(p.x, p.y, -p.d); m.g.add(o); track.caps.push({ ...p, kind: 'turbo', m: o }); }
const show = (id, on) => $(id).classList.toggle('on', on);
function go(m) { G.mode = m; G.mt = 0; for (const s of ['title', 'over', 'pause', 'garage', 'replay', 'photo']) show(s, m === s); show('hud', m === 'play' || m === 'crash' || m === 'finish'); if (m !== 'play') $('banner').classList.remove('go'); }
// one short line under the progress bar, never over the road. A small message waits its turn by simply not being shown.
let noteT = 0, noteBig = 0; function banner(t, big = 1) { if (fxOn.words === false && !/reward|computer|You drive|Tilt/i.test(t)) return; const now = performance.now(); if (now < noteT && noteBig > big) return; const s = big ? 1.4 : .9; noteT = now + s * 1000; noteBig = big; const b = $('banner'); b.style.setProperty('--ms', s + 's'); b.textContent = t; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
const score = () => Math.max(0, Math.floor(G.base + C.d));
function hud() { $('stars').textContent = bn(G.stars); $('dist').textContent = bn(score()); $('lives').innerHTML = Array.from({ length: G.max || 3 }, (_, i) => `<i class="${i < G.lives ? '' : 'off'}"></i>`).join(''); }
function gameOver() { G.end = { ...where(), visit: G.visit, at: G.base + C.d }; G.seen = false; replay.keep(track, where()); $('oReplay').hidden = !replay.best; daily.save(); const s = score(), rec = s > G.best && !G.aided; if (rec) { G.best = s; store.set('best', s); } if (!G.aided && s > (ghost.best?.score ?? 0)) ghost.keep(s); $('oDist').textContent = bn(s); $('oStars').textContent = bn(G.stars); $('oBank').textContent = `${bn(G.bank)} stars saved`; $('oGoal').textContent = goalText(); $('oBest').textContent = G.aided ? 'Auto drove in this run, so it sets no record.' : rec ? 'New record!' : 'Best: ' + bn(G.best) + ' m'; $('oAd').textContent = ''; go('over'); offers(); }
// ------------------------------------------------------------ rewards for an ad the player chooses to watch (js/ads.js)
/** Stars of this run that can still be doubled. Stars that Auto collected were never saved, so a run it helped with has none. */
const extra = () => G.aided ? 0 : G.stars - G.paid;
function offers() { const a = !G.more && ads.ready('life'), b = extra() > 0 && ads.ready('stars'); $('oLife').hidden = !a; $('oTwice').hidden = !b; $('oAds').hidden = !a && !b; $('oGet').textContent = `+${bn(extra())} stars`; }
async function reward(kind, give) {
  if (ads.busy || G.mode !== 'over') return; $('over').inert = true; $('oAd').textContent = ''; const vol = snd.vol; snd.volume(0); const ok = await ads.show(kind); $('over').inert = false; snd.volume(vol); if (ok) give(); else $('oAd').textContent = 'No reward this time. The ad didn’t finish.'; offers();
}
function twice() { const n = extra(); earn(n, true); G.paid = G.stars; $('oBank').textContent = `${bn(G.bank)} stars saved`; snd.buy(); }
/** One more car, once in a run. The replay takes the road apart, so after it the drive goes on at the start of a new road through the same world. */
function onward() {
  const e = G.end; G.more = 1; G.lives = 1; ghost.won = 1; if (G.seen) { load(e.world, e.visit, e.look); G.base = e.at; } else { mountDriver(); again(); } camSnap = true; stage.fade = 0; go('play'); hud();
}

// ------------------------------------------------------------ crash tumble
const wreck = { p: new V3(), v: new V3(), w: new V3(), q: new THREE.Quaternion() }, doll = { p: new V3(), v: new V3(), w: new V3(), q: new THREE.Quaternion() };
function mountDriver() { car.tilt.add(car.driver); car.driver.position.set(...car.seat); car.driver.rotation.set(0, 0, 0); car.limbs.forEach((l, i) => l.rotation.set(i % 2 ? car.leg : car.arm, 0, i % 2 ? 0 : (i ? 1 : -1) * .22)); car.tilt.position.set(0, 0, 0); car.tilt.rotation.set(0, 0, 0); }
function crash(why, o) {
  if (G.mode === 'play' && P.giant > 0 && why === 'front') { if (o) o.ghost = 1; C.vy = 7; C.air = true; C.airT = 0; C.y += .06; snd.bump(); cam.shake = .2; return; } // big wheels climb over what they cannot break
  if (G.mode === 'play' && P.shield) { // the bubble bursts instead of the car
    P.shield = 0; snd.pop(); buzz(60); cam.shake = .22; say2('Shield saved you!'); for (let i = 0; i < 26; i++) { const a = rnd() * 6.3, b = rr(-1, 1); fx.emit(C.x + Math.cos(a) * .8, C.y + .4 + b * .6, -C.d + Math.sin(a), Math.cos(a) * 3, b * 3 + 1, -C.v * .6 + Math.sin(a) * 3, rr(.05, .12), rr(.3, .6), [.6, .82, 1], .9, 2, 3); }
    if (o || why === 'caught') { if (o) o.ghost = 1; CH.warn = 0; C.vy = 6.4; C.air = true; C.airT = 0; C.y += .06; C.v *= .7; } else { again(); camSnap = true; stage.fade = .15; } return;
  }
  comboOff(); C.loop = null; run.clean = 0; run.from = score(); buzz([90, 40, 160]);
  if (G.mode !== 'play') { place(C.cp); return; }
  G.why = why; go('crash'); G.lives--; hud(); snd.crash(); if (why === 'splash') { snd.splash(); spray(60, [.8, .9, .95], .08, 5); }
  car.root.updateMatrixWorld(true); const s = why === 'front' ? 1 : why === 'caught' ? .8 : .35; const side = rnd() < .5 ? -1 : 1;
  car.root.getWorldQuaternion(wreck.q); wreck.p.set(C.x, C.y + car.hc, -C.d); wreck.v.set(side * 1.1, why === 'splash' ? 1.5 : 3.6 * s + 1, C.v * (why === 'front' ? .16 : why === 'caught' ? -.06 : -.35)); wreck.w.set(-6.5 * s, side * 1.6, side * -4.5 * s);
  car.driver.getWorldPosition(doll.p); car.driver.getWorldQuaternion(doll.q); stage.scene.attach(car.driver); doll.v.set(-side * 1.9, 5.2, -1.2 * s + (why === 'front' ? .6 : -3)); doll.w.set(-9, 3, side * 6);
  if (why === 'front') for (let i = 0; i < 16; i++) fx.emit(C.x + rr(-.4, .4), C.y + .4, -C.d - .7, rr(-3, 3), rr(1, 5), rr(0, 4), rr(.03, .08), rr(.4, .9), [.25, .13, .07]);
}
function tumble(o, r, dt, damp1) {
  o.v.y -= 17 * dt; o.p.addScaledVector(o.v, dt); const a = o.w.length(); if (a > .01) o.q.premultiply(new THREE.Quaternion().setFromAxisAngle(o.w.clone().normalize(), a * dt));
  const g = track.hit(o.p.x, -o.p.z, o.p.y + .3), wy = G.world === 1 ? -1.1 : W.ground?.(o.p.x) ?? W.floorY, y = Math.max(g ? g.y : -99, wy) + r; if (o.p.y < y) { o.p.y = y; const hit = -o.v.y; o.v.y = hit > 1 ? hit * .32 : 0; o.v.x *= damp1; o.v.z *= damp1; o.w.multiplyScalar(hit > 1 ? .62 : .8);
    if (o === wreck) { const up = tmp.set(0, 1, 0).applyQuaternion(o.q), goal = new V3(0, up.y > .55 ? 1 : -1, 0); o.q.slerp(new THREE.Quaternion().setFromUnitVectors(up, goal).multiply(o.q), 1 - Math.exp(-7 * dt)); } if (hit > 2) { snd.bump(); fx.emit(o.p.x, y - r + .05, o.p.z, 0, .6, 0, .5, .6, [.6, .5, .4], .3, 1, 0, 1.4); } }
}

// ------------------------------------------------------------ visuals
let camSnap = true; const cam = { x: 0, y: 0, roll: 0, shake: 0, dark: 0, up: 0, ring: null, rail: 0, fly: 0, q: null };
function spray(n, col, size, up) { for (let i = 0; i < n; i++) fx.emit(C.x + rr(-.5, .5), C.y + .1, -C.d + rr(-.2, .6), rr(-2.4, 2.4), rr(.6, up), -C.v * .45 + rr(-1, 2), rr(size * .3, size), rr(.3, .7), col, .75, .5, 13); }
let pinT = 0, pinB = 0, crackT = 0;
/** The pins have come to rest: count them. Turbo doubles the prize. */
function bowled(r) {
  if (G.mode !== 'play') return; const k = r.turbo ? 2 : 1, all = r.down === r.p.length, n0 = (all ? 8 : Math.floor(r.down / 3)) * k; if (n0) link(all ? 5 : 2); const n = n0 ? pay(n0) : 0; if (all) replay.mark(7 + k, r.turbo ? 'Turbo strike!' : 'Strike!', G.t - .7);
  if (!all) { say2(`${r.down} pin${r.down > 1 ? 's' : ''}!${n ? ' +' + n : ''}`); if (n) snd.coin(3); return; }
  banner(`${r.turbo ? 'Turbo strike' : 'Strike'}! +${n}`); snd.strikeAll(); buzz([40, 40, 40, 40, 90]); confetti(46);
}
/** Back on the ground after a jump. A ramp with a target pays more, most of all for a hit. */
function landed(t) {
  if (G.mode !== 'play' || t < .42) return; run.land++; const q = track.pads.find(q => !q.got && C.d > q.d0 && C.d < q.d1), k = C.boost > .5 ? 2 : 1; link(2); if (!q) { say2(`Safe landing! +${pay(1)}`); return; }
  q.got = 1; const hit = Math.abs(C.x - q.x) < q.r && Math.abs(C.d - q.d) < q.l, n = pay((hit ? 6 : 3) * k); if (hit || k > 1) replay.mark(hit ? 6 : 5, hit ? 'Perfect landing!' : 'Turbo jump!', G.t - .3); if (hit) { banner(`Perfect landing! +${n}`); snd.strikeAll(); confetti(26); } else { say2(`${k > 1 ? 'Turbo jump' : 'Safe landing'}! +${n}`); snd.coin(4); }
}
const PAPER = [[.9, .12, .12], [1, .72, .08], [.12, .45, .95], [.15, .7, .3], [.95, .95, .92], [.62, .25, .85]];
/** A new sticker goes into the album. The last one opens the golden car. */
function stuck(a) {
  const n = album.count; snd.buy(); buzz([30, 40, 60]); confetti(n === ALL ? 70 : 24); link(4); earn(5); if (n === ALL) { G.own |= 1 << CARS.findIndex(c => c.album); store.set('own', G.own); snd.win(); banner('Album full! The gold buggy is yours'); } else banner(`New sticker: ${STICKERS[a.i / 3 | 0][1 + a.i % 3]}! ${n} of ${ALL}`);
}
function puff(x, d, n) { for (let i = 0; i < n; i++) { const a = rnd() * 6.3; fx.emit(x + Math.cos(a) * 1.2, C.y + .1, -d + Math.sin(a) * 1.2, Math.cos(a) * rr(2, 5), rr(.5, 2.6), -C.v * .9 + Math.sin(a) * rr(1, 4), rr(.15, .4), rr(.4, .9), [.74, .66, .54], .35, 1, 1, 1.5); } }
function confetti(n) { for (let i = 0; i < n; i++) fx.emit(C.x + rr(-1.6, 1.6), C.y + rr(.4, 1.6), -C.d - rr(.5, 3.5), rr(-2.4, 2.4), rr(2.5, 6), -C.v * rr(.75, 1.05), rr(.05, .10), rr(.8, 1.5), PAPER[i % 6], 1, 0, 6); }
/** Bits of whatever the big wheels have just run over. */
function debris(o) { const m = o.look, c = m === MAT.tomato || m === MAT.tomatoS ? [[.8, .06, .02], [.95, .2, .05], [.95, .7, .3]] : m === MAT.terracotta ? [[.55, .24, .12], [.4, .16, .08], [.08, .05, .03]] : m === MAT.stone || m === MAT.toad ? [[.4, .42, .42], [.25, .27, .26], [.2, .3, .1]] : m === MAT.toy || m === MAT.abc ? PAPER : [[.5, .32, .16], [.3, .55, .12], [.7, .5, .3]]; const y = Math.max(C.y, o.y0 > -5 ? o.y0 : C.y); for (let i = 0; i < 34; i++) fx.emit(o.x + rr(-.6, .6), y + rr(.1, 1.2), -o.d + rr(-.5, .5), rr(-4.5, 4.5), rr(1.5, 6.5), -C.v * rr(.7, 1.25), rr(.06, .20), rr(.5, 1.1), c[i % c.length], 1, 0, 15); }
const where = () => ({ world: G.world, look: W.looks.indexOf(W.now) });
function handle(ev) {
  for (const e of ev) { const [k, a] = Array.isArray(e) ? e : [e];
    if (k === 'coin') { a.m.visible = false; if (G.mode === 'play') { const n = P.double > 0 ? 2 : 1; run.stars += n; link(1); pay(n); snd.coin(C.combo++); } for (let i = 0; i < 7; i++) fx.emit(a.x, a.y, -a.d, rr(-2, 2), rr(0, 3), -C.v * .7 + rr(-2, 2), rr(.05, .12), .45, [1, .8, .25], 1, 2, 3); }
    else if (k === 'prize' && a.kind === 'sticker') { a.m.visible = false; if (G.mode === 'play' && album.take(a.i)) stuck(a); }
    else if (k === 'prize') { a.m.visible = false; const p = PRIZES[a.kind]; for (let i = 0; i < 18; i++) fx.emit(a.x, a.y, -a.d, rr(-2.6, 2.6), rr(.5, 4), -C.v * .7 + rr(-2, 2), rr(.06, .14), rr(.35, .7), [1, .93, .7], 1, 2, 4); if (G.mode === 'play' && a.kind === 'turbo') { P.turbo = Math.min(T.turbo * 2, P.turbo + T.turbo); snd.turbo(); buzz([20, 30, 50]); } else if (G.mode === 'play') { run.caps++; if (p.time) P[a.kind] = p.time; else P.shield = 1; snd.prize(); buzz(25); banner(p.name + ': ' + p.note, 0); } }
    else if (k === 'close') { if (G.mode === 'play' && G.t > near) { near = G.t + .8; run.close++; link(2); const n = pay(1); snd.close(); buzz(12); say2(`Close! +${n}`); } }
    else if (k === 'land') { snd.land(a); if (a > .45) buzz(18); cam.shake = Math.max(cam.shake, a * .16); dust(8); landed(e[2]); } else if (k === 'pin') { if (G.t - pinT > .028) { pinT = G.t; snd.pin(rr(.6, 1)); } run.pins++; if (G.t - pinB > .3) { pinB = G.t; buzz(35); } cam.shake = Math.max(cam.shake, .05); } else if (k === 'pins') bowled(a); else if (k === 'jump') snd.jump(); else if (k === 'leaf') { snd.leaf(); for (let i = 0; i < 9; i++) fx.emit(C.x + rr(-.5, .5), C.y + .4, -C.d - .4, rr(-2, 2), rr(1, 3.5), -C.v * .5, rr(.05, .13), .7, [.3, .62, .1], 1, 0, 7); }
    else if (k === 'loop') { snd.whoosh(); if (G.mode === 'play') { const t = C.boost > .5; run.loops++; link(4); const n = pay(t ? 10 : 4); banner(`${t ? 'Turbo loop' : 'Loop'}! +${n}`); snd.strikeAll(); buzz([30, 40, 30]); confetti(t ? 40 : 16); replay.mark(t ? 11 : 6.5, t ? 'Turbo loop!' : 'Loop!', G.t - .3); } }
    else if (k === 'ride') { if (a.kind === 'fly') { snd.prize(); snd.whoosh(); } else { snd.magnet(); } buzz(30); }
    else if (k === 'rode') { snd.land(.4); if (G.mode === 'play') { link(4); banner(`${a.kind === 'fly' ? 'What a flight' : 'Magnet ride'}! +${pay(5)}`); snd.coin(4); replay.mark(6.2, a.kind === 'fly' ? 'In the air!' : 'Upside down!', G.t - (a.kind === 'fly' ? 1.2 : 1.6)); } }
    else if (k === 'fork') { if (G.mode === 'play') { link(4); banner(`The hard way! +${pay(8)}`); snd.strikeAll(); confetti(20); } }
    else if (k === 'crack') { if (G.t - crackT > .07) { crackT = G.t; snd.knock(rr(.10, .22), 0); } if (rnd() < .5) fx.emit(C.x + rr(-1.5, 1.5), C.y, -C.d + 1.7, rr(-.5, .5), rr(-1, .5), -1, rr(.05, .14), .6, [.62, .46, .3], .5, 1, 2); }
    else if (k === 'crossed') { if (G.mode === 'play') { link(3); say2(`Bridge crossed! +${pay(3)}`); snd.coin(3); } }
    else if (k === 'smash') { debris(a); snd.smash(); cam.shake = .16; buzz(45); if (G.mode === 'play') { run.smash++; link(2); say2(`Smash! +${pay(1)}`); replay.mark(4, 'Smash!', G.t); } }
    else if (k === 'nudge') { snd.nudge(); buzz(15); }
    else if (k === 'pass') { snd.pass(); if (G.mode === 'play') { run.pass++; link(3); say2(`Overtaken! +${pay(3)}`); } }
    else if (k === 'race') { if (G.mode === 'play') { const n = [10, 5, 0][a - 1]; if (n) { link(4); const m = pay(n); banner(a === 1 ? `You won the race! +${m}` : `2nd place! +${m}`); if (a === 1) { snd.win(); confetti(46); } else snd.coin(4); } else banner('3rd place'); } }
    else if (k === 'chase') { CH.wait = .7; snd.voice(CHASERS[CH.kind].id, 1); if (G.mode === 'play') banner(CHASERS[CH.kind].name + ': dodge the red circle!'); }
    else if (k === 'aim') snd.voice(CHASERS[CH.kind].id, 0);
    else if (k === 'dodge') { snd.strike(CHASERS[CH.kind].id); snd.dodge(); cam.shake = .14; thump(); if (G.mode === 'play') { run.dodge++; link(2); banner(`Dodged! +${pay(2)}`); } }
    else if (k === 'caught') { buzz(70); snd.strike(CHASERS[CH.kind].id); snd.bump(); cam.shake = .3; thump(); if (G.mode === 'play' && CH.warn > 5.9) banner('One more hit and you’re caught!'); }
    else if (k === 'boss') { snd.boss(); if (G.mode === 'play') banner('Big robot! Hit the blue balls'); }
    else if (k === 'stomp') { snd.crash(); buzz([60, 30, 90]); cam.shake = .4; puff(boss.x, C.d + boss.gap, 30); }
    else if (k === 'throw') { snd.whoosh(); }
    else if (k === 'bossdodge') { snd.dodge(); if (G.mode === 'play') { run.dodge++; link(2); say2(`Dodged! +${pay(1)}`); } }
    else if (k === 'knockback') { snd.knock(.6); snd.combo(2); buzz(40); cam.shake = .12; if (G.mode === 'play') link(3); for (let i = 0; i < 14; i++) fx.emit(C.x + rr(-.5, .5), C.y + .6, -C.d - 1, rr(-3, 3), rr(1, 4), -C.v * rr(.8, 1.2), rr(.05, .12), rr(.3, .6), [.5, .8, 1], 1, 2, 4); }
    else if (k === 'bosshit') { snd.smash(); cam.shake = .2; if (G.mode === 'play' && a > 0) banner(`Hit! ${a} more to go. +${pay(5)}`); for (let i = 0; i < 30; i++) fx.emit(boss.x + rr(-.8, .8), C.y + rr(1.5, 3.5), -(C.d + boss.gap) + 1, rr(-4, 4), rr(0, 6), -C.v * rr(.8, 1.1) + rr(0, 3), rr(.06, .2), rr(.4, .9), [1, .75, .2], 1, 2, 8); }
    else if (k === 'bossdown') { snd.crash(); snd.win(); buzz([60, 40, 60, 40, 160]); cam.shake = .3; confetti(50); if (G.mode === 'play') { run.boss = (run.boss || 0) + 1; link(8); banner(`Robot beaten! +${pay(12)}`); replay.mark(12, 'Robot beaten!', G.t); } }
    else if (k === 'bosshurt') { buzz(70); snd.bump(); snd.crash(); cam.shake = .3; if (G.mode === 'play') banner('Ouch! Stay away from the red balls'); }
    else if (k === 'bossaway') { if (G.mode === 'play') { earn(5); banner('The robot gave up! +5'); } }
    else if (k === 'safe') { snd.win(); if (G.mode === 'play') { earn(5); banner('You got away! +5'); } }
    else if (k === 'rail') { snd.bump(); cam.shake = Math.max(cam.shake, .05); }
    else if (k === 'splash') { snd.splash(); burst(C.pool); } else if (k === 'bump') { buzz(30); snd.bump(); cam.shake = .12; } else if (k === 'crash') { crash(a, e[2]); return true; } }
}
// ---- what the wheels throw up. Drops leave the tyres sideways and backwards; the car drives away from them.
const CLEAR = [.80, .88, .92], BROWN = [.15, .078, .038], GROUND = { mud: [.026, .0130, .0064], soil: [.052, .0235, .0105], earth: [.12, .062, .034], sand: [.27, .165, .078], snow: [.42, .52, .68] }, tone = o => o?.paint ?? (o?.mud ? BROWN : CLEAR);
function fling(n, col, f, big = 1, solid = false) {
  const clear = col === CLEAR; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, back = rnd() < .6, side = rr(.3, 1); fx.emit(C.x + s * rr(.40, .56), C.y + rr(.03, .14), -C.d + (back ? .58 : -.40) + rr(-.08, .08), s * side * rr(1.2, 4.6) * f + C.vx * .4, rr(1.0, 4.4) * f * (1.15 - side * .35), -C.v * rr(back ? .50 : .70, back ? .86 : .97), rr(.020, .058) * big * (rnd() < .10 ? 1.8 : 1), rr(.35, .75), col, clear ? .9 : .97, solid || !clear && i % 3 === 0 ? 0 : .6, 12.5); }
  if (!solid && rnd() < n * .10) for (const s of [-1, 1]) fx.emit(C.x + s * .55, C.y + .10, -C.d + .55, s * rr(.8, 2.2) * f, rr(.5, 1.3) * f, -C.v * rr(.6, .85), rr(.16, .30) * big, rr(.25, .42), clear ? [.80, .87, .90] : col, clear ? .085 : .10, 1, 3, 1.8); // the fine mist in between
}
function burst(o) { const c = tone(o); fling(o?.mud ? 46 : 54, c, 1.25, 1.35); for (let i = 0; i < 16; i++) { const a = rr(-.3, 3.44); fx.emit(C.x + Math.cos(a) * .5, C.y + .08, -C.d - .5, Math.cos(a) * rr(2, 4.8), rr(1.5, 4), -C.v * rr(.7, 1.0), rr(.03, .075), rr(.35, .7), c, .9, .6, 12.5); } }
let flow = 0; function spatter(dt) {
  if (C.air) return; const k = C.kind, pool = C.wetT > .30 ? C.pool : null, rainy = (W.now.rain || k === 'tar') && k !== 'mat', step = C.v * dt; coat.k = Math.max(0, coat.k - step / coat.far);
  if (pool) dip(1, pool.paint ?? (pool.mud ? [.030, .0145, .0070] : [.03, .022, .016]), pool.paint || pool.mud ? 1 : 2, pool.paint || pool.mud ? 48 : 24); else if (k === 'mud') dip(1, [.026, .0130, .0064], 1, 55); else if (GROUND[k]) dip(coat.kind === 1 && coat.k > .6 ? coat.k : .62, GROUND[k], 1, k === 'soil' ? 34 : 18); else if (k === 'water' || k === 'wet') dip(.95, [.035, .035, .035], 2, 26);
  // drops per metre of road
  const [n, c, f, big, solid] = pool ? [20, tone(pool), 1.1, 1.25] : k === 'water' ? [19, CLEAR, 1.05, 1.15] : k === 'wet' ? [9, CLEAR, .8, .9] : k === 'mud' ? [10, BROWN, .85, 1.2, rnd() < .5] : coat.kind === 1 && coat.k > .35 && !GROUND[k] ? [3.5 * coat.k, coat.col.map(v => v * 3.2), .7, .95, true] : rainy || coat.kind === 2 && coat.k > .2 ? [4, CLEAR, .55, .7] : [0]; if (!n) return;
  flow += step * n * (QUALITY.slim ? .8 : 1); const q = Math.floor(flow); flow -= q; if (q) fling(q, c, f * clamp(C.v / 15, .6, 1.3), big, solid);
}
const DUST = { wood: null, mat: null, mud: null, book: null, pencil: null, soil: [.2, .11, .06], earth: [.42, .27, .16], sand: [.80, .64, .40], snow: [.94, .97, 1], ice: [.9, .96, 1], leaf: [.26, .5, .1], stone: [.6, .68, .72], pipe: null, water: null, wet: null, tar: [.62, .68, .74], metal: null };
function dust(n) { let c = DUST[C.kind]; if (c && W.now.head) c = c.map(v => v * .35); if (!c) { for (let i = 0; i < n; i++) fx.emit(C.x + rr(-.6, .6), C.y + .08, -C.d + .4, rr(-1, 1), rr(.2, .8), -2, .16, .5, [.72, .6, .46], .22, 1, 0, 1.2); return; } const w = ['water', 'wet', 'stone', 'tar'].includes(C.kind); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; fx.emit(C.x + s * .42 + rr(-.1, .1), C.y + .05, -C.d + .62, rr(-.8, .8) + s * .5, rr(.8, 3), -C.v * .55 + rr(0, 3), w ? rr(.012, .045) : rr(.03, .085), rr(.3, .6), c, w ? .5 : 1, w ? .7 : 0, 13); } }
function earn(n, always) { G.stars += always ? 0 : n; if (!G.ai || always) { G.bank += n; store.set('bank', G.bank); } hud(); } // stars that Auto collects are not saved
const say2 = t => banner(t, 0);
const goalText = () => `Goal: ${aim.text}. Reward: ${aim.pay} stars`;
function checkGoal() {
  if (G.aided) return; run.dist = score(); for (const j of daily.count(run)) { earn(j.pay, true); snd.buy(); banner(`Daily job done! +${j.pay}`); } run.clean = score() - run.from; if (run[aim.key] < aim.n) return;
  const p = aim.pay; store.set('goal', store.get('goal') + 1); aim = goal(store.get('goal')); earn(p, true); snd.buy(); banner(`Goal done! +${p}`);
}
function prizes(dt) { // timers and the chips under the star count
  if (P.shield) G.guard = score(); else if (T.guard && score() - G.guard > T.guard) { P.shield = 1; snd.pop(); say2('Shield is back'); }
  if (CH.on || boss.on || C.calm) P.turbo = 0; if (CH.on || boss.on) P.giant = 0; for (const k of ['magnet', 'double', 'turbo', 'giant']) P[k] = Math.max(0, P[k] - dt); for (const k in PRIZES) { const e = $('p-' + k), on = P[k] > 0; if (e.hidden === on) e.hidden = !on; if (on && PRIZES[k].time) e.lastElementChild.style.transform = `scaleX(${Math.min(1, P[k] / (k === 'turbo' ? T.turbo : PRIZES[k].time)).toFixed(2)})`; }
  if ((M.t -= dt) <= 0) comboOff(); { const e = $('p-combo'), on = M.k > 1; if (e.hidden === on) e.hidden = !on; if (on) { const t = '×' + M.k; if (e.firstElementChild.textContent !== t) e.firstElementChild.textContent = t; e.lastElementChild.style.transform = `scaleX(${clamp(M.t / 4, 0, 1).toFixed(2)})`; } }
  { const e = $('p-race'), on = rivals.on; if (e.hidden === on) e.hidden = !on; if (on) { const t = rivals.label(); if (e.firstElementChild.textContent !== t) e.firstElementChild.textContent = t; e.lastElementChild.style.transform = `scaleX(${clamp((C.d - rivals.d0) / rivals.len, 0, 1).toFixed(2)})`; } }
}
function thump() { for (let i = 0; i < 22; i++) { const a = rnd() * 6.3; fx.emit(CH.lx + Math.cos(a) * .5, C.y + .06, -C.d + Math.sin(a) * .5, Math.cos(a) * rr(1, 4), rr(.5, 2.6), -C.v * .8 + Math.sin(a) * rr(1, 4), rr(.05, .22), rr(.3, .7), wet() ? [.72, .8, .86] : [.72, .6, .46], .4, 1, 3, .8); } }
// ------------------------------------------------------------ chaser on screen
const beasts = [], beast = i => { if (!beasts[i]) { beasts[i] = CHASERS[i].make(); stage.scene.add(beasts[i].root); beasts[i].root.visible = false; } return beasts[i]; }; let mark;
function drawChase(dt) {
  const b = CH.on ? beast(CH.kind) : beasts[CH.kind];
  beasts.forEach((o, i) => o.root.visible = CH.on && i === CH.kind); $('danger').classList.toggle('on', (CH.warn > 0 || boss.warn > 0) && G.mode === 'play'); mark.visible = CH.on && CH.mode === 'aim' && G.mode !== 'crash';
  if (!CH.on) return; if (G.mode === 'crash') { CH.hit = damp(CH.hit, 0, 3, dt); CH.aim = 0; CH.gap = damp(CH.gap, 4.6, 3, dt); }
  const gap = lerp(CH.gap, b.reach, CH.hit), d = C.d - gap; CH.y = damp(CH.y ?? C.y, track.hit(CH.x, d)?.y ?? C.y, 14, dt); b.root.position.set(CH.x, CH.y, -d); const dx = (CH.lock || CH.hit ? CH.lx : C.x) - CH.x; b.root.rotation.y = damp(b.root.rotation.y, clamp(-dx * .16, -.4, .4), 9, dt);
  b.update(dt, { v: G.mode === 'crash' ? 2 : C.v * (CH.mode === 'give' ? .6 : 1), t: G.t, aim: CH.aim, hit: CH.hit });
  if (mark.visible) { const p = 1 + .07 * Math.sin(G.t * 26), k = CH.lock ? 1 : 1.25; mark.position.set(CH.lx, (track.hit(CH.lx, C.d)?.y ?? C.y) + .05, -C.d); mark.scale.setScalar(p * k); mark.rotation.y = G.t * 1.6; mark.material.opacity = CH.lock ? .95 : .5; }
  if (b.suck && rnd() < dt * 60) { const a = rr(-1.6, 1.6); fx.emit(CH.x + a, CH.y + .06, -d - rr(1.9, 3.4), -a * 1.4, .15, -C.v + 5, rr(.03, .08), .4, [.7, .62, .5], .7, 1, 0); }
  if (G.mode !== 'crash' && rnd() < dt * 22 && !b.suck) fx.emit(CH.x + rr(-.6, .6), CH.y + .08, -d + rr(-.3, .8), rr(-1, 1), rr(.4, 1.6), -C.v * .3, rr(.1, .24), .6, wet() ? [.7, .78, .84] : [.72, .6, .46], .22, 1, 0, 1.2);
}
let kite; const looksOf = n => { const q = stageOf(n); return makeWorld(q.world).looks[q.look]; }; let blob;
let dustT = 0; const tmp = new V3(), look = new V3();
function visual(dt) {
  const rd = track.ride(C.d), fly = rd?.kind === 'fly', up = rd && !fly; for (const q of track.rides) q.take?.(C.d >= q.d0);
  const s = stage, playing = G.mode === 'play' || G.mode === 'title' || G.mode === 'finish' || G.mode === 'replay'; U.uTime.value = G.t;
  if (playing) {
    const gr = (x, d) => track.hit(x, d, C.y + .3)?.y, F = gr(C.x, C.d + .5) ?? C.y, B = gr(C.x, C.d - .5) ?? C.y, L = gr(C.x - .4, C.d) ?? C.y - .1, R = gr(C.x + .4, C.d) ?? C.y - .1;
    C.pitch = damp(C.pitch, C.air ? clamp(C.vy * .045, -.32, .3) : clamp(Math.atan(F - B), -.4, .4), C.air ? 5 : 18, dt); C.roll = damp(C.roll, C.air ? C.roll * .9 : clamp(Math.atan((R - L) / .8), -.55, .55), 14, dt);
    if (C.loop) { C.pitch = C.loop.a; C.roll = 0; } if (rd) { C.pitch = damp(C.pitch, fly ? clamp((rd.pose(C.d + 1).y - rd.pose(C.d - 1).y) / 2, -.3, .3) : 0, 9, dt); C.roll = fly ? damp(C.roll, clamp(-C.vx * .035, -.3, .3), 5, dt) : rd.pose(C.d).roll; }
    C.sqv += (-C.sq * 190 - C.sqv * 13) * dt; C.sq = clamp(C.sq + C.sqv * dt, -.09, .09);
    const rough = C.air ? 0 : { soil: .017, earth: .013, sand: .011, snow: .010, mud: .019, pencil: .012, leaf: .014, water: .014, stone: .009 }[C.kind] || .003; const j = Math.sin(C.d * 5.1) * rough + Math.sin(C.d * 8.3) * rough * .6;
    car.root.position.set(C.x, C.y + .005 + (rd ? 0 : Math.abs(C.roll) * .12), -C.d); car.root.rotation.set(C.pitch, -(C.h + C.slip * (C.h - C.vx / C.v) * 1.4), C.roll); car.body.position.y = C.sq + j; car.driver.position.y = car.seat[1] + C.sq * 1.3 + j; const lean = (C.steer * .62 - C.h) * .5 + C.steer * .055; car.body.rotation.z = lean; car.driver.rotation.z = -C.steer * .16; car.body.rotation.x = C.sq * .5; car.driver.rotation.y = -C.steer * .3;
    for (const w of car.wheels) { w.spin.rotation.x -= C.v * dt / w.r; if (w.front) w.rotation.y = -C.steer * .5; w.position.y = w.by - (C.air ? .05 : 0) + (C.air ? 0 : j * .5); }
    car.anim?.(car, dt, C.v, C.steer);
    const axl = C.steer * 5 + rr(-1, 1) * .6, azl = C.sqv * 1.2 + rr(-1, 1); car.avx += (axl - car.ax * 90 - car.avx * 5) * dt; car.avz += (azl * 2 + 6 - car.az * 80 - car.avz * 5) * dt; car.ax += car.avx * dt; car.az += car.avz * dt; for (const a of car.aseg) a.rotation.set(car.az * .32, 0, car.ax * .45);
    spatter(dt); const own = !!GROUND[C.kind], inked = coat.k > .04 && C.kind !== 'water' && C.kind !== 'wet'; const S = C.kind === 'leaf' || C.kind === 'water' ? 0 : own ? 1 : inked ? coat.k : { wood: .30, stone: .25, mat: .12, wet: 0, tar: .10, ice: .5 }[C.kind] ?? .2; trail.update(C.x, C.d, C.h, (x, d) => { const h = track.hit(x, d, C.y + .3); return h && h.y > C.y - .3 ? h.y : null; }, !C.air && !C.loop && !rd, S, inked || own ? { col: coat.col, kind: coat.kind } : undefined);
    dustT += dt * C.v; if (dustT > .55) { dustT = 0; if (!C.air && DUST[C.kind]) dust(GROUND[C.kind] ? 5 : C.kind === 'stone' || C.kind === 'tar' ? 1 : 4); }
  } else if (G.mode === 'crash') {
    tumble(wreck, car.hc - .05, dt, .6); tumble(doll, .12, dt, .62); car.root.position.copy(wreck.p).sub(tmp.set(0, car.hc, 0).applyQuaternion(wreck.q)); car.root.quaternion.copy(wreck.q); car.driver.position.copy(doll.p).sub(tmp.set(0, .18, 0).applyQuaternion(doll.q)); car.driver.quaternion.copy(doll.q); const fl = Math.min(1, doll.w.length() / 5); car.limbs.forEach((l, i) => l.rotation.set(Math.sin(G.mt * 17 + i * 2) * 1.6 * fl + (i % 2 ? .5 : 2), 0, (i > 1 ? 1 : -1) * (.5 + Math.cos(G.mt * 13 + i) * .7 * fl))); for (const w of car.wheels) w.spin.rotation.x -= 14 * Math.exp(-G.mt * 1.2) * dt;
    if (G.why !== 'splash' && rnd() < dt * 9) fx.emit(wreck.p.x, wreck.p.y + .2, wreck.p.z + rr(-.3, .3), rr(-.2, .2), rr(.7, 1.2), 0, .22, 1.3, [.55, .55, .56], .3, 1, -.4, .7);
  }
  kite.visible = fly && G.mode !== 'crash'; if (kite.visible) { kite.position.copy(car.root.position); kite.rotation.set(-C.pitch * .3 + .10, Math.sin(G.t * .7) * .3, -clamp(C.vx * .03, -.25, .25) + Math.sin(G.t * 1.7) * .04); }
  { const k = 1 + .42 * C.big; if (car.root.scale.x !== k) car.root.scale.setScalar(k); } rivals.draw(dt); ghost.draw(dt, G.base, C, track, G.mode === 'play'); if (rivals.draft && rnd() < dt * 26) { const q = rnd() < .5 ? -1 : 1; fx.emit(C.x + q * rr(.5, .9), C.y + rr(.2, .9), -C.d - 1.5, 0, 0, C.v * .5, rr(.03, .06), .3, [1, 1, 1], .6, 1, 0); }
  for (const r of track.racks) r.draw();
  for (const c of track.caps) { const a = c.d - C.d; c.m.visible = !c.got && a > -1 && a < (QUALITY.tier ? 45 : 80); if (c.m.visible) { if (c.kind === 'sticker') { c.m.rotation.y = Math.sin(G.t * 1.7 + c.d) * .35; c.m.children[0].rotation.z = G.t * .6; } else if (c.kind === 'turbo') c.m.children[0].rotation.y = Math.sin(G.t * 2.6 + c.d) * .75; else c.m.rotation.y = G.t * 1.8 + c.d; c.m.position.y = c.y + Math.sin(G.t * 2.4 + c.d) * .07; } }
  { const wet = { water: 1, wet: .6 }[C.kind] ?? 0, m = U.uMud, dirt = C.kind === 'soil' ? .16 : C.kind === 'earth' ? .05 : C.kind === 'mud' ? .30 : C.wetT > 0 && C.pool?.mud ? .8 : 0; if (playing && !C.air) m.value = clamp(m.value + dt * (dirt ? dirt : wet ? -wet * .5 : C.wetT > 0 ? -.6 : -.012), 0, 1); }
  { const k = playing ? C.boost : 0; fire.burn(k, G.t); snd.boost = G.mode === 'play' ? k : 0; const f = (s.w < s.h ? 70 : 50) + 9 * smooth(k); if (Math.abs(s.cam.fov - f) > .02) { s.cam.fov = f; s.cam.updateProjectionMatrix(); } if (k > .3 && rnd() < dt * 34) { const q = rnd() < .5 ? -1 : 1; fx.emit(C.x + q * .15, C.y + .24, -C.d + 1.3, rr(-.7, .7), rr(0, 1.3), -C.v * .45, rr(.04, .09), rr(.15, .35), glow, 1, 2, 3); } }
  shell.visible = P.shield > 0 && G.mode === 'play'; if (shell.visible) { shell.position.set(C.x, C.y + .42, -C.d); shell.rotation.y = -C.h; shell.material.uniforms.t.value = G.t; shell.material.uniforms.k.value = 1; }
  for (const c of track.coins) if (!c.got) { if (c.pull) { c.m.position.x = c.x; c.m.position.z = -c.d; } const a = c.d - C.d; c.m.visible = a > -.7 && a < (QUALITY.tier ? 48 : 90); if (!c.m.visible) continue; c.m.rotation.y = G.t * 3 + c.d; c.m.position.y = c.y + Math.sin(G.t * 3 + c.d) * .05; }
  // camera: low chase view, like looking over a tabletop
  CH.spin = camSnap && !CH.on ? 0 : damp(CH.spin, CH.f, 5, dt); if (CH.spin < .002) CH.spin = 0; drawChase(dt); boss.draw(dt, C, G.t);
  const port = s.w < s.h, D = port ? 5.9 : 5.7, H = port ? 2.25 : 2.05, cr = G.mode === 'crash'; const k = camSnap ? 1e3 : 1;
  cam.rail = damp(cam.rail, up ? 1 : 0, up ? 5 : 4, dt); cam.x = damp(cam.x, up ? rd.x : C.x + C.vx * .05, 11 * k, dt); cam.y = damp(cam.y, up ? rd.y : C.loop ? C.loop.q.y + (C.y - C.loop.q.y) * .34 : C.air ? C.y * .55 + cam.y * .45 : C.y, (C.air ? 5 : 8) * k, dt); if (C.loop && !cr) { const f = clamp(C.loop.a / (2 * Math.PI), 0, 1); cam.ring = C.loop.q.d + 2 * Math.PI * C.loop.q.R * f * (1 - f) * (1 - 2 * f); } else cam.ring = null; cam.up = damp(cam.up, C.loop ? 1 : 0, C.loop ? 6 : 4, dt); if (cr) cam.y = damp(cam.y, Math.max(C.y, wet() ? -.9 : -3), 3, dt); cam.fly = damp(cam.fly, fly ? 1 : 0, 3, dt); cam.shake = Math.max(0, cam.shake - dt * .5); cam.d = cr ? damp(cam.d, C.d - .4, 3, dt) : cam.ring ?? C.d; camSnap = false;
  let z = 0; for (const q of track.zones) if (C.d > q.d0 - 1 && C.d - 2 < q.d1) z = Math.max(z, (1 - q.k) * smooth((C.d + 1 - q.d0) / 4) * smooth((q.d1 - C.d + 2) / 4)); cam.dark = damp(cam.dark, z, 9, dt); const low = cam.dark > .01 ? cam.dark : 0;
  const sh = fxOn.shake ? cam.shake : 0; s.cam.position.set(cam.x * 1 + rr(-1, 1) * sh, cam.y + H - cam.fly * .75 - low * .55 + C.big * .5 + rr(-1, 1) * sh, -(cam.d - D - cam.up * .8 - cam.fly * 1.5 - C.big * .7 + low * .5)); look.set(cam.x + C.vx * .03, cam.y + .62 + cam.up * 1.25 - low * .1 + (port ? -.32 : .1), -(cam.d + (port ? .0 : 1.5))); s.cam.up.set(fxOn.shake ? -C.h * .055 : 0, 1, 0); s.cam.lookAt(look);
  if (up) cam.q = rd; if (cam.rail > .004 && cam.q && !cr) { const q = cam.q, a = q.pose(C.d).roll, w = cam.rail * Math.min(1, Math.abs(Math.sin(a / 2)) * 1.6), X = C.x - q.x, Y = C.y - q.y - q.R; s.cam.position.lerp(tmp.set(q.x - X * .12, q.y + q.R - Y * .16, s.cam.position.z), w); look.lerp(tmp.set(q.x + X * .55, q.y + q.R + Y * .55, look.z), w); s.cam.up.set(-.40 * Math.sin(a) * w, 1, 0); s.cam.lookAt(look); }
  const fl = smooth(CH.spin); // during a chase the camera swings round in front of the car and looks back
  if (fl > 0) { const a = fl * Math.PI, R = lerp(D, port ? 6.5 : 6.2, fl) * (1 - .34 * Math.sin(a)), q = track.chase, X = lerp(cam.x, q ? lerp(q.x, cam.x, .72) : cam.x, fl); s.cam.position.set(X + Math.sin(a) * R + rr(-1, 1) * sh, cam.y + lerp(H, port ? 2.75 : 2.1, fl) + rr(-1, 1) * sh, -(cam.d - Math.cos(a) * R)); look.lerp(tmp.set(X, cam.y + (port ? 1.5 : 1.3), -(cam.d - 1.6)), fl); s.cam.up.set(0, 1, 0); s.cam.lookAt(look); }
  if (cr) s.cam.lookAt(look.lerp(tmp.copy(wreck.p).add(doll.p).multiplyScalar(.5), .35));
  if (G.mode === 'replay') replay.film(s.cam, C, track);
  tmp.set(C.x, C.y + .35, -C.d).project(s.cam); s.focus.set(tmp.x * .5 + .5, tmp.y * .5 + .5); s.blur = damp(s.blur, playing && fxOn.blur && G.mode !== 'replay' ? clamp(C.v / 16 + C.boost * .35, 0, 1.25 + C.boost * .4) * (1 - .72 * smooth(CH.spin)) : 0, 6, dt);
  // sun follows the car, snapped to whole texels so shadows do not shimmer
  const S = U.uSun.value, st = 40 / s.sun.shadow.mapSize.x * 2, cx = Math.round(C.x / st) * st, cz = Math.round((-C.d - 7 + 13 * fl) / st) * st; s.sun.target.position.set(cx, 0, cz); s.sun.position.set(cx + S.x * 34, S.y * 34, cz + S.z * 34);
  const K = W.now, gk = gateState(track, C.d, (track.gates.some(g => g.into && C.d > g.d0 - 60) ? looksOf(G.stage + 1) : K).glow); light(gk, low); blob.visible = gk > .02 && !cr && !C.air && !C.loop; if (blob.visible) { blob.position.set(C.x, C.y + .015, -C.d); blob.rotation.y = -C.h; blob.material.opacity = gk * .62; }
  { const h = U.uHead.value, on = (K.head || 0) * (1 - gk); h.set(C.x, C.y + .55, -C.d - .2, damp(h.w, cr ? 0 : on, 8, dt)); U.uHeadD.value.set(Math.sin(C.h), -.10, -Math.cos(C.h)).normalize(); }
  air.o.visible = !!(K.motes ?? W.motes) && gk < .5; air.wings.visible = air.leaves.visible = !WORLDS[G.world].inside && !K.head; air.update(dt, G.t, s.cam, C, s.h * s.pr, low);
  W.update(C.d); rain.o.visible = !!K.rain && gk < .6; if (rain.o.visible) { rain.o.material.uniforms.t.value = G.t; rain.update(G.t, s.cam, low > .5 ? 0 : 1 - 2 * fl, .92 - .84 * fl); if (rnd() < dt * 40) { const x = C.x + rr(-4, 4), d = C.d + rr(-2, 14), h = track.hit(x, d); if (h && low < .3 && gk < .1 && h.s.kind !== 'mat') for (let i = 0; i < 3; i++) fx.emit(x, h.y + .02, -d, rr(-.6, .6), rr(.6, 1.5), rr(-.6, .6), .035, .25, [.85, .92, 1], .6, .5, 9); } if (rnd() < dt * .045 * (K.storm || 1)) { s.flash = calm ? 0 : .22; setTimeout(() => snd.thunder(), 450); } }
  else if (!WORLDS[G.world].inside && !K.head && gk < .5 && rnd() < dt * .35) snd.bird();
  s.flash = damp(s.flash, 0, 7, dt); fx.update(dt, s.h * s.pr); snd.eng = CARS[G.car].snd; { let w = 0; for (const o of track.O) if (o.water) w = Math.max(w, smooth(1 - Math.abs(o.d - C.d) / 16)); snd.drive(C.v, C.air, C.kind, G.mode === 'play' || G.mode === 'finish', clamp((Math.abs(C.steer) - .72) * 3.4, 0, 1) * smooth(Math.abs(C.vx) / 5), w); }
}
/** Where the finger wants the car. The place belongs to the road: it goes along with every bend, and it stays when the finger leaves the screen, until a key, a tilt of the phone or Auto takes over. */
function finger(dt) {
  inp.bend = 0; if (inp.to === null) { if (!inp.on || tilt.on || G.ai || C.loop || C.ride) return null; inp.to = C.x; }
  if (!inp.touch) {
    inp.left -= dt; if (G.ai ? inp.left < 0 || Math.abs(inp.to - C.x) < .04 : tilt.on && (inp.moved < 5 || inp.left < 0 && Math.abs(tilt.v) > .15)) { inp.to = null; driver.hand = C.steer; driver.vel = 0; return null; }
    if (tilt.on && inp.left > 0) tilt.center(); // letting go shakes the phone; how it is held then counts as straight
  }
  if (!C.air && !C.ride && !C.loop) { const s = track.hit(C.x, C.d, C.y + .42)?.s, a = C.d, b = a + Math.cos(C.h) * C.v * dt; if (s && b < s.d1) { const m = s.cx(b) - s.cx(a); if (Math.abs(m) < .7 * (b - a)) { inp.to += m; inp.bend = m / dt; } } }
  const z = track.chase, lim = z && z.hw - .62; if (CH.on && C.d < z.d1) inp.to = clamp(inp.to, z.x - lim, z.x + lim); if (boss.on) { const q = track.boss; inp.to = clamp(inp.to, q.x - q.hw + .62, q.x + q.hw - .62); } return inp.to;
}
/** The finger moved by px pixels: the car's place on the road moves along with it, but not past the edge. */
function slide(px) {
  if (G.mode !== 'play' || CH.auto > 0) return; const s = stage, m = 2 * Math.tan((s.w < s.h ? 35 : 25) * Math.PI / 180) * 6.3 / innerHeight * inp.gain * (CH.spin > .5 ? -1 : 1), from = inp.to ?? C.x; let x = clamp(from + px * m, C.x - 3.2, C.x + 3.2);
  if (!C.air) { const d = C.d + C.v * .12, w = Math.sign(x - C.x), y = track.hit(C.x, d, C.y + .5)?.y; if (y !== undefined) for (let q = 0; q <= Math.abs(x - C.x) + .15; q += .15) if (!track.hit(C.x + w * q, d, C.y + .5)) { x = C.x + w * Math.max(0, q - .3); break; } }
  inp.to = x; inp.left = .35;
}
const H = 1 / 120; let acc = 0, last = 0;
let busyFrame = false; function tick(dt) {
  busyFrame = later.step(G.mode === 'play' || G.mode === 'finish' || G.mode === 'crash' ? 2 : 1); G.t += dt; G.mt += dt; stage.fade = damp(stage.fade, 1, 3.5, dt);
  if (G.mode === 'play' || G.mode === 'title' || G.mode === 'finish') {
    tilt.update(dt); acc += dt; while (acc > H) { acc -= H; const me = inp.key; if (me) { inp.to = null; inp.left = 0; } const to = G.mode === 'play' && !G.auto && !me ? finger(H) : null, s = to !== null ? 0 : G.mode === 'play' && !G.auto ? (G.ai && !me ? driver.steer(H, C, track, CH) : (me || (G.ai ? 0 : tilt.v)) * (CH.spin > .5 ? -1 : 1)) : G.mode === 'title' ? driver.steer(H, C, track, CH) : bot(); if (handle(step(H, s, to))) break; }
    if (G.mode === 'play') { if (G.ai) G.aided = true; prizes(dt); checkGoal(); replay.note(G.t, C, track, where()); ghost.note(dt, G.base + C.d, C.x - track.lineAt(C.d)); if (!ghost.won && ghost.on && !G.aided && ghost.best?.score > 150 && score() > ghost.best.score) { ghost.won = 1; banner('Further than your ghost!'); snd.combo(3); } race(dt); $('dist').textContent = bn(score()); $('bar').style.transform = `scaleX(${clamp(C.d / total(), 0, 1)})`; }
    if (G.mode !== 'finish') { ahead(); if (C.d > track.end) cross(); }
  }
  if (G.mode === 'garage') { garageView(dt); return; }
  if (G.mode === 'replay') { replayStep(dt); return; }
  if (G.mode === 'crash') { for (const r of track.racks) r.step(dt, null); if (G.mt > 1.5) stage.fade = Math.max(0, 1 - (G.mt - 1.5) / .3); if (G.mt > 1.85) { if (G.lives > 0) { mountDriver(); again(); camSnap = true; go('play'); } else { gameOver(); stage.fade = .9; } } }
  // the last piece of track reached becomes the checkpoint
  if (G.mode !== 'crash') { const m = track.mods.filter(m => m.start.d <= C.d - 1).pop(); if (m) C.cp0 = C.cp = m.start; else C.cp0 ??= { x: 0, d: 0, y: 0 }; if (C.cp0.d < 0) C.cp0 = C.cp = { x: 0, d: 0, y: 0 }; if (G.mode === 'play') track.keep = C.cp0.d; }
  if (G.mode === 'photo') photo.frame(dt, car.root.position); else if (G.mode !== 'over' && G.mode !== 'pause') visual(dt);
}
/** One race in every course, on the stretch between the first pieces and the chase. */
function race(dt) {
  if (races && !rivals.live && G.raced !== G.stage && C.d > (G.visit ? 95 : 160) && C.d < 260 && !CH.on && !boss.on && !C.air && !C.loop && !C.ride && !track.racks.some(r => r.d > C.d - 5 && r.d < C.d + 30) && !track.loops.some(q => Math.abs(q.d - C.d) < 30)) { G.raced = G.stage; rivals.start(C); drafted = 0; banner('Race!'); snd.whoosh(); }
  if (!rivals.live) return; const ev = []; rivals.step(dt, C, track, ev); if (rivals.draft && (drafted += dt) > .35 && drafted < 90) { drafted = 99; say2('Slipstream!'); } handle(ev);
}
let drafted = 0; const horn = () => { snd.init(); snd.horn(wear.horn); if (G.mode === 'play') rivals.honk(C); };
// ------------------------------------------------------------ the best moment again, slowly
function lay(b) { const was = seed(); track.clear(); track.world = b.world; track.round = b.round; for (const r of b.road) { track.cur = { ...r.cur }; track.list = [r.fn]; track.k = 0; seed(r.seed); track.piece(); } seed(was); track.list = []; track.k = 0; for (const m of track.mods) { m.work(true); m.shown = true; for (const n of m.nearby) n.w.visible = true; } }
function watch() {
  const b = replay.best; if (!b) return; G.seen = true; next?.clear(); next = null; rivals.off(); Object.assign(P, { shield: 0, magnet: 0, double: 0, turbo: 0, giant: 0 }); chaseOff(); beasts.forEach(o => o.root.visible = false); mark.visible = false; CH.spin = 0; setWorld(b.world, b.look); W.reset(); lay(b); reflect(b.look); mountDriver(); trail.reset(); U.uMud.value = 0; $('rName').textContent = b.name; replay.start(); stage.fade = 0; go('replay');
}
function replayStep(dt) {
  const q = dt * .42, r = replay.play(q, C); if (!r) { go('over'); return; } if (r === 2) { lay(replay.best); trail.reset(); stage.fade = 0; }
  for (const o of track.O) { if (Math.abs(o.d - C.d) > 40) continue; o.upd?.(o, C, G.t); if (C.big > .5 && !o.ghost && !o.wet && !o.hard && Math.abs(o.d - C.d - .2) < o.r + .95 && Math.abs(o.x - C.x) < o.r + .72) { if (shatter(o)) { debris(o); snd.smash(); } else o.hard = 1; } }
  const ev = []; track.tail = C.d; for (const o of track.lives) if (C.d > o.d0 && C.d < o.d1) o.step(q, { ...C }, G.t, [], track); for (const k of track.racks) k.step(q, C, ev, false); if (ev.some(e => e[0] === 'pin') && G.t - pinT > .05) { pinT = G.t; snd.pin(.7); } for (const c of track.coins) if (!c.got && c.d < C.d + .4 && Math.abs(c.x - C.x) < 1.2) { c.got = 1; c.m.visible = false; } visual(q);
}
const total = () => track.end < 1e9 ? (G.len = track.end) : Math.max(C.d + 200, G.visit ? 580 : 1050);
let was = '';
// Phones with fast screens are held near 60 frames a second: more only makes them hot, and hot phones slow down.
function frame(now) { requestAnimationFrame(frame); if (window.__manual) return; const raw = now - last; if (isTouch && raw < 9.5) return; last = now; const dt = clamp(raw / 1000, .001, .05); if (document.hidden) return; tick(dt); stage.render(); if (G.mode === 'play' && was === 'play' && !busyFrame) stage.adapt(raw); was = G.mode; }

// ------------------------------------------------------------ garage
const cars = []; let fire, turnT = 0, turnV = 0;
function useCar(i) { if (car) { mountDriver(); stage.scene.remove(car.root); } car = cars[i] ??= buildCar(CARS[i].id); if (QUALITY.slim) car.root.traverse(o => { if (o.isMesh && o.castShadow) { o.geometry.computeBoundingSphere(); o.castShadow = o.geometry.boundingSphere.radius > .11; } }); // tiny parts need no shadow of their own
  stage.scene.add(car.root); car.root.visible = true; mountDriver(); fire?.fit(car); if (fire) glow = dress(car, fire, wear); mount(car, levels(store, i)); }
function garage() { snd.init(); stage.fade = 0; load(first(), 0); place({ x: 0, d: 6, y: 0 }); beasts.forEach(b => b.root.visible = false); mark.visible = false; G.pick = G.car; turnT = .55; turnV = 0; CH.spin = 0; tuning(false); styling(false); go('garage'); garageCard(); }
function garageCard() {
  const c = CARS[G.pick], own = G.own >> G.pick & 1, b = $('gGo'), need = c.album ? 1 : c.price - G.bank; useCar(G.pick); $('toTune').hidden = !own; $('gName').textContent = c.name; $('gText').textContent = c.text; $('gBank').textContent = bn(G.bank);
  b.textContent = own ? 'Drive this one' : c.album ? `${ALL - album.count} more sticker${ALL - album.count > 1 ? 's' : ''} to find` : need > 0 ? `${bn(need)} more stars needed` : `Buy for ${bn(c.price)} stars`; b.disabled = !own && need > 0; $('gDots').innerHTML = CARS.map((_, i) => `<i class="${i === G.pick ? 'on' : ''}"></i>`).join('');
}
// the paint shop: every choice can be tried on the car before it is bought
let tab = null, trying = 0;
function styling(on) { tab = on ? 'paint' : null; $('gs').hidden = !on; $('gc').hidden = on; wear = chosen(store); if (car && fire) glow = dress(car, fire, wear); if (on) shop('paint'); }
function shop(k, i = wear[k]) {
  if (tab !== k) { wear = chosen(store); i = wear[k]; } tab = k; trying = i; wear = { ...chosen(store), [k]: i }; glow = dress(car, fire, wear); const items = STYLE[k][1], it = items[i], has = owns(store, k, i), need = it[1] - G.bank, b = $('gsGo'), on = chosen(store)[k] === i;
  $('gsTabs').innerHTML = Object.keys(STYLE).map(q => `<button data-t="${q}" aria-pressed="${q === k}">${STYLE[q][0]}</button>`).join(''); $('gsRow').innerHTML = items.map((q, n) => `<button data-i="${n}" aria-pressed="${n === i}" aria-label="${q[0]}" class="${owns(store, k, n) ? '' : 'lock'}">${k === 'horn' ? q[0] : `<i style="background:${q[2] === null ? 'conic-gradient(#1546d8,#fff,#f2b400,#0a7a3c,#1546d8)' : '#' + q[2].toString(16).padStart(6, '0')}"></i>`}</button>`).join('');
  $('gsName').textContent = it[0]; b.textContent = on ? 'In use' : has ? 'Use this' : need > 0 ? `${need} more stars needed` : `Buy for ${it[1]} stars`; b.disabled = on || !has && need > 0; $('gBank').textContent = bn(G.bank);
}
function shopGo() { const it = STYLE[tab][1][trying]; if (!owns(store, tab, trying)) { if (G.bank < it[1]) return; G.bank -= it[1]; store.set('bank', G.bank); own(store, tab, trying); snd.buy(); turnV = 8; } else snd.coin(2); store.set('s_' + tab, trying); shop(tab, trying); }
// the workshop: six parts for each car, five levels each
let part = 0; const upTo = l => l === TOP ? 0 : COST[l];
function tuning(on) { tab = on ? 'tune' : null; $('gu').hidden = !on; $('gc').hidden = on; if (on) tune(part); }
function tune(k) {
  part = k; const L = levels(store, G.pick), l = L[k], [, name, , text] = PARTS[k], cost = upTo(l), need = cost - G.bank, b = $('guGo');
  $('guRow').innerHTML = PARTS.map((p, i) => `<button data-i="${i}" aria-pressed="${i === k}" aria-label="${p[1]}, level ${L[i]} of ${TOP}"><svg viewBox="0 0 24 24"><path d="${p[2]}"/></svg><b>${p[1]}</b><i>${Array.from({ length: TOP }, (_, n) => `<u class="${n < L[i] ? 'on' : ''}"></u>`).join('')}</i></button>`).join('');
  $('guName').textContent = `${name}: level ${l} of ${TOP}`; $('guNow').textContent = l ? `Now: ${text(l)}` : 'Not upgraded yet'; $('guNext').textContent = l < TOP ? `Next: ${text(l + 1)}` : 'Fully upgraded'; b.textContent = l === TOP ? 'Full' : need > 0 ? `${bn(need)} more stars needed` : `Upgrade for ${bn(cost)} stars`; b.disabled = l === TOP || need > 0; $('gBank').textContent = bn(G.bank);
}
function tuneGo() { const L = levels(store, G.pick), cost = upTo(L[part]); if (!cost || G.bank < cost || !(G.own >> G.pick & 1)) return; G.bank -= cost; store.set('bank', G.bank); raise(store, G.pick, part); mount(car, levels(store, G.pick)); snd.buy(); buzz(30); turnV = 8; tune(part); }
function garageMove(k) { G.pick = (G.pick + k + CARS.length) % CARS.length; if (CARS[G.pick].snd.bell) snd.bell(); else snd.jump(); turnV = k * 5; garageCard(); }
function garageGo() {
  if (!(G.own >> G.pick & 1)) { const c = CARS[G.pick]; if (c.album || G.bank < c.price) return; G.bank -= c.price; G.own |= 1 << G.pick; store.set('bank', G.bank); store.set('own', G.own); G.car = G.pick; store.set('car', G.car); snd.buy(); turnV = 9; garageCard(); return; }
  G.car = G.pick; store.set('car', G.car); newGame();
}
function garageBack() { useCar(G.car); load(first(), 0); go('title'); titleText(); }
function dailyCard() {
  daily.roll(); $('dGifts').innerHTML = GIFTS.map((n, i) => `<span class="${i < daily.at || i === daily.at && !daily.open ? 'got' : i === daily.at ? 'now' : ''}"><small>Day ${i + 1}</small><b>${n}</b></span>`).join(''); const b = $('dGo'); b.disabled = !daily.open; b.textContent = daily.open ? `Take ${GIFTS[daily.at]} stars` : 'Come back tomorrow';
  $('dJobs').innerHTML = daily.jobs.map(j => `<div class="${j.done ? 'done' : ''}"><p>${j.text}<b>${j.done ? 'Done' : '+' + j.pay}</b></p><i><u style="transform:scaleX(${Math.min(1, j.have / j.n).toFixed(3)})"></u></i><small>${Math.min(j.n, Math.floor(j.have))} of ${j.n}</small></div>`).join('');
}
function titleText() { $('dDot').hidden = !daily.open; $('best').textContent = G.best ? 'Best: ' + bn(G.best) + ' m' : ''; $('tBank').textContent = bn(G.bank); $('aNum').textContent = `${album.count}/${ALL}`; $('tGoal').textContent = goalText(); }
let gMid = .4; function garageView(dt) {
  U.uMud.value = 0; shell.visible = air.o.visible = false; for (const c of track.caps) c.m.visible = false;
  const s = stage, port = s.w < s.h; U.uTime.value = G.t; turnV = damp(turnV, inp.touch ? 0 : .45, 3, dt); turnT += turnV * dt - inp.dx * .012; inp.dx = 0; car.root.position.set(C.x, C.y + .005, -C.d); car.root.rotation.set(0, turnT, 0); car.body.position.y = 0; car.body.rotation.set(0, 0, 0); car.root.scale.setScalar(1); fire.burn(tab === 'flame' ? 1 : 0, G.t); for (const w of car.wheels) { w.position.y = w.by; if (w.front) w.rotation.y = .25; } car.anim?.(car, dt, .6, .3);
  const box = $(tab === 'tune' ? 'gu' : tab ? 'gs' : 'gc').getBoundingClientRect(), top = box.height ? Math.min(.78, box.top / innerHeight) : .6, mid = damp(gMid, (top + .1) / 2, 8, dt), free = Math.max(.25, top - .1), R = Math.max(port ? 3.7 : 3.5, 1.55 / free); gMid = mid; s.cam.up.set(0, 1, 0); s.cam.position.set(C.x, C.y + 1.55, -C.d + R); s.cam.lookAt(C.x, C.y + .42 - (.5 - mid) * 2 * R * Math.tan(s.cam.fov * Math.PI / 360), -C.d); s.focus.set(.5, .5); s.blur = 0; const S = U.uSun.value; s.sun.target.position.set(C.x, 0, -C.d); s.sun.position.set(C.x + S.x * 34, S.y * 34, -C.d + S.z * 34); light(0, 0); for (const c of track.coins) c.m.visible = false; W.update(C.d); fx.update(dt, s.h * s.pr); snd.drive(0, false, 'wood', false);
}

// ------------------------------------------------------------ input
function controls() {
  const cv = $('game'), end = () => { inp.touch = null; inp.left = .35; };
  cv.addEventListener('pointerdown', e => { if (inp.touch) return; inp.touch = { id: e.pointerId, l: e.clientX }; inp.moved = 0; if (G.mode === 'play' && !G.ai && set.on('finger')) inp.to = C.x; try { cv.setPointerCapture(e.pointerId); } catch { } });
  cv.addEventListener('pointermove', e => { const t = inp.touch; if (!t || t.id !== e.pointerId) return; const px = e.clientX - t.l; inp.dx -= px; t.l = e.clientX; inp.moved += Math.abs(px); if (set.on('finger') && (inp.to !== null || inp.moved > 5)) slide(px); });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, e => { if (inp.touch?.id === e.pointerId) end(); });
  const keys = {}; const upd = () => { inp.key = ((keys.ArrowRight || keys.KeyD) ? 1 : 0) - ((keys.ArrowLeft || keys.KeyA) ? 1 : 0); };
  addEventListener('keydown', e => { keys[e.code] = 1; upd(); if (e.repeat || ads.busy) return; if (e.code === 'KeyH') horn(); if (G.mode === 'replay') { if (e.code === 'Escape') go('over'); return; } if (G.mode === 'photo') { if (e.code === 'Escape') $('fBack').click(); return; } if ($('album').classList.contains('on')) { if (e.code === 'Escape') $('aBack').click(); return; } if ($('daily').classList.contains('on')) { if (e.code === 'Escape') $('dBack').click(); return; } if ($('settings').classList.contains('on')) { if (e.code === 'Escape') open(false); return; } if (e.code === 'Space' || e.code === 'Enter') { if (document.activeElement?.tagName === 'BUTTON') return; if (G.mode === 'title' || G.mode === 'over') startGame(); else if (G.mode === 'pause') go('play'); e.preventDefault(); } if (G.mode === 'garage') { if (e.code === 'ArrowLeft') garageMove(-1); if (e.code === 'ArrowRight') garageMove(1); if (e.code === 'Escape') garageBack(); } if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code.startsWith('Arrow')) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = 0; upd(); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; upd(); pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
  $('toG').onclick = $('toG2').onclick = garage; $('gPrev').onclick = () => garageMove(-1); $('gNext').onclick = () => garageMove(1); $('gGo').onclick = garageGo; $('gBack').onclick = garageBack; $('pauseB').onclick = () => pause();
  $('hornB').addEventListener('pointerdown', e => { e.stopPropagation(); horn(); }); $('oReplay').onclick = watch; $('oLife').onclick = () => reward('life', onward); $('oTwice').onclick = () => reward('stars', twice); $('rBack').onclick = () => go('over');
  $('toTune').onclick = () => tuning(true); $('guBack').onclick = () => { tuning(false); garageCard(); }; $('guGo').onclick = tuneGo; $('guRow').onclick = e => { const i = e.target.closest('button')?.dataset.i; if (i !== undefined) { snd.coin(1); tune(+i); } }; $('toStyle').onclick = () => styling(true); $('gsBack').onclick = () => { styling(false); garageCard(); }; $('gsGo').onclick = shopGo; $('gsTabs').onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t) shop(t); }; $('gsRow').onclick = e => { const i = e.target.closest('button')?.dataset.i; if (i === undefined) return; shop(tab, +i); if (tab === 'horn') snd.horn(+i); else snd.coin(1); };
  const day = v => { show('daily', v); show('title', !v && G.mode === 'title'); if (v) dailyCard(); else titleText(); }; $('toD').onclick = () => { snd.init(); day(true); }; $('dBack').onclick = () => day(false); $('dGo').onclick = () => { const n = daily.claim(); if (!n) return; earn(n, true); snd.buy(); buzz([30, 40, 60]); dailyCard(); };
  const book = v => { show('album', v); show('title', !v && G.mode === 'title'); if (v) { album.page($('aList')); $('aList').scrollTop = 0; const n = album.count; $('aText').textContent = n === ALL ? 'Album full. The gold buggy waits in the garage.' : `${n} of ${ALL} found. One is hidden on every map. Find them all to win the gold buggy. Auto can’t pick them up.`; } else titleText(); }; $('toA').onclick = () => { snd.init(); book(true); }; $('aBack').onclick = () => book(false);
  // photo mode
  photo = new Photo(stage, $('fArea')); let shot = null, taking = false; const drop = () => { if (shot) URL.revokeObjectURL(shot.url); shot = null; $('fPic').removeAttribute('src'); $('photo').classList.remove('done'); $('fMsg').textContent = ''; };
  $('toP').onclick = () => { drop(); photo.open((x, d) => track.hit(x, d)?.y ?? W.ground?.(x) ?? (G.world === 1 ? -1 : W.floorY)); $('danger').classList.remove('on'); go('photo'); }; $('fBack').onclick = () => { if (shot) { drop(); return; } go('pause'); visual(1e-4); };
  $('fGo').onclick = async () => { if (taking) return; taking = true; try { const b = await photo.take(); if (!b) return; snd.pop(); shot = { b, url: URL.createObjectURL(b) }; $('fPic').src = shot.url; $('photo').classList.add('done'); } finally { taking = false; } };
  $('fSave').onclick = async () => { if (!shot) return; const ok = await save(shot.b, 'toy-race.jpg'); $('fMsg').textContent = ok ? 'Saved' : 'Not saved. Press and hold the picture to keep it.'; };
  // settings: opened from the title and pause cards, lies over whichever is showing
  tilt = new Tilt(); let busy = false, loud = 3; const say = t => { for (const e of [$('msg'), ...document.querySelectorAll('.gm')]) e.textContent = t; };
  const gy = [...document.querySelectorAll('.gy')], mark = () => { for (const b of gy) { b.hidden = !isTouch; b.setAttribute('aria-pressed', String(tilt.on)); b.lastElementChild.textContent = 'Gyro: ' + (tilt.on ? 'On' : busy ? 'Starting…' : 'Off'); } };
  const oneWay = () => { if (!set.on('finger') && !set.on('tilt')) { set.set('finger', 0); say('One way to steer has to stay on, so finger dragging is on.'); } };
  const tiltOn = async () => { if (busy || tilt.on) return; busy = true; say('Turning tilt on…'); mark(); const ok = await tilt.start(); busy = false; mark(); if (!set.on('tilt')) { tilt.stop(); mark(); say(''); return; } say(ok ? 'Tilt is on. Lean the phone left or right to steer.' : tilt.state === 'unavailable' ? 'Tilt can’t work in this app. Open the game link in Chrome or Safari on your phone.' : tilt.state === 'denied' ? 'Motion was not allowed. Allow motion sensors for this page in your browser, then tap Gyro again.' : 'Tilt isn’t available here. Open the game in Chrome or Safari on your phone and allow motion.'); if (!ok) { set.set('tilt', 1, false, tilt.state === 'denied'); oneWay(); } };
  const DO = {
    finger: v => { inp.on = !v; if (v) { end(); inp.to = null; } }, tilt: (v, by) => { if (v) { tilt.stop(); mark(); } else if (by) tiltOn(); },
    turn: v => { inp.gain = [.9, 1.35, 2][v]; }, gyro: v => { tilt.range = [30, 20, 12][v]; },
    vol: v => { if (v) loud = v; snd.volume([0, .3, .6, 1.1][v]); $('mute').classList.toggle('off', !v); $('mute').setAttribute('aria-pressed', String(!v)); }, engine: v => { snd.ev = [0, .45, 1][v]; },
    auto: v => { G.ai = !v; if (G.ai) driver.reset(); else tilt.center?.(); $('autoB').setAttribute('aria-pressed', String(G.ai)); }, buzz: v => { fxOn.buzz = !v; }, race: v => { races = !v; if (v) rivals.off(); }, words: v => { fxOn.words = !v; }, ghost: v => { if (ghost) ghost.on = !v; }, map: (v, by) => { wish = v; if (by && G.mode === 'title') load(first(), 0); }, honk: v => { $('hornB').hidden = !!v; },
    gfx: v => stage.quality(v), blur: v => { fxOn.blur = !v; }, shake: v => { fxOn.shake = !v; } };
  if (store.get('pic') === 2 && !store.get('gfx')) store.set('gfx', 4); // the older HD / Fast switch
  stage.onStep = t => store.set('autoTier', t + 1); stage.onSharp = (k, up) => { store.set('sharp', k); if (!up) store.set('sharpTop', k); };
  const set = new Settings($('sList'), store, (k, v, by) => { if (by) { snd.init(); say(''); } DO[k](v, by); if (by && (k === 'finger' || k === 'tilt')) oneWay(); if (by && k === 'vol') snd.coin?.(1); }); set.all(); oneWay(); say('');
  const open = v => { show('settings', v); $(G.mode)?.classList.toggle('on', !v); if (v) { say(''); $('sList').scrollTop = 0; } };
  $('toS').onclick = $('toS2').onclick = () => { snd.init(); open(true); }; $('sBack').onclick = () => open(false); $('sReset').onclick = () => { set.reset(); say('Everything is back to its defaults.'); };
  $('autoB').onclick = () => { snd.init(); set.set('auto', G.ai ? 1 : 0, true); banner(G.ai ? 'Auto mode: the computer drives' : 'You drive'); $('autoB').blur(); };
  $('mute').onclick = () => set.set('vol', set.v.vol ? 0 : loud);
  for (const b of gy) b.onclick = () => { if (!busy) set.set('tilt', tilt.on ? 1 : 0, true); }; mark();
  startGame = async () => { if (busy) return; const ask = set.on('tilt') && !tilt.on; if (ask) { snd.init(); await tiltOn(); } newGame(); tilt.center(); if (ask && !tilt.on) banner('Tilt isn’t available here'); };
  $('play').onclick = $('again').onclick = $('restart').onclick = startGame; $('resume').onclick = () => { snd.init(); tilt.center(); go('play'); };
  document.addEventListener('contextmenu', e => { if (e.target.id !== 'fPic') e.preventDefault(); });
}
function pause(only) { daily.save(); $('pGoal').textContent = goalText(); if (G.mode === 'play') { go('pause'); snd.drive(0, false, 'wood', false); } else if (G.mode === 'pause' && !only) go('play'); }

async function boot() {
  try {
    stage = new Stage($('game')); await loadTextures(p => { $('lb').style.transform = `scaleX(${p * .6})`; });
    buildMaterials(); extraMaterials(patch, TEX); buildGeometry(); await document.fonts?.load('800 40px "Baloo 2"', 'Abc').catch(() => { }); playMaterials();
    for (const t of Object.values(TEX)) stage.r.initTexture(t); track = fresh(); trail = new Tracks(stage.scene); fx = new Particles(stage.scene); rain = new Rain(stage.scene); air = new Air(stage.scene); { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, '#000'); q.addColorStop(.55, 'rgba(0,0,0,.75)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); blob = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); blob.renderOrder = 2; blob.visible = false; stage.scene.add(blob); } fire = flames(); kite = balloons(); stage.scene.add(kite); shell = bubble(); stage.scene.add(shell); mark = marker(); stage.scene.add(mark); await Promise.race([document.fonts?.load('800 40px "Baloo 2"', 'Abc'), new Promise(r => setTimeout(r, 2500))]).catch(() => { }); useCar(G.car);
    rivals = new Rivals(stage.scene); boss = CH.boss = new Boss(stage.scene); ghost = new Ghost(stage.scene); ghost.begin(); controls();
    const bar = v => { $('lb').style.transform = `scaleX(${v})`; return new Promise(r => setTimeout(r, 0)); }; await bar(.7); setWorld(first(), 0); W.reset(); W.update(0); await bar(.78); load(first(), 0); await bar(.85);
    fire.visible = true; { const o = bolt(); stage.scene.add(o); await Promise.race([compile(stage.scene), new Promise(r => setTimeout(r, 6000))]).catch(() => { }); await bar(.93); stage.touch(o); stage.touch(rivals.root); stage.touch(fire); stage.scene.remove(o); } rivals.root.visible = false; fire.visible = false; plan();
    titleText(); stage.fade = 0; go('title'); $('load').classList.remove('on');
    Object.assign(window, { __g: { tune, tuneGo, tuning, power: () => T, boss, album, ghost, photo, prizes, garageCard, later, M, rivals, replay, daily, store, watch, link, shatter, styling, shop, bowled, landed, run: () => run, inp, slide, P, driver, air, U, MAT, CH, CARS, useCar, garage, garageMove, garageGo, garageBack, visual, G, C, stage, get track() { return track; }, get next() { return next; }, cross, coat, trail, fx, worlds, tick, load, newGame, step, bot, go, crash, WORLDS, place, setWorld, handle } }); requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('lt').textContent = '3D graphics (WebGL) couldn’t start on this device. Try another browser.'; }
}
boot();
