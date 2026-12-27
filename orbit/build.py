"""Backyard Orbit's face: a spaceship dashboard three kids built out of a scrapyard.
   python3 build.py face [samples] [scale%]   -> art/face.png       python3 build.py lever -> art/lever.png
Units are dots on a 2000 x 1460 sheet, y measured downward, so the page can place knobs by the same numbers."""
import bpy, math, random, pathlib, sys, json
from mathutils import Vector
HERE=pathlib.Path(__file__).parent; random.seed(85)
WHAT=sys.argv[1] if len(sys.argv)>1 else 'face'; SAMPLES=int(sys.argv[2]) if len(sys.argv)>2 else 48; SCALE=int(sys.argv[3]) if len(sys.argv)>3 else 100
W,H=2000,1460; D=bpy.data; MARK=str(HERE/'PermanentMarker.ttf'); (HERE/'art').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
P=lambda x,y,z=0:((x-W/2)/100,(H/2-y)/100,z/100)
lin=lambda h:tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)
class Mat:
    """A small bench for mixing materials."""
    def __init__(s,name,color='808080',rough=.5,metal=0,emit=None,power=0,coat=0):
        s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.n=s.t.nodes;s.p=s.n['Principled BSDF'];s.L=s.t.links.new
        i=s.p.inputs;i['Base Color'].default_value=lin(color);i['Roughness'].default_value=rough;i['Metallic'].default_value=metal;i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.12
        if emit:i['Emission Color'].default_value=lin(emit);i['Emission Strength'].default_value=power
        s.co=None
    def pos(s):
        if not s.co:s.co=s.n.new('ShaderNodeNewGeometry').outputs['Position']
        return s.co
    def noise(s,sc,detail=8,rough=.6,stretch=(1,1,1),distort=0):
        mp=s.n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;s.L(s.pos(),mp.inputs[0])
        x=s.n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=detail;x.inputs['Roughness'].default_value=rough;x.inputs['Distortion'].default_value=distort
        s.L(mp.outputs[0],x.inputs['Vector']);return x.outputs[0]
    def ramp(s,src,*stops):
        r=s.n.new('ShaderNodeValToRGB');e=r.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for el,(q,c) in zip(e,stops):el.position=q;el.color=lin(c)
        s.L(src,r.inputs[0]);return r.outputs[0]
    def step(s,src,a,b,lo=0,hi=1):
        r=s.n.new('ShaderNodeMapRange');r.inputs[1].default_value=a;r.inputs[2].default_value=b;r.inputs[3].default_value=lo;r.inputs[4].default_value=hi;s.L(src,r.inputs[0]);return r.outputs[0]
    def mix(s,a,b,f,mode='MIX'):
        x=s.n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=mode
        for k,v in ((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
            if hasattr(v,'node'):s.L(v,k)
            else:k.default_value=v
        return x.outputs[2]
    def set(s,k,v):s.L(v,s.p.inputs[k]);return s
    def bump(s,src,k=.3,d=.03):
        b=s.n.new('ShaderNodeBump');b.inputs['Strength'].default_value=k;b.inputs['Distance'].default_value=d;s.L(src,b.inputs['Height']);s.L(b.outputs[0],s.p.inputs['Normal']);return s
def enamel(name,a,b,under='6a6d6c',wear=.5,rough=.24,coat=.6,rust=True):
    """Shiny old paint with chips down to metal, rust round the chips, and grime."""
    m=Mat(name,rough=rough,coat=coat);base=m.ramp(m.noise(.5),(.35,a),(.65,b))
    base=m.mix(base,lin('2a1c12'),m.step(m.noise(1.3,9,.7),.55,.85,0,.45))
    chip=m.noise(2.6,14,.74);e=m.step(chip,.665-wear*.07,.672-wear*.07);h=m.step(chip,.64-wear*.07,.67-wear*.07)
    if rust:base=m.mix(base,lin('6b3414'),h)
    base=m.mix(base,m.ramp(m.noise(12),(.4,under),(.62,'8a5a34' if rust else under)),e);m.set('Base Color',base)
    m.set('Roughness',m.step(e,0,1,rough,.7));g=m.n.new('ShaderNodeMath');g.operation='SUBTRACT';m.L(m.noise(1.2,3),g.inputs[0]);m.L(e,g.inputs[1]);m.bump(g.outputs[0],.35,.03);return m.m
def metal(name,color,rough=.35,stretch=(1,14,1),dents=.25):
    m=Mat(name,color,rough,1);m.set('Base Color',m.mix(m.ramp(m.noise(6,8,.7,stretch),(.3,color),(.75,'d8d5cc')),lin('4a3a2a'),m.step(m.noise(1.5,9,.72),.56,.8,0,.65)))
    m.set('Roughness',m.step(m.noise(5,8,.7,stretch),.3,.7,rough-.08,rough+.2));m.bump(m.noise(1.6,4),dents,.06);return m.m
flat=lambda *a,**k:Mat(*a,**k).m
red=enamel('red','8e1512','b3251a','70706c',1.0,.24,.8); cream=enamel('cream','cbbf9c','ddd3b4','6b5a40',.35,.35,.4,False)
aqua=enamel('aqua','5fa39c','7cbcb2','5d6664',.8,.2,.8); yellow=enamel('yellow','c98f12','e0a81e','77777a',.75,.32,.3); white=enamel('white','c9c7bb','dedcd0','6b5d50',.8,.25,.6)
tin=metal('tin','a5a6a2'); zinc=metal('zinc','8a9092',.42,(1,1,1),.5); chrome=flat('chrome','d2d5d6',.09,1); steel=metal('steel','84827c',.3,(1,1,1),.1)
black=flat('black','14130f',.42,0,coat=.2); rubber=flat('rubber','161615',.8); dark=flat('dark','050607',.2); ivory=flat('ivory','d8cfb2',.35,0,coat=.5); void=flat('void','010203',.9)
copper=flat('copper','c07a45',.3,1); gold=flat('gold','c9a24a',.3,1); trace=flat('trace','3f9a63',.35); chip=flat('chip','131314',.55); ink=flat('ink','1b1a22',.8); ink2=flat('ink2','8d1c16',.7)
pcbM=Mat('pcb',rough=.3,coat=.4);pcbM.set('Base Color',pcbM.ramp(pcbM.noise(.8),(.35,'0d3f2a'),(.65,'14543a')));pcb=pcbM.m
plyM=Mat('ply',rough=.62);pg=pcbless=plyM.noise(1.1,9,.65,(.35,5,1),1.2);plyM.set('Base Color',plyM.mix(plyM.ramp(pg,(.3,'6b4423'),(.5,'9a6a3a'),(.7,'b98851')),lin('2d1a0c'),plyM.step(plyM.noise(1.2,8,.7),.58,.8,0,.6)));plyM.bump(pg,.3,.02);ply=plyM.m
tpM=Mat('tape',rough=.8);tpM.set('Base Color',tpM.ramp(tpM.noise(7,9,.7,(1,3,1)),(.3,'d2c394'),(.7,'e9dfba')));tpM.bump(tpM.noise(22,4,.6,(1,4,1)),.35,.01);tape=tpM.m
dtM=Mat('duct',rough=.34,metal=.55);dtM.set('Base Color',dtM.ramp(dtM.noise(5,6),(.3,'7d8286'),(.7,'a4a9ac')));dtM.bump(dtM.noise(5,5,.6,(9,1,1)),.5,.015);duct=dtM.m
wires=[flat('w%d'%i,c,.4) for i,c in enumerate(('a51d16','d9a51c','1f5aa0','2f7a3a','17171a','d8d2c0','c2571a','6a3a8a'))]
caps=[flat('c%d'%i,c,.28,0,coat=.6) for i,c in enumerate(('b3241a','dba01b','2466a8','2f8a4a'))]
link=lambda o:(S.collection.objects.link(o),o)[1]
def shape(pts,z0,z1,m,bevel=4,seg=3):
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))>0:pts=pts[::-1]
    n=len(pts);v=[P(x,y,z0) for x,y in pts]+[P(x,y,z1) for x,y in pts];f=[list(range(n))[::-1],[i+n for i in range(n)]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]
    me=D.meshes.new('s');me.from_pydata(v,[],f);me.materials.append(m);o=link(D.objects.new('s',me))
    if bevel:b=o.modifiers.new('b','BEVEL');b.width=bevel/100;b.segments=seg;b.limit_method='ANGLE'
    return o
def rrect(x,y,w,h,r,seg=8,skew=0):
    out=[]
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)):
        for i in range(seg+1):t=math.radians(a+90*i/seg);out.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    c,s=math.cos(skew),math.sin(skew);mx,my=x+w/2,y+h/2;return [(mx+(a-mx)*c-(b-my)*s,my+(a-mx)*s+(b-my)*c) for a,b in out]
def box(x,y,w,h,z0,z1,m,r=10,bevel=4,skew=0):return shape(rrect(x,y,w,h,r,skew=skew),z0,z1,m,bevel)
def disc(x,y,r,z0,z1,m,sides=48,bevel=3,wob=0):return shape([(x+r*(1+wob*(i%2))*math.cos(i*math.tau/sides),y+r*(1+wob*(i%2))*math.sin(i*math.tau/sides)) for i in range(sides)],z0,z1,m,bevel)
def lathe(x,y,prof,m,sides=96):
    """Spin a profile of (radius, height) round a point facing us."""
    v=[P(x+r*math.cos(i*math.tau/sides),y+r*math.sin(i*math.tau/sides),z) for r,z in prof for i in range(sides)];k=len(prof)
    f=[[j*sides+i,(j+1)*sides+i,(j+1)*sides+(i+1)%sides,j*sides+(i+1)%sides] for j in range(k-1) for i in range(sides)]
    if prof[-1][0]>0:f.append([(k-1)*sides+i for i in range(sides)])
    me=D.meshes.new('l');me.from_pydata(v,[],f);me.materials.append(m);me.validate();o=link(D.objects.new('l',me))
    import bmesh;b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free()
    for q in me.polygons:q.use_smooth=len(q.vertices)==4
    return o
def tube(pts,r,m,kind='AUTO',taper=None):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=3;c.use_fill_caps=True
    s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for bp,p in zip(s.bezier_points,pts):bp.co=P(*p);bp.handle_left_type=bp.handle_right_type=kind
    c.materials.append(m);return link(D.objects.new('c',c))
FONTS={}
def text(s,x,y,size,z,m,turn=0,font=MARK,align='CENTER'):
    c=D.curves.new('t','FONT');c.body=s;c.size=size/100;c.align_x=align;c.align_y='CENTER';c.extrude=.003;c.materials.append(m)
    if font not in FONTS:FONTS[font]=D.fonts.load(font)
    c.font=FONTS[font];o=link(D.objects.new('t',c));o.location=P(x,y,z);o.rotation_euler=(0,0,turn);return o
def screw(x,y,z=0,r=10):
    lathe(x,y,[(r,z),(r,z+3),(r*.75,z+6),(0.01,z+7)],steel,24);a=random.random()*3
    for q in ((0,1.57) if random.random()<.6 else (0,)):tube([(x-r*.6*math.cos(a+q),y-r*.6*math.sin(a+q),z+6.4),(x+r*.6*math.cos(a+q),y+r*.6*math.sin(a+q),z+6.4)],1.5,black,'VECTOR')
def strip(x,y,w,h,z,m,skew=0):
    """Torn tape: ragged at both ends."""
    n=9;c,s=math.cos(skew),math.sin(skew);pts=[(x-w/2+random.uniform(0,7),y-h/2+h*i/n) for i in range(n+1)][::-1]+[(x+w/2-random.uniform(0,7),y-h/2+h*i/n) for i in range(n+1)]
    return shape([(x+(a-x)*c-(b-y)*s,y+(a-x)*s+(b-y)*c) for a,b in pts],z,z+1.6,m,0)
def star(x,y,r,z,m,turn=0):shape([(x+(r if i%2==0 else r*.45)*math.sin(turn+i*math.pi/5),y-(r if i%2==0 else r*.45)*math.cos(turn+i*math.pi/5)) for i in range(10)],z,z+1.5,m,0)

ROWS=[672,884,1096,1308];COLS=[130+i*193.3 for i in range(10)]
def label(x,y,w=172):strip(x+random.uniform(-2,2),y+94,w,70,16+random.random(),tape,random.uniform(-.018,.018))
def ticks(x,y,z,m,r=64):
    for k in range(11):a=math.radians(135+27*k);tube([(x+r*math.cos(a),y+r*math.sin(a),z),(x+(r+8)*math.cos(a),y+(r+8)*math.sin(a),z)],1.8,m,'VECTOR')
def knob(x,y,kind,z=12):
    if kind=='stove':   # black range knob on a chrome skirt
        lathe(x,y,[(56,z),(56,z+4),(50,z+9),(46,z+10)],chrome);lathe(x,y,[(44,z+8),(43,z+36),(38,z+42),(0.01,z+43)],black);disc(x,y,42,z+10,z+34,black,28,2,.05)
    elif kind=='washer':  # white dial from a washing machine, chrome rim and cap
        lathe(x,y,[(57,z),(57,z+10),(52,z+15),(48,z+14)],chrome);lathe(x,y,[(49,z+10),(47,z+24),(40,z+30),(0.01,z+30)],ivory);lathe(x,y,[(17,z+29),(16,z+34),(0.01,z+37)],chrome)
    elif kind.startswith('jar'):   # bright plastic lids off jars and toothpaste
        m=caps[int(kind[3])];lathe(x,y,[(50,z),(49,z+28),(44,z+34),(39,z+34),(36,z+30),(0.01,z+30)],m);disc(x,y,49,z,z+26,m,60,1.5,.045)
    else:    # radio knob: cream with a gold middle
        lathe(x,y,[(53,z),(52,z+16),(45,z+26),(40,z+27)],ivory);lathe(x,y,[(41,z+26),(38,z+30),(0.01,z+30.5)],gold);disc(x,y,52,z,z+15,ivory,44,2,.04)

def camera(ortho=W/100,at=(0,0)):
    cam=D.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=ortho;co=link(D.objects.new('cam',cam));co.location=(at[0],at[1],40);S.camera=co
    wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;t=wd.node_tree;bg=t.nodes['Background'];tc=t.nodes.new('ShaderNodeTexCoord');g=t.nodes.new('ShaderNodeTexGradient');r=t.nodes.new('ShaderNodeValToRGB');mp=t.nodes.new('ShaderNodeMapping')
    mp.inputs['Location'].default_value=(.5,.5,0);mp.inputs['Scale'].default_value=(.5,.5,.5);mp.inputs['Rotation'].default_value=(0,0,.7)
    t.links.new(tc.outputs['Generated'],mp.inputs[0]);t.links.new(mp.outputs[0],g.inputs[0]);t.links.new(g.outputs[0],r.inputs[0]);r.color_ramp.elements[0].color=(.02,.045,.12,1);r.color_ramp.elements[1].color=(.55,.36,.2,1);t.links.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.62
    def area(loc,power,color,size):
        l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-11,9,6.5),2300,(1,.76,.5),2.5);area((13,5,6),1250,(.36,.56,1),5);area((0,-11,6),420,(.6,.8,1),6)
def render(path,w,h,alpha=False):
    S.render.engine='CYCLES';S.cycles.samples=SAMPLES;S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.render.resolution_x=w;S.render.resolution_y=h;S.render.resolution_percentage=SCALE;S.render.film_transparent=alpha
    S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.12;S.render.filepath=str(path);bpy.ops.render.render(write_still=True)

if WHAT=='lever':     # the Thrust handle, seen alone, 200 x 120 around the grip
    cx,cy=1000,730;tube([(cx,cy,10),(cx,cy,60)],13,chrome,'VECTOR');o=shape(rrect(cx-74,cy-24,148,48,24,12),58,104,caps[0],16,5);[p.__setattr__('use_smooth',True) for p in o.data.polygons]
    for i in (-1,0,1):box(cx-44+44*(i+1)-9,cy-19,14,38,103,107,black,5,2)
    camera(2.0);render(HERE/'art'/'lever.png',400,240,True);sys.exit()

# ---------- the shell: a carnival ride's car, red with a cream swoosh ----------
shape(rrect(0,0,W,H,46,12),-110,-40,black,16);box(10,10,W-20,H-20,-42,0,red,40,14)
sw=[(10+i*60,592+16*math.sin(i/5.2)-(i/33)**2*26) for i in range(34)];shape(sw+[(x,y+26) for x,y in sw[::-1]],-6,1.2,cream,0);shape([(x,y+34) for x,y in sw]+[(x,y+40) for x,y in sw[::-1]],-6,1.2,gold,0)
for x in range(60,1990,117):
    for y in (24,H-24):lathe(x,y,[(9,0),(8,4),(4,7),(0.01,7.5)],chrome,20)
# ---------- left: the washing machine door ----------
wx,wy=300,298;box(wx-268,wy-262,536,520,0,8,white,40,6)
lathe(wx,wy,[(244,8),(244,26),(232,40),(214,42),(206,34),(204,20)],chrome,128);lathe(wx,wy,[(206,22),(200,30),(190,30),(184,12),(184,2)],rubber,128);disc(wx,wy,192,9,11,void,96,0)
box(wx+218,wy-52,62,104,20,50,chrome,18,9);box(wx+232,wy-36,34,72,50,56,black,12,4);box(wx-290,wy-70,60,140,8,30,steel,10,5);[screw(wx-270,wy+d,30,9) for d in (-46,46)]
[screw(wx+a*240,wy+b*232,8,11) for a in (-1,1) for b in (-1,1)]
# ---------- middle right, behind the television: a trash can lid ----------
lx,ly=1585,296;lathe(lx,ly,[(258,0),(258,18),(248,24),(240,16),(214,14),(206,22),(196,14),(150,16),(142,24),(132,16),(0.01,19)],zinc,128)
for a in range(0,360,30):t=math.radians(a);tube([(lx+152*math.cos(t),ly+152*math.sin(t),15),(lx+200*math.cos(t),ly+200*math.sin(t),15)],5,zinc,'VECTOR')
# ---------- the television ----------
shape(rrect(586,36,812,530,54,12),0,58,cream,20,5);shape(rrect(604,54,776,494,42,12),56,62,gold,3);shape(rrect(610,60,764,482,40,12),58,66,cream,5)
shape(rrect(622,74,554,456,60,12),62,78,black,8);shape(rrect(640,92,518,420,70,14),70,81,dark,6)
box(1192,74,166,456,64,72,black,20,4)
for i in range(4):box(1212,470+i*13,126,6,71,74,gold,3,1)
for a in (-1,1):tube([(1000+a*30,40,30),(1000+a*150,8,70),(1000+a*250,-40,90)],5,chrome);
box(940,18,120,30,20,52,black,12,6)
# ---------- far right: a mower throttle ----------
box(1852,52,120,500,0,12,yellow,18,4);box(1893,92,38,392,10,14,void,18,2);shape(rrect(1886,85,52,406,25,10),11,13,black,2)
for i in range(11):tube([(1862,104+i*36.8,13),(1882 if i%5 else 1888,104+i*36.8,13)],2.4,ink,'VECTOR')
[screw(1912+a*46,74 if b<0 else 532,12,8) for a in (-1,1) for b in (-1,1)]
# ---------- four rows, each on its own piece of scrap ----------
def plate(x0,x1,row,m,skew=0,r=14,z=11):
    y=ROWS[row]-76;o=box(x0,y,x1-x0,208,0,z,m,r,4,skew);[screw(a,b,z,9) for a in (x0+20,x1-20) for b in (y+20,y+188)];return o
plate(28,1972,0,tin,.0006);plate(28,1582,1,aqua,-.0006,30);plate(1592,1972,1,yellow,.004)
plate(28,1582,2,pcb,0,6);plate(1592,1972,2,white,-.004,24);plate(28,1392,3,ply,.0006,5,13);plate(1402,1972,3,tin,-.002)
# circuit board: traces, joints and chips, kept clear of the labels
y0=ROWS[2]-76;random.seed(12)
def free(x,y):return all((x-c)**2+(y-ROWS[2])**2>74**2 for c in COLS)
for i in range(150):
    x,y=random.uniform(44,1560),y0+random.uniform(10,198);pts=[(x,y,11.6)];d=random.choice(((1,0),(1,0),(-1,0),(0,1)))
    for k in range(random.randint(2,5)):
        L=random.uniform(18,90);x2,y2=x+d[0]*L,y+d[1]*L
        if not(38<x2<1572 and y0+6<y2<y0+202):break
        x,y=x2,y2;pts.append((x,y,11.6));d=random.choice(((.7,.7),(.7,-.7),(1,0))) if d[0]==1 else random.choice(((1,0),(-1,0),(0,1),(0,-1)))
    if len(pts)>1:
        tube(pts,1.7,random.choice((trace,trace,trace,copper)),'VECTOR')
        for q in (pts[0],pts[-1]):lathe(q[0],q[1],[(5.5,11),(5,13),(1.5,13.2)],gold,14)
for i in range(9):   # chips and parts in the gaps between knobs
    x=(COLS[i]+COLS[i+1])/2
    if x>1560:continue
    if i in (1,3,5):
        box(x-17,y0+34,34,74,12,24,chip,3,2);[box(x+s*20-5,y0+40+k*11,10,5,12,17,steel,1,0) for k in range(6) for s in (-1,1)];disc(x-8,y0+42,3,24,24.6,steel,12,0)
    elif i==0 or i==6:
        [lathe(x+a*12,y0+50+b*34,[(11,12),(11,42),(9,44),(0.01,44)],m,28) for a,b,m in ((-1,0,wires[2]),(1,1,black))]
    else:
        for k in range(4):
            y=y0+40+k*20;tube([(x-24,y,14),(x+24,y,14)],1.5,steel,'VECTOR');tube([(x-13,y,17),(x+13,y,17)],5.5,flat('res','c8a878',.5),'VECTOR');[tube([(x-8+j*6,y-5.9,18),(x-8+j*6,y+5.9,18)],1.6,random.choice(wires[:4]),'VECTOR') for j in range(3)]
# plywood scribbles and a washing machine's chrome trim
random.seed(5);box(44,ROWS[1]-68,1522,7,11,17,chrome,3,2)
KIND=[['stove']*10,['washer']*8+['radio']*2,['jar0','jar1','jar2','jar3']*2+['radio']*2,['stove']*7+['washer']*3]
for r,y in enumerate(ROWS):
    for c,x in enumerate(COLS):ticks(x,y,12.5,(ink,black,ivory,ivory)[r] if not(r==2 and c>7) and not(r==3 and c>6) else ink);knob(x,y,KIND[r][c]);label(x,y)
# the special dials: Character and Spark on the lid, Age and Level on the television
for x,y,k,z in ((1585,160,'jar0',22),(1585,398,'jar1',22),(1275,150,'radio',72),(1275,346,'radio',72)):
    ticks(x,y,z+1,black if z<50 else ivory);knob(x,y,k,z);strip(x,y+94,184 if z<50 else 150,70,z+4,tape,random.uniform(-.02,.02))
strip(1912,520,112,44,22,tape,.02)
# ---------- wires, tape and treasure ----------
for i,(a,b,c) in enumerate((((1392,470),(1440,560),(1500,606)),((1392,488),(1430,575),(1470,606)),((1392,505),(1415,585),(1440,606)))):tube([(*a,40),(*b,60),(*c,14)],6,wires[i])
for i in range(8):tube([(566+i*.5,120+i*7,14),(580,128+i*7,40),(594,120+i*7,50)],3.4,wires[i])
for i in range(3):tube([(20,980+i*9,20),(6,1050,40),(16,1150+i*9,34),(6,1250,40),(22,1330+i*10,20)],5,wires[(i*2+1)%8])
for i in range(3):tube([(1980,800+i*8,18),(1994,900,40),(1984,1010,34),(1995,1110,38),(1980,1200+i*8,18)],5,wires[(i*2)%8])
for x,y,w,h,s in ((588,40,150,46,-.7),(1396,556,150,44,-.66),(1587,884,44,196,.05),(1397,1308,42,190,-.04),(60,592,150,44,.5),(1950,592,130,42,-.45)):strip(x,y,w,h,(66 if y in(40,556) else 24),duct,s)
strip(1500,560,240,40,16,duct,.03);strip(470,58,120,40,20,duct,.6)
star(74,74,26,10,gold,.2);star(536,532,22,10,caps[2],.5);star(92,528,17,10,caps[1],-.2);star(1826,556,20,3,gold,.3)
for x,y,m in ((562,592,caps[1]),(1836,40,caps[0])):   # bicycle reflectors
    lathe(x,y,[(27,0),(27,12),(23,14)],chrome,40);lathe(x,y,[(23,10),(20,17),(0.01,20)],m,40)
# a string of Christmas lights along the top; the page lights them
bulbs=[];random.seed(9);line=[]
for i in range(27):
    x=30+i*75;y=16+13*math.sin(i*1.9)+(8 if i%2 else 0);line.append((x,y,64 if 560<x<1420 else 24))
tube(line,3,flat('cord','12391f',.6))
for i,(x,y,z) in enumerate(line):
    c=i%5;col=('ff3b28','ffb52a','3f9bff','44d66b','ff7ad0')[c];m=Mat('b%d'%i,col,.12,0,col,.55,1).m;a=math.pi/2+random.uniform(-.5,.5);dx,dy=math.cos(a),math.sin(a)
    tube([(x,y,z),(x+dx*9,y+dy*9,z)],6,flat('soc','12391f',.6),'VECTOR');o=lathe(0,0,[(6,0),(8,5),(7,13),(3.5,21),(0.01,25)],m,24)
    for v in o.data.vertices:
        q=v.co;lx_,ly_,h=q.x-P(0,0)[0],q.y-P(0,0)[1],q.z;w=Vector(P(x+dx*9,y+dy*9,z));v.co=w+Vector((dx*h-dy*lx_*1,-dy*h-dx*lx_*1,ly_))
    bulbs.append((round(x+dx*20),round(y+dy*20),col))
(HERE/'art'/'bulbs.json').write_text(json.dumps(bulbs))
camera();render(HERE/'art'/('face.png' if SCALE==100 else 'draft.png'),W,H)
