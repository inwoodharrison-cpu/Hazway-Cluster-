import cairocffi as cairo, numpy as np, cv2, math
from PIL import Image, ImageDraw, ImageFont
S=2; W,H=1920*S,660*S; F=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'fonts-src', '')
RED=(0.86,0.17,0.075); CREAM=(0.955,0.875,0.735); INK=(0.030,0.024,0.024); G1=(0.115,0.098,0.092); G2=(0.20,0.17,0.155); G3=(0.42,0.365,0.315)
rng=np.random.default_rng(4)
def surf(): sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(sf); c.scale(S,S); return sf,c
def arr(sf): return np.frombuffer(sf.get_data(),np.uint8).reshape(H,W,4).astype(np.float32)/255
def fbm(w,h,base,oct,seed):
    r=np.random.default_rng(seed); o=np.zeros((h,w),np.float32); a=1;t=0
    for k in range(oct): g=r.random((int(base*2**k*h/w)+2,base*2**k+2)).astype(np.float32); o+=a*cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC); t+=a; a*=0.5
    return o/t
img=np.ones((H,W,3),np.float32)*np.array(INK,np.float32)
dx=(fbm(W,H,90,3,1)-0.5)*14; dy=(fbm(W,H,90,3,2)-0.5)*14; gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
grain=fbm(W,H,500,2,7); wood=cv2.resize(np.random.default_rng(9).random((H//5,24)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)
def put(sf,wear=0.25,rough=1.0):
    """a printed block: edges a little rough, ink worn with the wood's grain"""
    global img
    a=arr(sf); a=cv2.remap(a,gx+dx*rough,gy+dy*rough,cv2.INTER_LINEAR); al=a[...,3:4]; rgb=a[...,2::-1]
    w=np.clip(1-wear*np.clip((grain*0.6+wood*0.6-0.62)*3.2,0,1),0,1)[...,None]
    img=img*(1-al*w)+rgb*w
# the sun, with rays of the woodcut and a halftone foot
sf,c=surf(); c.set_source_rgb(*RED); c.arc(960,318,282,0,7); c.fill(); put(sf,0.22)
sf,c=surf(); c.set_source_rgb(*INK); st=11
for j in range(60):
    for i in range(120):
        x=960-660+i*st+(j%2)*st/2; y=360+j*st*0.86; t=(y-372)/230
        if t>0 and math.hypot(x-960,y-318)<290: c.arc(x,y,min(1,t)**0.8*st*0.62,0,7); c.fill()
put(sf,0.0,0.3)
# mountains: three ranges of cut paper with hatching and snow
def ridge(seed,base,amp,peaks,step=8):
    r=np.random.default_rng(seed); xs=np.arange(-20,1960,step); y=np.full(len(xs),float(base))
    for px,ph,pw in peaks: y=np.minimum(y,base-ph*np.clip(1-abs(xs-px)/pw,0,1)**1.25)
    n=np.cumsum(r.normal(0,1,len(xs))); n-=np.linspace(n[0],n[-1],len(n)); y+=n*amp*0.35+r.normal(0,amp*0.35,len(xs)); return xs,y
def range_(seed,base,amp,peaks,col,snow=None,hatch=None):
    xs,y=ridge(seed,base,amp,peaks); sf,c=surf(); c.move_to(-20,700)
    for a,b in zip(xs,y): c.line_to(a,b)
    c.line_to(1960,700); c.close_path(); p=c.copy_path(); c.set_source_rgb(*col); c.fill(); put(sf,0.12)
    sf,c=surf(); c.append_path(p); c.clip(); r=np.random.default_rng(seed+50)
    if hatch:
        c.set_source_rgb(*hatch)
        for a,b in zip(xs[::2],y[::2]):
            for k in range(2):
                x0=a+r.uniform(-6,6); y0=b+r.uniform(14,70); L=r.uniform(16,60); s=0.55*np.sign(math.sin(a*0.013+k)); c.set_line_width(r.uniform(0.8,2.2)); c.move_to(x0,y0); c.line_to(x0+s*L*0.6,y0+L); c.stroke()
    if snow:
        for px,ph,pw in peaks:
            if ph<120: continue
            top=base-ph; c.set_source_rgb(*snow); c.move_to(px,top-16); d=ph*0.40; n=9
            wr=pw*0.40; c.line_to(px+wr,top+d)
            for i in range(n): u=1-(i+0.5)/n*2; c.line_to(px+wr*u*0.96,top+d*(abs(u)*0.85+(0.28 if i%2 else -0.05))+8)
            c.line_to(px-wr,top+d); c.close_path(); c.fill()
            c.set_source_rgb(*INK); c.set_line_width(1.6)
            for i in range(16): u=r.uniform(-0.7,0.7); y0=top+abs(u)*d*0.9+r.uniform(4,20); c.move_to(px+wr*u*0.8,y0); c.line_to(px+wr*u,y0+r.uniform(12,34)); c.stroke()
    put(sf,0.2)
    return xs,y
range_(3,560,5,[(640,120,260),(1250,150,300),(300,90,300),(1640,100,300)],G2)
range_(8,585,6,[(330,168,330),(1590,190,360)],G1,CREAM,G2)
# mist: flat cream-grey bands with rounded ends
sf,c=surf()
for x0,x1,y,h,k in((-40,520,512,15,.75),(150,700,534,11,.5),(1240,1960,520,14,.7),(1130,1500,543,10,.45),(1500,1960,488,9,.4)):
    c.set_source_rgba(*G3,k); c.new_sub_path(); c.arc(x1,y,h/2,-math.pi/2,math.pi/2); c.arc(x0,y,h/2,math.pi/2,1.5*math.pi); c.fill()
put(sf,0.3,0.6)
# the pass: a hairpin road up the near hill
sf,c=surf(); c.move_to(-20,700)
r=np.random.default_rng(21)
for i in range(100): x=-20+i*20; c.line_to(x,592+16*math.sin(x*0.006+1)+10*math.sin(x*0.017)-26*math.exp(-((x-1480)/240)**2)-20*math.exp(-((x-420)/260)**2))
c.line_to(1960,700); c.fill_preserve(); c.set_source_rgb(*INK); c.fill(); put(sf,0,0.6)
def road(pts,w0,w1):
    sf,c=surf(); n=len(pts)
    P=[]
    for i in range(n-1):
        p0,p1,p2,p3=pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,n-1)]
        for t in np.linspace(0,1,24,endpoint=False): P.append(tuple(0.5*((2*b)+(cc-a)*t+(2*a-5*b+4*cc-d)*t*t+(-a+3*b-3*cc+d)*t**3) for a,b,cc,d in zip(p0,p1,p2,p3)))
    c.set_line_cap(1)
    for col,k in((CREAM,1.0),(G1,0.72)):
        c.set_source_rgb(*col)
        for i in range(len(P)-1): w=w0+(w1-w0)*i/len(P); c.set_line_width(w*k); c.move_to(*P[i]); c.line_to(*P[i+1]); c.stroke()
    c.set_source_rgb(*RED)
    for i in range(0,len(P)-6,14): w=w0+(w1-w0)*i/len(P); c.set_line_width(max(0.8,w*0.09)); c.move_to(*P[i]); c.line_to(*P[i+5]); c.stroke()
    put(sf,0.1,0.5); return P
road([(1960,652),(1760,628),(1560,640),(1420,618),(1540,598),(1660,588),(1600,570),(1500,562),(1540,548),(1590,540)],24,3)
# waves, lower left: seigaiha
sf,c=surf()
for j in range(5):
    for i in range(18):
        x=-20+i*44+(j%2)*22; y=598+j*17
        if x>700-j*18: continue
        c.new_path(); c.arc(x,y+22,22,0,7); c.set_source_rgb(*INK); c.fill()
        for rr,cl,lw in((21,CREAM,2.4),(15,RED,2.6),(9,CREAM,2.0),(3.6,CREAM,2.4)): c.new_path(); c.arc(x,y+22,rr,math.pi,2*math.pi); c.set_source_rgb(*cl); c.set_line_width(lw); c.stroke()
put(sf,0.28,0.5)
# pine branch, top right
sf,c=surf(); r=np.random.default_rng(5)
def branch(x,y,a,L,w,d=0):
    n=9
    for i in range(n):
        x2=x+math.cos(a)*L/n; y2=y+math.sin(a)*L/n; c.set_source_rgb(*G2); c.set_line_width(max(1,w*(1-i/n*0.6))); c.set_line_cap(1); c.move_to(x,y); c.line_to(x2,y2); c.stroke(); x,y=x2,y2; a+=r.uniform(-0.2,0.2)
        if d<2 and i>1 and r.random()<0.62: branch(x,y,a+r.choice([-1,1])*r.uniform(0.5,0.9),L*0.42,w*0.5,d+1)
        if d>0 and i>3: tuft(x,y)
def tuft(x,y):
    for k in range(15): a=-math.pi/2+r.uniform(-1.25,1.25); L=r.uniform(13,24); c.set_source_rgb(*(G3 if k%4 else CREAM)); c.set_line_width(1.2); c.move_to(x,y); c.line_to(x+L*math.cos(a),y+L*math.sin(a)*0.8); c.stroke()
branch(1900,212,math.pi+0.32,250,9); put(sf,0.1,0.5)
# lettering
def glyphs(text,font,size,xy,col,vertical=False,gap=0,wear=0.3,rot=0):
    global img
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); f=ImageFont.truetype(F+font,int(size*S)); x,y=xy
    for ch in (text if vertical else [text]):
        ch={'ー':'｜'}.get(ch,ch) if vertical else ch; bb=d.textbbox((0,0),ch,font=f); w=bb[2]-bb[0]
        d.text((x*S-(w/2+bb[0] if vertical else 0),y*S-(0 if vertical else 0)),ch,fill=255,font=f); y+=size+gap
    a=np.asarray(im,np.float32)/255; a=cv2.remap(a,gx+dx*0.35,gy+dy*0.35,cv2.INTER_LINEAR)[...,None]
    w=np.clip(1-wear*np.clip((grain-0.55)*6,0,1),0,1)[...,None]; img=img*(1-a*w)+np.array(col,np.float32)*a*w
glyphs('ハズウェイ','DelaGothicOne-Regular.ttf',50,(1290,150),RED,True,1)
glyphs('峠','YujiBoku-Regular.ttf',118,(612,206),CREAM,True)
for t,y in(('油温',206),('過給',282),('燃料',358)): glyphs(t,'KaiseiTokumin-ExtraBold.ttf',34,(1372,y),RED)
glyphs('速度','KaiseiTokumin-ExtraBold.ttf',30,(168,150),RED)
# the seal
sf,c=surf(); c.set_source_rgb(*RED); c.rectangle(584,352,56,56); c.fill(); put(sf,0.45); glyphs('H','DelaGothicOne-Regular.ttf',44,(612,344),CREAM,True)
# thin rules under the readouts
sf,c=surf(); c.set_source_rgb(*G3); c.set_line_width(1.4)
for y in(256,332,408): c.move_to(1372,y); c.line_to(1790,y); c.stroke()
put(sf,0.4,0.4)
# ribbon for the song
sf,c=surf(); y0,y1=566,640
c.set_source_rgb(*tuple(v*0.62 for v in CREAM))
for s in(-1,1): c.move_to(960+s*300,y0+14); c.line_to(960+s*392,y0+14); c.line_to(960+s*362,(y0+y1)/2+14); c.line_to(960+s*392,y1+12); c.line_to(960+s*300,y1+12); c.close_path(); c.fill()
c.set_source_rgb(*CREAM); c.move_to(620,y0); c.curve_to(850,y0-10,1070,y0+8,1300,y0-2); c.line_to(1300,y1-2); c.curve_to(1070,y1+8,850,y1-10,620,y1); c.close_path(); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(2.2); c.stroke()
put(sf,0.10,0.5)
out=cv2.resize(np.clip(img,0,1),(1920,660),interpolation=cv2.INTER_AREA); out=out**0.95
Image.fromarray((out*255+0.5).astype(np.uint8)).save('touge.png')
# the brush: one loaded stroke, unrolled (x: along, y: across)
n,m=1024,96; r=np.random.default_rng(3); st=np.zeros((m*2,n),np.float32)
streak=cv2.resize(r.random((64,10)).astype(np.float32),(n,m*2),interpolation=cv2.INTER_CUBIC); fine=cv2.resize(r.random((m*2,26)).astype(np.float32),(n,m*2),interpolation=cv2.INTER_CUBIC)
yy=np.linspace(-1,1,m*2)[:,None]; xx=np.linspace(0,1,n)[None]
half=0.80-0.16*xx+0.05*np.sin(xx*17)+0.06*(cv2.resize(r.random((1,40)).astype(np.float32),(n,1),interpolation=cv2.INTER_CUBIC)-0.5)
ed=np.clip((half-abs(yy)+(streak-0.5)*0.22)*14,0,1); dry=np.clip(xx*1.25-0.22,0,1)
st=ed*np.clip(1-np.clip((dry-(1-(streak*0.45+fine*0.55)))*5,0,1),0,1)
Image.fromarray((cv2.resize(st,(n,m),interpolation=cv2.INTER_AREA)*255).astype(np.uint8)).save('touge_brush.png')
