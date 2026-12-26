import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from lib import *
W=sys.argv[1];spp=int(sys.argv[2]) if len(sys.argv)>2 else 40;k=float(sys.argv[3]) if len(sys.argv)>3 else 1
S=reset();V=Vector
def L(n,c=5,**q):
    o={a:q.pop(a) for a in('rough','trans','bump','tint','var') if a in q};m=mat_leaf(n,**o);return [leaf(f'{n}{i}',m,bend=q.get('bend',.6)*rr(.5,1.5),cup=q.get('cup',.35)*rr(.4,1.3),wave=q.get('wave',.05),twist=q.get('tw',.4),seed=i) for i in range(c)]
pk=lambda a:a[int(R.random()*len(a))]
if W in('tomleaf','backdrop'):
    lf=L('tomato',5,bend=.75,cup=.35,wave=.05,rough=.52,bump=.016)+L('tomato2',4,bend=.9,cup=.4,wave=.055,rough=.52,bump=.016)+L('tomato3',4,bend=.8,cup=.35,wave=.05,rough=.52,bump=.016);st=mat('st',(.16,.26,.05),.5)
    def comp(p,d,s):
        d=V(d).normalized();e=V(p)+d*s*.72+V((0,0,-s*.26));m=V(p)+d*s*.45+V((0,0,s*.05));C=bez(p,m,e,16);tube(C,.013*s,.005*s,st,6)
        def lfl(i,sg,z):
            q=C[i];t=(C[min(i+1,15)]-C[i-1]).normalized();sd=t.cross(V((0,0,1)));sd=sd.normalized() if sd.length>1e-3 else V((1,0,0));v=(t*.55+sd*sg*rr(.9,1.4)+V((0,0,rr(-.45,.05))));q2=q+v.normalized()*.05*s;tube([q,q2],.005*s,.004*s,st,5);put(pk(lf),q2,v,V((rr(-.3,.3),-rr(.25,.9),rr(.5,1))),z*s,sx=z*s*rr(.85,1.1))
        for i,z in((3,.16),(5,.46),(7,.16),(9,.52),(12,.44)):
            for sg in(-1,1):lfl(i,sg,z*rr(.85,1.15))
        v=(C[15]-C[13]).normalized()+V((0,-.1,-.1));put(pk(lf),e,v,V((rr(-.2,.2),-.7,.8)),.60*s)
if W=='tomleaf':
    light();cam(1,1.15,(int(1780*k),int(2048*k)));tube(bez((0.02,0,-.05),(-.04,.0,.6),(.03,0,1.02),20),.014,.006,st)
    y=.12;i=0
    while y<1.06:
        a=(i%2)*math.pi+rr(-.5,.5) if i%3 else -math.pi/2+rr(-.6,.6);p=(-.02*math.sin(y*3),0,y);comp(p,(math.cos(a),math.sin(a)*.8,rr(.1,.45)),rr(.42,.56)*(1 if y<.85 else .72));y+=rr(.055,.085);i+=1
if W=='heart':
    light(sun=3);cam(1,1,(int(1536*k),)*2);lf=L('cuke',6,bend=.55,cup=-.18,wave=.03,rough=.5,bump=.009,trans=.3,tw=.25,var=.2);st=mat('st',(.22,.36,.10),.6)
    tube(bez((0,0,-.02),(.03,0,.4),(-.02,0,.8),16),.013,.007,st)
    for x,y,z,b,sc in((-.27,-.03,.23,.12,.44),(.28,.03,.30,.18,.46),(-.22,-.12,.60,.38,.44),(.22,-.10,.68,.5,.42),(-.02,-.2,.38,.22,.40),(.0,.05,.88,.72,.30),(.1,.15,.5,.4,.36)):
        a=(0,0,b);c=V((x,y,z));tube(bez(a,V(((x)*.5,y*.5,max(b,z)+.03)),c),.008,.006,st);d=V((x*1.0+rr(-.05,.05),-.25,-.45 if abs(x)>.1 else -.5));put(pk(lf),c-d.normalized()*sc*.30,d,(x*.4,-1,.75),sc)
if W=='seedling':
    light(sun=3);cam(1,1,(int(1280*k),)*2);lf=L('basil',6,bend=.8,cup=.45,wave=.02,rough=.36,bump=.012,trans=.4,tw=.2);st=mat('st',(.36,.50,.16),.45)
    tube(bez((0,0,-.02),(.02,0,.35),(-.01,0,.72),14),.017,.009,st)
    for n,(z,s,el) in enumerate(((.16,.34,.35),(.27,.42,.30),(.38,.46,.42),(.49,.44,.6),(.59,.38,.8),(.67,.28,1.1),(.72,.18,1.8))):
        for j in range(2 if n<6 else 3):
            a=n*1.25+j*math.pi*(1 if n<6 else .67)+.35;d=V((math.cos(a),math.sin(a),el));q=V((0,0,z));q2=q+d.normalized()*.07*(s/.36);tube([q,q2],.007,.006,st);put(pk(lf),q2,d,(0,-.55,1),s)
if W=='dill':
    light(sun=2.8);cam(1,1,(int(1536*k),)*2);lf=L('parsley',7,bend=.7,cup=.5,wave=.06,rough=.45,bump=.008);st=mat('st',(.26,.42,.10),.45)
    for q in range(17):
        a=q*2.4;o=rr(.05,.40)*(q/17)**.4;top=V((math.cos(a)*o*1.02,math.sin(a)*o*.7,rr(.5,.90)-o*.35));C=bez((math.cos(a)*.03,0,-.02),(top.x*.25,top.y*.25,top.z*.7),top,18);tube(C,.0075,.003,st,6)
        for i in range(7,18,2):
            for sg in(-1,1):
                t=(C[min(i+1,17)]-C[i-1]).normalized();sd=t.cross(V((0,-1,.3))).normalized();g=.19*(1.15-(i-7)/14);e=C[i]+(sd*sg+t*.5).normalized()*g*.62;tube([C[i],e],.003,.002,st,4)
                for u,w in((.35,.075),(.7,.08)):
                    b=C[i].lerp(e,u)
                    for h in(-1,1):put(pk(lf),b,((e-C[i]).normalized()*.7+t*h*.9),(rr(-.4,.4),-1,.6),w*rr(.8,1.3))
                put(pk(lf),e,(sd*sg+t*.4),(rr(-.4,.4),-1,.6),.11*rr(.8,1.2))
        put(pk(lf),C[17],t,(rr(-.4,.4),-1,.5),.13)
if W=='clover':
    light(sun=1.6,ang=60);cam(1.1,1.0,(int(1408*k),int(1280*k)));lf=L('clover',6,bend=.25,cup=.3,wave=.015,rough=.32,trans=.25);st=mat('st',(.22,.32,.10),.5);dr=mat('dr',(1,1,1),.02,Transmission_Weight=1,IOR=1.33);ds=bpy.data.meshes.new('d');import bmesh;bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=1);bm.to_mesh(ds);ds.materials.append(dr)
    for q in range(52):
        a=q*2.4;o=.46*(q/52)**.55;t=V((math.cos(a)*o,math.sin(a)*o*.6,.40+.30*(1-o)*rr(.6,1.2)+.40*math.sin(a)*o*1.5));tube(bez((t.x*.15,0,-.02),(t.x*.5,t.y*.5,t.z*.8),t),.005,.004,st,6);b=rr(0,6);nn=V((t.x*.5,-.75,1.)).normalized();e1=nn.cross(V((0,1,.2))).normalized();e2=nn.cross(e1);z=rr(.10,.15)
        for j in range(3):
            c=b+j*2.094;d=e1*math.cos(c)+e2*math.sin(c)+nn*.12;put(pk(lf),t,d,nn,z)
            for _ in range(2):u=put(ds,t+d.normalized()*z*rr(.3,.8)+nn*.012+V((rr(-.02,.02),0,rr(-.01,.01))),(0,1,0),(0,0,1),rr(.0022,.005))
if W=='cup':
    light(sun=2.2,ang=40);cam(1,1,(int(1024*k),)*2);lf=L('petal',6,bend=-.7,cup=.8,wave=.012,rough=.22,bump=.004,trans=.4,tw=.1,var=.06);hb=L('herb',3,bend=.8);st=mat('st',(.20,.32,.08),.55);an=mat('an',(.75,.42,.02),.6)
    c=V((0,0,.73));tube(bez((.03,0,-.02),(-.06,0,.4),c,20),.013,.009,st)
    for q in range(5):
        a=q*2*math.pi/5+.3;ax=V((.12,-.45,.9)).normalized();e1=ax.cross(V((0,1,0))).normalized();e2=ax.cross(e1);r=e1*math.cos(a)+e2*math.sin(a);put(pk(lf),c+r*.01,r*.95+ax*.42,ax-r*.5,.27,sx=.29);put(pk(hb),c-ax*.01,r+ax*.1,ax,.10)
        for j in range(6):
            b=a+j*.21;rj=e1*math.cos(b)+e2*math.sin(b);h=c+rj*rr(.02,.055)+ax*rr(.05,.075);tube([c,h],.0022,.002,an,4);tube([h,h+ax*.012],.005,.004,an,6)
    for x,z,s in((-1,.3,.2),(1,.42,.17),(1,.12,.24),(-1,.08,.22)):put(pk(hb),(0,0,z),(x,-.3,.45),(0,-.6,1),s,sx=s*.7)
if W=='reeds':
    light(sun=1.7,ang=50,sdir=(-.3,-.5,1));cam(.75,1,(int(1536*k),int(2048*k)));dr=mat('dr',(.9,.95,1),.05,Specular_IOR_Level=1.0,Metallic=.2);cat=mat('cat',(.15,.06,.025),.85,noise=((.26,.12,.05),60,.004));st=mat('st',(.20,.32,.09),.5)
    import bmesh;ds=bpy.data.meshes.new('d');bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=6,radius=1);bm.to_mesh(ds);ds.materials.append(dr)
    ms=[]
    for i in range(5):
        c=(rr(.10,.17),rr(.26,.36),rr(.035,.07));m=mat(f'b{i}',c,.34);n=m.node_tree;P=n.nodes['Principled BSDF'];tc=n.nodes.new('ShaderNodeTexCoord');mp=n.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(26,1.2,1);t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=1.;t.inputs['Detail'].default_value=5;x=n.nodes.new('ShaderNodeMixRGB');x.inputs[1].default_value=(*[v*.55 for v in c],1);x.inputs[2].default_value=(*[min(1,v*1.7) for v in c],1);l=n.links.new;l(tc.outputs['UV'],mp.inputs[0]);l(mp.outputs[0],t.inputs[0]);l(t.outputs[0],x.inputs[0]);l(x.outputs[0],P.inputs['Base Color']);b=n.nodes.new('ShaderNodeBump');b.inputs['Distance'].default_value=.003;l(t.outputs[0],b.inputs['Height']);l(b.outputs[0],P.inputs['Normal']);tr=n.nodes.new('ShaderNodeBsdfTranslucent');tr.inputs[0].default_value=(c[0]*2.6,c[1]*2,c[2],1);mx=n.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.3;l(P.outputs[0],mx.inputs[1]);l(tr.outputs[0],mx.inputs[2]);l(mx.outputs[0],n.nodes['Material Output'].inputs[0]);ms.append(m)
    def blade(x,y,h,ln,w,m,droop):
        n=34;v=[];f=[];uv=[];p=V((x,y,-.02));an=math.pi/2-ln*.3;side=1 if ln>0 else -1;fa=rr(-.9,.9);dy=rr(-.25,.1)
        for j in range(n+1):
            t=j/n;an2=math.pi/2-ln*(.25+.9*t)-side*droop*max(0,t-.55)**1.5*7;
            if j:p=p+V((math.cos(an2),dy*t,math.sin(an2)))*h/n
            ww=w*min(1,(1-t)*2.6)**.8*(.75+.5*min(1,t*3))*.5;tw=fa+t*1.1;X=V((math.sin(an2)*math.cos(tw),math.sin(tw),-math.cos(an2)*math.cos(tw)));Z=V((0,-1,0))*.18*w
            for i,s in enumerate((-1,0,1)):v.append(p+X*ww*s+(Z*(1-(1-t)*0) if s==0 else V((0,0,0))));uv.append((i/2,t*h))
            if j<n:
                for i in range(2):q=j*3+i;f.append((q,q+1,q+4,q+3))
            if j>3 and R.random()<.09:put(ds,p+X*ww*rr(-1,1)+V((0,-.004,0)),(0,1,0),(0,0,1),rr(.0011,.0030))
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('b',mesh('b',v,f,uv,m)))
    for q in range(30):
        x=rr(-.17,.17);blade(x,rr(-.12,.12),rr(.45,1.02),x*1.1+rr(-.25,.25),rr(.018,.042),pk(ms),rr(0,1.0))
    for q in range(40):
        x=rr(-.2,.2);blade(x,rr(-.12,.12),rr(.25,.7),x*1.3+rr(-.4,.4),rr(.006,.014),pk(ms),rr(.4,1.4))
    for x,z in((-.09,.84),(.12,.72)):
        tube(bez((x*.4,0,0),(x*.6,0,.5),(x,0,z+.10),20),.006,.003,st);tube([(x-.001,0,z-.06),(x,-.0,z-.052),(x,0,z+.045),(x,0,z+.053)],.017,.0165,cat,20)
        cb=bpy.data.meshes.new('cb');bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=20,v_segments=12,radius=1);bm.to_mesh(cb);cb.materials.append(cat);cb.polygons.foreach_set('use_smooth',[True]*len(cb.polygons))
        for zz in(z-.06,z+.053):put(cb,(x,0,zz),(0,0,1),(0,-1,0),.017,sx=.017)
if W=='backdrop': # wall of tomato plants, repeats sideways
    light(top=.9,sun=4,sdir=(-.5,-.6,1),ang=6);w=4.;cam(w,w,(int(2048*k),)*2);red=mat('red',(.72,.035,.012),.22,Coat_Weight=.6);gr=mat('gr',(.25,.36,.06),.25);bam=mat('bam',(.42,.27,.12),.6,noise=((.6,.42,.2),9,.01));import bmesh;ds=bpy.data.meshes.new('d');bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=24,v_segments=16,radius=1);bm.to_mesh(ds);[setattr(p,'use_smooth',True) for p in ds.polygons];dg=ds.copy();ds.materials.append(red);dg.materials.append(gr);dk=mat('dk',(.012,.022,.006),1)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('bk',mesh('bk',[(-9,1.5,-3),(9,1.5,-3),(9,1.5,9),(-9,1.5,9)],[(0,1,2,3)],None,dk)))
    base=set(bpy.context.scene.collection.objects)
    for q in range(230):comp((rr(-2,2),rr(-.3,1),rr(-.3,4.3)),(rr(-1,1),-rr(.2,1),rr(-.1,.5)),rr(.55,.85))
    for x in(-1.5,-.45,.6,1.6):tube([(x,-.05,-.5),(x+.05,-.05,4.5)],.03,.028,bam,10)
    for q in range(26):
        x,z=rr(-2,2),rr(0,4)
        for j in range(int(rr(2,6))):o=put(dg if R.random()<.2 else ds,(x+rr(-.12,.12),-.55+rr(-.1,.1),z-j*.08),(0,1,0),(0,0,1),rr(.055,.10))
    for o in set(bpy.context.scene.collection.objects)-base-{S.camera}:
        for sx in(-1,1):
            if o.type=='MESH' and o.name!='bk':
                p=o.matrix_world.translation.x if o.name[0]!='t' else (sum(v.co.x for v in o.data.vertices)/len(o.data.vertices) if len(o.data.vertices) else 0)
                if sx*p>0.7:c=o.copy();c.matrix_world=Matrix.Translation((-sx*w,0,0))@o.matrix_world;S.collection.objects.link(c)
if W=='vine': # two tall plants trained up strings, leaves hanging: used from the middle distance outwards
    import bmesh
    light(top=.95,sun=4.2,sdir=(-.55,-.55,1),ang=5);cam(2,2,(int(2048*k),)*2);lf=L('vine',8,bend=.7,cup=.35,wave=.03,rough=.42,bump=.010,trans=.45,var=.32)+L('vine2',5,bend=.85,cup=.4,wave=.035,rough=.42,bump=.010,trans=.45,var=.32);st=mat('st',(.20,.30,.07),.5);red=mat('red',(.42,.018,.006),.2,Coat_Weight=.5);gr=mat('gr',(.17,.25,.04),.25);yl=mat('yl',(.60,.36,.005),.5)
    ds=bpy.data.meshes.new('d');bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=24,v_segments=16,radius=1);bm.to_mesh(ds);[setattr(q,'use_smooth',True) for q in ds.polygons];dg=ds.copy();ds.materials.append(red);dg.materials.append(gr);fv=[(0,0,0)];ff=[]
    for j in range(5):
        a=j*2*math.pi/5;c=len(fv);fv+=[(math.cos(a-.35)*.6,math.sin(a-.35)*.6,.10),(math.cos(a)*1.0,math.sin(a)*1.0,.05),(math.cos(a+.35)*.6,math.sin(a+.35)*.6,.10)];ff.append((0,c,c+1,c+2))
    fm=mesh('f',fv,ff,None,yl)
    for cx in(-.5,.5):
        sx=lambda z:cx+.035*math.sin(z*4+cx*5)
        tube([(sx(z),0,z) for z in np.linspace(-.05,1.93,40)],.013,.005,st)
        z=.0;i=0
        while z<1.97:
            a=i*2.4+rr(-.4,.4);ln=rr(.10,.27)*(1 if z<1.6 else .65);d=V((math.cos(a),math.sin(a)*.8-.25,rr(.15,.6))).normalized();o=V((sx(z),0,z));e=o+d*ln;e.x=cx+max(-.36,min(.36,e.x-cx));tube(bez(o,o+d*ln*.6+V((0,0,.04)),e,8),.0055,.0035,st,6)
            for g in range(3 if R.random()<.6 else 1):
                s=rr(.17,.27)*(1 if g==0 else .74)*(1 if z<1.6 else .7);v=V((d.x*.55+rr(-.25,.25)+(0 if g==0 else (.7 if g==1 else -.7)),-rr(.05,.45),-rr(.55,1.2)));put(pk(lf),e,v,(d.x*.5+rr(-.45,.45),-1,rr(.15,.8)),s,sx=s*rr(.9,1.15))
            z+=rr(.020,.040);i+=1
        for q in range(6):
            z=.14+q*.29+rr(-.05,.05);x=sx(z)+rr(-.24,.24);un=R.random()<.25;tube(bez((sx(z),-.02,z+.05),(x,-.26,z+.10),(x,-.30,z-.12)),.005,.004,st,6)
            for j in range(int(rr(3,7))):put(dg if un or R.random()<.15 else ds,(x+(.030 if j%2 else -.030)+rr(-.01,.01),-.31+rr(-.02,.02),z+.05-j*.036),(0,1,0),(0,0,1),rr(.021,.036))
        for q in range(9):z=rr(.1,1.8);put(fm,(sx(z)+rr(-.3,.3),-.34,z),(0,.2,1),(rr(-.4,.4),-1,.3),rr(.026,.042))
if W=='trees': # misty row of willows and alders for the horizon behind the creek, repeats sideways
    light(top=1.3,sun=1.6,sdir=(-.3,-.5,1),ang=40);w=8.;cam(w,2.6,(int(4096*k),int(1331*k)));bk=mat('bk',(.07,.06,.045),.9);gs=[mat(f'g{j}',c,.6) for j,c in enumerate(((.055,.095,.035),(.075,.12,.045),(.05,.08,.045)))]
    def tree(seed,H,wil,m):
        r=np.random.default_rng(seed);tips=[]
        def br(p,d,l,t,n):
            P=[V(p)]
            for q in range(6):d=(d+V(r.normal(0,.13,3))+V((0,0,.05 if n>1 else (-.16 if wil else 0)))).normalized();P.append(P[-1]+d*l/6)
            o=tube(P,t,t*.45,bk,7);objs.append(o);tips.extend((x,n) for x in P[2:] if n<3)
            if n:
                for q in (2,3,4,5,6):
                    a=r.random()*6.3;e=(d*.7+V((math.cos(a),math.sin(a),.25))*.75).normalized();br(P[q],e,l*r.uniform(.45,.7),t*.42,n-1)
        objs=[];br((0,0,-.1),V((0,0,1)),H*.52,.045*H,3)
        T=np.array([tuple(x) for x,n in tips]);n=16000;c=T[r.integers(0,len(T),n)]+r.normal(0,.045,(n,3))*H*.6;c[:,2]-=(r.random(n)**2*.22*H if wil else 0);a=r.normal(0,1,(n,3));a[:,2]-=(2.2 if wil else .5);a/=np.linalg.norm(a,axis=1)[:,None];b=np.cross(a,r.normal(0,1,(n,3)));b/=np.linalg.norm(b,axis=1)[:,None];L=(r.uniform(.022,.045,n)*(1.25 if wil else 1))[:,None];Wd=L*(.16 if wil else .34)
        v=np.stack([c,c+a*L*.5+b*Wd,c+a*L,c+a*L*.5-b*Wd],1).reshape(-1,3);f=[(4*q,4*q+1,4*q+2,4*q+3) for q in range(n)];lv=bpy.data.objects.new('lv',mesh('lv',v,f,None,m,False));S.collection.objects.link(lv);return objs+[lv]
    proto=[tree(q*7+3,h,wl,gs[q%3]) for q,(h,wl) in enumerate(((1.9,1),(1.5,0),(2.1,0),(1.3,1),(1.7,0)))]
    for i in range(24):
        x=-w/2+(i+rr(.1,.9))*w/24;y=rr(0,2.4);Q=proto[i%5];sc=rr(.72,1.08);M=Matrix.Rotation(rr(0,6.3),4,'Z')@Matrix.Scale(sc,4)
        for dx in(-w,0,w):
            if abs(x+dx)<w/2+1.2:
                for o in Q:c=o.copy();c.matrix_world=Matrix.Translation((x+dx,y,0))@M;S.collection.objects.link(c)
    for Q in proto:
        for o in Q:o.hide_render=True;o.location.x+=0
    for o in S.collection.objects:
        if o.type=='MESH' and o not in sum(proto,[]):o.hide_render=False
import lib;lib.GAIN={'tomleaf':1.75,'heart':1.45,'seedling':1.45,'dill':1.8,'clover':1.8,'cup':1.3,'reeds':1.35,'backdrop':1.5,'vine':2.0,'trees':1.6}[W]
render(W,spp)
