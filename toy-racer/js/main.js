import { THREE, Stage, loadTextures, buildMaterials, patch, TEX, MAT, U, clamp, lerp, damp, smooth, rr, rnd } from './core.js';
import { buildGeometry } from './props.js';
import { buildCar, Tracks, Particles } from './car.js';
import { Track, course, extraMaterials, speedAt, GRAV, WORLDS } from './track.js';
import { Greenhouse, Creek, Rain } from './scenery.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const store = { get: k => { try { return +localStorage.getItem('toyrace.' + k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem('toyrace.' + k, v); } catch { } } };
const V3 = THREE.Vector3, snd = new Sound(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let stage, track, car, trail, fx, rain, worlds = [], W;

const G = { mode: 'load', world: 0, round: 0, lives: 3, stars: 0, base: 0, t: 0, best: store.get('best') };
const C = { x: 0, d: 0, y: 0, vy: 0, h: 0, vx: 0, v: 0, air: false, airT: 0, kind: 'wood', slip: 0, g0: 0, pitch: 0, roll: 0, sq: 0, sqv: 0, steer: 0, wetT: 0, combo: 0 };
const inp = { s: 0, key: 0, touch: null };

// ------------------------------------------------------------ simulation (fixed step)
function place(p) { Object.assign(C, { x: p.x, d: p.d + 1.5, y: p.y, vy: 0, h: 0, vx: 0, v: speedAt(p.d, G.round) * .72, air: false, airT: 0, pitch: 0, roll: 0, steer: 0, slip: 0, wetT: 0, combo: 0, cp: p }); C.y = track.hit(C.x, C.d)?.y ?? p.y; C.g0 = C.y; trail.reset(); }
export function bot() { // follows the course's racing line; used for the title screen and for testing
  const look = 4.2 + C.v * .12, tx = track.lineAt(C.d + look); return clamp((Math.atan2(tx - C.x, look) * 1.9), -1, 1);
}
function step(dt, steer) {
  const ev = [];
  C.steer = damp(C.steer, steer, 13, dt);
  const target = speedAt(C.d, G.round) * (C.kind === 'soil' || C.kind === 'leaf' ? .9 : 1); C.v = damp(C.v, target, C.v < target ? 1.1 : 2, dt);
  C.slip = damp(C.slip, C.wetT > 0 ? 1 : 0, 5, dt); C.wetT -= dt;
  C.h = damp(C.h, C.steer * .62, C.air ? 2.5 : 11, dt);
  C.vx = damp(C.vx, Math.sin(C.h) * C.v, C.air ? .8 : lerp(15, 3.2, C.slip), dt);
  if (!C.air) { const L = track.hit(C.x - .3, C.d, C.y + .5), R = track.hit(C.x + .3, C.d, C.y + .5); if (L && R && L.s === R.s) C.vx -= clamp((R.y - L.y) / .6, -1, 1) * 13 * dt; }
  C.x += C.vx * dt; C.d += Math.cos(C.h) * C.v * dt;
  const g = track.hit(C.x, C.d, C.y + .42), gy = g ? g.y : -99;
  if (!C.air) {
    const sl = clamp((gy - C.g0) / dt, -9, 9);
    if (gy < C.y - .1 || (gy < C.y - .012 && C.vy > .9)) { C.air = true; C.airT = 0; if (C.vy > 1.2) ev.push('jump'); } else { C.vy = damp(C.vy, sl, 40, dt); if (gy - C.g0 > .06) { C.vy = 0; C.sqv -= 1.5; } C.y = gy; C.kind = g.s.kind; }
  }
  if (C.air) { C.airT += dt; C.vy -= GRAV * dt; C.y += C.vy * dt; if (gy > -90 && C.y <= gy && C.vy <= 1) { const im = clamp(-C.vy / 9, 0, 1); C.y = gy; C.air = false; C.kind = g.s.kind; C.sqv -= im * 5; if (C.airT > .12) ev.push(['land', im]); C.vy = 0; } }
  C.g0 = gy;
  if (track.wall(C.x, C.d + .6, C.y)) ev.push(['crash', 'front']);
  if (C.y < (G.world ? -1.25 : -3.4)) ev.push(['crash', G.world ? 'splash' : 'fall']);
  for (const o of track.O) {
    const dd = o.d - C.d; if (dd > 40 || dd < -3) continue; o.upd?.(o, C, G.t); if (o.ghost) continue;
    if (o.wet) { if (!C.air && Math.hypot(o.x - C.x, dd) < o.r) { if (C.wetT < .2) ev.push('splash'); C.wetT = .55; } continue; }
    if (C.y > o.y1 || C.y + .75 < o.y0) continue;
    for (const f of [.42, -.42]) { const px = C.x + Math.sin(C.h) * f, pd = C.d + f, dx = o.x - px, dz = o.d - pd, dist = Math.hypot(dx, dz), R = o.r + .4; if (dist > R) continue;
      if (o.soft) { if (!o.hit) { o.hit = 1; ev.push('leaf'); C.v *= .82; } C.vx -= Math.sign(dx || 1) * 9 * dt; break; }
      if (Math.abs(dx) > R * .74 || f < 0) { C.x -= Math.sign(dx) * (R - dist + .02); C.vx = -Math.sign(dx) * 2.2; if (!o.hit) { o.hit = 1; ev.push('bump'); } } else ev.push(['crash', 'front']); break; }
  }
  for (const c of track.coins) if (!c.got && Math.abs(c.d - C.d) < .9 && Math.abs(c.x - C.x) < .95 && Math.abs(c.y - C.y - .5) < 1.1) { c.got = 1; ev.push(['coin', c]); }
  track.extend(C.d); return ev;
}

// ------------------------------------------------------------ worlds and flow
function setWorld(w) {
  G.world = w; worlds[w] ??= w ? new Creek(stage) : new Greenhouse(stage); if (W) stage.scene.remove(W.root); W = worlds[w]; stage.scene.add(W.root);
  const L = W.light, s = stage; s.scene.fog = W.fog; s.scene.environment = W.shot ?? W.env; s.scene.environmentIntensity = L.envI; s.sun.color.set(L.sun); s.sun.intensity = L.sunI; s.hemi.color.set(L.hemi[0]); s.hemi.groundColor.set(L.hemi[1]); s.hemi.intensity = L.hemiI; U.uGoboK.value = L.gobo; U.uSun.value.set(...L.dir).normalize();
  s.mOut.uniforms.expo.value = L.expo; s.mOut.uniforms.sat.value = L.sat; s.mOut.uniforms.tint.value.set(...L.tint); rain.o.visible = !!w; snd.world(w);
}
function load(world, round) { G.round = round; setWorld(world); W.reset(); track.start(world, round, course(world, round)); place({ x: 0, d: 0, y: 0 }); mountDriver(); reflect(); camSnap = true; }
function reflect() { // capture this world's own light once and use it for reflections and fill light
  const s = stage; if (!W.shot) { W.update(0); car.root.visible = false; s.scene.environment = W.env; W.shot = s.capture(new V3(0, W.light.eye ?? 2, -10)); car.root.visible = true; } s.scene.environment = W.shot;
}
function newGame() { snd.init(); G.lives = 3; G.stars = 0; G.base = 0; load(0, 0); go('play'); banner('গ্রিনহাউস'); hud(); }
const show = (id, on) => $(id).classList.toggle('on', on);
function go(m) { G.mode = m; G.mt = 0; for (const s of ['title', 'over', 'pause']) show(s, m === s); show('hud', m === 'play' || m === 'crash' || m === 'finish'); }
function banner(t) { const b = $('banner'); b.textContent = t; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
const score = () => G.base + Math.max(0, Math.floor(C.d));
function hud() { $('stars').textContent = bn(G.stars); $('dist').textContent = bn(score()); $('lives').innerHTML = [0, 1, 2].map(i => `<i class="${i < G.lives ? '' : 'off'}"></i>`).join(''); }
function gameOver() { const s = score(), rec = s > G.best; if (rec) { G.best = s; store.set('best', s); } $('oDist').textContent = bn(s); $('oStars').textContent = bn(G.stars); $('oBest').textContent = rec ? 'নতুন রেকর্ড!' : 'সেরা: ' + bn(G.best) + ' মিটার'; go('over'); }

// ------------------------------------------------------------ crash tumble
const wreck = { p: new V3(), v: new V3(), w: new V3(), q: new THREE.Quaternion() }, doll = { p: new V3(), v: new V3(), w: new V3(), q: new THREE.Quaternion() };
function mountDriver() { car.tilt.add(car.driver); car.driver.position.set(0, 0.5, .12); car.driver.rotation.set(0, 0, 0); car.limbs.forEach((l, i) => l.rotation.set(i % 2 ? 1.45 : 1.25, 0, i % 2 ? 0 : (i ? 1 : -1) * .22)); car.tilt.position.set(0, 0, 0); car.tilt.rotation.set(0, 0, 0); }
function crash(why) {
  if (G.mode !== 'play') { place(C.cp); return; }
  G.why = why; go('crash'); G.lives--; hud(); snd.crash(); if (why === 'splash') { snd.splash(); spray(40, [.8, .9, .95], .16, 5); }
  car.root.updateMatrixWorld(true); const s = why === 'front' ? 1 : .35; const side = rnd() < .5 ? -1 : 1;
  car.root.getWorldQuaternion(wreck.q); wreck.p.set(C.x, C.y + .35, -C.d); wreck.v.set(side * 1.1, why === 'splash' ? 1.5 : 3.6 * s + 1, C.v * (why === 'front' ? .16 : -.35)); wreck.w.set(-6.5 * s, side * 1.6, side * -4.5 * s);
  car.driver.getWorldPosition(doll.p); car.driver.getWorldQuaternion(doll.q); stage.scene.attach(car.driver); doll.v.set(-side * 1.9, 5.2, -1.2 * s + (why === 'front' ? .6 : -3)); doll.w.set(-9, 3, side * 6);
  if (why === 'front') for (let i = 0; i < 16; i++) fx.emit(C.x + rr(-.4, .4), C.y + .4, -C.d - .7, rr(-3, 3), rr(1, 5), rr(0, 4), rr(.03, .08), rr(.4, .9), [.25, .13, .07]);
}
function tumble(o, r, dt, damp1) {
  o.v.y -= 17 * dt; o.p.addScaledVector(o.v, dt); const a = o.w.length(); if (a > .01) o.q.premultiply(new THREE.Quaternion().setFromAxisAngle(o.w.clone().normalize(), a * dt));
  const g = track.hit(o.p.x, -o.p.z, o.p.y + .3), wy = G.world ? -1.1 : W.floorY, y = Math.max(g ? g.y : -99, wy) + r; if (o.p.y < y) { o.p.y = y; const hit = -o.v.y; o.v.y = hit > 1 ? hit * .32 : 0; o.v.x *= damp1; o.v.z *= damp1; o.w.multiplyScalar(hit > 1 ? .62 : .8);
    if (o === wreck) { const up = tmp.set(0, 1, 0).applyQuaternion(o.q), goal = new V3(0, up.y > .55 ? 1 : -1, 0); o.q.slerp(new THREE.Quaternion().setFromUnitVectors(up, goal).multiply(o.q), 1 - Math.exp(-7 * dt)); } if (hit > 2) { snd.bump(); fx.emit(o.p.x, y - r + .05, o.p.z, 0, .6, 0, .5, .6, [.6, .5, .4], .3, 1, 0, 1.4); } }
}

// ------------------------------------------------------------ visuals
let camSnap = true; const cam = { x: 0, y: 0, roll: 0, shake: 0, dark: 0 };
function spray(n, col, size, up) { for (let i = 0; i < n; i++) fx.emit(C.x + rr(-.5, .5), C.y + .1, -C.d + rr(-.2, .6), rr(-2.4, 2.4), rr(.6, up), -C.v * .45 + rr(-1, 2), rr(size * .3, size), rr(.3, .7), col, .75, .5, 13); }
function handle(ev) {
  for (const e of ev) { const [k, a] = Array.isArray(e) ? e : [e];
    if (k === 'coin') { a.m.visible = false; if (G.mode === 'play') { G.stars++; snd.coin(C.combo++); hud(); } for (let i = 0; i < 7; i++) fx.emit(a.x, a.y, -a.d, rr(-2, 2), rr(0, 3), -C.v * .7 + rr(-2, 2), rr(.05, .11), .4, [1, .8, .25], 1, .6, 4); }
    else if (k === 'land') { snd.land(a); cam.shake = Math.max(cam.shake, a * .16); dust(8); } else if (k === 'jump') snd.jump(); else if (k === 'leaf') { snd.leaf(); for (let i = 0; i < 9; i++) fx.emit(C.x + rr(-.5, .5), C.y + .4, -C.d - .4, rr(-2, 2), rr(1, 3.5), -C.v * .5, rr(.05, .13), .7, [.3, .62, .1], 1, 0, 7); }
    else if (k === 'splash') { snd.splash(); spray(22, [.8, .88, .92], .13, 3.6); } else if (k === 'bump') { snd.bump(); cam.shake = .12; } else if (k === 'crash') { crash(a); return true; } }
}
const DUST = { wood: null, soil: [.2, .11, .06], leaf: [.26, .5, .1], stone: [.6, .68, .72], pipe: null, water: [.78, .87, .92], wet: [.7, .8, .86], metal: null };
function dust(n) { const c = DUST[C.kind]; if (!c) { for (let i = 0; i < n; i++) fx.emit(C.x + rr(-.6, .6), C.y + .08, -C.d + .4, rr(-1, 1), rr(.2, .8), -2, .16, .5, [.72, .6, .46], .22, 1, 0, 1.2); return; } const w = ['water', 'wet', 'stone'].includes(C.kind); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; fx.emit(C.x + s * .42 + rr(-.1, .1), C.y + .05, -C.d + .62, rr(-.8, .8) + s * .5, rr(.8, 3), -C.v * .55 + rr(0, 3), w ? rr(.012, .045) : rr(.03, .085), rr(.3, .6), c, w ? .5 : 1, w ? .7 : 0, 13); } }
let dustT = 0; const tmp = new V3(), look = new V3();
function visual(dt) {
  const s = stage, playing = G.mode === 'play' || G.mode === 'title' || G.mode === 'finish'; U.uTime.value = G.t;
  if (playing) {
    const gr = (x, d) => track.hit(x, d, C.y + .3)?.y, F = gr(C.x, C.d + .5) ?? C.y, B = gr(C.x, C.d - .5) ?? C.y, L = gr(C.x - .4, C.d) ?? C.y - .1, R = gr(C.x + .4, C.d) ?? C.y - .1;
    C.pitch = damp(C.pitch, C.air ? clamp(C.vy * .045, -.32, .3) : clamp(Math.atan(F - B), -.4, .4), C.air ? 5 : 18, dt); C.roll = damp(C.roll, C.air ? C.roll * .9 : clamp(Math.atan((R - L) / .8), -.55, .55), 14, dt);
    C.sqv += (-C.sq * 190 - C.sqv * 13) * dt; C.sq = clamp(C.sq + C.sqv * dt, -.09, .09);
    const rough = C.air ? 0 : { soil: .017, leaf: .014, water: .014, stone: .009 }[C.kind] || .003; const j = Math.sin(C.d * 5.1) * rough + Math.sin(C.d * 8.3) * rough * .6;
    car.root.position.set(C.x, C.y + .005 + Math.abs(C.roll) * .12, -C.d); car.root.rotation.set(C.pitch, -(C.h + C.slip * (C.h - C.vx / C.v) * 1.4), C.roll); car.body.position.y = C.sq + j; car.driver.position.y = 0.5 + C.sq * 1.3 + j; const lean = (C.steer * .62 - C.h) * .5 + C.steer * .055; car.body.rotation.z = lean; car.driver.rotation.z = -C.steer * .16; car.body.rotation.x = C.sq * .5; car.driver.rotation.y = -C.steer * .3;
    for (const w of car.wheels) { w.spin.rotation.x -= C.v * dt / .21; if (w.front) w.rotation.y = -C.steer * .5; w.position.y = .212 - (C.air ? .05 : 0) + (C.air ? 0 : j * .5); }
    const axl = C.steer * 5 + rr(-1, 1) * .6, azl = C.sqv * 1.2 + rr(-1, 1); car.avx += (axl - car.ax * 90 - car.avx * 5) * dt; car.avz += (azl * 2 + 6 - car.az * 80 - car.avz * 5) * dt; car.ax += car.avx * dt; car.az += car.avz * dt; for (const a of car.aseg) a.rotation.set(car.az * .32, 0, car.ax * .45);
    const S = { wood: .9, soil: .9, leaf: 0, stone: .5, pipe: .6, metal: .5, water: .25, wet: .2 }[C.kind] ?? .5; trail.update(C.x, C.d, C.h, (x, d) => { const h = track.hit(x, d, C.y + .3); return h && h.y > C.y - .3 ? h.y : null; }, !C.air, S);
    dustT += dt * C.v; if (dustT > .55) { dustT = 0; if (!C.air && DUST[C.kind]) dust(C.kind === 'soil' ? 5 : C.kind === 'stone' ? 1 : 4); }
  } else if (G.mode === 'crash') {
    tumble(wreck, .3, dt, .6); tumble(doll, .12, dt, .62); car.root.position.copy(wreck.p).sub(tmp.set(0, .35, 0).applyQuaternion(wreck.q)); car.root.quaternion.copy(wreck.q); car.driver.position.copy(doll.p).sub(tmp.set(0, .18, 0).applyQuaternion(doll.q)); car.driver.quaternion.copy(doll.q); const fl = Math.min(1, doll.w.length() / 5); car.limbs.forEach((l, i) => l.rotation.set(Math.sin(G.mt * 17 + i * 2) * 1.6 * fl + (i % 2 ? .5 : 2), 0, (i > 1 ? 1 : -1) * (.5 + Math.cos(G.mt * 13 + i) * .7 * fl))); for (const w of car.wheels) w.spin.rotation.x -= 14 * Math.exp(-G.mt * 1.2) * dt;
    if (G.why !== 'splash' && rnd() < dt * 9) fx.emit(wreck.p.x, wreck.p.y + .2, wreck.p.z + rr(-.3, .3), rr(-.2, .2), rr(.7, 1.2), 0, .22, 1.3, [.55, .55, .56], .3, 1, -.4, .7);
  }
  for (const c of track.coins) if (!c.got && c.d - C.d < 60) { c.m.visible = c.d > C.d - .7; c.m.rotation.y = G.t * 3 + c.d; c.m.position.y = c.y + Math.sin(G.t * 3 + c.d) * .05; }
  // camera: low chase view, like looking over a tabletop
  const port = s.w < s.h, D = port ? 5.9 : 5.7, H = port ? 2.25 : 2.05, cr = G.mode === 'crash'; const k = camSnap ? 1e3 : 1;
  cam.x = damp(cam.x, C.x + C.vx * .05, 11 * k, dt); cam.y = damp(cam.y, C.air ? C.y * .55 + cam.y * .45 : C.y, (C.air ? 5 : 8) * k, dt); if (cr) cam.y = damp(cam.y, Math.max(C.y, G.world ? -.9 : -3), 3, dt); cam.shake = Math.max(0, cam.shake - dt * .5); cam.d = cr ? damp(cam.d, C.d - .4, 3, dt) : C.d; camSnap = false;
  let z = 0; for (const q of track.zones) if (C.d > q.d0 - 1 && C.d - 2 < q.d1) z = Math.max(z, (1 - q.k) * smooth((C.d + 1 - q.d0) / 4) * smooth((q.d1 - C.d + 2) / 4)); cam.dark = damp(cam.dark, z, 9, dt); const low = cam.dark > .01 ? cam.dark : 0;
  const sh = calm ? 0 : cam.shake; s.cam.position.set(cam.x * 1 + rr(-1, 1) * sh, cam.y + H - low * .55 + rr(-1, 1) * sh, -(cam.d - D + low * .5)); look.set(cam.x + C.vx * .03, cam.y + .62 - low * .1 + (port ? -.32 : .1), -(cam.d + (port ? .0 : 1.5))); s.cam.up.set(calm ? 0 : -C.h * .055, 1, 0); s.cam.lookAt(look);
  if (cr) s.cam.lookAt(look.lerp(tmp.copy(wreck.p).add(doll.p).multiplyScalar(.5), .35));
  tmp.set(C.x, C.y + .35, -C.d).project(s.cam); s.focus.set(tmp.x * .5 + .5, tmp.y * .5 + .5); s.blur = damp(s.blur, playing && !calm ? clamp(C.v / 16, 0, 1.25) : 0, 6, dt);
  // sun follows the car, snapped to whole texels so shadows do not shimmer
  const S = U.uSun.value, st = 40 / s.sun.shadow.mapSize.x * 2, cx = Math.round(C.x / st) * st, cz = Math.round((-C.d - 7) / st) * st; s.sun.target.position.set(cx, 0, cz); s.sun.position.set(cx + S.x * 34, S.y * 34, cz + S.z * 34);
  const L = W.light; s.scene.environmentIntensity = L.envI * (1 - low * .5); s.hemi.intensity = L.hemiI * (1 - low * .4); s.sun.intensity = L.sunI * (1 - low * .3);
  W.update(C.d); if (rain.o.visible) { rain.o.material.uniforms.t.value = G.t; rain.update(G.t, s.cam, low > .5 ? 0 : 1); if (rnd() < dt * 40) { const x = C.x + rr(-4, 4), d = C.d + rr(-2, 14), h = track.hit(x, d); if (h && low < .3) for (let i = 0; i < 3; i++) fx.emit(x, h.y + .02, -d, rr(-.6, .6), rr(.6, 1.5), rr(-.6, .6), .035, .25, [.85, .92, 1], .6, .5, 9); } if (rnd() < dt * .045) { s.flash = calm ? 0 : .22; snd.noise(120, 2.4, .5, 'lowpass', .5, .5); } }
  else if (rnd() < dt * .35) snd.bird();
  s.flash = damp(s.flash, 0, 7, dt); fx.update(dt, s.h * s.pr); snd.drive(C.v, C.air, C.kind, G.mode === 'play' || G.mode === 'finish');
}
const H = 1 / 120; let acc = 0, last = 0;
function tick(dt) {
  G.t += dt; G.mt += dt; stage.fade = damp(stage.fade, 1, 3.5, dt);
  if (G.mode === 'play' || G.mode === 'title' || G.mode === 'finish') {
    acc += dt; while (acc > H) { acc -= H; const s = G.mode === 'play' && !G.auto ? (inp.key || inp.s) : bot(); if (handle(step(H, s))) break; }
    if (G.mode === 'play') { $('dist').textContent = bn(score()); $('bar').style.transform = `scaleX(${clamp(C.d / total(), 0, 1)})`; if (C.d > track.end) { go('finish'); G.base += Math.floor(C.d); snd.win(); banner(G.world ? 'দারুণ! আবার গ্রিনহাউসে' : 'দারুণ! এবার বৃষ্টির ঝরনা'); } }
    else if (G.mode === 'title' && C.d > track.end) load(1 - G.world, 0);
    if (G.mode === 'finish' && G.mt > 1.0) { stage.fade = Math.max(0, 1 - (G.mt - 1.0) / .7); if (G.mt > 1.7) { const w = 1 - G.world, r = G.round + (w === 0 ? 1 : 0); load(w, r); stage.fade = 0; go('play'); hud(); } }
  }
  if (G.mode === 'crash') { if (G.mt > 1.5) stage.fade = Math.max(0, 1 - (G.mt - 1.5) / .3); if (G.mt > 1.85) { if (G.lives > 0) { mountDriver(); place(C.cp0); camSnap = true; go('play'); } else { gameOver(); stage.fade = .9; } } }
  // the last piece of track reached becomes the checkpoint
  if (G.mode !== 'crash') { const m = track.mods.filter(m => m.start.d <= C.d - 1).pop(); if (m) C.cp0 = C.cp = m.start; else C.cp0 ??= { x: 0, d: 0, y: 0 }; if (C.cp0.d < 0) C.cp0 = C.cp = { x: 0, d: 0, y: 0 }; }
  if (G.mode !== 'over' && G.mode !== 'pause') visual(dt);
}
const total = () => track.end < 1e9 ? (G.len = track.end) : Math.max(G.len || 0, C.d + 200, G.world ? 560 : 780);
function frame(now) { requestAnimationFrame(frame); if (window.__manual) return; const raw = now - last; last = now; const dt = clamp(raw / 1000, .001, .05); if (document.hidden) return; tick(dt); stage.render(); if (raw < 200) stage.adapt(raw); }

// ------------------------------------------------------------ input
function controls() {
  const cv = $('game'), end = () => { inp.touch = null; inp.s = 0; };
  cv.addEventListener('pointerdown', e => { inp.touch = { id: e.pointerId, x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch { } });
  cv.addEventListener('pointermove', e => { const t = inp.touch; if (!t || t.id !== e.pointerId) return; const R = clamp(innerWidth * .17, 45, 110); let d = e.clientX - t.x; if (Math.abs(d) > R) { t.x = e.clientX - Math.sign(d) * R; d = Math.sign(d) * R; } inp.s = d / R; });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, end);
  const keys = {}; const upd = () => { inp.key = ((keys.ArrowRight || keys.KeyD) ? 1 : 0) - ((keys.ArrowLeft || keys.KeyA) ? 1 : 0); };
  addEventListener('keydown', e => { keys[e.code] = 1; upd(); if (e.repeat) return; if (e.code === 'Space' || e.code === 'Enter') { if (document.activeElement?.tagName === 'BUTTON') return; if (G.mode === 'title' || G.mode === 'over') newGame(); else if (G.mode === 'pause') go('play'); e.preventDefault(); } if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code.startsWith('Arrow')) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = 0; upd(); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; upd(); pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
  $('play').onclick = $('again').onclick = newGame; $('resume').onclick = () => { snd.init(); go('play'); }; $('restart').onclick = newGame; $('pauseB').onclick = () => pause(); $('mute').onclick = () => { snd.mute(snd.on); $('mute').classList.toggle('off', !snd.on); $('mute').setAttribute('aria-pressed', String(!snd.on)); };
  document.addEventListener('contextmenu', e => e.preventDefault());
}
function pause(only) { if (G.mode === 'play') { go('pause'); snd.drive(0, false, 'wood', false); } else if (G.mode === 'pause' && !only) go('play'); }

async function boot() {
  try {
    stage = new Stage($('game')); await loadTextures(p => { $('lb').style.transform = `scaleX(${p})`; });
    buildMaterials(); extraMaterials(patch, TEX); buildGeometry();
    track = new Track(stage.scene); trail = new Tracks(stage.scene); fx = new Particles(stage.scene); rain = new Rain(stage.scene); car = buildCar(); stage.scene.add(car.root);
    controls(); load(0, 0); $('best').textContent = G.best ? 'সেরা: ' + bn(G.best) + ' মিটার' : ''; stage.fade = 0; go('title'); $('load').classList.remove('on');
    Object.assign(window, { __g: { G, C, stage, track, tick, load, newGame, step, bot, go, crash, WORLDS, place, setWorld, handle } }); requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('lt').textContent = 'এই ডিভাইসে 3D (WebGL) চালু করা গেল না। অন্য ব্রাউজারে চেষ্টা করো।'; }
}
boot();
