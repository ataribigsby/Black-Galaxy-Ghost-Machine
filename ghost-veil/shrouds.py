import bpy,numpy as np,sys,time
sys.path.insert(0,'/home/claude/seance')
from sdf import *
# A gaunt figure for the sheet to fall over. Front is -Y, up is +Z.
def head(P,c,s=1,tilt=0,mouth=1):
    p=(P-np.array(c))/s
    ct,st=np.cos(tilt),np.sin(tilt); p=np.stack([p[...,0],p[...,1]*ct-p[...,2]*st,p[...,1]*st+p[...,2]*ct],-1)
    d=ell(p,(0,.015,.05),(.098,.122,.115))
    d=smin(d,ell(p,(0,-.035,-.075),(.062,.066,.085)),.05)
    d=smin(d,ell(p,(.058,-.07,-.012),(.03,.03,.018)),.03);d=smin(d,ell(p,(-.058,-.07,-.012),(.03,.03,.018)),.03)
    d=smin(d,cap(p,(-.05,-.1,.045),(.05,-.1,.045),.017),.022)
    d=smin(d,cap(p,(0,-.112,.03),(0,-.142,-.025),.009,.015),.014)
    for x in(-1,1): d=smax(d,-ell(p,(x*.041,-.122,.013),(.028,.045,.024)),.012)
    if mouth: d=smax(d,-ell(p,(0,-.115,-.092),(.022,.05,.034)),.012)
    return d*s
def hand(P,w,dirv,up,s=1):
    w=np.array(w,float);f=np.array(dirv,float);f/=np.linalg.norm(f);u=np.array(up,float);u-=f*(u@f);u/=np.linalg.norm(u);sd=np.cross(f,u)
    d=cap(P,w,w+f*.09*s,.032*s,.04*s)
    for i,(o,l) in enumerate([(-.036,.085),(-.012,.105),(.013,.1),(.036,.08)]):
        a=w+f*.1*s+sd*o*s; b=a+(f*l*.55+sd*o*.55-u*.008)*s; c=b+(f*l*.6+sd*o*.35-u*.045)*s
        d=smin(d,np.minimum(cap(P,a,b,.0125*s),cap(P,b,c,.0115*s,.009*s)),.012*s)
    a=w+f*.03*s-sd*.035*s;d=smin(d,cap(P,a,a+(f*.055-sd*.05-u*.02)*s,.014*s,.011*s),.015*s)
    return d
def figure(kind):
    def f(P):
        d=head(P,(0,-.02,1.72),1.12,.32 if kind=='mourner' else -.12)
        d=smin(d,cap(P,(0,.02,1.62),(0,.03,1.45),.05),.03)
        d=smin(d,cap(P,(-.17,.03,1.42),(.17,.03,1.42),.062),.08)
        d=smin(d,ell(P,(0,.03,1.22),(.16,.1,.27)),.08)
        if kind=='reacher':
            for x,e,w,dv in((-1,(-.4,-.12,1.36),(-.52,-.4,1.52),(-.2,-.9,.25)),(1,(.38,-.16,1.24),(.36,-.46,1.36),(-.1,-.95,.12))):
                d=smin(d,cap(P,(x*.19,.02,1.42),e,.045,.036),.04);d=smin(d,cap(P,e,w,.034,.026),.02)
                d=smin(d,hand(P,w,dv,(0,.2,1),1.12),.02)
        else:
            for x in(-1,1):
                e=(x*.27,-.05,1.14);w=(x*.07,-.27,1.2)
                d=smin(d,cap(P,(x*.19,.02,1.42),e,.045,.036),.04);d=smin(d,cap(P,e,w,.034,.028),.02)
            d=smin(d,ell(P,(0,-.29,1.23),(.05,.035,.07)),.03)
        return d
    return f
def mk(name,v,f):
    m=bpy.data.meshes.new(name);m.from_pydata(v.tolist(),[],f.tolist());m.update();o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);return o
def run(kind,N,R,frames):
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
    v,t=mesh(figure(kind),(-.8,-.8,.85),(.8,.35,2.05),.017)
    body=mk('figure',v,t);body.modifiers.new('c','COLLISION');body.collision.thickness_outer=.008;body.collision.cloth_friction=14
    # A disc of cloth, finer over the face
    g=np.linspace(-1,1,N);X,Y=np.meshgrid(g,g,indexing='ij')
    warp=lambda a:np.sign(a)*(.55*np.abs(a)+.45*np.abs(a)**2)
    X,Y=warp(X),warp(Y)
    # square -> disc
    x=X*np.sqrt(1-Y*Y/2);y=Y*np.sqrt(1-X*X/2)
    V=np.stack([x*R,y*R*1.0-.03,np.full_like(x,2.0)+.002*np.random.RandomState(4).randn(N,N)],-1).reshape(-1,3)
    i=np.arange(N*N).reshape(N,N);q=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
    c=mk('sheet',V,q);vg=c.vertex_groups.new(name='pin')
    md=c.modifiers.new('cloth','CLOTH');s=md.settings
    s.quality=7;s.mass=.12;s.air_damping=1.6;s.tension_stiffness=22;s.compression_stiffness=18;s.shear_stiffness=6;s.bending_stiffness=.02
    s.tension_damping=8;s.compression_damping=8;s.shear_damping=8;s.bending_damping=.3
    k=md.collision_settings;k.collision_quality=2;k.distance_min=.006;k.use_self_collision=True;k.self_distance_min=.006;k.self_friction=2
    md.point_cache.frame_start=1;md.point_cache.frame_end=400
    def field(ty,loc,rot,st,**kw):
        bpy.ops.object.effector_add(type=ty,location=loc,rotation=rot);o=bpy.context.object
        for a,b in kw.items(): setattr(o.field,a,b)
        o.field.strength=0
        o.field.keyframe_insert('strength',frame=95);o.field.strength=st;o.field.keyframe_insert('strength',frame=125);return o
    field('TURBULENCE',(0,0,1),(0,0,0),2.6,size=.7,flow=.6)
    field('WIND',(0,-3,.4),(-1.25,0,0),1.7,noise=1.2)
    field('VORTEX',(0,.1,0),(0,0,0),1.1,flow=.4)
    sc.frame_end=400;out=[];t0=time.time()
    for f in range(1,frames[-1]+1):
        sc.frame_set(f)
        if f in frames:
            e=c.evaluated_get(bpy.context.evaluated_depsgraph_get());a=np.empty(N*N*3,np.float32);e.data.vertices.foreach_get('co',a);out.append(a.reshape(-1,3))
        if f%15==0: print(kind,f,round(time.time()-t0,1),flush=True)
    out=np.array(out);print(kind,'done',round(time.time()-t0),out.min((0,1)),out.max((0,1)),flush=True)
    np.savez_compressed(f'/home/claude/seance/out/{kind}.npz',frames=out,N=N,R=R,body=v,bodyt=t)
kind=sys.argv[-1]
run(kind,150,2.0 if kind=='mourner' else 1.95,list(range(130,226,6)))
