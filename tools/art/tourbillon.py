import sys; sys.path.insert(0,'.'); from lib import *
unit=sys.argv[1]; samples=int(sys.argv[2])
s=reset(samples); world((0.02,0.016,0.03),0.8)
GOLD=(1.0,0.55,0.17); ROSE=(0.95,0.42,0.19)
gold=mat('gold',GOLD,1,0.16); goldb=radial(mat('goldb',GOLD,1,0.3,0.7)); golds=mat('golds',ROSE,1,0.32)
ivory=mat('ivory',(1.0,0.72,0.40),0.2,0.45,emit=(1,0.66,0.32),estr=0.55)
steel=mat('steel',(0.75,0.76,0.8),1,0.2); blued=mat('blued',(0.35,0.12,0.75),1,0.18); ruby=mat('ruby',(0.75,0.02,0.18),0,0.05,coat=1)
# plate: onyx with Geneva stripes
plate=expr_bump(mat('plate',(0.05,0.028,0.075),1,0.27),lambda n,x,y,op:op('FRACT',op('MULTIPLY',op('ADD',x,op('MULTIPLY',y,0.55)),1.55)),0.35,0.1)
mesh('bg',[(-10,-3.6,0),(10,-3.6,0),(10,3.6,0),(-10,3.6,0)],[(0,1,2,3)],plate)
enamel=mat('enamel',(0.16,0.015,0.46),0.5,0.3,coat=0.25)
def guil(n,x,y,op):
    a=op('ARCTAN2',y,x); r=op('SQRT',op('ADD',op('MULTIPLY',x,x),op('MULTIPLY',y,y)))
    return op('SINE',op('ADD',op('MULTIPLY',a,72),op('MULTIPLY',op('SINE',op('MULTIPLY',r,15)),2.6)))
expr_bump(enamel,guil,0.55,0.05)
dark=mat('dark',(0.006,0.004,0.01),0,0.25,coat=1); chapter=radial(mat('chapter',(0.055,0.02,0.10),0.8,0.28,0.6))
def ang(f): return math.radians(225-270*f)
def dial(px,py,labels,minor,red=None):
    c=(X(px),Y(py)); R=2.66
    # bezel: stepped, coin-edged
    lathe([(R+0.16,0),(R+0.16,0.18),(R+0.11,0.26),(R+0.03,0.28),(R-0.02,0.22),(R-0.07,0.21),(R-0.13,0.10),(R-0.13,0.0)],gold,(*c,0),360)
    for i in range(180):
        a=2*math.pi*i/180; o=bpy.data.objects.new('k',knurl); o.location=(c[0]+(R+0.165)*math.cos(a),c[1]+(R+0.165)*math.sin(a),0.09); o.rotation_euler[2]=a; bpy.context.scene.collection.objects.link(o)
    disc(R-0.12,chapter,(*c,0.03),R-0.82,300)
    lathe([(R-0.80,0.03),(R-0.80,0.07),(R-0.835,0.07),(R-0.835,0.02)],gold,(*c,0),300)
    disc(R-0.83,enamel,(*c,0.02),0,300)
    n=len(labels)-1
    for i,l in enumerate(labels):
        a=ang(i/n); r=R-0.22; hot=red is not None and i>=red
        poly([(-0.1,-0.034),(0.1,-0.026),(0.1,0.026),(-0.1,0.034)],0.09,ruby if hot else gold,(c[0]+r*math.cos(a),c[1]+r*math.sin(a),0.03),0.012,a)
        r=R-0.56
        text(l,0.31,ivory,(c[0]+r*math.cos(a),c[1]+r*math.sin(a),0.03),'Cinzel[wght].ttf',0.04,0.011)
    for i in range(n*minor+1):
        if i%minor: a=ang(i/(n*minor)); r=R-0.22; poly([(-0.05,-0.009),(0.05,-0.009),(0.05,0.009),(-0.05,0.009)],0.04,golds,(c[0]+r*math.cos(a),c[1]+r*math.sin(a),0.03),0.004,a)
    # the window for the number
    w,h=2.0,1.02; wy=c[1]-0.98
    poly(rrect(w+0.18,h+0.18,0.2),0.14,gold,(c[0],wy,0.02),0.035,0,[rrect(w,h,0.12)])
    poly(rrect(w,h,0.12),0.01,dark,(c[0],wy,0.025),0.002)
    for sx in(-1,1): lathe([(0.0001,0.05),(0.035,0.045),(0.05,0.03),(0.05,0)],blued,(c[0]+sx*(w/2+0.24),wy,0.03),32)
knurl=bpy.data.meshes.new('k'); kv=[(-0.014,-0.026,-0.08),(0.022,0,-0.08),(-0.014,0.026,-0.08),(-0.014,-0.026,0.08),(0.022,0,0.08),(-0.014,0.026,0.08)]; knurl.from_pydata(kv,[],[(0,1,4,3),(1,2,5,4),(3,4,5)]); knurl.materials.append(gold)
sp=[str(i) for i in (range(0,201,20) if unit=='us' else range(0,321,40))]
dial(430,340,sp,4 if unit=='us' else 4); dial(1490,340,[str(i) for i in range(9)],5,7)
# the movement in the middle: aperture, train wheels, cage
cx,cy=0.0,Y(292)
lathe([(1.62,0),(1.62,0.2),(1.55,0.27),(1.47,0.25),(1.42,0.12),(1.42,-0.3)],gold,(cx,cy,0),300)
disc(1.45,radial(mat('well',(0.05,0.03,0.075),1,0.32,0.8)),(cx,cy,0.004),0,300)
for i in range(24):
    a=2*math.pi*i/24; poly([(-0.045,-0.012),(0.045,-0.012),(0.045,0.012),(-0.045,0.012)],0.03,gold,(cx+1.34*math.cos(a),cy+1.34*math.sin(a),0.005),0.004,a)
# cage (everything inside r 1.24 turns)
poly(gear_pts(1.22,72,0.07),0.05,golds,(cx,cy,0.02),0.006,0,[circ(1.04)])
def arm(a,r0,r1,w0,w1,m,z,h=0.06):
    poly([(r0,-w0),(r1,-w1),(r1,w1),(r0,w0)],h,m,(cx,cy,z),0.014,a)
for k in range(5): arm(2*math.pi*k/5+0.3,0.1,1.08,0.05,0.035,golds,0.02,0.045)
lathe([(0.84,0),(0.84,0.09),(0.74,0.09),(0.74,0)],gold,(cx,cy,0.1),200,closed=True)     # balance rim
for k in range(16): a=2*math.pi*k/16; lathe([(0.0001,0.05),(0.03,0.045),(0.035,0.0)],steel,(cx+0.79*math.cos(a),cy+0.79*math.sin(a),0.19),20)
for k in range(2): arm(math.pi*k+0.9,0.0,0.78,0.045,0.03,gold,0.12,0.05)
sv=bpy.data.curves.new('sp','CURVE'); sv.dimensions='3D'; sv.bevel_depth=0.006; q=sv.splines.new('POLY'); N=700; q.points.add(N)
for i in range(N+1): a=i/N*2*math.pi*7; r=0.1+0.42*i/N; q.points[i].co=(r*math.cos(a),r*math.sin(a),0,1)
o=bpy.data.objects.new('sp',sv); o.location=(cx,cy,0.2); link(o,blued)
for k in range(3):                                                                          # cage bridge: swept arms
    a=2*math.pi*k/3+math.pi/2; pts=[]
    for t in range(13): u=t/12; r=0.12+1.0*u; b=0.55*u*u; w=0.075-0.03*u; pts.append((r*math.cos(b)-w*math.sin(b)*-1,r*math.sin(b)+w*math.cos(b)))
    for t in range(12,-1,-1): u=t/12; r=0.12+1.0*u; b=0.55*u*u; w=0.075-0.03*u; pts.append((r*math.cos(b)-w*math.sin(b),r*math.sin(b)-w*math.cos(b)))
    poly(pts,0.07,steel,(cx,cy,0.27),0.022,a)
    e=(cx+1.12*math.cos(a+0.55),cy+1.12*math.sin(a+0.55)); lathe([(0.0001,0.09),(0.05,0.085),(0.075,0.06),(0.075,0)],gold,(*e,0.27),32)
lathe([(0.17,0),(0.17,0.09),(0.13,0.12),(0.09,0.1)],gold,(cx,cy,0.27),64); lathe([(0.0001,0.12),(0.05,0.11),(0.09,0.07)],ruby,(cx,cy,0.27),48)
# two still train wheels peeping from under the plate, with jewels
for x,y,r,t in((-2.05,1.72,0.62,40),(2.05,1.72,0.62,40)):
    lathe([(r+0.13,0.0),(r+0.13,0.06),(r+0.07,0.08),(r+0.05,0.0)],golds,(x,y,0),128); disc(r+0.08,dark,(x,y,0.008))
    poly(gear_pts(r,t,0.06),0.05,goldb,(x,y,0.02),0.006,0.1,[[(p[0]*1,p[1]) for p in circ(r*0.2,32,r*0.52*math.cos(2*math.pi*k/5),r*0.52*math.sin(2*math.pi*k/5))] for k in range(5)])
    lathe([(0.13,0.07),(0.12,0.1),(0.07,0.09)],gold,(x,y,0),48); lathe([(0.0001,0.1),(0.04,0.1),(0.07,0.08)],ruby,(x,y,0),32)
# two retrograde sectors: fuel, oil
for sx in(-1,1):
    c=(sx*1.36,Y(532))
    arc=lambda r,n=24:[(r*math.cos(math.radians(150-120*i/n)),r*math.sin(math.radians(150-120*i/n))) for i in range(n+1)]
    poly(arc(0.87)+arc(0.5)[::-1],0.03,chapter,(*c,0.0),0.008); poly(arc(0.9)+arc(0.855)[::-1],0.07,gold,(*c,0.0),0.01)
    for i in range(9):
        a=math.radians(150-120*i/8); L=0.1 if i%4==0 else 0.05; poly([(-L,-0.012),(0,-0.012),(0,0.012),(-L,0.012)],0.04,gold,(c[0]+0.83*math.cos(a),c[1]+0.83*math.sin(a),0.02),0.004,a)
text('HAZWAY',0.3,ivory,(0,Y(82),0.01),'Cinzel[wght].ttf',0.05,0.012,0,1.35)
softbox((-9,7,7),(6,2),900,(1,0.94,0.88),(-3,0,0)); softbox((9,7,7),(6,2),900,(1,0.94,0.88),(3,0,0))
softbox((0,9,6),(10,1.0),420,(1,0.9,0.95),(0,0.5,0)); softbox((0,-8,5),(14,0.8),260,(0.8,0.55,1),(0,0,0)); softbox((-14,-1,4),(1,5),200,(1,0.75,0.5),(-5,0,0)); softbox((14,-1,4),(1,5),200,(1,0.75,0.5),(5,0,0))
render('tourbillon_%s.png'%unit)
