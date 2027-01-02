"""Blender 5.2 - run from the repository root with blender -b -t 6 -P splice/bench.py"""
import bpy as b, math, os, sys
from math import sin,cos,pi
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
def mat(name,color,metal=0,rough=.45):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*color,1)
 p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 return m
wood=mat('Oiled walnut',(.29,.09,.03))
nt=wood.node_tree
def node(name,x,y):
 n=nt.nodes.new('ShaderNode'+name);n.location=(x,y);return n
def link(a,i,c,j):nt.links.new(a.outputs[i],c.inputs[j])
tex=node('TexCoord',-1120,300);m=node('Mapping',-930,300);m.inputs['Scale'].default_value=(3,30,8);link(tex,'Generated',m,0)
n=node('TexNoise',-710,300);n.inputs['Scale'].default_value=4;n.inputs['Detail'].default_value=6;n.inputs['Distortion'].default_value=.45;link(m,0,n,0)
r=node('ValToRGB',-450,300);r.color_ramp.elements[0].position=.25;r.color_ramp.elements[0].color=(.048,.012,.006,1)
r.color_ramp.elements[1].position=.76;r.color_ramp.elements[1].color=(.4,.177,.065,1)
r.color_ramp.elements.new(.5).color=(.185,.058,.021,1)
link(n,0,r,0);link(r,0,nt.nodes['Principled BSDF'],0)
bump=node('Bump',-420,-100);bump.inputs['Strength'].default_value=.27;bump.inputs['Distance'].default_value=.014
link(n,0,bump,'Height');link(bump,0,nt.nodes['Principled BSDF'],'Normal')
al=mat('Brushed aluminum',(.63,.64,.59),.84,.31);steel=mat('Honed edge',(.88,.9,.92),.96,.15)
black=mat('Rubber',(.011,.012,.012));oxide=mat('Ferric oxide',(.054,.018,.011),.23,.35)
brass=mat('Brass',(.68,.36,.115),.8,.3);cream=mat('Ivory',(.88,.74,.47));paper=mat('Masking tape',(.83,.65,.34))
red=mat('Lacquer',(.65,.045,.014),.25,.22);teal=mat('Enamel',(.015,.36,.32),.32,.2);yellow=mat('Pencil',(.93,.42,.016),.2,.35)
def finish(o,material,bev=0):
 o.data.materials.append(material)
 if bev:
  mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=bev;mod.segments=3;mod.harden_normals=True
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def box(x,y,z,w,d,h,material,bev=0,a=0):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=b.context.object;o.dimensions=(w,d,h);b.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler.z=a
 return finish(o,material,bev)
def cyl(x,y,z,r,h,material,bev=.005,num=96):
 b.ops.mesh.primitive_cylinder_add(vertices=num,radius=r,depth=h,location=(x,y,z));return finish(b.context.object,material,bev)
def ring(x,y,z,r,ir,h,material):
 verts=[];faces=[];N=128
 for i in range(N):
  a=i*2*pi/N
  for rad,v in [(r,-1),(r,1),(ir,1),(ir,-1)]:verts.append((x+rad*cos(a),y+rad*sin(a),z+v*h/2))
  for j in range(4):
   k=(j+1)%4;faces.append((i*4+j,((i+1)%N)*4+j,((i+1)%N)*4+k,i*4+k))
 mesh=b.data.meshes.new('ring');mesh.from_pydata(verts,[],faces);o=b.data.objects.new('ring',mesh);scene.collection.objects.link(o);return finish(o,material,.004)
def pt(x,y):
 v=(.5-y)/1.6;scale=math.sqrt(200)/(1-v)
 return (x-.5)*scale,v*scale*math.sqrt(2)
def cord(points,r,material):
 c=b.data.curves.new('cord','CURVE');c.dimensions='3D';c.resolution_u=24;c.bevel_depth=r;c.bevel_resolution=4
 s=c.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for p,co in zip(s.bezier_points,points):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=b.data.objects.new('cord',c);scene.collection.objects.link(o);finish(o,material)
box(0,0,-.25,24,24,.5,wood,.07)
for y in [-5.7,-3.35,-.3,2.7,4.78]:box(0,y,.0001,23,.013,.001,oxide)
def reel(u,v,R):
 x,y=pt(u,v)
 cyl(x,y,.06,R,.11,al);cyl(x,y,.26,R*.93,.3,oxide)
 for i in range(21):ring(x,y,.412,R*(.45+.021*i),R*(.449+.021*i),.002,black)
 ring(x,y,.46,R,R*.865,.085,al);ring(x,y,.507,R*.98,R*.975,.005,steel)
 for j in range(3):
  a=j*pi*2/3+.2;box(x+.59*R*cos(a),y+.59*R*sin(a),.456,.64*R,.28*R,.082,al,.024,a)
  cyl(x+.32*R*cos(a),y+.32*R*sin(a),.508,.05,.012,black)
  cyl(x+.32*R*cos(a),y+.32*R*sin(a),.52,.04,.015,steel)
 cyl(x,y,.45,.415*R,.102,al);ring(x,y,.51,.26*R,.095*R,.03,black);ring(x,y,.526,.235*R,.114*R,.01,brass)
reel(.095,.108,1.48);reel(.916,.11,1.36)
# spare patch leads and the edge of a vintage test deck
box(0,5.88,.42,8.5,2.5,.8,black,.12);box(0,4.56,.43,8.35,.16,.76,al,.035)
for i in range(16):
 o=cyl(-3.7+i*.49,4.39,.44,.14,.25,black);o.rotation_euler.x=pi/2
 o=cyl(-3.7+i*.49,4.25,.44,.11,.055,red if i in (2,8,11) else al);o.rotation_euler.x=pi/2
for i,col in enumerate([black,red]):
 cord([(-3.7+(2+i)*.49,4.22,.44),(-2.6+i*.45,3.86+i*.18,.17),(-.8,3.44+i*.35,.085),(1,3.87+i*.2,.08),(2.74+i*.44,3.74+i*.24,.14),(-3.7+(13+i)*.49,4.22,.44)],.06,col)
# tools laid across the front edge
def local(u,v,a):
 x,y=pt(u,v)
 def loc(dx,dy=0):return (x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a))
 def block(dx,dy,z,w,d,h,m,bev=.01,angle=0):return box(*loc(dx,dy),z,w,d,h,m,bev,a+angle)
 def rod(start,end,r1,r2,z,m,num=48):
  b.ops.mesh.primitive_cone_add(vertices=num,radius1=r1,radius2=r2,depth=end-start,location=(*loc((start+end)/2),z))
  o=b.context.object;o.rotation_euler=(0,pi/2,a);finish(o,m,.004)
 return loc,block,rod
# precision tweezers
loc,bar,rod=local(.088,.869,.43)
for s in [-1,1]:
 bar(-.12,s*.078,.071,1.22,.096,.118,al,.021,s*.12)
 bar(.595,s*.13,.066,.33,.053,.098,steel,.012,-s*.22)
 for i in range(9):bar(-.44+i*.038,s*(.078+(-.44+i*.038)*.12),.132,.013,.086,.006,black,.001,s*.12)
bar(-.67,0,.074,.18,.125,.121,al,.023)
# safety razor
loc,bar,rod=local(.212,.871,-.27)
blade=bar(0,0,.04,1.15,.75,.053,al,0)
for dx in [-.58,-.23,0,.23,.58]:
 cut=cyl(*loc(dx,0),.04,.115 if abs(dx)>.3 else .076,.23,black,0,32)
 mod=blade.modifiers.new('Keyway','BOOLEAN');mod.object=cut;mod.operation='DIFFERENCE'
 b.context.view_layer.objects.active=blade;b.ops.object.modifier_apply(modifier=mod.name);b.data.objects.remove(cut,do_unlink=True)
cut=bar(0,0,.04,.64,.07,.2,black,0);mod=blade.modifiers.new('Slot','BOOLEAN');mod.object=cut;mod.operation='DIFFERENCE'
b.context.view_layer.objects.active=blade;b.ops.object.modifier_apply(modifier=mod.name);b.data.objects.remove(cut,do_unlink=True)
for s in [-1,1]:
 bar(0,.35*s,.07,1.15,.059,.012,steel,.002)
 bar(0,.29*s,.069,1.14,.01,.006,black,.001)
# splicing tape
loc,bar,rod=local(.329,.884,.24)
ring(*loc(0),.167,.487,.278,.33,paper);ring(*loc(0),.167,.28,.243,.33,red)
for i in range(7):ring(*loc(0),.333,.312+i*.025,.31+i*.025,.002,cream)
bar(.426,-.42,.018,.59,.26,.016,paper,.003)
# painter's brush
loc,bar,rod=local(.452,.87,-.49)
rod(-.92,.24,.039,.103,.113,teal);rod(.24,.55,.107,.122,.115,brass)
for i in [.27,.32,.5]:rod(i,i+.018,.12,.12,.115,steel)
rod(.55,.91,.117,.004,.115,oxide)
for i in range(22):
 dy=(i-11)*.009
 cord([(*loc(.55,dy),.12+.11*cos(dy*12)),(*loc(.73,dy*.78),.13+.057*cos(dy*12)),(*loc(.916,dy*.06),.121)],.005,brass if i%4==0 else oxide)
# grease pencil
loc,bar,rod=local(.582,.868,.42)
rod(-.85,.57,.087,.087,.087,yellow,6);rod(.57,.83,.087,.018,.087,paper);rod(.78,.87,.033,.001,.087,black)
rod(-.88,-.69,.09,.09,.09,al);rod(-.98,-.88,.078,.078,.09,red)
for i in range(4):rod(-.85+i*.035,-.84+i*.035,.093,.093,.09,steel)
# camera and softboxes
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(0,-10,10));scene.camera=b.context.object;scene.camera.data.lens=36;aim(scene.camera,(0,0,0))
for pos,target,power,size,color in [((-6,-5,7),(0,-4,0),1200,4,(1,.77,.53)),((5,4,6),(1,1,0),1150,4,(1,.82,.64)),((-2,5,4),(0,-4,0),850,5,(.72,.87,1)),((6,-7,4),(0,-5,0),370,3,(1,.86,.68))]:
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;o.data.energy=power;o.data.size=size;o.data.color=color;aim(o,target)
scene.world=b.data.worlds.new('Studio');scene.world.color=(.28,.27,.27)
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=2240;scene.render.resolution_y=1400;scene.render.resolution_percentage=100
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=94
scene.render.filepath=os.path.abspath('media/splice-walnut.webp')
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('../Splice Table.blend'))
b.ops.render.render(write_still=True)
