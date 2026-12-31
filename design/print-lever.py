"""Blender 5, --background --python design/print-lever.py -- all"""
import bpy as b, sys, math as m
from mathutils import Vector
from pathlib import Path
from math import pi
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=9
s.cycles.use_denoising=True
s.cycles.max_bounces=4
s.cycles.sample_clamp_indirect=3
s.world=b.data.worlds.new('Softbox')
s.world.color=(.26,.24,.23)
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.render.film_transparent=True
s.render.resolution_x=264
s.render.resolution_y=896
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.use_persistent_data=True
s.render.fps=30
s.frame_start=1
s.frame_end=33
def metal(name,rgb,k=.7,rough=.26,light=0):
    mat=b.data.materials.new(name)
    mat.use_nodes=True
    n=mat.node_tree.nodes.get('Principled BSDF')
    for key,value in [('Base Color',(*rgb,1)),('Metallic',k),('Roughness',rough),('Emission Color',(*rgb,1)),('Emission Strength',light)]:
        n.inputs[key].default_value=value
    mat.diffuse_color=(*rgb,1)
    return mat
case=metal('Black oxide',(.022,.021,.021),.58,.36)
panel=metal('Gunmetal',(.078,.079,.073),.76,.35)
black=metal('Shadow',(.003,.002,.002),0,.88)
trim=metal('Champagne',(.52,.39,.235),.87,.25)
chrome=metal('Polished nickel',(.68,.68,.65),.97,.16)
steel=metal('Pewter',(.27,.27,.25),.85,.31)
grip=metal('Vermilion enamel',(.68,.033,.009),.2,.24)
grip.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.46
red=metal('Grip grooves',(.24,.009,.002),.28,.28)
ink=metal('Cream lettering',(.96,.79,.51),0,.6,.42)
gold=metal('Safety gold',(.99,.36,.036),.15,.4,.6)
def finish(obj,mat,bevel=0):
    obj.data.materials.append(mat)
    if bevel:
        mod=obj.modifiers.new('Edge radius','BEVEL')
        mod.width=bevel;mod.segments=5
        mod.harden_normals=True
        obj.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return obj
def box(name,p,d,mat,bevel=0):
    b.ops.mesh.primitive_cube_add(size=1,location=p)
    o=b.context.object;o.name=name;o.dimensions=d
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,mat,bevel)
def cyl(name,p,r,depth,mat,bevel=.006,axis='z'):
    b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=depth,location=p,rotation=(pi/2 if axis=='y' else 0,pi/2 if axis=='x' else 0,0))
    o=b.context.object;o.name=name
    for poly in o.data.polygons:poly.use_smooth=len(poly.vertices)==4
    return finish(o,mat,bevel)
def text(word,y,w,mat,z=.084):
    b.ops.object.text_add(location=(0,y,z))
    t=b.context.object;t.name=word
    t.data.body=word;t.data.font=font;t.data.align_x='CENTER';t.data.align_y='CENTER'
    t.data.space_character=1.05;t.data.extrude=.0008
    b.context.view_layer.update()
    t.data.size*=w/t.dimensions.x
    finish(t,mat)
font=b.data.fonts.load('/System/Library/Fonts/Supplemental/Arial Black.ttf')
box('Cast surround',(0,0,-.16),(1.214,4.32,.29),case,.073)
box('Metal lip',(0,0,-.043),(1.17,4.275,.11),steel,.051)
box('Faceplate',(0,0,.007),(1.128,4.226,.087),panel,.039)
box('Inset nameplate',(0,1.748,.049),(.97,.55,.058),case,.029)
text('PRINT',1.83,.755,ink)
text('TO LOOP',1.625,.75,gold)
for y in (-1.566,1.42):box('Rule',(0,y,.052),(.94,.012,.006),trim)
for sign in [-1,1]:
    x=sign*.465
    for y in [2.011,-1.987]:
        cyl('Countersink',(x,y,.059),.071,.018,black)
        cyl('Slotted screw',(x,y,.069),.056,.026,chrome,.01)
        box('Slot',(x,y,.083),(.088,.012,.003),case).rotation_euler.z=sign*y*.38
    for i in range(13):
        y=1.114-i*.204
        wide=i%3==0
        box('Graduation',(sign*(.321 if wide else .292),y,.054),(.156 if wide else .098,.02 if wide else .012,.006),gold if wide else ink)
    for i in range(3):
        o=box('Pull arrow',(sign*.094,-1.672-i*.098,.055),(.219,.049,.008),gold)
        o.rotation_euler.z=sign*.44
box('Gate bezel',(0,-.076,.063),(.406,2.908,.084),case,.042)
box('Nickel gate',(0,-.076,.098),(.324,2.845,.054),steel,.027)
box('Slot',(0,-.076,.125),(.252,2.785,.027),black,.013)
for i in range(26):
    box('Pawl',(0,-1.36+i*.103,.139),(.19,.025,.006),case,.002)
for x in [-.127,.127]:box('Gate rail',(x,-.076,.139),(.013,2.736,.019),chrome,.006)
text('P U L L',-2.004,.468,ink,.051)
# The pivot is captive under the plate. A cross pin carries a horizontal grip.
b.ops.object.empty_add(type='PLAIN_AXES',location=(0,-.105,.156))
pivot=b.context.object;pivot.name='Ratchet pivot'
arm=cyl('Steel stem',(0,0,.747),.074,1.47,chrome,.009)
arm.parent=pivot
for at,radius,length,mat in [(1.18,.087,.041,case),(1.24,.094,.07,trim),(1.325,.116,.11,chrome)]:
    o=cyl('Ferrule',(0,0,at),radius,length,mat,.008);o.parent=pivot
handle=cyl('Enamel handle',(0,0,1.49),.164,1.052,grip,.052,'x')
handle.parent=pivot
for sign in [-1,1]:
    for x,r,d,mat in [(.52,.15,.044,chrome),(.541,.132,.021,case),(.552,.117,.014,chrome),(.42,.165,.026,red),(.397,.165,.009,trim)]:
        o=cyl('End ring',(sign*x,0,1.49),r,d,mat,.004,'x');o.parent=pivot
    for i in range(4):
        o=cyl('Rib',(sign*(.22+i*.04),0,1.49),.165,.014,red,.004,'x');o.parent=pivot
for i in range(33):
    pivot.rotation_euler.x=m.asin((i/16-1)*1.224/1.49)
    pivot.keyframe_insert(data_path='rotation_euler',frame=i+1)
def point(o,xyz):o.rotation_euler=(Vector(xyz)-o.location).to_track_quat('-Z','Y').to_euler()
def light(p,energy,w,h,col):
    b.ops.object.light_add(type='AREA',location=p)
    o=b.context.object;o.data.energy=energy;o.data.shape='RECTANGLE';o.data.size=w;o.data.size_y=h;o.data.color=col;point(o,(0,0,.4))
light((-2,3,4.5),300,3,.65,(1,.87,.68))
light((3,.5,2),150,.65,5,(.7,.8,1))
light((-3,-2,1),97,.5,3,(1,.7,.47))
light((0,4,1),85,3,.4,(1,.89,.76))
b.ops.object.camera_add(location=(0,-1.75,19))
s.camera=b.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=4.39;point(s.camera,(0,0,.1))
s.frame_set(1)
s.render.filepath='//Lever Frames/'
path=Path(__file__).resolve().parents[2]
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(path/'Print to Loop.blend'))
for frame in (range(1,34) if sys.argv[-1]=='all' else [1,17,33]):
    s.frame_set(frame)
    s.render.filepath='/private/tmp/lever-%02d.png'%frame
    b.ops.render.render(write_still=True)
