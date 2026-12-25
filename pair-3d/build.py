"""The television and boombox as solid objects, from the very models in haunted-pair/build.py.
python3 build.py preview|bake [samples]"""
import sys, pathlib, types; HERE = pathlib.Path(__file__).parent; sys.path.insert(0, str(HERE.parent / 'solid'))
from kit import *
import random
TMP = pathlib.Path('/tmp/pair'); TMP.mkdir(exist_ok=True); ART = HERE.parent / 'look-around/art'
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24
# ---------- the original models, with fewer facets, and flat engraving drawn as a picture instead of wires ----------
src = (HERE.parent / 'haunted-pair/build.py').read_text().split('# ------------------------------------------------------------ stage and camera')[0]
for a, b in (('seg=192', 'seg=64'), ('seg=72', 'seg=32'), ('c.bevel_resolution = 3', 'c.bevel_resolution = 0'), ('random.seed(79)', 'random.seed(79)')): assert a in src, a; src = src.replace(a, b)
sys.argv = ['x', '--', 'room']; m = types.ModuleType('pair'); m.__file__ = str(HERE.parent / 'haunted-pair/build.py'); exec(compile(src, 'haunted-pair/build.py', 'exec'), m.__dict__); S = bpy.context.scene
FACE = pathlib.Path('/usr/share/fonts'); f = next((p for k in ('Futura', 'Poppins-Medium', 'Lato-Bold', 'Montserrat', 'DejaVuSans-Bold.ttf') for p in FACE.rglob('*' + k + '*') if p.suffix in ('.ttf', '.otf') and 'Italic' not in p.name), None)
if f: m.FONT = bpy.data.fonts.load(str(f))
Q = 220; etch = {}; first = m.wire                       # pixels per unit in the engraving picture
def wire(name, lines, loc, mat, thick, taper=True):
    if name in ('plate etching', 'door etching', 'ticks', 'waveform'):
        if name == 'waveform': return None               # the page draws this one live
        im = etch.setdefault(m.parent.name, Image.new('L', (int(8 * Q), int(6 * Q)))); d = ImageDraw.Draw(im)
        for l in lines:
            p = [((loc[0] + q[0] + 4) * Q, (5.5 - loc[2] - q[1]) * Q) for q in l]
            for i, (a, b) in enumerate(zip(p, p[1:])): d.line([a, b], fill=255, width=max(2, round(thick * 2 * Q * (1 - .72 * i / len(p) if taper else 1))))
        return None
    if name == 'grille': lines = [l[::3] + [l[-1]] for l in lines]
    return first(name, lines, loc, mat, thick, taper)
m.wire = wire
def plate(which):                                        # brushed steel with its engraving, one for each piece
    k = bpy.data.materials['brushed steel'].copy(); k.name = 'steel ' + which; n, l, b = nodes(k); etch[which].filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(.7)).save(TMP / (which + '.png'))
    i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(TMP / (which + '.png'))); i.image.colorspace_settings.name = 'Non-Color'; i.extension = 'CLIP'; c = n.new('ShaderNodeTexCoord'); g = n.new('ShaderNodeSeparateXYZ'); j = n.new('ShaderNodeCombineXYZ'); l.new(c.outputs['Object'], g.inputs[0])
    for a, add, size, sock in (('X', 4, 8, 'X'), ('Z', .5, 6, 'Y')): x = n.new('ShaderNodeMath'); x.operation = 'ADD'; x.inputs[1].default_value = add; y = n.new('ShaderNodeMath'); y.operation = 'DIVIDE'; y.inputs[1].default_value = size; l.new(g.outputs[a], x.inputs[0]); l.new(x.outputs[0], y.inputs[0]); l.new(y.outputs[0], j.inputs[sock])
    l.new(j.outputs[0], i.inputs[0]); s = b.inputs['Base Color'].links[0].from_socket; q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; l.new(i.outputs[0], q.inputs[0]); l.new(s, q.inputs[6]); q.inputs[7].default_value = (.20, .085, .02, 1); l.new(q.outputs[2], b.inputs['Base Color']); return k
# where they stand: the same spot as the pictures, with a nearer lens so they have real depth
PPU, MID, TOP = 47, 903, 471; TURN = math.radians(22); C = (MID - W / 2) / PPU; NEAR, KZ = 3.72, .15; D = NEAR / KZ
place = Place((0, -1.2, D), 0, PPU * D, (W / 2, TOP - 1.2 * PPU), near=NEAR, lean=.1562, drop=.1562 * 3.66 - .004)
m.television((C - 3.55, 0, 0), TURN); m.boombox((C + 3.19, 0, 0), -TURN)
OWN = {'TELEVISION': {'tube': 'tv tube'}, 'BOOMBOX': {'cone': 'cone', 'grille': 'grille', 'hoops': 'grille', 'hub': 'hub', 'hub hole': 'hub', 'teeth': 'hub', 'tape pack': 'hub'}}
done = {}
for root in ('TELEVISION', 'BOOMBOX'):
    r = bpy.data.objects[root]; steel = plate(root); kids = [o for o in S.objects if o.parent == r and o.type != 'LIGHT']; groups = {}
    for o in kids:
        k = o.name.split('.')[0]; g = OWN[root].get(k, root.lower())
        if g in ('cone', 'hub'): g += ' left' if o.location.x < 0 else ' right'
        groups.setdefault(g, []).append(o)
        for i, s in enumerate(o.data.materials):
            if s and s.name == 'brushed steel': o.data.materials[i] = steel
    bpy.context.view_layer.update()
    for g, os_ in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.convert(target='MESH')
        base = bpy.data.objects.new(g, bpy.data.meshes.new(g)); S.collection.objects.link(base); base.matrix_world = r.matrix_world.copy(); base.select_set(True); bpy.context.view_layer.objects.active = base; bpy.ops.object.join(); done[g] = base
        me = base.data
        while me.uv_layers and g != 'tv tube': me.uv_layers.remove(me.uv_layers[0])
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-8], context='FACES'); bm.to_mesh(me); bm.free(); print(g, len(me.vertices), len(me.polygons))
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
wd = bpy.data.worlds.new('night'); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.010, .015, .022, 1)
mid = Vector((C, 0, 3)); m.parent = None
m.light('lamp', 'AREA', mid + Vector((-7.5, -6.5, 6.5)), 1050, (1, .56, .25), 2.6, mid); m.light('moon', 'AREA', mid + Vector((8.5, -3.5, 7)), 330, (.30, .62, .80), 3.2, mid); m.light('fill', 'AREA', mid + Vector((0, -12, 3)), 330, (1, .74, .5), 8, mid); m.light('rim', 'AREA', mid + Vector((2, 7.5, 7)), 520, (1, .5, .2), 5, mid)
top = block('stand', (C - 7, -1, -.4), (C + 7, 4, -.012)); top.data.materials.append(bpy.data.materials['black enamel']); place.camera(S); top.visible_camera = False
S.render.engine = 'CYCLES'; S.cycles.samples = N; S.cycles.use_denoising = True; S.cycles.max_bounces = 5
if MODE == 'preview':
    R = S.render; R.resolution_x, R.resolution_y = W, H; R.film_transparent = True; R.use_border = True; R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = .3, .8, .45, .97; R.filepath = str(TMP / 'preview.png'); bpy.ops.render.render(write_still=True)
else:
    for name, group in (('tv-3d', ['television', 'tv tube']), ('boombox-3d', ['boombox', 'grille', 'cone left', 'cone right', 'hub left', 'hub right'])):
        objs = [done[g] for g in group]; size = 2048; img = bpy.data.images.new(name, size, size, float_buffer=True)
        for o in objs: a = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = a; a.active_render = o.name != 'tv tube'
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=.0012, area_weight=0, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
        for k in {k for o in objs for k in o.data.materials if k}:
            i = k.node_tree.nodes.new('ShaderNodeTexImage'); i.image = img; k.node_tree.nodes.active = i; u = k.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = 'bake'; k.node_tree.links.new(u.outputs[0], i.inputs[0])
        B = S.render.bake; B.view_from = 'ACTIVE_CAMERA'; B.margin = 4
        def run(which, **k):
            bpy.ops.object.select_all(action='DESELECT')
            for o in which: o.select_set(True)
            bpy.context.view_layer.objects.active = which[0]; B.use_clear = True; bpy.ops.object.bake(**k); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(size, size, 4).copy()
        a = run([o for o in objs if o.name != 'tv tube'], type='COMBINED')
        if name == 'tv-3d': t = run([done['tv tube']], type='EMIT'); a = np.where(t[..., :3].sum(-1, keepdims=True) > 1e-6, t, a)
        a[..., 3] = 1; img.pixels.foreach_set(a.ravel()); S.render.image_settings.file_format = 'PNG'; img.save_render(str(TMP / (name + '.png')), scene=S)
        spin, push = {}, {}
        for g in group:                                  # middles of the moving parts, in the room
            o = done[g]; mw = o.matrix_world
            if g.startswith('cone'): x = -2.55 if 'left' in g else 2.55; spin[g] = mw @ Vector((x, -.1, 1.55)); push[g] = (.72, .86)
            if g.startswith('hub'): x = -.33 if 'left' in g else .33; spin[g] = mw @ Vector((x, -.2, 2.03))
            o.data.transform(mw); o.matrix_world = Matrix()
        keep_ex = place.ex, place.ey
        a = -TURN if name == 'boombox-3d' else TURN; place.ex, place.ey, old = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a))), (place.ex, place.ey)
        axes = {k: [round(x, 5) for x in place.carry(v)] for k, v in (('x', place.ex), ('y', place.ez), ('out', -place.ey))}; place.ex, place.ey = old
        mw = bpy.data.objects['TELEVISION' if name == 'tv-3d' else 'BOOMBOX'].matrix_world
        corner = lambda x, y, z: [round(v, 5) for v in place.page(mw @ Vector((x, y, z)))]
        spots = {'tube': [corner(-.82 + a_, -.36, 2.95 + b_) for a_, b_ in ((-1.9, -1.6), (1.9, -1.6), (1.9, 1.6), (-1.9, 1.6))]} if name == 'tv-3d' else {'wave': [corner(a_, -.14, b_) for a_, b_ in ((-1.28, 2.93), (1.28, 2.93), (1.28, 3.51), (-1.28, 3.51))]}
        export(objs, place, ART / name, spin, {'spots': spots}, push); j = json.loads((ART / (name + '.json')).read_text())
        for q in j['parts']:
            if 'pivot' in q: q.update(axes)
        (ART / (name + '.json')).write_text(json.dumps(j)); Image.open(TMP / (name + '.png')).convert('RGB').save(ART / (name + '.webp'), quality=86, method=6); print('done', name, flush=True)
