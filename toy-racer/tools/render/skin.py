# albedo+alpha, height maps of single leaves (base at bottom centre)
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf
R=np.random.default_rng(5); N=1024
def noise(s,n=N):
    a=gf(R.standard_normal((n,n)),s,mode='wrap'); return a/a.std()
def poly(pts,ss=2):
    im=Image.new('L',(N*ss,N*ss));ImageDraw.Draw(im).polygon([((x+.5)*N*ss,(1-y)*N*ss) for x,y in pts],fill=255);return np.array(im.resize((N,N),Image.LANCZOS))/255.
def lines(L):
    im=Image.new('L',(N,N));d=ImageDraw.Draw(im)
    for pts,w in L:d.line([((x+.5)*N,(1-y)*N) for x,y in pts],fill=255,width=max(1,int(w)))
    return np.array(im)>127
def bez(a,b,c,n=24):
    t=np.linspace(0,1,n)[:,None];a,b,c=map(np.array,(a,b,c));return [tuple(p) for p in (1-t)**2*a+2*t*(1-t)*b+t*t*c]
def finish(name,mask,main,sec,cell,base,vein,edge,puff=1.,mott=.12,gloss=0):
    dm=edt(~lines(main));ds=edt(~lines(sec))if sec else dm*0+99
    P=R.random((cell,2))*N;g=np.ones((N,N),bool);from scipy.spatial import cKDTree
    yy,xx=np.mgrid[0:N,0:N];d,_=cKDTree(P).query(np.c_[yy.ravel()+noise(6).ravel()*3,xx.ravel()+noise(6).ravel()*3],k=2);cr=(d[:,1]-d[:,0]).reshape(N,N)
    vm=np.exp(-(dm/3.2)**2);vs=np.exp(-(ds/2.2)**2);vt=np.exp(-(cr/2.6)**2)
    h=puff*(1-np.exp(-np.minimum(dm,ds)/26))*1.+.16*(1-np.exp(-cr/9))-.35*np.exp(-(dm/9)**2)-.22*np.exp(-(ds/6)**2)
    m=1+mott*noise(40)+mott*.6*noise(9)+.05*noise(2)
    c=np.array(base)[None,None]*m[...,None]; em=np.clip(1-edt(mask>.5)/70,0,1)[...,None]
    c=c*(1-em*.35)+np.array(edge)*em*.35; c*= (.80+.28*np.clip(h,0,1))[...,None]
    v=np.clip(vm*.85+gf(vs,1.1)*.5+vt*.14,0,1)[...,None];c=c*(1-v)+np.array(vein)*v
    # a few natural blemishes
    sp=(noise(5)>3.0);c[sp]=c[sp]*.6+np.array([.35,.28,.1])*.4
    a=mask; Image.fromarray((np.dstack([np.clip(c,0,1)*255,a*255])).astype('uint8')).save(f'leaf/{name}.png')
    h=gf(h,1.2);h=(h-h.min())/(h.max()-h.min());Image.fromarray((h*65535).astype('uint16')).save(f'leaf/{name}_h.png')
def side(w,n,teeth,depth,jit,seed,double=.3):
    global SH;SH=[]
    r=np.random.default_rng(seed);T=np.linspace(0,1,n);ph=r.random()*6;o=[]
    for t in T:
        k=(t*teeth+ph)%1; saw=(k**1.15)*(1-k)**(.75 if depth>.3 else .4)*(2.55 if depth>.3 else 1.75); k2=1-np.sin(np.pi*((t*teeth*3.1+ph)%1))
        SH.append(t+.055*depth*2.2*saw*np.sin(np.pi*min(1,t*1.05))**.5)
        o.append(w(t)*(1-depth*(1-saw)-depth*double*k2)*(1+jit*np.sin(t*17+ph*3)))
    return np.minimum(SH,1),o
def pinnate(name,w,teeth,depth,nsec,base,vein,edge,cell=700,puff=1,ang=.55,seed=1,top=.985,**k):
    Tl,l=side(w,900,teeth,depth,.03,seed);Tr,r=side(w,900,teeth,depth,.03,seed+9)
    pts=[(-x,.01+t*(top-.01)) for t,x in zip(Tl,l)]+[(x,.01+t*(top-.01)) for t,x in list(zip(Tr,r))[::-1]]
    main=[(bez((0,0),(.012,.5),(0,.985)),3)];sec=[]
    for i in range(nsec):
        for s in(-1,1):
            t=(i+.6+.25*(s>0))/(nsec+.7)*.9;W=w(min(1,t+.1))*1.0;e=(s*W*.97,min(.98,t+W*ang));sec.append((bez((0,t),(s*W*.55,t+W*ang*.32),e),2))
            for q in(.35,.6,.8):
                b=bez((0,t),(s*W*.55,t+W*ang*.32),e)[int(q*23)];sec.append((bez(b,(b[0]+s*.02,b[1]+.03),(b[0]+s*W*.18,b[1]+W*.42*(1-q*.4))),1));sec.append((bez(b,(b[0]+s*.03,b[1]-.004),(b[0]+s*W*.26,b[1]-W*.10)),1))
    finish(name,poly(pts),main,sec,cell,base,vein,edge,puff,**k)
p=lambda a,b,W:(lambda t:W*(t**a*(1-t)**b)/((a/(a+b))**a*(b/(a+b))**b)+.004)
G=np.array

pinnate('skin',lambda t:.6,1,.0,8,[.36,.58,.12],[.62,.76,.34],[.38,.6,.14],puff=1.5,seed=6,cell=900,ang=.45)
im=np.array(Image.open('leaf/skin.png').convert('RGB'));Image.fromarray(im).save('full/skin.png')
h=np.array(Image.open('leaf/skin_h.png')).astype(float)/65535;gy,gx=np.gradient(gf(h,1.2));n=np.dstack([-gx*22,gy*22,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray((n*127+128).astype('uint8')).save('full/skin_n.png')
