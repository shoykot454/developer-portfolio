import numpy as np;from PIL import Image;from scipy.ndimage import gaussian_filter as gf,zoom
A='../dl/aframe-enviropacks/package/asset/';B='../dl/com.mavrodiev.asset-library/package/';O='full/'
R=np.random.default_rng(3);ld=lambda f:np.array(Image.open(f).convert('RGB')).astype(np.float32)/255
sv=lambda a,n:Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(O+n+'.png')
lum=lambda a:a@np.array([.3,.59,.11],np.float32)
# --- wood: six real boards, one per vertical slot
W=A+'brown_planks_04_2k_jpg/brown_planks_04_';d=ld(W+'diff_2k.jpg');import glob;n=ld(glob.glob(W+'nor*')[0]);r=ld(W+'rough_2k.jpg')
row=lum(d).mean(1);dark=np.array(Image.fromarray((row*255).astype('uint8')[None]))[0]/255.
cut=[i for i in range(2048) if row[i]==row[max(0,i-120):i+121].min() and row[i]<row.mean()*.72];print('gaps',cut)
S=512;L=3072;D=np.zeros((L,S*6,3),np.float32);N=D.copy()
gaps=cut if len(cut)>=6 else list(range(38,2048,341));gaps=gaps+[gaps[0]+2048]
fib=gf(R.standard_normal((L,S*6)),(60,.8),mode='wrap');fib/=fib.std();fib2=gf(R.standard_normal((L,S*6)),(14,.6),mode='wrap');fib2/=fib2.std()
for k in range(6):
    a,b=gaps[k%len(gaps[:-1])],gaps[k%len(gaps[:-1])+1];ix=np.arange(a+18,b-16)%2048
    for src,dst in((d,D),(n,N)):
        c=np.rot90(src[ix],1);im=Image.fromarray((c*255).astype('uint8')).resize((S,L),Image.LANCZOS);dst[:,k*S:(k+1)*S]=np.array(im)/255.
    p=D[:,k*S:(k+1)*S];m=gf(lum(p),(400,120),mode='wrap')[...,None];p*=(.5/m)      # flatten large lighting
# normal rotated by 90deg: (x,y)->(-y,x)
nx,ny=N[...,0]*2-1,N[...,1]*2-1;N2=np.dstack([-ny,nx,np.ones_like(nx)])
l=lum(D);sat=D/np.maximum(l,.02)[...,None]
for k in range(6): # drop the saw marks that run across the grain
    q=l[:,k*S:(k+1)*S];q-=(gf(q,(.6,30))-gf(q,(26,30)))*.95
N2[...,1]*=.25
tone=lambda l,c,k:np.clip(np.array(c)[None,None]*((l/.5)**k)[...,None]*(sat**.75),0,1)
l=l*(1+.045*fib+.035*fib2);sv(tone(l,[.80,.60,.425],1.05),'wood')
h=l;gx=np.gradient(gf(h,.7),axis=1)*5;N2[...,0]-=gx;N2/=np.linalg.norm(N2,axis=2,keepdims=True);sv(N2*.5+.5,'wood_n')
sv(np.clip(.62+(.5-l)*1.1,0,1),'wood_r')
# --- stone: grey wet granite from a scanned rock face + lichen specks
q=A+'rock_05_2k_jpg/rock_05_';d=ld(q+'diff_2k.jpg');n=ld(q+'nor_2k.jpg');l=lum(d);l=l/gf(l,160,mode='wrap')*.5;g=l[...,None]*(d/np.maximum(lum(d),.02)[...,None])**.35
m=ld(A+'mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg');ml=lum(m)[...,None];k=np.clip((gf(lum(np.roll(m,300,0)),14,mode='wrap')-.42)*7,0,1)[...,None]*.35
s=np.clip((g-.5)*1.45+.5,0,1)*np.array([1.0,.985,.95]);s=s*(1-k)+(ml*np.array([1.05,1.05,.95])+.08)*k;sv(s*.98,'stone');sv(n,'stone_n')
# --- terracotta, rust: photo grain tinted
c=ld(B+'Textures/PolyHaven/plaster_grey_04/plaster_grey_04_diff_1k.jpg');l=lum(c);l=l/l.mean();l2=lum(ld(B+'Textures/PolyHaven/coast_sand_01/coast_sand_01_diff_1k.jpg'));l2=l2/gf(l2,60,mode='wrap')
t=np.array([.70,.41,.275])[None,None]*((l**.9)*(l2**.45))[...,None];w=np.clip((l-1.06)*5,0,1)[...,None]*.35;t=t*(1-w)+np.array([.80,.62,.50])*w;sv(t,'terracotta')
nn=ld(glob.glob(B+'Textures/PolyHaven/plaster_grey_04/*nor_gl*.jpg')[0]);n3=ld(glob.glob(B+'Textures/PolyHaven/coast_sand_01/*nor_gl*.jpg')[0]);z=(nn-.5)+(n3-.5)*.5;z[...,2]=.5;sv(z+.5,'terracotta_n')
q=A+'rock_05_2k_jpg/rock_05_';l=lum(d);l=l/l.mean();r1=np.clip((gf(l,3)-.95)*3+.5,0,1)[...,None];u=(np.array([.40,.17,.075])*(1-r1)+np.array([.66,.36,.17])*r1)*(l[...,None]**.9);sv(u,'rust');sv(n,'rust_n')
# --- paving: worn slabs with mossy joints
N0=2048;base=ld(B+'Textures/PolyHaven/floor_tiles_08/floor_tiles_08_diff_1k.jpg');base=np.array(Image.fromarray((base*255).astype('uint8')).resize((2048,2048),Image.LANCZOS))/255.;bl=lum(base)[...,None];sv(np.clip((bl*.5+base*.5)*np.array([1.02,.92,.80])*1.0,0,1),'paving');nb=Image.open(glob.glob(B+'Textures/PolyHaven/floor_tiles_08/*nor_gl*.jpg')[0]).convert('RGB').resize((2048,2048),Image.LANCZOS);nb.save(O+'paving_n.png')
# --- skies from a captured HDR sky
def hdr(f):
    b=open(f,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);h,w=int(b[i:j].split()[1]),int(b[i:j].split()[3]);p=j+1;o=np.zeros((h,w,4),np.uint8);b=np.frombuffer(b,np.uint8)
    for y in range(h):
        p+=4
        for c in range(4):
            x=0
            while x<w:
                v=int(b[p]);p+=1
                if v>128:o[y,x:x+v-128,c]=b[p];p+=1;x+=v-128
                else:o[y,x:x+v,c]=b[p:p+v];p+=v;x+=v
    return o[...,:3]*np.ldexp(1.,o[...,3].astype(int)-136)[...,None]
s=hdr(B+'HDRIs/kloofendal_48d_partly_cloudy_puresky_2k.hdr').astype(np.float32);print('sky',s.shape,np.percentile(s,[5,50,95,99]))
np.save('full/sky.npy',s);u=s[:640]/np.percentile(s[:500],80);u=u/(1+u*.35);sv(np.clip(u,0,1)**(1/2.2),'day')
l=lum(u);b=u[...,2]/np.maximum(u[...,0],1e-3);cl=np.clip((2.4-b)/1.6,0,1);cl=gf(cl,2)
st=.13+.50*np.clip(l,0,1.1)*cl+.10*gf(cl,30);t=np.linspace(0,1,640)[:,None]**1.5;st=st*(1-t*.45)+.42*t*.8;sv(np.clip(st[...,None]*np.array([.86,.98,1.16]),0,1)**(1/2.2),'storm')
