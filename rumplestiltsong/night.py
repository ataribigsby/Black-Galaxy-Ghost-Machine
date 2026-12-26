"""Paints the forest behind the string:  python3 rumplestiltsong/night.py  -> art/night.png
Bare trees in four depths with mist between them, and a low moon where the wheel turns."""
import math, random, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
random.seed(5); W,H=1128,600; Z=2
yy,xx=np.mgrid[0:H,0:W].astype('f4'); d=np.hypot(xx-W/2,yy-H/2)
def glow(r,p=1):return np.exp(-(d/r)**2)**p
sky=np.stack([10+16*(yy/H)+88*glow(330)+30*glow(560),13+15*(yy/H)+50*glow(330)+20*glow(560),27+14*(yy/H)+16*glow(330)+8*glow(560)],2)
rough=np.asarray(Image.fromarray((np.random.default_rng(3).random((40,70))*255).astype('u1')).resize((W,H),Image.BICUBIC),'f4')/255
fine=np.asarray(Image.fromarray((np.random.default_rng(4).random((110,200))*255).astype('u1')).resize((W,H),Image.BICUBIC),'f4')/255
disc=np.clip((232-d)/2.5,0,1)[...,None];moon=np.stack([188-46*rough-16*fine-.12*d,128-40*rough-12*fine-.13*d,58-20*rough-.09*d],2)
im=sky*(1-disc)+moon*disc
def tree(g,x,y,l,a,w):
    if w<.7 or l<5:return
    x2,y2=x+l*math.cos(a),y+l*math.sin(a);g.line([(x,y),(x2,y2)],fill=255,width=max(1,round(w)));g.ellipse([x2-w/2,y2-w/2,x2+w/2,y2+w/2],fill=255)
    for _ in range(random.choice((2,2,3))):tree(g,x2,y2,l*random.uniform(.66,.88),a+random.uniform(-.62,.62)-.05*math.cos(a),w*random.uniform(.55,.76))
for depth,(n,size,shade,mist) in enumerate(((26,46,(74,50,34),.30),(16,66,(44,32,30),.24),(9,92,(20,17,22),.16),(5,128,(6,6,11),0))):
    m=Image.new('L',(W*Z,H*Z));g=ImageDraw.Draw(m);floor=H*(.86+.035*depth)
    for i in range(n):
        x=random.uniform(-.02,1.02)*W;off=abs(x/W-.5)
        if depth>0 and off<(.17,.23,.33,.43)[depth]:x=(.5+math.copysign(random.uniform((0,.24,.34,.44)[depth],.53),x/W-.5))*W
        tree(g,x*Z,(floor+20)*Z,size*Z*random.uniform(.8,1.15),-math.pi/2+random.uniform(-.12,.12),size*.17*Z)
    pts=[(0,H*Z)]+[(x*Z,(floor+5*math.sin(x/47+depth*2)+4*math.sin(x/19+depth))*Z) for x in range(0,W+8,8)]+[(W*Z,H*Z)];g.polygon(pts,fill=255)
    for _ in range(700 if depth>1 else 0):
        x=random.uniform(0,W);y=floor+8;g.line([(x*Z,y*Z),((x+random.uniform(-7,7))*Z,(y-random.uniform(8,20+8*depth))*Z)],fill=255,width=2)
    a=np.asarray(m.resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur((1.6,1,.6,.4)[depth])),'f4')[...,None]/255
    im=im*(1-a)+np.array(shade,'f4')*a
    f=(mist*np.exp(-((yy-floor+16)/62)**2)*(.6+.8*rough))[...,None];im=im*(1-f)+np.array((122,84,52),'f4')*f
edge=np.clip(1-.62*((np.abs(xx/W-.5)*2)**3+(np.abs(yy/H-.5)*2)**4*.6),.2,1)[...,None]
Image.fromarray(np.clip(im*edge*.82,0,255).astype('u1')).save(pathlib.Path(__file__).parent/'art'/'night.png')
