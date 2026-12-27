"""Blender renders of Strange Daylight's face: an army field unit out of a desert hangar.
   python3 strange-daylight/build.py day|uv|open|ufo [samples] [percent]   (needs pip install bpy)
   day = the face; uv = the same face under blacklight, with its hidden paint; open = day with both switch
   guards lifted; ufo = the saucer.  Pictures land in art/; pack.py puts them into media/.
Units are pixels on a 2100 x 1240 sheet, y measured downward, so the page places its knobs by the same numbers."""
import bpy, math, random, pathlib, sys
from mathutils import Vector
HERE=pathlib.Path(__file__).parent; random.seed(51)
MODE=sys.argv[1] if len(sys.argv)>1 else 'day'; SAMPLES=int(sys.argv[2]) if len(sys.argv)>2 else 64; PCT=int(sys.argv[3]) if len(sys.argv)>3 else 100
W,H=2100,1240; D=bpy.data; UV=MODE in('uv','uvopen'); OPEN=MODE in('open','uvopen')
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
FONT=D.fonts.load(str(HERE/'StardosStencil-Bold.ttf'))
def P(x,y,z=0): return ((x-W/2)/100,(H/2-y)/100,z/100)
def lin(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)

class Mat:
    """A few shortcuts for wiring one material."""
    def __init__(s,name):
        s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.n=s.t.nodes;s.p=s.n['Principled BSDF'];s.co=s.n.new('ShaderNodeNewGeometry').outputs['Position']
    def put(s,sock,v):
        if hasattr(v,'node'):s.t.links.new(v,sock)
        else:sock.default_value=v
    def noise(s,sc,detail=8,rough=.6,stretch=(1,1,1)):
        mp=s.n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;s.put(mp.inputs[0],s.co)
        x=s.n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=detail;x.inputs['Roughness'].default_value=rough;s.put(x.inputs['Vector'],mp.outputs[0]);return x.outputs['Fac']
    def step(s,src,a,b,lo=0,hi=1):
        r=s.n.new('ShaderNodeMapRange')
        for i,v in enumerate((src,a,b,lo,hi)):s.put(r.inputs[i],v)
        return r.outputs[0]
    def mix(s,a,b,f,mode='MIX'):
        x=s.n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=mode;s.put(x.inputs[0],f);s.put(x.inputs[6],a);s.put(x.inputs[7],b);return x.outputs[2]
    def math(s,op,a,b):
        x=s.n.new('ShaderNodeMath');x.operation=op;s.put(x.inputs[0],a);s.put(x.inputs[1],b);return x.outputs[0]
    def edge(s,r=.05):
        """1 on sharp edges, 0 on flats: where paint rubs off first."""
        b=s.n.new('ShaderNodeBevel');b.samples=6;b.inputs['Radius'].default_value=r;d=s.n.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT'
        s.put(d.inputs[0],b.outputs[0]);s.put(d.inputs[1],s.n.new('ShaderNodeNewGeometry').outputs['Normal']);return s.step(d.outputs['Value'],.985,.80)
    def bump(s,h,strength=.4,dist=.02):
        b=s.n.new('ShaderNodeBump');b.inputs['Strength'].default_value=strength;b.inputs['Distance'].default_value=dist;s.put(b.inputs['Height'],h);s.put(s.p.inputs['Normal'],b.outputs[0])
def plain(name,color,rough=.5,metal=0,glow=None,power=0):
    k=Mat(name);k.p.inputs['Base Color'].default_value=lin(color);k.p.inputs['Roughness'].default_value=rough;k.p.inputs['Metallic'].default_value=metal
    if glow:k.p.inputs['Emission Color'].default_value=lin(glow);k.p.inputs['Emission Strength'].default_value=power
    return k.m
def painted(name,a,b,wear=.5,dust=.5,texture=26):
    """Army paint: two close greens, desert dust in the lows, chips to primer and bare steel on the edges."""
    k=Mat(name);base=k.mix(lin(a),lin(b),k.step(k.noise(.45,5),.35,.65))
    base=k.mix(base,lin('2b2c1a'),k.step(k.noise(1.3,8,.7,(2.6,.3,1)),.52,.85,0,.55))
    base=k.mix(base,lin('a58c63'),k.step(k.noise(.8,10,.72),.50,.78,0,dust))
    e=k.edge();n=k.noise(5,10,.75);chip=k.step(k.math('ADD',n,k.math('MULTIPLY',e,.24)),.735-wear*.07,.75-wear*.07)
    halo=k.step(k.math('ADD',n,k.math('MULTIPLY',e,.24)),.705-wear*.07,.72-wear*.07)
    base=k.mix(base,lin('6d3a22'),halo);metal=k.mix(lin('7d7a72'),lin('3b2a1d'),k.step(k.noise(9,6),.5,.62));base=k.mix(base,metal,chip)
    k.put(k.p.inputs['Base Color'],base);k.put(k.p.inputs['Metallic'],k.math('MULTIPLY',chip,.8));k.put(k.p.inputs['Roughness'],k.step(chip,0,1,.66,.38))
    k.bump(k.math('SUBTRACT',k.math('MULTIPLY',k.noise(texture,3),.35),k.math('MULTIPLY',halo,.8)),.5,.02);return k.m
def wrinkle(name,c='17181a'):
    """The crinkled black finish of a helicopter's instrument panel."""
    k=Mat(name);e=k.edge(.04);n=k.noise(6,9,.7);chip=k.step(k.math('ADD',n,k.math('MULTIPLY',e,.24)),.73,.75)
    base=k.mix(lin(c),lin('33322c'),k.step(k.noise(.9,9,.7),.45,.8,0,.75));k.put(k.p.inputs['Base Color'],k.mix(base,lin('86837a'),chip));k.put(k.p.inputs['Metallic'],k.math('MULTIPLY',chip,.8));k.p.inputs['Roughness'].default_value=.58
    k.bump(k.noise(30,2),.55,.016);return k.m
def stencil(name,color,glow=None,power=3.2,worn=.5):
    """Paint sprayed through a stencil, thin and rubbed away in places. Some of it answers to blacklight."""
    k=Mat(name);k.p.inputs['Base Color'].default_value=lin(color);k.p.inputs['Roughness'].default_value=.8
    a=k.step(k.noise(4.5,10,.75),.66-worn*.02,.60-worn*.05);k.put(k.p.inputs['Alpha'],a)
    if UV and glow:k.p.inputs['Emission Color'].default_value=lin(glow);k.p.inputs['Emission Strength'].default_value=power
    return k.m
olive=painted('olive','464b2a','525730',1.0,.32);olive2=painted('olive2','3b4024','464b2b',1.3,.32);trim=painted('trim','333720','3e4229',1.7,.3)
panel=wrinkle('panel');redp=painted('red','8f1a12','a5251a',.7,.12);yellow=painted('yel','b98f1c','c79c2a',.9,.3)
steel=Mat('steel');steel.p.inputs['Metallic'].default_value=1;steel.put(steel.p.inputs['Base Color'],steel.mix(lin('9a968b'),lin('5c5347'),steel.step(steel.noise(3,8),.4,.7)));steel.put(steel.p.inputs['Roughness'],steel.step(steel.noise(7,6),.3,.7,.28,.55));steel=steel.m
alu=plain('alu','a9a594',.45,.9);black=plain('black','0c0c0b',.5);bake=plain('bake','2b2925',.33);cap=plain('cap','8d897e',.36,1);rubber=plain('rubber','0a0a0a',.8);hole=plain('hole','030303',.9);lens=plain('lens','05070a',.1)
lampOn=plain('lampon','ffd9a0',.3,0,'ffb44a',9);lampOff=plain('lampoff','43200c',.15)
white=stencil('white','cfc9ac','4dff9a',1.5);ytext=stencil('ytext','c9a02c','d8ff1f',1.5);tick=stencil('tick','d8d4c0','5dff86',1.4,-1.2);inkp=plain('ink','15140f',.7)
secret=stencil('secret','4e5630','a52bff',2.2);secret2=stencil('secret2','4e5630','14d4ff',1.7);secret3=stencil('secret3','4e5630','ff1f92',1.9)

def link(o):S.collection.objects.link(o);return o
def shape(name,pts,z0,z1,m,bevel=4,seg=3):
    n=len(pts);v=[P(x,y,z0) for x,y in pts]+[P(x,y,z1) for x,y in pts]
    f=[list(range(n))[::-1],[i+n for i in range(n)]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]
    me=D.meshes.new(name);me.from_pydata(v,[],f);me.validate();me.materials.append(m);o=link(D.objects.new(name,me))
    if bevel:
        md=o.modifiers.new('b','BEVEL');md.width=bevel/100;md.segments=seg;md.limit_method='ANGLE'
    return o
def rrect(x,y,w,h,r,seg=8):
    out=[]
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)):
        for i in range(seg+1):
            t=math.radians(a+90*i/seg);out.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return out[::-1]
def box(x,y,w,h,z0,z1,m,r=8,bevel=4):return shape('box',rrect(x,y,w,h,r),z0,z1,m,bevel)
def ring_pts(x,y,r,sides):return [(x+r*math.cos(-i*math.tau/sides),y+r*math.sin(-i*math.tau/sides)) for i in range(sides)]
def disc(x,y,r,z0,z1,m,sides=40,bevel=3):return shape('disc',ring_pts(x,y,r,sides),z0,z1,m,bevel)
def lathe(x,y,prof,m,sides=96,flute=0,depth=0):
    """Spin a (radius, height) outline. Flutes press finger grooves into it."""
    v=[];f=[];n=len(prof)
    for i in range(sides):
        a=i*math.tau/sides;g=1-depth*(.5+.5*math.cos(a*flute)) if flute else 1
        for r,z,*fl in prof:
            k=g if (fl and fl[0]) else 1;v.append(P(x+r*k*math.cos(a),y+r*k*math.sin(a),z))
    for i in range(sides):
        j=(i+1)%sides
        for q in range(n-1):f.append([i*n+q,i*n+q+1,j*n+q+1,j*n+q])
    me=D.meshes.new('lathe');me.from_pydata(v,[],f);me.validate();me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    o=link(D.objects.new('lathe',me));me.update();md=o.modifiers.new('e','EDGE_SPLIT');md.split_angle=.6;return o
def tube(pts,r,m,cyclic=False):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=3;c.use_fill_caps=True
    s=c.splines.new('POLY');s.points.add(len(pts)-1);s.use_cyclic_u=cyclic
    for bp,p in zip(s.points,pts):bp.co=P(*p)+(1,)
    c.materials.append(m);return link(D.objects.new('c',c))
def text(s,x,y,size,z,m,spacing=1.05,align='CENTER',rot=0):
    c=D.curves.new('t','FONT');c.body=s;c.font=FONT;c.size=size/100;c.align_x=align;c.align_y='CENTER';c.space_character=spacing;c.extrude=.002;c.materials.append(m)
    o=link(D.objects.new('t',c));o.location=P(x,y,z);o.rotation_euler=(0,0,math.radians(rot));return o
def rivet(x,y,r=8,z=0,m=None):lathe(x,y,[(r,z),(r*.92,z+r*.35),(r*.6,z+r*.62),(.01,z+r*.7)],m or trim,20)
def bolt(x,y,r=13,z=0):
    lathe(x,y,[(r*1.45,z),(r*1.45,z+3),(r*1.1,z+5)],steel,28);a=random.random();shape('hex',[(x+r*math.cos(a-i*math.tau/6),y+r*math.sin(a-i*math.tau/6)) for i in range(6)],z+3,z+13,steel,2)
def dzus(x,y,z=0):
    """The quarter-turn fastener that holds cockpit panels in."""
    lathe(x,y,[(13,z),(13,z+3),(9,z+5),(.01,z+5)],steel,28);a=math.radians(random.choice((20,45,70,110)));tube([(x-8*math.cos(a),y-8*math.sin(a),z+6),(x+8*math.cos(a),y+8*math.sin(a),z+6)],1.8,hole)

def face():
    # the case: a footlocker lid, bound in steel strip with riveted corners
    box(0,0,W,H,-90,-20,trim,34,12);box(20,20,W-40,H-40,-20,0,olive,18,5)
    for y in (6,H-40):box(60,y,W-120,34,-4,9,trim,4,3)
    for x in (6,W-40):box(x,60,34,H-120,-4,9,trim,4,3)
    for i in range(18):
        for y in (23,H-23):rivet(150+i*106,y,8,9)
    for i in range(10):
        for x in (23,W-23):
            if x<100 or abs(150+i*105-430)>110 and abs(150+i*105-930)>110:rivet(x,150+i*105,8,9)
    for sx,sy in ((0,0),(1,0),(0,1),(1,1)):
        pts=[(0,30),(9,9),(30,0),(150,0),(150,44),(66,58),(58,66),(44,150),(0,150)];pts=[(W-x if sx else x,H-y if sy else y) for x,y in pts]
        if (sx+sy)%2==0:pts=pts[::-1]
        shape('corner',pts,-6,18,olive2,5)
        for x,y in ((34,34),(122,24),(24,122)):rivet(W-x if sx else x,H-y if sy else y,10,18,steel)
    for y in (430,930):   # hasps on the right edge
        box(W-92,y-62,86,124,8,20,olive2,8,4);box(W-78,y-40,60,80,20,34,steel,10,4);box(W-66,y-14,46,28,34,48,steel,12,5)
        tube([(W-70,y-30,40),(W-30,y-30,46),(W-30,y+30,46),(W-70,y+30,40)],4,steel)
        for dy in (-50,50):rivet(W-48,y+dy,7,20,steel)
    # the name, sprayed on
    text('STRANGE DAYLIGHT',78,98,104,.6,white,1.02,'LEFT');text('MASTERING SET   SD-51',82,157,33,.6,ytext,1.12,'LEFT')
    for i in range(9):   # hazard tape, mostly rubbed off
        x=700+i*30;shape('hz',[(x,146),(x+17,146),(x+3,168),(x-14,168)],0,.8,ytext,0)
    # three push-lamps in the header
    for x,w in ((1240,216),(1470,216),(1716,284)):box(x-8,72,w+16,88,0,12,panel,9,4);box(x,80,w,72,12,13,hole,6,0)
    # window: a pressure port cut in the lid
    cx,cy=375,455
    lathe(cx,cy,[(276,0),(276,14),(268,20),(246,24),(240,30),(226,30),(218,22),(214,4),(214,-14)],olive2,160)
    lathe(cx,cy,[(219,14),(217,19),(208,19),(205,12),(205,-14)],rubber,120);disc(cx,cy,212,1,2,hole,96,0)
    for i in range(16):
        a=(i+.5)*math.tau/16;bolt(cx+256*math.cos(a),cy+256*math.sin(a),12,18)
    # clock plate
    box(150,738,450,82,0,12,panel,9,4);box(162,748,426,62,12,13,hole,5,0)
    for x in (132,618):bolt(x,779,9,0)
    # AM/PM: well, ring seat, and a big fluted knob
    kx,ky=375,1010
    lathe(kx,ky,[(166,0),(166,7),(160,10),(154,10),(151,6),(118,6),(116,10),(110,10)],steel,128)
    lathe(kx,ky,[(112,8),(112,20),(106,26,1),(100,62,1),(94,70),(84,73),(80,68),(20,66),(.01,66)],bake,240,20,.07)
    lathe(kx,ky,[(78,66),(78,70),(74,73),(.01,73)],cap,96);lathe(kx,ky,[(60,73),(60,74.5),(57,74.5),(57,73)],bake,96)
    # panels for the rows, held in with quarter-turn fasteners
    def slab(x,y,w,h,m=panel):
        box(x,y,w,h,0,9,m,12,4)
        for a in (x+20,x+w-20):
            for b in (y+20,y+h-20):dzus(a,b,9)
    ROW=235
    slab(740,185,622,ROW,olive2);slab(1376,185,614,ROW,olive2);slab(740,432,1250,ROW);slab(740,679,1250,ROW);slab(740,926,1250,ROW)
    def knob(x,y,r=42,z=9):
        lathe(x,y,[(r*1.42,z),(r*1.42,z+1.5),(r*1.3,z+2.5),(r*1.1,z+2.5)],steel,64)
        for i in range(11):
            a=math.radians(135+27*i);tube([(x+r*1.54*math.cos(a),y+r*1.54*math.sin(a),z+1),(x+r*1.72*math.cos(a),y+r*1.72*math.sin(a),z+1)],1.7,tick)
        lathe(x,y,[(r*1.12,z+2),(r*1.12,z+8),(r*1.02,z+13),(r*.92,z+14),(r*.90,z+18,1),(r*.84,z+44,1),(r*.76,z+49),(r*.70,z+50),(r*.66,z+47),(.01,z+46)],bake,144,14,.09)
    for x in (860,1051,1242,1492,1683,1874):knob(x,325)
    for i in range(8):knob(1022+i*128,572,38)
    for i in range(6):knob(1000+i*176,819)
    for i in range(4):knob(1000+i*176,1066)
    knob(625,1120,36,0)
    # the squeeze gauge, straight out of a helicopter
    gx,gy=858,552
    box(gx-104,gy-104,208,208,9,20,panel,34,5);lathe(gx,gy,[(98,20),(98,28),(93,32),(88,32),(84,24)],steel,96);disc(gx,gy,86,18,21,black,96,0)
    for i in range(21):
        a=math.radians(150+i*12);big=i%5==0;tube([(gx+(62 if big else 70)*math.cos(a),gy+(62 if big else 70)*math.sin(a),22),(gx+78*math.cos(a),gy+78*math.sin(a),22)],2.4 if big else 1.2,tick)
    for i in range(3):bolt(gx+(-1 if i%2 else 1)*88,gy+(-88 if i<2 else 88),6,20)
    # two guarded switches: red covers down for off, lifted for on
    for x,y in ((835,836),(835,1083)):
        box(x-34,y-52,68,104,9,14,steel,8,3);disc(x,y,17,14,22,steel,6,2);disc(x,y,12,22,24,hole,24,0)
        if OPEN:
            lathe(x,y,[(9,20),(9,26)],steel,24);tube([(x,y,22),(x,y-26,60)],6.5,steel);disc(x,y-29,9.5,54,72,steel,24,5)
            box(x-31,y-78,62,30,16,74,redp,6,5);box(x-22,y-74,44,18,74,76,redp,4,2)
        else:
            box(x-31,y-46,62,92,20,50,redp,14,9);box(x-19,y-30,38,52,50,56,redp,9,5)
            for k in range(4):box(x-20,y+24+k*4.4,40,2.2,49,53,redp,1,.6)
        for s in (-1,1):box(x+s*36-5,y-56,10,24,14,34,steel,4,2)
        lathe(x+66,y,[(15,9),(15,15),(12,18),(11,18)],steel,32);lathe(x+66,y,[(11,14),(10,20),(6,24),(.01,25)],lampOn if OPEN else lampOff,32)
    # small print: worn yellow stencils and a data plate
    text('LOT 51',124,1052,40,.6,ytext,1.05);text('NO STEP',124,1100,30,.6,white,1.05)
    box(66,1128,136,58,0,4,alu,5,2);text('DO NOT OPEN',134,1147,17,4.4,inkp,1.05);text('IN DAYLIGHT',134,1168,17,4.4,inkp,1.05)
    for x in (74,194):
        for y in (1136,1178):rivet(x,y,3.5,4,steel)
    for i in range(26):   # dents and dust
        x,y=random.uniform(60,W-120),random.choice((random.uniform(172,184),random.uniform(1164,1196),random.uniform(828,846)))
        disc(x,y,random.uniform(.8,2.4),0,random.uniform(1,2.4),random.choice((black,trim)),6,0)
    if UV:hidden()

def glyph(x,y,s,kind,m,rot=0):
    """Saucer script, painted by nobody in particular."""
    c,q=math.cos(rot),math.sin(rot);T=lambda p:(x+s*(p[0]*c-p[1]*q),y+s*(p[0]*q+p[1]*c),1.6)
    arc=lambda r,a,b,n=20,o=(0,0):[(o[0]+r*math.cos(a+(b-a)*i/n),o[1]+r*math.sin(a+(b-a)*i/n)) for i in range(n+1)]
    forms=([arc(.5,.4,5.4),[(.0,-.75),(0,.1)],arc(.12,0,6.29,12,(0,.32))],[arc(.42,3.3,6.1,16),[(-.55,.05),(.55,.05)],arc(.09,0,6.29,10,(-.3,.4)),arc(.09,0,6.29,10,(.3,.4))],
      [[(0,-.6),(.5,.4),(-.5,.4),(0,-.6)],arc(.13,0,6.29,12,(0,.08))],[arc(.55,1.8,4.5,16,(.2,0)),arc(.3,1.8,4.5,12,(.2,0)),arc(.08,0,6.29,10,(.3,0))],[[(-.4,-.6),(-.4,.6)],[(-.4,0),(.15,0)],arc(.24,0,6.29,16,(.39,0))])
    for f in forms[kind]:tube([T(p) for p in f],s*.055,m)
def hidden():
    """Paint that only shows under blacklight. The page brings this picture up at night."""
    for i in range(14):
        a=math.radians(-90+34+i*292/13);glyph(375+301*math.cos(a),455+301*math.sin(a),17,i%5,(secret,secret2)[i%2],a+math.pi/2)
    for i in range(12):glyph(1010+i*88,1186,15,(i*3)%5,(secret2,secret3)[i%2])
    text('IT WAS NEVER A BALLOON',1330,57,25,1,secret3,1.1)
    # a long hand, pressed on the case
    hx,hy=655,880
    def blob(x,y,r):disc(x,y,r,.8,1.4,secret,22,0)
    for k in range(9):blob(hx+math.sin(k*2.4)*11,hy+math.cos(k*2.4)*13,17)
    for a,n in ((-118,9),(-97,11),(-76,10),(-28,6)):
        for k in range(n):blob(hx+(24+k*7)*math.cos(math.radians(a)),hy+(24+k*7)*math.sin(math.radians(a)),6.4-(k*.18)+(2 if k==n-1 else 0))
    # splashes that glow wherever it was handled
    for _ in range(130):
        x,y=random.uniform(60,W-110),random.choice((random.uniform(170,184),random.uniform(1164,1200)))
        disc(x,y,random.uniform(.8,3.4),.8,1.3,random.choice((secret,secret2,secret3,white)),9,0)

def area(loc,power,color,size,at=(0,0,0)):
    l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background']
cam=D.cameras.new('cam');co=link(D.objects.new('cam',cam));S.camera=co
S.render.engine='CYCLES';S.cycles.samples=SAMPLES;S.cycles.use_denoising=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.render.image_settings.file_format='PNG'

def ufo():
    """The visitor. Seen a little from below, on nothing."""
    global W,H;W=H=0
    hull=Mat('hull');hull.p.inputs['Metallic'].default_value=1;hull.put(hull.p.inputs['Base Color'],hull.mix(lin('b9bcbc'),lin('6f7478'),hull.step(hull.noise(2,8,.6,(1,1,.2)),.4,.65)));hull.p.inputs['Roughness'].default_value=.24
    hull=hull.m;glow=plain('g','ffffff',.3,0,'8dffd0',7);dome=plain('dome','0f2a26',.05,.1,'2fd69a',.10);warm=plain('wl','ffffff',.3,0,'ffb060',12)
    # lathe stands along z here, so the saucer lies flat
    lathe(0,0,[(.01,-30),(52,-29),(60,-24),(120,-16),(205,-4),(214,0),(205,5),(130,22),(82,34),(74,38)],hull,160)
    lathe(0,0,[(76,36),(73,50),(60,72),(38,86),(14,92),(.01,93)],dome,96);lathe(0,0,[(50,-29.4),(46,-33),(20,-35),(.01,-35)],glow,64)
    for r,z in ((150,-11.8),(100,-19)):tube([(r*math.cos(i*math.tau/96),r*math.sin(i*math.tau/96),z) for i in range(96)],1.2,black,True)
    for i in range(18):
        a=i*math.tau/18;bpy.ops.mesh.primitive_uv_sphere_add(radius=.055,location=(1.78*math.cos(a),1.78*math.sin(a),-.10));o=bpy.context.object;o.data.materials.append(warm if i%2 else glow)
    cam.type='PERSP';cam.lens=70;co.location=(0,-11,-2.6);co.rotation_euler=(Vector((0,0,.18))-Vector(co.location)).to_track_quat('-Z','Y').to_euler()
    bg.inputs[0].default_value=(.55,.5,.6,1);bg.inputs[1].default_value=.55;area((-6,-8,5),2600,(1,.9,.8),4);area((7,-7,-3),700,(.7,.6,1),3)
    S.render.film_transparent=True;S.render.resolution_x=512;S.render.resolution_y=256;S.render.image_settings.color_mode='RGBA'
if MODE=='ufo':ufo()
else:
    face();cam.type='ORTHO';cam.ortho_scale=W/100;co.location=(0,0,40)
    if UV:
        bg.inputs[0].default_value=(.10,.02,.42,1);bg.inputs[1].default_value=.42
        area((-10,9,6),4200,(.27,.05,1),3.2,(-1,0,0));area((12,-6,6),2300,(.55,.03,.9),6);area((0,-10,4),700,(.1,.2,1),5)
    else:
        bg.inputs[0].default_value=(.30,.31,.30,1);bg.inputs[1].default_value=.62
        area((-10,9,7),2900,(1,.88,.70),3.2,(-1,0,0));area((13,-3,8),620,(.62,.74,.9),8);area((0,-10,5),240,(1,.72,.45),5)
    S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=PCT
    if OPEN:   # only the two switches differ, so only they are drawn
        S.render.use_border=S.render.use_crop_to_border=True;S.render.border_min_x=760/W;S.render.border_max_x=940/W;S.render.border_min_y=1-1160/H;S.render.border_max_y=1-740/H
S.render.filepath=str(HERE/'art'/(MODE+('' if PCT==100 else '-draft')+'.png'));bpy.ops.render.render(write_still=True)
