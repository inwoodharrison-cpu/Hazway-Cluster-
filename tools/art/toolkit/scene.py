from olib import *
exec(open('olib.py').read().split('from wm import *')[1])
CLIP=bool(os.environ.get('CLIP'))
P_=PAINT; tray=finish('tray',(.20,.205,.215),1,.36,'brush',.14,90); mach=finish('mach',(.80,.80,.82),1,.22,'circ',.10,110); col=mat('col',tuple(.95*c+.004 for c in P_),.15,.24,coat=1); colm=mat('colm',tuple(.9*c+.006 for c in P_),.9,.24)
pit=mat('pit',(.010,.010,.012),0,.75); void=emi('void',(0,0,0),0); chrome=mat('chrome',(.92,.93,.95),1,.035); rubber=mat('rubber',(.014,.014,.015),0,.62); eng=mat('eng',(.012,.012,.014),.2,.6)
def fglass(n,k=1.0,tint=(1,1,1)):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new;L=nt.links.new
    a=N('ShaderNodeBsdfTransparent');a.inputs[0].default_value=(*tint,1);g=N('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.02;f=N('ShaderNodeFresnel');f.inputs[0].default_value=1+.45*k;x=N('ShaderNodeMixShader');o=N('ShaderNodeOutputMaterial')
    L(f.outputs[0],x.inputs[0]);L(a.outputs[0],x.inputs[1]);L(g.outputs[0],x.inputs[2]);L(x.outputs[0],o.inputs[0]);return m
gls=fglass('gls')
from mathutils import Matrix,Euler
def cz(prof,m,x,y,n=72): o=lathe([(r,z) for r,z in prof],m,(x,y,0),(P/2,0,0),n=n); return o     # turned about a standing axis: (r, height)
def cx_(prof,m,x,z,y,n=96):                                                                       # turned about a sideways axis: (r, x)
    o=lathe([(r,q) for r,q in prof],m,n=n); o.matrix_world=Matrix(((0,1,0,x),(-1,0,0,y),(0,0,1,z),(0,0,0,1))); return o
# where everything lies
G=(-6.28,-.42); GR=1.42; T1=(-3.92,3.80); TZ0,TZ1=-1.72,.98; TY=(6.52,-.40)
outl=Polygon([(-8.45,1.35),(-7.25,2.62),(7.25,2.62),(8.45,1.35),(8.45,-2.40),(8.05,-2.86),(-8.05,-2.86),(-8.45,-2.40)]).buffer(-.12).buffer(.12,10)
win=sbox(-2.62,-1.72,2.62,1.02).buffer(-.22).buffer(.22,10); slot=sbox(-2.45,-2.56,2.45,-2.06).buffer(-.2).buffer(.2,10); rail=sbox(-6.75,1.72,6.75,2.18).buffer(-.2).buffer(.2,10)
tubes=[sbox(x-.50,TZ0-.22,x+.50,TZ1+.22).buffer(-.45).buffer(.45,16) for x in T1]
ty=[(TY[0]+sx*1.18,TY[1]+sz*.92) for sz in(1,-1) for sx in(-1,1)]
tyc=unary_union([sbox(x-.47,z-.80,x+.47,z+.80).buffer(-.12).buffer(.12) for x,z in ty]+[sbox(TY[0]-1.2,TY[1]+.92-.10,TY[0]+1.2,TY[1]+.92+.10),sbox(TY[0]-1.2,TY[1]-.92-.10,TY[0]+1.2,TY[1]-.92+.10),sbox(TY[0]-.12,TY[1]-.92,TY[0]+.12,TY[1]+.92)]).buffer(.05).buffer(-.03)
cut=unary_union([win,slot,rail,tyc,Point(*G).buffer(GR+.03,64)]+tubes)
g=outl.difference(cut); plate(g,.70,bev,-.10,.050); plate(g.buffer(-.052),.012,tray,-.106,.001); plate(outl.buffer(-.1),.1,pit,.62,.005); plate(win.buffer(-.01),.02,void,.10,.002); plate(slot.buffer(-.01),.02,void,.05,.002)
for x,z in((-7.55,1.62),(7.55,1.62),(-8.0,-2.42),(8.0,-2.42),(-2.90,1.34),(2.90,1.34),(-2.90,-2.31),(2.90,-2.31)): screw(x,z,-.13,.13,edge,hole)
# revs: thirty-two ground lenses in a rail
LEN=[]; box(13.4,.1,.40,pit,(0,.25,1.95))
def lens(x,z,r,m): return lathe([(0,.10)]+[(r,.10),(r,-.02)]+[(r*math.cos(t),-.02-r*.62*math.sin(t)) for t in np.linspace(.15,P/2,9)][:-1]+[(0,-.02-r*.62)],m,(x,-.02,z),n=32)
val=dict(rev=5200,boost=14.5,gx=.42,gz=-.38)
for i in range(32):
    red_=i>=28; c=COL['red'] if red_ else LIT; m=mat('l%d'%i,tuple(.22*q+.02 for q in c),0,.12,emit=c,es=0,coat=1); x=-6.35+12.7*i/31; lens(x,1.95,.155,m); LEN.append(m); lathe([(.158,.06),(.158,-.05),(.175,-.075),(.195,-.05),(.195,.06)],bev,(x,0,1.95),n=32)
def revs(r):
    for i,m in enumerate(LEN): on=min(1,max(0,r/250-i)); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.05+3.0*on
for k in range(9):
    x=-6.35-.205+(12.7+.41)*k/8; text(str(k),.24,(x,-.115,1.47),numr if k>=7 else num,off=.004,ex=.004) if abs(x)<6.8 else None
# g-force: a bearing ball in a turned dish
prof=[(GR,.45),(GR,-.12),(GR-.05,-.17),(GR-.12,-.15)]+[(q,.36-.42*(q/(GR-.12))**2) for q in np.linspace(GR-.13,0,18)]+[(0,.50)]
lathe(prof,finish('dish',(.20,.205,.22),1,.36,'circ',.12,90),(G[0],0,G[1]),n=192)
for q,m in(): y_=.36-.42*(q/(GR-.12))**2; lathe([(q-.012,y_-.004),(q+.012,y_-.006),(q+.012,y_+.05),(q-.012,y_+.05)],col,(G[0],0,G[1]),n=128)
ball=lathe([(.27*math.sin(t),-.27*math.cos(t)) for t in np.linspace(0,P,28)],chrome,(0,0,0),n=56,smooth=True)
def setg(x,z):      # x,z: -1..1 g
    a,b=x*.88,z*.88; r=math.hypot(a,b); ball.location=(G[0]+a,.36-.42*(r/(GR-.12))**2-.27*.93,G[1]+b); ball.rotation_euler=(b*3.2,0,-a*3.2)
# boost: a plunger rising in a glass; fuel: petrol in the other one
def tube(x,cap):
    cz([(.36,TZ0),(.40,TZ0),(.40,TZ1),(.36,TZ1)],gls,x,.10); 
    for z,s in((TZ0-.02,1),(TZ1+.02,-1)): cz(sorted([(0,z-.10),(.45,z-.10),(.47,z-.07),(.47,z+.07),(.45,z+.10),(0,z+.10)],key=lambda q:0) ,cap,x,.10)
    for k in range(9): z=TZ0+.18+(TZ1-TZ0-.36)*k/8; plate(sbox(x+.52,z-.012,x+(.70 if k%2==0 else .62),z+.012),.012,num,-.112,.001)
tube(T1[0],colm); tube(T1[1],colm)
H=TZ1-TZ0-.36
rod=cz([(0,0),(.055,0),(.055,3),(0,3)],chrome,T1[0],.10,32); pist=cz([(0,0),(.33,0),(.345,.02),(.345,.07),(.32,.075),(.32,.10),(.345,.105),(.345,.16),(.32,.165),(.32,.19),(.345,.195),(.345,.27),(.32,.30),(0,.30)],mach,T1[0],.10); fill=cz([(0,0),(.335,0),(.335,1),(0,1)],emi('fil',LIT,1.15),T1[0],.10)
def setb(p): h=max(.02,H*min(1,p/20)); z=TZ0+.12; fill.location.z=z; fill.scale=(1,h,1); pist.location.z=z+h; rod.location.z=z+h-.0; rod.scale=(1,max(.01,(TZ1-(z+h))/3),1)
fu=.64; petrol=cz([(0,TZ0+.10),(.335,TZ0+.10),(.335,TZ0+.12+H*fu),(0,TZ0+.12+H*fu)],mat('petrol',(1,.42,.04),0,.05,trans=.5,ior=1.35,emit=(1,.36,.02),es=.65),T1[1],.10)
for k in range(3): men=cz([(0,TZ0+.12+H*fu-.02+.05*0),(.335,TZ0+.12+H*fu),(.335,TZ0+.14+H*fu),(0,TZ0+.14+H*fu)],mat('men%d'%k,(1,.62,.2),0,.1,emit=(1,.5,.1),es=.9),T1[1],.10) if k==0 else men
for t,x in(): text(t,.23,(x,-.112,TZ1-.18),num,ex=.004) if x else None
text('0',.23,(T1[0]+.84,-.112,TZ0+.18),num,ex=.004); text('F',.23,(T1[1]+.84,-.112,TZ1-.18),num,ex=.004); text('E',.23,(T1[1]+.84,-.112,TZ0+.18),num,ex=.004)
# the four tyres on their axles
TYR=[]; NP=14; trd=mat('trd',(.085,.086,.090),0,.42); bed=mat('bed',(.004,.004,.005),0,.8)
def blk(V,F,i,q0,q1,duty,off=0,sl=1.05,r0=.63,r1=.705,nq=4,nt=5):      # one lump of tread wrapped round the tyre, slanting back from the middle
    pt=2*P/NP; base=len(V); ins=.016
    for lay,(r,g) in enumerate(((r0,0),(r1-.012,0),(r1,ins))):
        for a in range(nt+1):
            for b in range(nq+1):
                q=q0+g+(q1-q0-2*g)*b/nq; t=(i+off)*pt+sl*abs(q)+(g/r1)+(pt*duty-2*g/r1)*a/nt; rr=r-.10*max(0,abs(q)-.22)**1*2.2; V.append((q,-math.cos(t)*rr,-math.sin(t)*rr))
    w=nq+1; n=(nt+1)*w; ring=[a*w for a in range(nt+1)]+[nt*w+b for b in range(1,nq+1)]+[a*w+nq for a in range(nt-1,-1,-1)]+[b for b in range(nq-1,0,-1)]
    for l in(0,1):
        for k in range(len(ring)): p,q=ring[k],ring[(k+1)%len(ring)]; F.append((base+l*n+p,base+l*n+q,base+(l+1)*n+q,base+(l+1)*n+p))
    for a in range(nt):
        for b in range(nq): p=base+2*n+a*w+b; F.append((p,p+1,p+w+1,p+w))
for x,z in ty:
    w=.29; r=.635; b_=[(0,-w),(.40,-w),(.44,-w-.02),(.58,-w-.03),(r-.02,-w+.02),(r,-w+.06),(r,w-.06),(r-.02,w-.02),(.58,w+.03),(.44,w+.02),(.40,w),(0,w)]
    e=link(bpy.data.objects.new('ty',None)); parts=[cx_(b_,bed,0,0,0)]; V,F=[],[]
    for i in range(NP):
        for q0,q1,o in((-.30,-.125,0),(.125,.30,0)): blk(V,F,i,q0,q1,.66,o)
        blk(V,F,i,-.095,-.012,.70,.42); blk(V,F,i,.012,.095,.70,.42)
    parts.append(mesh(V,F,trd))
    for o in parts: o.parent=e
    e.location=(x,.36,z); TYR.append(e)
def wheels(ph,st):
    for (x,z),e in zip(ty,TYR): e.rotation_euler=(ph,0,st if z>TY[1] else 0)
wheels(-.13,.13)
for s in(1,-1): cx_([(0,-1.0),(.075,-1.0),(.075,1.0),(0,1.0)],chrome,TY[0],TY[1]+s*.92,.36,32); cx_([(0,-.20),(.12,-.20),(.22,-.10),(.22,.10),(.12,.20),(0,.20)],colm,TY[0],TY[1]+s*.92,.36,48)
cz([(0,TY[1]-.92),(.065,TY[1]-.92),(.065,TY[1]+.92),(0,TY[1]+.92)],chrome,TY[0],.36,32)
for (x,z),v in (): text(str(v),.27,(TY[0]+(-.42 if x<TY[0] else .42),-.112,z-(.42 if z>TY[1] else -.42)),num,off=.004,ex=.004)
text('G-force',.29,(G[0],-.112,-2.52),num,B,ex=.003); text('Fuel',.29,(T1[1],-.112,-2.52),num,B,ex=.003)

from bpy_extras.object_utils import world_to_camera_view as W2C
key(1.05); area((0,-9,8),(0,0,-1),16,1.2,340); view()
sc=bpy.context.scene; r=sc.render; r.use_persistent_data=True; bpy.context.view_layer.update()
def px(x,y,z): r.resolution_x,r.resolution_y=1920,720; v=W2C(sc,sc.camera,mathutils.Vector((x,y,z))); return [v.x*1920,(1-v.y)*720]
import mathutils,json
accent=[]      # (material, what of it takes the colour)
def setacc(k):
    c=(k,k,k)
    for m,f,g in((col,.95,.004),(colm,.9,.006)): m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*[f*q+g for q in c],1)
    for n in fill.data.materials[0].node_tree.nodes:
        if n.type=='EMISSION': n.inputs[0].default_value=(*c,1)
    for m in LEN: I=m.node_tree.nodes['Principled BSDF'].inputs; I['Base Color'].default_value=(*[.22*q+.02 for q in c],1); I['Emission Color'].default_value=(*c,1)
def show(o,v): o.hide_render=not v
wh=[c for e in TYR for c in e.children]; fuel_=[petrol,men]
fu0=dict(p=petrol.location.copy())
def fuelto(f): # the liquid's own height is H*fu: stretch it
    petrol.scale=(1,1,1)
def shot(name,box_=None,spp=48):
    r.use_border=bool(box_)
    if box_: x0,y0,x1,y1=box_; r.border_min_x,r.border_max_x=x0/1920,x1/1920; r.border_min_y,r.border_max_y=1-y1/720,1-y0/720
    c=sc.cycles; r.engine='CYCLES'; r.resolution_x,r.resolution_y,r.resolution_percentage=1920,720,100; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.012; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=8; c.transmission_bounces=8; c.transparent_max_bounces=24; c.sample_clamp_indirect=6; c.caustics_reflective=False; c.caustics_refractive=False
    r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_depth='16'; r.filepath='/tmp/br/tk.exr'; t=time.time(); bpy.ops.render.render(write_still=True); np.save('tk/%s.npy'%name,read('/tmp/br/tk.exr')[...,:3]); print('SHOT',name,round(time.time()-t),flush=True)
numr.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=num.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
for q in('Emission Color','Emission Strength'): numr.node_tree.nodes['Principled BSDF'].inputs[q].default_value=num.node_tree.nodes['Principled BSDF'].inputs[q].default_value
P0=px(-6.35,-.02,1.95); P1=px(6.35,-.02,1.95); g0=[px(G[0]+a*.88,.36-.42*(math.hypot(a*.88,b*.88)/(GR-.12))**2-.25,G[1]+b*.88) for a,b in((0,0),(1,0),(-1,0),(0,1),(0,-1),(.5,0))]
rg=[[px(G[0]+q,.36-.42*(q/(GR-.12))**2,G[1]),px(G[0]-q,.36-.42*(q/(GR-.12))**2,G[1]),px(G[0],.36-.42*(q/(GR-.12))**2,G[1]+q),px(G[0],.36-.42*(q/(GR-.12))**2,G[1]-q)] for q in(.42,.85)]
lv=[[px(x,.10,TZ0+.12),px(x,.10,TZ0+.12+H),px(x,.10,TZ0+.12+H+.30),px(x-.40,.10,0),px(x+.40,.10,0)] for x in T1]
w_=[[px(x,.36,z),px(x+.705,.36,z),px(x,.36,z+.705)] for x,z in ty]; cl=list(sc.camera.location)
json.dump(dict(lens=[P0,P1],ball=g0,ballr=.27,rings=rg,tube=lv,wheel=w_,wx=ty,cam=cl),open('tk/geo.json','w'))
print(json.load(open('tk/geo.json')))
RAIL=(250,105,1670,225); DISH=(170,225,510,565); TB=[(int(px(x-.55,0,0)[0])-4,212,int(px(x+.55,0,0)[0])+4,572) for x in T1]; WL=(1420,205,1800,590)
for o in wh+[ball]+fuel_: show(o,False)
revs(0); setb(0); show(fill,False)
if os.environ.get('ONLY','')!='late':
    setacc(0); shot('N',spp=64); setacc(1); shot('W',spp=64)
    revs(99999); shot('lit',RAIL); revs(0)
setacc(0); show(ball,True); setg(0,0); shot('ball',DISH,64); show(ball,False)
# full
H0=H; setacc(0); show(fill,True); fill.scale=(1,H,1); fill.location.z=TZ0+.12; pist.location.z=50; rod.location.z=50
def bothtubes(n):
    shot(n+'_b',(TB[0][0],212,TB[0][2],572)); shot(n+'_f',(TB[1][0],212,TB[1][2],572))
fub=cz([(0,TZ0+.10),(.335,TZ0+.10),(.335,TZ0+.12+H),(0,TZ0+.12+H)],petrol.data.materials[0],T1[1],.10)
bothtubes('full0'); setacc(1); shot('full1_b',(TB[0][0],212,TB[0][2],572)); setacc(0)
show(fub,False); show(petrol,True); show(men,True); setb(10); bothtubes('mid')
print('fuelmid',px(T1[1],.10,TZ0+.12+H*fu)); show(petrol,False); show(men,False)
# plain drums where the tyres go: their light and the wells' shade
for e in TYR: x,y,z=e.location; cx_([(0,-.44),(.70,-.44),(.70,.44),(0,.44)],trd,x,z,y)
shot('drum',WL,64); print('TKDONE')
