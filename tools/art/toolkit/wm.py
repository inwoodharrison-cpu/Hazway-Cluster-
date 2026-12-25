from parts import *
CN=os.environ.get('C','orange'); sc=reset((.05,.055,.065),.45); ang=lambda v:math.radians(-130+260*v)
PAINT=dict(pink=(.95,.02,.30),lime=(.50,.95,.0),teal=(.0,.60,.50),orange=(.95,.17,.008),blue=(.0,.13,.80),red=(.72,.006,.012),green=(.10,.62,.02),yellow=(.95,.55,.0),white=(.80,.82,.84),purple=(.30,.03,.70),ice=(.02,.52,.72))[CN]
LIT=COL.get(CN,PAINT)
face=finish('face',(.47,.465,.455),rough=.42,kind='brush',k=.10,scale=110); facd=finish('facd',(.15,.152,.162),.95,.36,'brush',.10,110); edge=mat('edge',(.90,.89,.87),1,.13); edged=mat('edged',(.42,.42,.44),1,.16)
case=finish('case',(.56,.55,.54),rough=.33,kind='brush',k=.16,scale=80); base=finish('base',(.17,.175,.19),1,.28,'geneva',.30,30)
brass=finish('brass',(.95,.62,.27),1,.27,'sun'); steel=finish('steel',(.74,.75,.77),1,.24,'sun'); black=mat('blk',(.002,.002,.002),.0,.9); black.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0; hole=mat('hole',(.05,.05,.055),.8,.35); ruby=mat('ruby',(.75,.004,.05),0,.04,trans=.5,ior=1.77,emit=(.8,0,.04),es=.10)
rub=mat('rub',PAINT,0,.42,coat=.25); pnt=mat('pnt',PAINT,0,.35,emit=PAINT,es=.25); lite=emi('lite',LIT,2.2)
num=mat('num',(.88,.88,.86),0,.5,emit=(1,.99,.96),es=.62); numr=mat('numr',(.85,.02,.015),0,.5,emit=(1,.02,.015),es=.75); sm=mat('sm',(.55,.55,.55),0,.5,emit=(1,1,1),es=.22); ink=mat('ink',(.02,.02,.02),0,.6)
scr=emi('scr',(.95,.97,1),1.0); scd=emi('scd',(.50,.53,.58),.75)
B='BarlowSemiCondensed-Medium.ttf'; M='Michroma-Regular.ttf'
def bridge(g,th,y,dark=False,ch=.055):
    plate(g,th,edged if dark else edge,y,ch); plate(g.buffer(-ch*1.02),.012,facd if dark else face,y-.005,.001)
def fil(g,r=.10): return g.buffer(-.04).buffer(.04+r,8).buffer(-r)
def ton(w,h,bx,bz,r=.8):
    p=[]
    for a,b,k in(((-w,h),(w,h),1),((w,h),(w,-h),0),((w,-h),(-w,-h),1),((-w,-h),(-w,h),0)):
        for i in range(48):
            t=i/48;x=a[0]+(b[0]-a[0])*t;z=a[1]+(b[1]-a[1])*t;s=1-(2*t-1)**2
            if k: z+=bz*s*(1 if a[1]>0 else -1)
            else: x+=bx*s*(1 if a[0]>0 else -1)
            p.append((x,z))
    return Polygon(p).buffer(-r).buffer(r,20)
