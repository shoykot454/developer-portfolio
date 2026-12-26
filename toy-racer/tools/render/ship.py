import os;from PIL import Image
from concurrent.futures import ThreadPoolExecutor as P
T='/home/user/developer-portfolio/toy-racer/tex/'
def go(k):
    miss=0
    for s in('','_n','_r'):
        f=f'full/{k}{s}.png'
        if not os.path.exists(f):f=f'out/{k}{s}.png';miss=1
        if not os.path.exists(f):continue
        d=T+k+s+'.webp'
        if os.path.exists(d) and os.path.getmtime(d)>os.path.getmtime(f):continue
        im=Image.open(f);im.save(d,quality=90 if s=='' else 86,method=4,exact=False)
    return k
with P(4) as p:print(list(p.map(go,['wood','stone','terracotta','rust','paving','day','storm','tomleaf','heart','seedling','reeds','cup','dill','clover','pebbles','soil','moss','herb','backdrop','skin'])))
