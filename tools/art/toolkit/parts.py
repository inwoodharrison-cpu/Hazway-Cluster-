from lib import *
from shapely.geometry import Point,Polygon,LineString,box as sbox,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity as A
P=math.pi
def polys(g): return [g] if g.geom_type=='Polygon' else [x for x in g.geoms if x.geom_type=='Polygon']
def plate(g,th,m,y=0,bev=.02,loc=(0,0),rotz=0):
    """a flat part cut from g (x,z), th thick, its front face at y"""
    c=bpy.data.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=max(th/2-bev,.001); c.bevel_depth=bev; c.bevel_resolution=2; c.offset=-bev
    for p in polys(g):
        for ring in [p.exterior,*p.interiors]:
            q=list(ring.coords)[:-1]; s=c.splines.new('POLY'); s.points.add(len(q)-1)
            for a,b in zip(s.points,q): a.co=(b[0],b[1],0,1)
            s.use_cyclic_u=True
    c.materials.append(m); o=link(bpy.data.objects.new('p',c)); o.rotation_euler=(P/2,0,0); o.location=(loc[0],y+th/2,loc[1])
    if rotz: o.rotation_euler=(P/2,rotz,0)
    return o
def pol(r,a): return (r*math.sin(a),r*math.cos(a))      # a clockwise from the top
def ring(r1,r2,n=128): return Point(0,0).buffer(r2,n).difference(Point(0,0).buffer(r1,n))
def sector(r1,r2,a0,a1,n=40):
    return Polygon([pol(r2,a0+(a1-a0)*i/n) for i in range(n+1)]+[pol(r1,a1+(a0-a1)*i/n) for i in range(n+1)])
def gear(r,teeth,spokes=5,rim=.16,hub=.22,w=.13,depth=None):
    d=depth or 2.2*r/teeth*1.0; pts=[]
    for i in range(teeth):
        a=2*P*i/teeth; s=2*P/teeth
        for f,q in((-.30,r-d),(-.17,r-d*.25),(-.08,r),(.08,r),(.17,r-d*.25),(.30,r-d)): pts.append(pol(q,a+f*s))
    g=Polygon(pts)
    win=ring(hub*r,(1-rim)*r-d)
    bars=unary_union([LineString([(0,0),pol(r,2*P*k/spokes)]).buffer(w*r/2) for k in range(spokes)])
    return g.difference(win.difference(bars).buffer(-.03*r).buffer(.03*r)).difference(Point(0,0).buffer(.05*r))
def finish(name,col,metal=1,rough=.28,kind=None,k=.12,scale=60,axis='Z',**kw):
    m=mat(name,col,metal,rough,**kw); nt=m.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new
    if kind=='sun':
        t=N('ShaderNodeTangent'); t.direction_type='RADIAL'; t.axis=axis; L(t.outputs[0],b.inputs['Tangent']); b.inputs['Anisotropic'].default_value=.85; return m
    co=N('ShaderNodeTexCoord'); s=N('ShaderNodeSeparateXYZ'); L(co.outputs['Object'],s.inputs[0]); cb=N('ShaderNodeCombineXYZ')
    def math_(op,a,v=None,c=None):
        n=N('ShaderNodeMath'); n.operation=op
        for i,x in enumerate((a,v,c)):
            if x is None: continue
            if isinstance(x,(int,float)): n.inputs[i].default_value=x
            else: L(x,n.inputs[i])
        return n.outputs[0]
    X,Y=s.outputs[0],s.outputs[1 if axis=='Z' else 2]
    if kind=='circ':
        r=math_('SQRT',math_('ADD',math_('MULTIPLY',X,X),math_('MULTIPLY',Y,Y))); L(math_('MULTIPLY',r,scale),cb.inputs[0])
    elif kind=='brush': L(math_('MULTIPLY',X,.6),cb.inputs[0]); L(math_('MULTIPLY',Y,scale),cb.inputs[1])
    elif kind=='geneva':
        u=math_('MULTIPLY',math_('ADD',math_('MULTIPLY',X,.8),math_('MULTIPLY',Y,.6)),scale/12)
        fr=math_('FRACT',u); L(math_('MULTIPLY',fr,1),cb.inputs[0])
        bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=k*3; bp.inputs['Distance'].default_value=.05; L(math_('POWER',fr,2.0),bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); return m
    n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=4; L(cb.outputs[0],n.inputs['Vector'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=k; bp.inputs['Distance'].default_value=.02; L(n.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    return m
def screw(x,z,y,r,m,dark,lobes=5):
    """a splined watch screw"""
    lathe([(0,y+.2),(r,y+.2),(r,y+.03),(r*.93,y),(0,y)],m,(x,0,z),n=48)
    pts=[]
    for i in range(80):
        a=2*P*i/80; pts.append(pol(r*(.56+.13*math.cos(lobes*a)),a+x*3+z))
    plate(Polygon(pts),.02,dark,y-.012,.004,(x,z))
def jewel(x,z,y,r,ruby,gold):
    lathe([(r*.98,y+.1),(r*1.35,y+.1),(r*1.35,y),(r*1.2,y-.02),(r,y)],gold,(x,0,z),n=64)
    lathe([(r*.25,y+.12),(r*.99,y+.12),(r*.99,y+.02),(r*.7,y-.015),(r*.25,y+.03)],ruby,(x,0,z),n=48)
def needle(x,z,y,L,a,m,lume=None,w=.13,tail=.7,cap=None,capr=.28,open_=True):
    g=Polygon([(-w,-tail),(w,-tail),(w*.75,0),(w*.55,L*.72),(.0,L),(-w*.55,L*.72),(-w*.75,0)])
    if open_: g=g.difference(Polygon([(-w*.28,L*.30),(w*.28,L*.30),(w*.24,L*.70),(0,L*.80),(-w*.24,L*.70)]))
    g=g.union(Point(0,0).buffer(capr*.9))
    plate(g,.06,m,y,.018,(x,z),a)
    if lume: plate(Polygon([(-w*.26,L*.31),(w*.26,L*.31),(w*.22,L*.70),(0,L*.79),(-w*.22,L*.70)]),.03,lume,y+.012,.002,(x,z),a)
    if cap: lathe([(0,y+.05),(capr,y+.05),(capr,y-.08),(capr*.85,y-.12),(0,y-.12)],cap,(x,0,z),n=64)
def studio(k=1.0,tint=(1,1,1)):
    area((-13,-17,13),(0,0,0),12,5,2600*k,(1,.97,.93)); area((15,-15,9),(0,0,0),4,14,1500*k,(.86,.93,1)); area((0,-10,-12),(0,0,0),18,2,420*k,tint)
    area((0,-30,16),(0,0,0),26,3,1500*k)
def watchcam(f=None): return cam((0,-37,4.6),(0,0,-.12),69,f,(0,-.6,0))
