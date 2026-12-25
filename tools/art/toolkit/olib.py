from wm import *
exec(open('wm.py').read().split('from parts import *')[1])
W=bpy.context.scene.world.node_tree
rose=mat('rose',(.95,.46,.27),1,.20); wh=finish('wh',(.93,.60,.36),1,.30,'circ',.10,90); spring=mat('spring',(.50,.54,.62),1,.22); st=finish('st',(.66,.67,.70),1,.26,'circ',.12,90)
pvd=finish('pvd',(.075,.077,.084),.95,.36,'brush',.10,110); bev=mat('bev',(.88,.87,.86),1,.16); plate_=finish('plate_',(.055,.057,.063),1,.30,'geneva',.22,30); ringm=finish('ringm',(.016,.017,.019),.5,.46,'circ',.08,120); bez=finish('bez',(.80,.80,.81),1,.21,'sun',axis='Y')
rubyd=mat('rubyd',(.50,.002,.03),0,.05,trans=.4,ior=1.77); grey=mat('grey',(.35,.35,.36),0,.5,emit=(1,1,1),es=.16)
MOD=.0165
def C_(x,z,r): return Point(x,z).buffer(r,72)
def br_(g,th,y,ch=.045): plate(g,th,bev,y,ch); plate(g.buffer(-ch*1.03),.012,pvd,y-.005,.001)
def arm(P0,P1,P2,w0,w1,n=30):
    P0,P1,P2=[np.array(p,float) for p in(P0,P1,P2)];L=[];Q=[]
    for i in range(n+1):
        t=i/n;c=(1-t)**2*P0+2*t*(1-t)*P1+t*t*P2;d=2*(1-t)*(P1-P0)+2*t*(P2-P1);d/=np.linalg.norm(d);m=np.array([-d[1],d[0]]);w=(w0+(w1-w0)*t)*(1-.28*math.sin(P*t)); L.append(tuple(c+m*w));Q.append(tuple(c-m*w))
    return Polygon(L+Q[::-1]).buffer(0)
def wheel(x,z,r,y,m,s=5,ph=0,pin=.19): plate(gear(r,int(r/MOD),s,.11,.17,.075,.05),.08,m,y,.010,(x,z),ph); plate(gear(pin,12,3,.5,0,.2,.05),.40,st,y+.09,.008,(x,z),ph)
def spiral(x,z,y,r0,r1,turns,w,th,m,ph=0,pw=1): n=int(turns*70); plate(LineString([pol(r0+(r1-r0)*(i/n)**pw,ph+turns*2*P*i/n) for i in range(n+1)]).buffer(w/2,cap_style=2),th,m,y,.002,(x,z))
def jw(x,z,y,r): lathe([(r*.98,y+.1),(r*1.45,y+.1),(r*1.45,y),(r*1.25,y-.02),(r,y)],rose,(x,0,z),n=64); lathe([(r*.22,y+.12),(r*.99,y+.12),(r*.99,y+.02),(r*.7,y-.012),(r*.22,y+.03)],rubyd,(x,0,z),n=48)
def scr_(x,z,y,r=.07): lathe([(0,y+.1),(r,y+.1),(r,y+.012),(r*.85,y),(0,y)],st,(x,0,z),n=40); plate(sbox(-r*.95,-.011,r*.95,.011),.012,hole,y-.004,.001,(x,z),(x*7+z*3)%3)
def balance(x,z,r,y,ph=0):
    g=ring(r*.88,r).union(unary_union([A.rotate(sbox(-.040,0,.040,r*.9),120*k,origin=(0,0)) for k in range(3)])).union(C_(0,0,.13)); plate(g,.11,rose,y,.022,(x,z),ph)
    for k in range(6): q=pol(r,ph+k*2*P/6+.35); lathe([(0,y+.09),(.050,y+.09),(.050,y+.01),(0,y+.01)],st,(x+q[0],0,z+q[1]),n=20)
    spiral(x,z,y+.20,.10,r*.66,9,.011,.05,spring,ph)
def web(cx,cz,Ri,wh_,cocks,holes,pts):
    X={k:(cx+v[0],cz+v[1],v[2]) for k,v in wh_.items()}
    b=[A.translate(ring(Ri-.17,Ri+.05,96),cx,cz)]+[C_(x,z,r+.15).difference(C_(x,z,r+.015)) for x,z,r in X.values()]
    g=unary_union(b).difference(unary_union([C_(x,z,r+.015) for x,z,r in X.values()])).intersection(C_(cx,cz,Ri+.05))
    a=[]
    for k,q,bd,w in cocks: x,z,r=X[k]; a+=[arm((cx+q[0],cz+q[1]),(cx+(wh_[k][0]+q[0])/2+bd[0],cz+(wh_[k][1]+q[1])/2+bd[1]),(x,z),w*1.3,w*.72),C_(x,z,.18)]
    g=unary_union([g]+a).buffer(-.022).buffer(.055,6).buffer(-.033,6); g=unary_union([q for q in polys(g) if q.area>.02]); br_(g,.24,.24)
    for k,(x,z,r) in X.items(): jw(x,z,.21,.085 if k in('bal','bar') else .065)
    for q in pts: scr_(cx+q[0],cz+q[1],.205,.065)
    return X
def chapter(cx,cz,Ri,Ro,labs,val,redf,minor,major_skip,size,name,tk=1.0):
    o=(cx,cz); a_=lambda f:ang(f)
    plate(ring(Ri,Ro),.16,ringm,-.0,.012,o); lathe([(Ri-.045,.12),(Ri+.012,.12),(Ri+.012,-.035),(Ri-.02,-.05),(Ri-.045,-.02)],bev,(cx,0,cz)); lathe([(Ro-.02,.2),(Ro-.02,-.03),(Ro+.05,-.17),(Ro+.17,-.19),(Ro+.21,-.13),(Ro+.21,.3)],bez,(cx,0,cz))
    plate(sector(Ro-.105*tk,Ro-.035*tk,a_(0),a_(val),160),.014,lite,-.018,.001,o)
    if redf<1: plate(sector(Ro-.105*tk,Ro-.035*tk,a_(redf),a_(1),60),.014,numr,-.017,.001,o)
    n=len(labs)-1
    for i in range(n*minor+1):
        f=i/(n*minor); Mj=i%minor==0; half_=minor%2==0 and i%(minor//2)==0; L=tk*(.060 if Mj else .042 if half_ else .026); x,z=pol(Ro-.135*tk-L,a_(f)); w_=tk*(.026 if Mj else .009); plate(sbox(-w_,-L,w_,L),.014,numr if f>=redf else num if Mj else grey,-.018,.001,(cx+x,cz+z),a_(f))
    for i,s in enumerate(labs):
        k=size if len(s)<2 else size*.84 if len(s)<3 else size*.78; x,z=pol((Ri+Ro-.30*tk)/2+.02,a_(i/n)); text(s,k,(cx+x,-.03,cz+z),numr if i/n>=redf else num,off=.008 if k>.3 else 0,ex=.012)
def hand(cx,cz,L,val,w,tail): needle(cx,cz,-.40,L,ang(val),bev,pnt,w=w,tail=tail,cap=bev,capr=w*1.75)

def group(fn,s=1,loc=(0,0),y=0,rot=(0,0,0)):
    c=bpy.context.scene.collection; old=set(o.name for o in c.objects); r=fn(); e=link(bpy.data.objects.new('grp',None))
    for o in c.objects:
        if o.name not in old and o is not e and o.parent is None: o.parent=e
    e.scale=(s,)*3; e.location=(loc[0],y,loc[1]); e.rotation_euler=rot; return e
def barrel(x,z,r,y=.62,fuel=None,ph=.4):
    plate(gear(r,int(r/MOD/1.4),3,.10,.2,.05,.07).intersection(ring(r*.86,r*1.05)),.12,st,y,.012,(x,z)); plate(C_(0,0,r*.90),.05,pvd,y+.24,.004,(x,z)); spiral(x,z,y+.04,r*.24,r*.83,7.0,.026*r,.15,spring,ph,1.25); plate(ring(.06,r*.21),.24,st,y-.04,.02,(x,z))
    if fuel is not None: plate(sector(r*.875,r*.935,math.radians(-160),math.radians(-160+320*fuel),120),.012,num,y-.014,.001,(x,z)); plate(sector(r*.875,r*.935,math.radians(-160+320*fuel),math.radians(160),60),.012,hole,y-.013,.001,(x,z))
def tourb(x,z,r,y=.60,ph=.2):
    """balance inside a turning cage"""
    balance(x,z,r*.84,y,ph+.7); plate(gear(r*1.02,int(r/MOD),3,.06,.2,.05,.05).intersection(ring(r*.92,r*1.05)),.10,st,y+.32,.01,(x,z))
    plate(unary_union([ring(r*.86,r*.93)]+[arm(pol(r*.88,a),pol(r*.55,a+.55),(0,0),.075*r,.06*r) for a in(ph,ph+2*P/3,ph+4*P/3)]+[C_(0,0,.15)]),.08,bev,y-.26,.024,(x,z)); jw(x,z,y-.30,.075)
def movA(fuel=.64):
    wt=dict(bar=(-.98,.92,1.06),cen=(.14,-.02,.94),thr=(1.34,.56,.68),fou=(1.18,-.80,.58),bal=(-.50,-1.22,.92)); barrel(-.98,.92,1.06,fuel=fuel)
    wheel(.14,-.02,.94,1.05,wh,5,.3); wheel(1.34,.56,.68,.88,st,5,.7); wheel(1.18,-.80,.58,1.2,wh,4,.2); balance(-.50,-1.22,.92,.50,.5)
    web(0,0,2.30,wt,[('bar',(-1.62,1.48),(.14,.16),.19),('cen',(.52,2.16),(.24,-.10),.18),('cen',(-2.16,-.30),(0,.16),.15),('thr',(2.02,.82),(0,.14),.15),('fou',(1.84,-1.22),(.12,.12),.15),('bal',(.74,-2.04),(.26,.18),.19)],None,[(.50,1.92),(1.94,.24),(1.80,-1.16),(.64,-2.0),(-1.94,-.42),(-1.46,1.46),(-1.52,-1.50)])
def movB():
    ws=dict(t=(.42,-.78,1.14),a=(-1.10,.92,.80),b=(.62,1.30,.72),c=(-1.32,-.52,.56)); tourb(.42,-.78,1.10)
    wheel(-1.10,.92,.80,1.0,wh,5,.1); wheel(.62,1.30,.72,.85,st,5,.4); wheel(-1.32,-.52,.56,1.15,st,4,.4)
    web(0,0,2.30,ws,[('a',(-1.85,1.05),(0,.14),.16),('b',(1.75,1.35),(.0,.16),.16),('c',(-2.05,-.80),(0,-.1),.13)],None,[(-1.90,.40),(1.92,.60),(-1.0,-1.86),(-.24,2.02),(1.72,-1.32)])
def movC():
    wc=dict(t=(-.72,-.62,1.30),bar=(-.42,1.36,.80),a=(1.02,.52,.86),b=(1.18,-1.20,.62)); tourb(-.72,-.62,1.26); barrel(-.42,1.36,.80,.70,.64)
    wheel(1.02,.52,.86,1.0,wh,6,.1); wheel(1.18,-1.20,.62,.9,st,5,.4)
    web(0,0,2.30,wc,[('bar',(-1.30,1.84),(.05,.2),.15),('a',(1.95,.95),(0,.16),.17),('b',(1.75,-1.45),(.0,.12),.14)],None,[(.62,2.02),(2.02,.2),(.35,-2.05),(-1.98,.60),(1.72,-.55)])
def back(r=3.1): plate(C_(0,0,r),.15,plate_,1.75,.02)
def key(k=1.0,side=1):
    area((-15,-17,14),(0,0,0),11,7,7600*k,(1,.975,.94)); area((17,-9,5),(1,0,0),3,12,2600*k,(.84,.92,1)); area((2,-28,9),(0,0,0),20,2.2,1900*k); area((-4,-10,-11),(0,0,0),12,1.5,520*k)
def view(): cam((0,-27,3.4),(0,0,-.03),50.6)
def strip(items):
    for x,t in items: hud(t,.34,x,-3.27,scr)
def out(n): render('%s'%n,bloom=.05,sat=1.03,scale=None if os.environ.get('HI') else 50)
def badge(x=0,z=3.18): hud('M340i',.23,x,z,scr,M); hudbar(.88,.028,x,z-.22,lite)
REV=[str(i) for i in range(9)]; MPH=['0','20','40','60','80','100','120','140','160']; rv=5.2/8; sp=70/160
def fade(z0,z1,n=26):
    """the picture sinks into black towards the bottom"""
    for i in range(n):
        m=bpy.data.materials.new('fd'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); t=nt.nodes.new('ShaderNodeBsdfTransparent'); k=(1-(i+.5)/n)**2.2; t.inputs[0].default_value=(k,k,k,1); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0],o.inputs[0])
        h=(z0-z1)/n; b=hudbar(19.4,h,0,z0-h*(i+.5),m); b.location.z-=.05*1; b.scale=(1.0063,1.0063,1); b.location.x*=1.0063; b.location.y*=1.0063
# ---- animation: moving parts on pivots; needles, lit arcs and live numbers are left out of the picture and written down for the film
if os.environ.get('ANIM'):
    from mathutils import Matrix, Euler
    from bpy_extras.object_utils import world_to_camera_view as w2c
    import json
    PIV=[]; REC=[]
    def pivot_of(fn,x,z,kind,per):
        c=bpy.context.scene.collection; old=set(o.name for o in c.objects); fn(); e=link(bpy.data.objects.new('piv',None)); e.location=(x,0,z)
        for o in c.objects:
            if o.name not in old and o is not e and o.parent is None: o.parent=e; o.location=(o.location.x-x,o.location.y,o.location.z-z)
        PIV.append((e,kind,per*(1 if len(PIV)%2 else -1))); return e
    def wheel(x,z,r,y,m,s=5,ph=0,pin=.19):
        n=int(r/MOD)//s*s
        pivot_of(lambda:(plate(gear(r,n,s,.11,.17,.075,.05),.08,m,y,.010,(x,z),ph),plate(gear(pin,3*s,s,.5,0,.2,.05),.40,st,y+.09,.008,(x,z),ph)),x,z,'turn',2*P/s)
    def balance(x,z,r,y,ph=0):
        def f():
            g=ring(r*.88,r).union(unary_union([A.rotate(sbox(-.040,0,.040,r*.9),120*k,origin=(0,0)) for k in range(3)])).union(C_(0,0,.13)); plate(g,.11,rose,y,.022,(x,z),ph)
            for k in range(6): q=pol(r,ph+k*2*P/6+.35); lathe([(0,y+.09),(.050,y+.09),(.050,y+.01),(0,y+.01)],st,(x+q[0],0,z+q[1]),n=20)
        pivot_of(f,x,z,'swing',1.9); spiral(x,z,y+.20,.10,r*.66,9,.011,.05,spring,ph)
    def tourb(x,z,r,y=.60,ph=.2):
        balance(x,z,r*.84,y,ph+.7); k=int(r/MOD)//3*3
        pivot_of(lambda:(plate(gear(r*1.02,k,3,.06,.2,.05,.05).intersection(ring(r*.92,r*1.05)),.10,st,y+.32,.01,(x,z)),plate(unary_union([ring(r*.86,r*.93)]+[arm(pol(r*.88,a),pol(r*.55,a+.55),(0,0),.075*r,.06*r) for a in(ph,ph+2*P/3,ph+4*P/3)]+[C_(0,0,.15)]),.08,bev,y-.26,.024,(x,z))),x,z,'turn',2*P/3); jw(x,z,y-.30,.075)
    g0=group
    def group(fn,s=1,loc=(0,0),y=0,rot=(0,0,0)):
        k=len(REC); e=g0(fn,s,loc,y,rot); M=Matrix.LocRotScale(Vector((loc[0],y,loc[1])),Euler(rot),Vector((s,s,s)))
        for r in REC[k:]: r['M']=M@r['M']
        return e
    CH=0
    ch0=chapter
    def chapter(cx,cz,Ri,Ro,labs,val,*a):
        global CH; tk=a[6] if len(a)>6 else 1.0; which='rev' if len(labs)==9 and labs[1]=='1' else 'oil' if labs[0]=='50' else 'boost' if labs[-1]=='20' else 'speed'
        ch0(cx,cz,Ri,Ro,labs,0.0005,*a); REC.append(dict(t='arc',w=which,c=(cx,cz),r=(Ro-.105*tk,Ro-.035*tk),y=-.018,a=(ang(0),ang(1)),M=Matrix.Identity(4))); REC.append(dict(t='refl',w=which,c=(cx,cz),r=(Ro+.012,Ro+.035),y=-.09,a=(ang(0),ang(1)),M=Matrix.Identity(4))); CH=which
    def needle(cx,cz,y,L,a,m,lume=None,w=.13,tail=.7,cap=None,capr=.28,open_=True): REC.append(dict(t='hand',w=CH,c=(cx,cz),y=y,L=L,wd=w,tail=tail,capr=capr,a=(ang(0),ang(1)),M=Matrix.Identity(4)))
    import lib as _lib; hud0=_lib.hud; LIVE={'70':'speed','4':'gear','14.5':'boost','14.5 psi':'boostp'}
    def hud(s,size,px,pz,m,f='Barlow-Medium.ttf',al='CENTER',off=0):
        o=hud0(s,size,px,pz,m,f,al,off)
        if s in LIVE:
            k=8*36/bpy.context.scene.camera.data.lens/19.2; bpy.context.view_layer.update(); b=o.bound_box; xs=[q[0]/k for q in b]; ys=[q[1]/k for q in b]
            REC.append(dict(t='num',w=LIVE[s],x=px,z=(pz+min(ys),pz+max(ys)),f=f,off=off,col='lite' if m is lite else 'scr',M=Matrix.Identity(4))); bpy.data.objects.remove(o); return None
        return o
    def out(n):
        sc=bpy.context.scene; r=sc.render; c=sc.cycles; bpy.context.view_layer.update()
        N=int(os.environ.get('N','24')); spp=int(os.environ.get('SPP','20'))
        def proj(M,x,y,z): q=w2c(sc,sc.camera,M@Vector((x,y,z))); return (q.x,1-q.y)
        js=[]
        for R in REC:
            d={k:v for k,v in R.items() if k!='M'}
            if R['t'] in('arc','refl','hand','mark','disc'):
                # the plane's picture on the screen, as a 3x3 map taken from four points
                cx,cz=R['c']; pts=[(cx-2,cz-2),(cx+2,cz-2),(cx+2,cz+2),(cx-2,cz+2)]; d['src']=pts; d['dst']=[proj(R['M'],p[0],R['y'],p[1]) for p in pts]
            js.append(d)
        json.dump(dict(rec=js,lit=[min(1,v) for v in LIT],pnt=list(PAINT),name=n),open('an/%s.json'%n,'w'))
        r.use_persistent_data=True; e0=[p[0].rotation_euler.y for p in PIV]; t=time.time()
        for i in range(N):
            v_=-1+2*i/max(1,N-1)
            for (e,kind,per),b in zip(PIV,e0):
                if kind=='leanx': e.rotation_euler=(math.radians(-10-24*v_),0,math.radians(24*v_)); continue
                if kind=='leanz': e.rotation_euler=(0,0,math.radians(24*v_)); continue
                e.rotation_euler.y=b+(per*i/N if kind=='turn' else per*math.sin(2*P*i/N))
            render('an_'+n,bloom=.05,sat=1.03,scale=67,spp=spp,bounces=4); os.replace('an_%s_t.png'%n,'an/%s_%02d.png'%(n,i))
        print('LOOP',n,round(time.time()-t),'s')
# ---- colourways: the colour is in the metal; two or three finishes each, no more
TH_=os.environ.get('THEME','')
if TH_:
    def dye(m,c,r=None,metal=None,coat=None,em=None):
        I=m.node_tree.nodes['Principled BSDF'].inputs; I['Base Color'].default_value=(*c,1)
        if r is not None: I['Roughness'].default_value=r
        if metal is not None: I['Metallic'].default_value=metal
        if coat is not None: I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.06
        if em is not None: I['Emission Color'].default_value=(*em[0],1); I['Emission Strength'].default_value=em[1]
    if TH_=='portimao':   # blue anodised bridges, midnight dials, steel and rose wheels
        dye(pvd,(.004,.115,.62),.30,1); dye(ringm,(.003,.016,.075),.42,.7); dye(wh,(.82,.84,.88)); dye(plate_,(.01,.03,.10)); dye(bez,(.55,.66,.84))
    if TH_=='rosso':      # red lacquer bridges over gold wheels
        dye(pvd,(.60,.004,.008),.28,.55,.7); dye(ringm,(.018,.016,.016)); dye(wh,(1,.64,.24)); dye(rose,(1,.62,.22)); dye(st,(.80,.62,.36)); dye(plate_,(.09,.012,.012)); 
    if TH_=='racing':     # racing green dials, brass movement
        dye(ringm,(.004,.070,.032),.34,.55,.5); dye(pvd,(.035,.040,.036)); dye(wh,(.96,.68,.26)); dye(rose,(.96,.68,.26)); dye(st,(.86,.70,.42)); dye(bez,(.88,.72,.44)); dye(plate_,(.01,.05,.025)); dye(bev,(.95,.86,.66))
    if TH_=='heat':       # titanium taken through the colours of heat: straw, violet, blue
        dye(pvd,(.16,.035,.46),.27,1); dye(wh,(.95,.56,.16)); dye(rose,(.04,.22,.95)); dye(st,(.55,.12,.72)); dye(ringm,(.020,.012,.040)); dye(plate_,(.05,.03,.10)); dye(bez,(.62,.55,.78))
    if TH_=='ceramic':    # white ceramic dials with black figures
        dye(ringm,(.80,.80,.78),.35,0,.6); dye(num,(.01,.01,.012),.5,0,None,((0,0,0),0)); dye(grey,(.10,.10,.11),.5,0,None,((0,0,0),0)); dye(pvd,(.030,.031,.035)); dye(bez,(.88,.88,.88)); dye(numr,(.80,.01,.01),.5,0,None,((1,.02,.01),.35))
    if TH_=='gold':       # everything gold but the dials
        dye(pvd,(.98,.60,.20),.30,1); dye(wh,(.98,.62,.22)); dye(rose,(.98,.50,.24)); dye(st,(.90,.72,.44)); dye(bez,(1,.68,.28)); dye(bev,(1,.80,.46)); dye(ringm,(.012,.012,.013)); dye(plate_,(.05,.035,.02))
def cutplate(g,th,m,y,bev_):
    """like plate, but the inset is worked out here, so narrow webs keep their holes"""
    q=g.buffer(-bev_,8).simplify(.0015) if bev_ else g.simplify(.0015)
    q=[Polygon(p.exterior,[h for h in p.interiors if Polygon(h).area>.004]) for p in polys(q) if p.area>.006]
    for p in q:
        c=bpy.data.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=max(th/2-bev_,.001); c.bevel_depth=bev_; c.bevel_resolution=2
        for rr in [p.exterior,*p.interiors]:
            pts=list(rr.coords)[:-1]; s=c.splines.new('POLY'); s.points.add(len(pts)-1)
            for a,b in zip(s.points,pts): a.co=(b[0],b[1],0,1)
            s.use_cyclic_u=True
        c.materials.append(m); o=link(bpy.data.objects.new('p',c)); o.rotation_euler=(P/2,0,0); o.location=(0,y+th/2,0)
def br_(g,th,y,ch=.045): cutplate(g,th,bev,y,ch); cutplate(g.buffer(-ch*1.03),.004,pvd,y-.006,0)

if TH_:
    BLK=((0,0,0),0)
    def dark_figures(c=(.01,.01,.012)): dye(num,c,.5,0,None,BLK); dye(grey,tuple(.1+q for q in c),.5,0,None,BLK)
    def movement(b,w,r,s,rim=None): dye(pvd,b,.28,.75,.4); dye(wh,w); dye(rose,r); dye(st,s); (dye(bez,rim) if rim else None)
    def dialc(c,p,coat=.5): dye(ringm,c,.36,.5,coat); dye(plate_,p)
    if TH_=='miami': dialc((.002,.060,.085),(.01,.05,.07)); movement((.95,.015,.27),(.80,.84,.88),(.0,.55,.62),(.80,.82,.86),(.60,.72,.76))
    if TH_=='arctic': dialc((.80,.82,.85),(.02,.06,.16),.6); dark_figures((.004,.012,.05)); movement((.0,.13,.80),(.86,.88,.92),(.70,.80,.95),(.86,.88,.92),(.88,.90,.94)); dye(numr,(.80,.01,.01),.5,0,None,((1,.02,.01),.35))
    if TH_=='toxic': dialc((.010,.012,.010),(.02,.04,.01)); movement((.40,.85,.0),(.22,.23,.24),(.40,.85,.0),(.26,.27,.28))
    if TH_=='sunset': dialc((.050,.006,.095),(.06,.01,.06)); movement((.95,.17,.008),(1,.60,.20),(.95,.03,.22),(1,.66,.30),(.58,.36,.66))
    if TH_=='midnight': dialc((.003,.010,.050),(.01,.02,.06)); movement((.98,.60,.20),(.98,.62,.22),(1,.78,.44),(.92,.74,.46),(1,.68,.28)); dye(pvd,(.98,.60,.20),.28,1)
    if TH_=='stealth': dialc((.010,.010,.011),(.03,.004,.004)); movement((.022,.022,.024),(.75,.006,.010),(.75,.006,.010),(.16,.16,.17),(.10,.10,.11)); dye(bev,(.20,.20,.21))
    if TH_=='burgundy': dialc((.110,.003,.014),(.06,.004,.01)); movement((.95,.46,.27),(.95,.50,.30),(1,.62,.44),(.92,.60,.44),(.95,.52,.34)); dye(pvd,(.95,.46,.27),.28,1)
    if TH_=='petrol': dialc((.002,.075,.075),(.004,.05,.05)); movement((.85,.30,.10),(.90,.36,.14),(.90,.36,.14),(.80,.60,.46),(.86,.42,.22)); dye(pvd,(.85,.30,.10),.28,1)
    if TH_=='joker': dialc((.060,.004,.150),(.05,.01,.10)); movement((.022,.022,.026),(.40,.90,.02),(.40,.90,.02),(.62,.64,.70),(.42,.26,.70))
    if TH_=='endurance': dialc((.150,.480,.740),(.01,.04,.10),.6); dark_figures((.004,.010,.045)); movement((.95,.17,.008),(.86,.88,.92),(.95,.17,.008),(.86,.88,.92),(.86,.88,.92)); dye(numr,(.80,.01,.01),.5,0,None,((1,.02,.01),.35))
