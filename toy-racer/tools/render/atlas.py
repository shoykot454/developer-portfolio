# one sheet of single leaves for the plants that are modelled leaf by leaf: tomato, tomato3, cucumber, basil and a reed blade
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf,distance_transform_edt as edt
C=1024;A=np.zeros((2*C,2*C,4));Hm=np.zeros((2*C,2*C));lit={'tomato':1.32,'tomato3':1.30,'cuke':1.28,'basil':1.12}
def load(n):
    a=np.array(Image.open(f'leaf/{n}.png').resize((C,C),Image.LANCZOS)).astype(float)/255;h=np.array(Image.fromarray(np.array(Image.open(f'leaf/{n}_h.png')).astype('float32')).resize((C,C),Image.LANCZOS)).astype(float)/65535;a[...,:3]=np.clip(a[...,:3]*lit[n],0,1);return a,h
def bleed(a,h):
    i=edt(a[...,3]<.6,return_distances=False,return_indices=True);w=np.clip((a[...,3]-.6)/.3,0,1)[...,None];a[...,:3]=a[...,:3]*w+a[...,:3][i[0],i[1]]*(1-w);w=w[...,0];return a,h*w+h[i[0],i[1]]*(1-w)
for n,x,y in(('tomato',0,0),('tomato3',1,0),('cuke',0,1)):
    a,h=bleed(*load(n));A[y*C:(y+1)*C,x*C:(x+1)*C]=a;Hm[y*C:(y+1)*C,x*C:(x+1)*C]=h
a,h=bleed(*load('basil'));o=(C-752)//2;A[C:,C:C+752]=a[:,o:o+752];Hm[C:,C:C+752]=h[:,o:o+752]
# blade: parallel veins, folded midrib
r=np.random.default_rng(3);w=C-752;x=np.linspace(-1,1,w);t=np.linspace(0,1,C)[:,None]
st=gf(r.standard_normal((C,w)),(90,.8));st/=st.std();s2=gf(r.standard_normal((C,w)),(40,5));s2/=s2.std();ribs=.5+.5*np.cos(x*np.pi*13)[None];mid=np.exp(-(x/.05)**2)[None]
c=np.array([.30,.50,.13])[None,None]*(1+.10*st+.10*s2+.10*(ribs-.5))[...,None];c=c*(1-mid[...,None]*.55)+np.array([.62,.74,.38])*mid[...,None]*.55
tip=np.clip((.10-t)/.10,0,1)[...,None];c=c*(1-tip*.6)+np.array([.62,.50,.24])*tip*.6;ed=np.clip((np.abs(x)-.9)/.1,0,1)[None,:,None];c=c*(1-ed*.3)+np.array([.6,.66,.35])*ed*.3
A[C:,C+752:,:3]=np.clip(c,0,1);A[C:,C+752:,3]=1;Hm[C:,C+752:]=.5+.05*ribs+.02*st-.10*mid
gy,gx=np.gradient(gf(Hm,.6));k=15.;n=np.dstack([-gx*k,gy*k,np.ones_like(gx)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
T='/home/user/developer-portfolio/toy-racer/tex/'
Image.fromarray((np.clip(A,0,1)*255+.5).astype('uint8')).save(T+'leafs.webp',quality=92,method=4,exact=True);Image.fromarray(((n*.5+.5)*255+.5).astype('uint8')).save(T+'leafs_n.webp',quality=90,method=4)
Image.fromarray((np.clip(A,0,1)*255).astype('uint8')).resize((900,900)).save('/tmp/claude-0/s/531772336216/scratchpad/f/atlas.png')
