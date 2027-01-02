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
gold=mat('Champagne',(.72,.57,.38),.64,.4)
ink=mat('Black phenolic',(.018,.016,.014),.23,.32)
iv=mat('Backlit parchment',(.94,.72,.41))
def emit(m,c,s):
 p=m.node_tree.nodes['Principled BSDF'];p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=s
emit(iv,(1,.54,.16),.6)
tube=mat('Cathode',(.22,.03,.001));emit(tube,(1,.17,.005),1.2)
box(0,0,-.42,12,6,.7,black,.06)
box(0,0,-.1,11.1,5.97,.2,gold,.05)
for sign in [-1,1]:
 box(sign*5.78,0,-.18,.44,6,.56,wood,.055)
 for y in [-2.72,2.72,0.46]:
  x=sign*5.26;cyl(x,y,.021,.095,.045,ink);cyl(x,y,.048,.078,.045,steel,.016)
  box(x,y,.072,.12,.016,.004,black,.002,y*sign)
 x=sign*3.18;y=1.67
 box(x,y,.09,3.32,1.92,.27,ink,.125)
 box(x,y,.21,3.06,1.67,.06,al,.028)
 box(x,y,.244,3,1.61,.044,black,.018)
 box(x,y+.065,.269,2.84,1.33,.014,iv,.006)
 for side in [-1,1]:
  cyl(x+side*1.32,y-.69,.274,.045,.02,al)
  box(x+side*1.32,y-.69,.286,.071,.009,.005,black)
 for i in range(6):
  x=sign*(4.42+i*.115)
  box(x,-.83,.011,.074,1.06,.024,black,.012)
  box(x,-.83,.026,.024,.48-.09*abs(2-i),.006,tube,.003)
for x in [-3,0,3]:
 y=-.78
 for z,r,h,m in [(.05,.775,.1,black),(.104,.738,.04,brass),(.22,.692,.22,ink),(.36,.612,.23,black),(.48,.54,.036,ink),(.50,.423,.02,al),(.52,.395,.044,ink)]:
  cyl(x,y,z,r,h,m,.012)
 for i in range(40):
  a=i*pi/20;cyl(x+.59*sin(a),y+.59*cos(a),.345,.044,.24,ink,.014,12)
 for j in range(6):cyl(x,y,.545+j*.002,.37-.014*j,.002,black,.0005)
for x in [-3.3,-1.1,1.1,3.3]:
 y=-2.38
 cyl(x,y,.03,.216,.06,black);cyl(x,y,.081,.195,.08,al,.012,6);cyl(x,y,.125,.135,.03,steel);cyl(x,y,.143,.11,.015,black)
for x,y in [(0,1.09),(4.75,-2.38)]:
 cyl(x,y,.03,.132,.08,ink);cyl(x,y,.076,.107,.035,brass);cyl(x,y,.1,.084,.05,red,.023)
box(-4.65,-2.39,.015,1.03,.43,.04,ink,.02)
for x in [-5.09,-4.21]:cyl(x,-2.39,.05,.034,.03,al)
b.ops.object.camera_add(location=(0,0,14));scene.camera=b.context.object;scene.camera.data.type='ORTHO';scene.camera.data.ortho_scale=12
for pos,power,size,col in [((-4,5,7),650,5,(1,.91,.79)),((4,2,6),360,4,(.9,.95,1)),((-2,-5,4),160,3,(1,.76,.54))]:
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;o.data.energy=power;o.data.size=size;o.data.color=col;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
scene.world=b.data.worlds.new('Room');scene.world.color=(.44,.42,.38)
scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True
scene.render.resolution_x=2160;scene.render.resolution_y=1080;scene.render.resolution_percentage=100
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=95
scene.render.filepath=os.path.abspath('media/blood-machine.webp')
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('../The Blood Machine.blend'))
b.ops.render.render(write_still=True)
