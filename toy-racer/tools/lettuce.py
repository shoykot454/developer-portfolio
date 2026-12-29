# Loose-leaf lettuce leaf: broad, round lobes with a soft wavy rim, pale rib, fine vein net, blistered surface.
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N=1024; S=2048; r=np.random.default_rng(4)
y,x=np.mgrid[0:N,0:N].astype(np.float32); u=(x-N/2)/N*2; t=1-y/N  # u -1..1, t 0 stem..1 tip
def fbm(n,o,s):
    f=np.hypot(np.fft.fftfreq(N)[:,None],np.fft.rfftfreq(N)[None])*N; f[0,0]=1; q=np.fft.irfft2(np.fft.rfft2(np.random.default_rng(s).standard_normal((N,N)))*np.where(f>=n,f**-o,0),(N,N)); return (q/q.std()).astype(np.float32)
A=np.arctan2(u,(t-.52)*2); R=np.hypot(u,(t-.52)*2)
rim=.90+.045*np.sin(A*5+.6)+.035*np.sin(A*9+2)+.018*np.sin(A*17+1)+.010*np.sin(A*31+4)
low=np.clip((np.abs(A)-1.75)/1.2,0,1); rim=rim*(1-.55*low**1.3); stem=(np.abs(u)<.15+.10*np.clip(t*3,0,1)**2)&(t<.40); inside=(R<rim)|stem
edge=np.clip((rim-R)/rim,0,1)
im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im); wide=Image.new('L',(S,S),0); dw=ImageDraw.Draw(wide)
def vein(px,py,a,L,w,dep):
    P=[(px,py)]; n=int(L*60)+4; bend=r.uniform(-.5,.5)*.6; 
    for i in range(n):
        a+=bend/n+r.normal()*.035; px+=np.sin(a)*L/n; py-=np.cos(a)*L/n; P.append((px,py)); q=w*(1-.8*i/n)
        d.line([(P[-2][0]*S,P[-2][1]*S),(px*S,py*S)],fill=255,width=max(1,int(q))); 
        if q>3: dw.line([(P[-2][0]*S,P[-2][1]*S),(px*S,py*S)],fill=255,width=int(q*2.4))
        if dep<3 and i>1 and i%max(3,int(n/(9 if dep==0 else 5)))==0:
            for s in((-1,1) if dep==0 else (r.choice([-1,1]),)): vein(px,py,a+s*r.uniform(.55,.95),L*(1-.55*i/n)*(.50 if dep==0 else .42),q*.55,dep+1)
vein(.5,1.0,0,.93,38,0)
V=np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)).resize((N,N),3),np.float32)/255; VW=np.asarray(wide.filter(ImageFilter.GaussianBlur(9)).resize((N,N),3),np.float32)/255
bl=np.clip(fbm(11,1.0,2),-2,2); fine=fbm(60,.6,3); rib=np.exp(-(u/(.085*(1.15-t)+.006))**2)*(t<.95)
H=bl*5.5*(1-.7*VW)+fine*.35-V*3.0-VW*4+rib*9
gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2; n=np.dstack([-gx,gy,np.ones_like(H)*1.5]); n/=np.linalg.norm(n,axis=2,keepdims=True)
deep=np.array([72,138,26],np.float32); lite=np.array([150,205,52],np.float32); pale=np.array([206,228,150],np.float32)
k=np.clip(.30+.62*np.exp(-edge/.16)+.13*bl*.5+.05*fine+.12*t,0,1)[...,None]; c=deep+(lite-deep)*k; c=c+(pale-c)*np.clip(V*.42+rib*.75+np.clip(.30-t,0,.3)*2.6,0,.95)[...,None]; c*=(1+.03*fbm(3,1.3,8))[...,None]
al=Image.fromarray((inside*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
O=ROOT+'tex/'; Image.merge('RGBA',[Image.fromarray(q) for q in np.clip(c,0,255).astype(np.uint8).transpose(2,0,1)]+[al]).save(O+'lettuce.webp',quality=90,method=6,exact=True); Image.fromarray(((n*.5+.5)*255).round().astype(np.uint8)).save(O+'lettuce_n.webp',quality=90,method=6)
