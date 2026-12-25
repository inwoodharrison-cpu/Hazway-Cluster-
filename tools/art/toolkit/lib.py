import bpy, math, sys, os, time, numpy as np, cv2
from mathutils import Vector
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','fonts-src','')
COL=dict(pink=(1.0,.02,.36),lime=(.45,1.0,.0),teal=(.0,1.0,.62),blue=(0.0,.30,1.0),ice=(.02,.80,1.0),orange=(1.0,.22,.0),red=(1.0,.012,.03),green=(.02,1.0,.06),purple=(.42,.03,1.0),white=(.85,.93,1.0),amber=(1.0,.33,.01))
def reset(bg=(0,0,0),s=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
    b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value=(*bg,1); b.inputs[1].default_value=s
    nt=w.node_tree; lp=nt.nodes.new('ShaderNodeLightPath'); mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY_ADD'; mu.inputs[1].default_value=-s; mu.inputs[2].default_value=s
    nt.links.new(lp.outputs['Is Camera Ray'],mu.inputs[0]); nt.links.new(mu.outputs[0],b.inputs[1])
    return sc
def link(o): bpy.context.scene.collection.objects.link(o); return o
_m={}
def mat(name,col=(.5,.5,.5),metal=0,rough=.4,emit=None,es=0,trans=0,ior=1.45,coat=0,aniso=0,bump=0,bscale=200):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    I=b.inputs; I['Base Color'].default_value=(*col,1); I['Metallic'].default_value=metal; I['Roughness'].default_value=rough
    I['IOR'].default_value=ior; I['Transmission Weight'].default_value=trans; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.04
    I['Anisotropic'].default_value=aniso
    if emit: I['Emission Color'].default_value=(*emit,1); I['Emission Strength'].default_value=es
    if bump:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=3
        k=nt.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value=bump; k.inputs['Distance'].default_value=.01
        nt.links.new(n.outputs[0],k.inputs['Height']); nt.links.new(k.outputs[0],I['Normal'])
    return m
def emi(name,col,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=s
    nt.links.new(e.outputs[0],o.inputs[0]); return m
_f={}
def font(n):
    p=F+n
    if p not in _f or _f[p] not in bpy.data.fonts[:]: _f[p]=bpy.data.fonts.load(p)
    return _f[p]
def text(s,size,loc,m,f='Michroma-Regular.ttf',ex=0,bev=0,off=0,al='CENTER',rot=(math.pi/2,0,0),sp=1,side=None,fill='BOTH'):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.font=font(f); c.size=size; c.extrude=ex; c.bevel_depth=bev; c.bevel_resolution=3; c.offset=off
    c.align_x=al; c.align_y='CENTER'; c.space_character=sp; c.resolution_u=12; c.fill_mode=fill
    o=link(bpy.data.objects.new('t',c)); o.location=loc; o.rotation_euler=rot; c.materials.append(m); return o
def mesh(v,f,m,loc=(0,0,0),rot=(0,0,0),smooth=False,bevel=0,seg=3):
    d=bpy.data.meshes.new('m'); d.from_pydata(v,[],f); d.update(); d.materials.append(m)
    if smooth: d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    o=link(bpy.data.objects.new('m',d)); o.location=loc; o.rotation_euler=rot
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'
    return o
def box(sx,sy,sz,m,loc=(0,0,0),rot=(0,0,0),bevel=0):
    x,y,z=sx/2,sy/2,sz/2
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    return mesh(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,loc,rot,bevel=bevel)
def lathe(prof,m,loc=(0,0,0),rot=(0,0,0),n=256,smooth=True,a0=0,a1=2*math.pi):
    """prof: closed list of (r,y); axis Y (towards the camera)"""
    full=abs(a1-a0-2*math.pi)<1e-6; k=n if full else n+1; v=[];f=[];p=len(prof)
    for i in range(k):
        a=a0+(a1-a0)*i/n
        for r,y in prof: v.append((r*math.sin(a),y,r*math.cos(a)))
    for i in range(n):
        j=(i+1)%k
        for q in range(p): f.append((i*p+q,i*p+(q+1)%p,j*p+(q+1)%p,j*p+q))
    if not full: f+= [tuple(range(p))[::-1], tuple((k-1)*p+q for q in range(p))]
    o=mesh(v,f,m,loc,rot); o.data.polygons.foreach_set('use_smooth',[smooth]*len(o.data.polygons))
    if smooth:
        e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=math.radians(28)
    return o
def curve(pts,m,r,cyc=False,loc=(0,0,0),rot=(0,0,0)):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4
    s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_cyclic_u=cyc; c.materials.append(m); o=link(bpy.data.objects.new('c',c)); o.location=loc; o.rotation_euler=rot; return o
def area(loc,to,sx,sy,p,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=p; l.color=col
    o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def cam(loc,to,lens=50,f=None,focus=None,shift=(0,0)):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.shift_x,c.shift_y=shift; o=link(bpy.data.objects.new('c',c)); o.location=loc
    o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.camera=o
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length
    return o
def render(name,scale=None,spp=None,bounces=8,bloom=.5,exp=1.0,sat=1.08):
    sc=bpy.context.scene; hi=os.environ.get('HI'); scale=scale or (100 if hi else 40); spp=spp or (30 if hi else 36)
    r=sc.render; r.engine='CYCLES'; r.resolution_x=1920; r.resolution_y=720; r.resolution_percentage=scale
    c=sc.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=bounces; c.transmission_bounces=bounces; c.transparent_max_bounces=24; c.sample_clamp_indirect=6; c.caustics_reflective=False; c.caustics_refractive=False
    r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_depth='16'; r.filepath='/tmp/br/%s.exr'%name; t=time.time()
    bpy.ops.render.render(write_still=True)
    os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
    im=read('/tmp/br/%s.exr'%name); out='%s%s.png'%(name,'' if hi else '_t'); cv2.imwrite(out,grade(im,bloom,exp,sat)); print('DONE',out,round(time.time()-t),'s')
def read(p):
    i=bpy.data.images.load(p); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); return a.reshape(h,w,4)[::-1,:,2::-1].copy()
def grade(im,bloom=.5,exp=1.0,sat=1.08):
    im=im*exp; h,w=im.shape[:2]; q=cv2.resize(np.minimum(im,30),(w//4,h//4),interpolation=cv2.INTER_AREA); b=np.maximum(q-.7,0); g=0
    for s,k in((w/900,.5),(w/300,.3),(w/90,.2)): g=g+k*cv2.GaussianBlur(b,(0,0),s)
    im=im+bloom*cv2.resize(g,(w,h),interpolation=cv2.INTER_LINEAR)
    l=im.mean(2,keepdims=True); im=np.maximum(l+(im-l)*sat,0)
    # shoulder: straight to .7 then rolls off; very bright light goes towards white
    pk=im.max(2,keepdims=True); im=im+(pk-im)*np.clip((pk-2.2)/14,0,.75)
    im=np.where(im<.7,im,.7+.3*(1-np.exp(-(im-.7)/.45)))
    s=np.where(im<=.0031308,im*12.92,1.055*np.power(np.maximum(im,1e-6),1/2.4)-.055)
    n=np.random.default_rng(1).normal(0,.0035,(h,w,1)); return (np.clip(s+n,0,1)*255).astype(np.uint8)
def hud(s,size,px,pz,m,f='Barlow-Medium.ttf',al='CENTER',off=0):
    """flat on the screen: px,pz in units of a 19.2 x 7.2 picture, from its middle"""
    c=bpy.context.scene.camera; d=8.0; k=d*36/c.data.lens/19.2; o=text(s,size*k,(0,0,0),m,f,al=al,rot=(0,0,0),off=off*k); o.parent=c; o.location=(px*k,pz*k,-d); o.visible_glossy=False; o.visible_diffuse=False; return o
def hudbar(w,h,px,pz,m):
    c=bpy.context.scene.camera; d=8.0; k=d*36/c.data.lens/19.2; o=mesh([(-w/2*k,-h/2*k,0),(w/2*k,-h/2*k,0),(w/2*k,h/2*k,0),(-w/2*k,h/2*k,0)],[(0,1,2,3)],m); o.parent=c; o.location=(px*k,pz*k,-d); o.visible_glossy=False; o.visible_diffuse=False; return o
