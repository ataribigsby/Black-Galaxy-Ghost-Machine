import pathlib,bpy,math,random,numpy as np
from mathutils import Vector
D=bpy.data;HERE=pathlib.Path(__file__).parent.resolve()
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU'
    s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=10;s.cycles.transparent_max_bounces=24;s.cycles.caustics_reflective=s.cycles.caustics_refractive=False;s.cycles.sample_clamp_indirect=4
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    w=D.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.012,.016,.02,1);return s
def obj(name,data,parent=None):
    o=D.objects.new(name,data);bpy.context.scene.collection.objects.link(o)
    if parent:o.parent=parent
    return o
def mesh(name,v,f,mat=None,parent=None,smooth=True):
    m=D.meshes.new(name);v=np.asarray(v,'f4');f=np.asarray(f,'i4');n=f.shape[1]
    m.vertices.add(len(v));m.vertices.foreach_set('co',v.ravel());m.loops.add(f.size);m.loops.foreach_set('vertex_index',f.ravel());m.polygons.add(len(f));m.polygons.foreach_set('loop_start',np.arange(0,f.size,n,dtype='i4'))
    m.update(calc_edges=True);m.validate()
    if smooth:m.shade_smooth()
    if mat:m.materials.append(mat)
    return obj(name,m,parent)
class Mat:
    def __init__(s,name):
        s.m=D.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.n=s.t.nodes;s.p=next(n for n in s.n if n.type=='BSDF_PRINCIPLED');s.o=next(n for n in s.n if n.type=='OUTPUT_MATERIAL')
    def add(s,t,**k):
        x=s.n.new('ShaderNode'+t)
        for a,b in k.items():setattr(x,a,b)
        return x
    def link(s,a,b):s.t.links.new(a,b)
    def set(s,**k):
        for a,b in k.items():s.p.inputs[a.replace('_',' ')].default_value=b
        return s
    def noise(s,scale=5,detail=6,rough=.6,stretch=(1,1,1),space='Object',dist=0):
        c=s.add('TexCoord');m=s.add('Mapping');m.inputs['Scale'].default_value=stretch;s.link(c.outputs[space],m.inputs[0]);n=s.add('TexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;n.inputs['Distortion'].default_value=dist;s.link(m.outputs[0],n.inputs['Vector']);return n.outputs[0]
    def ramp(s,src,*stops):
        r=s.add('ValToRGB');e=r.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for x,(p,c) in zip(e,stops):x.position=p;x.color=(*c,1) if len(c)==3 else c
        s.link(src,r.inputs[0]);return r.outputs[0]
    def bump(s,src,strength=.2,dist=.02):
        b=s.add('Bump');b.inputs['Strength'].default_value=strength;b.inputs['Distance'].default_value=dist;s.link(src,b.inputs['Height']);s.link(b.outputs[0],s.p.inputs['Normal']);return b
def area(name,loc,target,size,power,color,sy=None):
    l=D.lights.new(name,'AREA');l.energy=power;l.color=color;l.size=size
    if sy:l.shape='RECTANGLE';l.size_y=sy
    o=obj(name,l);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def point(loc,power,color,r=.05):
    l=D.lights.new('p','POINT');l.energy=power;l.color=color;l.shadow_soft_size=r;o=obj('p',l);o.location=loc;return o
faces={}
_m={}
def mats():
    if _m:return _m
    s=Mat('skin');s.set(Roughness=.52,Subsurface_Weight=.35,Subsurface_Scale=.05);s.p.inputs['Subsurface Radius'].default_value=(.6,.9,1.)
    a=s.noise(9,8,.7);c=s.ramp(a,(.3,(.50,.60,.58)),(.62,(.80,.86,.82)));tn=s.add('Attribute');tn.attribute_name='tone';mu=s.add('MixRGB');mu.blend_type='MULTIPLY';mu.inputs[0].default_value=1;s.link(c,mu.inputs[1]);s.link(tn.outputs['Fac'],mu.inputs[2]);s.link(mu.outputs[0],s.p.inputs['Base Color']);sw=s.add('Math',operation='MULTIPLY');sw.inputs[1].default_value=.3;s.link(tn.outputs['Fac'],sw.inputs[0]);s.link(sw.outputs[0],s.p.inputs['Subsurface Weight']);em=s.add('Math',operation='MULTIPLY');em.inputs[1].default_value=.035;s.link(tn.outputs['Fac'],em.inputs[0]);s.link(em.outputs[0],s.p.inputs['Emission Strength'])
    s.p.inputs['Emission Color'].default_value=(.35,1,.82,1);s.bump(s.noise(60,5),.08,.004);_m['skin']=s.m
    h=Mat('hair').set(Roughness=.42);h.p.inputs['Base Color'].default_value=(.020,.017,.016,1);_m['hair']=h.m
    b=Mat('dress').set(Roughness=.85,Sheen_Weight=.7);b.p.inputs['Base Color'].default_value=(.010,.012,.014,1);_m['dress']=b.m
    # veil: fine net, more solid seen edge-on, with lace threads drawn in
    v=Mat('veil');im=v.add('TexImage');im.image=D.images.load(str(HERE/'lace.png'));uv=v.add('UVMap');v.link(uv.outputs[0],im.inputs[0])
    lw=v.add('LayerWeight');lw.inputs[0].default_value=.30;r=v.add('MapRange');r.inputs[3].default_value=.10;r.inputs[4].default_value=.40;v.link(lw.outputs['Facing'],r.inputs[0])
    k=v.add('Math',operation='MULTIPLY');k.inputs[1].default_value=.66;v.link(im.outputs[0],k.inputs[0]);ad=v.add('Math',operation='MAXIMUM');v.link(r.outputs[0],ad.inputs[0]);v.link(k.outputs[0],ad.inputs[1]);v.link(ad.outputs[0],v.p.inputs['Alpha'])
    v.set(Roughness=.8,Sheen_Weight=.4,Transmission_Weight=0);v.p.inputs['Base Color'].default_value=(.62,.74,.72,1)
    tr=v.add('BsdfTranslucent');tr.inputs[0].default_value=(.55,.75,.72,1);tp=v.add('BsdfTransparent');mx=v.add('MixShader');v.link(ad.outputs[0],mx.inputs[0]);v.link(tp.outputs[0],mx.inputs[1])
    mm=v.add('MixShader');mm.inputs[0].default_value=.45;v.p.inputs['Alpha'].default_value=1
    for l in list(v.p.inputs['Alpha'].links):v.t.links.remove(l)
    v.link(v.p.outputs[0],mm.inputs[1]);v.link(tr.outputs[0],mm.inputs[2]);v.link(mm.outputs[0],mx.inputs[2]);v.link(mx.outputs[0],v.o.inputs[0]);_m['veil']=v.m
    br=Mat('brass').set(Metallic=1.);n=br.noise(5,9,.68);c=br.ramp(n,(.30,(.035,.045,.03)),(.45,(.17,.095,.03)),(.62,(.62,.38,.13)),(.8,(.86,.60,.26)));br.link(c,br.p.inputs['Base Color']);q=br.ramp(n,(.35,(.62,)*3),(.65,(.24,)*3));br.link(q,br.p.inputs['Roughness']);br.bump(br.noise(24,8,.7),.22,.012);_m['brass']=br.m
    iv=Mat('ivory').set(Roughness=.35,Subsurface_Weight=.2,Subsurface_Scale=.03);iv.p.inputs['Base Color'].default_value=(.74,.66,.50,1);_m['ivory']=iv.m
    return _m
def tube(name,pts,r,mat,parent=None,closed=False,radii=None,res=6):
    c=D.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res;c.use_fill_caps=True;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):s.points[i].co=(*p,1);s.points[i].radius=1 if radii is None else radii[i]
    s.use_cyclic_u=closed;s.use_smooth=True;c.materials.append(mat);return obj(name,c,parent)
def mourner(i,loc,scale=1.,yaw=0,tilt=0,nod=0,seed=0):
    M=mats();root=obj(f'mourner{i}',None);root.location=loc;root.scale=(scale,)*3;root.rotation_euler=(nod,tilt,yaw);rng=np.random.default_rng(seed+11);flip=np.array((-1,-1,1),'f4')
    faces[i]={}
    for part,m in[(f'm{i}_{p}','skin') for p in('rest','ooh','half','aah','eee')]+[('hair','hair')]:
        z=np.load(str(HERE/f'{part}.npz'));o=mesh(part,z['v']*flip,z['f'],M[m],root);at=o.data.attributes.new('tone','FLOAT','POINT');at.data.foreach_set('value',z['c'])
        if m=='skin':faces[i][part.split('_')[1]]=o;o.hide_render=not part.endswith('rest')
    # bodice and high collar
    T,Z=np.meshgrid(np.linspace(0,2*math.pi,121)[:-1],np.linspace(0,1,60),indexing='xy');prof=np.interp(Z,(0,.10,.13,.26,.42,.6,1),(.182,.178,.19,.24,.52,.70,.72));dep=np.interp(Z,(0,.1,.26,.42,.6,1),(.19,.19,.24,.33,.38,.38))
    z=-.60-Z*1.5;x=prof*np.cos(T);y=dep*np.sin(T)+.075-.02*Z;rib=1+.012*np.cos(T*40)*(Z<.12);v=np.stack((x*rib,y*rib,z),-1).reshape(-1,3);n=120;I=np.arange(59*n).reshape(59,n);f=np.stack((I,np.roll(I,-1,1),np.roll(I,-1,1)+n,I+n),-1).reshape(-1,4);mesh('bodice',v,f,M['dress'],root)
    ring=[(.186*math.cos(a),.195*math.sin(a)+.075,-.595+.012*math.cos(a*22)) for a in np.linspace(0,2*math.pi,180,endpoint=False)];tube('ruff',ring,.012,M['ivory'],root,True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16);c=bpy.context.object;c.parent=root;c.location=(0,-.150,-.705);c.scale=(.042,.02,.054);c.data.materials.append(M['ivory']);c.data.shade_smooth()
    tube('cameo',[(.05*math.cos(a),-.150,-.705+.063*math.sin(a)) for a in np.linspace(0,2*math.pi,40,endpoint=False)],.010,M['brass'],root,True)
    # the veil: a falling cloth, folds opening as it drops
    nt,nz=420,230;t=np.linspace(0,2*math.pi,nt+1);s=np.linspace(0,1,nz);TT,SS=np.meshgrid(t,s)
    kn=(0,.04,.08,.13,.18,.24,.31,.40,.52,.68,.84,1);R=(0.001,.13,.245,.345,.41,.445,.455,.475,.56,.72,.86,.96);H=(.600,.590,.555,.485,.38,.23,.03,-.24,-.62,-1.08,-1.52,-1.98)
    from scipy.interpolate import PchipInterpolator as Pc
    r=Pc(kn,R)(SS);zz=Pc(kn,H)(SS);amp=np.clip((SS-.05)/.75,0,1)**.95
    ph=rng.uniform(0,6.28,5);wob=.35*np.sin(3*TT+ph[0])+.25*np.sin(5*TT+ph[1]);fold=.55*np.sin(17*(TT+.10*wob)+ph[2]+.9*np.sin(SS*3+ph[3]))+.30*np.sin(29*(TT+.06*wob)+ph[4]-SS*2)+.25*np.sin(8*TT+ph[1])
    front=np.exp(-((np.angle(np.exp(1j*(TT+math.pi/2))))/.55)**2);calm=1-.86*front*np.clip(1.45-SS*1.6,0,1)
    r=r*(1+.012*np.sin(TT*4+ph[0])*np.sin(SS*9))+fold*amp*.088*calm;x=r*np.cos(TT);y=r*np.sin(TT)*np.interp(SS,(0,.15,.35,.6,1),(1.18,1.21,1.24,1.05,.75))+.03;v=np.stack((x,y,zz),-1).reshape(-1,3)
    w=nt+1;I=np.arange((nz-1)*w).reshape(nz-1,w)[:,:-1];f=np.stack((I+w,I+w+1,I+1,I),-1).reshape(-1,4);o=mesh('veil',v,f,M['veil'],root);u=o.data.uv_layers.new(name='UVMap');uvv=np.stack((TT/(2*math.pi)*2.0+.23*seed,1-np.clip(SS,0,1)),-1).reshape(-1,2);u.data.foreach_set('uv',uvv[f.ravel()].astype('f4').ravel())
    # a jet and brass circlet holding the veil
    p=[(.392*math.cos(a),.500*math.sin(a)+.03,.375+.06*math.sin(a)) for a in np.linspace(0,2*math.pi,120,endpoint=False)];tube('circlet',p,.011,M['brass'],root,True)
    for k in range(-5,6):
        a=-math.pi/2+k*.135;bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.028 if k%2==0 else .017);b=bpy.context.object;b.parent=root;b.location=(.400*math.cos(a),.510*math.sin(a)+.03,.375+.06*math.sin(a));b.data.materials.append(M['ivory' if k%2 else 'brass']);b.data.shade_smooth()
    return root
def camera(loc,target,lens,w,h):
    s=bpy.context.scene;c=D.cameras.new('c');c.lens=lens;o=obj('cam',c);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();s.camera=o;s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100;return o
def shoot(path,samples):
    s=bpy.context.scene;s.cycles.samples=samples;s.render.filepath=path;bpy.ops.render.render(write_still=True)
