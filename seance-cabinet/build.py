import sys;sys.path.insert(0,'.')
from common import *
W,H,S,OUT=2000,974,int(sys.argv[1]),sys.argv[2];ONLY=sys.argv[3:]
s=reset();M=mats();random.seed(4)
# ---------- wood, velvet, glass, light
def wood(name,dark,mid,lite,vertical=False,rough=.34):
    w=Mat(name);st=(.35,1,5) if not vertical else (5,1,.35);n=w.noise(1.5,10,.62,st,'Object',1.2);f=w.noise(9,6,.7,(st[0],1,st[2]));c=w.ramp(n,(.32,dark),(.52,mid),(.72,lite));w.link(c,w.p.inputs['Base Color'])
    w.set(Roughness=rough,Coat_Weight=.45,Coat_Roughness=.22);w.bump(f,.16,.02);return w.m
ebony=wood('ebony',(.010,.006,.004),(.040,.017,.009),(.105,.042,.018));post=wood('post',(.012,.006,.004),(.05,.02,.01),(.12,.05,.02),True);burl=Mat('burl')
n=burl.noise(1.15,12,.62,(1,1,1),'Object',3.2);c=burl.ramp(n,(.30,(.012,.006,.004)),(.46,(.060,.022,.010)),(.58,(.15,.058,.022)),(.72,(.045,.016,.008)));burl.link(c,burl.p.inputs['Base Color']);burl.set(Roughness=.26,Coat_Weight=.6,Coat_Roughness=.12);burl.bump(burl.noise(14,6),.05,.01)
vel=Mat('velvet').set(Roughness=.9,Sheen_Weight=1.,Sheen_Roughness=.35);vel.p.inputs['Base Color'].default_value=(.10,.008,.014,1);vel.p.inputs['Sheen Tint'].default_value=(1,.35,.35,1)
back=Mat('back').set(Roughness=1);back.p.inputs['Base Color'].default_value=(.012,.022,.022,1)
def glow(name,col,e):
    g=Mat(name);g.p.inputs['Base Color'].default_value=(0,0,0,1);g.p.inputs['Emission Color'].default_value=(*col,1);g.set(Emission_Strength=e);return g.m
def box(name,c,d,mat,bev=.04,seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.name=name;o.scale=d;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
    if bev:b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;o.data.shade_smooth();o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
X0,X1,Z0,Z1=-6.05,1.55,-1.62,2.62;CX=(X0+X1)/2;SP=1.30   # the window; its arch springs at Z1-SP
def arch(off=0,n=90):
    a,b=(X1-X0)/2+off,SP+off;p=[(X0-off,Z0-off)]
    for i in range(n+1):
        t=math.pi-i/n*math.pi;p.append((CX+math.copysign(abs(math.cos(t))**.72,math.cos(t))*a,Z1-SP+math.sin(t)**.80*b))
    p.append((X1+off,Z0-off));return p
# front board with the window cut through it
def board(outer,hole,y,th,mat,bev):
    c=D.curves.new('board','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=th/2;c.bevel_depth=bev;c.bevel_resolution=3
    for pts in(outer,hole):
        if not pts:continue
        q=c.splines.new('POLY');q.points.add(len(pts)-1);q.use_cyclic_u=True
        for i,(x,z) in enumerate(pts):q.points[i].co=(x,z,0,1)
    c.materials.append(mat);o=obj('board',c);o.rotation_euler=(math.pi/2,0,0);o.location=(0,y,0);return o
R=lambda x0,x1,z0,z1:[(x0,z0),(x0,z1),(x1,z1),(x1,z0)]
board(R(-6.72,6.72,-3.22,3.22),arch(.12),0,.30,ebony,.03)
# outer mouldings
def rail(pts,y,r,mat,closed=True):tube('rail',[(x,y,z) for x,z in pts],r,mat,None,closed,res=8)
def rect(m,rr=.16,n=10):
    p=[]
    for cx,cz,a0 in((6.72-m-rr,3.22-m-rr,0),(-6.72+m+rr,3.22-m-rr,90),(-6.72+m+rr,-3.22+m+rr,180),(6.72-m-rr,-3.22+m+rr,270)):
        for i in range(n+1):a=math.radians(a0+90*i/n);p.append((cx+rr*math.cos(a),cz+rr*math.sin(a)))
    return p
for m,y,r,mt in((.03,-.12,.155,ebony),(.24,-.17,.055,post),(.33,-.18,.026,M['brass'])):rail(rect(m),y,r,mt)
for o,y,r,mt in((.27,-.17,.13,ebony),(.44,-.17,.035,post),(.11,-.21,.060,M['brass']),(.005,-.13,.05,ebony)):rail(arch(o),y,r,mt)
# brass beading round the window
A=np.array(arch(.185,260));d=np.r_[0,np.cumsum(np.hypot(*np.diff(A,axis=0).T))];q=np.linspace(0,d[-1],190);bx,bz=np.interp(q,d,A[:,0]),np.interp(q,d,A[:,1])
bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.034);bead=bpy.context.object;bead.data.materials.append(M['brass']);bead.data.shade_smooth();bead.location=(bx[0],-.25,bz[0])
for x,z in zip(bx[1:],bz[1:]):o=obj('bead',bead.data);o.location=(x,-.25,z)
# ---------- scrollwork: curling stems with leaves, cast in brass or cut in wood
def scroll(x,z,a,l,curl,r,mat,flip=1,y=-.19,depth=0,leafy=True):
    pts=[];n=70;px,pz=x,z;ang=a
    for i in range(n+1):
        t=i/n;pts.append((px,y-.03*math.sin(t*math.pi),pz));ang+=flip*curl/n*(.35+2.3*t*t);st=l/n*(1-.55*t);px+=st*math.cos(ang);pz+=st*math.sin(ang)
        if depth<2 and i in((20,38) if depth==0 else (24,)):scroll(px,pz,ang-flip*.25,l*.52,curl*1.02,r*.72,mat,-flip,y,depth+1,leafy)
        if leafy and i in(9,28,46):leaf(px,pz,ang+flip*(1.0 if i!=28 else -1.0),r*6.2*(1-.4*t),y,mat)
    tube('scroll',pts,r,mat,radii=[1-.55*i/n for i in range(n+1)],res=5)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14,ring_count=8,radius=r*1.25,location=pts[-1]);b=bpy.context.object;b.data.materials.append(mat);b.data.shade_smooth()
def leaf(x,z,a,l,y,mat):
    v=[];n=12;m=7
    for i in range(n+1):
        t=i/n;w=l*.27*math.sin(math.pi*t**.75)**.9*(1+.16*abs(math.sin(t*13)));cx=t*l;bend=.35*t*t*l
        for j in range(m):
            u=j/(m-1)*2-1;px=cx;pz=u*w+bend;h=.045*math.sin(math.pi*min(1,t*1.1))*(1-.55*abs(u))+.018*math.cos(u*9);v.append((x+px*math.cos(a)-pz*math.sin(a),y-h*l*3,z+px*math.sin(a)+pz*math.cos(a)))
    f=[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(n) for j in range(m-1)];o=mesh('leaf',v,f,mat);k=o.modifiers.new('s','SOLIDIFY');k.thickness=.02
for sg,x in((1,X0-.10),(-1,X1+.10)):
    scroll(x,2.93,0 if sg>0 else math.pi,2.1,3.9,.034,M['brass'],-sg);scroll(x,2.93,-math.pi/2,1.45,3.6,.030,M['brass'],sg)
# a brass moth over the keystone
def moth(x,y,z,k,mat):
    def wing(sg,lower):
        P=((0,.05),(.35,.42),(.95,.72),(1.45,.70),(1.38,.42),(1.12,.18),(.78,.0),(.35,-.05),(0,-.05)) if not lower else ((0,-.02),(.40,-.02),(.82,-.14),(.93,-.42),(.72,-.66),(.45,-.60),(.18,-.38),(0,-.15))
        c=D.curves.new('w','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=.010;c.bevel_depth=.014;q=c.splines.new('BEZIER');q.bezier_points.add(len(P)-1);q.use_cyclic_u=True
        for b,(u,w) in zip(q.bezier_points,P):b.co=(sg*u*k,w*k,0);b.handle_left_type=b.handle_right_type='AUTO'
        c.materials.append(mat);o=obj('wing',c);o.rotation_euler=(math.pi/2,0,0);o.location=(x,y,z)
        for t in range(6):
            e=(1.36-.02*t,.62-.105*t) if not lower else (.85-.10*t,-.30-.07*t);tube('vein',[(x+sg*k*e[0]*u,y-.026,z+k*(e[1]*u+.06*math.sin(u*3.1))) for u in np.linspace(.05,.93,14)],.009*k*1.4,jet if t%2 else mat,radii=[1.3-.8*u for u in np.linspace(0,1,14)])
        cx,cz=(.92,.42) if not lower else (.55,-.36)
        for r,mm in((.15,M['brass']),(.085,jet)):tube('eye',[(x+sg*k*cx+k*r*math.cos(a),y-.03,z+k*cz+k*r*math.sin(a)) for a in np.linspace(0,6.2832,30,endpoint=False)],.018*k*1.5,mm,None,True)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=10,location=(x+sg*k*cx,y-.03,z+k*cz));j=bpy.context.object;j.scale=(k*.07,.03,k*.07);j.data.materials.append(teal);j.data.shade_smooth()
    for sg in(-1,1):wing(sg,True);wing(sg,False);tube('ant',[(x+sg*k*(.05+.42*u**1.2),y-.06,z+k*(.34+.34*math.sin(u*1.7))) for u in np.linspace(0,1,16)],.013*k*1.5,mat,radii=[1-.6*u for u in np.linspace(0,1,16)])
    for zz,rx,rz in((.22,.10,.12),(.02,.12,.17),(-.24,.085,.25)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,location=(x,y-.05,z+k*zz));b=bpy.context.object;b.scale=(k*rx,k*rx*.9,k*rz);b.data.materials.append(mat);b.data.shade_smooth()
jm=Mat('jet').set(Roughness=.08);jm.p.inputs['Base Color'].default_value=(.008,.008,.01,1);jet=jm.m;teal=glow('teal',(.03,.85,.55),1.0);amber=glow('amber',(1,.36,.07),26)
moth(CX,-.30,2.70,.60,M['brass'])
# ---------- lower drawer: burl panel, brass escutcheons and four knobs
box('drawer',(CX,-.14,-2.50),(7.9,.14,1.02),burl.m,.05);
def frame(x0,x1,z0,z1,y,r,mat):
    c=.10;p=[]
    for cx,cz,a0 in((x1-c,z1-c,0),(x0+c,z1-c,90),(x0+c,z0+c,180),(x1-c,z0+c,270)):
        for i in range(7):a=math.radians(a0+15*i);p.append((cx+c*math.cos(a),y,cz+c*math.sin(a)))
    tube('frame',p,r,mat,None,True)
frame(CX-3.86,CX+3.86,-2.94,-2.06,-.22,.026,M['brass'])
def knob(x,z,r,a):
    y=-.22
    bpy.ops.mesh.primitive_cylinder_add(vertices=72,radius=r*1.42,depth=.05,location=(x,y-.01,z),rotation=(math.pi/2,0,0));p=bpy.context.object;p.data.materials.append(jet);b=p.modifiers.new('b','BEVEL');b.width=.015;b.segments=2
    tube('ring',[(x+r*1.42*math.cos(t),y-.035,z+r*1.42*math.sin(t)) for t in np.linspace(0,6.2832,64,endpoint=False)],.028,M['brass'],None,True)
    for i in range(21):
        t=math.radians(225-13.5*i);L=.10 if i%5==0 else .055;tube('tick',[(x+r*(1.30-L)*math.cos(t),y-.042,z+r*(1.30-L)*math.sin(t)),(x+r*1.30*math.cos(t),y-.042,z+r*1.30*math.sin(t))],.008,M['ivory'])
    n=200;v=[];prof=((1.0,0,.0),(1.02,-.03,1),(1.0,-.20,1),(.90,-.25,.3),(.80,-.262,0),(.76,-.235,0),(.30,-.225,0),(0.001,-.225,0))
    for rr,yy,g in prof:
        for i in range(n):t=2*math.pi*i/n;q=r*rr*(1+.028*g*math.copysign(abs(math.cos(t*20))**.6,math.cos(t*20)));v.append((x+q*math.cos(t),y+yy*r/.33,z+q*math.sin(t)))
    f=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)];o=mesh('knob',v,f,M['brass'],smooth=False)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=12,location=(x,y-.225*r/.33,z));c=bpy.context.object;c.scale=(r*.70,.045,r*.70);c.data.materials.append(M['ivory']);c.data.shade_smooth()
    t=math.radians(90-a);tube('hand',[(x+r*u*math.cos(t),y-.262*r/.33-.012,z+r*u*math.sin(t)) for u in(.16,.66)],.022,jet) if False else None
for i,a in enumerate((0,-45,-110,-60)):knob(CX-2.85+i*1.9,-2.50,.27,a)
# ---------- right side: a raised burl panel
PX0,PX1=2.34,6.22;PC=(PX0+PX1)/2
box('panel',(PC,-.14,-.02),(PX1-PX0,.14,5.98),burl.m,.05);frame(PX0+.09,PX1-.09,-2.92,2.88,-.22,.030,M['brass']);frame(PX0+.18,PX1-.18,-2.83,2.79,-.215,.012,M['brass'])
for sx in(-1,1):
    for sz in(-1,1):
        x=PC+sx*(PX1-PX0)/2-sx*.24;z=-.02+sz*2.76;scroll(x,z,math.pi if sx>0 else 0,.95,3.8,.022,M['brass'],-1 if sx*sz<0 else 1,-.235,1);scroll(x,z,-sz*math.pi/2,.85,3.8,.022,M['brass'],1 if sx*sz<0 else -1,-.235,1)
# brass name plate and sound window, left blank for live lettering
def plate(z,h,mat,w=2.75):
    box('plate',(PC,-.235,z),(w,.05,h),mat,.02);frame(PC-w/2,PC+w/2,z-h/2,z+h/2,-.265,.022,M['brass'])
    for sx in(-1,1):
        for sz in(-1,1):bpy.ops.mesh.primitive_uv_sphere_add(segments=14,ring_count=8,radius=.028,location=(PC+sx*(w/2-.10),-.268,z+sz*(h/2-.10)));bpy.context.object.data.materials.append(M['brass'])
pl=Mat('black glass').set(Roughness=.12);pl.p.inputs['Base Color'].default_value=(.004,.016,.014,1);plate(2.05,.72,pl.m);plate(1.30,.40,pl.m)
for i,a in enumerate((0,-80,40)):knob(PC-1.22+i*1.22,.22,.31,a)
for i,a in enumerate((-110,10)):knob(PC-.75+i*1.5,-1.05,.27,a)
# mix fader slot
box('slot',(PC,-.215,-2.12),(2.5,.02,.07),jet,.01);frame(PC-1.29,PC+1.29,-2.18,-2.06,-.225,.014,M['brass']);CAP=[box('cap',(PC+.95,-.30,-2.12),(.16,.16,.34),M['ivory'],.03),box('capl',(PC+.95,-.385,-2.12),(.02,.01,.34),jet,0)]
# ---------- inside
FRAME=[o for o in s.objects if o not in CAP]
box('backwall',(CX,3.6,.5),(9.4,.1,6.4),back.m,0);box('floor',(CX,1.9,Z0-.32),(9.4,3.6,.1),ebony,0)
def curtain(x0,x1,sg):
    n,m=260,70;v=[]
    for j in range(m):
        t=j/(m-1);z=3.1-t*5.1;gather=1-.52*math.exp(-((t-.62)/.20)**2)
        for i in range(n):
            u=i/(n-1);x=(x0 if sg>0 else x1)+sg*u*(x1-x0)*gather;v.append((x,.55+.11*math.sin(u*46+.8*math.sin(t*4))+.05*math.sin(u*97+t*3),z))
    f=[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(m-1) for i in range(n-1)];mesh('curtain',v,f,vel.m)
    zt=3.1-.62*5.1;tube('tie',[(x0-.1+u*((x1-x0)*.50+.12) if sg>0 else x1+.1-u*((x1-x0)*.50+.12),.36-.06*math.sin(u*3.1),zt-.10*math.sin(u*3.1)) for u in np.linspace(0,1,20)],.05,M['brass'])
n0=set(s.objects);curtain(X0-.35,X0+1.25,1);curtain(X1-1.25,X1+.35,-1)
FORE=[o for o in s.objects if o not in n0]
BACK=[o for o in s.objects if o not in FRAME and o not in CAP and o not in FORE]
SING=[]
def mourner_(*a):
    k=set(s.objects);mourner(*a);SING.append([o for o in s.objects if o not in k])
mourner_(0,(CX,1.10,.72),1.42,.0,.0,.04,0);mourner_(1,(CX-1.72,1.75,.55),1.22,.24,.06,.05,1);mourner_(2,(CX+1.72,1.75,.50),1.22,-.26,-.05,.03,2);mourner_(3,(CX-.98,2.75,1.02),1.12,.12,-.04,.02,3);mourner_(4,(CX+1.02,2.75,1.0),1.12,-.14,.05,.02,4);mourner_(5,(CX+.05,3.30,2.18),.96,.0,.03,.03,5)
# candles at their feet
k0=set(s.objects)
wax=Mat('wax').set(Roughness=.5,Subsurface_Weight=.8,Subsurface_Scale=.12);wax.p.inputs['Base Color'].default_value=(.86,.62,.36,1);wax.p.inputs['Emission Color'].default_value=(1,.50,.18,1);wax.set(Emission_Strength=.16)
def candle(x,y,h,r):
    z=Z0-.27;n=40;v=[]
    for j in range(24):
        t=j/23
        for i in range(n):a=2*math.pi*i/n;q=r*(1+.10*max(0,math.sin(a*5+x*9))*max(0,math.sin(t*2.6+a*2))+(.08 if t>.92 else 0));v.append((x+q*math.cos(a),y+q*math.sin(a),z+t*h))
    v.append((x,y,z+h-.03));f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(23) for i in range(n)];mesh('candle',v,f,wax.m);top=[(23*n+i,23*n+(i+1)%n,24*n) for i in range(n)];mesh('ctop',v,top,wax.m)
    zt=z+h;tube('wick',[(x,y,zt-.03),(x+.01,y,zt+.05)],.008,jet);fl=[];K=[(0,.0),(.10,.030),(.28,.045),(.5,.038),(.75,.020),(1,.001)]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=12,location=(x,y,zt+.13));o=bpy.context.object
    for q in o.data.vertices:
        t=q.co.z;w=(1-.75*max(0,t))*.036;q.co=(q.co.x*w,q.co.y*w,t*.115)
    o.data.materials.append(amber);o.data.shade_smooth();o.visible_diffuse=False;point((x,y-.02,zt+.16),8.5,(1,.46,.15),.05)
for x,y,h in((X0+1.55,.42,.52),(X0+1.86,.55,.34),(X1-1.52,.42,.44),(X1-1.86,.56,.62),(CX-.62,.40,.24),(CX+.70,.42,.30)):candle(x,y,h,.10)
FORE+=[o for o in s.objects if o not in k0 and o.type!='LIGHT']
# drifting smoke on thin cards
def smoke(y,z,w,h,col,strength,scale,seed,low):
    m=Mat('smoke');n=m.noise(scale,7,.62,(1,1,1.5),'Object',2.2);tc=m.add('TexCoord');sp=m.add('SeparateXYZ');m.link(tc.outputs['Generated'],sp.inputs[0]);n2=m.n[n.node.name].inputs['Vector'].links[0].from_node;n2.inputs['Location'].default_value=(seed,seed*2,0)
    a=m.ramp(n,(.46,(0,0,0)),(.80,(1,1,1)));g=m.ramp(sp.outputs[2],(0,(1,1,1)),(low,(.0,)*3));e=m.ramp(sp.outputs[0],(0,(0,0,0)),(.12,(1,1,1)),(.88,(1,1,1)),(1,(0,0,0)))
    q=m.add('Math',operation='MULTIPLY');m.link(a,q.inputs[0]);m.link(g,q.inputs[1]);q2=m.add('Math',operation='MULTIPLY');m.link(q.outputs[0],q2.inputs[0]);m.link(e,q2.inputs[1]);k=m.add('Math',operation='MULTIPLY');k.inputs[1].default_value=strength;m.link(q2.outputs[0],k.inputs[0])
    d=m.add('BsdfTranslucent');d.inputs[0].default_value=(*col,1);em=m.add('Emission');em.inputs[0].default_value=(*col,1);em.inputs[1].default_value=.10;ad=m.add('AddShader');m.link(d.outputs[0],ad.inputs[0]);m.link(em.outputs[0],ad.inputs[1]);t=m.add('BsdfTransparent');x=m.add('MixShader');m.link(k.outputs[0],x.inputs[0]);m.link(t.outputs[0],x.inputs[1]);m.link(ad.outputs[0],x.inputs[2]);m.link(x.outputs[0],m.o.inputs[0])
    o=box('smoke',(CX,y,z),(w,.002,h),m.m,0);o.visible_shadow=False;return o
BACK.append(smoke(3.2,.6,9,5,(.35,.62,.56),.75,.8,3,1.));BACK.append(smoke(2.25,-.2,9,3.6,(.42,.72,.66),.60,.9,11,1.));FORE.append(smoke(.62,-.95,8.4,1.9,(.60,.80,.74),.95,1.0,27,.95))
# the old glass: a faint skin of reflections, dirtier at the rim
gl=Mat('glass');lw=gl.add('LayerWeight');lw.inputs[0].default_value=.12;gs=gl.add('BsdfGlossy') if hasattr(bpy.types,'ShaderNodeBsdfGlossy') else gl.add('BsdfAnisotropic');gs.inputs['Roughness'].default_value=.05;bp=gl.add('Bump');bp.inputs['Strength'].default_value=.10;gl.link(gl.noise(.8,3,.5,(1,1,.4)),bp.inputs['Height']);gl.link(bp.outputs[0],gs.inputs['Normal'])
tp=gl.add('BsdfTransparent');mx=gl.add('MixShader');mx.inputs[0].default_value=.055;gl.link(tp.outputs[0],mx.inputs[1]);gl.link(gs.outputs[0],mx.inputs[2]);gl.link(mx.outputs[0],gl.o.inputs[0]);g=box('glass',(CX,.10,(Z0+Z1)/2),(X1-X0+.3,.004,Z1-Z0+.3),gl.m,0);g.visible_shadow=False;FRAME.append(g)
# ---------- light: a lamp in the room, cold spirit light within
area('room',(-7,-9,7),(-1,0,0),3.2,1250,(1,.70,.42));area('room2',(9,-10,2.5),(4,0,0),2.5,360,(1,.60,.34));area('sheen',(2,-7,8.5),(0,0,1),7,260,(.55,.80,1),1.2)
area('spirit',(CX,3.3,2.9),(CX,1.4,.2),5.5,95,(.30,1,.82),1.0);area('low',(CX,.35,Z0-.15),(CX,1.6,1.0),5.5,7,(.32,1,.80),.4);area('sideL',(X0+.4,.45,2.3),(CX,1.6,.6),.7,92,(1,.66,.36));area('sideR',(X1-.3,1.0,1.9),(CX,1.9,.4),.7,46,(.30,.95,.85));
camera((0,-34,.09),(0,0,.09),90,W,H);s.camera.data.sensor_width=36;s.camera.data.lens=36*34/13.72
s.view_settings.exposure=.12
# ---------- the layers, all through the same camera so they line up
s.render.film_transparent=True;s.render.image_settings.color_mode='RGBA'
groups=dict(frame=FRAME,back=BACK,fore=FORE,cap=CAP,**{f's{i}':o for i,o in enumerate(SING)})
K=W/13.72
def px(x,y,z):f=34/(34+y);return W/2+x*K*f,H/2-(z-.09)*K*f
def layer(show,name,box=None,samples=S,alone=False):
    if ONLY and name.split('_')[0] not in ONLY:return
    for g,os in groups.items():
        for o in os:
            o.visible_camera=g==show
            if g=='cap':o.hide_render=show!='cap'
            if g.startswith('s') and g[1:].isdigit():o.hide_render=g!=show or o.get('off',False)
    s.render.use_border=bool(box);s.render.use_crop_to_border=bool(box)
    if box:x0,y0,x1,y1=[int(v) for v in box];s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=x0/W,x1/W,1-y1/H,1-y0/H
    shoot(f'{OUT}/{name}.png',samples);print('LAYER',name,box,flush=True)
import json;win=(px(X0-.1,0,0)[0],px(0,0,Z1+.12)[1],px(X1+.1,0,0)[0],px(0,0,Z0-.12)[1]);meta={'win':[int(v) for v in win],'s':[],'flames':[[round(v) for v in px(x,y,Z0-.27+h+.14)] for x,y,h in((X0+1.55,.42,.52),(X0+1.86,.55,.34),(X1-1.52,.42,.44),(X1-1.86,.56,.62),(CX-.62,.40,.24),(CX+.70,.42,.30))],'eyes':[[round(v) for v in px(CX+sg*.6*cx,-.33,2.70+.6*cz)] for sg in(-1,1) for cx,cz in((.92,.42),(.55,-.36))]}
def pose(i,p):
    for k,o in faces[i].items():o['off']=k!=p
for i in range(6):pose(i,'rest')
layer('back','back',win);layer('fore','fore',win);layer('cap','cap',(px(PC+.80,0,0)[0],px(0,0,-1.90)[1],px(PC+1.10,0,0)[0],px(0,0,-2.34)[1]))
for i in range(6):
    r=next(o for o in SING[i] if o.type=='EMPTY');(x,y,z),k=r.location,r.scale[0]
    a=px(x-1.02*k,y,z+.70*k);b=px(x+1.02*k,y,z-2.0*k);full=[int(max(win[0],a[0])),int(a[1]),int(min(win[2],b[0])),int(min(win[3],b[1]))]
    c=px(x-.34*k,y,z+.20*k);d=px(x+.34*k,y,z-.66*k);face=[int(c[0]),int(c[1]),int(d[0]),int(d[1])];meta['s'].append({'full':full,'face':face})
    pose(i,'rest');layer(f's{i}',f's{i}',full)
    for p in('ooh','half','aah','eee'):pose(i,p);layer(f's{i}',f's{i}_{p}',face)
json.dump(meta,open(f'{OUT}/meta.json','w'))
layer('frame','frame')
