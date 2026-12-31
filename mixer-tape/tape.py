"""Draws the four strips of masking tape the Mixer's names are written on: python3 mixer-tape/tape.py
Needs numpy, scipy and Pillow. If you change the picture, give the file a new name."""
import pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1
here=pathlib.Path(__file__).resolve().parent
R=np.random.default_rng(79);W,H,N=480,200,4;out=[]
n=lambda s:(lambda a:(a-a.mean())/a.std())(G(R.standard_normal((H,W)),s))
def walk(k,s,amp):
    a=G1(R.standard_normal(k),s);return a/a.std()*amp
for v in range(N):
    y,x=np.mgrid[0:H,0:W].astype(float)
    top=13+walk(W,60,1.6)+walk(W,2,.35);bot=H-19+walk(W,60,1.6)+walk(W,2,.35)
    # torn ends: a slanted tear with coarse and fine teeth
    tear=lambda:walk(H,14,4.5)+walk(H,3,2.6)+walk(H,.8,1.3)+np.linspace(-1,1,H)*R.uniform(-7,7)
    L=17+tear();Rr=W-19+tear()
    d=np.minimum.reduce([y-top[None,:],bot[None,:]-y,x-L[:,None],Rr[:,None]-x])
    a=np.clip(d+.5,0,1)
    crepe=n((9,.75))*.55+n((22,1.7))*.5+n((3,.6))*.25
    # height map lit from the upper left
    big=n((26,34));h=crepe*.9+big*1.6
    for _ in range(3):
        c=R.uniform(60,W-60);s=R.uniform(-.35,.35);h+=R.uniform(1,2.4)*np.exp(-((x-c-s*(y-H/2)-walk(H,18,3)[:,None])/2.2)**2)
    gy,gx=np.gradient(h);light=1-gx*.052-gy*.06
    col=np.array([227,205,158.])[None,None]*np.ones((H,W,1))
    col+=(n((30,45))*4.5)[...,None]*np.array([1,1,1.4]);col+=(n(.7)*2.2)[...,None]
    col*=light[...,None]
    endd=np.minimum(x-L[:,None],Rr[:,None]-x);fib=np.clip(1-endd/5,0,1)*(.6+.4*np.clip(n((1,2)),-1,1))
    col=col*(1-fib[...,None]*.55)+np.array([246,234,206.])*fib[...,None]*.55
    edge=np.clip(1-np.minimum(y-top,bot-y)/2.5,0,1);col*=1-edge[...,None]*.12
    sh=G(np.roll(a,(5,2),(0,1)),4.5)*.55
    A=a+sh*(1-a);rgb=col*a[...,None]/np.maximum(A,1e-4)[...,None]
    out.append(np.dstack([np.clip(rgb,0,255),A*255]).astype(np.uint8))
im=Image.fromarray(np.vstack(out),'RGBA');im.save(here/'../media/mixer-tape.webp',quality=82,method=6)
