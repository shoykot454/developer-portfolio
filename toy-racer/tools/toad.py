# Toad modelled as smooth-blended volumes, meshed at two densities. Forward is -z, unit = half the body width.
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
import numpy as np, base64, json
from skimage.measure import marching_cubes
rg=np.random.default_rng(5)
def rot(ax,a):
    c,s=np.cos(a),np.sin(a); return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def ell(p,c,r,R=None):
    q=p-np.array(c); q=q if R is None else q@R; r=np.array(r); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1); return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb):
    a,b=np.array(a,float),np.array(b,float); ba=b-a; h=np.clip(((p-a)@ba)/(ba@ba),0,1); return np.linalg.norm(p-a-h[...,None]*ba,axis=-1)-(ra+(rb-ra)*h)
def sm(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*h*k/6
def mir(p): q=p.copy(); q[...,0]=np.abs(q[...,0]); return q
def body(p):
    m=mir(p); d=ell(p,(0,.60,.34),(.76,.50,.86),rot('x',.30)); d=sm(d,ell(p,(0,.42,.20),(.74,.38,.86)),.3); d=sm(d,ell(p,(0,.78,-.34),(.64,.48,.56),rot('x',.25)),.35)
    d=sm(d,ell(p,(0,1.02,-.82),(.56,.27,.50),rot('x',.14)),.24); d=sm(d,ell(p,(0,.94,-1.14),(.36,.20,.24)),.22); d=sm(d,ell(p,(0,.78,-.88),(.44,.24,.38)),.22) # head, snout, throat
    d=sm(d,ell(m,(.36,1.20,-.86),(.19,.16,.23)),.13); d=sm(d,ell(m,(.44,1.13,-.36),(.13,.11,.30),rot('y',.18)),.10) # brow, gland behind the eye
    d=sm(d,cap(m,(.16,1.02,.05),(.22,.62,1.00),.10,.05),.18); d=sm(d,ell(p,(0,.34,1.10),(.22,.16,.20)),.25)
    d=sm(d,ell(m,(.52,.50,.60),(.30,.30,.34)),.22); d=sm(d,ell(m,(.50,.66,-.42),(.24,.26,.24)),.2) # hip and shoulder
    mouth=.965-.10*(m[...,0]/.5)**2; g=np.exp(-((p[...,1]-mouth)/.022)**2)*np.clip((-p[...,2]-.62)/.12,0,1); return d+g*.035-.0
def thigh(p): return sm(cap(p,(0,0,0),(0,0,.74),.27,.17),ell(p,(0,.05,.30),(.25,.27,.42)),.15)
def shank(p): return sm(cap(p,(0,0,0),(0,0,.76),.17,.085),ell(p,(0,.02,.24),(.165,.175,.30)),.12)
def toes(p,n,sp,L,z0,r,k): # fan of toes lying on the ground, along +z
    d=None
    for i in range(n):
        a=(i-(n-1)/2)*sp+.04; l=L*(1-.30*abs((i-(n-1)*.55)/((n-1)/2))**1.4); q=(np.sin(a)*l,-.012,z0+np.cos(a)*l); t=np.minimum(cap(p,(np.sin(a)*.03,.0,z0),q,r*1.25,r*.8),np.linalg.norm((p-np.array(q))*np.array([1,1.25,1]),axis=-1)-r*1.18); t=sm(t,np.linalg.norm(p-np.array([np.sin(a)*l*.55,.004,z0+np.cos(a)*l*.55]),axis=-1)-r*1.28,.02); d=t if d is None else sm(d,t,k)
    return d
def foot(p):
    d=cap(p,(0,.02,0),(0,.0,.36),.095,.085); d=sm(d,toes(p,5,.27,.50,.34,.036,.05),.07)
    web=np.maximum(np.maximum(np.abs(p[...,1]+.012)-.012,np.hypot(p[...,0],p[...,2]-.34)-.30),-(p[...,2]-.30)); web=np.maximum(web,np.abs(np.arctan2(p[...,0],np.maximum(p[...,2]-.30,1e-3)))*.3-.17); return sm(d,web,.03)
def arm(p): return sm(cap(p,(0,0,0),(0,0,.42),.165,.115),ell(p,(0,.02,.16),(.16,.17,.22)),.1)
def hand(p): return sm(cap(p,(0,0,0),(0,0,.46),.125,.085),toes(p,4,.44,.27,.45,.036,.05),.08)
parts=dict(body=(body,[-1.05,-.05,-1.5],[1.05,1.55,1.5]),thigh=(thigh,[-.4,-.4,-.4],[.4,.45,1.05]),shank=(shank,[-.3,-.3,-.3],[.3,.3,1.0]),foot=(foot,[-.62,-.2,-.2],[.62,.2,.98]),arm=(arm,[-.3,-.3,-.3],[.3,.3,.65]),hand=(hand,[-.4,-.25,-.25],[.4,.25,.85]))
out={}
def grad(f,v,e=.004): return np.stack([f(v+np.eye(3)[i]*e)-f(v-np.eye(3)[i]*e) for i in range(3)],-1)
# warts: scattered on the body and the upper legs
W={}
for name,n in (('body',330),('thigh',46),('shank',34),('arm',18)):
    f,lo,hi=parts[name]; pts=[]
    while len(pts)<n:
        v=rg.uniform(lo,hi,(4000,3)); d=f(v); v=v[np.abs(d)<.05]
        for q in v[:60]:
            g=grad(f,q[None])[0]; g/=np.linalg.norm(g)
            if name=='body' and (g[1]<-.05 or (q[2]<-.95 and rg.random()<.8) or q[1]<.35): continue
            if name!='body' and g[1]<-.3: continue
            r=rg.uniform(.022,.05)*(1.5 if rg.random()<.14 else 1)
            if all(np.linalg.norm(q-a[0])>(r+a[1])*1.05 for a in pts): pts.append((q-g*f(q[None])[0],r))
            if len(pts)>=n: break
    W[name]=pts
def vn(v,s,seed):
    q=np.random.default_rng(seed); K=q.normal(size=(24,3))*s; P=q.uniform(0,6.28,24); return np.cos(v@K.T+P).sum(1)/np.sqrt(12)
for lod,h0 in (('hi',.030),('lo',.062)):
    out[lod]={}
    for name,(f,lo,hi) in parts.items():
        h=h0*(.62 if name in('foot','hand') else .85 if name!='body' else 1); 
        if lod=='lo' and name in('foot','hand'): h=.036
        lo_,hi_=np.array(lo),np.array(hi); ax=[np.arange(lo_[i],hi_[i]+h,h) for i in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); V=f(G); v,t,_,_=marching_cubes(V,0,spacing=(h,)*3); v=v+lo_
        for _ in range(3): g=grad(f,v); v-=g/np.maximum((g**2).sum(1,keepdims=True),1e-9)**.5*f(v)[:,None]*.8
        # drop needle triangles by welding close vertices
        key=np.round(v/(h*.45)).astype(int); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); v=v[ix]; t=inv.reshape(-1)[t]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
        n=grad(f,v); n/=np.linalg.norm(n,axis=1,keepdims=True); wart=np.zeros(len(v))
        for q,r in W.get(name,[]):
            k=np.clip(1-(np.linalg.norm(v-q,axis=1)/(r*1.25))**2,0,1); wart=np.maximum(wart,k); v=v+n*(k**1.0*r*.62)[:,None]
        # vertex colour: olive-brown back, dark blotches, pale line down the spine, cream belly, barred legs
        up=n[:,1]; b=vn(v,3.4,3)+.45*vn(v,8,4); base=np.array([.50,.41,.25]); c=np.tile(base,(len(v),1)); blot=1/(1+np.exp(-(b-.95)*5)); c=c*(1-.44*blot[:,None]); c*=1+.10*vn(v,14,8)[:,None]
        if name=='body':
            bl=1/(1+np.exp((up+.10+.25*np.clip((.55-v[:,1])/.4,-1,1)*-1)*8)); cream=np.array([.86,.78,.60])*(1-.35*(vn(v,12,9)>1.1))[:,None]; c=c*(1-bl[:,None])+cream*bl[:,None]
            sp=np.exp(-(v[:,0]/.035)**2)*(up>.2)*np.clip((v[:,2]+1.05)/.2,0,1); c+=sp[:,None]*np.array([.22,.19,.11]); m=.965-.10*(np.abs(v[:,0])/.5)**2; g=np.exp(-((v[:,1]-m)/.02)**2)*np.clip((-v[:,2]-.62)/.12,0,1); c*=(1-.8*g)[:,None]
            for s in(-1,1):
                c*=(1-.92*np.exp(-(np.linalg.norm((v-np.array([s*.135,1.075,-1.315]))*np.array([1,1,.6]),axis=1)/.035)**2))[:,None]; e=np.linalg.norm(v-np.array([s*.44,1.215,-.90]),axis=1); c*=(1-.55*np.exp(-((e-.17)/.03)**2))[:,None]
                st=np.exp(-(np.abs(v[:,1]-(1.10-.35*np.abs(v[:,2]+.75)))/.05)**2)*(np.abs(v[:,0])>.40)*(v[:,2]>-.75)*(v[:,2]<-.1); c*=(1-.25*st)[:,None]
        else:
            bar=.5+.5*np.cos(v[:,2]*(15 if name!='foot' else 10)+1+.8*vn(v,4,12)); 
            if name not in('foot','hand'): c*=(1-.42*np.clip(bar*1.6-.7,0,1)*(up>-.4))[:,None]
            und=np.clip(-up*1.3-.2,0,1)[:,None]; c=c*(1-und)+np.array([.80,.70,.52])*und
            if name in('foot','hand'): c=c*.8+np.array([.62,.48,.30])*.2
        c=c*(1+.42*wart[:,None])+wart[:,None]*np.array([.14,.05,.01]); c*=np.clip(.72+.28*(v[:,1]-v[:,1].min())/(np.ptp(v[:,1])*.4),.72,1)[:,None]
        a=v[t]; fn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); nn=n[t].mean(1); fl=(fn*nn).sum(1)<0; t[fl]=t[fl][:,::-1]
        P=np.round(v*12000).astype('<i2').tobytes(); C=(np.clip(c,0,1)*255).astype(np.uint8).tobytes(); T=t.astype('<u2').tobytes(); assert len(v)<65536 and np.abs(v).max()<2.7
        out[lod][name]=[base64.b64encode(x).decode() for x in(P,C,T)]; print(lod,name,len(v),len(t))
open(ROOT+'js/toad-mesh.js','w').write('// Made from blended volumes: positions (int16 / 12000), vertex colours and triangles of each body part, at two densities.\nexport default '+json.dumps(out)+';\n')
# skin: tileable pores and small warts, neutral colour because the pattern is in the vertex colours
from PIL import Image
N=512; H=np.zeros((N,N)); r=np.random.default_rng(2)
for cnt,lo,hi in((2600,2,5),(420,5,10),(60,10,17)):
    for _ in range(cnt):
        R=r.uniform(lo,hi); cx,cy=r.uniform(0,N,2); m=int(R)+2; ix=np.arange(int(cx)-m,int(cx)+m+1); iy=np.arange(int(cy)-m,int(cy)+m+1); d=np.hypot((ix-cx)[None],(iy-cy)[:,None])/R; I=np.ix_(iy%N,ix%N); H[I]=np.maximum(H[I],np.clip(1-d*d,0,None)**.8*R*.55)
f=np.hypot(np.fft.fftfreq(N)[:,None],np.fft.rfftfreq(N)[None])*N; f[0,0]=1; q=np.fft.irfft2(np.fft.rfft2(r.standard_normal((N,N)))*np.where(f>40,f**-.4,0),(N,N)); H+=q/q.std()*.35
gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2; n=np.dstack([-gx,gy,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2,keepdims=True); Image.fromarray(((n*.5+.5)*255).round().astype(np.uint8)).save(ROOT+'tex/toad_n.webp',quality=92,method=6)
g=np.clip(.70+.07*(H-H.mean())/H.std()+.04*q/q.std(),.35,1); Image.fromarray((np.dstack([g,g*.985,g*.94])*255).astype(np.uint8)).save(ROOT+'tex/toad.webp',quality=90,method=6)
