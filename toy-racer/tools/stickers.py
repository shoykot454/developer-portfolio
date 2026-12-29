# Cuts out what tools/stickers.cjs photographed, gives each a white paper edge and puts all 24 on one sheet (6 x 4).
import sys, glob
from PIL import Image, ImageFilter, ImageChops
C, P = 256, 22; sheet = Image.new('RGBA', (C * 6, C * 4), (255, 255, 255, 0))
for i, f in enumerate(sorted(glob.glob(sys.argv[1] + '/*.png'))):
    im = Image.open(f).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox()); k = (C * 2 - P * 4) / max(im.size); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    q = Image.new('RGBA', (C * 2, C * 2)); q.paste(im, ((C * 2 - im.width) // 2, (C * 2 - im.height) // 2)); a = q.getchannel('A'); edge = a.filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, max(0, (v - 12) * 14)))
    s = Image.new('RGBA', q.size, (255, 255, 255, 0)); s.putalpha(edge); s = Image.alpha_composite(s, q); sheet.paste(s.resize((C, C), Image.LANCZOS), (i % 6 * C, i // 6 * C))
sheet.save('tex/stickers.webp', quality=88, alpha_quality=90, method=6)
