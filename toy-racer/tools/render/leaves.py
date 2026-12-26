# albedo+alpha, height maps of single leaves (base at bottom centre)
import sys,os,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf
R=np.random.default_rng(5); N=2048; K=N/1024
def noise(s,n=N):
    q=max(1,min(16,int(s//3)));m=n//q;a=gf(R.standard_normal((m,m)).astype('float32'),s/q,mode='wrap')
    if q>1:a=np.array(Image.fromarray(a).resize((n,n),Image.BICUBIC))
    return a/a.std()
def poly(pts,ss=2):
    im=Image.new('L',(N*ss,N*ss));ImageDraw.Draw(im).polygon([((x+.5)*N*ss,(1-y)*N*ss) for x,y in pts],fill=255);return np.array(im.resize((N,N),Image.LANCZOS))/255.
def lines(L):
    im=Image.new('L',(N,N));d=ImageDraw.Draw(im)
    for pts,w in L:d.line([((x+.5)*N,(1-y)*N) for x,y in pts],fill=255,width=max(1,int(w)))
    return np.array(im)>127
def bez(a,b,c,n=24):
    t=np.linspace(0,1,n)[:,None];a,b,c=map(np.array,(a,b,c));return [tuple(p) for p in (1-t)**2*a+2*t*(1-t)*b+t*t*c]
def vor(n,seed,warp=3):
    """distance to the walls of a random cell pattern: the finest net of veins"""
    from scipy.spatial import cKDTree
    M=N//2;r=np.random.default_rng(seed);P=r.random((n,2))*M;yy,xx=np.mgrid[0:M,0:M];wy,wx=noise(5,M)*warp,noise(5,M)*warp
    d,_=cKDTree(P).query(np.c_[(yy+wy).ravel(),(xx+wx).ravel()],k=2,workers=-1);e=(d[:,1]-d[:,0]).reshape(M,M).astype('float32')
    return np.array(Image.fromarray(e).resize((N,N),Image.BICUBIC))*2/K
ONLY=sys.argv[1:]
def finish(name,mask,main,sec,cell,base,vein,edge,puff=1.,mott=.12,gloss=0):
    if ONLY and name not in ONLY:return
    # veins taper towards their tips: thinner pieces count as further away
    def dist(L,cl):
        D=np.full((N,N),99.,'float32')
        for lo,hi,sc in cl:
            q=[(p[int(len(p)*lo):int(len(p)*hi)+2],K) for p,w in L if w>0]
            D=np.minimum(D,(edt(~lines(q))/K/sc).astype('float32'))
        return D
    big=[q for q in sec if q[1]>1.4];fine=[q for q in sec if q[1]<=1.4]
    dm=dist(main,((0,.3,1.25),(.3,.65,.95),(.65,1,.6)));ds=np.minimum(dist(big,((0,.35,1.05),(.35,.7,.75),(.7,1,.45))),dist(fine,((0,1,.42),)) if fine else 99)
    c1=vor(cell,1);c2=vor(cell*7,2,2);wob=noise(3*K)*.5;dm=np.maximum(0,dm+wob*.4);ds=np.maximum(0,ds+wob*.5)
    vm=np.exp(-(dm/2.8)**2);vs=np.exp(-(ds/1.7)**2);v1=np.exp(-(c1/1.7)**2);v2=np.exp(-(c2/.8)**2)
    # blade swells softly between the veins, veins lie in fine grooves, cells give the skin its grain
    h=puff*.62*(1-np.exp(-np.minimum(dm,ds*1.1)/30))+.13*(1-np.exp(-c1/7))+.050*(1-np.exp(-c2/2.6))-.20*np.exp(-(dm/7)**2)-.13*np.exp(-(ds/4)**2)+.035*noise(22*K)+.012*noise(1.2)
    m=1+mott*.7*noise(46*K)+mott*.5*noise(11*K)+.05*noise(2.4)+.035*noise(.8)
    c=np.array(base)[None,None]*m[...,None];y=np.clip(noise(70*K)*.5+.35,0,1)[...,None]*.22;c=c*(1-y)+c*np.array([1.45,1.18,.62])*y
    ed=edt(mask>.5)/K;em=np.clip(1-ed/60,0,1)[...,None]**1.5;c=c*(1-em*.45)+np.array(edge)*em*.45
    c*=(.84+.22*np.clip(h*1.4,0,1)-.07*v2-.05*v1)[...,None]
    v=np.clip(vm*.80+vs*.50+v1*.30+v2*.10,0,1)[...,None];halo=(np.exp(-(dm/11)**2)*.20+np.exp(-(ds/6)**2)*.12)[...,None];c=c*(1-halo)+np.array(vein)*halo*.9;c=c*(1-v)+np.array(vein)*v
    n1=noise(4*K);sp=np.clip((n1-3.0)*2,0,1)[...,None];c=c*(1-sp*.75)+np.array([.36,.27,.12])*sp*.75 # natural blemishes
    rim=np.clip(1-ed/2.2,0,1)[...,None];tip=np.clip(noise(60*K)-1.1,0,1)[...,None]*np.clip(1-ed/16,0,1)[...,None];c=c*(1-rim*.25)+np.array([.55,.50,.22])*rim*.25;c=c*(1-tip*.7)+np.array([.48,.33,.12])*tip*.7
    Image.fromarray((np.dstack([np.clip(c,0,1)*255,mask*255])).astype('uint8')).save(f'leaf/{name}.png')
    h=gf(h,.7*K);h=(h-h.min())/(h.max()-h.min());Image.fromarray((h*65535).astype('uint16')).save(f'leaf/{name}_h.png');print(name,flush=True)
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
    main=[(bez((0,0),(.014,.5),(0,.985),60),3)];sec=[];rv=np.random.default_rng(seed+40);M=main[0][0]
    for s in(-1,1):
        Q=[]
        for i in range(nsec):
            t=(i+.6+.25*(s>0)+rv.uniform(-.12,.12))/(nsec+.7)*.9;W=w(min(1,t+.1));A=M[int(t*59)];e=(s*W*.96,min(.98,t+W*ang));b=bez(A,(s*W*.55,t+W*ang*rv.uniform(.18,.34)),e,40);Q.append(b);sec.append((b,2))
            for q in(.38,.58,.76):
                z=b[int(q*39)];sec.append((bez(z,(z[0]+s*W*.10,z[1]+W*.10),(z[0]+s*W*.24*(1.2-q),z[1]+W*.44*(1.15-q)),16),1.5));sec.append((bez(z,(z[0]+s*W*.12,z[1]-W*.01),(z[0]+s*W*.24*(1.2-q),z[1]-W*.14*(1.1-q)),16),1.5))
        for A,B in zip(Q,Q[1:]): # ladder of cross veins between neighbours
            for q in np.linspace(.08,.92,11):
                a=G(A[int(np.clip(q+rv.uniform(-.03,.03),0,1)*39)]);c=G(B[int(np.clip(q*.92+rv.uniform(-.05,.05),0,1)*39)]);m=(a+c)/2+G([rv.uniform(-.02,.02),rv.uniform(-.012,.012)]);sec.append((bez(a,m,c,14),1));g=a+(c-a)*rv.uniform(.3,.7);sec.append((bez(g,g+G([s*.012,.004]),g+G([s*W*rv.uniform(.07,.13),rv.uniform(-.02,.02)]),8),1))
    finish(name,poly(pts),main,sec,cell,base,vein,edge,puff,**k)
G=np.array
p=lambda a,b,W:(lambda t:W*(t**a*(1-t)**b)/((a/(a+b))**a*(b/(a+b))**b)+.004)
G=np.array
pinnate('tomato',p(.55,.95,.33),6.2,.42,7,[.17,.33,.07],[.42,.52,.22],[.30,.42,.08],seed=3)
pinnate('tomato2',p(.6,.85,.30),5.1,.5,6,[.15,.30,.06],[.38,.48,.2],[.28,.40,.08],seed=8)
pinnate('tomato3',p(.5,.8,.37),4.6,.36,6,[.18,.35,.07],[.44,.54,.24],[.31,.43,.09],seed=21)
pinnate('basil',p(.62,.78,.33),9,.05,6,[.27,.47,.09],[.50,.64,.26],[.36,.54,.12],puff=1.4,seed=4,cell=350,double=0) if False else pinnate('basil',p(.62,.78,.33),9,.05,6,[.27,.47,.09],[.50,.64,.26],[.36,.54,.12],puff=1.4,seed=4,cell=350)
pinnate('round',p(.7,.5,.36),1,.0,5,[.33,.55,.12],[.55,.70,.30],[.40,.6,.15],puff=.7,seed=6,cell=250)
pinnate('herb',p(.7,.7,.27),13,.16,6,[.20,.36,.10],[.40,.52,.24],[.28,.42,.12],puff=1.5,seed=7,cell=500)
pinnate('parsley',p(.9,.55,.40),3.1,.62,4,[.21,.40,.09],[.36,.52,.18],[.30,.48,.12],puff=.8,seed=12,cell=400,mott=.08)
# clover leaflet: obovate with pale chevron
pinnate('clover',lambda t:.36*(np.sin(np.pi*t**1.45))**.55+.004,22,.03,8,[.15,.34,.08],[.30,.46,.18],[.22,.42,.12],puff=.8,seed=5,cell=300,ang=.55)
if not ONLY or 'clover' in ONLY:im=np.array(Image.open('leaf/clover.png')).astype(float);yy,xx=np.mgrid[0:N,0:N];q=np.exp(-(((1-yy/N)-.50+.7*abs(xx/N-.5))/.05)**2)[...,None];im[...,:3]=im[...,:3]*(1-.35*q)+G([165,195,140])*.35*q;Image.fromarray(im.astype('uint8')).save('leaf/clover.png')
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
# smooth, pointed vine leaf with only a few shallow lobes
pinnate('vine',p(.5,1.05,.27),3.1,.13,8,[.24,.44,.07],[.50,.62,.24],[.36,.52,.10],puff=1.2,seed=31,cell=420,mott=.10)
pinnate('vine2',p(.6,.95,.31),4.2,.20,8,[.22,.41,.07],[.48,.60,.23],[.34,.50,.10],puff=1.2,seed=33,cell=420,mott=.10)
# loose-leaf lettuce: narrow pale foot, broad blade, torn and frilled rim, blistered between the veins
if not ONLY or 'lettuce' in ONLY:
    r=np.random.default_rng(4);A=np.linspace(-2.15,2.15,3000);F=[(f,r.random()*6.3,a) for f,a in((3.1,.030),(7,.030),(15,.026),(29,.020),(53,.014),(97,.008),(170,.004))]
    fr=lambda a:sum(q*(abs(np.sin(f*a/2+h+.7*np.sin(a*5+h)))**.7*2.2-1.2) for f,h,q in F)
    O=G([0,.50]);E=[(O[0]+np.sin(a)*(.40+fr(a))*1.0,O[1]+np.cos(a)*(.43+fr(a))) for a in(A[0],A[-1])];pts=[(-.055,.0)]+bez((-.062,.03),(-.10,.17),E[0])+[(O[0]+np.sin(a)*(.40+fr(a))*1.0,O[1]+np.cos(a)*(.43+fr(a))) for a in A]+bez(E[1],(.10,.17),(.062,.03))+[(.055,.0)]
    main=[(bez((0,0),(.012,.45),(0,.86),60),13)];M=main[0][0];sec=[];rv=np.random.default_rng(9)
    def grow(b,ang,L,w,n):
        q=[tuple(b)];a=ang
        for i in range(14):a+=rv.normal(0,.05)+.02*np.sign(ang)*(-1 if n%2 else 1);q.append((q[-1][0]+np.sin(a)*L/14,q[-1][1]+np.cos(a)*L/14))
        sec.append((q,w))
        if n:
            for i,s in((3,1),(5,-1),(7,1),(9,-1),(11,1)):grow(q[i],a+s*rv.uniform(.45,.85),L*(.62-.03*i),max(1,w*.55),n-1)
    for i in range(9):
        for s in(-1,1):grow(M[int(5+i*5.6+(s>0)*2)],s*(1.05-.075*i+rv.uniform(-.06,.06)),.40-.018*i,4.2-.25*i,1)
    finish('lettuce',poly(pts),main,sec,520,[.40,.66,.12],[.80,.90,.52],[.52,.78,.17],puff=2.1,mott=.10)
    im=np.array(Image.open('leaf/lettuce.png')).astype(float);yy=np.mgrid[0:N,0:N][0];t=1-yy/N;k=np.clip(1-t/.42,0,1)[...,None]**1.3;im[...,:3]=im[...,:3]*(1-k*.75)+G([222,236,176])*k*.75;Image.fromarray(im.astype('uint8')).save('leaf/lettuce.png')
    h=np.array(Image.open('leaf/lettuce_h.png').resize((N//2,)*2,Image.LANCZOS)).astype(float)/65535;h=gf(h,1.2);gy,gx=np.gradient(h*46);q=np.dstack([-gx,gy,np.ones_like(h)]);q/=np.linalg.norm(q,axis=2,keepdims=True);os.makedirs('out',exist_ok=True);Image.fromarray(((q*.5+.5)*255).astype('uint8')).save('out/lettuce_n.png')
    c=np.array(Image.open('leaf/lettuce.png'));i=edt(c[...,3]<150,return_distances=False,return_indices=True);c[...,:3]=c[...,:3][i[0],i[1]];Image.fromarray(c).save('out/lettuce.png')
