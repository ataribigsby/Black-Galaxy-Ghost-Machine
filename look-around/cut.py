"""Cuts the painted room into the layers in art/. The painting itself is inside index.html; this expects it at /tmp/room.png."""
import cv2,numpy as np,json
from PIL import Image
R=cv2.imread('/tmp/room.png');H,W=R.shape[:2]
def poly(*ps):
    m=np.zeros((H,W),np.uint8)
    for p in ps: cv2.fillPoly(m,[np.array(p,np.int32)],255,cv2.LINE_AA)
    return m
sky=np.zeros((H,W),np.uint8);x0,y0,x1,y1,r=398,16,1288,408,46
cv2.rectangle(sky,(x0+r,y0),(x1-r,y1),255,-1);cv2.rectangle(sky,(x0,y0+r),(x1,y1),255,-1)
for cx in(x0+r,x1-r):cv2.circle(sky,(cx,y0+r),r,255,-1,cv2.LINE_AA)
spk=poly([(333,150),(375,127),(553,144),(553,431),(428,431),(428,245),(333,236)],[(1147,143),(1322,127),(1362,148),(1362,233),(1306,236),(1306,440),(1147,431)])
tape=poly([(0,209),(22,207),(427,242),(427,686),(44,734),(0,728)]);cv2.circle(tape,(347,337),88,255,-1,cv2.LINE_AA)
rack=poly([(1306,234),(1652,206),(1672,210),(1672,712),(1640,712),(1500,700),(1470,706),(1306,680)])
con=poly([(578,470),(1232,470),(1321,722),(1318,727),(498,727),(492,722)])
chair=poly([(455,941),(455,890),(484,868),(492,810),(520,776),(580,763),(780,762),(840,768),(900,762),(1080,757),(1122,775),(1146,812),(1156,868),(1181,890),(1181,941)])
desk=poly([(0,722),(44,734),(427,686),(427,608),(1306,608),(1306,680),(1672,712),(1672,941),(0,941)])
def fill(img,hole,grow=9):
    h=cv2.dilate(hole,np.ones((grow,grow),np.uint8));s=.5
    a=cv2.resize(img,None,fx=s,fy=s,interpolation=cv2.INTER_AREA);b=(cv2.resize(h,None,fx=s,fy=s)>8).astype(np.uint8)*255
    f=cv2.resize(cv2.inpaint(a,b,6,cv2.INPAINT_TELEA),(W,H));k=(cv2.GaussianBlur(h,(0,0),2)/255.)[...,None]
    k=np.maximum(k,(h>0)[...,None]);return (img*(1-k)+f*k).astype(np.uint8)
U=lambda *m:np.maximum.reduce(m)
sub=lambda a,b:cv2.subtract(a,b)
full=np.full((H,W),255,np.uint8)
skyimg=fill(R,U(sub(full,sky),spk),13)
wall=fill(R,U(spk,tape,rack,con,chair,desk))
foot=cv2.GaussianBlur(cv2.dilate(poly([(505,690),(1310,690),(1330,731),(484,731)]),np.ones((5,5),np.uint8)),(0,0),13)/255.
under=cv2.GaussianBlur(poly([(0,640),(424,640),(428,684),(25,732),(0,728)],[(1306,632),(1306,679),(1650,714),(1672,712),(1672,640)]),(0,0),9)/255.      # shadows of the tape deck and rack
spkI=fill(R,U(tape,rack))
deskI=fill(R,U(tape,rack,con,chair))
# What the sequencer and chair hide: carry each row of desk across from side to side, then add grain.
rs=np.random.default_rng(4);grain=cv2.GaussianBlur(rs.normal(0,1,(H,W)).astype(np.float32),(0,0),sigmaX=34,sigmaY=.9);grain/=grain.std()
hole=cv2.dilate(U(con,chair),np.ones((9,9),np.uint8))>0;carry=deskI.astype(np.float32)
ref=cv2.GaussianBlur(R[738:755].astype(np.float32).mean(0)[None],(0,0),sigmaX=30,sigmaY=1)[0]     # the clear strip of desk between them
side=R[:,1192:1290].astype(np.float32).mean(1);shade=side.mean(1)/side[738:755].mean()           # how light falls off down the desk
shade[:738]=1;shade[738:]=np.minimum(shade[738:],1.5)
for y in range(600,H):
    xs=np.flatnonzero(hole[y])
    if len(xs):a0,a1=xs[0],xs[-1]+1;carry[y,a0:a1]=ref[a0:a1]*shade[y]*(1+.13*grain[y,a0:a1,None])
soft=cv2.GaussianBlur(hole.astype(np.float32),(0,0),3)[...,None]*hole[...,None]*np.clip((np.arange(H)-716)/16,0,1)[:,None,None]
deskI=np.clip(deskI*(1-soft)+carry*soft,0,255).astype(np.uint8)
# speakers: let them run on behind the decks; desk: let it run on behind what stands on it
spkA=U(spk,poly([(333,150),(428,140),(428,431),(333,431)],[(1306,140),(1362,148),(1362,440),(1306,440)]))
deskA=U(desk,poly([(0,600),(1672,600),(1672,941),(0,941)]))
def out(n,img,a,q=88):
    a=cv2.GaussianBlur(a,(0,0),.7)
    Image.fromarray(np.dstack([img[...,::-1],a])).save(f'/tmp/cutart/{n}.webp',quality=q,method=6)
deskI=(deskI*(1-.75*foot[...,None])*(1-.8*under[...,None])).astype(np.uint8)
out('sky',skyimg,full);out('wall',wall,sub(full,sky));out('speakers',spkI,spkA);out('desk',deskI,deskA)
out('chair',R,chair)
b=[0.32924641148325356,0.08767268862911792,0.7532894736842105,0.5074388947927737]
p=Image.open('/home/claude/black-galaxy-ghost-machine/haunted-pair/art/room-trim.webp').convert('RGBA')
c=Image.new('RGBA',(W*2,H*2));w,h=round((b[2]-b[0])*W*2),round((b[3]-b[1])*H*2);c.paste(p.resize((w,h),Image.LANCZOS),(round(b[0]*W*2),round(b[1]*H*2)));c.save('art/pair.webp',quality=88,method=6)
