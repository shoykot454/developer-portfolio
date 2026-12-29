"""Grain for painted models: ten grey tiles that repeat. Left column: how light the surface is, right column: how high.
   Writes tex/surf.webp (512 px a tile), tex/s/surf.webp (256 px) and the beach's sand. Run from the toy-racer folder."""
import numpy as np
from PIL import Image
N = 512; R = np.random.default_rng(4)
yy, xx = np.mgrid[0:N, 0:N] / N
def noise(fx, fy=None, oct=4, gain=.5):  # noise that repeats at the edges; fx, fy: waves along x and y
    fy = fy or fx; out = np.zeros((N, N)); a = 1
    for _ in range(oct):
        g = R.random((int(fy), int(fx))); X = xx * fx; Y = yy * fy; i = X.astype(int); j = Y.astype(int); u = X - i; v = Y - j; u = u*u*(3-2*u); v = v*v*(3-2*v); a00 = g[j % int(fy), i % int(fx)]; a10 = g[j % int(fy), (i+1) % int(fx)]; a01 = g[(j+1) % int(fy), i % int(fx)]; a11 = g[(j+1) % int(fy), (i+1) % int(fx)]
        out += a * ((a00*(1-u)+a10*u)*(1-v) + (a01*(1-u)+a11*u)*v); a *= gain; fx = min(fx*2, 256); fy = min(fy*2, 256)
    out -= out.min(); return out / out.max()
def norm(h): h = h - h.min(); return h / h.max()
def strands(n, length, tilt, w):  # straw: short strokes lying over each other
    h = np.zeros((N, N)); c = np.zeros((N, N))
    for k in range(n):
        x, y = R.random(2) * N; a = np.pi/2 + R.normal(0, tilt); L = int(length * R.uniform(.5, 1.2)); t = np.arange(-L//2, L//2); z = k / n; b = R.uniform(.35, 1)
        for o in range(-w, w+1):
            px = (x + np.cos(a)*t + o*np.sin(a)).astype(int) % N; py = (y + np.sin(a)*t).astype(int) % N; h[py, px] = z*.55 + .45*(1-(o/(w+.6))**2); c[py, px] = b*(1-.35*(o/(w+.6))**2)
    return c, h
def pits(n, lo, hi):
    h = np.ones((N, N))
    for _ in range(n):
        x, y = R.random(2); r = R.uniform(lo, hi); dx = np.abs(xx-x); dx = np.minimum(dx, 1-dx); dy = np.abs(yy-y); dy = np.minimum(dy, 1-dy); h = np.minimum(h, np.clip((dx*dx+dy*dy)/(r*r), 0, 1)**.6)
    return h
def pic(name, ch=0): im = np.asarray(Image.open(f'tex/{name}.webp').convert('RGB').resize((N, N), Image.LANCZOS), float) / 255; return im
def flat(a, b=40):  # takes out the large light and dark areas, so that the repeat does not show
    from PIL import ImageFilter
    t = np.tile(a, (3, 3)); m = np.asarray(Image.fromarray((t*255).astype('uint8')).filter(ImageFilter.GaussianBlur(b)), float)[N:2*N, N:2*N] / 255; return np.clip(.5 + (a-m)*1.6, 0, 1)
grey = lambda a: a @ [.3, .6, .1]
T = []
smear = noise(3, 5, 5, .6); T.append((.5 + (smear-.5)*.35 - (noise(90, 90, 2) > .82)*.10, .5 + (noise(5, 5, 3)-.5)*.5))                    # 0 enamel, plastic: fingermarks, dust
w = grey(pic('wood')); T.append((flat(w), flat(w, 12)*.6 + noise(200, 6, 2)*.4))                                                         # 1 wood
t = grey(pic('terracotta')); T.append((flat(t, 50)*.7 + noise(4, 4, 4)*.3, noise(60, 60, 3)*.6 + noise(9, 9, 3)*.4))                     # 2 clay
c, h = strands(5200, 90, .28, 2); T.append((c*.85 + .05, h))                                                                            # 3 straw
u = np.sin(xx*2*np.pi*64); v = np.sin(yy*2*np.pi*64); over = ((np.floor(xx*64) + np.floor(yy*64)) % 2); warp = np.abs(np.sin(xx*np.pi*64))**.6; weft = np.abs(np.sin(yy*np.pi*64))**.6; cl = np.where(over > 0, warp*(.55+.45*weft), weft*(.55+.45*warp)); T.append((.30 + cl*.32 + (noise(5, 7, 5)-.5)*.30, cl*.55 + noise(4, 3, 3)*.45))  # 4 cloth
g = noise(256, 256, 1); T.append((.34 + noise(6, 6, 6, .7)*.22 + (g > .90)*.25 - (g < .07)*.22, noise(120, 120, 2)*.6 + noise(10, 10, 4)*.4))     # 5 sand
f = noise(110, 3, 3, .6); T.append((.22 + f*.56, f*.7 + noise(34, 2, 2)*.3))                                                          # 6 upright fibres
br = noise(3, 220, 2, .6); T.append((.38 + br*.24, br))                                                                                 # 7 brushed metal
p = pits(900, .004, .022); T.append((.25 + p*.35*noise(8, 8, 4) + p*.18, p*.8 + noise(40, 40, 2)*.2))                                     # 8 crumb
sp = noise(70, 70, 2); T.append((.5 - np.clip((sp-.66)*5, 0, 1)*.34 + (noise(5, 5, 3)-.5)*.12, pits(700, .002, .007)*.5 + .3))             # 9 speckled shell
sheet = np.concatenate([np.concatenate([np.clip(a - a.mean() + .5, 0, 1), norm(b)], 1) for a, b in T], 0)
im = Image.fromarray((sheet*255).astype('uint8')).convert('RGB'); im.save('tex/surf.webp', quality=80); im.resize((512, 256*len(T)), Image.LANCZOS).save('tex/s/surf.webp', quality=82)
# sand: wind ripples, grains and small dents, as a colour and a matching bump picture
def sand(size, out):
    global N, xx, yy; N = 1024; yy, xx = np.mgrid[0:N, 0:N] / N
    warp = (noise(4, 4, 3)-.5)*.16; rip = .5 + .5*np.sin((yy*17 + warp*17)*2*np.pi); rip = rip**1.6 * (.35 + .65*noise(5, 5, 3)); g = R.random((N, N)); H = rip*.55 + noise(28, 28, 5, .65)*.38 + g*.07; L = .82 + (H-H.mean())*.30 + (g-.5)*.10 + (noise(3, 3, 3)-.5)*.10; dark = R.random((N, N)) > .985; L = np.where(dark, L*.62, L)
    rgb = np.stack([L*.93, L*.80*(1-.02*g), L*.60], -1); dx = (np.roll(H, -1, 1)-np.roll(H, 1, 1))*7; dy = (np.roll(H, -1, 0)-np.roll(H, 1, 0))*7; n = np.stack([-dx, dy, np.ones_like(dx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    for s, d in ((1024, 'tex'), (512, 'tex/s')):
        Image.fromarray((np.clip(rgb, 0, 1)*255).astype('uint8')).resize((s, s), Image.LANCZOS).save(f'{d}/sand.webp', quality=84); Image.fromarray(((n*.5+.5)*255).astype('uint8')).resize((s, s), Image.LANCZOS).save(f'{d}/sand_n.webp', quality=86)
sand(1024, 'sand')
