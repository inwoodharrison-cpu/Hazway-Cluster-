import sys; sys.path.insert(0,'.'); from lib import *; import random
samples=int(sys.argv[1]); s=reset(samples); world((0.03,0.035,0.045),0.7)
ti=mat('ti',(0.42,0.41,0.40),1,0.34); tib=radial(mat('tib',(0.5,0.48,0.46),1,0.3,0.8)); darkm=mat('darkm',(0.10,0.105,0.115),1,0.42); black=mat('black',(0.01,0.01,0.012),0.2,0.35)
bolt=mat('bolt',(0.6,0.58,0.55),1,0.2); inc=mat('inc',(0.36,0.33,0.32),1,0.26); copper=mat('copper',(0.75,0.30,0.13),1,0.25); carbon=mat('carbon',(0.028,0.03,0.034),0.4,0.35,coat=0.8)
def weave(n,x,y,op):
    a=op('SINE',op('MULTIPLY',op('ADD',x,y),48)); b=op('SINE',op('MULTIPLY',op('SUBTRACT',x,y),48)); return op('MULTIPLY',a,b)
expr_bump(carbon,weave,0.5,0.03)
brushed=expr_bump(mat('brushed',(0.33,0.33,0.345),1,0.33),lambda n,x,y,op:op('FRACT',op('MULTIPLY',op('SINE',op('MULTIPLY',y,913.7)),437.5)),0.06,0.01)
mesh('bg',[(-10,-3.6,-1.2),(10,-3.6,-1.2),(10,3.6,-1.2),(-10,3.6,-1.2)],[(0,1,2,3)],carbon)
C=(0.0,0.0)
def hexbolt(x,y,z,r=0.075):
    lathe([(r*1.55,0),(r*1.55,0.02),(r*1.3,0.03)],darkm,(x,y,z),32); poly([(r*math.cos(math.pi*k/3+0.3),r*math.sin(math.pi*k/3+0.3)) for k in range(6)],0.07,bolt,(x,y,z+0.01),0.014); poly([(r*0.5*math.cos(math.pi*k/3),r*0.5*math.sin(math.pi*k/3)) for k in range(6)],0.004,black,(x,y,z+0.079),0.001)
# side plates: machined panels with windows, mirrored
def plate(sx):
    f=lambda x,y:(sx*X(960+ (960-x)) if 0 else sx*(-(x-960)/100),(330-y)/100)
    L=lambda pts:[(sx*((960-x)/100)*1,(330-y)/100) for x,y in pts]
    outer=L([(60,300),(112,196),(250,120),(560,74),(690,110),(626,214),(604,330),(626,446),(690,556),(640,632),(120,632),(60,560)])
    if sx<0: pass
    win=L([(170,196),(196,170),(560,170),(560,176),(545,240),(540,330),(545,392),(196,392),(170,366)])
    low=L([(170,440),(184,426),(556,426),(590,520),(576,534),(184,534),(170,520)])
    bar=L([(100,330),(130,330),(130,560),(100,560)])
    poly(outer,0.26,brushed,(0,0,0),0.05,0,[win,low,bar],3)
    poly(L([(48,296),(104,186),(246,108),(562,60),(712,98),(700,112),(560,76),(250,122),(114,198),(62,300)]),0.36,ti,(0,0,0),0.03)
    poly(L([(150,150),(590,150),(610,620),(80,620),(80,300)]),0.02,black,(0,0,-0.05),0.002)
    # frames round the windows
    def grow(p,d):
        cx=sum(q[0] for q in p)/len(p); cy=sum(q[1] for q in p)/len(p); return [(q[0]+d*(1 if q[0]>cx else -1),q[1]+d*(1 if q[1]>cy else -1)) for q in p]
    poly(grow(win,0.05),0.05,inc,(0,0,0.25),0.018,0,[grow(win,-0.02)]); poly(grow(low,0.04),0.05,inc,(0,0,0.25),0.018,0,[grow(low,-0.02)])
    for x,y in((140,150+20),(300,130),(480,104),(600,140),(146,410),(150,560),(150,600),(224,582),(500,582),(612,600),(576,410)): hexbolt(sx*(960-x)/100,(330-y)/100,0.25,0.062)
    # vents
    for i in range(9): x=250+i*22; poly(L([(x,566),(x+9,566),(x+17,602),(x+8,602)]),0.012,black,(0,0,0.262),0.002)
plate(-1); plate(1)
# braided hoses from the housing
def hose(pts,r,m,z=0.1):
    c=bpy.data.curves.new('h','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=6; q=c.splines.new('BEZIER'); q.bezier_points.add(len(pts)-1)
    for b,p in zip(q.bezier_points,pts): b.co=((p[0]-960)/100,(330-p[1])/100,p[2] if len(p)>2 else z); b.handle_left_type=b.handle_right_type='AUTO'
    link(bpy.data.objects.new('h',c),m)
braid=expr_bump(mat('braid',(0.45,0.44,0.43),1,0.35),lambda n,x,y,op:op('MULTIPLY',op('SINE',op('MULTIPLY',op('ADD',x,y),90)),op('SINE',op('MULTIPLY',op('SUBTRACT',x,y),90))),0.9,0.04)
for sx in(-1,1):
    g=lambda x:960+sx*x
    hose([(g(120),-30,0.0),(g(235),40,0.25),(g(300),120,0.2),(g(330),210,-0.1)],0.085,braid); hose([(g(200),-30,0.1),(g(320),30,0.3),(g(420),40,0.45),(g(700),-20,0.5)],0.06,copper)
    hose([(g(150),700,0.0),(g(240),630,0.3),(g(300),560,0.2),(g(325),470,-0.1)],0.085,braid)
    for x,y,a in((235,40,0.7),(240,630,-0.7)): lathe([(0.12,-0.12),(0.14,-0.1),(0.14,0.1),(0.12,0.12)],copper,((g(x)-960)/100,(330-y)/100,0.28),32).rotation_euler=(math.pi/2,0,sx*a)
# housing
lathe([(3.2,-0.2),(3.2,0.34),(3.14,0.42),(3.0,0.44),(2.94,0.38),(2.94,0.30),(2.62,0.30),(2.60,0.36),(2.54,0.36),(2.46,0.26),(2.42,-0.9)],tib,(0,0,0),360)
for i in range(24):
    a=2*math.pi*(i+0.5)/24; hexbolt(3.07*math.cos(a),3.07*math.sin(a),0.43,0.05)
# 60 light slots over 270 degrees (dark here, lit by the shader)
for i in range(60):
    a=math.radians(225-270*(i+0.5)/60); poly([(-0.115,-0.045),(0.115,-0.05),(0.115,0.05),(-0.115,0.045)],0.012,black,(2.78*math.cos(a),2.78*math.sin(a),0.297),0.004,a)
text('HAZWAY',0.27,mat('lbl',(1,0.45,0.12),0,0.5,emit=(1,0.36,0.06),estr=0.8),(0,-2.79,0.30),'SairaStencilOne-Regular.ttf',0.008,0.001,0,1.35)
# the fan: 24 twisted blades (24-fold: the shader turns it by up to one pitch)
N=24; blade_m=mat('blade',(0.72,0.69,0.66),1,0.24)
vs=[];fs=[];nr=14;nc=7
for i in range(nr+1):
    u=i/nr; r=0.92+(2.40-0.92)*u; pitch=math.radians(38+30*u); chord=0.34+0.36*u; sweep=0.28*u*u
    for j in range(nc+1):
        c=j/nc-0.5; camber=0.09*(1-4*c*c); th=0
        lx=c*chord*math.cos(pitch*0.9)-camber*math.sin(pitch); lz=-c*chord*math.sin(pitch)*1.25+camber*math.cos(pitch)
        a=sweep+lx/r; vs.append((r*math.cos(a),r*math.sin(a),lz-0.12))
for i in range(nr):
    for j in range(nc): k=i*(nc+1)+j; fs.append((k,k+1,k+nc+2,k+nc+1))
b0=mesh('blade',vs,fs,blade_m)
for p in b0.data.polygons: p.use_smooth=True
sm=b0.modifiers.new('s','SOLIDIFY'); sm.thickness=0.035; bv=b0.modifiers.new('b','BEVEL'); bv.width=0.01; bv.segments=2
for k in range(1,N):
    o=bpy.data.objects.new('b',b0.data); s.collection.objects.link(o); o.rotation_euler[2]=2*math.pi*k/N
    a=o.modifiers.new('s','SOLIDIFY'); a.thickness=0.035; a=o.modifiers.new('b','BEVEL'); a.width=0.01; a.segments=2
disc(2.45,black,(0,0,-0.95),0,200)
# hub: a dished disc with a rim for the gear
lathe([(0.98,-0.5),(0.98,0.1),(0.93,0.2),(0.84,0.22),(0.80,0.16),(0.78,0.10),(0.0001,0.10)],tib,(0,0,0),200); disc(0.77,black,(0,0,0.102),0,128)
for i in range(12): a=2*math.pi*i/12; lathe([(0.0001,0.03),(0.022,0.026),(0.03,0)],copper,(0.885*math.cos(a),0.885*math.sin(a),0.215),20)
softbox((-8,8,8),(5,3),1000,(1,0.97,0.94),(-2,0,0)); softbox((9,6,9),(3,5),700,(0.85,0.92,1),(2,0,0)); softbox((0,-9,6),(16,1),350,(1,0.62,0.35)); softbox((0,10,7),(12,1),500)
p=bpy.data.lights.new('fire','POINT'); p.energy=160; p.color=(1,0.32,0.06); p.shadow_soft_size=0.6; o=bpy.data.objects.new('fire',p); o.location=(0,0,-0.75); s.collection.objects.link(o)
render('turbine.png')
