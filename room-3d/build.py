"""The room itself: window wall, record shelves, desk, chair. python3 build.py preview|bake [samples] [part ...]
Everything is built straight in look-around's space, in Blender's order: X right, Y away from you, Z up, eye at 0,0,0.
The finished gear is loaded too, unseen, so it throws its shadows on the desk and sill."""
import sys, pathlib, random; sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'solid'))
from kit import *
TMP = pathlib.Path('/tmp/room'); TMP.mkdir(exist_ok=True); ART = pathlib.Path(__file__).parent.parent / 'look-around/art'
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24; ONLY = sys.argv[3:]
G = F * H / 2; place = Place((0, 0, 0), 0); S = fresh(); rnd = random.Random(1979)
X = lambda u, z: (u - W / 2) / G * z                 # painting pixel at a distance -> where that is
Y = lambda v, z: (H / 2 - v) / G * z
groups = {}
def keep(o, m, g, smooth=True, angle=35):
    me = o.data; me.materials.clear(); me.materials.append(m)
    for f in me.polygons: f.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    groups.setdefault(g, []).append(o); return o
def box(g, m, x0, x1, z0, z1, y0, y1, bevel=.006): return keep(block(g, (min(x0, x1), z0, min(y0, y1)), (max(x0, x1), z1, max(y0, y1)), bevel, 2), m, g)
def front(o): o.data.transform(FRONT); return o       # drawn flat as (across, up, toward you)
# ---------- materials ----------
def timber(name, along, tones, rough=.45, spec=.35, size=13, coat=0):
    m = mat(name, tones[1], rough=rough, spec=spec, coat=coat); k = [5, 5, 5]; k[along] = .45; j = [7, 7, 7]; j[along] = .3
    paint(m, ramp(m, noise(m, size, 9, k, 1.1), [(.28, tones[0]), (.45, tones[1]), (.6, tones[2]), (.78, tones[3])])); bump(m, noise(m, 45, 4, j), .3, .004); return m
DARKWOOD = [(.009, .0035, .0012), (.022, .009, .003), (.038, .016, .006), (.058, .025, .010)]
OAK = [(.03, .012, .003), (.07, .029, .008), (.115, .05, .015), (.17, .08, .025)]
TOP = [(.022, .007, .0025), (.075, .026, .009), (.14, .052, .018), (.26, .105, .038)]
dkx, dkz, dky = (timber('dark ' + 'xyz'[a], a, DARKWOOD) for a in (0, 2, 1)); oak = timber('oak', 2, OAK, .4)
top = timber('desktop', 0, TOP, .36, .5, 11); lip = timber('lip', 0, [(r * 1.25, g * 1.25, b * 1.2) for r, g, b in TOP], .42)
panel = mat('panel', (.006, .0055, .0045), rough=.6, spec=.2); black = mat('black', (.004, .0035, .003), rough=.8, spec=.1)
steel = mat('steel', (.62, .47, .32), .95, .42); rim = mat('rim', (.2, .17, .14), .9, .3); iron = mat('iron', (.03, .028, .026), .7, .4)
brass = mat('brass', (.26, .17, .075), .95, .4); rubber = mat('rubber', (.006, .006, .0065), rough=.3, spec=.5)
leather = mat('leather', (.10, .032, .014), rough=.4, spec=.4); L = noise(leather, 9, 12, distort=1.2)
paint(leather, ramp(leather, L, [(.25, (.05, .012, .004)), (.5, (.105, .028, .0085)), (.75, (.175, .05, .0165))])); bump(leather, noise(leather, 38, 8, (1.5, 1, .8), 2.2), .5, .01)
# ---------- the window wall ----------
ZW = 5.4
def rr(u0, v0, u1, v1, r, z, k=14): return rrect((X(u0, z), Y(v1, z), X(u1, z), Y(v0, z)), r / G * z, k)
sky = (398, 16, 1288, 408, 46)
keep(front(sheet('wall', [(-5.3, -1.2), (5.3, -1.2), (5.3, 5.8), (-5.3, 5.8)], -ZW, [rr(*sky, ZW)])), panel, 'wall', False)
grow = lambda d: (sky[0] - d, sky[1] - d, sky[2] + d, sky[3] + d, sky[4] + d)
keep(front(tunnel('reveal', [(rr(*grow(3), ZW + .5), -ZW - .5), (rr(*sky, ZW), -ZW + .02), (rr(*grow(1.5), ZW), -ZW + .05), (rr(*grow(5), ZW), -ZW + .05), (rr(*grow(6), ZW), -ZW + .02), (rr(*grow(7.5), ZW), -ZW + .02), (rr(*grow(8.5), ZW), -ZW + .075), (rr(*grow(12), ZW), -ZW + .075), (rr(*grow(13.5), ZW), -ZW)])), rim, 'wall', True, 50)
keep(front(tunnel('surround', [(rr(*grow(22), ZW), -ZW), (rr(*grow(23), ZW), -ZW + .1), (rr(*grow(30), ZW), -ZW + .1), (rr(*grow(31), ZW), -ZW)])), panel, 'wall', True, 50)
dim = timber('dim oak', 2, [(r * .7, g * .65, b * .6) for r, g, b in OAK], .5)
def post(m, u0, u1, z, deep, bevel=.01, lo=-1.1): box('wall', m, X(u0, z), X(u1, z), z, z + deep, lo, 5.9, bevel)
for a, b in ((232, 270), (1455, 1419)): post(dim, a, b, 5.06, .4, .012); post(oak, *((a + 25, b) if a < 836 else (b, b + 11)), 5.0, .4, .014); post(panel, *((a - 36, a + 1) if a < 836 else (a + 34, a - 1)), 5.22, .3)
for a, b in ((299, 312), (1389, 1377)): post(steel, a, b, 5.12, .1, .03); post(panel, *((a - 8, a + 2) if a < 836 else (a + 8, a - 2)), 5.26, .2)
for a, b in ((345, 350), (1343, 1338)): post(rim, a, b, 5.3, .12, .012)
sill = timber('sill', 0, [(r * 1.3, g * 1.2, b * 1.1) for r, g, b in DARKWOOD], .4)
ZS = 4.32; ST = .236
box('wall', sill, -4.75, 4.75, ZS, ZW, ST - .085, ST, .014); box('wall', dkx, -4.7, 4.7, ZS + .1, ZW, ST - .2, ST - .08, .01)
box('wall', rim, -3.6, 3.6, 5.18, 5.24, ST, Y(414, 5.18), .012); box('wall', dkx, -3.6, 3.6, 5.1, 5.18, ST, Y(424, 5.1), .012)
for i in range(-5, 5): box('wall', dkz, i * .93 + .02, i * .93 + .91, 5.28, ZW, -1.1, ST - .08, .012)          # boarding below the sill
box('wall', black, -7, 7, 1.6, 5.6, 5.6, 5.7, 0)
# ---------- records ----------
LEAN, RISE, FACE = .133, .103, 5.378                # the painter's shelves run toward (930, 398), not the painting's middle
paper = mat('sleeves', (1, 1, 1), rough=.55, spec=.3); n_, l_, b_ = nodes(paper); at = n_.new('ShaderNodeVertexColor'); at.layer_name = 'tone'
wear = ramp(paper, noise(paper, 30, 5, (1, 3, .25)), [(.3, (.45, .42, .4)), (.5, (.9, .88, .86)), (.72, (1.35, 1.3, 1.25))]); mx = n_.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
l_.new(at.outputs[0], mx.inputs[6]); l_.new(wear, mx.inputs[7]); l_.new(mx.outputs[2], b_.inputs['Base Color'])
SLEEVES = [((.36, .24, .15), 9), ((.27, .165, .095), 8), ((.48, .35, .24), 6), ((.17, .10, .06), 6), ((.012, .012, .014), 13), ((.012, .022, .032), 7), ((.17, .03, .016), 2), ((.03, .035, .03), 3), ((.30, .11, .045), 2)]
def shelves(g, side):
    kx = side * LEAN if side < 0 else -LEAN * .93; ks = lambda x, z: x + LEAN * z; base = -FACE if side < 0 else X(1672, 4.08) - LEAN * 4.08
    def put(o, m, smooth=True):
        for v in o.data.vertices: v.co.x += LEAN * v.co.y; v.co.z += RISE * v.co.y
        o.data.update(); return keep(o, m, g, smooth)
    s = 1 if side < 0 else -1                        # s: which way the room is
    ups = [5.2] + [4.714 - .43 * i for i in range(6)]; rows = [.095 + .82 * i for i in range(6)]; D = .62
    lo = lambda a, b: (min(a, b), max(a, b))
    for z in ups: x0, x1 = lo(base, base - s * D); put(block('up', (x0, z - .024, rows[0] - .07), (x1, z + .024, rows[-1] + .02), .005, 2), dkz)
    for r in rows: x0, x1 = lo(base + s * .012, base - s * D); put(block('board', (x0, ups[-1] - .03, r - .078), (x1, 5.24, r), .006, 2), dky)
    x0, x1 = lo(base + s * .012, base - s * D); put(block('cupboard', (x0, 1.9, -1.5), (x1, 5.24, rows[0] - .08), .008, 2), dkz); put(block('cornice', (x0, 1.9, rows[-1]), (x1, 5.24, 6), .02, 2), dkz)
    x0, x1 = lo(base - s * D, base - s * (D + .04)); put(block('back', (x0, 2, -1.2), (x1, 5.4, 5.4)), black)
    bm = bmesh.new(); tone = bm.loops.layers.color.new('tone')
    for r in rows[:-1]:
        for a, b in zip(ups[1:], ups):
            z = a + .03; end = b - .03 - (rnd.random() < .45) * rnd.uniform(.03, .1); lean = 0; far = b == 5.2
            if far: lean = -.1; z += .1; end = b - .06
            elif rnd.random() < .5: lean = rnd.uniform(-.03, .05)
            if r < 1 and rnd.random() < .12: end = a + .25
            while z < end:
                t = rnd.choice((.010, .012, .015, .018, .023) if r > .5 else (.018, .022, .027)); h = rnd.uniform(.655, .70); f = .03 + rnd.uniform(0, .007) - (rnd.random() < .05) * .012; d = .56; col = rnd.choices([c for c, k in SLEEVES], [k for c, k in SLEEVES])[0]; q = rnd.uniform(1.0, 1.8)
                xa, xb = base - s * f, base - s * (f + d); tl = lean + rnd.uniform(-.006, .006); vs = []
                for x in (xa, xb):
                    for zz, hh in ((z, 0), (z + t * .9, 0), (z + t * .9, h), (z, h)): zq = zz + tl * hh / .68; vs.append(bm.verts.new((x + LEAN * zq, zq, r + hh + RISE * zq)))
                for idx in ((0, 1, 2, 3), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)):
                    fc = bm.faces.new([vs[i] for i in idx])
                    for lp in fc.loops: lp[tone] = (*(min(1, c * q) ** (1 / 2.2) if 0 else min(1, c * q) for c in col), 1)
                z += t + .0008
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('records'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('records', me); S.collection.objects.link(o); keep(o, paper, g, False)
    cen = me.polygons[0]; 
    if cen.normal.x * s < 0: me.flip_normals()
shelves('shelf-left', -1); shelves('shelf-right', 1)
# ---------- the desk ----------
DY = -1.03; ZF = DY * G / (H / 2 - 815); D2 = 1 / G
def on(u, v): z = DY * G / (H / 2 - v); return Vector((X(u, z), z, DY))          # painting pixel -> spot on the desk
box('desk', top, -4.92, 4.92, ZF + .012, 5.32, DY - .1, DY, .012)
box('desk', lip, -4.92, 4.92, ZF, ZF + .06, Y(855, ZF), DY - .003, .016)
box('desk', dkx, -4.92, 4.92, ZF + .05, ZF + .11, DY - .2, DY - .1, .004)
ZD = 2.24
for s, ue, d0, d1, h0, h1 in ((-1, 318, -260, 290, 94, 174), (1, 1322, 1350, 1640, 1460, 1540)):
    xe = X(ue, ZD); far = s * 4.92; box('desk', dkz, xe, far, ZD + .02, 4.4, -3.2, DY - .1, .008); box('desk', dkz, xe, xe - s * -.07, ZD - .012, ZD + .1, -3.2, DY - .1, .006)
    cols = [(d0, d1, h0, h1)] + ([(1668, 1960, 1770, 1850)] if s > 0 else [])
    for a, b, p, q in cols:
        for k in range(3):
            y1, y0 = Y(866, ZD) - k * .5, Y(866, ZD) - .46 - k * .5; box('desk', lip if 0 else timber('drawer%d%d%d' % (s, k, a), 0, [(r * .8, g * .75, bb * .75) for r, g, bb in TOP], .45), X(a, ZD), X(b, ZD), ZD - .03, ZD + .05, y0, y1, .01)
            zh = ZD - .11; yc = Y(896, zh) - k * .5; xa, xb = X(p, zh), X(q, zh); box('desk', iron, xa, xb, ZD - .115, ZD - .075, yc - .034, yc + .034, .012)
            for x in (xa + .03, xb - .03): box('desk', iron, x - .012, x + .012, ZD - .08, ZD - .02, yc - .015, yc + .015, .003)
box('desk', black, X(318, ZD), X(1322, ZD), 3.4, 3.45, -3.2, DY - .1, 0); box('desk', black, -5, 5, 1.9, 5.3, -3.25, -3.2, 0)
# a wedge that fills in under the back of the sequencer, and a dark plinth under the rack
bm = bmesh.new(); vs = [bm.verts.new((x, z, y)) for x in (-1.345, 1.36) for z, y in ((2.93, DY - .004), (4.24, DY - .004), (4.24, -.80), (2.93, -1.012))]
for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([vs[i] for i in f])
SEQ = obj('wedge', bm)
# mic cable: loops lying on the desk, each a little out of step with the last
def lie(pts, r, m, seg=8, fine=5): return keep(tube('cable', pts, r, seg, fine), m, 'desk', True, 80)
c = on(148, 764); R = .0135; loops = []
for i in range(6 * 14 + 5):
    a = 2 * math.pi * i / 14 + .6; k = i / 14; w = 1 + .1 * math.sin(k * 2.3 + 1) - .035 * k; loops.append((c.x + .50 * w * math.cos(a) + .02 * math.sin(k * 5), c.y + .19 * w * math.sin(a) + .014 * math.cos(k * 3), DY + R + .011 * k + .008 * math.sin(a * 1.7 + k)))
lie(loops, R, rubber)
a, b = on(196, 786), on(272, 777); a.z = b.z = DY + .06; d = (b - a).normalized()
def plug(g, a, d, prof, m, seg=20):
    o = turned('plug', (0, 0), prof, seg); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); q.translation = a; o.data.transform(q); return keep(o, m, g, True, 40)
Ln = (b - a).length; plug('desk', a, d, [(.0, 0), (.026, 0), (.03, .006), (.03, Ln * .5), (.034, Ln * .52), (.034, Ln), (.029, Ln + .004), (.028, Ln - .02), (0, Ln - .02)], steel)
plug('desk', a - d * .09, d, [(0, 0), (.014, 0), (.017, .02), (.024, .095), (0, .095)], rubber)
lie([a - d * .08, a - d * .16 + Vector((0, .0, -.015)), a - d * .3 + Vector((0, .03, -.028)), a - d * .42 + Vector((0, .08, -.034))], R, rubber)
# curly cable: a spring wound round most of a ring
c = on(1585, 757); pts = []; turns = 46; rc = .042
for i in range(turns * 9 + 1):
    k = i / (turns * 9); a = math.radians(205 - 385 * k); q = 2 * math.pi * i / 9; ex, ey = math.cos(a), math.sin(a) * .55; w = 1 - .10 * k
    pts.append((c.x + (.31 * w + rc * math.cos(q)) * ex, c.y + (.31 * w + rc * math.cos(q)) * ey, DY + rc + .012 + rc * math.sin(q) + .06 * max(0, k - .75)))
lie(pts, .0115, rubber, 6, 3)
a, b = on(1475, 768), on(1398, 760); a.z = b.z = DY + .024; d = (b - a).normalized(); Ln = (b - a).length
plug('desk', a, d, [(0, 0), (.012, 0), (.021, .02), (.023, .05), (.023, Ln * .55), (.017, Ln * .58), (0, Ln * .58)], rubber); plug('desk', a + d * Ln * .57, d, [(0, 0), (.015, 0), (.015, .02), (.0085, .022), (.0085, Ln * .33), (.006, Ln * .345), (.0085, Ln * .37), (.004, Ln * .43), (0, Ln * .43)], steel)
lie([Vector(pts[0]), a - d * .06, a + d * .01], .0115, rubber)
# ---------- the chair ----------
ZC = 1.75; bow = lambda x: .10 * (x / .8) ** 2       # its back curves round you
def at_(u, v): 
    z = ZC
    for _ in range(6): z = ZC + bow(X(u, z) + .045)
    return Vector((X(u, z), Y(v, z)))
half = [(484, 1330), (484, 1180), (484, 1070), (484, 1000), (484, 950), (484, 920), (484, 895), (486, 868), (493, 820), (506, 792), (528, 773), (560, 764), (600, 763), (660, 767), (730, 771), (818, 773)]
right = [(906, 770), (976, 765), (1036, 759), (1076, 758), (1108, 766), (1131, 783), (1145, 812), (1151, 866), (1153, 895), (1153, 920), (1153, 950), (1153, 1000), (1153, 1070), (1153, 1180), (1153, 1330)]
P0 = [at_(u + 9 * (1 if u > 818 else -1) * min(1, abs(u - 818) / 250), v + 23 * max(0, min(1, (880 - v) / 80))) for u, v in half + right]; ln = []
for i in range(len(P0) - 1):
    a, b, c_, d = P0[max(i - 1, 0)], P0[i], P0[i + 1], P0[min(i + 2, len(P0) - 1)]
    for j in range(5): t = j / 5; ln.append(.5 * ((2 * b) + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3))
ln.append(P0[-1]); nr = []
for i in range(len(ln)): t = (ln[min(i + 1, len(ln) - 1)] - ln[max(i - 1, 0)]).normalized(); nr.append(Vector((-t.y, t.x)))
if nr[len(nr) // 2].y < 0: nr = [-q for q in nr]
wide = [.034 + .058 * max(0, q.y) ** 1.2 for q in nr]
def ring(i, inn, z): p = ln[i] - nr[i] * inn; return (p.x, ZC + bow(p.x) + z, p.y)
prof = [(1.16, .012), (1.09, .010), (1.05, -.004), (1.0, -.008), (.96, -.002), (.93, .012)] + [((1 - math.sin(t)) * .92, .012 + .125 * (1 - math.cos(t))) for t in [math.pi * k / 16 for k in range(1, 17)]]
bm = bmesh.new(); rows_ = [[bm.verts.new(ring(i, wide[i] * a, z + (.0 if a > .93 else 0))) for i in range(len(ln))] for a, z in prof]
for a, b in zip(rows_, rows_[1:]):
    for i in range(len(ln) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
keep(obj('roll', bm), leather, 'chair', True, 70)
def back(g, inn, z, m, bulge):                        # the flat inside, as rows across
    bm = bmesh.new(); k = len(ln); half_ = k // 2; rows = []
    e = [ln[i] - nr[i] * wide[i] * inn for i in range(k)]
    for i in range(half_ + 1):
        a, b = e[i], e[k - 1 - i]; r = []
        for j in range(25): t = j / 24; p = a.lerp(b, t); r.append(bm.verts.new((p.x, ZC + bow(p.x) + z + bulge * (1 - (2 * t - 1) ** 6), p.y)))
        rows.append(r)
    for a, b in zip(rows, rows[1:]):
        for j in range(24): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    o = obj('back', bm)
    if (o.data.polygons[200].normal.y > 0) == (inn > 1): o.data.flip_normals()      # the outside faces you, the inside faces the desk
    return keep(o, m, g, True, 70)
hide = leather.copy(); hide.name = 'hide'; e = nodes(hide)[2].inputs['Base Color'].links[0].from_node.color_ramp.elements
for q in e: r, g_, b_c, _ = q.color; q.color = (r * .36, g_ * .32, b_c * .28, 1)
nodes(hide)[2].inputs['Roughness'].default_value = .55
back('chair', 1.12, .012, hide, -.012); back('chair', .9, .262, leather, .05)
piping = [Vector(ring(i, wide[i] * 1.0, -.006)) for i in range(0, len(ln), 2)]; keep(tube('piping', piping, .0065, 8, 3), leather, 'chair', True, 80)
for u0, u1 in ((535, 576), (1073, 1112)):
    z = ZC + bow(X(u0, ZC)) - .05; x0, x1 = X(u0, z), X(u1, z); box('chair', brass, x0, x1, z, z + .05, -2.4, Y(862, z), .014); xm = (x0 + x1) / 2
    o = turned('screw', (0, 0), [(.017, 0), (.0165, .004), (.011, .0085), (0, .0095)], 24); o.data.transform(FRONT); o.data.transform(Matrix.Translation((xm + .002, z, Y(901, z)))); keep(o, brass, 'chair', True, 40); box('chair', black, xm - .010, xm + .014, z - .0105, z - .002, Y(901, z) - .002, Y(901, z) + .002, 0)
for s, u in ((-1, 455), (1, 1181)):
    z = 1.93; xo = X(u, z); o = block('arm', (min(xo, xo - s * .17), z, -1.30), (max(xo, xo - s * .17), z + .62, Y(871, z)), .055, 6); keep(o, leather, 'chair', True, 60)
    box('chair', brass, xo - s * .06, xo - s * .1, z + .2, z + .25, -2.4, -1.28, .008)
# ---------- the finished gear, for its shadows ----------
def loadgear():
    out = []; tones = {'sequencer': (.03, .025, .022), 'deck': (.16, .1, .07), 'reel 1': (.4, .33, .27), 'reel 2': (.4, .33, .27), 'rack': (.08, .055, .04), 'speaker': (.07, .03, .015), 'woofer': (.1, .07, .04), 'tweeter': (.02, .02, .02)}
    for name in ('speaker-3d', 'rack-3d', 'tape-deck-3d', 'sequencer-3d'):
        d = (ART / (name + '.bin')).read_bytes()
        if name == 'sequencer-3d': c, n = np.frombuffer(d, '<u4', 2); b = np.frombuffer(d, '<f4', 6, 8); L = [dict(at=32, corners=int(c), n=int(n), lo=b[:3], size=b[3:], name='sequencer')]
        else: L = json.loads((ART / (name + '.json')).read_text())['parts']
        for q in L:
            v = np.frombuffer(d, '<u2', q['corners'] * 6, q['at']).reshape(-1, 6)[:, :3] / 65535 * np.array(q['size']) + np.array(q['lo']); i = np.frombuffer(d, '<u2', q['n'], q['at'] + q['corners'] * 12).reshape(-1, 3)
            for tw in ((0, 1) if name == 'speaker-3d' else (0,)):
                p = v.copy()
                if tw: p[:, 0] = .03868 * p[:, 2] - p[:, 0]
                me = bpy.data.meshes.new(q['name']); me.from_pydata(p[:, [0, 2, 1]].tolist(), [], i.tolist()); o = bpy.data.objects.new('gear ' + q['name'], me); S.collection.objects.link(o); me.materials.append(mat('g' + q['name'], tones[q['name']], rough=.5)); out.append(o)
    return out
gear = loadgear()
keep(SEQ, timber('wedgewood', 1, DARKWOOD), 'desk'); keep(slab('plinth', [(2.36, 3.27), (3.30, 2.96), (3.80, 3.28), (2.92, 3.60)], DY - .002, -.985), black, 'desk', False)
parts = {g: join(o, g) for g, o in groups.items()}
# ---------- light ----------
def bulb(loc, power, color, r=.12):
    l = bpy.data.lights.new('b', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r; o = bpy.data.objects.new('b', l); o.location = loc; S.collection.objects.link(o); return o
exec((pathlib.Path(__file__).with_name('light.py')).read_text())
place.camera(S)
CAST = {g: o for g, o in parts.items()}
def tonecurve(a, tone=(1.02, .985, .95), deep=.13):
    a = np.clip(a, 0, None); s = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-8), 1 / 2.4) - .055); s = np.clip(s, 0, 1)
    return np.clip((s - 2 * deep * s * (1 - s) * (1 - 1.1 * s)) * np.array(tone, np.float32), 0, 1)
def trim(o):                                          # drop every face that no tilt can bring into view
    eyes = [Vector((x, 3.3 - 3.3 * math.cos(math.radians(16)), y)) for x in (-.95, -.5, 0, .5, .95) for y in (-.95, -.5, 0, .5, .95)]; bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    dead = [f for f in bm.faces if all(f.normal.dot(e - f.calc_center_median()) <= 0 for e in eyes)]; print(o.name, 'faces', len(bm.faces), 'unseen', len(dead)); bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free()
SHARE = {'black': .12, 'panel': .5, 'dim oak': .8, 'dark z': .6, 'dark x': .6, 'dark y': .6}      # how finely each material is drawn
def unwrap(o, islands=.0015):
    me = o.data; at = me.uv_layers.new(name='bake'); me.uv_layers.active = at; at.active_render = True
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0005, area_weight=0, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32); at = me.uv_layers['bake']; at.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    if o.name.startswith('shelf'):                    # everything facing the room is drawn as one flat picture; the rest packs in below
        s = 1 if o.name.endswith('left') else -1; k = .97 / 4.36; rest = []
        for f in me.polygons:
            c = f.center; y = c.z - RISE * c.y; flat = f.normal.x * s > .75 and .0 < y < 4.21 and me.materials[f.material_index].name != 'black'; w = SHARE.get(me.materials[f.material_index].name, .3)
            if flat:
                for li in f.loop_indices: p = me.vertices[me.loops[li].vertex_index].co; uv[li] = ((p.y - 2.5) * k + .005, (p.z - RISE * p.y + .08) * k + .01)
            else: uv[f.loop_start:f.loop_start + f.loop_total] *= w; rest.append(f.index)
        at.data.foreach_set('uv', uv.ravel()); keepers = set(rest)
        bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); eb = bmesh.from_edit_mesh(me)
        for f in eb.faces: f.select_set(f.index in keepers)
        bmesh.update_edit_mesh(me); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0012); bpy.ops.object.mode_set(mode='OBJECT')
        at = me.uv_layers['bake']; at.data.foreach_get('uv', u2 := np.empty(len(me.loops) * 2, np.float32)); u2 = u2.reshape(-1, 2); left = (5.26 - 2.5) * k + .012
        for i in rest: q = me.polygons[i]; a = slice(q.loop_start, q.loop_start + q.loop_total); uv[a] = u2[a] * (.995 - left, .99) + (left, .005)
        at.data.foreach_set('uv', uv.ravel()); print('flat reaches', left); return
    for f in me.polygons: uv[f.loop_start:f.loop_start + f.loop_total] *= SHARE.get(me.materials[f.material_index].name, 1)
    at.data.foreach_set('uv', uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=islands); bpy.ops.object.mode_set(mode='OBJECT')
def bakeone(o, size, n):
    trim(o); unwrap(o); S = cycles(n); img = bpy.data.images.new('bake', size, size, float_buffer=True)
    for m in o.data.materials:
        i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = img; m.node_tree.nodes.active = i; u = m.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = 'bake'; m.node_tree.links.new(u.outputs[0], i.inputs[0])
    S.render.bake.view_from = 'ACTIVE_CAMERA'; S.render.bake.margin = 4; S.render.bake.use_clear = True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    def run(**k): bpy.ops.object.bake(**k); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1, :, :3].copy()
    out = {'light': run(type='COMBINED').astype(np.float16)}
    if o.name in ('desk', 'wall', 'chair'): S.cycles.samples = 1; out['spot'] = run(type='POSITION'); S.render.bake.normal_space = 'OBJECT'; out['facing'] = run(type='NORMAL').astype(np.float16)
    np.savez(TMP / (o.name + '.npz'), **out); export([o], place, ART / ('room-' + o.name))
def seen():                                           # what the painter's eye lands on: how far away, and which part
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.use_denoising = False; S.render.resolution_x, S.render.resolution_y = W, H; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; S.render.film_transparent = False; world((0, 0, 0), 0)
    ids = {'desk': 1, 'wall': 2, 'chair': 3, 'shelf-left': 4, 'shelf-right': 5}
    for o in [o for o in S.objects if o.type == 'MESH']:
        for k in range(len(o.data.materials)):
            src = o.data.materials[k].name; m = bpy.data.materials.new('id'); m.use_nodes = True; nn, ll = m.node_tree.nodes, m.node_tree.links; nn.clear(); out = nn.new('ShaderNodeOutputMaterial'); em = nn.new('ShaderNodeEmission'); c = nn.new('ShaderNodeCombineColor'); cam = nn.new('ShaderNodeCameraData')
            c.inputs[1].default_value = ids.get(o.name, 9) if src not in ('rubber', 'steel') or o.name != 'desk' else 8; ll.new(cam.outputs['View Z Depth'], c.inputs[0]); ll.new(c.outputs[0], em.inputs[0]); ll.new(em.outputs[0], out.inputs[0]); o.data.materials[k] = m
    S.render.filepath = str(TMP / 'seen.exr'); bpy.ops.render.render(write_still=True); i = bpy.data.images.load(S.render.filepath); i.colorspace_settings.name = 'Non-Color'; a = np.empty(W * H * 4, np.float32); i.pixels.foreach_get(a); np.save(TMP / 'seen.npy', a.reshape(H, W, 4)[::-1, :, :2])
SIZE = {'desk': 3072, 'shelf-left': 3072, 'shelf-right': 3072}
if MODE == 'preview': preview(TMP / 'preview.png', (0, 0, W, H), N)
elif MODE == 'seen': seen()
else:
    for g in ONLY or parts: bakeone(parts[g], SIZE.get(g, 2048) // (1 if N > 4 else 2), N)          # 4 samples or fewer: a quick half-size draft
