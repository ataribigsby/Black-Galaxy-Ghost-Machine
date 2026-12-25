"""The room around the gear: desk, chair, window wall, and one shelf wall that the page mirrors.
python3 build.py preview|bake [samples] [which pieces]     Own frame: X right, Y away, Z up, eye at 0,0,0."""
import sys, pathlib, random; sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'solid'))
from kit import *
ART = pathlib.Path(__file__).parent.parent / 'look-around/art'
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24; ONLY = sys.argv[3:]
S = fresh(); place = Place((0, 0, 0), 0); rnd = random.Random(79)
def at(u, v, z): return (u / W * 2 - 1) * W / H / F * z, (1 - 2 * v / H) / F * z      # painting pixel at a depth -> across, up
def ax(u, z): return at(u, 0, z)[0]
def ay(v, z): return at(0, v, z)[1]
desk_y = lambda z: -.807 + (z - 4.4) * .1562
def desk_z(v): t = (v - 600) / 215; return 1 / ((1 - t) / 4.4 + t / 2.32)
sets = {'desk': [], 'chair': [], 'window': [], 'shelves': []}; now = 'desk'
def keep(o, m, smooth=True, angle=35, front=None):       # front: drawn flat (s,t,n), hung at this depth
    me = o.data; me.materials.clear(); me.materials.append(m)
    if front is not None: me.transform(Matrix.Translation((0, front, 0)) @ FRONT)
    me.uv_layers.new(name='art')
    for f in me.polygons: f.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    sets[now].append(o); return o
def beam(name, prof, a, b, bevel=0):                     # a (depth, height) outline run from x=a to x=b
    bm = bmesh.new(); vs = [[bm.verts.new((x, *p)) for p in prof] for x in (a, b)]; k = len(prof); bm.faces.new(vs[0][::-1]); bm.faces.new(vs[1])
    for i in range(k): bm.faces.new((vs[0][i], vs[0][(i + 1) % k], vs[1][(i + 1) % k], vs[1][i]))
    return obj(name, bm)
def dim(m, k):
    q = nodes(m)[2].inputs; q['Specular IOR Level'].default_value = .25; q['Coat Weight'].default_value = 0
    for e in q['Base Color'].links[0].from_node.color_ramp.elements: r, g, b, _ = e.color; e.color = (min(1, r * k[0]), g * k[1], b * k[2], 1)
    return m
steel = mat('steel', (.5, .47, .43), .9, .3); brass = mat('brass', (.36, .26, .12), .9, .42); dark = mat('dark', (.006, .005, .004), rough=.8, spec=.1); cord = mat('cord', (.014, .013, .012), rough=.36, spec=.5)

# ---------- desk ----------
top = mat('desk top', (.2, .08, .03), rough=.42, spec=.45); q = noise(top, 7, 12, (.5, 7.5, 7.5), 1.1); paint(top, ramp(top, q, [(.27, (.022, .008, .0036)), (.43, (.066, .0235, .009)), (.58, (.118, .043, .0165)), (.8, (.26, .11, .046))])); bump(top, noise(top, 16, 8, (.25, 5, 5)), .35, .004)
n, l, b = nodes(top); wear = ramp(top, noise(top, 7, 8, (.6, 1.6, 1)), [(.35, (.3, .3, .3)), (.7, (.58, .58, .58))]); l.new(wear, b.inputs['Roughness'])
oak = dim(walnut('drawer wood', 0), (1.0, 1.4, 1.25)); oak_up = dim(walnut('drawer wood up', 2), (1.0, 1.4, 1.25))
z0 = 2.32; T = .135; prof = [(4.8, desk_y(4.8)), (z0 + .05, desk_y(z0 + .05))] + [(z0 + .035 - .035 * math.sin(a), desk_y(z0) - .035 + .035 * math.cos(a)) for a in [math.pi / 2 * i / 5 for i in range(6)]] + [(z0 + .035 - .035 * math.cos(a), desk_y(z0) - T + .03 - .03 * math.sin(a)) for a in [math.pi / 2 * i / 4 for i in range(5)]] + [(z0 + .1, desk_y(z0) - T), (4.8, desk_y(4.8) - T)]
keep(beam('top', prof, -4.5, 4.5), top, True, 40)
zf = z0 + .075; yt = desk_y(z0) - T; yb = -2.5
def front(a, b, y1, y2, m, d=0, bev=.006): keep(block('front', (a, zf + d, y2), (b, zf + d + .06, y1), bev, 2), m)
for sgn, st1, st2, dr, hd in ((-1, 291, 317, (-60, 288), (94, 174)), (1, 1322, 1348, (1351, 1700), (1461, 1541))):
    a, b = ax(st1, zf), ax(st2, zf); front(a, b, yt - .01, yb, oak_up)
    a, b = (-4.5, ax(288, zf)) if sgn < 0 else (ax(1351, zf), 4.5); far = b - 1.02 if sgn < 0 else a + 1.02
    d0, d1 = (far, b) if sgn < 0 else (a, far); y = yt - .02
    for h in (.255, .3, .42): front(d0 + .004, d1 - .004, y, y - h + .012, oak, -.008, .009); y -= h
    s2 = (far - .08, far) if sgn < 0 else (far, far + .08); front(*s2, yt - .01, yb, oak_up); o2 = (-4.5, far - .08) if sgn < 0 else (far + .08, 4.5); front(*o2, yt - .01, yb, oak_up, .02)
    h0, h1 = ax(hd[0], zf - .04), ax(hd[1], zf - .04)
    for v in (897, 1010): c = ay(v, zf - .04); keep(slab('handle', rrect((h0, c - .036, h1, c + .036), .014, 4), 0, .042, .018, 4), cord, front=zf - .008)
keep(block('knee', (-4.5, 3.3, -3.2), (4.5, 3.34, desk_y(3.3) - .04)), dark, False)
def on_desk(u, v): z = desk_z(v); return ax(u, z), z
def lay(x, z, r): return Vector((x, z, desk_y(z) + r))
# microphone lead, looped a few times
(cx, cz), r = on_desk(131, 762), .0165; pts = []
for i in range(5 * 20 + 1):
    a = 2 * math.pi * i / 20 + .3; k = 1 - .085 * (i / 20) + .035 * math.sin(a * 2 + i / 20 * 1.7); pts.append(lay(cx + .43 * k * math.cos(a) + .012 * math.sin(i * .37), cz + .2 * k * math.sin(a), r + .012 * (i // 20) * (.6 + .4 * math.sin(a * 3 + 1))))
x1, zz = on_desk(290, 748); tail = [lay(x1 + .02, zz + .05, r), lay(x1 + .045, zz - .045, r), lay(*on_desk(285, 773), r)]
keep(tube('lead', pts[::-1] + [lay(cx + .455, cz + .05, r)] + tail[1:], r, 8, 3), cord, True, 60)
def rod(a, b, prof, m):          # a turned part lying along a line
    a, b = Vector(a), Vector(b); L = (b - a).length; o = turned('rod', (0, 0), [(q, t * L) for t, q in prof], 20); o.data.transform(Matrix.Translation(a) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()); return keep(o, m, True, 40)
A, B = lay(*on_desk(171, 783), .03), lay(*on_desk(270, 771), .03); rod(A, A.lerp(B, .36), [(0, .012), (.05, .017), (.3, .02), (.32, .017), (.6, .023), (.62, .02), (1, .026)], cord); rod(A.lerp(B, .36), A.lerp(B, .86), [(0, .03), (.05, .033), (.42, .033), (.45, .029), (.52, .029), (.55, .033), (.95, .033), (1, .029)], steel); rod(A.lerp(B, .86), B, [(0, .03), (.9, .03), (1, .024), (1, 0)], cord)
# coiled guitar lead and its plug
(cx, cz), R = on_desk(1590, 751), .034; pts = []; turns = 58
for i in range(turns * 9 + 1):
    k = i / (turns * 9); a = 2 * math.pi * k - 2.6; q = 2 * math.pi * turns * k; e = R * (1 + .1 * math.sin(a * 5)); x = cx + (.37 + e * math.cos(q)) * math.cos(a); z = cz + (.155 + e * math.cos(q) * .8) * math.sin(a); pts.append(Vector((x, z, desk_y(z) + R + .008 + e * math.sin(q))))
keep(tube('coil', pts, .0098, 6, 1), cord, True, 70)
A, B = lay(*on_desk(1394, 758), .022), lay(*on_desk(1492, 766), .024); rod(A, A.lerp(B, .46), [(0, 0), (.04, .008), (.12, .011), (.16, .007), (.2, .0105), (.95, .0105), (.95, .02), (1, .02)], steel); rod(A.lerp(B, .46), B, [(0, .021), (.6, .021), (.65, .016), (1, .013)], cord); keep(tube('link', [B, lay(*on_desk(1510, 767), .02), lay(*on_desk(1530, 764), .03)], .0095, 7, 5), cord)

# ---------- chair ----------
now = 'chair'; zc = 1.75
hide = mat('leather', (.2, .07, .03), rough=.46, spec=.5); paint(hide, ramp(hide, noise(hide, 4.5, 9, (1, 1, 1), .6), [(.28, (.05, .017, .008)), (.5, (.125, .043, .018)), (.74, (.24, .095, .043))])); bump(hide, noise(hide, 38, 8, (1, 1, 1), 1.2), .5, .007)
panel = mat('leather back', (.12, .045, .02), rough=.6, spec=.3); paint(panel, ramp(panel, noise(panel, 3.2, 9, (1, 1, 1), .5), [(.3, (.028, .0095, .0045)), (.55, (.07, .024, .0105)), (.78, (.125, .046, .02))])); bump(panel, noise(panel, 45, 7), .25, .003)
cxm, hw = (ax(484, zc) + ax(1156, zc)) / 2, (ax(1156, zc) - ax(484, zc)) / 2; ytop = ay(761, zc); ybot = ytop - 1.35
def outline(g, k=14):            # rounded shoulders, a slightly crowned top
    r, a, b = .2 - g, hw - g, ytop - g; P_ = []
    for i in range(k + 1): t = math.pi / 2 * i / k; P_.append((cxm + a - r + r * math.sin(math.pi / 2 - t), b - .03 - r + r * math.sin(t)))
    P_ += [(cxm + (a - r) * (1 - 2 * i / 12), b - .03 * ((1 - 2 * i / 12) ** 2)) for i in range(1, 12)]
    for i in range(k + 1): t = math.pi / 2 * i / k; P_.append((cxm - a + r - r * math.sin(t), b - .03 - r + r * math.cos(t)))
    return P_ + [(cxm - a, ybot + g), (cxm + a, ybot + g)]
prof = [(.0, -.1), (0, -.04), (.004, .0), (.018, .034), (.04, .052), (.066, .056), (.082, .046), (.09, .034)]
keep(tunnel('pad', [(outline(g), n_) for g, n_ in prof]), hide, True, 80, zc); keep(sheet('back', outline(.088), .034), panel, True, 40, zc)
ring = [Vector((x, zc - .04, y)) for x, y in outline(.09)]; keep(tube('piping', ring[:-2], .0065, 7, 2), hide, True, 80)
keep(slab('headside', outline(.004), -.16, -.09, 0), hide, True, 60, zc)
for u0, u1 in ((535, 576), (1074, 1115)):
    a, b = ax(u0, zc - .06), ax(u1, zc - .06); y = ay(861, zc - .06); keep(slab('bracket', rrect((a, ybot, b, y), .024, 5), .03, .068, .014, 4), brass, front=zc); keep(turned('bolt', ((a + b) / 2, ay(901, zc - .06)), [(.017, .066), (.0165, .074), (.011, .08), (0, .081)], 24), brass, front=zc)
for s in (-1, 1):                # the arm pads peeping out either side
    x = cxm + s * (hw + .035); o = block('arm', (x - .062, zc + .02, ay(873, zc) - .13), (x + .062, zc + .75, ay(873, zc)), .055, 6); keep(o, hide, True, 80)

# ---------- window wall ----------
now = 'window'; zw = 5.4
paintm = mat('painted steel', (.02, .024, .021), .15, .5, spec=.35); paint(paintm, ramp(paintm, noise(paintm, 1.6, 6, (1, 1, .4)), [(.3, (.012, .0145, .013)), (.7, (.028, .032, .028))])); trim = mat('trim', (.3, .27, .23), .85, .36); bronze = mat('bronze', (.22, .16, .1), .85, .4)
tunnel_in = tunnel; tunnel = lambda name, rings: tunnel_in(name, rings[::-1])      # listed from the glass outward, so turn them to face the room
ledgew = dim(walnut('ledge wood', 0), (1.25, 1.6, 1.4)); lower = dim(walnut('lower wall', 2), (.42, .62, .55))
q = (ax(398, zw), ay(408, zw), ax(1288, zw), ay(16, zw)); r = .352; X1 = 4.55; g = lambda k: rrect(q, r + k, 12, k)
keep(tunnel('rim', [(g(-.004), -.14), (g(0), .02), (g(.012), .034), (g(.035), .034), (g(.045), .02), (g(.05), .004)]), bronze, True, 40, zw)
keep(tunnel('gap', [(g(.05), .004), (g(.085), 0)]), paintm, True, 40, zw); keep(tunnel('rim2', [(g(.085), 0), (g(.09), .05), (g(.1), .06), (g(.125), .06), (g(.135), .05), (g(.14), .02)]), trim, True, 40, zw)
keep(tunnel('bevel', [(g(.14), .02), (g(.3), .03), (g(.33), .1), (g(.36), .11)]), paintm, True, 40, zw)
keep(sheet('wall', [(-X1, .1), (X1, .1), (X1, 6.2), (-X1, 6.2)], .11, [g(.36)] if q[1] - .36 > .1 else []), paintm, False, 0, zw) if q[1] - .36 > .1 else keep(sheet('wall', [(-X1, 6.2), (-X1, -.1), (X1, -.1), (X1, 6.2)], .11, [g(.36)]), paintm, False, 0, zw)
zl = 4.36; keep(block('ledge', (-4.5, zl, ay(447, zl)), (4.5, 5.42, ay(433, zl)), .014, 3), ledgew); keep(block('lower', (-4.5, 4.76, -1.0), (4.5, 4.8, ay(447, zl) + .03)), lower, False)
for x in (-2.55, -1.28, 0, 1.28, 2.55): keep(block('batten', (x - .012, 4.752, -.8), (x + .012, 4.77, .14), .003, 1), dark)

# ---------- shelf wall (left; the page reflects it) ----------
now = 'shelves'; xs = -4.45; ends = [4.9, 4.44, 3.98, 3.52, 3.06, 2.6, 2.14]; rows = [.26 + .87 * i for i in range(6)]; back = xs - .62
wood = dim(walnut('shelf wood', 1), (.6, 1.0, .9)); wood_up = dim(walnut('shelf wood up', 2), (.6, 1.0, .9)); inside = mat('inside', (.018, .012, .008), rough=.7, spec=.15); pillar = dim(walnut('pillar', 2), (1.0, 1.75, 1.5))
for y in rows: keep(block('board', (back, ends[-1], y - .03), (xs, ends[0] + .03, y + .03), .005, 1), wood)
for z in ends: keep(block('upright', (back, z - .02, rows[0]), (xs - .006, z + .02, rows[-1]), .004, 1), wood_up)
keep(sheet('shelfback', [(0, 0), (ends[0] - ends[-1], 0), (ends[0] - ends[-1], rows[-1] - rows[0]), (0, rows[-1] - rows[0])]), inside, False); o = sets[now][-1]; o.data.transform(Matrix.Translation((back + .01, ends[-1], rows[0])) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
SLEEVE = []
for i, c in enumerate(((.5, .35, .2), (.4, .27, .15), (.56, .42, .26), (.33, .2, .11), (.03, .035, .045), (.05, .07, .075), (.26, .055, .03), (.016, .014, .013), (.14, .12, .09))):
    m = mat('sleeve %d' % i, c, rough=.65, spec=.2); paint(m, ramp(m, noise(m, 30, 6, (1, 3, .22)), [(.3, tuple(v * .55 for v in c)), (.6, c), (.8, tuple(min(1, v * 1.25 + .02) for v in c))])); SLEEVE.append(m)
piles = {i: [] for i in range(9)}
for y in rows[:-1]:
    for z2, z1 in zip(ends, ends[1:]):
        z = z1 + .024; full = z1 + (z2 - z1) * rnd.choice((.97, .97, .86, .7, .93)); lean = 0
        while z < full - .03:
            t = rnd.choice((.012, .015, .018, .018, .022, .028)); hgt = rnd.uniform(.64, .7) if rnd.random() > .12 else rnd.uniform(.56, .63); out = rnd.uniform(.0, .045) + (.05 if rnd.random() < .07 else 0); lean = .13 * max(0, (z - z1) / (z2 - z1) - .55) if full < z1 + (z2 - z1) * .95 else rnd.uniform(-.004, .01)
            piles[rnd.choices(range(9), (18, 16, 12, 9, 10, 8, 5, 10, 8))[0]].append((z, t * .93, y + .03, hgt, xs - .035 - out, lean)); z += t
for i, pile in piles.items():
    bm = bmesh.new()
    for z, t, y, hgt, x, lean in pile:
        v = [bm.verts.new((x - d, z + a + lean * k / .7, y + k)) for k in (0, hgt) for d, a in ((0, 0), (0, t), (.5, t), (.5, 0))]
        for f in ((0, 1, 5, 4), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7)): bm.faces.new([v[j] for j in f])
    keep(obj('records', bm), SLEEVE[i], False)
keep(block('side wall', (xs - .05, .6, -3.2), (xs - .01, 5.2, rows[0])), paintm, False); keep(block('return', (-5.1, ends[0] + .03, -.2), (ax(231, 5.05), 5.2, 6.2)), paintm, False); a, b = ax(231, 4.95), ax(270, 4.95)
keep(block('pillar', (a, 4.95, -.1), (b, 5.35, 6.2), .035, 3), pillar); a, b = ax(299, 5.2), ax(314, 5.2); keep(block('strip', (a, 5.2, -.1), (b, 5.4, 6.2), .03, 4), trim); a = ax(347, 5.25); keep(block('strip2', (a, 5.25, .2), (a + .035, 5.3, 6.2), .012, 3), trim)

for k in sets: sets[k] = join(sets[k], k)
bm = bmesh.new(); bm.from_mesh(sets['desk'].data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-11 or f.normal.z < -.98 and f.calc_center_median().z > desk_y(z0) - T + .02 and f.calc_area() > 1], context='FACES'); bm.to_mesh(sets['desk'].data); bm.free()

# ---------- the finished gear stands in, unseen, to cast shadows ----------
def stand_in(name):
    d = (ART / (name + '.bin')).read_bytes(); info = json.loads((ART / (name + '.json')).read_text()) if (ART / (name + '.json')).exists() else None
    if info: plist = info['parts']
    else: nv, ni, *box = struct.unpack('<2I6f', d[:32]); plist = [{'at': 32, 'corners': nv, 'n': ni, 'lo': box[:3], 'size': box[3:]}]
    for twin in ((0, 1) if info and 'mirror' in info else (0,)):
        for q in plist:
            v = np.frombuffer(d, '<u2', q['corners'] * 6, q['at']).reshape(-1, 6)[:, :3] / 65535 * np.array(q['size']) + np.array(q['lo']); f = np.frombuffer(d, '<u2', q['n'], q['at'] + q['corners'] * 12).reshape(-1, 3)
            if twin: v[:, 0] = info['mirror'] * v[:, 2] - v[:, 0]
            me = bpy.data.meshes.new(name); me.from_pydata([(a, c, b) for a, b, c in v], [], f.tolist()); o = bpy.data.objects.new('stand in', me); me.materials.append(ghost); S.collection.objects.link(o); o.visible_camera = False
ghost = mat('ghost', (.05, .035, .025), rough=.6)
for name in ('sequencer-3d', 'tape-deck-3d', 'rack-3d', 'speaker-3d'): stand_in(name)

# ---------- light ----------
area((-1.98, 3.95, .1), (-1.75, 3.3, -1.0), .3, 60, (1, .47, .12)); area((-1.55, 4.3, .12), (-1.3, 2.6, -1.0), .3, 34, (1, .47, .13))                    # the lamp glow beside the tape deck
area((.3, .6, 3.6), (.2, 3.0, -1.0), 1.8, 120, (1, .72, .48)); area((0, 1.2, 4.4), (0, 5.2, 2.0), 2.4, 78, (1, .74, .5))
area((-1.2, 2.8, 3.6), (-4.6, 3.9, 2.0), 1.0, 58, (1, .76, .5)); area((0, 6.4, 3.2), (0, 3.0, -.8), 2.6, 40, (.5, .72, .95)); area((-1.4, .9, -.1), (-.5, 1.7, -.8), .6, 4, (1, .55, .25)); world((.055, .04, .03), .35); place.camera(S)
bpy.context.scene.camera.data.clip_end = 200
if MODE == 'preview': preview('/tmp/room/preview.png', (0, 0, W, H), N)
else:
    LOOK = {'desk': (.03, (1.2, 1.14, 1.08)), 'chair': (.02, (1.22, 1.15, 1.08)), 'window': (.08, (1.1, 1.06, 1.02)), 'shelves': (.08, (1.1, 1.05, .98))}
    size = {'desk': 3072, 'chair': 1536, 'window': 1536, 'shelves': 2048}
    for k in ONLY or list(sets):
        T_ = pathlib.Path('/tmp/room') / k; T_.mkdir(parents=True, exist_ok=True); o = sets[k]; bake([o], size[k], N, T_); export([o], place, ART / ('room-' + k), (), {'mirror': round(14 / (H / 2) / F, 5)} if k == 'shelves' else None); pack(T_, ART / ('room-' + k + '.webp'), *LOOK[k], 86); print('done', k, flush=True)
