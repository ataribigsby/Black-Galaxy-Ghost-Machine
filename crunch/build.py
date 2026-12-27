"""Blender renders for the new Bitcrusher: a beige desktop computer from 1984, its two matching control boxes and its floppy disks.
   python3 crunch/build.py face 64 | keys 48 200 | disks 48 130 | ghost 48     (needs pip install bpy), then pack.py
Units are pixels on a 2000 x 1280 sheet, y downward. Everything the page draws on sits at depth 0, so its numbers match the page's."""
import bpy, math, pathlib, sys, random
from mathutils import Vector
HERE=pathlib.Path(__file__).parent; WHAT=sys.argv[1]; SAMPLES=int(sys.argv[2]) if len(sys.argv)>2 else 48; PCT=int(sys.argv[3]) if len(sys.argv)>3 else 100
W,H={'face':(2000,1280),'keys':(200,100),'disks':(1260,216),'ghost':(640,450)}[WHAT]; D=bpy.data; TAU=math.tau; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def P(x,y,z=0): return ((x-W/2)/100,(H/2-y)/100,z/100)
def lin(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)
def link(o):S.collection.objects.link(o);return o
def mat(name,color,rough=.5,metal=0,coat=0,emit=None,power=0):
    m=D.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=lin(color);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Coat Weight'].default_value=coat
    if emit:p.inputs['Emission Color'].default_value=lin(emit);p.inputs['Emission Strength'].default_value=power
    return m
def plastic(name,a,b,rough=.52,grain=.16):
    """Moulded plastic: a pebbled skin, and the uneven yellowing of forty years."""
    m=mat(name,a,rough);t=m.node_tree;n=t.nodes;L=t.links.new;p=n['Principled BSDF'];g=n.new('ShaderNodeNewGeometry').outputs['Position']
    x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=.35;x.inputs['Detail'].default_value=5;L(g,x.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position,e[1].position=.35,.68;e[0].color=lin(a);e[1].color=lin(b);L(x.outputs['Fac'],r.inputs[0])
    ao=n.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.25;ao.samples=8;mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY'
    q=n.new('ShaderNodeMapRange');q.inputs[1].default_value=.35;q.inputs[2].default_value=.95;q.inputs[3].default_value=.75;q.inputs[4].default_value=0;L(ao.outputs['AO'],q.inputs[0]);L(q.outputs[0],mx.inputs[0]);L(r.outputs[0],mx.inputs[6]);mx.inputs[7].default_value=lin('7a6a4c');L(mx.outputs[2],p.inputs['Base Color'])
    v=n.new('ShaderNodeTexNoise');v.inputs['Scale'].default_value=26;v.inputs['Detail'].default_value=2;L(g,v.inputs['Vector']);bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=grain;bp.inputs['Distance'].default_value=.012;L(v.outputs['Fac'],bp.inputs['Height']);L(bp.outputs[0],p.inputs['Normal'])
    return m
def walnut(name,dark='1d0d06',light='6b3b1e',stretch=(.3,3.2,1)):
    m=mat(name,dark,.36,coat=.25);t=m.node_tree;n=t.nodes;L=t.links.new;p=n['Principled BSDF']
    mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=stretch;L(n.new('ShaderNodeNewGeometry').outputs['Position'],mp.inputs[0])
    x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=1.7;x.inputs['Detail'].default_value=12;x.inputs['Distortion'].default_value=1.2;L(mp.outputs[0],x.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position,e[1].position=.36,.7;e[0].color=lin(dark);e[1].color=lin(light);L(x.outputs['Fac'],r.inputs[0]);L(r.outputs[0],p.inputs['Base Color']);return m
def shape(rings,m,caps=(True,True),smooth=False):
    """Skin over a stack of outlines, each a (points, depth) pair with the same number of points."""
    n=len(rings[0][0]);v=[P(x,y,z) for pts,z in rings for x,y in pts];f=[]
    for k in range(len(rings)-1):
        for i in range(n):j=(i+1)%n;f.append([k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i])
    if caps[0]:f.append(list(range(n))[::-1])
    if caps[1]:f.append([(len(rings)-1)*n+i for i in range(n)])
    me=D.meshes.new('s');me.from_pydata(v,[],f);me.validate();me.materials.append(m);o=link(D.objects.new('s',me))
    if smooth:
        for q in me.polygons:q.use_smooth=len(q.vertices)==4
    return o
def rr(x,y,w,h,r,seg=12):
    r=max(.5,min(r,w/2,h/2));out=[]
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)):
        for i in range(seg+1):t=math.radians(a+90*i/seg);out.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return out[::-1]
def soft(x,y,w,h,r,z0,z1,m,e=8,mid=None):
    """A box with a rolled front edge."""
    rs=[(rr(x,y,w,h,r),z0),(rr(x,y,w,h,r),z1-e)]
    for i in range(1,7):a=math.pi/2*i/6;d=e*(1-math.cos(a));rs.append((rr(x+d,y+d,w-2*d,h-2*d,r-d),z1-e+e*math.sin(a)))
    return shape(rs,m,smooth=True)
def well(x,y,w,h,r,z0,z1,m,slope=0,e=5):
    """The walls of a hole, going down from z1 to z0, with a rolled lip."""
    rs=[]
    for i in range(7):a=math.pi/2*i/6;d=e*math.sin(a);rs.append((rr(x-e+d,y-e+d,w+2*(e-d),h+2*(e-d),r+e-d),z1-e+e*math.cos(a)))
    rs.append((rr(x+slope,y+slope,w-2*slope,h-2*slope,max(4,r-slope*.4)),z0));return shape(rs,m,(False,False),True)
def cut(o,x,y,w,h,r,z0,z1):
    c=shape([(rr(x,y,w,h,r),z0),(rr(x,y,w,h,r),z1)],D.materials[0]);md=o.modifiers.new('c','BOOLEAN');md.operation='DIFFERENCE';md.solver='EXACT';md.object=c;c.hide_render=True;c.hide_viewport=True
def tube(pts,r,m,cyclic=False):
    c=D.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r/100;c.bevel_resolution=4;c.use_fill_caps=True;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for b,p in zip(s.points,pts):b.co=P(*p)+(1,)
    s.use_cyclic_u=cyclic;c.materials.append(m);return link(D.objects.new('c',c))
def lathe(cx,cy,prof,m,seg=128,ribs=0,depth=0):
    rings=[]
    for r,z,k in prof:rings.append(([(cx+(r-(depth*k*(.5+.5*math.cos(ribs*TAU*i/seg)) if ribs else 0))*math.cos(-TAU*i/seg),cy+(r-(depth*k*(.5+.5*math.cos(ribs*TAU*i/seg)) if ribs else 0))*math.sin(-TAU*i/seg)) for i in range(seg)],z))
    o=shape(rings,m,(False,True),True)
    return o
def area(loc,power,color,size,at=(0,0,0)):
    l=D.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;o=link(D.objects.new('a',l));o.location=loc;o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()

def ghostpts(cx,cy,s):
    p=[]
    for i in range(33):a=math.pi+math.pi*i/32;p.append((cx+s*math.cos(a),cy+s*.95*math.sin(a)))
    for i in range(1,48):
        u=i/48;x=cx+s-2*s*u;p.append((x,cy+s*1.35+s*.2*math.sin(u*math.pi*6)))
    return p[::-1]
def knob(x,y,r,deep):
    soot=mat('soot','15120d',.8);cap=plastic('cap','3a3731','4a463c',.36,.08);ring=mat('ring','b8b09a',.3,.85)
    lathe(x,y,[(r+9,.6,0),(r+7,1.2,0),(.1,1.2,0)],soot);rb=max(30,round(r*.36))
    lathe(x,y,[(r,1,1),(r,deep*.55,1),(r-3,deep*.7,1),(r-7,deep*.78,.4)],cap,rb*12,rb,r*.045)
    lathe(x,y,[(r-6,deep*.76,0),(r-9,deep*.84,0),(r-13,deep*.86,0)],ring);lathe(x,y,[(r-12,deep*.8,0),(r-14,deep*.97,0),(r-20,deep,0),(r*.5,deep-2.5,0),(.1,deep-4,0)],cap)
    # ticks pressed into the plastic
    for i in range(11):
        a=math.radians(-225+27*i);q0=r+20;q1=r+(38 if i%5==0 else 31);tube([(x+q0*math.cos(a),y+q0*math.sin(a),.2),(x+q1*math.cos(a),y+q1*math.sin(a),.2)],2.2 if i%5==0 else 1.5,soot)

def face():
    beige=plastic('beige','cbc4ae','d0c5a6');shade=plastic('shade','b0a78f','b5a988');wood=walnut('wood');dark=mat('dark','070605',.7);wall=walnut('wall','120805','3d2112',(3.0,.28,1))
    # the wall and the shelf
    shape([(rr(-900,-500,3800,2600,1),-330),(rr(-900,-500,3800,2600,1),-300)],wall)
    for x in range(-500,2600,250):tube([(x,-500,-300),(x,1100,-300)],4,dark)
    shape([(rr(-900,1010,3800,46,2),-330),(rr(-900,1010,3800,46,2),70)],wood);soft(-900,1012,3800,40,8,60,84,wood,8)
    b=shape([(rr(-900,1056,3800,500,2),-60),(rr(-900,1056,3800,500,2),-4)],wood);cut(b,268,1064,1464,210,14,-48,20);shape([(rr(262,1060,1476,218,14),-52),(rr(262,1060,1476,218,14),-46)],mat('felt','0e1a17',.95))
    for i in range(7):soft(278+i*241.5-7+ (0),1072,8,196,3,-48,-14,wood,3)
    # the computer
    c=soft(600,30,800,944,34,-260,0,beige,16);cut(c,662,96,676,492,34,-70,30);cut(c,990,742,330,26,8,-90,30);cut(c,1346,748,14,14,7,-60,30)
    soft(640,968,720,42,8,-240,-26,shade,6)                          # the foot it stands on
    well(662,96,676,492,34,-40,1,shade,18,7);well(680,114,640,456,40,-44,-38,dark,2,2)
    glass=mat('glass','060708',.07,coat=1);gx=[]                      # the tube bulges toward you
    n=40;v=[];f=[]
    for j in range(n+1):
        for i in range(n+1):
            u,w=2*i/n-1,2*j/n-1;v.append(P(1000+u*326,342+w*234,-44+14*(1-u*u)*.5+14*(1-w*w)*.5-4))
            if i<n and j<n:k=j*(n+1)+i;f.append([k,k+n+1,k+n+2,k+1])
    me=D.meshes.new('g');me.from_pydata(v,[],f);me.materials.append(glass);o=link(D.objects.new('g',me))
    for q in me.polygons:q.use_smooth=True
    well(990,742,330,26,8,-80,.6,shade,0,4);shape([(rr(980,730,350,50,8),-84),(rr(980,730,350,50,8),-80)],dark);well(1346,748,14,14,7,-50,.4,shade,0,2);shape([(rr(1342,744,22,22,8),-52),(rr(1342,744,22,22,8),-50)],dark)
    tube([(602,652,-1),(1398,652,-1)],1.8,mat('seam','5e553f',.8))
    # a small ghost where the maker's badge would be
    soft(672,712,84,84,14,-2,3,mat('badge','2a2720',.35,.3),3);pale=mat('pale','e9e2cc',.4);shape([(ghostpts(714,752,20),3),(ghostpts(714,752,20),5.5)],pale)
    for d in(-7,7):lathe(714+d,751,[(3.6,5.6,0),(3.4,6.2,0),(.1,6.3,0)],dark,24)
    for y in range(868,952,14):well(690,y,620,5,2.5,-10,.5,shade,0,1.6);shape([(rr(690,y,620,5,2),.2),(rr(690,y,620,5,2),.5)],mat('slit','1b1812',.9))
    # the control boxes
    for x in(50,1450):
        soft(x,226,500,748,28,-240,0,beige,14);soft(x+34,968,432,42,8,-220,-24,shade,6)
        tube([(p[0],p[1],-.2) for p in rr(x+20,246,460,708,18)],1.4,mat('line%d'%x,'7d7257',.8),True)
        tube([(x+44,690 if x==50 else 610,-.2),(x+456,690 if x==50 else 610,-.2)],1.4,D.materials['line%d'%x])
    knob(300,480,150,62);knob(300,850,74,44);knob(1700,440,96,50);knob(1700,756,66,42)
    well(1474,872,452,80,16,-12,1,shade,0,5);shape([(rr(1470,868,460,88,16),.1),(rr(1470,868,460,88,16),.4)],dark)
    # wires from the boxes into the back
    for s in(-1,1):tube([(1000+s*(395+170*i/20),930-60*math.sin(math.pi*i/20),-200) for i in range(21)],9,mat('wire%d'%s,'8f866c',.5))
def keys():
    for i,(a,b,z) in enumerate((('ddd8c6','e2dac2',20),('a39c86','aca288',9))):
        k=plastic('k%d'%i,a,b,.45,.1);x=i*100+50;rs=[]
        for d,zz in((6,0),(8,z*.6),(13,z),(17,z+.8)):rs.append((rr(x-50+d,50-41+d-4,100-2*d,82-2*(d-4),11-d*.25),zz))
        shape(rs,k,smooth=False);
def disks():
    for i,c in enumerate(('2f4f7f','8f2f2a','c9762a','3c6b46','5b3f78','2c2b2e')):
        x=i*210+5;m=plastic('d%d'%i,c,c,.42,.07);o=shape([(p:=[(x+4,8),(x+186,8),(x+196,18),(x+196,208),(x+4,208)][::-1],0),(p,9)],m);b=o.modifiers.new('b','BEVEL');b.width=.03;b.segments=3
        soft(x+48,8,112,62,3,8,12,mat('st%d'%i,'c9c7c0',.4,.55),1.5);soft(x+116,16,26,46,2,11,12.6,mat('hole%d'%i,'0a0a0a',.8),.5);soft(x+18,84,164,120,5,8,10.2,mat('lab%d'%i,'ece4cd',.75),1)
        soft(x+18,84,164,17,4,10,10.8,mat('band%d'%i,c,.6),.3)
def ghost():
    n,k=220,150;v=[];f=[]
    for j in range(k+1):
        t=j/k
        for i in range(n):
            a=TAU*i/n
            if t<.3:th=t/.3*math.pi/2;r=92*math.sin(th);y=-150+92*(1-math.cos(th))
            else:u=(t-.3)/.7;r=92+78*u**1.3;y=-58+232*u
            g=max(0,(t-.27)/.73);r*=1+g**1.25*(.17*math.sin(a*7+.6*math.sin(a*2))+.07*math.sin(a*13+1.3+g*2));sway=34*g*math.sin(g*2.6)
            ax=math.exp(-((t-.42)/.09)**2);r+=ax*46*max(0,math.cos(a))**8+ax*46*max(0,-math.cos(a))**8     # hands under the sheet
            y+=g**3*14*math.sin(a*7+1);v.append(P(330+sway+r*math.cos(a),222+y,r*math.sin(a)*.8))
    for j in range(k):
        for i in range(n):q=(i+1)%n;f.append([j*n+i,(j+1)*n+i,(j+1)*n+q,j*n+q])
    me=D.meshes.new('gh');me.from_pydata(v,[],f);me.materials.append(mat('sheet','f0f0f0',.8));link(D.objects.new('gh',me))
    for q in me.polygons:q.use_smooth=True
    for s in(-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=.17,location=P(330+s*34,138,74));o=bpy.context.object;o.scale=(.95,1.45,.7);o.data.materials.append(mat('eye','020202',.4))
    shape([(rr(-600,-600,1900,1700,1),-330),(rr(-600,-600,1900,1700,1),-320)],mat('bk','5a5a5a',.9))
globals()[WHAT]()
cam=D.cameras.new('cam');co=link(D.objects.new('cam',cam));S.camera=co
if WHAT=='face':cam.lens_unit='FOV';far=52;cam.angle=2*math.atan(W/200/far);co.location=(0,0,far)
else:cam.type='ORTHO';cam.ortho_scale=max(W,H)/100;co.location=(0,0,40)
wd=D.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.24,.2,.18,1);bg.inputs[1].default_value=.45
if WHAT=='ghost':area((-6,5,7),520,(1,1,1),2);area((7,-1,4),90,(1,1,1),4)
elif WHAT=='face':area((-13,11,12),3500,(1,.88,.71),3.5);area((14,3,14),900,(.72,.82,1),7);area((0,-9,9),260,(1,.6,.35),6)
else:area((-7,7,9),900 if WHAT=='disks' else 900,(1,.86,.68),3);area((8,1,9),260 if WHAT=='disks' else 120,(.72,.82,1),6)
S.render.engine='CYCLES';S.cycles.samples=SAMPLES;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=PCT
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
if WHAT in('keys','disks'):S.render.film_transparent=True;S.render.image_settings.color_mode='RGBA'
(HERE/'art').mkdir(exist_ok=True);S.render.filepath=str(HERE/'art'/(WHAT+'.png'));bpy.ops.render.render(write_still=True)
