import numpy as np
from PIL import Image
W,H=320,110
P=lambda h:tuple(int(h[i:i+2],16) for i in(0,2,4))
img=np.zeros((192,W,4),np.uint8); a=img[:H]
sky=[P(x) for x in('0b2f45','0e4457','125f6b','1d7f80','3aa093','6fbb9e','a9cfa2','e3d9a3','fbd08c','ffb977','ff9f6b')]
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
HZ=62
for y in range(HZ):
    t=(y/HZ)**1.15*(len(sky)-1)
    for x in range(W):
        k=int(t+B[y%4,x%4]*0.999); a[y,x]=(*sky[min(k,len(sky)-1)],255)
def px(x,y,c):
    if 0<=x<W and 0<=y<H: a[int(y),int(x)]=(*c,255)
# sun: white-gold with a dithered halo
cx,cy=160,40
for y in range(HZ):
    for x in range(W):
        d=((x-cx)**2+(y-cy)**2)**.5
        if d<15: px(x,y,P('fff6d6') if d<13.4 else P('ffe49c'))
        elif d<24 and (24-d)/9>B[y%4,x%4]: px(x,y,P('ffdc97'))
r=np.random.default_rng(8)
def cloud(x,y,w):
    for i in range(w):
        h=int(3.2*np.sin(np.pi*i/w)+r.integers(0,2)); 
        for j in range(h): px(x+i,y-j,P('fff0d0') if j==h-1 else P('ffd3a6'))
    for i in range(2,w-2): px(x+i,y+1,P('d99f8c'))
for c in((22,22,34),(66,30,22),(222,18,40),(272,29,26),(118,14,18)): cloud(*c)
# city: two layers of towers, haze behind
def tower(x,w,h,c,lit,top=0,base=HZ):
    for i in range(w):
        for j in range(h):
            px(x+i,base-1-j,c)
            if lit and i%2==1 and j%3==1 and j<h-2 and r.random()<0.55: px(x+i,base-1-j,lit)
    if top==1:
        for j in range(8): px(x+w//2,base-h-j,c)
    if top==2:
        for k in range(w//2):
            for i in range(k,w-k): px(x+i,base-h-1-k,c)
    if top==3:
        for i in range(w): 
            for j in range(int((i/w)*7)): px(x+i,base-h-j,c)
far=P('7fa39a'); 
for i in range(46): tower(int(r.integers(30,290)),int(r.integers(3,8)),int(r.integers(5,17)),far,None,int(r.integers(0,3)))
near=P('24505f'); win=P('ffd98a')
for x,w,h,t in((58,7,20,2),(67,6,27,3),(75,8,17,0),(85,5,31,1),(92,9,22,3),(103,6,15,0),(206,8,19,0),(216,6,28,2),(224,9,23,3),(235,5,33,1),(242,8,18,0),(252,7,24,2)): tower(x,w,h,near,win,t)
# the very tall one: setbacks to a needle
for i,(w,h) in enumerate(((13,18),(9,30),(6,40),(4,47),(2,53),(1,59))): tower(128-w//2,w,h,P('1a4254'),win if w>3 else None)
# dunes
def dune(base,amp,f,ph,c,cs,y1=HZ+7):
    for x in range(W):
        h=base+amp*np.sin(x*f+ph)+amp*.45*np.sin(x*f*2.3+ph*1.7)
        slope=np.cos(x*f+ph)
        for y in range(int(h),y1):
            px(x,y,cs if slope*1.0+(y-h)*0.06+B[y%4,x%4]*0.5>0.62 else c)
dune(57,3,.028,.4,P('e9a866'),P('c9814f')); dune(60.5,2.2,.05,2,P('f2bd78'),P('d8955c'))
# ground tone below the horizon (the road itself is the shader's)
a[HZ:H]=(*P('eab574'),255)
# palms, drawn by hand
palm=["......G...GG....","..GGG.GG.GGGG...",".GGgGGGGGGggGGG.","GG...GGgGG....GG","G...GGGTGGGG...G","...GG.TT..GGG...","..GG..T.....GG..","..G..TT......G..","......T.........",".....TT.........",".....T..........","....TT..........","....T...........","....T...........","...TT...........","...T............","...T............","...T............","..TT............"]
def spr(s,x,y,m,k=1,flip=False,dst=None):
    for j,row in enumerate(s):
        row=row[::-1] if flip else row
        for i,ch in enumerate(row):
            if ch in m:
                for u in range(k):
                    for v in range(k):
                        X,Y=x+i*k+u,y+j*k+v
                        if dst is None: px(X,Y,m[ch])
                        elif 0<=Y<192 and 0<=X<W: dst[Y,X]=(*m[ch],255)
pc={'G':P('1c6b54'),'g':P('2f9468'),'T':P('6b4030')}
for x,y,k,f in((4,30,2,False),(36,46,1,True),(282,28,2,True),(268,47,1,False),(20,47,1,False),(306,45,1,True)): spr(palm,x,y,pc,k,f)
# sprites below row 110: the car from behind (straight, leaning) 60 x 30, drawn left half and mirrored
half=["..............................","..............KKKKKKKKKKKKKKKK","............KKBBBBBBBBBBBBBBBB","...........KBBbbbbbbbbbbbbbbbb","..........KBBWWWWWWWWWWWWWWWWW",".........KBBWwwwwwwwwwwwwwwwww","........KBBWwwwwwwwwwwwwwwwwww",".......KBBWwwwwwwwwwwwwwwwwwww","......KBBbbbbbbbbbbbbbbbbbbbbb","....KKBBBBBBBBBBBBBBBBBBBBBBBB","..KKBBhhhhhhhhhhhhhhhhhhhhhhhh",".KBBBhBBBBBBBBBBBBBBBBBBBBBBBB",".KBBBBBBBBBBBBBBBBBBBBBBBBBBBB","KBBBKKKKKKKKKKKKKBBBBBBBBBBBBB","KBBKRRRRRRRRRRRRrKBBBBBBBBBBBB","KBBKRooooooooooRrKBBBBBBBBBHHB","KBBKRRRRRRRRRRRRrKBBBBBBBBBHHH","KBBBKKKKKKKKKKKKKBBBBBBBBBBHHB","KBbbBBBBBBBBBBBBBBBBBBBBBBBBBB","KBbbbbbbbbbbbbbbbbbKKKKKKKKKKK","KBbbbbbbbbbbbbbbbbbKYYYYYYYYYY","KbbbbbbbbbbbbbbbbbbKYYYYYYYYYY","KKbbbbbbbbbbbbbbbbbKKKKKKKKKKK",".KKdddddddddddddddddddddddddd.",".KddKKKKKKddddddddddKdKdKdKdKd",".KdKSSKSSKdddddddddddKdKdKdKdK",".KKKSSKSSKKKKKKKKKKKKKKKKKKKKK",".TTTTKKKTTTT..................",".TTTTTTTTTTT..................","..TTTTTTTTT..................."]
half=[h.ljust(30,'.')[:30] for h in half]
col={'K':P('101820'),'B':P('f05a5a'),'b':P('c63a4c'),'h':P('ff9c86'),'d':P('4a1a2c'),'W':P('bfe9e0'),'w':P('2b5a68'),'R':P('ff2a2a'),'o':P('ff9a5a'),'r':P('a01224'),'Y':P('ffe9a8'),'S':P('b8c4c4'),'T':P('16181c'),'H':P('fff4dc')}
full=[h+h[::-1] for h in half]
spr(full,2,114,col,1,False,img)
# braking: same car, lamps blown out
spr(full,66,114,{**col,'R':P('ffdf9a'),'o':P('ffffff'),'r':P('ff5a3a')},1,False,img)
# a dust puff, a sign, small cactus
dust=["...oo..o...",".oooooooo..","ooooOOoooo.","oOOOOOOOooo",".oOOOOOOoo.","..ooooooo.."]
spr(dust,132,114,{'o':P('ffd9a0'),'O':P('fff0cc')},1,False,img)
Image.fromarray(img).save('arcade.png')
