// Ads the player chooses to watch for a reward. The game carries no ads of its own: the site or app that hosts it sets
//   window.toyAds = { ready: kind => true, show: async kind => true }
// before a run ends. `kind` is 'life' or 'stars'; `show` answers true only when the ad was watched to its end. Without it
// the buttons stay hidden. For trying it out on this computer, open index.html?ads=test : a stand-in counts to three.
const LONGEST = 12e4;
export class Ads {
  constructor() { this.busy = false; if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('ads') === 'test') window.toyAds ??= standIn(); }
  ready(kind) { try { return typeof window.toyAds?.show === 'function' && (window.toyAds.ready?.(kind) ?? true) === true; } catch { return false; } }
  /** True when the reward has been earned. Never throws, and gives up on an ad that never answers. */
  async show(kind) {
    if (this.busy || !this.ready(kind)) return false; this.busy = true; let t;
    try { return await Promise.race([window.toyAds.show(kind), new Promise(r => { t = setTimeout(r, LONGEST, false); })]) === true; } catch { return false; } finally { clearTimeout(t); this.busy = false; }
  }
}
function standIn() {
  return { ready: () => true, show: () => new Promise(done => {
    const o = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button'); o.id = 'testAd'; o.style.cssText = 'position:fixed;inset:0;z-index:99;background:#222;color:#fff;display:flex;flex-direction:column;gap:24px;align-items:center;justify-content:center;pointer-events:auto'; b.textContent = 'Close early'; o.append(p, b); document.body.append(o);
    let n = 3; const end = ok => { clearInterval(i); o.remove(); done(ok); }, say = () => { p.textContent = `Test ad: ${n}`; }, i = setInterval(() => { if (--n) say(); else end(true); }, 1000); say(); b.onclick = () => end(false);
  }) };
}
