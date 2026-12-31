"""The Fun Machine's face: a 1970s family-room organ, spotless on the left and forty years in a damp garage on the right.
   python3 build.py face [samples] [scale%]  -> art/face.png    everything off
   python3 build.py lit  [samples] [scale%]  -> art/lit.png     every tab pressed, lamp lit and key down
The page shows the first picture, and lays pieces of the second over it. Units are dots on a 2000 x 1000 sheet, y downward."""
import bpy, math, random, pathlib, sys
from mathutils import Vector
HERE=pathlib.Path(__file__).parent
WHAT=sys.argv[1] if len(sys.argv)>1 else 'face'; SAMPLES=int(sys.argv[2]) if len(sys.argv)>2 else 72; SCALE=int(sys.argv[3]) if len(sys.argv)>3 else 100
LIT=WHAT=='lit'; W,H=2000,1000; D=bpy.data
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
P=lambda x,y,z=0:((x-W/2)/100,(H/2-y)/100,z/100)
lin=lambda h:tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)

# ---------- where things sit: fun-machine.js uses the same numbers ----------
KNOBS=[(x0+i*152,y) for x0 in (118,1426) for y in (118,302) for i in range(4)]
TABS=[78,178,478,778,878,1008,1108,1208,1308,1438,1538,1638,1738]          # left edges, 92 wide
TABCOLORS=['626d28','626d28','d9681d','a8321b','a8321b','e3a72a','e3a72a','e3a72a','e3a72a','cbb88c','cbb88c','cbb88c','cbb88c']
RAILKNOBS=[(328,574),(424,574),(622,574),(714,574),(1886,574)]
TAB_Y,TAB_W,TAB_H=478,92,190
KEY_X,KEY_Y,KEY_W,KEY_H,WHITES=76,722,84,236,22

class Mat:
    """A small bench for mixing materials."""
    def __init__(s,name,color='808080',rough=.5,metal=0,emit=None,power=0,coat=0):
        s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.n=s.t.nodes;s.p=s.n['Principled BSDF'];s.L=s.t.links.new;s.co=None
        i=s.p.inputs;i['Base Color'].default_value=lin(color);i['Roughness'].default_value=rough;i['Metallic'].default_value=metal;i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.1
        if emit:i['Emission Color'].default_value=lin(emit);i['Emission Strength'].default_value=power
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
        r=s.n.new('ShaderNodeMapRange')
        for k,v in enumerate((a,b,lo,hi),1):r.inputs[k].default_value=v
        s.L(src,r.inputs[0]);return r.outputs[0]
    def math(s,op,a,b):
        x=s.n.new('ShaderNodeMath');x.operation=op;x.use_clamp=True
        for k,v in ((0,a),(1,b)):
            if hasattr(v,'node'):s.L(v,x.inputs[k])
            else:x.inputs[k].default_value=v
        return x.outputs[0]
    def mix(s,a,b,f):
        x=s.n.new('ShaderNodeMix');x.data_type='RGBA'
        for k,v in ((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
            if hasattr(v,'node'):s.L(v,k)
            else:k.default_value=v
        return x.outputs[2]
    def set(s,k,v):s.L(v,s.p.inputs[k]);return s
    def bump(s,src,k=.3,d=.03):
        b=s.n.new('ShaderNodeBump');b.inputs['Strength'].default_value=k;b.inputs['Distance'].default_value=d;s.L(src,b.inputs['Height']);s.L(b.outputs[0],s.p.inputs['Normal']);return s
    def years(s,a=3.2,b=9.4):
        """0 on the left of the machine, 1 at the far right."""
        sep=s.n.new('ShaderNodeSeparateXYZ');s.L(s.pos(),sep.inputs[0]);return s.step(sep.outputs[0],a,b)
def walnut(name,dark='2a1409',mid='5b2f16',light='8a4f27',coat=.7,stretch=(.35,5,1)):
    m=Mat(name,rough=.38,coat=coat);g=m.noise(1.4,10,.62,stretch,1.3);base=m.ramp(g,(.28,dark),(.5,mid),(.74,light))
    old=m.math('MULTIPLY',m.years(4.5,10),m.step(m.noise(1.1,8,.7),.38,.62));m.set('Base Color',m.mix(base,lin('9b8a74'),m.math('MULTIPLY',old,.55)));m.bump(g,.18,.02);return m.m
def painted(name,a,b,rough=.34,coat=.35,wear=1.0):
    """Paint that is new on the left and chipped, stained and rusty on the right."""
    m=Mat(name,rough=rough,coat=coat);base=m.ramp(m.noise(.6),(.35,a),(.65,b));y=m.years()
    base=m.mix(base,lin('6b4a22'),m.math('MULTIPLY',y,m.step(m.noise(.9,9,.7),.45,.75,0,.8)))
    n=m.noise(2.3,14,.75);edge=m.math('ADD',n,m.math('MULTIPLY',y,.13*wear));rust=m.step(edge,.655,.69);chip=m.step(edge,.695,.705)
    base=m.mix(m.mix(base,lin('6b2f12'),rust),m.ramp(m.noise(11),(.4,'5b5650'),(.65,'7c4a28')),chip);m.set('Base Color',base);m.bump(m.math('SUBTRACT',.6,chip),.4,.03);return m.m
flat=lambda *a,**k:Mat(*a,**k).m
cabinet=walnut('cabinet'); rail=walnut('rail','1d0d06','3f1f0f','643618')
cream=painted('cream','dccba2','e8dbb8'); orange=painted('orange','c9551a','d9681d',.3,.5); gold=painted('gold','d2921c','e3a72a',.3,.5); brown=painted('brown','4a210f','5a2a14',.3,.5)
chrome=flat('chrome','d2d5d6',.1,1); brass=flat('brass','c9a04a',.25,1); black=flat('black','15110e',.4,coat=.3); void=flat('void','020102',.9); ink=flat('ink','3a1a0c',.6)
bake=flat('bake','2a130a',.22,coat=.9); ivory=flat('ivory','efe5cd',.2,coat=.7); aged=flat('aged','d3bd8a',.4,coat=.2); ebony=flat('ebony','100d0c',.25,coat=.8); keycaps=flat('keycap','e0a430',.25,coat=.6); red=flat('red','a8321b',.25,coat=.8)
tapeM=Mat('tape',rough=.8);tapeM.set('Base Color',tapeM.ramp(tapeM.noise(7,9,.7,(1,3,1)),(.3,'cfc092'),(.7,'e6dbb6')));masking=tapeM.m
duct=flat('duct','8f9498',.36,.5)
clothM=Mat('cloth',rough=.95);wv=clothM.noise(30,2,.5,(1,.2,1));clothM.set('Base Color',clothM.ramp(wv,(.35,'4a2c14'),(.65,'94672f')));clothM.bump(wv,.5,.01);cloth=clothM.m

link=lambda o:(S.collection.objects.link(o),o)[1]
def shape(pts,z0,z1,m,bevel=4,seg=3):
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))>0:pts=pts[::-1]
    n=len(pts);z1=z1 if isinstance(z1,(list,tuple)) else None or [z1]*n
    v=[P(x,y,z0) for x,y in pts]+[P(x,y,z) for (x,y),z in zip(pts,z1)];f=[list(range(n))[::-1],[i+n for i in range(n)]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]
    me=D.meshes.new('s');me.from_pydata(v,[],f);me.materials.append(m);o=link(D.objects.new('s',me))
    if bevel:b=o.modifiers.new('b','BEVEL');b.width=bevel/100;b.segments=seg;b.limit_method='ANGLE'
    return o
def rrect(x,y,w,h,r,seg=10):
    return [(cx+r*math.cos(math.radians(a+90*i/seg)),cy+r*math.sin(math.radians(a+90*i/seg))) for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)) for i in range(seg+1)]
def box(x,y,w,h,z0,z1,m,r=8,bevel=4,seg=3):return shape(rrect(x,y,w,h,r),z0,z1,m,bevel,seg)
def frame(x,y,w,h,r,t,z0,z1,m,bevel=4):
    """A rim: an outline with a hole in it."""
    out,inn=rrect(x-t,y-t,w+2*t,h+2*t,r+t),rrect(x,y,w,h,r);n=len(out)
    v=[P(a,b,z) for ring,z in ((out,z0),(out,z1),(inn,z1),(inn,z0)) for a,b in ring];f=[[k*n+i,k*n+(i+1)%n,((k+1)%4)*n+(i+1)%n,((k+1)%4)*n+i] for k in range(4) for i in range(n)]
    return mesh(v,f,m,bevel)
def mesh(v,f,m,bevel=0,smooth=False):
    import bmesh
    me=D.meshes.new('m');me.from_pydata(v,[],f);me.materials.append(m);me.validate();b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free();o=link(D.objects.new('m',me))
    if bevel:q=o.modifiers.new('b','BEVEL');q.width=bevel/100;q.segments=3;q.limit_method='ANGLE'
    if smooth:
        for q in me.polygons:q.use_smooth=len(q.vertices)==4
    return o
def lathe(x,y,prof,m,sides=96,wob=0,teeth=0):
    rr=lambda r,i:r*(1+wob*(.5+.5*math.cos(teeth*i*math.tau/sides)))
    v=[P(x+rr(r,i)*math.cos(i*math.tau/sides),y+rr(r,i)*math.sin(i*math.tau/sides),z) for r,z in prof for i in range(sides)];k=len(prof)
    return mesh(v,[[j*sides+i,(j+1)*sides+i,(j+1)*sides+(i+1)%sides,j*sides+(i+1)%sides] for j in range(k-1) for i in range(sides)],m,0,True)
def tube(pts,r,m,kind='AUTO'):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=3;c.use_fill_caps=True;s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for bp,p in zip(s.bezier_points,pts):bp.co=P(*p);bp.handle_left_type=bp.handle_right_type=kind
    c.materials.append(m);return link(D.objects.new('c',c))
    c=D.curves.new('t','FONT');c.body=s;c.size=size/100;c.align_x='CENTER';c.align_y='CENTER';c.extrude=depth;c.bevel_depth=.006;c.materials.append(m);c.font=D.fonts.load(FONT);o=link(D.objects.new('t',c));o.location=P(x,y,z);return o
def screw(x,y,z=0,r=9):
    lathe(x,y,[(r,z),(r,z+3),(r*.7,z+6),(.01,z+7)],chrome,24);a=random.random()*3;tube([(x-r*.6*math.cos(a),y-r*.6*math.sin(a),z+6.4),(x+r*.6*math.cos(a),y+r*.6*math.sin(a),z+6.4)],1.4,black,'VECTOR')
def band(points,widths,z,mats):
    """Racing stripes that run side by side along one path."""
    at=-sum(widths)/2
    for w,m in zip(widths,mats):
        a,b=[],[]
        for i,(x,y) in enumerate(points):
            x0,y0=points[max(0,i-1)];x1,y1=points[min(len(points)-1,i+1)];l=math.hypot(x1-x0,y1-y0);nx,ny=-(y1-y0)/l,(x1-x0)/l;a.append((x+nx*at,y+ny*at));b.append((x+nx*(at+w),y+ny*(at+w)))
        n=len(points);mesh([P(x,y,z) for x,y in a+b],[[i,i+1,i+1+n,i+n] for i in range(n-1)],m);at+=w

random.seed(74)
# ---------- the walnut cabinet and its three decks ----------
shape(rrect(0,0,W,H,40),-120,0,cabinet,16);box(26,26,1948,404,-4,6,cream,22,3);box(26,446,1948,250,-6,2,rail,14,3)
frame(26,26,1948,404,22,5,0,11,chrome,2);frame(26,446,1948,250,14,4,0,8,brass,2)
# racing stripes run from the light window out to both ends, clear of the lettering
for x0,x1,y in ((26,680,118),(1320,1974,302)):band([(x0,y),(x1,y)],(15,15,15,15),6.6,(brown,orange,gold,brown))
# ---------- the light window, with room under it for the name of the sound ----------
box(676,40,648,376,4,26,rail,44,9,5);frame(700,58,600,262,30,9,20,38,chrome,5);box(700,58,600,262,4,27,void,30,0);box(768,342,464,58,20,28,black,18,5)
frame(768,342,464,58,18,4,22,32,brass,2)
for x in (716,1236):box(x-6 if x<1000 else x+8,338,46,66,26,38,ivory,12,7)
# ---------- knobs: chocolate bakelite with a brass cap; the ones on the old side have seen things ----------
def knob(x,y,z,r=1,cap=brass,body=bake):
    k=lambda *q:[(a*r,z+b) for a,b in q]
    lathe(x,y,k((54,0),(54,3),(50,6)),chrome);lathe(x,y,k((47,4),(46,20),(42,30),(38,32)),body,120,.035,20);lathe(x,y,k((39,31),(33,34),(27,32)),chrome);lathe(x,y,k((28,31),(24,34),(.01,36)),cap)
for i,(x,y) in enumerate(KNOBS):
    for q in range(11):a=math.radians(135+27*q);tube([(x+60*math.cos(a),y+60*math.sin(a),6.5),(x+68*math.cos(a),y+68*math.sin(a),6.5)],1.7,ink,'VECTOR')
    knob(x,y,6,1,brass if i<8 else (aged if i in (9,12) else brass),red if i>=14 else bake)
# masking tape where the printing wore away
def torn(x,y,w,h,z,m):
    n=8;shape([(x-w/2+random.uniform(0,6),y-h/2+h*i/n) for i in range(n+1)][::-1]+[(x+w/2-random.uniform(0,6),y-h/2+h*i/n) for i in range(n+1)],z,z+1.5,m,0)
for i in range(8,16):x,y=KNOBS[i];torn(x+random.uniform(-3,3),y+94,146,58,7,masking)
torn(1962,240,44,150,12,duct);torn(1350,418,120,34,12,duct)
for x,y in ((44,44),(44,412),(1956,44),(1956,412)):screw(x,y,6)
# ---------- the tabs: rockers with a jewel lamp above each ----------
for x,c in zip(TABS,TABCOLORS):
    m=flat('tab'+str(x),c,.26,0,c,.55 if LIT else 0,.7);box(x-3,TAB_Y+34,TAB_W+6,TAB_H-34+6,-20,3.4,void,10,0);y0,y1=TAB_Y+38,TAB_Y+TAB_H
    pts=rrect(x,y0,TAB_W,y1-y0,12);a,b=(46,-4) if LIT else (8,40)
    shape(pts,-16,[a+(b-a)*(y-y0)/(y1-y0) for _,y in pts],m,6,4)
    jewel=flat('lamp'+str(x),'ff9a2e' if LIT else '4a1a0a',.12,0,'ff6a10',3 if LIT else 0,1);lathe(x+TAB_W/2,TAB_Y+12,[(14,0),(14,7),(10,9)],chrome,40);lathe(x+TAB_W/2,TAB_Y+12,[(10.5,6),(8,12),(.01,15)],jewel,32)
for x,y in RAILKNOBS:knob(x,y,2,.8,brass)
for x in (769,992,1422):box(x-2,TAB_Y-6,4,TAB_H+14,1,6,brass,1,1)
# ---------- three octaves of keys, ivory yellowing toward the old side ----------
box(KEY_X-12,KEY_Y-16,KEY_W*WHITES+24,KEY_H+34,-20,1,void,8,0);frame(KEY_X-12,KEY_Y-16,KEY_W*WHITES+24,KEY_H+34,8,4,0,9,brass,1);box(KEY_X-6,KEY_Y-12,KEY_W*WHITES+12,14,-20,40,red,4,3)     # red felt behind the keys
for i in range(WHITES):
    t=max(0,(i-11)/11)+random.uniform(-.05,.05);c=['efe5cd','c9ab6a'];m=flat('w%d'%i,''.join('%02x'%round(int(c[0][q:q+2],16)*(1-max(0,t))+int(c[1][q:q+2],16)*max(0,t)) for q in (0,2,4)),.2+.25*max(0,t),coat=.6)
    pts=rrect(KEY_X+i*KEY_W+2,KEY_Y,KEY_W-4,KEY_H,7);shape(pts,-40,[(20-15*(y-KEY_Y)/KEY_H) if LIT else 24 for _,y in pts],m,4,4)
for i in range(WHITES-1):
    if i%7 in (2,6):continue
    x=KEY_X+(i+1)*KEY_W-25;pts=rrect(x,KEY_Y,50,146,6);shape(pts,-20,[(46-18*(y-KEY_Y)/146) if LIT else 58-(6 if y>KEY_Y+120 else 0) for _,y in pts],ebony,5,4)
# chips in the walnut, and a cobweb in the far corner
for x in (13,1987):screw(x,570,0,7)
web=flat('web','cfcabc',.7)
for i in range(6):a=math.radians(92+i*17);tube([(1972,28,14),(1972+150*math.cos(a),28+150*math.sin(a),8)],.55,web,'VECTOR')
for r in (40,70,102,134):tube([(1972+r*(1-.07*(i%2))*math.cos(math.radians(92+i*8.5)),28+r*(1-.07*(i%2))*math.sin(math.radians(92+i*8.5)),10) for i in range(11)],.45,web)

def scene():
    cam=D.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=W/100;co=link(D.objects.new('cam',cam));co.location=(0,0,40);S.camera=co
    wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;t=wd.node_tree;bg=t.nodes['Background'];tc=t.nodes.new('ShaderNodeTexCoord');g=t.nodes.new('ShaderNodeTexGradient');r=t.nodes.new('ShaderNodeValToRGB');mp=t.nodes.new('ShaderNodeMapping')
    mp.inputs['Location'].default_value=(.5,.5,0);mp.inputs['Scale'].default_value=(.5,.5,.5);mp.inputs['Rotation'].default_value=(0,0,.7)
    for a,b in ((tc.outputs['Generated'],mp.inputs[0]),(mp.outputs[0],g.inputs[0]),(g.outputs[0],r.inputs[0]),(r.outputs[0],bg.inputs[0])):t.links.new(a,b)
    r.color_ramp.elements[0].color=(.05,.05,.1,1);r.color_ramp.elements[1].color=(.7,.46,.26,1);bg.inputs[1].default_value=.7
    for loc,power,color,size in (((-10,8,7),1900,(1,.8,.56),2.6),((12,5,7),1050,(.6,.68,1),5),((0,-9,7),380,(1,.8,.6),6)):
        l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
scene();S.render.engine='CYCLES';S.cycles.samples=SAMPLES;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=SCALE
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.15
S.render.filepath=str(HERE/'art'/(WHAT+'.png')) if SCALE==100 else '/tmp/t/'+WHAT+'.png';bpy.ops.render.render(write_still=True)
