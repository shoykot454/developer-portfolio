// Dressing up the cars: body colour, wheel rims, turbo flame and horn. All are bought with stars and fit every car.
import { THREE } from './core.js';
import { paintMap } from './car.js';
export const STYLE = {
  paint: ['Colour', [['Original', 0, null], ['Red', 40, 0xc8101c], ['Green', 40, 0x0a8a3c], ['Yellow', 50, 0xf2ac00], ['Orange', 50, 0xf05a00], ['Purple', 60, 0x6a1fc0], ['Pink', 60, 0xf0489a], ['Black', 90, 0x17181c]]],
  rim: ['Wheels', [['Chrome', 0, 0xe8edf0], ['Gold', 50, 0xffb830], ['Red', 40, 0xe01420], ['Blue', 40, 0x1f6cff], ['Green glow', 80, 0x20e060, 1], ['Pink glow', 80, 0xff3aa8, 1]]],
  flame: ['Flame', [['Blue', 0, 0x4d9dff, [.35, .85, 2.6], [.10, .22, 1.7]], ['Fire', 40, 0xff7a10, [2.8, 1.0, .18], [1.9, .22, .03]], ['Green', 50, 0x2fe070, [.4, 2.5, .6], [.04, 1.3, .22]], ['Purple', 50, 0xb04dff, [1.7, .5, 2.8], [.8, .08, 1.7]], ['Gold', 70, 0xffd23a, [2.8, 1.9, .35], [2.2, .9, .05]]]],
  horn: ['Horn', [['Beep', 0], ['Bicycle bell', 30], ['Duck', 40], ['Truck', 60], ['Melody', 90]]],
};
export const chosen = store => Object.fromEntries(Object.keys(STYLE).map(k => [k, Math.min(store.get('s_' + k), STYLE[k][1].length - 1)]));
export const owns = (store, k, i) => !i || !!(store.get('o_' + k) >> i & 1);
export const own = (store, k, i) => store.set('o_' + k, store.get('o_' + k) | 1 << i);
/** Puts a set of choices on a car and on the flames. */
export function dress(car, fire, s) {
  const c = STYLE.paint[1][s.paint][2], m = car.mats; if (car.worn !== s.paint) { car.worn = s.paint; if (car.kind === 'buggy') { m.body.map?.dispose(); m.body.map = paintMap(c === null ? undefined : '#' + c.toString(16).padStart(6, '0')); m.body.needsUpdate = true; } else for (const q of m.main) { q.userData.was ??= q.color.getHex(); q.color.setHex(c ?? q.userData.was); } }
  const [, , rc, glow] = STYLE.rim[1][s.rim]; m.rim.color.setHex(rc); m.rim.metalness = s.rim > 1 ? .35 : 1; m.rim.roughness = s.rim > 1 ? .28 : .16; m.rim.emissive.setHex(glow ? rc : 0); m.rim.emissiveIntensity = glow ? 1.5 : 0;
  const f = STYLE.flame[1][s.flame], u = fire.material.uniforms; u.fa.value.set(...f[3]); u.fb.value.set(...f[4]); return new THREE.Color(f[2]).toArray();
}
