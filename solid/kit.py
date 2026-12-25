"""Shared tools for rebuilding the painted gear as solid objects (tape deck onward).
'Page' coordinates are look-around's: x right, y up, z away, with the eye at 0,0,0.
Each object has its own upright frame: X right, Y back, Z up. A front panel is drawn flat as (s,t,n):
across, up, and out toward you."""
import bpy, bmesh, math, struct, json, pathlib
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont
W, H, F = 1672, 941, 1.5
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
font = lambda s: ImageFont.truetype(FONT, int(s))

class Place:
    """Where an object stands. The painter gave each piece its own lens, so an object is placed with
    that lens (focal length in painting pixels, and the pixel it looks at), then carried into the
    room by a straight stretch that keeps every point on the same spot of the painting."""
    def __init__(self, at, turn, focal=F * H / 2, aim=(W / 2, H / 2), near=None, lean=0, drop=0):    # lean: rides a surface that climbs as it goes back
        self.lean, self.drop = lean, drop; c, s = math.cos(turn), math.sin(turn); self.at = Vector(at); self.ex, self.ey, self.ez = Vector((c, 0, s)), Vector((-s, 0, c)), Vector((0, 1, 0))
        self.focal, self.aim, self.k = focal, aim, (near / at[2] if near else 1); self.eye = self.local(Vector((0, 0, 0)))
    def local(self, p): d = Vector(p) - self.at; return Vector((d.dot(self.ex), d.dot(self.ey), d.dot(self.ez)))
    def own(self, p): return self.at + self.ex * p[0] + self.ey * p[1] + self.ez * p[2]
    def carry(self, q):                         # lens space -> room; straight lines stay straight
        z = q[2] * self.k; g = F * H / 2
        return Vector(((self.focal * q[0] + (self.aim[0] - W / 2) * q[2]) * self.k / g, (self.focal * q[1] - (self.aim[1] - H / 2) * q[2]) * self.k / g + z * self.lean, z))
    def page(self, p): return self.carry(self.own(p)) - Vector((0, self.drop, 0))
    def st(self, u, v, n=0):                    # painting pixel -> spot on the front, n out from it
        d = Vector(((u - self.aim[0]) / self.focal, -(v - self.aim[1]) / self.focal, 1)); r = Vector((d.dot(self.ex), d.dot(self.ey), d.dot(self.ez)))
        k = (-n - self.eye.y) / r.y; p = self.eye + r * k; return p.x, p.z
    def camera(self, scene):
        cd = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cd); scene.collection.objects.link(o); scene.camera = o; cd.sensor_width = 36; cd.lens = 36 * self.focal / W
        cd.shift_x = (W / 2 - self.aim[0]) / W; cd.shift_y = (self.aim[1] - H / 2) / W
        f = [Vector((v.dot(self.ex), v.dot(self.ey), v.dot(self.ez))) for v in (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, -1)))]
        o.matrix_world = Matrix(((f[0].x, f[1].x, f[2].x, self.eye.x), (f[0].y, f[1].y, f[2].y, self.eye.y), (f[0].z, f[1].z, f[2].z, self.eye.z), (0, 0, 0, 1)))

FRONT = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # (s,t,n) -> (X,Y,Z)

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
# ---------- materials ----------
def mat(name, color, metal=0., rough=.5, coat=0., emit=None, power=0., spec=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; i = nodes(m)[2].inputs
    i['Base Color'].default_value = (*color, 1); i['Metallic'].default_value = metal; i['Roughness'].default_value = rough; i['Coat Weight'].default_value = coat
    if spec is not None: i['Specular IOR Level'].default_value = spec
    if emit: i['Emission Color'].default_value = (*emit, 1); i['Emission Strength'].default_value = power
    return m
def nodes(m): return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']
def noise(m, scale, detail=6, stretch=(1, 1, 1), distort=0):
    n, l, b = nodes(m); c = n.new('ShaderNodeTexCoord'); p = n.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = stretch
    x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Distortion'].default_value = distort
    l.new(c.outputs['Object'], p.inputs[0]); l.new(p.outputs[0], x.inputs['Vector']); return x.outputs[0]
def ramp(m, src, stops):
    n, l, b = nodes(m); r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
    l.new(src, r.inputs[0]); return r.outputs[0]
def paint(m, out, socket='Base Color'): nodes(m)[1].new(out, nodes(m)[2].inputs[socket])
def bump(m, src, k, d=.01):
    n, l, b = nodes(m); x = n.new('ShaderNodeBump'); x.inputs['Strength'].default_value = k; x.inputs['Distance'].default_value = d; l.new(src, x.inputs['Height']); l.new(x.outputs[0], b.inputs['Normal'])
def picture(m, file, socket):
    n, l, b = nodes(m); u = n.new('ShaderNodeUVMap'); u.uv_map = 'art'; i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(str(file)); i.extension = 'EXTEND'
    l.new(u.outputs[0], i.inputs[0])
    if socket: l.new(i.outputs[0], b.inputs[socket])
    return i.outputs[0]
def walnut(name, along):                        # along: grain direction, 0=x 1=y 2=z
    m = mat(name, (.2, .07, .03), rough=.5, coat=.06); k = [5, 5, 5]; k[along] = .5; j = [6, 6, 6]; j[along] = .3
    paint(m, ramp(m, noise(m, 7, 9, k, 1.2), [(.28, (.03, .008, .003)), (.45, (.105, .027, .009)), (.6, (.2, .055, .018)), (.78, (.3, .092, .032))])); bump(m, noise(m, 50, 4, j), .25, .004); return m
# ---------- shapes ----------
def obj(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def block(name, lo, hi, bevel=0, seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector([(a + b) / 2 + c * (b - a) for a, b, c in zip(lo, hi, v.co)])
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.5, affect='EDGES')
    return obj(name, bm)
def slab(name, ring, z0, z1, bevel=0, seg=3):   # flat outline given thickness
    bm = bmesh.new(); a = [bm.verts.new((*p, z0)) for p in ring]; b = [bm.verts.new((*p, z1)) for p in ring]; k = len(ring); bm.faces.new(a[::-1]); top = bm.faces.new(b)
    for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    if bevel: bmesh.ops.bevel(bm, geom=list(top.edges), offset=bevel, segments=seg, profile=.5, affect='EDGES')
    return obj(name, bm)
def rrect(q, r, k=6, grow=0):
    a, b, c, d = q[0] - grow, q[1] - grow, q[2] + grow, q[3] + grow; out = []
    for cx, cy, s in ((c - r, d - r, 0), (a + r, d - r, 90), (a + r, b + r, 180), (c - r, b + r, 270)):
        out += [(cx + r * math.cos(math.radians(s + 90 * i / k)), cy + r * math.sin(math.radians(s + 90 * i / k))) for i in range(k + 1)]
    return out
def sheet(name, ring, z=0, holes=()):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'FRONT'
    for r in [ring, *holes]:
        sp = cu.splines.new('POLY'); sp.points.add(len(r) - 1); sp.use_cyclic_u = True
        for p, q in zip(sp.points, r): p.co = (*q, 0, 1)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); me.transform(Matrix.Translation((0, 0, z))); bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces:
        if f.normal.z < 0: f.normal_flip()
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def tunnel(name, rings):
    bm = bmesh.new(); vs = [[bm.verts.new((*p, z)) for p in ring] for ring, z in rings]; k = len(vs[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def turned(name, c, prof, seg=48, flute=0, between=(0, 0), lid=True):
    bm = bmesh.new(); vs = []
    for r, z in prof:
        ring = []
        for j in range(seg):
            q = r * (1 + (flute if j % 2 and between[0] < z < between[1] else 0)); ring.append(bm.verts.new((c[0] + q * math.cos(2 * math.pi * j / seg), c[1] + q * math.sin(2 * math.pi * j / seg), z)))
        vs.append(ring)
    for a, b in zip(vs, vs[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if lid and prof[-1][0] > .0005: bm.faces.new(vs[-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def strip(name, a, b, wide, n):                 # a length of tape, on edge
    bm = bmesh.new(); d = (Vector(b) - Vector(a)).normalized(); p = Vector((-d.y, d.x)) * .0025
    vs = [bm.verts.new((*(Vector(q) + p * s), n + z)) for q, s, z in ((a, -1, 0), (b, -1, 0), (b, 1, 0), (a, 1, 0), (a, -1, wide), (b, -1, wide), (b, 1, wide), (a, 1, wide))]
    for f in ((4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)): bm.faces.new([vs[i] for i in f])
    return obj(name, bm)
def tube(name, pts, r, seg=10, fine=8):         # a cable through points, evenly smooth
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1], *P, P[-1] * 2 - P[-2]]; line = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(fine): t = j / fine; line.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    line.append(P[-2]); bm = bmesh.new(); rings = []; up = None
    for i, p in enumerate(line):
        d = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized(); up = d.orthogonal().normalized() if up is None else (up - d * up.dot(d)).normalized(); side = d.cross(up)
        rings.append([bm.verts.new(p + up * r * math.cos(2 * math.pi * k / seg) + side * r * math.sin(2 * math.pi * k / seg)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    return obj(name, bm)
# ---------- artwork ----------
def lit_paper(w, h, color=(255, 180, 88)):
    yy, xx = np.mgrid[0:h, 0:w]; k = np.clip(1.06 - .5 * np.hypot((xx / w - .5) * 1.15, yy / h - .62) ** 1.6 * 1.7, .3, 1)[..., None]; return Image.fromarray((np.array(color) * k).astype(np.uint8))
def vu(D, P, a, b, c, d, px):                   # scale and needle inside box a,b,c,d
    w = c - a; cx, cy = (a + c) / 2, b + (d - b) * .06; r = min(w * .46, (d - b) * .72); ln = lambda q: max(1, round(q * px)); ink, red = (48, 30, 18), (165, 38, 20)
    at = lambda q, z: P(cx + q * math.cos(math.radians(z)), cy + q * math.sin(math.radians(z)))
    for i in range(21): z = 140 - 5 * i; D.line([at(r, z), at(r * (1.13 if i % 4 == 0 else 1.07), z)], fill=red if i > 14 else ink, width=ln(.003))
    for lo, hi, col, q in ((40, 68, red, .006), (68, 140, ink, .003)): D.line([at(r, z) for z in range(lo, hi + 1, 2)], fill=col, width=ln(q))
    D.text(P(cx, cy + r * .5), 'VU', font=font(w * .1 * px), fill=ink, anchor='mm'); D.line([P(cx, b), at(r * 1.02, 134)], fill=(25, 16, 10), width=ln(.0035))
def spun(px, tone=(1, .95, .87), lo=118):       # a lathe-turned metal disc
    yy, xx = np.mgrid[-px:px + 1, -px:px + 1]; an = np.arctan2(yy, xx); rr = np.hypot(xx, yy)
    v = lo + 95 * np.abs(np.cos(an + .9)) ** 7 + 52 * np.abs(np.cos(an - .5)) ** 9 + 9 * np.sin(rr * 1.9)
    return Image.fromarray(np.clip(np.dstack([v * t for t in tone]), 0, 255).astype(np.uint8)), Image.fromarray(((rr < px) * 255).astype(np.uint8))
# ---------- light, bake, export ----------
def area(loc, to, size, power, color):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def world(color, k):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; i = w.node_tree.nodes['Background'].inputs; i[0].default_value = (*color, 1); i[1].default_value = k
def cycles(n):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = n; S.cycles.use_denoising = True; S.view_settings.view_transform = 'Standard'; S.cycles.max_bounces = 4; return S
def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1: bpy.ops.object.join()
    parts[0].name = name; return parts[0]
def preview(path, box, n=24):                   # box: painting pixels
    S = cycles(n); S.render.resolution_x, S.render.resolution_y = W, H; S.render.film_transparent = True; S.render.use_border = True
    S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = box[0] / W, box[2] / W, 1 - box[3] / H, 1 - box[1] / H; S.render.filepath = str(path); bpy.ops.render.render(write_still=True)
def bake(objs, size, n, tmp, plain=()):         # objs share one picture; 'plain' ones get colour and soft shade only, since they turn
    S = cycles(n); img = bpy.data.images.new('bake', size, size, float_buffer=True)
    for o in objs: at = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = at; at.active_render = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.002, area_weight=0, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
    for m in {m for o in objs for m in o.data.materials}:
        i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = img; m.node_tree.nodes.active = i; u = m.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = 'bake'; m.node_tree.links.new(u.outputs[0], i.inputs[0])
    S.render.bake.view_from = 'ACTIVE_CAMERA'; S.render.bake.margin = 5
    def run(which, **k):
        bpy.ops.object.select_all(action='DESELECT')
        for o in which: o.select_set(True)
        bpy.context.view_layer.objects.active = which[0]; S.render.bake.use_clear = True; bpy.ops.object.bake(**k); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1].copy()
    a = run([o for o in objs if o not in plain], type='COMBINED')[..., :3]
    if plain:
        S.cycles.samples = 1; c = run(list(plain), type='DIFFUSE', pass_filter={'COLOR'}); S.cycles.samples = 48; ao = run(list(plain), type='AO')[..., :1]
        a = np.where(c[..., :3].sum(-1, keepdims=True) > 1e-5, c[..., :3] * (.25 + .75 * ao), a)
    np.save(tmp / 'bake.npy', a.astype(np.float16))
def export(objs, place, path, turning=(), more=None, pushing=()):    # pushing: {name: (moves fully inside this radius, not at all past this one)}      # turning: {name: (pivot, axis) in own frame}
    out, meta = b'', []
    for o in objs:
        me = o.data; me.calc_loop_triangles(); uv = me.uv_layers['bake'].data; seen, V, I = {}, [], []
        for tri in me.loop_triangles:
            for li in tri.loops:
                vi = me.loops[li].vertex_index; q = uv[li].uv; k = (vi, round(q.x, 5), round(q.y, 5))
                if k not in seen: seen[k] = len(V); V.append((*place.page(me.vertices[vi].co), q.x, 1 - q.y))
                I.append(seen[k])
        V = np.array(V, np.float32); assert len(V) < 65536; lo, hi = V[:, :3].min(0), V[:, :3].max(0)
        q = np.round((V[:, :3] - lo) / (hi - lo) * 65535).astype(np.uint16); t = np.round(np.clip(V[:, 3:], 0, 1) * 65535).astype(np.uint16)
        d = {'name': o.name, 'at': len(out), 'corners': len(V), 'n': len(I), 'lo': [round(float(x), 5) for x in lo], 'size': [round(float(x), 5) for x in hi - lo]}
        if o.name in turning: d['pivot'] = [round(x, 5) for x in place.page(turning[o.name])]; d.update({k: [round(x, 5) for x in place.carry(v)] for k, v in (('x', place.ex), ('y', place.ez), ('out', -place.ey))})
        if o.name in pushing: d['push'] = [round(x, 5) for x in pushing[o.name]]
        out += np.hstack([q, t, np.zeros((len(q), 1), np.uint16)]).astype('<u2').tobytes() + np.array(I, '<u2').tobytes(); out += b'\0' * (-len(out) % 4); meta.append(d); print(d['name'], 'corners', len(V), 'triangles', len(I) // 3)
    path.with_suffix('.bin').write_bytes(out); path.with_suffix('.json').write_text(json.dumps({'parts': meta, **(more or {})}))
def pack(tmp, out, deepen=.16, tone=(1.03, .985, .95), quality=86):
    import cv2
    a = np.clip(np.load(tmp / 'bake.npy').astype(np.float32), 0, None); s = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-8), 1 / 2.4) - .055)
    s = np.clip(s, 0, 1); s = np.clip((s - 2 * deepen * s * (1 - s) * (1 - 1.1 * s)) * np.array(tone, np.float32), 0, 1); Image.fromarray(cv2.bilateralFilter((s * 255).astype(np.uint8), 5, 14, 2)).save(out, quality=quality, method=6)
