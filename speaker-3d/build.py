"""The left speaker as a real object; the page mirrors it for the right one. python3 build.py preview|bake [samples]"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'solid'))
from kit import *
TMP = pathlib.Path('/tmp/spk'); TMP.mkdir(exist_ok=True); ART = pathlib.Path(__file__).parent.parent / 'look-around/art'
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24
want = np.array([375, 435.5, 553.6, 430, 552.6, 144.5, 375, 128]); AIM, FAR, FOC = (464, 470), 5.0, 1333.
def seen(p):
    x, y, turn, w, h = p; c, s = math.cos(turn), math.sin(turn); a, b = np.array([0, w, w, 0]), np.array([0, 0, h, h]); Z = FAR + a * s
    return np.stack([AIM[0] + FOC * (x + a * c) / Z, AIM[1] - FOC * (y + b) / Z], -1).ravel()
p = np.array([-.33, .13, .4, .72, 1.15])
for _ in range(100): r = seen(p) - want; J = np.stack([(seen(p + np.eye(5)[i] * 1e-4) - seen(p)) / 1e-4 for i in range(5)], 1); p = p - .5 * np.linalg.lstsq(J, r, rcond=None)[0]
print('box', np.round(p, 3).tolist(), 'off by px', np.round(seen(p) - want, 1).tolist())
X, Hh = p[3], p[4]; place = Place((p[0], p[1], FAR), p[2], FOC, AIM, near=4.4); S = fresh(); C = lambda x, y, n=0: place.st(325 + x / 4, 115 + y / 4, n)
tall = lambda x, a, b, n=0: abs(C(x, a, n)[1] - C(x, b, n)[1]) / 2
I0, I1 = C(230, 700)[0], C(888, 700)[0]; J0, J1 = (C(232, 1240)[1] + C(888, 1235)[1]) / 2, (C(232, 88)[1] + C(888, 150)[1]) / 2
mid = (I0 + I1) / 2; W0 = (mid, C(572, 764)[1]); RW = min(tall(572, 448, 1080), (I1 - I0) / 2 - .012); T0 = (mid - .004, C(557, 302)[1]); RT = tall(557, 165, 440); print('woofer', round(RW, 3), 'tweeter', round(RT, 3))
art = Image.new('RGB', (8, 8)); wood = walnut('walnut up', 2); wood_x = walnut('walnut across', 0)
for m in (wood, wood_x):                       # a lighter, more orange walnut than the decks
    q = nodes(m)[2].inputs; q['Specular IOR Level'].default_value = .2; q['Coat Weight'].default_value = 0
    for e in q['Base Color'].links[0].from_node.color_ramp.elements: r, g, b, _ = e.color; e.color = (min(1, r * 1.6), g * 1.75, b * 1.7, 1)
baffle = mat('baffle', (.011, .0105, .010), rough=.7, spec=.18); bump(baffle, noise(baffle, 260, 3), .35, .002)
plastic = mat('plastic', (.024, .022, .021), rough=.42, spec=.4); rubber = mat('rubber', (.013, .012, .011), rough=.36, spec=.5); paper = mat('paper', (.3, .175, .095), rough=.7, spec=.15)
paint(paper, ramp(paper, noise(paper, 26, 6), [(.3, (.23, .125, .064)), (.7, (.36, .215, .12))])); steel = mat('steel', (.5, .42, .33), .9, .36); dark = mat('dark', (.004, .004, .004), rough=.8, spec=.1); dome = mat('dome', (.02, .017, .015), rough=.38, spec=.5)
parts = []
def keep(o, m, flat=True, smooth=True, angle=35, into=None):
    me = o.data; me.materials.clear(); me.materials.append(m)
    if flat: me.transform(FRONT)
    me.uv_layers.new(name='art')
    for f in me.polygons: f.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    (parts if into is None else into).append(o); return o
DEEP, OUT = .66, .028
for a, b, m in (((0, -OUT, 0), (I0, DEEP, Hh), wood), ((I1, -OUT, 0), (X, DEEP, Hh), wood), ((I0 - .003, -OUT, J1), (I1 + .003, DEEP, Hh - .001), wood_x), ((I0 - .003, -OUT, .001), (I1 + .003, DEEP, J0), wood_x)): keep(block('case', a, b, .006, 3), m, False)
ring = lambda c, r, k=72: [(c[0] + r * math.cos(2 * math.pi * i / k), c[1] + r * math.sin(2 * math.pi * i / k)) for i in range(k)]
q = (mid - .074, C(580, 1205)[1], mid + .074, C(580, 1128)[1])
keep(sheet('baffle', [(I0 - .004, J0 - .004), (I1 + .004, J0 - .004), (I1 + .004, J1 + .004), (I0 - .004, J1 + .004)], 0, [ring(W0, RW * .86), ring(T0, RT * .74), rrect(q, .012, 4)]), baffle, True, False)
keep(tunnel('port', [(rrect(q, .012, 4, .008), .004), (rrect(q, .012, 4), 0), (rrect(q, .01, 4, -.004), -.12)]), plastic); keep(sheet('portback', rrect(q, .01, 4), -.11), dark, True, False)
# woofer: metal ring, then everything that moves
keep(turned('ring', W0, [(RW, 0), (RW, .012), (RW * .975, .02), (RW * .92, .02), (RW * .895, .012), (RW * .88, -.012)], 96, lid=False), plastic, True, True, 40)
wo = []; roll = [(RW * (.895 - .135 * i / 14), -.006 + .024 * math.sin(math.pi * i / 14)) for i in range(15)]; keep(turned('surround', W0, roll, 96, lid=False), rubber, into=wo)
cone = []; rc, ri, deep = RW * .762, RW * .2, .135
for i in range(61): k = i / 60; cone.append((rc + (ri - rc) * k, -.006 - deep * (k ** .88) +   .0007 * math.sin(k * 60)))
keep(turned('cone', W0, cone, 96, lid=False), paper, True, True, 60, into=wo)
rd = RW * .245; keep(turned('cap', W0, [(rd * math.cos(a * math.pi / 28), -.006 - deep * .9 + rd * .62 * math.sin(a * math.pi / 28)) for a in range(14)] + [(0, -.006 - deep * .9 + rd * .62)], 48), dome, into=wo)
woofer = join(wo, 'woofer'); keep(turned('well', W0, [(RW * .87, -.02), (RW * .8, -.2), (0, -.2)], 40), dark)
# tweeter
pl = [(T0[0] + RT * math.copysign(abs(math.cos(a)) ** .72, math.cos(a)), T0[1] + RT * math.copysign(abs(math.sin(a)) ** .72, math.sin(a))) for a in [2 * math.pi * i / 72 for i in range(72)]]
keep(sheet('plate', pl, .012, [ring(T0, RT * .76)]), plastic, True, False); keep(tunnel('plateedge', [(pl, 0), (pl, .012)]), plastic)
keep(turned('horn', T0, [(RT * .76, .012), (RT * .73, .009), (RT * .62, -.02), (RT * .48, -.048), (RT * .36, -.062), (RT * .3, -.066)], 64, lid=False), plastic, True, True, 60)
tw = []; rt = RT * .31; keep(turned('edge', T0, [(rt * 1.05, -.066), (rt * 1.0, -.06), (rt * .93, -.062)], 40), rubber, into=tw); keep(turned('dome', T0, [(rt * .94 * math.cos(a * math.pi / 28), -.062 + rt * .72 * math.sin(a * math.pi / 28)) for a in range(14)] + [(0, -.062 + rt * .72)], 40), dome, into=tw); tweeter = join(tw, 'tweeter')
def screw(c, r, n=0): keep(turned('screw', c, [(r, n), (r * .94, n + .005), (r * .6, n + .007), (r * .5, n + .007), (r * .46, n + .002), (0, n + .002)], 14), steel)
for x, y in ((I0 + .055, J1 - .055), (I1 - .055, J1 - .055), (I0 + .055, J0 + .055), (I1 - .055, J0 + .055)): screw((x, y), .0125)
keep(turned('trim', (I0 + .07, C(305, 413)[1]), [(.017, 0), (.017, .01), (.012, .014), (.011, .006), (0, .006)], 20), plastic)
for i in range(8): a = math.pi / 4 * i + math.pi / 2; screw((W0[0] + RW * .945 * math.cos(a), W0[1] + RW * .945 * math.sin(a)), .0075, .02)
for a in (45, 135, 225, 315): screw((T0[0] + RT * .97 * math.cos(math.radians(a)), T0[1] + RT * .97 * math.sin(math.radians(a))), .0085, .012)
body = join(parts, 'speaker'); bm = bmesh.new(); bm.from_mesh(body.data); bm.normal_update()
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .92 and f.calc_center_median().y > .3 or f.normal.z < -.95 and f.calc_center_median().z < .01 or f.calc_area() < 1e-11], context='FACES'); bm.to_mesh(body.data); bm.free()

area((X * .62, -1.35, 2.75), (X / 2, 0, .45), .8, 33, (1, .7, .47)); area((X * .3, -1.5, -.5), (X / 2, 0, .4), .9, 1.5, (1, .5, .2)); area((X + 1.2, .5, 1.6), (X, .1, .7), .8, 7, (1, .62, .38)); area((X / 2, 1.8, 2.4), (X / 2, .3, Hh), 1.2, 6, (.5, .72, .9)); world((.055, .04, .03), .45)
sill = block('sill', (-3, -.25, -.1), (5, 3, 0)); sill.data.materials.append(mat('sill', (.1, .04, .018), rough=.4)); place.camera(S); sill.visible_camera = False
if MODE == 'preview': preview(TMP / 'preview.png', (320, 110, 570, 450), N)
else:
    bake([body, woofer, tweeter], 2048, N, TMP); piv = lambda c, n: Vector((c[0], -n, c[1]))
    # the right speaker: this one reflected about the painting's middle, then moved over 27.3 painting pixels
    export([body, woofer, tweeter], place, ART / 'speaker-3d', {'woofer': piv(W0, 0), 'tweeter': piv(T0, 0)}, {'mirror': round(27.3 / (H / 2) / F, 5)}, {'woofer': (RW * .74, RW * .89), 'tweeter': (RT * .29, RT * .33)}); pack(TMP, ART / 'speaker-3d.webp', .07, (1.17, 1.19, 1.16))
