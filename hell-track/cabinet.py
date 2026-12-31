"""Blender marquee and stereo speaker cabinet for the Hell Track effect."""
import bpy as b, math as m
from mathutils import Vector
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.world=b.data.worlds.new('Floor');s.world.color=(.18,.2,.29)
s.render.engine='CYCLES';s.cycles.samples=6;s.cycles.use_denoising=True;s.cycles.max_bounces=4
s.view_settings.look='AgX - Medium High Contrast'
def mat(h,metal=0,glow=0):
 c=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
 a=b.data.materials.new(h);a.use_nodes=True
 bs=a.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',c),('Roughness',.32),('Metallic',metal),('Emission Color',c),('Emission Strength',glow)]:bs.inputs[k].default_value=v
 return a
rub=mat('100e1c');dark=mat('211e35',.38);trim=mat('4c526a',.6);purple=mat('482683',.42);metal=mat('cbccd0',.9);blue=mat('00e6fc',.25,.6);lit=mat('56eafe',.15,2);pink=mat('ff0f69',.17,.3);red=mat('c60d40');amber=mat('ffae15',.25,.55);white=mat('ffefd6',.2,.35);orange=mat('ff5122',.15,.25)
def put(o,pos,a,be=0,r=0):
 o.location=pos;o.data.materials.append(a);o.rotation_euler.z=r
 if be:
  mod=o.modifiers.new('Edge','BEVEL');mod.width=be;mod.segments=4;mod.harden_normals=True;o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def box(x,y,z,w,h,d,a,be=.025,r=0):
 b.ops.mesh.primitive_cube_add(size=1)
 o=b.context.object
 for v in o.data.vertices:v.co=(v.co.x*w,v.co.y*h,v.co.z*d)
 return put(o,(x,y,z),a,be,r)
def disc(x,y,z,r,h,a,be=.01):
 b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h);put(b.context.object,(x,y,z),a,be)
font=b.data.fonts.load('/System/Library/Fonts/Supplemental/Arial Black.ttf')
def text(x,y,z,label,w,h,a,slant,be):
 c=b.data.curves.new(label,'FONT');c.body=label;c.font=font;c.align_x='CENTER';c.align_y='CENTER';c.shear=slant;c.extrude=.014;c.bevel_depth=be;c.bevel_resolution=2
 o=b.data.objects.new(label,c);s.collection.objects.link(o);put(o,(x,y,z),a);b.context.view_layer.update();o.scale=(w/o.dimensions.x,h/o.dimensions.y,1.4)
box(0,0,-.15,20.5,2.7,.33,dark,.13)
box(0,0,.04,16.66,2.12,.23,trim,.12)
box(0,0,.12,16.55,2.04,.21,rub,.09)
box(0,0,.18,16.28,1.88,.13,purple,.06)
box(0,0,.26,16,.0+1.66,.04,dark,.025)
for j,col in enumerate([pink,orange,amber,blue]):
 box(0,-.59+j*.39,.289,15.9,.21,.016,col,.004)
for side in (-1,1):
 for k in range(5):
  x=side*(7.86-k*.294)
  for j in range(5):box(x,(j-2)*.296,.315,.296,.298,.026,(rub,white)[(k+j)%2],.001)
 for j in range(3):
  box(side*(6.17-j*.29),0,.317,.16,1.6,.03,rub,.009,-.33)
 x=side*9.09
 disc(x,0,.025,.814,.15,trim);disc(x,0,.07,.77,.15,rub);disc(x,0,.14,.67,.08,dark);disc(x,0,.185,.41,.07,rub);disc(x,0,.23,.285,.1,trim,.04)
 for j in range(-5,6):box(x,j*.126,.31,2*m.sqrt(.765**2-(j*.126)**2),.06,.102,dark,.021)
 for y in (-.93,.93):
  disc(9.77*side,y,.036,.09,.063,metal);box(9.77*side,y,.069,.126,.024,.009,rub,0,.6)
 box(8.438*side,0,.075,.058,1.57,.084,lit,.018)
 box(side*9.997,0,.045,.126,2.55,.16,orange,.04)
for y in [-1.146,1.146]:
 box(0,y,.043,16.27,.068,.12,rub);box(0,y,.085,16.14,.032,.06,blue,.014)
box(0,0,.33,10.51,1.82,.135,rub,.062)
for x,y,z,w,h,col,be in [(-.085,-.115,.42,9.83,1.325,pink,.016),(-.04,-.04,.46,9.83,1.32,red,.011),(0,.04,.51,9.82,1.31,amber,.006)]:
 text(x,y,z,'HELL TRACK',w,h,col,.31,be)
for x,y,pow,size,col in [(-5,6,1080,7,(1,.79,.6)),(7,1,730,6,(.48,.69,1)),(0,-4,300,4,(1,.21,.25))]:
 b.ops.object.light_add(type='AREA',location=(x,y,7));o=b.context.object;o.data.energy=pow;o.data.size=size;o.data.color=col;o.rotation_euler=(Vector((x,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(0,-1.7,23));s.camera=b.context.object;s.camera.rotation_euler=(m.atan(1.7/23),0,0);s.camera.data.type='ORTHO';s.camera.data.ortho_scale=20
s.render.resolution_x=2000;s.render.resolution_y=240;s.render.resolution_percentage=100;s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=94
here=Path(__file__).resolve().parent
s.render.filepath=str(here.parent/'media/hell-marquee.webp')
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(here/'Hell Track.blend'))
b.ops.render.render(write_still=True)
