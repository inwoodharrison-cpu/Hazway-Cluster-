import bpy, math, sys, bmesh
from mathutils import Vector
F=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'fonts-src', '')
def X(px): return (px-960)/100
def Y(py): return (330-py)/100
def reset(samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True
    s.cycles.max_bounces=6; s.cycles.device='CPU'
    s.render.resolution_x=1920; s.render.resolution_y=660; s.view_settings.view_transform='Standard'
    c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); s.collection.objects.link(c); c.location=(0,0,30); c.data.type='ORTHO'; c.data.ortho_scale=19.2; s.camera=c
    return s
def world(col=(0.02,0.02,0.025),strength=1):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True
    b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=strength
def softbox(loc,size,energy,col=(1,1,1),target=(0,0,0)):
    l=bpy.data.lights.new('l','AREA'); l.energy=energy; l.color=col; l.shape='RECTANGLE'; l.size,l.size_y=size
    o=bpy.data.objects.new('l',l); bpy.context.scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def mat(name,col,metal=1.0,rough=0.3,aniso=0,coat=0,emit=None,estr=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    if 'Anisotropic' in b.inputs: b.inputs['Anisotropic'].default_value=aniso
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=0.05
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=estr
    return m
def radial(m):
    n=m.node_tree; t=n.nodes.new('ShaderNodeTangent'); t.direction_type='RADIAL'; t.axis='Z'
    n.links.new(t.outputs[0],n.nodes['Principled BSDF'].inputs['Tangent']); return m
def expr_bump(m,fn,strength=0.4,dist=0.05):
    """bump from a height built of math nodes: fn(nt, x, y, op) -> socket"""
    n=m.node_tree; tc=n.nodes.new('ShaderNodeTexCoord'); sp=n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(tc.outputs['Object'],sp.inputs[0])
    def op(o,a,b=None,c=None):
        k=n.nodes.new('ShaderNodeMath'); k.operation=o
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): k.inputs[i].default_value=v
            else: n.links.new(v,k.inputs[i])
        return k.outputs[0]
    h=fn(n,sp.outputs[0],sp.outputs[1],op)
    b=n.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=strength; b.inputs['Distance'].default_value=dist
    n.links.new(h,b.inputs['Height']); n.links.new(b.outputs[0],n.nodes['Principled BSDF'].inputs['Normal']); return m
def link(o,m=None):
    bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o
def smooth(o,ang=30):
    for p in o.data.polygons: p.use_smooth=True
    try:
        md=o.modifiers.new('ws','WEIGHTED_NORMAL'); md.keep_sharp=True
    except Exception: pass
def mesh(name,verts,faces,m,loc=(0,0,0)):
    d=bpy.data.meshes.new(name); d.from_pydata(verts,[],faces); d.update(); o=bpy.data.objects.new(name,d); o.location=loc; return link(o,m)
def lathe(prof,m,loc=(0,0,0),n=256,closed=False,sm=True):
    """prof: [(r,z)...] turned about Z"""
    v=[];f=[];k=len(prof)
    for i in range(n):
        a=2*math.pi*i/n
        for r,z in prof: v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        j=(i+1)%n
        for q in range(k-(0 if closed else 1)):
            q2=(q+1)%k
            f.append((i*k+q,j*k+q,j*k+q2,i*k+q2))
    o=mesh('lathe',v,f,m,loc)
    if sm:
        for p in o.data.polygons: p.use_smooth=True
        o.data.set_sharp_from_angle(angle=math.radians(28))
    # outward normals up
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return o
def disc(r,m,loc=(0,0,0),r0=0.0,n=256): return lathe([(max(r0,1e-4),0),(r,0)],m,loc,n)
def poly(pts,h,m,loc=(0,0,0),bevel=0.02,rot=0,holes=(),seg=2):
    """extruded outline (curve): pts in px-free units; h: height"""
    c=bpy.data.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=max(h/2-bevel,0); c.bevel_depth=bevel; c.bevel_resolution=seg
    for ring in [pts]+list(holes):
        s=c.splines.new('POLY'); s.points.add(len(ring)-1)
        for p,q in zip(s.points,ring): p.co=(q[0],q[1],0,1)
        s.use_cyclic_u=True
    o=bpy.data.objects.new('p',c); o.location=(loc[0],loc[1],loc[2]+h/2); o.rotation_euler[2]=rot; return link(o,m)
def rrect(w,h,r,n=8):
    out=[]
    for cx,cy,a0 in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): a=math.radians(a0+90*i/n); out.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return out
def circ(r,n=96,x=0,y=0): return [(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n)) for i in range(n)]
_fonts={}
def text(s,size,m,loc,font,h=0.05,bevel=0.012,rot=0,spacing=1,align='CENTER'):
    if font not in _fonts or _fonts[font].name not in bpy.data.fonts: _fonts[font]=bpy.data.fonts.load(F+font)
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.font=_fonts[font]; c.size=size; c.align_x=align; c.align_y='CENTER'; c.extrude=h/2; c.bevel_depth=bevel; c.bevel_resolution=2; c.space_character=spacing
    o=bpy.data.objects.new('t',c); o.location=(loc[0],loc[1],loc[2]+h/2); o.rotation_euler[2]=rot; return link(o,m)
def gear_pts(r,teeth,depth,n=6):
    out=[]
    for i in range(teeth):
        a=2*math.pi*i/teeth; w=2*math.pi/teeth
        for f,k in ((0.0,0),(0.12,0),(0.3,1),(0.55,1),(0.73,0)): out.append(((r-depth*(1-k))*math.cos(a+f*w),(r-depth*(1-k))*math.sin(a+f*w)))
    return out
def render(path):
    s=bpy.context.scene; s.render.filepath=path; bpy.ops.render.render(write_still=True)
