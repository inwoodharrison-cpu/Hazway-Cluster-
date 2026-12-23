import sys; sys.path.insert(0,'.'); from lib import *; import numpy as np
s=reset(int(sys.argv[1])); world((0.10,0.10,0.10),0.6)
rng=np.random.default_rng(11); N=700
def noise(n,oct,seed):
    import cv2; r=np.random.default_rng(seed); h=np.zeros((n,n)); a=1
    for o in range(oct):
        k=3*2**o+2; g=cv2.resize(r.random((k,k)),(n,n),interpolation=cv2.INTER_CUBIC).clip(0,1); h+=a*(1-abs(2*g-1))**1.7 if o<6 else a*g*0.6; a*=0.47
    return h
h=noise(N,8,5); h=(h-h.min())/(h.max()-h.min())
x=np.linspace(-30,30,N); y=np.linspace(0,60,N); X_,Y_=np.meshgrid(x,y)
valley=np.clip((abs(X_+2.2*np.sin(Y_*0.16))-1.2)/9,0,1)**0.9
z=h*(0.6+7.2*valley)*np.clip(Y_/9,0.12,1)-0.4
v=np.stack([X_,Y_,z],-1).reshape(-1,3); i=np.arange(N*N).reshape(N,N)
f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
d=bpy.data.meshes.new('t'); d.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('t',d); link(o,mat('g',(0.5,0.5,0.5),0,0.9))
for p in d.polygons: p.use_smooth=True
c=s.camera; c.data.type='PERSP'; c.data.lens=20; c.location=(0,-1,3.1); c.rotation_euler=(math.radians(88.5),0,0)
l=bpy.data.lights.new('sun','SUN'); l.energy=3.2; l.angle=0.01; o=bpy.data.objects.new('sun',l); o.rotation_euler=(math.radians(62),0,math.radians(-58)); s.collection.objects.link(o)
w=bpy.context.scene.world; vl=s.view_layers[0]; vl.use_pass_mist=True
render('viper_terrain.png')
