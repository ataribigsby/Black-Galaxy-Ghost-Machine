"""Blender renders for Rumplestiltsong, the cello and viola instrument.
   python3 rumplestiltsong/build.py face [samples]    the carved oak panel        -> art/face.png
   python3 rumplestiltsong/build.py wheel [samples]   the spinning wheel's wheel  -> art/wheel.png
   python3 rumplestiltsong/build.py imp [samples]     the little man at his stool -> art/imp.png
   (needs pip install bpy)   Then run pack.py to put them into index.html.
The face is measured in pixels on a 1600 x 880 sheet, y downward, so the page can place knobs by the same numbers."""
import bpy, math, random, pathlib, sys
from mathutils import Vector
HERE=pathlib.Path(__file__).parent; WHAT=sys.argv[1] if len(sys.argv)>1 else 'face'; SAMPLES=int(sys.argv[2]) if len(sys.argv)>2 else 64
random.seed(12); D=bpy.data; TAU=math.tau
W,H={'face':(1600,880),'wheel':(720,720),'imp':(520,620)}[WHAT]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def P(x,y,z=0): return ((x-W/2)/100,(H/2-y)/100,z/100)
def lin(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)
def mat(name,color,rough=.5,metal=0,emit=None,strength=0):
    m=D.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=lin(color);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if emit:p.inputs['Emission Color'].default_value=lin(emit);p.inputs['Emission Strength'].default_value=strength
    return m
def wood(name,dark,light,stretch=(.35,3.2,1),rough=.5,bump=.35):
    """Oiled oak: long grain, darker pores, a little worn on the ridges."""
    m=mat(name,dark,rough);t=m.node_tree;n=t.nodes;p=n['Principled BSDF'];L=t.links.new
    co=n.new('ShaderNodeNewGeometry').outputs['Position'];mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;L(co,mp.inputs[0])
    def noise(sc,detail,dist=0):
        x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=detail;x.inputs['Distortion'].default_value=dist;L(mp.outputs[0],x.inputs['Vector']);return x.outputs['Fac']
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position=.36;e[0].color=lin(dark);e[1].position=.68;e[1].color=lin(light);L(noise(1.7,12,1.3),r.inputs[0])
    pores=n.new('ShaderNodeValToRGB');q=pores.color_ramp.elements;q[0].position=.36;q[0].color=(.25,.2,.17,1);q[1].position=.5;q[1].color=(1,1,1,1);L(noise(9,6),pores.inputs[0])
    x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=.85;L(r.outputs[0],x.inputs[6]);L(pores.outputs[0],x.inputs[7]);L(x.outputs[2],p.inputs['Base Color'])
    b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=bump;b.inputs['Distance'].default_value=.05;L(pores.outputs[0],b.inputs['Height']);L(b.outputs[0],p.inputs['Normal'])
    return m
oak=wood('oak','1c0f08','5a3319');oak2=wood('oak2','120a06','3a2012');turned=wood('turned','2a150a','7a4622',(1.2,1.2,1),.34,.15);ink=wood('ink','0b0705','1a0f09',rough=.7,bump=.2)
gold=mat('gold','d8972a',.27,1);leafed=mat('leafed','f0b848',.4,.35,'e09a28',.45);oldgold=mat('oldgold','8f6320',.42,1);black=mat('black','080605',.4)
straw=[mat('s%d'%i,c,.62) for i,c in enumerate(('c9a860','a98645','dcc27e','8e7038'))]
briar=mat('briar','1d130d',.7);hip=mat('hip','8c1210',.25);glass=mat('glass','050810',.1)
def link(o):S.collection.objects.link(o);return o
def shape(name,pts,z0,z1,m,bevel=4):
    n=len(pts);v=[P(x,y,z0) for x,y in pts]+[P(x,y,z1) for x,y in pts]
    f=[list(range(n))[::-1],[i+n for i in range(n)]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]
    me=D.meshes.new(name);me.from_pydata(v,[],f);me.validate();me.materials.append(m);o=link(D.objects.new(name,me))
    if bevel:
        md=o.modifiers.new('b','BEVEL');md.width=bevel/100;md.segments=3;md.limit_method='ANGLE'
    return o
def rrect(x,y,w,h,r,seg=8):
    out=[]
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)):
        for i in range(seg+1):
            t=math.radians(a+90*i/seg);out.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return out[::-1]
def box(x,y,w,h,z0,z1,m,r=10,bevel=4):return shape('box',rrect(x,y,w,h,r),z0,z1,m,bevel)
def tube(pts,r,m,taper=0,cyclic=False,kind='BEZIER'):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=3;c.use_fill_caps=True;s=c.splines.new(kind)
    if kind=='BEZIER':
        s.bezier_points.add(len(pts)-1)
        for i,(b,p) in enumerate(zip(s.bezier_points,pts)):b.co=P(*p);b.handle_left_type=b.handle_right_type='AUTO';b.radius=1-taper*i/max(1,len(pts)-1)
    else:
        s.points.add(len(pts)-1)
        for i,(b,p) in enumerate(zip(s.points,pts)):b.co=P(*p)+(1,);b.radius=1-taper*i/max(1,len(pts)-1)
    s.use_cyclic_u=cyclic;c.materials.append(m);return link(D.objects.new('c',c))
def lathe(x,y,profile,m,seg=56,cap=True):
    """Turn a [(radius, height)] outline on a lathe, facing the viewer."""
    v=[P(x+r*math.cos(TAU*i/seg),y+r*math.sin(TAU*i/seg),z) for r,z in profile for i in range(seg)];f=[]
    for k in range(len(profile)-1):
        for i in range(seg):a=k*seg+i;b=k*seg+(i+1)%seg;f.append([a,a+seg,b+seg,b])
    if cap:f.append([(len(profile)-1)*seg+i for i in range(seg)][::-1])
    me=D.meshes.new('l');me.from_pydata(v,[],f);me.validate();me.materials.append(m)
    for q in me.polygons:q.use_smooth=True
    me.update();return link(D.objects.new('l',me))
def ring(x,y,R,r,z,m,seg=72):return tube([(x+R*math.cos(TAU*i/seg),y+R*math.sin(TAU*i/seg),z) for i in range(seg)],r,m,cyclic=True,kind='POLY')
def ball(x,y,z,r,m,sx=1,sy=1,sz=1,rot=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=16,radius=r/100,location=P(x,y,z));o=bpy.context.object;o.scale=(sx,sy,sz);o.rotation_euler[2]=rot;o.data.materials.append(m)
    for q in o.data.polygons:q.use_smooth=True
    return o
def area(loc,power,color,size):
    l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()

def face():
    font=D.fonts.load(str(HERE/'Almendra-Bold.ttf'))
    def text(s,x,y,size,z,m):
        c=D.curves.new('t','FONT');c.body=s;c.font=font;c.size=size/100;c.align_x='CENTER';c.align_y='CENTER';c.extrude=.02;c.bevel_depth=.006;c.materials.append(m);o=link(D.objects.new('t',c));o.location=P(x,y,z)
    def strand(pts,n,spread,m=None,r=2.2):   # a loose bundle
        for _ in range(n):
            dx,dy,dz=(random.uniform(-spread,spread) for _ in range(3))
            tube([(x+dx+random.uniform(-2,2),y+dy+random.uniform(-2,2),z+abs(dz)) for x,y,z in pts],random.uniform(.6,1)*r,m or random.choice(straw))
    box(0,0,W,H,-90,-30,oak2,38,14);box(14,14,W-28,H-28,-30,0,oak,28,10)
    # a thin inlaid border
    tube([(x,y,1) for x,y in rrect(34,34,W-68,H-68,18)],2.6,oldgold,cyclic=True,kind='POLY')
    # the screen's frame: stepped oak, and a rope of straw that is gold by the time it reaches the right
    box(292,42,1016,576,0,30,oak2,40,16);box(316,66,968,528,26,40,ink,26,8);box(330,80,940,500,36,41,glass,18,2)
    path=rrect(306,56,988,548,34,14);loop=[];step=3.2
    for i,a in enumerate(path):
        b=path[(i+1)%len(path)];n=max(1,int(math.dist(a,b)/step));loop+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(n)]
    n=len(loop);turns=round(n*step/46)
    for k in range(3):
        for left in (True,False):
            run=[]
            for i in range(n+1):
                x,y=loop[i%n];x2,y2=loop[(i+1)%n];l=math.dist((x,y),(x2,y2)) or 1;nx,ny=(y2-y)/l,-(x2-x)/l;t=TAU*(turns*i/n+k/3);q=6.2*math.cos(t)
                if (x<800)==left:run.append((x+nx*q,y+ny*q,36+6.2*math.sin(t)))
                elif len(run)>1:tube(run,5.6,straw[k%3] if left else gold,kind='POLY');run=[]
                else:run=[]
            if len(run)>1:tube(run,5.6,straw[k%3] if left else gold,kind='POLY')
    for y in (50,610):strand([(770,y+8,42),(790,y-10,52),(812,y+8,44)],7,6);strand([(796,y+10,44),(808,y-10,52),(826,y+9,44)],4,4,gold,2.4)
    def knob(x,y,R):
        lathe(x,y,[(R*1.22,0),(R*1.2,8),(R*1.08,9),(R*1.04,4),(R,4),(R*.98,30),(R*.9,39),(R*.82,40),(R*.76,35),(R*.66,35),(R*.6,43),(R*.3,47),(0.5,48)],turned);ring(x,y,R*.71,R*.045,37,gold);ring(x,y,R*1.14,R*.03,9,oldgold)
        for i in range(11):
            a=math.radians(135+27*i);tube([(x+R*1.32*math.cos(a),y+R*1.32*math.sin(a),2),(x+R*1.44*math.cos(a),y+R*1.44*math.sin(a),2)],1.8,gold)
    # three straw bobbins, each feeding the screen
    for cy,into in ((110,180),(300,330),(490,480)):
        strand([(196,cy+12,8),(226,cy+(into-cy)*.3+6,22),(262,cy+(into-cy)*.8,30),(306,into,36)],16,6)
        for k in range(26):ring(150+random.uniform(-3,3),cy+random.uniform(-3,3),random.uniform(49,60),random.uniform(1.6,3),random.uniform(3,17),random.choice(straw))
        for k in range(24):
            a=random.random()*TAU;R=random.uniform(52,62);b=a+random.uniform(.25,.5);tube([(150+R*math.cos(a),cy+R*math.sin(a),16),(150+(R+random.uniform(4,17))*math.cos(b),cy+(R+random.uniform(4,17))*math.sin(b),random.uniform(6,22))],1.3,random.choice(straw))
        knob(150,cy,37);box(58,cy+66,184,58,12,30,ink,10,4)
    # the gold: thread leaves the screen and winds onto a big bobbin
    for dy in (-3,0,3):tube([(1290,330+dy,38),(1340,330+dy,52),(1380,318+dy*2,58),(1440,300+dy*3,60)],2.6,gold)
    box(1338,212,204,26,0,50,turned,10,8);box(1338,424,204,26,0,50,turned,10,8);box(1322,196,236,18,0,58,turned,9,7);box(1322,448,236,18,0,58,turned,9,7)
    for i in range(30):
        y=243+i*6.2;bulge=70+20*math.sin(math.pi*i/29);tube([(1440+bulge*math.cos(math.pi*k/10),y+3*math.cos(math.pi*k/10)+random.uniform(-.8,.8),6+bulge*.72*math.sin(math.pi*k/10)) for k in range(11)],3.7,gold)
    lathe(1440,331,[(1,0),(1,1)],gold,8)
    box(1322,66,236,108,0,14,ink,14,6);tube([(x,y,15) for x,y in rrect(1331,75,218,90,9)],1.8,gold,cyclic=True,kind='POLY');text('Rumple',1440,102,50,17,leafed);text('stiltsong',1440,144,50,17,leafed)
    for i in range(95):   # his heap of coins
        u=random.gauss(0,.42)
        if abs(u)>1:continue
        x=1440+u*108;top=(1-abs(u)**1.4)*56;y=588-random.random()*top;o=lathe(x,y,[(13,0),(13,4),(11,5),(10,3.6),(.5,3.6)],gold,24);o.data.transform(__import__('mathutils').Matrix.Translation([-c for c in P(x,y,0)]));o.location=P(x,y,8+random.random()*26);o.rotation_euler=(random.uniform(-1.1,1.1),random.uniform(-.8,.8),0)
    # eight knobs along the bottom
    for i in range(8):x=100+200*i;knob(x,704,56);box(x-94,784,188,70,0,10,ink,10,4)
    # briars with thorns and rose hips
    def vine(path,r,thorns,hips):
        tube(path,r,briar,.6)
        def at(f):
            j=min(int(f),len(path)-2);t=f-j;return [path[j][q]+(path[j+1][q]-path[j][q])*t for q in range(3)],math.atan2(path[j+1][1]-path[j][1],path[j+1][0]-path[j][0])
        for _ in range(thorns):
            f=random.random()*(len(path)-1);(x,y,z),a=at(f);a+=random.choice((-1,1))*random.uniform(1,1.5);l=random.uniform(9,17);tube([(x,y,z),(x+l*math.cos(a),y+l*math.sin(a),z+4)],r*.6,briar,1)
        for _ in range(hips):
            (x,y,z),a=at(random.random()*(len(path)-1));a+=random.choice((-1,1))*1.2;l=random.uniform(16,26);tube([(x,y,z),(x+l*.6*math.cos(a),y+l*.6*math.sin(a),z+8),(x+l*math.cos(a),y+l*math.sin(a),z+6)],1.6,briar);ball(x+l*math.cos(a),y+l*math.sin(a),z+7,6.5,hip,1,1.15,1)
    vine([(-10,250,10),(22,180,26),(18,90,20),(60,28,26),(170,16,30),(290,30,38),(400,16,34),(520,26,30),(610,12,16)],6.5,46,9)
    vine([(-6,120,14),(30,60,34),(34,16,22),(120,34,38),(220,8,24),(330,24,46),(420,34,44)],4,30,5)
    vine([(1610,560,12),(1592,640,26),(1600,760,22),(1580,866,28),(1440,872,28),(1300,868,30),(1180,874,24),(1080,870,14)],6,42,8)
    vine([(1604,700,16),(1598,800,34),(1500,872,40),(1400,866,36),(1330,876,20)],3.6,22,4)
    # loose straw on the left, turning to flecks of gold on the right
    for _ in range(150):
        x=random.triangular(20,800,20);y=random.choice((random.uniform(600,640),random.uniform(852,872),random.uniform(20,640)));a=random.uniform(-.6,.6);l=random.uniform(12,38)
        if 280<x<1310 and 45<y<615:continue
        tube([(x-l*math.cos(a),y-l*math.sin(a),2),(x+l*math.cos(a),y+l*math.sin(a),4)],random.uniform(.8,1.5),random.choice(straw))
    for _ in range(150):
        x=random.triangular(800,1580,1580);y=random.choice((random.uniform(600,640),random.uniform(852,872)));ball(x,y,3,random.uniform(1,2.8),gold)

def wheel():   # drawn face on, turned by the page
    pale=wood('pale','3a2112','8a5630',(1.4,1.4,1),.45,.2);cx=cy=360
    lathe(cx,cy,[(292,0),(292,26),(286,34),(276,30),(268,38),(256,38),(250,28),(250,0),(292,0)],pale,120,False);ring(cx,cy,281,3.6,34,gold,140)
    lathe(cx,cy,[(56,0),(56,40),(48,50),(34,46),(28,60),(12,66),(.5,66)],pale);ring(cx,cy,41,3,50,gold)
    for i in range(12):
        a=TAU*i/12;pts=[]
        n=40;c,s=math.cos(a),math.sin(a);prof=[]
        for k in range(n+1):
            t=k/n;r=5+4.6*math.sin(math.pi*t)**2+3.4*max(0,math.cos(TAU*(t-.5)*3))*math.exp(-((t-.5)/.2)**2);prof.append((50+t*204,r))
        cu=D.curves.new('sp','CURVE');cu.dimensions='3D';cu.bevel_depth=.01;cu.bevel_resolution=5;sp=cu.splines.new('POLY');sp.points.add(n)
        for q,(d,r) in zip(sp.points,prof):q.co=P(cx+d*c,cy+d*s,20)+(1,);q.radius=r
        cu.materials.append(pale);link(D.objects.new('sp',cu))
def imp():   # the little man, side on, leaning in to the wheel on his left
    skin=mat('skin','8a5a3a',.6);coat=mat('coat','4a1512',.8);hat=mat('hat','6a1a14',.8);hair=mat('hair','b9a68a',.8);boot=mat('boot','24150c',.5);leg=mat('leg','3a3a22',.8);stool=wood('stool','2a170c','6a3f20')
    box(214,470,190,24,-60,60,stool,8,6)
    for a,b in ((236,206),(382,412)):tube([(a,486,30),(b,604,34)],10,stool);tube([(a,486,-40),(b,604,-44)],10,stool)
    ball(312,410,0,88,coat,.95,.98,.85);ball(284,336,0,72,coat,.9,1.05,.85,.3)           # hunched back and belly
    tube([(300,460,34),(214,470,44),(186,520,40),(176,580,36)],25,leg);tube([(300,470,-20),(236,500,-24),(222,560,-24),(216,590,-24)],22,leg)
    for x,z in ((176,36),(216,-24)):tube([(x+14,592,z),(x-26,596,z),(x-62,590,z),(x-76,566,z),(x-60,554,z)],16,boot,.75)
    ball(236,246,0,54,skin,1,1,.9);tube([(196,250,6),(160,262,8),(134,284,8)],15,skin,.65)            # head, long nose
    tube([(262,232,42),(286,212,56),(300,186,50)],11,skin,.8)                                       # pointed ear
    for i in range(34):
        a=random.uniform(0,1);x=196+a*66;tube([(x,280+random.uniform(-6,8),random.uniform(-20,40)),(x-14+random.uniform(-10,10),330,random.uniform(-10,44)),(x-34+random.uniform(-22,16),376+random.uniform(0,52),random.uniform(0,40))],5,hair,.85)
    tube([(188,222,0),(236,206,0),(290,222,0)],20,hat);tube([(238,212,0),(252,140,0),(300,84,0),(366,82,0),(404,122,0)],50,hat,.93);ball(406,128,0,12,gold)
    tube([(286,316,60),(222,352,84),(150,330,78),(92,312,64)],20,coat,.35);ball(82,308,62,15,skin)              # reaching arm
    for dx,dy in ((-26,-10),(-30,2),(-24,12)):tube([(80,308,62),(80+dx,308+dy,64)],5,skin,.5)

{'face':face,'wheel':wheel,'imp':imp}[WHAT]()
cam=D.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=max(W,H)/100;co=link(D.objects.new('cam',cam));co.location=(0,0,40);S.camera=co
wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background']
if WHAT=='face':   # firelight from the upper left, cold moon from the right
    bg.inputs[0].default_value=(.16,.17,.24,1);bg.inputs[1].default_value=.6
    area((-9,7,7),2300,(1,.78,.5),4);area((11,3,8),800,(.6,.72,1),7);area((0,-9,5),260,(1,.6,.3),5)
else:              # lit from behind, so they read as shapes against the moon
    bg.inputs[0].default_value=(.10,.12,.2,1);bg.inputs[1].default_value=.35;S.render.film_transparent=True
    area((-5,6,2.2),420,(1,.74,.42),2);area((6,3,1.6),260,(1,.8,.55),2)
S.render.engine='CYCLES';S.cycles.samples=SAMPLES;S.cycles.use_denoising=True;S.render.resolution_x=W;S.render.resolution_y=H
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
if WHAT!='face':S.render.image_settings.color_mode='RGBA'
S.render.filepath=str(HERE/'art'/(WHAT+'.png'));bpy.ops.render.render(write_still=True)
