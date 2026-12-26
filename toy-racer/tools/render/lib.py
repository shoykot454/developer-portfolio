import bpy,numpy as np,math,sys,os
from mathutils import Matrix,Vector
R=np.random.default_rng(11); H=os.path.dirname(os.path.abspath(__file__))
def rr(a,b):return float(a+(b-a)*R.random())
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.use_denoising=True;S.cycles.max_bounces=4;S.cycles.use_adaptive_sampling=True;S.cycles.adaptive_threshold=.05;S.render.use_persistent_data=False;S.cycles.transparent_max_bounces=24;S.render.film_transparent=True;S.view_settings.view_transform='Standard'
    return S
def light(top=1.1,sun=2.6,sdir=(-.35,-.75,.9),ang=25):
    S=bpy.context.scene;w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;n=w.node_tree;bg=n.nodes['Background'];g=n.nodes.new('ShaderNodeTexGradient');tc=n.nodes.new('ShaderNodeTexCoord');m=n.nodes.new('ShaderNodeSeparateXYZ');r=n.nodes.new('ShaderNodeValToRGB')
    n.links.new(tc.outputs['Generated'],m.inputs[0]);a=n.nodes.new('ShaderNodeMath');a.operation='MULTIPLY_ADD';a.inputs[1].default_value=.5;a.inputs[2].default_value=.5;n.links.new(m.outputs[2],a.inputs[0]);n.links.new(a.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],bg.inputs[0]);r.color_ramp.elements[0].color=(.30,.32,.22,1);r.color_ramp.elements[1].color=(1,1,1,1);bg.inputs[1].default_value=top
    l=bpy.data.lights.new('s','SUN');l.energy=sun;l.angle=math.radians(ang);l.color=(1,.95,.86);o=bpy.data.objects.new('s',l);o.rotation_euler=(-Vector(sdir)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
def cam(w,h,res,look='front',cx=0,cz=None):
    S=bpy.context.scene;c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(w,h);c.clip_end=100;o=bpy.data.objects.new('c',c)
    if look=='front':o.location=(cx,-30,h/2 if cz is None else cz);o.rotation_euler=(math.pi/2,0,0)
    else:o.location=(0,0,30)
    S.collection.objects.link(o);S.camera=o;S.render.resolution_x,S.render.resolution_y=res;S.render.resolution_percentage=100
def img(p,cs='sRGB'):
    i=bpy.data.images.load(os.path.join(H,p));i.colorspace_settings.name=cs;return i
def mat_leaf(name,rough=.45,trans=.35,bump=.02,tint=(1,1,1),var=.25):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree;P=n.nodes['Principled BSDF'];N=n.nodes.new;L=n.links.new
    t=N('ShaderNodeTexImage');t.image=img(f'leaf/{name}.png');h=N('ShaderNodeTexImage');h.image=img(f'leaf/{name}_h.png','Non-Color')
    oi=N('ShaderNodeObjectInfo');hs=N('ShaderNodeHueSaturation');mr=N('ShaderNodeMapRange');mr.inputs[3].default_value=1-var;mr.inputs[4].default_value=1+var;L(oi.outputs['Random'],mr.inputs[0]);L(mr.outputs[0],hs.inputs['Value'])
    mh=N('ShaderNodeMapRange');mh.inputs[3].default_value=.475;mh.inputs[4].default_value=.515;L(oi.outputs['Random'],mh.inputs[0]);L(mh.outputs[0],hs.inputs['Hue']);L(t.outputs[0],hs.inputs['Color'])
    mx=N('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[2].default_value=(*tint,1);L(hs.outputs[0],mx.inputs[1]);L(mx.outputs[0],P.inputs['Base Color']);P.inputs['Roughness'].default_value=rough
    b=N('ShaderNodeBump');b.inputs['Strength'].default_value=.8;b.inputs['Distance'].default_value=bump;L(h.outputs[0],b.inputs['Height']);L(b.outputs[0],P.inputs['Normal'])
    T=N('ShaderNodeBsdfTranslucent');g=N('ShaderNodeMixRGB');g.blend_type='MULTIPLY';g.inputs[0].default_value=1;g.inputs[2].default_value=(1.9,1.7,.7,1);L(mx.outputs[0],g.inputs[1]);L(g.outputs[0],T.inputs[0]);a=N('ShaderNodeMixShader');a.inputs[0].default_value=trans;L(P.outputs[0],a.inputs[1]);L(T.outputs[0],a.inputs[2])
    X=N('ShaderNodeBsdfTransparent');q=N('ShaderNodeMixShader');L(t.outputs[1],q.inputs[0]);L(X.outputs[0],q.inputs[1]);L(a.outputs[0],q.inputs[2]);L(q.outputs[0],n.nodes['Material Output'].inputs[0]);return m
def mat(name,col,rough=.5,noise=None,**k):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree;P=n.nodes['Principled BSDF'];P.inputs['Base Color'].default_value=(*col,1);P.inputs['Roughness'].default_value=rough
    for a,v in k.items():P.inputs[a.replace('_',' ')].default_value=v
    if noise:
        c2,sc,bmp=noise;t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=6;x=n.nodes.new('ShaderNodeMixRGB');x.inputs[1].default_value=(*col,1);x.inputs[2].default_value=(*c2,1);r=n.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.38;r.color_ramp.elements[1].position=.62;n.links.new(t.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],x.inputs[0]);n.links.new(x.outputs[0],P.inputs['Base Color'])
        b=n.nodes.new('ShaderNodeBump');b.inputs['Distance'].default_value=bmp;n.links.new(t.outputs[0],b.inputs['Height']);n.links.new(b.outputs[0],P.inputs['Normal'])
    return m
def mesh(name,v,f,uv=None,m=None,smooth=True):
    d=bpy.data.meshes.new(name);d.from_pydata([tuple(map(float,q)) for q in v],[],f);
    if uv is not None:
        l=d.uv_layers.new();vi=np.empty(len(d.loops),int);d.loops.foreach_get('vertex_index',vi);l.data.foreach_set('uv',np.asarray(uv,float)[vi].ravel())
    if m:d.materials.append(m)
    if smooth:d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    d.update();return d
def leaf(name,m,bend=.5,cup=.3,wave=.05,twist=.2,seed=0,nw=12,nl=20):
    """x across, y along (0..1), z = upper side"""
    r=np.random.default_rng(seed);p1,p2=r.random(2)*6;v=[];uv=[];f=[]
    ang=0;y=z=0;prev=0
    for j in range(nl+1):
        t=j/nl
        if j:ang-=bend/nl*(.5+t);y+=math.cos(ang)/nl;z+=math.sin(ang)/nl
        tw=twist*math.sin(t*2.2+p1)*t
        for i in range(nw+1):
            s=i/nw*2-1;x=s*.5;h=cup*abs(s)**1.3*.32+wave*math.sin(t*11+p1+(s>0)*2)*s*s+wave*.5*math.sin(t*23+p2)*s*s;cx=x*math.cos(tw)-h*math.sin(tw);cz=x*math.sin(tw)+h*math.cos(tw)
            v.append((cx,y-cz*math.sin(ang),z+cz*math.cos(ang)));uv.append((i/nw,t))
            if i<nw and j<nl:q=j*(nw+1)+i;f.append((q,q+1,q+nw+2,q+nw+1))
    return mesh(name,v,f,uv,m)
def put(d,p,dirv,up=(0,0,1),s=1,sx=None,roll=0):
    y=Vector(dirv).normalized();z=Vector(up)-y*Vector(up).dot(y)
    if z.length<1e-3:z=Vector((0,-1,0))-y*Vector((0,-1,0)).dot(y)
    z.normalize();x=y.cross(z);M=Matrix((x,y,z)).transposed().to_4x4()@Matrix.Rotation(roll,4,'Y');M=Matrix.Translation(Vector(p))@M@Matrix.Diagonal((sx or s,s,s,1));o=bpy.data.objects.new(d.name,d);o.matrix_world=M;bpy.context.scene.collection.objects.link(o);return o
def tube(P,r0,r1,m,n=8):
    P=[Vector(p) for p in P];v=[];f=[];N=len(P);up=Vector((.31,.87,.2))
    for i,p in enumerate(P):
        t=(P[min(i+1,N-1)]-P[max(i-1,0)]).normalized();a=t.cross(up).normalized();b=t.cross(a);r=r0+(r1-r0)*i/(N-1)
        for k in range(n):q=k/n*2*math.pi;v.append(p+a*r*math.cos(q)+b*r*math.sin(q))
        if i<N-1:
            for k in range(n):f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    o=bpy.data.objects.new('t',mesh('t',v,f,None,m));bpy.context.scene.collection.objects.link(o);return o
def bez(a,b,c,n=12):
    a,b,c=map(Vector,(a,b,c));return [(1-t)**2*a+2*t*(1-t)*b+t*t*c for t in (i/(n-1) for i in range(n))]
GAIN=1.
def render(name,spp=40,normal=True,size=None,quality=90,wrapfix=False):
    from PIL import Image;from scipy.ndimage import distance_transform_edt as edt
    S=bpy.context.scene;S.cycles.samples=spp;vl=S.view_layers[0];vl.use_pass_normal=normal;S.render.threads_mode='FIXED';S.render.threads=int(os.environ.get('TH','4'))
    f=os.path.join(H,'out',name);im=S.render.image_settings
    if normal:
        try:im.media_type='MULTI_LAYER_IMAGE'
        except Exception:pass
        im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16';S.render.filepath=f+'.exr';bpy.ops.render.render(write_still=True)
        import OpenEXR;F=OpenEXR.File(f+'.exr');c={}
        for p in F.parts:
            for k,ch in p.channels.items():c[(p.name() or '')+'|'+k]=ch.pixels
        col=nor=None
        for k,a in c.items():
            if 'ombined' in k:col=a if a.ndim==3 else col;
            if 'ormal' in k:nor=a if a.ndim==3 else nor
        g=lambda t,l:[c[q] for q in c if t in q and q.split('.')[-1]==l][0]
        if col is None:col=np.dstack([g('ombined',l) for l in 'RGBA'])
        if nor is None:nor=np.dstack([g('ormal',l) for l in 'XYZ'])
        os.remove(f+'.exr')
    col=col.astype(float);a=np.clip(col[...,3],0,1);rgb=col[...,:3]/np.maximum(a,1e-3)[...,None]*GAIN
    s=np.where(rgb<.0031308,rgb*12.92,1.055*np.clip(rgb,0,4)**(1/2.4)-.055);s=np.clip(s,0,1)
    top=S.camera.rotation_euler[0]<.1
    n=nor.astype(float)/np.maximum(np.linalg.norm(nor,axis=2,keepdims=True),1e-4);n=np.dstack([n[...,0],n[...,1],n[...,2]]) if top else np.dstack([n[...,0],n[...,2],-n[...,1]])
    n[n[...,2]<0]*=-1
    if a.min()<.5: # bleed colour outwards so mip maps keep clean edges
        i=edt(a<.6,return_distances=False,return_indices=True);w=np.clip((a-.6)/.3,0,1)[...,None];s=s*w+s[i[0],i[1]]*(1-w);n=n*w+n[i[0],i[1]]*(1-w)
    n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-4)
    C=np.dstack([s,a])if a.min()<.5 else s
    Image.fromarray((C*255+.5).astype('uint8')).save(f+'.png');Image.fromarray((np.clip(n*.5+.5,0,1)*255+.5).astype('uint8')).save(f+'_n.png');print('done',name,flush=True)
