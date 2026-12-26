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
pinnate('tomato',p(.55,.95,.33),6.2,.42,7,[.17,.33,.07],[.42,.52,.22],[.30,.42,.08],seed=3)
pinnate('tomato2',p(.6,.85,.30),5.1,.5,6,[.15,.30,.06],[.38,.48,.2],[.28,.40,.08],seed=8)
pinnate('basil',p(.62,.78,.33),9,.05,6,[.27,.47,.09],[.50,.64,.26],[.36,.54,.12],puff=1.4,seed=4,cell=350,double=0) if False else pinnate('basil',p(.62,.78,.33),9,.05,6,[.27,.47,.09],[.50,.64,.26],[.36,.54,.12],puff=1.4,seed=4,cell=350)
pinnate('round',p(.7,.5,.36),1,.0,5,[.33,.55,.12],[.55,.70,.30],[.40,.6,.15],puff=.7,seed=6,cell=250)
pinnate('herb',p(.7,.7,.27),13,.16,6,[.20,.36,.10],[.40,.52,.24],[.28,.42,.12],puff=1.5,seed=7,cell=500)
pinnate('parsley',p(.9,.55,.40),3.1,.62,4,[.21,.40,.09],[.36,.52,.18],[.30,.48,.12],puff=.8,seed=12,cell=400,mott=.08)
# clover leaflet: obovate with pale chevron
pinnate('clover',lambda t:.36*(np.sin(np.pi*t**1.45))**.55+.004,22,.03,8,[.15,.34,.08],[.30,.46,.18],[.22,.42,.12],puff=.8,seed=5,cell=300,ang=.55)
im=np.array(Image.open('leaf/clover.png')).astype(float);yy,xx=np.mgrid[0:N,0:N];q=np.exp(-(((1-yy/N)-.50+.7*abs(xx/N-.5))/.05)**2)[...,None];im[...,:3]=im[...,:3]*(1-.35*q)+G([165,195,140])*.35*q;Image.fromarray(im.astype('uint8')).save('leaf/clover.png')
# cucumber: palmate
r=np.random.default_rng(2);A=np.linspace(-np.pi*.93,np.pi*.93,1600);pts=[]
lob=[(0,.67,.62),(.98,.52,.58),(-.98,.52,.58),(1.95,.44,.60),(-1.95,.44,.60),(2.65,.35,.5),(-2.65,.35,.5)]
def rad(a):
    v=max(L*max(0,1-abs((a-c)/w)**1.6*.24) for c,L,w in lob if abs(a-c)<w*2.1);k=(a*9.5)%1;return v*(1-.045*(1-k)-.02*((a*31)%1))
pts=[(0,.30)]+[(np.sin(a)*rad(a)*.98,.31+np.cos(a)*rad(a)) for a in A]
main=[];sec=[]
for c,L,w in lob[:5]:
    d=G([np.sin(c),np.cos(c)]);o=G([0,.31]);e=o+d*L*.97;m=o+d*L*.5+G([d[1],-d[0]])*.02;main.append((bez(o,m,e),3.5));n=G([d[1],-d[0]])
    for i in range(7):
        t=.16+i*.115
        for s in(-1,1):
            b=o+d*L*t;q=b+(d*.75+n*s)*L*.34*(1-t*.55);sec.append((bez(b,b+(d*.2+n*s*.6)*L*.2,q),1.6))
            for u in(.45,.75):
                z=G(bez(b,b+(d*.2+n*s*.6)*L*.2,q)[int(u*23)]);sec.append((bez(z,z+d*.03,z+(d*1-n*s*.1)*L*.13),1));sec.append((bez(z,z+n*s*.02,z+(n*s*1-d*.4)*L*.11),1))
finish('cuke',poly(pts),main,sec,900,[.20,.39,.08],[.50,.62,.28],[.30,.48,.10],1.1)
# petal
pinnate('petal',lambda t:.42*(np.sin(np.pi*t**1.25))**.6+.004,1,.0,9,[1.,.74,.02],[.97,.66,.01],[1.,.80,.06],puff=.12,seed=3,cell=100,ang=.6,mott=.05)
ns=['tomato','tomato2','basil','round','herb','parsley','clover','cuke','petal'];s=Image.new('RGB',(5*360,2*360),(60,60,70))
for i,n in enumerate(ns):
    im=Image.open(f'leaf/{n}.png').resize((356,356));s.paste(im,(i%5*360,i//5*360),im)
s.save('../f/lv.jpg')
