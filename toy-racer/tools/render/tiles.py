import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from lib import *;import lib
W=sys.argv[1];spp=int(sys.argv[2]);k=float(sys.argv[3]);S=reset();V=Vector
import bmesh
from mathutils import noise as mn
def lump(seed,sub=4,amp=.25,fr=1.3,flat=.7,fine=.06):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);o=V((seed*3.1,seed*1.7,seed))
    for v in bm.verts:c=v.co.copy();v.co=c*(1+amp*mn.noise(c*fr+o)+fine*mn.noise(c*5+o));v.co.z*=flat
    d=bpy.data.meshes.new('l');bm.to_mesh(d);bm.free();d.polygons.foreach_set('use_smooth',[True]*len(d.polygons));return d
T=4. # tile size
def wrap(d,x,y,z,s,rot,rad):
    for ox in(-T,0,T):
        for oy in(-T,0,T):
            X,Y=x+ox,y+oy
            if abs(X)<T/2+rad and abs(Y)<T/2+rad:
                o=bpy.data.objects.new('i',d);o.matrix_world=Matrix.Translation((X,Y,z))@rot@Matrix.Diagonal((*s,1));S.collection.objects.link(o)
def rot(a=9,b=0):return Matrix.Rotation(rr(0,6.28),4,'Z')@Matrix.Rotation(rr(-b,b),4,'X')@Matrix.Rotation(rr(-b,b),4,'Y')
cam(T,T,(int(2048*k),)*2,'top')
gnd=lambda m,z=0:S.collection.objects.link(bpy.data.objects.new('g',mesh('g',[(-9,-9,z),(9,-9,z),(9,9,z),(-9,9,z)],[(0,1,2,3)],None,m)))
if W=='pebbles':
    light(top=1.0,sun=1.2,sdir=(-.4,.5,1),ang=60);cs=[(.21,.20,.19),(.30,.27,.24),(.13,.13,.14),(.36,.27,.20),(.24,.25,.27),(.42,.38,.33),(.28,.19,.14)];P=[]
    for i,c in enumerate(cs):
        m=mat(f'p{i}',c,.35,noise=(tuple(v*1.9 for v in c),rr(5,14),.006));
        for q in range(3):d=lump(i*3+q,4,.28,1.1,.62,.03);d.materials.append(m);P.append(d)
    gnd(mat('g',(.05,.045,.04),.9,noise=((.12,.10,.08),30,.02)),-.03)
    pts=[]
    for r0,r1,n in((.26,.36,16),(.15,.24,90),(.08,.14,420),(.035,.07,2600)):
        for _ in range(n*6):
            if n<=0:break
            x,y,r=rr(-2,2),rr(-2,2),rr(r0,r1);ok=True
            for a,b,c in pts:
                dx=abs(a-x);dy=abs(b-y);dx=min(dx,T-dx);dy=min(dy,T-dy)
                if dx*dx+dy*dy<((r+c)*.86)**2:ok=False;break
            if not ok:continue
            n-=1;pts.append((x,y,r));wrap(P[int(R.random()*len(P))],x,y,r*.18,(r*rr(.95,1.25),r*rr(.8,1.02),r),rot(9,.25),.5)
    lib.GAIN=.62
if W=='soil':
    light(top=.9,sun=2.2,sdir=(-.5,.45,.8),ang=35);ms=[mat(f's{i}',c,1.,noise=(tuple(v*2.1 for v in c),18,.03)) for i,c in enumerate([(.098,.046,.024),(.078,.036,.019),(.112,.054,.028),(.066,.031,.017)])];P=[]
    for i in range(12):d=lump(i,4,.55,1.7,.75,.28);d.materials.append(ms[i%4]);P.append(d)
    st=mat('st',(.30,.27,.23),.7,noise=((.45,.40,.34),9,.01));sm=lump(40,3,.25);sm.materials.append(st);bk=mat('bk',(.22,.13,.06),.8);gnd(ms[1],-.02)
    for r0,r1,n in((.09,.15,150),(.05,.09,900),(.022,.05,4600),(.010,.022,8000)):
        for _ in range(n):x,y,r=rr(-2,2),rr(-2,2),rr(r0,r1);wrap(P[int(R.random()*12)],x,y,r*rr(-.1,.3),(r*rr(.8,1.3),r,r),rot(9,3),.3)
    for _ in range(14):r=rr(.010,.022);wrap(sm,rr(-2,2),rr(-2,2),.05,(r,r,r),rot(),.2)
    cy=bpy.data.meshes.new('c');b=bmesh.new();bmesh.ops.create_cone(b,segments=6,radius1=1,radius2=.7,depth=2);b.to_mesh(cy);cy.materials.append(bk)
    for _ in range(12):wrap(cy,rr(-2,2),rr(-2,2),.09,(.007,.007,rr(.05,.16)),Matrix.Rotation(rr(0,6.3),4,'Z')@Matrix.Rotation(1.5,4,'X'),.3)
    lib.GAIN=1.5
if W=='moss':
    light(top=.9,sun=2.4,sdir=(-.5,.4,.9),ang=35);cs=[(.10,.17,.025),(.16,.23,.03),(.24,.29,.05),(.07,.11,.02),(.20,.17,.05)];P=[]
    for i,c in enumerate(cs):
        m=mat(f'm{i}',c,.8)
        for q in range(3):
            v=[];f=[]
            for b in range(16):
                a=rr(0,6.28);l=rr(.6,1.1);t=rr(.2,1.1);d=V((math.cos(a)*math.sin(t),math.sin(a)*math.sin(t),math.cos(t)));s=d.cross(V((0,0,1.01))).normalized()*.085
                for h in range(3):
                    p=d*l*h/3;n=len(v);g=s*(1-h/3.3);u=d*.42;up=V((0,0,.12))
                    v+=[p-g*.4,p+g*.4,p+u*.6+g*2.2+up,p+u,p+u*.6-g*2.2+up];f+=[(n,n+1,n+2,n+3,n+4)]
            dd=mesh('t',v,f,None,m,False);P.append(dd)
    gnd(mat('g',(.05,.06,.015),1),0)
    for _ in range(9000):
        x,y=rr(-2,2),rr(-2,2);A=2*math.pi/T;h=.5+.25*(math.sin(x*A*2+1)*math.sin(y*A*2)+math.sin(x*A*3+y*A*2)*.7+math.sin(x*A*5-y*A*4+2)*.5);q=int(min(4.99,max(0,h*4+rr(-.9,.9))));s=rr(.045,.085);wrap(P[q*3+int(R.random()*3)],x,y,h*.12,(s,s,s),rot(9,.3),.12)
    lib.GAIN=1.6
if W=='herb':
    light(top=.9,sun=3,sdir=(-.5,.4,.9),ang=20);m=[mat_leaf('basil',rough=.4,trans=.35,bump=.012,var=.3)];lf=[leaf(f'b{i}',m[0],bend=.7,cup=.4,wave=.03,seed=i,nw=8,nl=12) for i in range(6)];gnd(mat('g',(.02,.025,.008),1),-.3)
    for _ in range(420):
        x,y,z=rr(-2,2),rr(-2,2),rr(-.25,.15);a=rr(0,6.28);sc=rr(.18,.34)*(1+z)
        for n in range(3):
            for j in range(2):
                b=a+n*1.57+j*math.pi;s=sc*(1-.28*n);d=V((math.cos(b),math.sin(b),.15+.35*n));o=d.normalized();u=V((0,0,1));Z=(u-o*u.dot(o)).normalized();X=o.cross(Z);M=Matrix((X,o,Z)).transposed().to_4x4();wrap(lf[int(R.random()*6)],x,y,z+n*.04,(s,s,s),M,.4)
    lib.GAIN=1.5
render(W,spp)
