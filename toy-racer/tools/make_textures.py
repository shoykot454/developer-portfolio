import numpy as np, math, sys, os
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage as nd
from multiprocessing import Pool
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tex','')
def fn(n,beta,seed,ax=1,ay=1,lo=0,hi=1e9):
    r=np.random.default_rng(seed); f=np.fft.fft2(r.standard_normal((n,n)))
    fx=np.fft.fftfreq(n)*n*ax; fy=(np.fft.fftfreq(n)*n*ay)[:,None]; k=np.hypot(fx,fy); k[0,0]=1e9
    a=k**-beta*((k>=lo)&(k<=hi)); g=np.fft.ifft2(f*a).real; return g/(g.std()+1e-9)
def nz(a,p=1): lo,hi=np.percentile(a,[p,100-p]); return np.clip((a-lo)/(hi-lo),0,1)
def ramp(t,cols):
    c=np.array(cols,float); x=np.linspace(0,1,len(c)); return np.stack([np.interp(t,x,c[:,i]) for i in range(3)],-1)
def smp(a,x,y): return nd.map_coordinates(a,[y,x],order=1,mode='wrap')
def norm(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
    l=1/np.sqrt(dx*dx+dy*dy+1); return np.stack([-dx*l,dy*l,l],-1)*127.5+127.5
def save(name,rgb,q=86,alpha=None):
    a=np.clip(rgb,0,255).astype(np.uint8)
    if alpha is not None: a=np.dstack([a,np.clip(alpha,0,255).astype(np.uint8)])
    Image.fromarray(a).save(O+name+'.webp',quality=q,method=5)
def ao(h,s,k): return np.clip(1+(h-nd.gaussian_filter(h,s,mode='wrap'))*k,.25,1.5)
def surf(n,rgb,h,ns,nq=80): save(n,rgb); save(n+'_n',norm(h,ns),nq)
def wood(name,cols,seed,cracks=.5,contrast=1):
    n=1024; y,x=np.mgrid[0:n,0:n].astype(float)
    w=fn(n,2.2,seed,1,3.2,1,14)*26
    r=np.random.default_rng(seed); kn=np.zeros((n,n))
    for _ in range(3):
        kx,ky=r.uniform(120,900,2); s=r.uniform(16,30); dx=(x-kx+n/2)%n-n/2; dy=((y-ky+n/2)%n-n/2)/2.6; d=np.hypot(dx,dy)
        w+=np.sign(dx)*-s*1.5*np.exp(-(d/s/1.6)**2)*np.minimum(1,np.abs(dx)/8); kn=np.maximum(kn,np.exp(-(d/(s*.42))**2))
    X=x+w; l1=fn(n,1.0,seed+1,1,1e-6)[0]
    def p1(sd,lo,hi,b):
        g=np.fft.irfft(np.fft.rfft(np.random.default_rng(sd).standard_normal(n))*np.array([0 if (k<lo or k>hi) else k**-b for k in range(n//2+1)]),n); return g/g.std()
    def L(a): return np.interp((X%n).ravel(),np.arange(n+1),np.r_[a,a[0]]).reshape(n,n)
    broad=L(p1(seed+2,1,14,.6)); mid=L(p1(seed+3,14,60,.3)); fine=L(p1(seed+4,60,260,.2))
    fib=fn(n,.55,seed+5,1,26,30); pore=fn(n,.2,seed+6,1,34,120)
    v=.5+contrast*(.13*broad+.12*np.sign(mid)*np.abs(mid)**.8+.055*fine+.06*fib)+.05*fn(n,1.6,seed+7,1,1,1,9)
    pm=np.clip((-pore-1.35)*1.2,0,1)
    cr=np.clip((-L(p1(seed+9,20,120,.1))-2.15)*2,0,1)*np.clip(fn(n,1.5,seed+8,1,3,1,20)-.6,0,1)*cracks*1.6
    v=v-kn*.42-pm*.13; col=ramp(np.clip(v,0,1),cols); col*=(1-np.clip(cr,0,1)*.75)[...,None]
    h=.12*mid+.08*fine+.22*fib-pm*.9-cr*5-kn*.4
    surf(name,col,h,.42)
def splat(n,count,rmin,rmax,seed,sq=.75,pw=2.4,flat=1.0,base=None):
    r=np.random.default_rng(seed); H=np.full((n,n),-1.) if base is None else base; I=np.full((n,n),-1,int)
    u=r.random(count); R=(rmin**(1-pw)+u*(rmax**(1-pw)-rmin**(1-pw)))**(1/(1-pw)); R=np.sort(R)[::-1]
    for i,q in enumerate(R):
        cx,cy=r.random(2)*n; a=r.random()*np.pi; e=r.uniform(sq,1); m=int(q*1.2)+2
        yy,xx=np.mgrid[-m:m+1,-m:m+1]; c,s=np.cos(a),np.sin(a); X=(xx*c+yy*s)/q; Y=(-xx*s+yy*c)/(q*e)
        d=(np.abs(X)**2.4+np.abs(Y)**2.4); h=np.sqrt(np.clip(1-d,0,1))*q*flat+r.uniform(-.25,.1)*q; h[d>1]=-1e9
        ix=(np.arange(-m,m+1)+int(cx))%n; iy=(np.arange(-m,m+1)+int(cy))%n; g=np.ix_(iy,ix)
        t=h>H[g]; H[g]=np.where(t,h,H[g]); I[g]=np.where(t,i,I[g])
    return H,I,count,r
def soil():
    n=1024; lump=fn(n,1.7,3,1,1,1,60)*5
    H,I,c,r=splat(n,15000,2.2,30,5,.6,2.7,.8,base=lump.copy()-3)
    H+=fn(n,.7,8,1,1,20)*.9; t=r.random(c+1)
    v=np.clip(.45+.5*(t[I]-.5)+.09*fn(n,.8,9,1,1,20),0,1); v=np.where(I<0,.3,v)
    col=ramp(v,[(38,22,14),(70,42,27),(98,62,41),(132,92,64)])*np.clip(ao(H,7,.075),.25,1.35)[...,None]
    surf('soil',col,H,.34)
def pebbles():
    n=1024; H,I,c,r=splat(n,1500,9,74,15,.62,1.9,.45); H2=nd.gaussian_filter(H,1.2,mode='wrap')
    pal=np.array([(92,90,88),(120,112,102),(74,70,68),(134,112,92),(106,84,68),(150,144,134),(60,62,64)],float)
    cc=pal[r.integers(0,7,c+1)]*r.uniform(.8,1.12,(c+1,1)); col=cc[I]; f=fn(n,1.1,18,1,1,6)
    col=col*(1+.13*f)[...,None]*ao(H2,14,.05)[...,None]; col[I<0]=(30,26,22)
    surf('pebbles',col,H2+f*.8,.3)
def stone():
    n=1024; b=fn(n,1.45,21,1,1,1); g=fn(n,.5,22,1,1,40); rid=-np.abs(fn(n,1.7,24,1,1,2,40)); H=b*5+rid*5+g*.8
    pit=np.clip(fn(n,.6,25,1,1,20,120)-1.6,0,2); H-=pit*4
    col=ramp(nz(b*.6+g*.35+fn(n,1.2,26)*.5),[(62,60,58),(104,101,96),(140,135,126),(172,165,152)])*ao(H,8,.07)[...,None]
    m=np.clip((fn(n,1.7,27,1,1,2)+rid*-.2-1.02)*3,0,1); mh=fn(n,.45,28,1,1,30)
    mc=ramp(nz(mh*.7+fn(n,1.3,29)*.5),[(36,48,10),(82,108,22),(138,164,48)])
    col=col*(1-m[...,None])+mc*m[...,None]; H=H*(1-m)+m*(nd.gaussian_filter(H,6,mode='wrap')+4+mh*2.6)
    surf('stone',col,H,.3)
def moss():
    n=512; H,I,c,r=splat(n,9000,2.5,11,35,.35,2.2,1.2); v=np.clip(r.random(c+1)[I]*.6+.2+.12*fn(n,1.3,36),0,1)
    surf('moss',ramp(v,[(34,50,10),(86,116,24),(150,176,52)])*np.clip(ao(H,5,.11),.2,1.4)[...,None],H,.5)
def terra():
    n=512; a=fn(n,1.5,41,1,1,1); b=fn(n,.6,42,1,1,30); band=fn(n,1.2,43,22,1)
    v=np.clip(.52+.1*a+.07*b+.06*band,0,1); col=ramp(v,[(150,66,36),(196,98,58),(222,134,92)])
    w=np.clip(fn(n,1.5,44)-1.1,0,1)*.35; col=col*(1-w[...,None])+np.array((232,206,184))*w[...,None]
    surf('terracotta',col,b*.9+band*1.2-np.clip(fn(n,.5,45,1,1,30,140)-2,0,2)*3,.22)
def rust():
    n=512; a=fn(n,1.4,51); b=fn(n,.7,52,1,1,20); m=np.clip((a+.35*b+.2)*2,0,1)
    p=ramp(nz(b),[(96,30,24),(134,44,34)]); q=ramp(nz(b+a*.4),[(72,34,20),(150,76,38),(186,108,58)])
    surf('rust',p*(1-m[...,None])+q*m[...,None],m*(3+b*1.4),.35)
def wicker():
    n=512; y,x=np.mgrid[0:n,0:n]; P=64; Q=32; k=(y//Q)%2; ph=(x/P+k*.5)*2*np.pi; over=np.cos(ph); yy=((y%Q)/Q-.5)*2
    h=np.sqrt(np.clip(1-yy**2,0,1))*7*(.62+.38*over); up=np.sqrt(np.clip(1-(((x+P/2)%P-P/2+k*P/2)%P/6.-0)**2,0,1)); f=fn(n,.6,61,12,1,10)
    v=np.clip(.35+h/11+.09*f,0,1); surf('wicker',ramp(v,[(44,24,10),(116,72,34),(176,122,66),(206,158,98)]),h+f*.4,.5)
def water():
    n=512; h=fn(n,1.9,71,1,1,3,60)+.35*fn(n,1.2,72,1,1,16,90); save('water_n',norm(h,2.6),88)
def paving():
    n=1024; y,x=np.mgrid[0:n,0:n]; bh=128; bw=256; w=fn(n,1.8,81,1,1,2,30)*3; row=((y+w)//bh).astype(int)%8; X=(x+w+(row%2)*128)%n; ci=(X//bw).astype(int); fx=np.minimum(X%bw,bw-X%bw); fy=np.minimum((y+w)%bh,bh-(y+w)%bh); e=np.clip(np.minimum(fx,fy)/14-.35,0,1)
    r=np.random.default_rng(82); t=r.random((8,8))[row,ci]; f=fn(n,1.1,83,1,1,4); v=np.clip(.3+t*.4+.1*f,0,1)
    c=ramp(v,[(74,56,44),(126,98,78),(160,132,108)]); mo=ramp(nz(fn(n,.6,84,1,1,20)),[(34,34,16),(74,80,34)]); c=mo*(1-e[...,None])+c*e[...,None]; save('paving',c)
def skies():
    n=1024; a=fn(n,1.75,91,1.9,1,1)
    y,x=np.mgrid[0:512,0:n]; v=y/512; cl=nz(a[:512]+.25*fn(n,1.2,92,1.6,1,6)[:512])
    c=ramp(np.clip(cl*.8+v*.28,0,1),[(58,68,82),(92,104,120),(136,148,162),(186,196,206)]); hz=np.exp(-((v-.93)/.16)**2)[...,None]; c=c*(1-hz*.7)+np.array((168,182,190))*hz*.7
    for d,(b,am,co) in enumerate([(.86,.05,(122,140,146)),(.93,.045,(84,104,100))]):
        p=np.cumsum(np.random.default_rng(95+d).standard_normal(n)); g=np.fft.irfft(np.fft.rfft(np.random.default_rng(97+d).standard_normal(n))*np.r_[0,np.arange(1,n//2+1)**-.85],n); g/=np.abs(g).max(); m=np.clip((v-(b+.45*am*g[None,:]-.02))*90,0,1)[...,None]; c=c*(1-m)+np.array(co)*m
    save('storm',c)
    cl=nz(fn(n,1.8,101,1.8,1,1)[:512])**1.2; c=ramp(cl,[(120,178,226),(176,212,240),(255,255,255)]); w=(v**1.3)[...,None]; save('day',c*(1-w*.55)+255*w*.55)
def gobo():
    n=512; im=Image.new('L',(n*3,n*3),255); d=ImageDraw.Draw(im); r=np.random.default_rng(111)
    for _ in range(58):
        cx,cy=r.random(2)*n; a=r.random()*6.28; L=r.uniform(26,62); W=L*r.uniform(.3,.5)
        p=[(math.cos(t)*L,math.sin(t)*W*(1-.4*math.cos(t))) for t in np.linspace(0,6.28,24)]
        for ox in (0,n,2*n):
            for oy in (0,n,2*n): d.polygon([(cx+ox+q[0]*math.cos(a)-q[1]*math.sin(a),cy+oy+q[0]*math.sin(a)+q[1]*math.cos(a)) for q in p],fill=0)
    g=np.array(im)[n:2*n,n:2*n].astype(float); g=.6*nd.gaussian_filter(g,4,mode='wrap')+.4*nd.gaussian_filter(g,11,mode='wrap'); save('gobo',np.repeat(g[...,None],3,-1),80)
# ---- leaves
def leaf(kind,seed=0,N=512):
    """returns RGBA float; base at bottom centre, tip up"""
    y,x=np.mgrid[0:N,0:N]; u=(x/N-.5)*2; v=1-y/N   # v 0 base..1 tip
    r=np.random.default_rng(seed); f=fn(N,1.6,seed+500,1,1,1,30)
    if kind=='tom':  w=.62*np.sin(np.pi*np.clip((v-.03)/.95,0,1)**.62)**.85; w*=1-.24*(np.abs(((v*7.5-np.abs(u)*1.6)%1)-.0))
    elif kind=='heart': 
        vv=np.clip((v-.04)/.94,0,1); w=.93*np.sin(np.pi*vv**.44)**.62*(1-.12*((v*13-np.abs(u)*3)%1)); w=np.where((v<.17)&(np.abs(u)<(.17-v)*1.5),0,w)
    elif kind=='basil': w=.66*np.sin(np.pi*np.clip((v-.02)/.96,0,1)**.7)**.75
    elif kind=='clover': w=.86*np.sin(np.pi*np.clip((v-.02)/1.15,0,1)**.95)**.8; w=np.where(v>.93-np.abs(u)*0+.0,0,w); w=np.where((v>.82)&(np.abs(u)<(v-.82)*1.1),0,w)
    else: w=.2*np.sin(np.pi*np.clip(v,0,1)**.5)**.5
    e=(w-np.abs(u))/np.maximum(w,.05); al=np.clip((w-np.abs(u))*N/5,0,1)
    vein=np.exp(-(u/(.014+.018*(1-v)))**2); nv={'tom':9,'heart':7,'basil':8,'clover':10}.get(kind,0)
    if nv:
        s=(v*nv-np.abs(u)*nv*(.62 if kind!='heart' else .75)+f*.05); q=np.abs((s%1)-.5); side=np.exp(-((.5-q)/.055)**2)*(np.abs(u)<w*.93)
        s2=(np.abs(u)*nv*2.3+v*nv*1.1+f*.12); q2=np.abs((s2%1)-.5); sec=np.exp(-((.5-q2)/.07)**2)*.3
        puff=np.cos((s%1-.5)*np.pi)
    else: side=sec=0*u; puff=0*u
    H=puff*6-vein*7-side*4-sec*2+f*1.2; gx=np.gradient(nd.gaussian_filter(H,1.4),axis=1); gy=np.gradient(nd.gaussian_filter(H,1.4),axis=0)
    sh=1-(gx*.5+gy*.6)*.36+u*-.13+f*.045
    base={'tom':(66,132,30),'heart':(84,150,40),'basil':(94,172,38),'clover':(78,160,52)}.get(kind,(90,150,40))
    c=np.array(base,float)*np.clip(sh,.5,1.7)[...,None]; vv=np.clip(vein*.75+side*.42+sec*.3,0,1)[...,None]; c=c*(1-vv)+np.array((176,212,108))*vv*np.clip(sh,.8,1.2)[...,None]
    if kind=='clover': b=np.exp(-((v-.55-.25*np.abs(u))/.05)**2)[...,None]*.35; c=c*(1-b)+np.array((190,225,170))*b
    c*=(1+.12*np.clip(1-e*4,0,1))[...,None]
    return Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8))
def paste(cv,im,x,y,size,ang,asp=1.,br=1.,sh=.35,hue=0):
    """leaf base at x,y growing toward ang (deg, 0=up, cw)"""
    s=max(4,int(size)); w=max(4,int(size*asp)); t=im.resize((w,s),Image.LANCZOS)
    P=Image.new('RGBA',(2*s+4,2*s+4)); P.paste(t,(s+2-w//2,2)); P=P.rotate(-ang,Image.BICUBIC); a=np.array(P).astype(float)
    a[...,:3]*=br; a[...,0]+=hue*18*br; a[...,2]-=hue*8; P=Image.fromarray(np.clip(a,0,255).astype(np.uint8)); X,Y=int(x-s-2),int(y-s-2)
    if sh:
        al=P.getchannel('A').filter(ImageFilter.GaussianBlur(max(1.5,s*.03))); S=Image.new('RGBA',P.size,(6,18,2,0)); 
        lay=Image.new('L',cv.size,0); lay.paste(al.point(lambda p:int(p*sh)),(X+int(s*.02),Y+int(s*.05))); lay=Image.fromarray(np.minimum(np.array(lay),np.array(cv.getchannel('A')))); A=cv.getchannel('A'); bl=Image.new('RGBA',cv.size,(8,24,4,255)); cv.paste(bl,(0,0),lay); cv.putalpha(A)
    T=Image.new('RGBA',cv.size); T.paste(P,(X,Y)); cv.alpha_composite(T)
def stem(cv,pts,w0,w1,col):
    d=ImageDraw.Draw(cv); n=60; p=np.array(pts,float)
    def B(t):
        q=p
        while len(q)>1:q=q[:-1]*(1-t)+q[1:]*t
        return q[0]
    for i in range(n*4):
        t=i/(n*4); c=B(t); w=w0+(w1-w0)*t
        d.ellipse([c[0]-w,c[1]-w,c[0]+w,c[1]+w],fill=(int(col[0]*.62),int(col[1]*.62),int(col[2]*.62),255))
    for i in range(n*4):
        t=i/(n*4); c=B(t); w=(w0+(w1-w0)*t); d.ellipse([c[0]-w*.75,c[1]-w*.8,c[0]+w*.35,c[1]+w*.4],fill=tuple(col)+(255,))
    return B
def bleed(cv,name,size=None,q=88):
    if size: cv=cv.resize(size,Image.LANCZOS)
    a=np.array(cv).astype(float); m=a[...,3:]/255; w=m.copy(); c=a[...,:3]*m
    bc=c.copy(); bw=w.copy()
    for s in (2,5,12,30,80):
        k=nd.gaussian_filter(c,(s,s,0)); kw=nd.gaussian_filter(w,(s,s,0)); mm=(bw<1e-3); bc=np.where(mm,k,bc); bw=np.where(mm,kw,bw)
    rgb=bc/np.maximum(bw,1e-5); rgb=np.where(m>.02,np.where(m>.98,a[...,:3],rgb),rgb); save(name,rgb,q,a[...,3])
def tomleaf(seed=1,S=1024,store=True):
    cv=Image.new('RGBA',(S,S)); r=np.random.default_rng(seed); L=[leaf('tom',i) for i in range(4)]
    def comp(x,y,ang,sz,br,n=3):
        a=math.radians(ang); ex,ey=x+math.sin(a)*sz,y-math.cos(a)*sz; bx=x+math.sin(a)*sz*.5+r.uniform(-20,20); by=y-math.cos(a)*sz*.5-15
        B=stem(cv,[(x,y),(bx,by),(ex,ey)],S*.005,S*.0025,(118,160,60))
        for i in range(n):
            t=.32+.6*i/n; p=B(t); ls=sz*(.62-.12*i/n)*r.uniform(.85,1.1)
            for sd in(-1,1): paste(cv,L[r.integers(4)],p[0],p[1],ls,ang+sd*r.uniform(52,78),r.uniform(.6,.85),br*r.uniform(.82,1.14),.4,r.uniform(-.5,1.2))
        paste(cv,L[r.integers(4)],ex,ey,sz*.72,ang+r.uniform(-14,14),.85,br*1.05,.4,.6)
    B=stem(cv,[(S*.5,S*1.0),(S*.44,S*.6),(S*.56,S*.3),(S*.5,S*.12)],S*.011,S*.005,(110,146,56))
    o=[(.14,-112,.27,.6),(.18,108,.27,.6),(.3,-96,.28,.68),(.35,95,.28,.7),(.42,-80,.27,.76),(.5,82,.27,.8),(.6,-66,.27,.9),(.66,68,.27,.92),(.75,-46,.25,.98),(.8,50,.25,1.0),(.86,-28,.22,1.06),(.9,34,.2,1.08),(.97,2,.17,1.12)]
    for t,a,s,b in o: p=B(t); comp(p[0],p[1],a+r.uniform(-9,9),S*s,b)
    if store: bleed(cv,'tomleaf')
    return cv
def lettuce():
    S=1024; cv=Image.new('RGBA',(S,S)); r=np.random.default_rng(4); y,x=np.mgrid[0:512,0:512]; imgs=[]
    for k in range(5):
        th=np.arctan2(x-256,470-y); rad=np.hypot((x-256)/235,(470-y)/440.); w=1+.05*np.sin(th*23+k)+.045*np.sin(th*41+k*2)+.05*np.sin(th*11+k*3)
        a=np.clip((w-.07-rad)*60,0,1)*(np.abs(th)<1.15); f=fn(512,2.1,200+k,1,1,3,40); ruff=np.sin(th*20+f*1.7+rad*4)*np.clip(rad*1.3-.3,0,1); hh=nd.gaussian_filter(f*9+ruff*15+fn(512,1.6,240+k,1,1,12,60)*1.6,3); g=(np.gradient(hh,axis=1)+.7*np.gradient(hh,axis=0))*.62
        c=ramp(np.clip(rad+.05*f,0,1),[(222,234,176),(176,214,96),(118,184,42),(104,178,36)])*np.clip(1-g*.32,.5,1.45)[...,None]; rib=np.exp(-(th/.05)**2)*np.clip(1-rad*1.1,0,1)+.35*np.exp(-(((np.abs(th)*6)%1-.5)/.1)**2)*np.clip(1-rad,0,1); c=c*(1-rib[...,None]*.6)+np.array((226,238,190))*rib[...,None]*.6
        imgs.append(Image.fromarray(np.dstack([np.clip(c,0,255),a*255]).astype(np.uint8)))
    for row,(n,s,sp,b) in enumerate([(7,.86,66,.62),(7,.8,58,.76),(6,.72,50,.9),(5,.6,40,1.02),(4,.46,28,1.1)]):
        for i in r.permutation(n): t=(i/(n-1)-.5)*2; paste(cv,imgs[r.integers(5)],S*(.5+.1*t),S*(.985-.01*row),S*s*r.uniform(.92,1.04),t*sp+r.uniform(-6,6),r.uniform(.85,1.1),b*r.uniform(.92,1.08),.5,r.uniform(-.3,.8))
    bleed(cv,'lettuce',(512,512))
def seedling():
    S=768; cv=Image.new('RGBA',(S,S)); r=np.random.default_rng(6); L=[leaf('basil',i+20) for i in range(3)]; B=stem(cv,[(S*.5,S),(S*.47,S*.6),(S*.52,S*.25)],7,4,(150,190,90))
    for t,s,b,a0 in [(.42,.34,.78,96),(.62,.4,.9,78),(.8,.38,1.02,62),(.93,.3,1.1,40),(.99,.2,1.16,16)]:
        p=B(t)
        for sd in(-1,1): paste(cv,L[r.integers(3)],p[0],p[1],S*s*r.uniform(.9,1.1),sd*a0+r.uniform(-8,8),r.uniform(.7,.95),b*r.uniform(.93,1.08),.4,r.uniform(0,.8))
    bleed(cv,'seedling',(512,512))
def heart(): 
    S=1024; cv=Image.new('RGBA',(S,S)); r=np.random.default_rng(9); L=[leaf('heart',i+40,768) for i in range(3)]; stem(cv,[(S*.5,S),(S*.3,S*.5),(S*.5,S*.1)],9,5,(120,156,64))
    for x,y,s,a,b in [(.42,.9,.42,-95,.6),(.5,.95,.42,88,.62),(.4,.66,.46,-62,.78),(.5,.66,.46,66,.82),(.45,.5,.42,-24,.95),(.5,.42,.4,28,1.02),(.5,.7,.44,4,1.05)]: paste(cv,L[r.integers(3)],S*x,S*y,S*s,a,.95,b,.45,r.uniform(0,.6))
    bleed(cv,'heart',(768,768))
def reeds():
    W,Hh=768,1024; cv=Image.new('RGBA',(W,Hh)); d=ImageDraw.Draw(cv); r=np.random.default_rng(12)
    def blade(x,h,bend,w,c):
        pts=[(x+bend*(t**2.1),Hh-h*(t-.16*abs(bend)/300*t**3)) for t in np.linspace(0,1,44)]; l=[];m=[];R=[]
        for i,(px,py) in enumerate(pts): t=i/43; ww=w*(1-t)**.6*(.75+.5*t); l.append((px-ww,py)); m.append((px-ww*.1,py)); R.append((px+ww,py))
        d.polygon(l+m[::-1],fill=tuple(int(q*1.08) for q in c)+(255,)); d.polygon(m+R[::-1],fill=tuple(int(q*.74) for q in c)+(255,)); d.line(m,fill=tuple(min(255,int(q*1.3)) for q in c)+(255,),width=2)
    for i in range(44):
        z=i/44; g=np.array((62,112,34))*(.55+.62*z)+np.array((22,10,2))*r.random(); blade(W*r.uniform(.2,.8),Hh*r.uniform(.45,.97)*(1-.22*z),r.uniform(-230,230),r.uniform(5,12),np.clip(g,0,235))
        if i==33:
            x=W*r.uniform(.32,.68); h=Hh*r.uniform(.72,.86); d.line([(x,Hh),(x+8,Hh-h)],fill=(96,128,52,255),width=8); 
            for q in range(110):
                yy=Hh-h+q-20
                for k in range(-15,16): 
                    e=1-(k/15)**2; en=1 if 12<q<98 else math.sqrt(max(0,1-((12-q if q<=12 else q-98)/12)**2))
                    if abs(k)<=15*en: cv.putpixel((int(x+8+k),int(yy)),(int((66+44*e)*r.uniform(.85,1.1)),int((36+26*e)),int(18+12*e),255))
            d.line([(x+8,Hh-h-20),(x+9,Hh-h-64)],fill=(120,110,60,255),width=4)
    bleed(cv,'reeds',(576,768))
def cup():
    S=768; cv=Image.new('RGBA',(S,S)); r=np.random.default_rng(14); y,x=np.mgrid[0:256,0:256]; u=(x-128)/118.; v=(250-y)/240.; w=np.sin(np.pi*np.clip(v,0,1)**.72)**.6*.92*(1-.0*u); f=fn(256,1.2,301,1,5,2); a=np.clip((w-np.abs(u))*50,0,1); c=ramp(np.clip(v+.04*f,0,1),[(216,150,6),(250,196,12),(255,222,40)])*np.clip(1.02-.16*u+.03*f-.12*np.abs(u),.6,1.2)[...,None]; P=Image.fromarray(np.dstack([np.clip(c,0,255),a*255]).astype(np.uint8))
    stem(cv,[(S*.52,S),(S*.44,S*.7),(S*.5,S*.32)],7,5,(112,158,58)); L=[leaf('basil',60)]; paste(cv,L[0],S*.5,S*.86,S*.2,64,.4,.85,.3); paste(cv,L[0],S*.48,S*.76,S*.18,-58,.4,.95,.3)
    for a,s,b in [(-58,.3,.82),(58,.3,.86),(0,.33,.94),(-32,.27,1.02),(34,.27,1.05)]: paste(cv,P,S*.5,S*.34,S*s,a,.95,b,.3)
    d=ImageDraw.Draw(cv)
    for i in range(70): a=r.uniform(-1.5,1.5); q=r.uniform(10,48); X,Y=S*.5+math.sin(a)*q,S*.33-math.cos(a)*q; d.ellipse([X-4,Y-4,X+4,Y+4],fill=(244,r.integers(170,225),20,255))
    bleed(cv,'cup',(384,384))
def dill():
    S=1024; cv=Image.new('RGBA',(S,S)); d=ImageDraw.Draw(cv); r=np.random.default_rng(16)
    def fr(x,y,a,l,dep,b):
        X,Y=x+math.sin(a)*l,y-math.cos(a)*l; c=tuple(int(q*b) for q in (112,184,48)); d.line([(x,y),(X,Y)],fill=c+(255,),width=max(3,int(dep*2.1)))
        if dep==0: return
        n=6 if dep>1 else 5
        for i in range(1,n+1):
            t=i/n
            for s in(-1,1): fr(x+(X-x)*t,y+(Y-y)*t,a+s*r.uniform(.5,.95),l*(.46-.17*t)*r.uniform(.8,1.1),dep-1,b*r.uniform(.94,1.07))
    for i in range(6): fr(S*.5+r.uniform(-24,24),S,-.6+.24*i+r.uniform(-.06,.06),S*r.uniform(.6,.8),3,.7+.07*i)
    bleed(cv,'dill',(512,512))
def clover():
    S=768; cv=Image.new('RGBA',(S,S)); r=np.random.default_rng(18); L=[leaf('clover',i+80) for i in range(3)]
    for i,(x,y,s) in enumerate([(.25,.62,.17),(.75,.6,.18),(.5,.66,.18),(.34,.4,.2),(.68,.36,.2),(.5,.24,.19),(.14,.42,.15),(.87,.4,.14)]):
        stem(cv,[(S*.5,S),(S*(.5+x)/2,S*.8),(S*x,S*y)],5,4,(130,176,80)); a=r.uniform(-25,25)
        for k in(-1,1,0): paste(cv,L[r.integers(3)],S*x,S*y,S*s,a+k*112,1.0,(.72+.05*i)*r.uniform(.95,1.08),.35)
    bleed(cv,'clover',(384,384))
def herb():
    S=1024; cv=Image.new('RGBA',(S,S),(24,30,10,255)); r=np.random.default_rng(20); L=[leaf('basil',i+90,256) for i in range(4)]
    for i in range(420):
        z=i/420; x,y=r.random(2)*S; a=r.random()*360; s=r.uniform(58,92)*(.8+.3*z)
        for k in range(4):
            for ox in(-S,0,S):
                for oy in(-S,0,S):
                    if -100<x+ox<S+100 and -100<y+oy<S+100: paste(cv,L[k],x+ox,y+oy,s*(1 if k%2 else .8),a+k*90,.72,.42+.72*z,0,.6)
    save('herb',np.array(cv.convert('RGB').resize((512,512),Image.LANCZOS)).astype(float))
def backdrop():
    S=1024; b=tomleaf(77,512,False); b2=tomleaf(78,512,False); cv=Image.new('RGBA',(S,S),(34,58,18,255)); r=np.random.default_rng(22)
    for i in range(330):
        z=i/330; s=int(r.uniform(150,260)*(.8+.3*z)); im=(b if i%2 else b2).resize((s,s)).rotate(r.uniform(-60,60),Image.BICUBIC); a=np.array(im).astype(float); a[...,:3]*=(.42+.86*z); a[...,0]+=26*z; im=Image.fromarray(np.clip(a,0,255).astype(np.uint8)); x,y=r.random(2)*S
        for ox in(-S,0,S):
            for oy in(-S,0,S): 
                if -s<x+ox<S and -s<y+oy<S: T=Image.new('RGBA',(S,S)); T.paste(im,(int(x+ox),int(y+oy))); cv.alpha_composite(T)
        if i%2==0:
            d=ImageDraw.Draw(cv); X,Y=r.uniform(20,S-20,2); q=r.uniform(9,16); k=.6+.4*z; d.ellipse([X-q,Y-q,X+q,Y+q],fill=(int(196*k),int(38*k),20,255)); d.ellipse([X-q*.7,Y-q*.8,X+q*.2,Y],fill=(int(232*k),int(74*k),42,255))
    save('backdrop',np.array(cv.convert('RGB')).astype(float),80)
def toad():
    n=512; H,I,c,r=splat(n,1400,4,22,31,.8,2.4,.6,base=fn(n,1.8,32,1,1,1,20)*2); v=np.clip(.4+.13*fn(n,1.5,33)+(H>3)*.12,0,1); surf('toad',ramp(v,[(58,40,24),(120,88,54),(170,134,88)])*ao(H,6,.07)[...,None],H,.4)
def w1(): wood('wood',[(112,62,32),(172,108,62),(206,142,90),(230,176,122)],7,.6)
def w2(): wood('wood2',[(136,84,46),(200,142,90),(226,174,120),(242,200,150)],19,.35,.85)
def w3(): wood('woodwet',[(38,20,12),(86,50,32),(124,78,52),(154,108,78)],33,1.0,1.1)
J=[w1,w2,w3,soil,pebbles,stone,moss,terra,rust,wicker,water,paving,skies,gobo,tomleaf,lettuce,seedling,heart,reeds,cup,dill,clover,herb,backdrop,toad]
def run(i):
    try: J[i](); return J[i].__name__
    except Exception as e:
        import traceback; return J[i].__name__+' FAIL '+traceback.format_exc()[-400:]
if __name__=='__main__':
    want=sys.argv[1:]; ids=[i for i,j in enumerate(J) if not want or j.__name__ in want]
    with Pool(4) as p:
        for r in p.imap_unordered(run,ids,1): 
            if 'FAIL' in r: print(r)
