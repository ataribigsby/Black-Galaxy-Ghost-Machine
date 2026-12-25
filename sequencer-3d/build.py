"""The sequencer as a real object. python3 build.py [preview|bake] [samples]
Built at the size and place of the painted one: 'page' coordinates are the look-around page's
(x right, y up, z away from the eye at 0,0,0). The desk leans a little, so the model has its own
upright frame: X right, Y back along the desk, Z up."""
import bpy, bmesh, math, sys, json, struct, pathlib, random
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = pathlib.Path(__file__).parent; TMP = pathlib.Path('/tmp/seq'); TMP.mkdir(exist_ok=True)
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24
W, H, F = 1672, 941, 1.5
UP, BACK, FOOT = Vector((0, .988, -.1543)), Vector((0, .1543, .988)), Vector((0, -1.046, 2.878))
EYE = Vector((0, -FOOT.dot(BACK), -FOOT.dot(UP)))
page = lambda p: FOOT + Vector((p[0], 0, 0)) + BACK * p[1] + UP * p[2]
def ray(u, v):
    d = Vector(((u / W * 2 - 1) * W / H / F, (1 - 2 * v / H) / F, 1)); return Vector((d.x, d.dot(BACK), d.dot(UP)))
def hit(u, v, o, n):
    r = ray(u, v); return EYE + r * ((o - EYE).dot(n) / r.dot(n))
# profile, read off the painting
front = lambda u, v: hit(u, v, Vector((0, 0, 0)), Vector((0, 1, 0)))
LIP = front(800, 694).z; L, R = front(494, 725).x, front(1321, 725).x
r = ray(800, 473); t = min((abs(((EYE + ray(578, 473) * k).x) - ((EYE + ray(1233, 473) * k).x) + (R - L)), k) for k in np.linspace(3, 4.5, 3000))[1]
TOP = EYE + r * t; DEP, HI = TOP.y, TOP.z
CHEEK = .165; ang = math.atan2(HI - LIP, DEP); SL = math.hypot(HI - LIP, DEP)
O = Vector((0, 0, LIP)); T = Vector((0, math.cos(ang), math.sin(ang))); NN = Vector((0, -math.sin(ang), math.cos(ang)))
PL = Matrix((Vector((1, 0, 0, 0)), T.to_4d() * 1, NN.to_4d(), O.to_4d())).transposed()
PL[3][0] = PL[3][1] = PL[3][2] = 0; PL[3][3] = 1
def st(u, v, n=0):
    p = hit(u, v, O + NN * n, NN) - O; return p.x, p.dot(T)
print('width %.2f depth %.2f high %.2f lip %.2f slope %.1f' % (R - L, DEP, HI, LIP, math.degrees(ang)))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

# ---------- art printed on the panel, drawn flat in panel inches ----------
PX = 1000; x0, x1 = L, R; art = Image.new('RGB', (int((x1 - x0) * PX), int(SL * PX))); D = ImageDraw.Draw(art)
P = lambda s, t: ((s - x0) * PX, (SL - t) * PX)
glow = Image.new('RGB', art.size); G = ImageDraw.Draw(glow)
font = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
def quad(a, b): (s0, t0), (s1, t1) = a, b; return min(s0, s1), min(t0, t1), max(s0, s1), max(t0, t1)
SCREEN = quad(st(597, 657), st(955, 499)); m = (st(608, 499)[0] + st(583, 657)[0]) / 2; SCREEN = (m, SCREEN[1], (st(952, 499)[0] + st(962, 657)[0]) / 2, SCREEN[3])
METERS = [(st(a, 527)[0], st(1100, 556)[1], st(b, 527)[0], st(1100, 499)[1]) for a, b in ((999, 1091), (1104, 1201))]
KNOBS = [st(u, 599) for u in (1035, 1113, 1191)]
KEYS = [st((a + b) / 2, 657) for a, b in ((1041, 1073), (1078, 1110), (1114, 1147), (1150, 1184), (1188, 1222))]
LAMP = st(1012, 648)
for s, t in KNOBS:
    for i in range(31):
        a = math.radians(225 - i * 9); r0, r1 = .118, .15 if i % 5 == 0 else .135
        D.line([P(s + r0 * math.cos(a), t + r0 * math.sin(a)), P(s + r1 * math.cos(a), t + r1 * math.sin(a))], fill=(215, 208, 190), width=6 if i % 5 == 0 else 4)
    yy, xx = np.mgrid[-70:71, -70:71]; an = np.arctan2(yy, xx); rr = np.hypot(xx, yy)            # spun metal cap
    v = 118 + 95 * np.abs(np.cos(an + .9)) ** 7 + 52 * np.abs(np.cos(an - .5)) ** 9 + 9 * np.sin(rr * 1.9); cx, cy = P(s, t)
    art.paste(Image.fromarray(np.clip(np.dstack([v, v * .95, v * .87]), 0, 255).astype(np.uint8)), (int(cx) - 70, int(cy) - 70), Image.fromarray(((rr < 69) * 255).astype(np.uint8)))
for a, b, c, d in METERS:                      # dial faces
    q = [*P(a, d), *P(c, b)]; w = c - a; gw, gh = int(q[2] - q[0]), int(q[3] - q[1]); yy, xx = np.mgrid[0:gh, 0:gw]
    lit = np.clip(1.06 - .5 * np.hypot((xx / gw - .5) * 1.15, yy / gh - .62) ** 1.6 * 1.7, .3, 1)[..., None]   # a bulb behind the paper
    art.paste(Image.fromarray((np.array([255, 180, 88]) * lit).astype(np.uint8)), (int(q[0]), int(q[1]))); cx, cy = (a + c) / 2, b + .05
    r = min(w * .44, (d - b) * .66)
    for i in range(21):
        k = i / 20; an = math.radians(140 - 100 * k); e = .035 if i % 4 == 0 else .02; col = (165, 38, 20) if k > .72 else (48, 30, 18)
        D.line([P(cx + r * math.cos(an), cy + r * math.sin(an)), P(cx + (r + e) * math.cos(an), cy + (r + e) * math.sin(an))], fill=col, width=5)
    for lo, hi, col, wd in ((40, 68, (165, 38, 20), 9), (68, 140, (48, 30, 18), 4)):
        D.line([P(cx + r * math.cos(math.radians(z)), cy + r * math.sin(math.radians(z))) for z in range(lo, hi + 1, 2)], fill=col, width=wd)
    D.text(P(cx, cy + r * .55), 'VU', font=font(44), fill=(48, 30, 18), anchor='mm')
    D.line([P(cx, b), P(cx + (r + .01) * math.cos(math.radians(134)), cy + (r + .01) * math.sin(math.radians(134)))], fill=(25, 16, 10), width=5)
sx = lambda c: SCREEN[0] + (SCREEN[2] - SCREEN[0]) * c
rows = [(554.5, (639, 670, 700, 733, 765, 796, 859, 894)), (585, (663, 698, 731, 764, 828, 862, 894)), (616.5, (629, 666, 703, 739, 795, 859))]
for v, us in rows:
    for u in us:
        s, t = st(u, v, -.05); s1, _ = st(u + 23, v, -.05); G.rounded_rectangle([*P(s, t + .007), *P(s1, t - .007)], 7, fill=(70, 240, 232))
g = np.asarray(glow, np.float32); soft = sum(np.asarray(glow.filter(ImageFilter.GaussianBlur(k)), np.float32) * q for k, q in ((9, .55), (30, .4)))
glow = Image.fromarray(np.clip(g + soft, 0, 255).astype(np.uint8))
art.save(TMP / 'art.png'); glow.save(TMP / 'glow.png')

# ---------- materials ----------
def mat(name, color, metal=0., rough=.5, coat=0., emit=None, power=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; i = b.inputs
    i['Base Color'].default_value = (*color, 1); i['Metallic'].default_value = metal; i['Roughness'].default_value = rough; i['Coat Weight'].default_value = coat
    if emit: i['Emission Color'].default_value = (*emit, 1); i['Emission Strength'].default_value = power
    return m
def nodes(m): return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']
def noise(m, scale, detail=6, stretch=(1, 1, 1), rot=0, distort=0):
    n, l, b = nodes(m); c = n.new('ShaderNodeTexCoord'); p = n.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = stretch; q = n.new('ShaderNodeMapping'); q.inputs['Rotation'].default_value = (rot, 0, 0)
    x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Distortion'].default_value = distort
    l.new(c.outputs['Object'], q.inputs[0]); l.new(q.outputs[0], p.inputs[0]); l.new(p.outputs[0], x.inputs['Vector']); return x.outputs[0]
def ramp(m, src, stops):
    n, l, b = nodes(m); r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
    l.new(src, r.inputs[0]); return r.outputs[0]
def bump(m, src, k, d=.01):
    n, l, b = nodes(m); x = n.new('ShaderNodeBump'); x.inputs['Strength'].default_value = k; x.inputs['Distance'].default_value = d; l.new(src, x.inputs['Height']); l.new(x.outputs[0], b.inputs['Normal'])
def picture(m, file, socket, power=None):
    n, l, b = nodes(m); u = n.new('ShaderNodeUVMap'); u.uv_map = 'art'; i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(TMP / file)); i.extension = 'EXTEND'
    l.new(u.outputs[0], i.inputs[0]); l.new(i.outputs[0], b.inputs[socket]); return i
walnut = mat('walnut', (.2, .07, .03), rough=.5, coat=.06)
g1 = noise(walnut, 9, 9, (5, .55, 5), -ang, 1.2)
nodes(walnut)[1].new(ramp(walnut, g1, [(.28, (.03, .008, .003)), (.45, (.105, .027, .009)), (.6, (.2, .055, .018)), (.78, (.3, .092, .032))]), nodes(walnut)[2].inputs['Base Color']); bump(walnut, noise(walnut, 60, 4, (6, .3, 6), -ang), .25, .004)
body = mat('body', (.045, .042, .04), rough=.48); bump(body, noise(body, 260, 3), .3, .002)
panel = mat('panel', (.05, .047, .045), rough=.5); n, l, b = nodes(panel); pic = picture(panel, 'art.png', 'Emission Color')
mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; bw = n.new('ShaderNodeRGBToBW'); l.new(pic.outputs[0], bw.inputs[0]); l.new(bw.outputs[0], mix.inputs[0])
wear = ramp(panel, noise(panel, 5, 8), [(.3, (.036, .034, .033)), (.7, (.062, .058, .054))]); l.new(wear, mix.inputs[6]); l.new(pic.outputs[0], mix.inputs[7]); l.new(mix.outputs[2], b.inputs['Base Color']); b.inputs['Emission Strength'].default_value = 0; bump(panel, noise(panel, 260, 3), .3, .002)
black = mat('black', (.012, .011, .011), rough=.38); rubber = mat('knob', (.014, .013, .013), rough=.35)
steel = mat('steel', (.62, .58, .52), 1, .3); cap = mat('cap', (.7, .66, .6), 1, .28)
cap = mat('cap', (.5, .5, .5), .35, .5); nn, ll, bb = nodes(cap); cp = picture(cap, 'art.png', 'Base Color')
cream = mat('cream', (.8, .66, .44), rough=.38, coat=.2); orange = mat('orange', (.9, .15, .008), rough=.36, coat=.2)
dial = mat('dial', (.0, .0, .0), rough=.6); picture(dial, 'art.png', 'Emission Color'); nodes(dial)[2].inputs['Emission Strength'].default_value = .95
glass = mat('glass', (.003, .006, .006), rough=.3); nodes(glass)[2].inputs['Specular IOR Level'].default_value = .12; picture(glass, 'glow.png', 'Emission Color'); nodes(glass)[2].inputs['Emission Strength'].default_value = .85
lamp = mat('lamp', (.8, .2, .02), rough=.3, emit=(1, .2, .025), power=1.5)

for m in (panel, body, black, rubber): nodes(m)[2].inputs['Specular IOR Level'].default_value = .22
# ---------- shapes ----------
parts = []
def keep(o, m, sloped=False, smooth=True, angle=35):
    me = o.data; me.materials.clear(); me.materials.append(m)
    if sloped: me.transform(PL)
    uv = me.uv_layers.new(name='art') if 'art' not in me.uv_layers else me.uv_layers['art']
    for lp in me.loops:
        p = me.vertices[lp.vertex_index].co - O; uv.data[lp.index].uv = ((p.x - x0) / (x1 - x0), p.dot(T) / SL)
    for f in me.polygons: f.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    parts.append(o); return o
def obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def prism(name, prof, a, b, bevel, seg=3):     # a side profile (y,z), run from x=a to x=b
    bm = bmesh.new(); vs = [[bm.verts.new((x, *p)) for p in prof] for x in (a, b)]; k = len(prof)
    bm.faces.new(vs[0][::-1]); bm.faces.new(vs[1])
    for i in range(k): bm.faces.new((vs[0][i], vs[0][(i + 1) % k], vs[1][(i + 1) % k], vs[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.5, affect='EDGES')
    return obj(name, bm)
def block(name, c, size, bevel, seg=3, taper=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * size[0] * k + c[0], v.co.y * size[1] * k + c[1], v.co.z * size[2] + c[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.5, affect='EDGES')
    return obj(name, bm)
def rrect(q, r, k=6, grow=0):
    a, b, c, d = q[0] - grow, q[1] - grow, q[2] + grow, q[3] + grow; out = []
    for cx, cy, s in ((c - r, d - r, 0), (a + r, d - r, 90), (a + r, b + r, 180), (c - r, b + r, 270)):
        out += [(cx + r * math.cos(math.radians(s + 90 * i / k)), cy + r * math.sin(math.radians(s + 90 * i / k))) for i in range(k + 1)]
    return out
def plate(name, outer, holes, z0, z1, bevel=.006):     # flat plate with holes
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'FRONT'
    for ring in [outer, *holes]:
        sp = cu.splines.new('POLY'); sp.points.add(len(ring) - 1); sp.use_cyclic_u = True
        for p, q in zip(sp.points, ring): p.co = (*q, 0, 1)
    o = bpy.data.objects.new(name, cu); S.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); me.transform(Matrix.Translation((0, 0, z1))); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def tunnel(name, rings):       # joins matching rings [(points, height)]
    bm = bmesh.new(); vs = [[bm.verts.new((*p, z)) for p in ring] for ring, z in rings]; k = len(vs[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    return obj(name, bm)
def turned(name, c, prof, seg=56, flute=0):
    bm = bmesh.new(); vs = []
    for r, z in prof:
        vs.append([bm.verts.new((c[0] + r * (1 + (flute if j % 2 and .02 < z < .1 else 0)) * math.cos(2 * math.pi * j / seg), c[1] + r * (1 + (flute if j % 2 and .02 < z < .1 else 0)) * math.sin(2 * math.pi * j / seg), z)) for j in range(seg)])
    for a, b in zip(vs, vs[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if prof[-1][0] > .001: bm.faces.new(vs[-1])
    return obj(name, bm)
deck = .52; e = .022
side = [(-.018, .02), (-.018, LIP + .012), (DEP - .005, HI + .026), (DEP + deck, HI + .026), (DEP + deck, .02)]
for a, b in ((L, L + CHEEK), (R - CHEEK, R)): keep(prism('cheek', side, a, b, .02, 4), walnut)
i0, i1 = L + CHEEK, R - CHEEK
keep(prism('lip', [(0, .035), (0, LIP - .012), (.014, LIP + .002), (.3, LIP - .02), (.3, .035)], i0, i1, 0), body)
keep(prism('deck', [(DEP - .012, HI - .03), (DEP - .012, HI - .003), (DEP + .004, HI), (DEP + deck, HI), (DEP + deck, HI - .3)], i0, i1, 0), body)
pit = .055; rs = rrect(SCREEN, .05, 8); TR = quad((KEYS[0][0] - .085, KEYS[0][1] - .1), (KEYS[4][0] + .085, KEYS[0][1] + .1)); tr = rrect(TR, .015, 3)
keep(plate('panel', [(i0, .004), (i1, .004), (i1, SL - .002), (i0, SL - .002)], [rrect(SCREEN, .062, 8, .012), rrect(TR, .02, 3, .004)], 0, 0), panel, True, False)
keep(tunnel('rim', [(rrect(SCREEN, .062, 8, .012), 0), (rrect(SCREEN, .06, 8, .006), .006), (rs, -.002), (rrect(SCREEN, .045, 8, -.022), -pit)]), black, True)
bm = bmesh.new(); bm.faces.new([bm.verts.new((*p, -pit + .001)) for p in rrect(SCREEN, .045, 8, -.02)]); keep(obj('glass', bm), glass, True, False)
sm = sum(k[0] for k in ((st(972, 478)), (st(985, 700)))) / 2; keep(block('seam', (sm, SL / 2, .0005), (.005, SL - .01, .002), 0), black, True, False)
for q in METERS:
    inn = (q[0] + .02, q[1] + .055, q[2] - .02, q[3] - .02)
    keep(tunnel('bezel', [(rrect(q, .012, 3, 0), 0), (rrect(q, .012, 3, 0), .03), (rrect(q, .012, 3, -.006), .036), (rrect(inn, .008, 3, .004), .036), (rrect(inn, .006, 3, 0), .03), (rrect(inn, .006, 3, 0), .008)]), black, True, True, 50)
    bm = bmesh.new(); bm.faces.new([bm.verts.new((*p, .009)) for p in rrect(inn, .006, 3)]); keep(obj('dial', bm), dial, True, False)
for i, (s, t) in enumerate(KNOBS):
    keep(turned('skirt', (s, t), [(.104, 0), (.104, .012), (.092, .022), (.08, .026), (.076, .095), (.071, .104), (.064, .105)], 60, .035), rubber, True, True, 30)
    keep(turned('cap', (s, t), [(.066, .104), (.064, .113), (.06, .116), (.0, .117)], 40), cap, True, True, 50)
    a = (2.0, 1.2, .8)[i]; o = block('mark', (.068, 0, .1), (.03, .009, .014), 0); o.data.transform(Matrix.Translation((s, t, 0)) @ Matrix.Rotation(a, 4, 'Z')); keep(o, cream, True, False)
keep(tunnel('tray', [(rrect(TR, .02, 3, .004), 0), (rrect(TR, .018, 3, .002), .005), (tr, 0), (tr, -.03)]), black, True); bm = bmesh.new(); bm.faces.new([bm.verts.new((*p, -.029)) for p in tr]); keep(obj('trayfloor', bm), black, True, False)
for i, (s, t) in enumerate(KEYS): keep(block('key', (s, t, .025), (.146, .158, .1), .007, 3, .9), orange if i in (2, 3) else cream, True)
keep(turned('ring', LAMP, [(.03, 0), (.03, .01), (.021, .013), (.021, .006)], 28), steel, True); keep(turned('lamp', LAMP, [(.02, .006), (.018, .018), (.01, .024), (0, .026)], 24), lamp, True)
for u, v in ((618, 491), (953, 491), (577, 670), (964, 670), (1196, 489), (1250, 673)):
    c = st(u, v); keep(turned('screw', c, [(.021, 0), (.02, .006), (.012, .009), (.010, .009), (.009, .003), (0, .003)], 20), steel, True)
rnd = random.Random(3)
# seen from everywhere the view can reach, so faces that never show are dropped
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); M = parts[0]; M.name = 'sequencer'
bm = bmesh.new(); bm.from_mesh(M.data); bm.normal_update()
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .9 or f.normal.z < -.9 or f.calc_area() < 1e-9], context='FACES'); bm.to_mesh(M.data); bm.free()

# ---------- light: the room's lamp glow on the left, the moonlit window behind ----------
def area(loc, to, size, power, color):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
c = (L + R) / 2
area((L - 1.5, .1, 1.1), (c, .4, .3), .7, 60, (1, .45, .13)); area((c - .5, -1.6, 3.4), (c, .5, .4), 2.0, 78, (1, .7, .43)); area((c + .6, 3.4, 2.2), (c, .6, .6), 2.2, 9, (.55, .72, .85)); area((R + 1.6, -.2, 1.6), (R, .4, .5), .8, 20, (1, .6, .32))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.055, .04, .03, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
dm = mat('desk', (.13, .05, .02), rough=.4); d = block('desk', (0, 1, -.05), (9, 6, .1), 0); d.data.materials.append(dm)
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cd.sensor_width = 36; cd.lens = 18 / (W / H / F)
fw = Vector((0, .988, -.1543)); up = Vector((0, .1543, .988)); cam.matrix_world = Matrix((( 1, 0, 0, EYE.x), (0, up.y, -fw.y, EYE.y), (0, up.z, -fw.z, EYE.z), (0, 0, 0, 1)))
S.render.engine = 'CYCLES'; S.cycles.samples = N; S.cycles.use_denoising = True; S.view_settings.view_transform = 'Standard'; S.render.threads_mode = 'AUTO'; S.cycles.max_bounces = 5
if MODE == 'spots':                                      # where the live screen, needles and lamp go; quick, no baking
    at = lambda s, t, n: [round(v, 5) for v in page(PL @ Vector((s, t, n)))]
    box = lambda q, n, g=0: [at(q[0] - g, q[1] - g, n), at(q[2] + g, q[1] - g, n), at(q[2] + g, q[3] + g, n), at(q[0] - g, q[3] + g, n)]
    out = HERE.parent / 'look-around/art'; d = (out / 'sequencer-3d.bin').read_bytes(); nv, ni, *b = struct.unpack('<2I6f', d[:32])
    json.dump({'parts': [{'name': 'sequencer', 'at': 32, 'corners': nv, 'n': ni, 'lo': [round(v, 5) for v in b[:3]], 'size': [round(v, 5) for v in b[3:]]}],
        'spots': {'screen': box(SCREEN, -pit + .006, -.02), 'left': box((METERS[0][0] + .02, METERS[0][1] + .055, METERS[0][2] - .02, METERS[0][3] - .02), .012), 'right': box((METERS[1][0] + .02, METERS[1][1] + .055, METERS[1][2] - .02, METERS[1][3] - .02), .012)},
        'glows': [{'at': at(*LAMP, .03), 'r': .02, 'of': 'step'}]}, open(out / 'sequencer-3d.json', 'w')); sys.exit()
if MODE == 'preview':
    S.render.resolution_x, S.render.resolution_y = W, H; S.render.film_transparent = True; d.visible_camera = False
    S.render.use_border = True; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = .27, .82, .2, .53
    S.render.filepath = str(TMP / 'preview.png'); bpy.ops.render.render(write_still=True)
else:
    SIZE = 3072 if MODE == 'bake' else 1024
    me = M.data; at = me.uv_layers.new(name='bake'); me.uv_layers.active = at; at.active_render = True
    bpy.ops.object.select_all(action='DESELECT'); M.select_set(True); bpy.context.view_layer.objects.active = M; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0015, area_weight=0, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('bake', SIZE, SIZE, float_buffer=True)
    for m in me.materials:
        i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = img; m.node_tree.nodes.active = i
        u = m.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = 'bake'; m.node_tree.links.new(u.outputs[0], i.inputs[0])
    S.render.bake.view_from = 'ACTIVE_CAMERA'; S.render.bake.margin = 6; bpy.ops.object.bake(type='COMBINED')
    a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(SIZE, SIZE, 4)[::-1, :, :3]; np.save(TMP / 'bake.npy', a.astype(np.float16))
    me.calc_loop_triangles(); uv = me.uv_layers['bake'].data; seen = {}; V = []; I = []
    for tri in me.loop_triangles:
        for li in tri.loops:
            vi = me.loops[li].vertex_index; q = uv[li].uv; k = (vi, round(q.x, 5), round(q.y, 5))
            if k not in seen: seen[k] = len(V); p = page(me.vertices[vi].co); V.append((*p, q.x, 1 - q.y))
            I.append(seen[k])
    V = np.array(V, np.float32); print('corners', len(V), 'triangles', len(I) // 3); assert len(V) < 65536
    lo, hi = V[:, :3].min(0), V[:, :3].max(0); q = np.round((V[:, :3] - lo) / (hi - lo) * 65535).astype(np.uint16); t = np.round(np.clip(V[:, 3:], 0, 1) * 65535).astype(np.uint16)
    head = struct.pack('<2I6f', len(V), len(I), *lo, *(hi - lo)); (TMP / 'sequencer.bin').write_bytes(head + np.hstack([q, t, np.zeros((len(q), 1), np.uint16)]).astype('<u2').tobytes() + np.array(I, '<u2').tobytes())
