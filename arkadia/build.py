"""Blender renders for Arkadia Retrocade, the arcade arpeggiator.
   python3 arkadia/build.py face [samples]    the cabinet            -> art/face.png
   python3 arkadia/build.py pads|tiles|stick|coin|fire [samples]     the parts that light up or move, as strips
   (needs pip install bpy)   Then run pack.py to put them into media/.
The face is measured in pixels on a 1600 x 660 sheet, y downward. parts/arkadia.css places the controls by the same numbers."""
import bpy, math, pathlib, sys
from mathutils import Vector
HERE=pathlib.Path(__file__).parent; WHAT=sys.argv[1] if len(sys.argv)>1 else 'face'; SAMPLES=int(sys.argv[2]) if len(sys.argv)>2 else 64
D=bpy.data; TAU=math.tau
W,H,SCALE={'face':(1600,660,125),'pads':(480,90,200),'tiles':(352,64,250),'stick':(2160,240,150),'coin':(280,190,200),'fire':(400,200,200)}[WHAT]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def P(x,y,z=0): return ((x-W/2)/100,(H/2-y)/100,z/100)
def lin(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)
def mat(name,color,rough=.5,metal=0,emit=None,strength=0,coat=0):
    m=D.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=lin(color);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Coat Weight'].default_value=coat
    if emit:p.inputs['Emission Color'].default_value=lin(emit);p.inputs['Emission Strength'].default_value=strength
    return m
def grain(name,dark,light,stretch,rough,metal=0,contrast=(.36,.68),bump=.2):
    """Walnut when dark and light are browns, brushed metal when they are greys."""
    m=mat(name,dark,rough,metal);t=m.node_tree;n=t.nodes;p=n['Principled BSDF'];L=t.links.new
    mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;L(n.new('ShaderNodeNewGeometry').outputs['Position'],mp.inputs[0])
    x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=1.7;x.inputs['Detail'].default_value=12;x.inputs['Distortion'].default_value=1.1;L(mp.outputs[0],x.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position,e[1].position=contrast;e[0].color=lin(dark);e[1].color=lin(light);L(x.outputs['Fac'],r.inputs[0]);L(r.outputs[0],p.inputs['Base Color'])
    b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=bump;b.inputs['Distance'].default_value=.03;L(x.outputs['Fac'],b.inputs['Height']);L(b.outputs[0],p.inputs['Normal'])
    return m
black=mat('black','0a0807',.32,coat=.4);well=mat('well','050403',.75);chrome=mat('chrome','d8d2c4',.16,1);steel=mat('steel','8f8a80',.34,1);brass=mat('brass','c9963c',.3,1)
RAINBOW=[('rust','b8321c'),('orange','f07a26'),('gold','f5b93e'),('teal','2fa79a')]
paint=[mat(n,c,.42,coat=.3) for n,c in RAINBOW]
def link(o):S.collection.objects.link(o);return o
def shape(pts,z0,z1,m,bevel=4,hole=None):
    n=len(pts);v=[P(x,y,z0) for x,y in pts]+[P(x,y,z1) for x,y in pts]
    if hole:                                             # a frame: the hole has as many points as the outside
        v+=[P(x,y,z0) for x,y in hole]+[P(x,y,z1) for x,y in hole];f=[]
        for i in range(n):
            j=(i+1)%n;f+=[[i,j,j+n,i+n],[i+n,j+n,j+3*n,i+3*n],[i+3*n,j+3*n,j+2*n,i+2*n],[i+2*n,j+2*n,j,i]]
    else:f=[list(range(n))[::-1],[i+n for i in range(n)]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]
    me=D.meshes.new('s');me.from_pydata(v,[],f);me.validate();me.materials.append(m);o=link(D.objects.new('s',me))
    if bevel:md=o.modifiers.new('b','BEVEL');md.width=bevel/100;md.segments=4;md.limit_method='ANGLE';md.angle_limit=math.radians(50)
    return o
def rrect(x,y,w,h,r,seg=10):
    out=[]
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)):
        for i in range(seg+1):t=math.radians(a+90*i/seg);out.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return out[::-1]
def box(x,y,w,h,z0,z1,m,r=10,bevel=4):return shape(rrect(x,y,w,h,r),z0,z1,m,bevel)
def frame(x,y,w,h,t,z0,z1,m,r=16,ri=10,bevel=4):return shape(rrect(x,y,w,h,r),z0,z1,m,bevel,rrect(x+t,y+t,w-2*t,h-2*t,ri))
def tube(pts,r,m,cyclic=False):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=4;c.use_fill_caps=True;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for b,p in zip(s.points,pts):b.co=P(*p)+(1,)
    s.use_cyclic_u=cyclic;c.materials.append(m);return link(D.objects.new('c',c))
def lathe(x,y,profile,m,seg=72):
    v=[P(x+r*math.cos(TAU*i/seg),y+r*math.sin(TAU*i/seg),z) for r,z in profile for i in range(seg)];f=[]
    for k in range(len(profile)-1):
        for i in range(seg):a=k*seg+i;b=k*seg+(i+1)%seg;f.append([a,a+seg,b+seg,b])
    me=D.meshes.new('l');me.from_pydata(v,[],f);me.validate();me.materials.append(m)
    for q in me.polygons:q.use_smooth=True
    me.update();return link(D.objects.new('l',me))
def ball(x,y,z,r,m,sz=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=28,radius=r/100,location=P(x,y,z));o=bpy.context.object;o.scale=(1,1,sz);o.data.materials.append(m)
    for q in o.data.polygons:q.use_smooth=True
    return o
def screw(x,y,z,a):
    lathe(x,y,[(9,z),(8.4,z+3),(6,z+4.6),(.1,z+5)],steel,28);c,s=6*math.cos(a),6*math.sin(a);tube([(x-c,y-s,z+5),(x+c,y+s,z+5)],1.1,well)
def area(loc,power,color,size):
    l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def flat(cx,cy,r0,r1,z,m,a0=0,a1=TAU,seg=120):           # a painted band
    v=[];f=[]
    for i in range(seg+1):
        a=a0+(a1-a0)*i/seg;v+=[P(cx+r0*math.cos(a),cy+r0*math.sin(a),z),P(cx+r1*math.cos(a),cy+r1*math.sin(a),z)]
        if i:f.append([2*i-2,2*i,2*i+1,2*i-1])
    me=D.meshes.new('f');me.from_pydata(v,[],f);me.materials.append(m);link(D.objects.new('f',me))
def strip(x,y,w,h,z,m):me=D.meshes.new('q');me.from_pydata([P(x,y+h,z),P(x+w,y+h,z),P(x+w,y,z),P(x,y,z)],[],[[0,1,2,3]]);me.materials.append(m);link(D.objects.new('q',me))

def face():
    walnut=grain('walnut','2a150a','8a5028',(.3,3.4,1),.38);deck=grain('deck','3a3733','6d6860',(.12,14,1),.42,.8,(.3,.75),.08)
    font=D.fonts.load(str(HERE/'Righteous.ttf'))
    def text(s,x,y,size,z,m,fat=0,depth=.015):
        c=D.curves.new('t','FONT');c.body=s;c.font=font;c.size=size/100;c.align_x='CENTER';c.align_y='CENTER';c.extrude=depth;c.offset=fat;c.space_character=1.04;c.materials.append(m);o=link(D.objects.new('t',c));o.location=P(x,y,z)
    box(0,0,W,H,-60,-14,black,26,8);box(8,8,W-16,H-16,-14,0,walnut,22,5)
    for i,m in enumerate((paint[1],brass)):tube([(x,y,2) for x,y in rrect(5+i*7,5+i*7,W-10-i*14,H-10-i*14,24-i*5)],3.6-i*1.6,m,True)
    # the lit sign
    glow=mat('glow','4a1c08',.4);t=glow.node_tree;n=t.nodes;L=t.links.new;p=n['Principled BSDF']
    sep=n.new('ShaderNodeSeparateXYZ');L(n.new('ShaderNodeNewGeometry').outputs['Position'],sep.inputs[0]);rng=n.new('ShaderNodeMapRange');L(sep.outputs['Y'],rng.inputs['Value'])
    rng.inputs['From Min'].default_value=P(0,100)[1];rng.inputs['From Max'].default_value=P(0,30)[1]
    ramp=n.new('ShaderNodeValToRGB');e=ramp.color_ramp.elements;e[0].color=lin('d8240c');e[1].color=lin('ffb52e');k=e.new(.5);k.color=lin('f5690f');L(rng.outputs[0],ramp.inputs[0]);L(ramp.outputs[0],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=.62
    box(52,30,1026,70,2,10,glow,12,1);frame(38,18,1054,94,13,0,26,black,20,10,5);frame(47,27,1036,76,4,20,29,chrome,13,9,2)
    ink=mat('ink','2a0a10',.5);pale=mat('pale','fff0c4',.5,emit='ffe2a0',strength=.7)
    text('Arkadia  Retrocade',565,67,74,11,pale,.028,.004);text('Arkadia  Retrocade',565,67,74,13,ink,0,.02)
    for s in (-1,1):                                     # a ringed planet at each end
        x=565+s*440;lathe(x,65,[(21,10.5),(20.8,12.4),(.1,12.6)],ink,48);tube([(x+38*math.cos(TAU*i/60),65-s*-9*math.cos(TAU*i/60)+9*math.sin(TAU*i/60),13) for i in range(60)],2,ink,True)
        for j in range(3):strip(x+s*46+(0 if s>0 else -26)-0,56+j*8,26,3,11.4,ink)
    lamp=mat('lamp','ffe9b8',.3,emit='ffd27a',strength=7)
    for i in range(35):
        for y in (24.5,105.5):ball(56+i*30,y,26,3.1,lamp)
    frame(1106,18,456,94,8,0,20,black,20,13,5);box(1112,24,444,82,-2,5,well,14,1)
    # the screen
    frame(36,122,760,432,24,0,38,black,30,24,9);frame(57,135,717,406,3,20,34,well,16,14,1);box(56,134,720,408,-2,3,well,14,0)
    # the control deck
    box(812,122,750,432,0,14,deck,18,5);tube([(x,y,14.5) for x,y in rrect(820,130,734,416,13)],1.3,brass,True)
    for i,m in enumerate(paint):strip(822,516+i*6.5,730,6.5,14.3,m);flat(1105,246,86+i*6,92+i*6,14.3,m)
    for x in (836,1538):
        for y in (146,):screw(x,y,14,x)
    frame(1021,162,168,168,9,13,20,black,84,75,3);lathe(1105,246,[(76,15),(73,16.5),(.1,15)],well)
    frame(826,166,156,186,6,13,20,black,16,12,3);box(832,172,144,174,8,14.6,well,12,0)
    # the tray the floor tiles sit in
    frame(36,564,1528,84,7,0,16,black,16,11,4);box(42,570,1516,72,-4,2,well,10,0)
def pads():
    for i,(c,e,s) in enumerate((('2c211a',None,0),('a84a08','ff7a12',.62))):
        x=i*240;shape(rrect(x+4,4,232,82,41,18),0,10,black,4);shape(rrect(x+11,11,218,68,34,18),8,26,mat('p%d'%i,c,.28,0,e,s,.6),9)
def tiles():
    cols=[('9a5208','ff8a10',.55),('0b0806',None,0),('0c5c54','12b8a4',.5),('8a1c0c','f0381a',.6)]
    for i,(c,e,s) in enumerate(cols):
        x=i*88;box(x+2,2,84,60,0,6,black,9,2);dark=mat('d%d'%i,'2a0e04' if i!=2 else '04302b',.6)
        box(x+6,6,76,52,3,16 if i!=1 else 3.5,mat('t%d'%i,c,.3,0,e,s,.5),7,5 if i!=1 else 0)
        if i==1:frame(x+6,6,76,52,3,3,9,mat('rim','241a14',.5),7,5,1)
        if i==0:lathe(x+44,32,[(8,16.4),(7.6,17),(.1,17)],dark,36)
        if i==3:
            for d in (-13,13):lathe(x+44+d,32,[(7,16.4),(6.6,17),(.1,17)],dark,36)
        if i==2:
            shape([(x+44,14),(x+31,30),(x+57,30)],16,17.4,dark,0)
            for j in range(3):box(x+32,34+j*6,24,3,16,17.4,dark,1,0)
def stick():
    red=mat('red','c4200e',.14,0,coat=1)
    for i in range(9):                                   # the middle, then the eight ways round from the top
        cx,cy=i*240+120,120;a=TAU*(i-1)/8;dx,dy=(0,0) if i==0 else (math.sin(a)*34,-math.cos(a)*34)
        lathe(cx+dx*.25,cy+dy*.25,[(46,2),(44,5),(16,8),(15,8)],black);tube([(cx,cy,-20),(cx+dx,cy+dy,90)],9,chrome);ball(cx+dx,cy+dy,100,41,red)
def coin():
    for i in range(2):
        x=i*140;box(x+4,4,132,162,0,8,steel,12,3);box(x+16,18,108,118,6,11,black,9,2)
        box(x+28,30,84,94,8,24,mat('c%d'%i,('3a0d06','a02408')[i],.25,0,(None,'ff4a14')[i],(0,.8)[i],.6),9,6)
        box(x+62,42,16,70,22,28,chrome,8,2);box(x+66.5,47,7,60,26,28.6,well,3.5,0)
        for sx in (14,126):screw(x+sx,150,8,i+sx)
def fire():
    red=mat('red','c4200e',.2,0,coat=1)
    for i in range(2):
        x=i*200+100;lathe(x,100,[(96,0),(95,9),(88,13),(80,12),(78,4)],black);d=0 if i==0 else -12
        lathe(x,100,[(76,0),(76,22+d),(73,28+d),(66,32+d),(48,36+d),(24,38+d),(.1,38.6+d)],red)

{'face':face,'pads':pads,'tiles':tiles,'stick':stick,'coin':coin,'fire':fire}[WHAT]()
cam=D.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=max(W,H)/100;co=link(D.objects.new('cam',cam));co.location=(0,0,40);S.camera=co
wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.2,.17,.17,1);bg.inputs[1].default_value=.55
k=(W/1600)**2 if WHAT!='stick' else 1.6
area((-7*W/1600-1,6,7),1900*max(k,.5),(1,.84,.64),4);area((9*W/1600+1,2,8),700*max(k,.5),(.7,.8,1),6);area((0,-8,5),260*max(k,.5),(1,.55,.3),5)
S.render.engine='CYCLES';S.cycles.samples=SAMPLES;S.cycles.use_denoising=True;S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=SCALE
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
if WHAT!='face':S.render.film_transparent=True;S.render.image_settings.color_mode='RGBA'
S.render.filepath=str(HERE/'art'/(WHAT+'.png'));bpy.ops.render.render(write_still=True)
