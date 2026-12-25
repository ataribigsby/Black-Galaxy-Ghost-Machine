# Draws the veil's lace: a floral border, sprigs and scalloped edge. White = thread.
import math,random
from PIL import Image,ImageDraw,ImageFilter
random.seed(5);W,H=4096,2048
im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im)
def line(p,w,v=255):
    p=[(x%(W*3),y) for x,y in p];d.line(p,fill=v,width=w,joint='curve')
def rose(x,y,r,rot=0,n=6):
    for k,(q,w) in enumerate(((1,7),(.68,6),(.38,5))):
        p=[]
        for i in range(181):
            a=i/180*2*math.pi;rr=r*q*(.72+.28*abs(math.sin(n*(a+rot+k*.4)/2)));p.append((x+rr*math.cos(a),y+rr*math.sin(a)))
        d.polygon(p,fill=(150,205,120)[k]);line(p,w)
    for i in range(n):
        a=rot+i*2*math.pi/n;line([(x+r*.38*math.cos(a),y+r*.38*math.sin(a)),(x+r*.93*math.cos(a),y+r*.93*math.sin(a))],4)
    d.ellipse([x-r*.12,y-r*.12,x+r*.12,y+r*.12],fill=255)
def leaf(x,y,a,l,w=.3):
    p=[];q=[]
    for i in range(21):
        t=i/20;b=math.sin(math.pi*t)*w*l;px=x+t*l*math.cos(a);py=y+t*l*math.sin(a);p.append((px-b*math.sin(a),py+b*math.cos(a)));q.append((px+b*math.sin(a),py-b*math.cos(a)))
    d.polygon(p+q[::-1],fill=170);line(p,5);line(q,5);line([(x,y),(x+l*math.cos(a),y+l*math.sin(a))],4)
def vine(x,y,a,n,s,c):
    p=[(x,y)]
    for i in range(n):
        a+=c*(1+i*.02);x+=s*math.cos(a);y+=s*math.sin(a);p.append((x,y))
        if i%5==2:leaf(x,y,a+(1 if i%2 else -1)*1.0,s*4.2)
    line(p,7);rose(x,y,s*2.3,a)

# a fine net ground, denser toward the hem
for y in range(0,H,15):
    k=min(1,max(0,(y-H*.45)/(H*.5)));v=int(10+75*k)
    for x in range((y//15%2)*8,W,16):d.ellipse([x-5,y-5,x+5,y+5],outline=v,width=2)
def bloom(x,y,r,rot):          # an old rose: petals folded over each other
    for q,n,v in((1,7,120),(.78,6,165),(.56,5,120),(.36,4,190)):
        p=[]
        for i in range(121):
            a=i/120*2*math.pi;w=abs(math.sin(n*(a+rot)/2))**.5;p.append((x+r*q*(.80+.20*w)*math.cos(a),y+r*q*(.80+.20*w)*math.sin(a)))
        d.polygon(p,fill=v);line(p,4)
        rot+=.7
    p=[(x+r*.24*(1-t/40)*math.cos(t*.42+rot),y+r*.24*(1-t/40)*math.sin(t*.42+rot)) for t in range(40)];line(p,4)
def frond(x,y,a,l,c,n=11):     # a fern, curling
    p=[(x,y)]
    for i in range(n):
        a+=c;x+=l/n*math.cos(a);y+=l/n*math.sin(a);p.append((x,y));b=l*.19*(1-i/n)+6
        for sgn in(-1,1):leaf(x,y,a+sgn*1.05,b,.26)
    line(p,5)
step=W//16
for i in range(-1,17):
    x=i*step+step/2;up=i%2;y=H-230-(70 if up else 0)
    frond(x-30,y-60,-math.pi/2-.75,330,.10);frond(x+30,y-60,-math.pi/2+.75,330,-.10);frond(x,y-90,-math.pi/2,430 if up else 300,.02 if i%4<2 else -.02,14)
    bloom(x,y,78 if up else 66,i*.6);bloom(x-74,y+66,38,i);bloom(x+74,y+66,38,i+2)
    for sg in(-1,1):leaf(x+sg*52,y+14,math.pi/2-sg*1.2,96,.28)
    for k,(r,w) in enumerate(((step/2,11),(step/2-17,5),(step/2-32,4))):d.arc([x-r,H-150-r*.55,x+r,H-150+r*.98],0,180,fill=255,width=w)
    for j in range(15):
        a=math.pi*j/14;px=x+(step/2-10)*math.cos(a);py=H-138+(step/2-10)*.84*math.sin(a);d.ellipse([px-9,py-9,px+9,py+9],fill=230)
for r in range(5):
    for i in range(18):
        x=(i+.5*(r%2))*W/18;y=640+r*170
        d.ellipse([x-9,y-9,x+9,y+9],fill=170)
        for a in(1.2,1.94,4.3,5.1):leaf(x+9*math.cos(a),y+9*math.sin(a),a,26,.25)
im=im.filter(ImageFilter.GaussianBlur(1.2));im.save('lace.png')
