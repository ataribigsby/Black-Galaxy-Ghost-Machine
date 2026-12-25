"""The tape deck as a real object. python3 build.py preview|bake [samples]"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'solid'))
from kit import *
TMP = pathlib.Path('/tmp/tape'); TMP.mkdir(exist_ok=True); ART = pathlib.Path(__file__).parent.parent / 'look-around/art'
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24
# Find the lens, the box and the two reels that land on the painted ones.
want = np.array([25, 731, 426, 683, 426, 242, 26, 207.5, 38.8, 246.2, 339, 115.3, 261.2, 433.7, 347, 105], float)   # corners, then each reel: left, right, middle, half height
AIM, FAR, NF = (225, 470), 5.0, .15
def seen(p):
    x, y, turn, w, h, f, *reel = p; c, s = math.cos(turn), math.sin(turn)
    def px(a, b, n=0): X, Y, Z = x + a * c + n * s, y + b, FAR + a * s - n * c; return np.stack([AIM[0] + f * X / Z, AIM[1] - f * Y / Z], -1)
    q = px(np.array([0, w, w, 0]), np.array([0, 0, h, h])).ravel(); out = [*q]; an = np.linspace(0, 2 * np.pi, 181)
    for i in (0, 1): e = px(reel[i] + reel[2] * np.cos(an), reel[3] + reel[2] * np.sin(an), NF); lo, hi = e.min(0), e.max(0); out += [lo[0], hi[0], (lo[1] + hi[1]) / 2, (hi[1] - lo[1]) / 2]
    return np.array(out)
p = np.array([-.8, -1.0, .5, 1.9, 2.0, 1240, .5, 1.4, .45, 1.5]); weigh = np.array([1.] * 8 + [.8] * 8)
for _ in range(200):
    r = (seen(p) - want) * weigh; J = np.stack([(seen(p + np.eye(10)[i] * 1e-4) - seen(p)) / 1e-4 * weigh for i in range(10)], 1); p = p - .5 * np.linalg.lstsq(J.T @ J + 1e-6 * np.eye(10), J.T @ r, rcond=None)[0]
print('box', np.round(p, 3), 'off by px', np.round(seen(p) - want, 1).tolist())
X, Hh = p[3], p[4]; place = Place((p[0], p[1], FAR), p[2], p[5], AIM, near=2.82); st = place.st; S = fresh()
size = lambda u, v, px, n=0: abs(st(u, v + px, n)[1] - st(u, v - px, n)[1]) / 2          # a painted radius, in object units
PX = 900; art = Image.new('RGB', (int(X * PX), int(Hh * PX)), (148, 137, 124)); D = ImageDraw.Draw(art); P = lambda s, t: (s * PX, (Hh - t) * PX)
dia = Image.new('RGB', art.size); DD = ImageDraw.Draw(dia)
ink = (38, 30, 25)
def label(s, t, text, k=.021): D.text(P(s, t), text, font=font(k * PX), fill=ink, anchor='mm')
def disc(c, r, lo=118): q = round(r * PX); im, m = spun(q, lo=lo); x, y = P(*c); art.paste(im, (round(x) - q, round(y) - q), m)
IN = (st(46, 470)[0], (st(48, 711)[1] + st(410, 672)[1]) / 2, st(410, 470)[0], (st(45, 230)[1] + st(410, 257)[1]) / 2)
seam = [(st(49, 560)[1] + st(410, 544)[1]) / 2, (st(50, 651)[1] + st(410, 619.5)[1]) / 2]
for t in seam: D.line([P(IN[0], t), P(IN[2], t)], fill=(40, 32, 27), width=5); D.line([P(IN[0], t - .006), P(IN[2], t - .006)], fill=(205, 192, 172), width=3)
def meter(l, r, top, bot): m = (l + r) / 2; return st(l, (top + bot) / 2)[0], st(m, bot)[1], st(r, (top + bot) / 2)[0], st(m, top)[1]
METERS = [meter(150, 246.5, 570, 635.5), meter(257, 344, 565, 627.5)]; faces = []
for q in METERS:
    k = (q[0] + .022, q[1] + .068, q[2] - .022, q[3] - .022); faces.append(k); x, y = P(k[0], k[3]); x2, y2 = P(k[2], k[1]); dia.paste(lit_paper(int(x2 - x) + 1, int(y2 - y) + 1), (int(x), int(y))); vu(DD, P, *k, PX)
BIG = [st(107, 604), st(381, 586)]; ROW = [st(147.5, 670.5), st(236, 663), st(285, 658), st(338, 652), st(386, 643)]
low = sum(c[1] for c in ROW) / 5; ROW = [(c[0], low) for c in ROW]; JACK, LAMP, TOG = [(st(u, v)[0], low) for u, v in ((81, 678), (112, 673), (194, 666))]
mid = (BIG[0][1] + BIG[1][1]) / 2; BIG = [(c[0], mid) for c in BIG]
for c, name in zip(BIG, ('INPUT', 'OUTPUT')):
    for i in range(11): a = math.radians(225 - 27 * i); D.line([P(c[0] + .118 * math.cos(a), c[1] + .118 * math.sin(a)), P(c[0] + .14 * math.cos(a), c[1] + .14 * math.sin(a))], fill=ink, width=5)
    label(c[0], c[1] + .165, name); disc(c, .078, 105)
for c, name in zip(ROW, ('SPEED', 'BIAS', 'BASS', 'TREBLE', 'MONITOR')):
    label(c[0], c[1] + .088, name, .017); disc(c, .038)
    for i in range(7): a = math.radians(225 - 45 * i); D.line([P(c[0] + .062 * math.cos(a), c[1] + .062 * math.sin(a)), P(c[0] + .07 * math.cos(a), c[1] + .07 * math.sin(a))], fill=ink, width=3)
for c, name in ((JACK, 'PHONES'), (LAMP, 'POWER'), (TOG, 'TAPE')): label(c[0], c[1] + .088, name, .017)
ROLL = [((*st(139, 499), size(139, 499, 19)), .1), ((*st(95, 479), size(95, 479, 9)), .07), ((*st(175, 525), size(175, 525, 10)), .07), ((*st(290, 525), size(290, 525, 9)), .07), ((*st(317, 522), size(317, 522, 11)), .075), ((*st(347, 482), size(347, 482, 14)), .09), ((*st(347, 513), size(347, 513, 15)), .09), ((*st(374, 474), size(374, 474, 7.5)), .07)]
for (s, t, r), n in ROLL: disc((s, t), r * .93)
HEAD = (*st(192, 507, .06), *st(322, 459, .06)); disc_y = HEAD
D.rectangle([*P(HEAD[0], HEAD[3]), *P(HEAD[2], HEAD[1])], fill=(140, 129, 117))
art.save(TMP / 'art.png'); dia.save(TMP / 'dial.png')

wood = walnut('walnut up', 2); wood_x = walnut('walnut across', 0)
for m in (wood, wood_x): i = nodes(m)[2].inputs; i['Specular IOR Level'].default_value = .16; i['Coat Weight'].default_value = 0
alu = mat('alu', (.4, .36, .32), .55, .42); n, l, b = nodes(alu); pic = picture(alu, TMP / 'art.png', None)
fine = ramp(alu, noise(alu, 55, 5, (.05, 1, 6)), [(.3, (.82, .82, .82)), (.7, (1.1, 1.08, 1.05))]); mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.clamp_result = False; l.new(pic, mx.inputs[6]); l.new(fine, mx.inputs[7]); l.new(mx.outputs[2], b.inputs['Base Color']); bump(alu, noise(alu, 55, 3, (.05, 1, 6)), .08, .002)
face = mat('face', (.5, .5, .5), 0, .5, spec=.3); picture(face, TMP / 'art.png', 'Base Color')
steel = mat('steel', (.5, .46, .41), .9, .34); dark = mat('dark', (.014, .012, .011), rough=.4, spec=.3); rubber = mat('rubber', (.02, .018, .017), rough=.42, spec=.35)
dial = mat('dial', (0, 0, 0), rough=.6); picture(dial, TMP / 'dial.png', 'Emission Color'); nodes(dial)[2].inputs['Emission Strength'].default_value = .95
lamp = mat('lamp', (.8, .2, .02), rough=.3, emit=(1, .2, .025), power=1.5); ribbon = mat('ribbon', (.035, .018, .011), rough=.4)

parts = []
def keep(o, m, flat=True, smooth=True, angle=35, into=None):
    me = o.data; me.materials.clear(); me.materials.append(m)
    if flat: me.transform(FRONT)
    uv = me.uv_layers.new(name='art')
    for lp in me.loops: q = me.vertices[lp.vertex_index].co; uv.data[lp.index].uv = (q.x / X, q.z / Hh)
    for f in me.polygons: f.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    (parts if into is None else into).append(o); return o
DEEP, OUT = .78, .035
for a, b_, m in (((0, -OUT, 0), (IN[0] - .008, DEEP, Hh), wood), ((IN[2] + .008, -OUT, 0), (X, DEEP, Hh), wood), ((IN[0] - .012, -OUT, IN[3] + .008), (IN[2] + .012, DEEP, Hh - .001), wood_x), ((IN[0] - .012, -OUT, 0.001), (IN[2] + .012, DEEP, IN[1] - .008), wood_x)): keep(block('case', a, b_, .009, 3), m, False)
keep(block('gap', (IN[0] - .02, .02, IN[1] - .02), (IN[2] + .02, .03, IN[3] + .02)), dark, False, False)
keep(slab('plate', rrect(IN, .008, 3), -.01, 0, .003, 2), alu)
# head cover and the black bridge under it
bridge = [st(u, v) for u, v in ((113, 519), (150, 531), (194, 542), (322, 536), (352, 520), (352, 497), (176, 497), (120, 511))]
keep(slab('bridge', bridge, 0, .03, .006, 2), dark)
keep(slab('cover', rrect(HEAD, .02, 4), .012, .15, .014, 3), alu)
for (s, t, r), h in ROLL:
    keep(turned('roller', (s, t), [(r * 1.08, 0), (r * 1.08, .012), (r * .8, .016), (r * .8, h * .55), (r, h * .58), (r, h * .94), (r * .94, h), (0, h)], 40), steel, True, True, 40)
    keep(sheet('rollerface', [(s + r * .93 * math.cos(a * math.pi / 18), t + r * .93 * math.sin(a * math.pi / 18)) for a in range(36)], h + .0012), face, True, False)
g = st(382.5, 520); keep(block('guide', (g[0] - .016, g[1] - .06, 0), (g[0] + .016, g[1] + .06, .05), .008), steel)
for q, k in zip(METERS, faces):
    keep(tunnel('bezel', [(rrect(q, .01, 3), 0), (rrect(q, .01, 3), .026), (rrect(q, .01, 3, -.005), .031), (rrect(k, .006, 3, .004), .031), (rrect(k, .005, 3), .026), (rrect(k, .005, 3), .006)]), dark, True, True, 50)
    keep(sheet('dial', rrect(k, .005, 3), .007), dial, True, False); keep(turned('dot', ((q[0] + q[2]) / 2, q[1] + .034), [(.009, .03), (.008, .035), (0, .036)], 16), steel)
for c in BIG:
    keep(turned('skirt', c, [(.104, 0), (.104, .018), (.098, .026), (.088, .028), (.086, .05), (.084, .052)], 56), rubber); keep(turned('grip', c, [(.084, .05), (.083, .118), (.08, .124), (0, .125)], 64, .03, (.052, .12)), steel, True, True, 25)
    keep(sheet('cap', [(c[0] + .078 * math.cos(a * math.pi / 24), c[1] + .078 * math.sin(a * math.pi / 24)) for a in range(48)], .126), face, True, False)
for c in ROW:
    keep(turned('small', c, [(.054, 0), (.054, .01), (.047, .014), (.045, .075), (.041, .08), (0, .081)], 44, .035, (.012, .076)), steel, True, True, 25)
    keep(sheet('cap', [(c[0] + .038 * math.cos(a * math.pi / 18), c[1] + .038 * math.sin(a * math.pi / 18)) for a in range(36)], .082), face, True, False)
keep(turned('jack', JACK, [(.045, 0), (.045, .02), (.038, .028), (.024, .028), (.022, .006), (0, .006)], 30), dark); keep(turned('jackring', JACK, [(.05, 0), (.05, .012), (.044, .015)], 30), steel)
keep(turned('ring', LAMP, [(.031, 0), (.031, .014), (.023, .018), (.022, .008)], 28), steel); keep(turned('bulb', LAMP, [(.022, .008), (.02, .026), (.011, .034), (0, .036)], 24), lamp)
keep(turned('nut', TOG, [(.026, 0), (.026, .014), (.014, .018), (.012, .02)], 6), steel, True, False); o = turned('stick', (0, 0), [(.009, 0), (.013, .07), (.011, .078), (0, .08)], 16); o.data.transform(Matrix.Translation((*TOG, .012)) @ Matrix.Rotation(-.55, 4, 'X')); keep(o, steel)
for u, v in ((58, 239.5), (407, 263), (59.5, 697.5), (404.5, 662), (403, 534), (403, 552), (245, 259)): keep(turned('screw', st(u, v), [(.014, 0), (.013, .005), (.008, .007), (.0065, .007), (.006, .002), (0, .002)], 16), steel)

# ---------- reels: metal with three windows, tape wound between ----------
NB = .082; REELS = []; turning = {}
brushed = mat('brushed', (.6, .54, .47), rough=.6); wound = mat('wound', (.03, .016, .01), rough=.5); hubm = mat('hub', (.42, .38, .33), rough=.6)
spots = [((p[6], p[9], 0), 90, .86), ((p[7], p[9], 0), 78, .7)]; high, R0 = p[9], min(p[8], (p[7] - p[6]) / 2 - .008); print('reel radius', round(R0, 3))
circle = lambda c, r, k=96: [(c[0] + r * math.cos(2 * math.pi * i / k), c[1] + r * math.sin(2 * math.pi * i / k)) for i in range(k)]
def window(c, mid, r0, r1, half=18.5, soft=.022):       # a wedge with rounded corners
    pts = []
    for r, a, da in ((r1, mid + half, 1), (r1, mid - half, -1), (r0, mid - half, -1), (r0, mid + half, 1)):
        rr = r - soft if r == r1 else r + soft; aa = math.radians(a) - da * soft / rr; cx, cy = c[0] + rr * math.cos(aa), c[1] + rr * math.sin(aa); base = {(r1, 1): 0, (r1, -1): -90, (r0, -1): 180, (r0, 1): 90}[(r, da)]
        pts += [(cx + soft * math.cos(math.radians(mid + base + 90 * i / 5)), cy + soft * math.sin(math.radians(mid + base + 90 * i / 5))) for i in ((0, 1, 2, 3, 4, 5) if da < 0 or True else ())][::-1]
    return pts
for k, ((s, t, _), start, full) in enumerate(spots):
    c = (s, high); r = R0; own = []; holes = [window(c, start + 120 * i, r * .37, r * .85) for i in range(3)]
    for z, up in ((NF, 1), (NB, 0)):
        keep(sheet('flange', circle(c, r - .004), z, holes), brushed, True, False, into=own)
        keep(tunnel('edge', [(circle(c, r - .004), z), (circle(c, r), z - .003), (circle(c, r), z - .007), (circle(c, r - .004), z - .01)]), hubm, into=own)
        if up:
            for q in holes: keep(tunnel('cut', [(q, z), (q, z - .01)]), hubm, into=own)
    keep(turned('wound', c, [(r * full, NB + .004), (r * full, NF - .012), (r * .3, NF - .012)], 72), wound, into=own)
    keep(turned('hub', c, [(r * .285, NF), (r * .283, NF + .006), (r * .27, NF + .009), (r * .17, NF + .009)], 60), hubm, into=own)
    keep(turned('knob', c, [(r * .17, NF + .006), (r * .165, NF + .03), (r * .12, NF + .05), (r * .085, NF + .075), (r * .08, NF + .095), (r * .06, NF + .1), (r * .055, NF + .09), (0, NF + .09)], 40), rubber, into=own)
    for i in range(6): a = math.radians(start + 60 * i); keep(turned('pin', (c[0] + r * .225 * math.cos(a), c[1] + r * .225 * math.sin(a)), [(.009, NF + .012), (.006, NF + .013), (0, NF + .013)], 12), rubber, into=own)
    keep(turned('spindle', c, [(r * .16, 0), (r * .16, NB)], 30), steel)
    m = join(own, 'reel %d' % (k + 1)); REELS.append(m); turning[m.name] = Vector((c[0], -NF, c[1]))
    edge = lambda a, q=r * full: (c[0] + q * math.cos(math.radians(a)), c[1] + q * math.sin(math.radians(a)))
    (sa, ta, ra), h = ROLL[1] if k == 0 else ROLL[7]; keep(strip('tape', edge(212 if k == 0 else -32), (sa - ra * .5 if k == 0 else sa - ra * .2, ta + ra * .5), .018, .1), ribbon, True, False)
path = [ROLL[i][0] for i in (1, 0, 2)]; keep(strip('tape', (path[0][0], path[0][1] - path[0][2] * .8), (path[1][0] - path[1][2] * .6, path[1][1] + path[1][2] * .6), .03, .035), ribbon, True, False)
keep(strip('tape', (ROLL[0][0][0] + ROLL[0][0][2] * .7, ROLL[0][0][1] + ROLL[0][0][2] * .5), (HEAD[0], HEAD[1] + .08), .03, .035), ribbon, True, False); keep(strip('tape', (HEAD[2], HEAD[1] + .1), (ROLL[5][0][0] - ROLL[5][0][2] * .6, ROLL[5][0][1]), .03, .035), ribbon, True, False)
body = join(parts, 'deck'); bm = bmesh.new(); bm.from_mesh(body.data); bm.normal_update()
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .9 or f.normal.z < -.95 and f.calc_center_median().z < .01 or f.calc_area() < 1e-10], context='FACES'); bm.to_mesh(body.data); bm.free()

area((X + .9, -1.1, .2), (X * .6, 0, .7), .7, 24, (1, .45, .13)); area((X * .2, -2.8, 2.7), (X / 2, 0, 1.0), 1.6, 44, (1, .76, .55)); area((-1.4, -1.0, 2.4), (.1, .2, 1.2), 1.0, 5, (1, .68, .46)); area((X / 2, 2.5, 3.4), (X / 2, .3, Hh), 1.5, 6, (.55, .72, .85)); world((.055, .04, .03), .5)
desk = block('desk', (-4, -4, -.1), (6, 4, 0)); desk.data.materials.append(mat('desk', (.13, .05, .02), rough=.4)); place.camera(S); desk.visible_camera = False
def live():                                             # where the needles and the record lamp go
    at = lambda s, t, n: [round(v, 5) for v in place.page((s, -n, t))]; box = lambda q, n: [at(q[0], q[1], n), at(q[2], q[1], n), at(q[2], q[3], n), at(q[0], q[3], n)]
    return {'spots': {'left': box(faces[0], .011), 'right': box(faces[1], .011)}, 'glows': [{'at': at(*LAMP, .04), 'r': .018, 'of': 'record'}]}
if MODE == 'spots': f = ART / 'tape-deck-3d.json'; j = json.loads(f.read_text()); j.update(live()); f.write_text(json.dumps(j)); sys.exit()
if MODE == 'preview': preview(TMP / 'preview.png', (0, 180, 450, 760), N)
else: bake([body, *REELS], 2560, N, TMP, REELS); export([body, *REELS], place, ART / 'tape-deck-3d', turning, live()); pack(TMP, ART / 'tape-deck-3d.webp', .24)
