# Crumbly garden soil, tileable: thousands of rounded clods splatted into a height map, then colour + normal from it.
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
import numpy as np
from PIL import Image, ImageFilter
N=2048; r=np.random.default_rng(7); H=np.zeros((N,N),np.float32); T=np.zeros((N,N,2),np.float32)
def fbm(n,o,s):
    a=np.zeros((N,N),np.float32); q=np.random.default_rng(s)
    fy=np.fft.fftfreq(N)[:,None]*N; fx=np.fft.rfftfreq(N)[None]*N; f=np.hypot(fy,fx); f[0,0]=1
    S=np.fft.rfft2(q.standard_normal((N,N)))*np.where((f>=n),f**-o,0); a=np.fft.irfft2(S,(N,N)); return (a/a.std()).astype(np.float32)
base=fbm(2,1.6,1); H+=base*4
for cnt,lo,hi in [(60000,2.5,5),(26000,4,9),(9000,8,16),(1700,14,26),(160,24,40)]:
    for _ in range(cnt):
        R=lo+(hi-lo)*r.random()**1.8; cx,cy=r.random(2)*N; m=int(R*1.5)+2; ix=np.arange(int(cx)-m,int(cx)+m+1); iy=np.arange(int(cy)-m,int(cy)+m+1)
        x=(ix-cx)[None]; y=(iy-cy)[:,None]; a=r.random()*3.14; c,s=np.cos(a),np.sin(a); u=(x*c+y*s)/R; v=(-x*s+y*c)/(R*(.62+.38*r.random()))
        t=np.arctan2(v,u); p=r.random(3)*6.3; d=np.hypot(u,v)*(1+.10*np.sin(2*t+p[0])+.06*np.sin(3*t+p[1])+.05*np.sin(9*t+p[2]))
        k=np.clip(1-d**2,0,None)**.6; I=np.ix_(iy%N,ix%N); h0=base[int(cy)%N,int(cx)%N]*4+R*.30*(r.random()-.15); z=np.where(k>0,h0+k*R*.72,-1e3)
        w=z>H[I]; H[I]=np.where(w,z,H[I]); tt=T[I]; tt[w]=(r.normal(),r.random()); T[I]=tt
fine=fbm(90,.55,3); H+=fine*.9+fbm(260,.2,4)*.4
gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2; gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2; k=.75
n=np.dstack([-gx*k,gy*k,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2,keepdims=True); Image.fromarray(((n*.5+.5)*255).round().astype(np.uint8)).save(ROOT+'tex/soil_n.webp',quality=90,method=6)
def blur(a,s):
    f=np.fft.fftfreq(N)[:,None]**2+np.fft.rfftfreq(N)[None]**2; return np.fft.irfft2(np.fft.rfft2(a)*np.exp(-2*np.pi**2*s*s*f),(N,N))
occ=np.clip((H-blur(H,5))/7,-1,1)*.45+np.clip((H-blur(H,22))/20,-1,1)*.55; ao=np.clip(.74+.40*occ,.30,1.10)
col=np.array([112,74,52],np.float32)*(1+.05*T[...,:1]+.10*blur(fbm(3,1.2,9),2)[...,None]+.09*fine[...,None])*ao[...,None]
dry=(T[...,1]>.975)[...,None]; col=np.where(dry,col*np.array([1.32,1.28,1.2]),col); col*= (1+np.dstack([T[...,0]*.02,T[...,0]*0,-T[...,0]*.03]))
for _ in range(700): # straw and root bits
    x,y=r.random(2)*N; a=r.random()*6.3; L=r.integers(8,34); b=r.random()*.03-.015
    for i in range(L):
        a+=b; x+=np.cos(a); y+=np.sin(a); c=np.array([176,142,92])*(.7+.3*r.random()); col[int(y)%N,int(x)%N]=c; col[int(y+1)%N,int(x)%N]=c*.6
Image.fromarray(np.clip(col,0,255).astype(np.uint8)).save(ROOT+'tex/soil.webp',quality=86,method=6)
