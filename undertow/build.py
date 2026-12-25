"""Blender render of the Undertow's face: a derelict 1960s mission console.
   python3 undertow/build.py [samples]  ->  undertow/art/console.png   (needs pip install bpy)
Units are pixels on a 1600 x 1090 sheet, y measured downward, so the page can place knobs by the same numbers."""
import bpy, math, random, pathlib, sys
from mathutils import Vector
HERE=pathlib.Path(__file__).parent; random.seed(7)
W,H=1600,1090; D=bpy.data
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def P(x,y,z=0): return ((x-W/2)/100,(H/2-y)/100,z/100)
def lin(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)
def mat(name,color,rough=.5,metal=0,emit=None,strength=0):
    m=D.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=lin(color);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if emit:p.inputs['Emission Color'].default_value=lin(emit);p.inputs['Emission Strength'].default_value=strength
    return m
def weathered(name,paint,amount=.5,scale=.55):
    """Old paint over steel: blotches flake to rust, grime runs downward, the surface pits."""
    m=D.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes;p=n['Principled BSDF'];L=t.links.new
    co=n.new('ShaderNodeNewGeometry').outputs['Position']
    def noise(sc,detail=10,rough=.65,stretch=(1,1,1)):
        mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;L(co,mp.inputs[0])
        x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=detail;x.inputs['Roughness'].default_value=rough;L(mp.outputs[0],x.inputs['Vector']);return x.outputs['Fac']
    def ramp(src,*stops):
        r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for el,(pos,c) in zip(e,stops):el.position=pos;el.color=lin(c)
        L(src,r.inputs[0]);return r.outputs[0]
    def mix(a,b,f,mode='MIX'):
        x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=mode
        for sock,v in ((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
            if hasattr(v,'node'):L(v,sock)
            else:sock.default_value=v
        return x.outputs[2]
    def step(src,a,b):
        r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=a;r.inputs[2].default_value=b;L(src,r.inputs[0]);return r.outputs[0]
    base=ramp(noise(.35),(.35,paint[0]),(.65,paint[1]))
    base=mix(base,lin('6b5a3c'),step(noise(.8,6),.48,.75))                      # yellowed stains
    streak=step(noise(1.1,8,.7,(3.2,.22,1)),.5,.72)
    base=mix(base,lin('5a3218'),streak)                                          # rust runs
    big=noise(scale,14,.72); edge=step(big,.585-amount*.06,.6-amount*.06)
    halo=step(big,.535-amount*.06,.59-amount*.06)
    base=mix(base,lin('7a4a22'),halo)
    rust=ramp(noise(9,8,.8),(.35,'1d0d06'),(.5,'5b2a10'),(.66,'a3571f'))
    base=mix(base,rust,edge)
    L(base,p.inputs['Base Color'])
    p.inputs['Metallic'].default_value=.15
    rr=n.new('ShaderNodeMapRange');rr.inputs[3].default_value=.42;rr.inputs[4].default_value=.92;L(edge,rr.inputs[0]);L(rr.outputs[0],p.inputs['Roughness'])
    hgt=n.new('ShaderNodeMath');hgt.operation='SUBTRACT';L(noise(14,6),hgt.inputs[0]);L(edge,hgt.inputs[1])
    b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.55;b.inputs['Distance'].default_value=.04;L(hgt.outputs[0],b.inputs['Height']);L(b.outputs[0],p.inputs['Normal'])
    return m
paint=weathered('paint',('8d9c8b','a9b29b'),.55)
paint2=weathered('paint2',('59685f','6e7b6d'),.7,.9)
black=mat('black','15140f',.55,.2); crackle=weathered('dark',('1c1d19','2a2b25'),.15,1.4)
steel=mat('steel','8b8880',.38,1); rusty=weathered('rusty',('4a3a2a','6a4c30'),1.6,1.8)
glass=mat('glass','03140f',.08,0); brass=mat('brass','8a6a34',.4,1)
ivory=mat('ivory','b8ae8d',.7); red=mat('red','7a120a',.2,0,'ff3a18',5); dead=mat('dead','3a1a10',.15); amber=mat('amber','4a3208',.15,0,'ffae30',1.2)
yellow=weathered('yellow',('b58a1e','c99d2a'),.6,1.6); wire=[mat('w%d'%i,c,.45) for i,c in enumerate(('0e0e0c','6e1d14','9a7b22','1f3c44'))]
leaf=[mat('l%d'%i,c,.75) for i,c in enumerate(('2f3a14','4c5320','6b4a18'))]; stem=mat('stem','2a1d0e',.9)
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
def disc(x,y,r,z0,z1,m,sides=40,bevel=3):return shape('disc',[(x+r*math.cos(-i*math.tau/sides),y+r*math.sin(-i*math.tau/sides)) for i in range(sides)],z0,z1,m,bevel)
def tube(pts,r,m,taper=False):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=3;c.use_fill_caps=True
    s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for i,(bp,p) in enumerate(zip(s.bezier_points,pts)):
        bp.co=P(*p);bp.handle_left_type=bp.handle_right_type='AUTO'
        if taper:bp.radius=1-.75*i/max(1,len(pts)-1)
    c.materials.append(m);return link(D.objects.new('c',c))
def text(s,x,y,size,z,m,spacing=1.1):
    c=D.curves.new('t','FONT');c.body=s;c.size=size/100;c.align_x='CENTER';c.align_y='CENTER';c.space_character=spacing;c.extrude=.004;c.materials.append(m)
    o=link(D.objects.new('t',c));o.location=P(x,y,z);return o
def screw(x,y,r=11,z=0):
    disc(x,y,r*1.7,z,z+3,rusty);disc(x,y,r,z+3,z+10,steel if random.random()<.5 else rusty,6,2)
    a=random.random()*3;tube([(x-r*.7*math.cos(a),y-r*.7*math.sin(a),z+11),(x+r*.7*math.cos(a),y+r*.7*math.sin(a),z+11)],1.8,black)

# the shell and its face plate
box(0,0,W,H,-90,-30,rusty,34,14)
box(16,16,W-32,H-32,-30,0,paint,24,8)
for x in (44,W-44):
    for y in (44,330,565,H-44):screw(x,y)
for x in (420,800,1180):screw(x,H-34,8)
# the radar screen: heavy bezel, dark glass behind the live trace
box(318,30,964,532,0,34,paint2,58,14)
box(346,58,908,476,30,46,black,46,10)
box(366,78,868,436,44,48,glass,34,2)
for x,y in ((338,50),(1262,50),(338,542),(1262,542),(800,45),(800,547)):screw(x,y,8,34)
# left bay: stencil plate, dead lamps, toggle switches
box(72,70,212,104,0,10,crackle,12);text('UNDERTOW',178,106,28,12,ivory);text('STATION  6',178,146,25,12,ivory)
for i,m in enumerate((dead,red,dead)):
    disc(108+i*70,228,26,0,14,steel);disc(108+i*70,228,18,14,27,m,32,8)
for i,(dx,up) in enumerate(((108,1),(178,0),(248,1))):
    disc(dx,322,22,0,10,steel,6);tube([(dx,322,8),(dx+(6 if i==1 else 0),322+(-42 if up else 40),48)],7,steel);disc(dx+(6 if i==1 else 0),322+(-44 if up else 42),10,40,54,ivory,24,6)
box(72,380,212,28,0,3,crackle,6,1);text('PWR      AUX      SEA',178,394,18,6,ivory)
for i in range(7):   # worn hazard stripes
    a=80+i*29;shape('hz',[(a,430),(a+16,430),(a-4,470),(a-20,470)] if i else [(a,430),(a+16,430),(a+1,460),(a,460)],0,3,yellow,1)
box(72,482,212,56,0,8,crackle,8);text('DEPTH SOUNDING',178,510,23,10,ivory)
# right bay: round gauge with cracked face, speaker slots
disc(1442,170,118,0,30,paint2,48,9);disc(1442,170,100,28,34,steel,48);disc(1442,170,88,32,37,ivory,48,1)
for i in range(11):
    a=math.radians(200+i*14);tube([(1442+66*math.cos(a),185+66*math.sin(a),39),(1442+80*math.cos(a),185+80*math.sin(a),39)],2.4,black)
tube([(1442,188,41),(1398,128,41)],3,wire[1]);disc(1442,188,11,37,46,black)
text('FATHOMS',1442,226,21,39,black)
for p in (((1372,120),(1408,150),(1420,192),(1462,214),(1486,252)),((1420,192),(1400,214),(1392,240))):tube([(x,y,43) for x,y in p],.9,steel)
box(1330,330,224,208,0,12,crackle,20)
for i in range(7):box(1354,350+i*25,176,11,10,13,black,5,1)
screw(1346,314,9);screw(1538,314,9)
# knob wells and name placards, two rows of seven
for row,cy in enumerate((664,900)):
    for i in range(7):
        cx=134+i*222
        disc(cx,cy,80,0,8,paint2,48,5);disc(cx,cy,66,8,11,crackle,48,2)
        for k in range(11):
            a=math.radians(135+27*k);tube([(cx+69*math.cos(a),cy+69*math.sin(a),12),(cx+77*math.cos(a),cy+77*math.sin(a),12)],1.7,ivory)
        box(cx-100,cy+88,200,78,0,9,black,9,3)
tube([(60,778,3),(1540,778,3)],3,black)
# loose cables
tube([(1560,520,16),(1572,590,60),(1590,700,40),(1578,842,56),(1596,980,20)],8,wire[0])
tube([(1540,540,10),(1592,640,50),(1580,760,30),(1600,820,30)],4,wire[1])
tube([(322,0,30),(300,44,55),(316,150,30),(298,262,50),(308,372,18)],4,wire[2])
for dx,dy in ((0,0),(7,9),(-8,6)):tube([(308,372,18),(308+dx*1.5,386+dy*2,26)],1.4,brass)
# creeping vine over the top left and bottom edges
def leafat(x,y,z,s,a,m):
    pts=[(0,0),(.35,-.34),(.75,-.28),(1.15,0),(.75,.28),(.35,.34)]
    o=shape('leaf',[(x+s*(u*math.cos(a)-v*math.sin(a)),y+s*(u*math.sin(a)+v*math.cos(a))) for u,v in pts][::-1],z,z+2,m,0)
def vine(path,n,size=23):
    tube([(x,y,26) for x,y in path],4.5,stem,True)
    for i in range(n):
        f=random.random()*(len(path)-1);j=int(f);t=f-j;a,b=path[j],path[min(j+1,len(path)-1)]
        x=a[0]+(b[0]-a[0])*t+random.uniform(-20,20);y=a[1]+(b[1]-a[1])*t+random.uniform(-20,20)
        leafat(x,y,random.uniform(18,48),random.uniform(size*.5,size),random.random()*math.tau,random.choice(leaf))
vine([(0,300),(30,190),(22,90),(80,28),(190,34),(286,14),(420,20),(540,8)],170)
vine([(34,120),(66,200),(46,262),(62,330)],26,18)
vine([(1600,1000),(1530,1062),(1400,1074),(1260,1060),(1120,1082),(980,1072)],90,19)
vine([(0,900),(22,990),(70,1060),(180,1076)],50,19)
for i in range(420):   # grit and flakes
    x,y=random.uniform(30,W-30),random.choice((random.uniform(548,578),random.uniform(1050,1076),random.uniform(30,H-30)))
    disc(x,y,random.uniform(.8,2.6),0,random.uniform(1,3),random.choice((rusty,black,stem)),5,0)
# camera and light: straight on, lit hard from the upper left like a torch in a dead room
cam=D.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=W/100;co=link(D.objects.new('cam',cam));co.location=(0,0,40);S.camera=co
wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.20,.24,.27,1);bg.inputs[1].default_value=.75
def area(loc,power,color,size):
    l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-9,7,6),1900,(1,.86,.66),3.5);area((11,-3,8),650,(.55,.72,.9),8);area((0,-9,5),200,(1,.7,.45),5)
S.render.engine='CYCLES';S.cycles.samples=int(sys.argv[1]) if len(sys.argv)>1 else 64;S.cycles.use_denoising=True
S.render.resolution_x=W;S.render.resolution_y=H
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.render.filepath=str(HERE/'art'/'console.png');bpy.ops.render.render(write_still=True)
