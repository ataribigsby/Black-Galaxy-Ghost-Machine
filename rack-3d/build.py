"""The effects rack as a real object. python3 build.py preview|bake [samples]"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'solid'))
from kit import *
TMP = pathlib.Path('/tmp/rack'); TMP.mkdir(exist_ok=True); ART = pathlib.Path(__file__).parent.parent / 'look-around/art'
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'; N = int(sys.argv[2]) if len(sys.argv) > 2 else 24
want = np.array([1304.6, 679, 1650, 713, 1651, 207, 1305, 236]); AIM, FAR, FOC = (1478, 470), 5.0, 1333.
def seen(p):
    x, y, turn, w, h = p; c, s = math.cos(turn), math.sin(turn); a, b = np.array([0, w, w, 0]), np.array([0, 0, h, h]); Z = FAR + a * s
    return np.stack([AIM[0] + FOC * (x + a * c) / Z, AIM[1] - FOC * (y + b) / Z], -1).ravel()
p = np.array([-.65, -.8, -.45, 1.45, 1.66])
for _ in range(100): r = seen(p) - want; J = np.stack([(seen(p + np.eye(5)[i] * 1e-4) - seen(p)) / 1e-4 for i in range(5)], 1); p = p - .5 * np.linalg.lstsq(J, r, rcond=None)[0]
print('box', np.round(p, 3).tolist(), 'off by px', np.round(seen(p) - want, 1).tolist())
X, Hh = p[3], p[4]; place = Place((p[0], p[1], FAR), p[2], FOC, AIM, near=3.3); S = fresh()
A = lambda x, y, n=0: place.st(1295 + x / 5, 200 + y / 5, n)          # the two close-ups I measured from
B = lambda x, y, n=0: place.st(1295 + x / 5, 465 + y / 5, n)
I0, I1 = A(142, 600)[0], A(1698, 600)[0]; av = lambda f, a, b: (f(142, a)[1] + f(1698, b)[1]) / 2
U = [(av(A, 585, 520), av(A, 262, 148)), (av(A, 940, 932), av(A, 605, 543)), (av(A, 1350, 1370), av(A, 962, 942)), (av(B, 432, 485), av(B, 42, 68)), (av(B, 905, 1035), av(B, 445, 515))]
row = lambda f, pts: (lambda q: [(c[0], sum(k[1] for k in q) / len(q)) for c in q])([f(*k) for k in pts])

# ---------- panels, painted flat ----------
PX = 1000; P = lambda s, t: (s * PX, (Hh - t) * PX); art = Image.new('RGB', (int(X * PX), int(Hh * PX)), (20, 19, 18)); rs = np.random.default_rng(5)
import cv2
def fill(t0, t1, color, streak, s0=I0, s1=I1):
    x, y = map(int, P(s0, t1)); x2, y2 = map(int, P(s1, t0)); w, h = x2 - x, y2 - y
    n = cv2.GaussianBlur(rs.normal(0, 1, (h, w)).astype(np.float32), (0, 0), sigmaX=60 if streak else 26, sigmaY=.8 if streak else 26); n /= n.std(); m = cv2.GaussianBlur(rs.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 1.3); m /= m.std()
    art.paste(Image.fromarray(np.clip(np.array(color) * (1 + (.05 if streak else .09) * n + .025 * m)[..., None], 0, 255).astype(np.uint8)), (x, y))
ALU, BLACK, GREEN, RED = (150, 137, 123), (31, 30, 30), (100, 99, 56), (118, 41, 31)
E0, E1 = B(205, 240)[0], B(1610, 270)[0]
for (a, b), c, k in zip(U, (ALU, BLACK, GREEN, BLACK, ALU), (1, 0, 0, 0, 1)): fill(a, b, c, k)
fill(*U[3], RED, 0, E0, E1); D = ImageDraw.Draw(art); INK, PALE = (36, 29, 24), (196, 184, 158)
def label(s, t, text, col, k=.02): D.text(P(s, t), text, font=font(k * PX), fill=col, anchor='mm')
def ticks(c, r, n, col, w=4, long=.02, every=2):
    for i in range(n): a = math.radians(225 - 270 * i / (n - 1)); q = r + (long if i % every == 0 else long * .55); D.line([P(c[0] + r * math.cos(a), c[1] + r * math.sin(a)), P(c[0] + q * math.cos(a), c[1] + q * math.sin(a))], fill=col, width=w)
def disc(c, r, lo=112): q = round(r * PX); im, m = spun(q, lo=lo); x, y = P(*c); art.paste(im, (round(x) - q, round(y) - q), m)
u1 = row(A, [(610, 402), (862, 388), (1075, 375), (1310, 362)]); u1 = [(c[0], (U[0][0] + U[0][1]) / 2 + .003) for c in u1]
u2 = [(A(x, 705)[0], U[1][0] + (U[1][1] - U[1][0]) * .58) for x in (925, 1110, 1305, 1500)]; u2b = [(A(x, 848)[0], U[1][0] + (U[1][1] - U[1][0]) * .25) for x in (913, 1100, 1293, 1488)]
u3 = [(A(x, 1158)[0], (U[2][0] + U[2][1]) / 2) for x in (775, 1105, 1455)]
r1, r2 = U[3][0] + (U[3][1] - U[3][0]) * .73, U[3][0] + (U[3][1] - U[3][0]) * .34; X4 = lambda *a: [B(x, 250)[0] for x in a]
u4 = [(x, r1, r) for x, r in zip(X4(320, 565, 860, 1035, 1225), (.028, .035, .039, .039, .039))] + [(x, r2, r) for x, r in zip(X4(320, 505, 855, 1030, 1220), (.031, .035, .035, .035, .035))]
j1 = U[4][0] + (U[4][1] - U[4][0]) * .735; j2 = U[4][0] + (U[4][1] - U[4][0]) * .385
JT = [(B(x, 600)[0], j1) for x in (285, 435, 583, 735, 893, 1047, 1197, 1370, 1530)]; JB = [(B(x, 770)[0], j2) for x in (282, 428, 578, 738, 893, 1045, 1205, 1368, 1528)]
for c in u1: ticks(c, .069, 11, INK); disc(c, .0335)
for c, n in zip(u1, ('POWER', 'STREAMS', 'TONE', 'MIX')): label(c[0], c[1] + .099, n, INK, .016)
for c in u2: ticks(c, .053, 11, PALE, 3, .013)
for c, n in zip(u2, ('TIME', 'FEEDBACK', 'WOBBLE', 'MIX')): disc(c, .0255); label(c[0], c[1] + .083, n, PALE, .015)
for c in u3: ticks(c, .099, 25, (205, 196, 150), 5, .024, 4); disc(c, .0515)
for s, t, r in u4: ticks((s, t), r * 1.3, 11, (214, 172, 140), 3, .012); disc((s, t), r * .62)
m2 = (A(395, 760)[0], U[1][0] + .045, A(795, 760)[0], U[1][1] - .028); f2 = (m2[0] + .024, m2[1] + .062, m2[2] - .016, m2[3] - .02)
x, y = P(f2[0], f2[3]); x2, y2 = P(f2[2], f2[1]); dia = Image.new('RGB', art.size); dia.paste(lit_paper(int(x2 - x) + 1, int(y2 - y) + 1), (int(x), int(y))); G = ImageDraw.Draw(dia); w, h = f2[2] - f2[0], f2[3] - f2[1]; r = w * .56; cx, cy = (f2[0] + f2[2]) / 2, f2[3] - h * .24 - r     # a wide, shallow scale
at = lambda q, z: P(cx + q * math.cos(math.radians(z)), cy + q * math.sin(math.radians(z)))
for i in range(21): z = 131 - 4.1 * i; G.line([at(r, z), at(r + (.022 if i % 4 == 0 else .012), z)], fill=(165, 38, 20) if i > 14 else INK, width=3)
for lo_, hi_, col, q in ((49, 72, (165, 38, 20), 7), (72, 131, INK, 3)): G.line([at(r, z) for z in range(lo_, hi_ + 1)], fill=col, width=q)
G.text(P(cx, f2[1] + h * .36), 'VU', font=font(26), fill=INK, anchor='mm'); G.line([P(cx, f2[1]), at(r * 1.01, 124)], fill=(25, 16, 10), width=4); dia.save(TMP / 'dial.png')
VENT = [(A(x, 415)[0], w) for x, w in ((237, .013), (266, .009), (300, .012), (333, .009), (367, .013))]; vt = (U[0][0] + .045, U[0][1] - .035)
label((u1[1][0] + u1[2][0]) / 2, U[0][0] + .022, 'PROTON DRIVE', INK, .021); label((u2[1][0] + u2[2][0]) / 2, U[1][0] + .017, 'FLUX CAPACITOR', PALE, .019)
gt = A(475, 1152)[0]; label(gt, U[2][0] + .085, 'COLONY', (205, 196, 150), .023); label(gt, U[2][0] + .055, 'COLLAPSE', (205, 196, 150), .023)
label((u4[3][0]), U[3][0] + .02, 'SCRATCH YOUR NAME', (222, 184, 150), .02); label((JT[4][0]), U[4][0] + .042, 'PATCH BAY', INK, .024)
D.line([P(I0 + .06, (j1 + j2) / 2), P(I1 - .06, (j1 + j2) / 2)], fill=(70, 58, 48), width=4)
for i in range(9): label(JT[i][0], j1 + .062, str(i + 1), INK, .015)
art.save(TMP / 'art.png')

wood = walnut('walnut up', 2); wood_x = walnut('walnut across', 0)
for m in (wood, wood_x): i = nodes(m)[2].inputs; i['Specular IOR Level'].default_value = .16; i['Coat Weight'].default_value = 0; q = nodes(m)[2].inputs['Base Color'].links[0]; mx = nodes(m)[0].new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (.7, .62, .56, 1); src = q.from_socket; nodes(m)[1].new(src, mx.inputs[6]); nodes(m)[1].new(mx.outputs[2], i['Base Color'])
metal = mat('metal', (.4, .36, .32), .5, .45); picture(metal, TMP / 'art.png', 'Base Color'); bump(metal, noise(metal, 55, 3, (.05, 1, 6)), .08, .002)
painted = mat('painted', (.4, .4, .4), 0, .5, spec=.25); picture(painted, TMP / 'art.png', 'Base Color'); bump(painted, noise(painted, 190, 3), .18, .002)
face = mat('face', (.5, .5, .5), 0, .5, spec=.3); picture(face, TMP / 'art.png', 'Base Color'); dial = mat('dial', (0, 0, 0), rough=.6); picture(dial, TMP / 'dial.png', 'Emission Color'); nodes(dial)[2].inputs['Emission Strength'].default_value = .95
steel = mat('steel', (.5, .46, .41), .9, .34); brass = mat('brass', (.42, .31, .19), .9, .36); dark = mat('dark', (.012, .011, .01), rough=.45, spec=.25); rubber = mat('rubber', (.018, .016, .015), rough=.4, spec=.4)
lamp = mat('lamp', (.8, .25, .02), rough=.3, emit=(1, .15, .012), power=1.55)
CAB = {k: mat(k, c, rough=.42, spec=.4) for k, c in (('orange', (.72, .19, .012)), ('yellow', (.78, .36, .015)), ('red', (.42, .018, .016)), ('wine', (.24, .012, .014)))}
parts = []; GLOW = []
def keep(o, m, flat=True, smooth=True, angle=35):
    me = o.data; me.materials.clear(); me.materials.append(m)
    if flat: me.transform(FRONT)
    uv = me.uv_layers.new(name='art')
    for lp in me.loops: q = me.vertices[lp.vertex_index].co; uv.data[lp.index].uv = (q.x / X, q.z / Hh)
    for f in me.polygons: f.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    parts.append(o); return o
DEEP, OUT = .66, .03; lo, hi = U[4][0] - .012, U[0][1] + .012
for a, b, m in (((0, -OUT, 0), (I0 - .008, DEEP, Hh), wood), ((I1 + .008, -OUT, 0), (X, DEEP, Hh), wood), ((I0 - .012, -OUT, hi), (I1 + .012, DEEP, Hh - .001), wood_x), ((I0 - .012, -OUT, .001), (I1 + .012, DEEP, lo), wood_x)): keep(block('case', a, b, .008, 3), m, False)
keep(block('gap', (I0 - .02, .05, lo - .02), (I1 + .02, .06, hi + .02)), dark, False, False)
def cap(c, r, n, k=36): keep(sheet('cap', [(c[0] + r * math.cos(2 * math.pi * a / k), c[1] + r * math.sin(2 * math.pi * a / k)) for a in range(k)], n), face, True, False)
def knob(c, r, tall, q=.62, seg=48):         # black skirt, fluted grip, bright cap
    keep(turned('knob', c, [(r, 0), (r, tall * .12), (r * .94, tall * .2), (r * .8, tall * .26), (r * .76, tall * .8), (r * .7, tall * .94), (r * q, tall)], seg, .035, (tall * .24, tall * .82)), rubber, True, True, 25)
    keep(turned('rim', c, [(r * q * 1.06, tall * .98), (r * q * 1.04, tall * 1.04), (r * q, tall * 1.06)], 36), steel); cap(c, r * q, tall * 1.062)
def bulb(c, r=.017, tall=.03):
    keep(turned('ring', c, [(r * 1.4, 0), (r * 1.4, .008), (r * 1.08, .011), (r * 1.04, .004)], 24), brass); keep(turned('bulb', c, [(r, .004), (r * .95, tall * .7), (r * .55, tall * .95), (0, tall)], 20), lamp); GLOW.append((c[0], -tall, c[1], r))
def screw(c, r=.019): keep(turned('washer', c, [(r, 0), (r * .95, .006), (r * .62, .008), (r * .56, .012), (r * .4, .013), (r * .34, .005), (0, .005)], 16), steel)
def toggle(c, lean=-.5): keep(turned('nut', c, [(.02, 0), (.02, .012), (.011, .016), (.01, .018)], 6), brass, True, False); o = turned('stick', (0, 0), [(.006, 0), (.0095, .05), (.008, .056), (0, .058)], 12); o.data.transform(Matrix.Translation((*c, .01)) @ Matrix.Rotation(lean, 4, 'X')); keep(o, steel)
for i, (a, b) in enumerate(U):
    if i == 3:
        keep(slab('ears', rrect((I0, a, I1, b), .005, 2), -.014, -.004, .002, 1), painted); keep(slab('panel', rrect((E0, a + .002, E1, b - .002), .004, 2), -.006, 0, .002, 2), painted)
    else: keep(slab('panel', rrect((I0, a, I1, b), .006, 3), -.014, 0, .0025, 2), metal if i in (0, 4) else painted)
    n = (a + .035, b - .035) if i != 3 else (a + .04, (a + b) / 2, b - .04)
    for t in n:
        for s in (I0 + .03, I1 - .034): screw((s, t), .017)
for s, w in VENT:
    for a, b in ((vt[0], (vt[0] + vt[1]) / 2 - .006), ((vt[0] + vt[1]) / 2 + .006, vt[1])): keep(sheet('vent', rrect((s - w / 2, a, s + w / 2, b), .003, 2), .0012), dark, True, False)
for c in u1: knob(c, .054, .075)
s = A(1530, 300)[0]; bulb((s, u1[0][1] + .045), .02, .05); bulb((s, u1[0][1] - .055))
for c, r in zip(u2, (.034, .042, .042, .042)): knob(c, r, .07, .6)
for c in u2b: keep(turned('trim', c, [(.018, 0), (.018, .01), (.014, .014), (.013, .034), (0, .036)], 24), brass)
for y in (.68, .28): keep(turned('button', (A(288, 780)[0], U[1][0] + (U[1][1] - U[1][0]) * y), [(.026, 0), (.026, .01), (.018, .014), (.016, .034), (.012, .038), (0, .038)], 28), brass)
keep(tunnel('bezel', [(rrect(m2, .01, 3), 0), (rrect(m2, .01, 3), .024), (rrect(m2, .01, 3, -.004), .028), (rrect(f2, .006, 3, .004), .028), (rrect(f2, .005, 3), .023), (rrect(f2, .005, 3), .005)]), dark, True, True, 50); keep(sheet('dial', rrect(f2, .005, 3), .006), dial, True, False); keep(turned('dot', ((m2[0] + m2[2]) / 2, m2[1] + .03), [(.008, .027), (.007, .032), (0, .033)], 14), brass)
for c in u3: knob(c, .083, .09, .62, 60)
s = A(300, 1155)[0]; c3 = u3[0][1]; bulb((s, c3 + .072), .02); bulb((s, c3 - .072), .02); keep(block('slide', (s - .02, c3 - .009, 0), (s + .02, c3 + .009, .012), .004), dark); toggle((gt, c3 + .01))
for s, t, r in u4: knob((s, t), r, r * 1.35, .62, 40)
bulb((B(405, 165)[0], r1), .017); s = B(1480, 200)[0]; bulb((s, r1 + .012), .019); keep(block('rocker', (s - .022, r1 - .07, 0), (s + .022, r1 - .05, .014), .005), dark); toggle((B(655, 340)[0], r2), .5)
PLUG = (B(1480, 370)[0], r2 - .005)
for c in JT + JB: keep(turned('jack', c, [(.036, 0), (.036, .009), (.031, .012), (.031, .02), (.027, .024), (.021, .024), (.019, .004), (0, .004)], 30), brass, True, True, 30); keep(turned('hole', c, [(.0195, .012), (.019, .0055), (0, .0055)], 20), dark)
keep(turned('socket', PLUG, [(.04, 0), (.04, .012), (.032, .016), (.03, .03), (.022, .03), (.02, .01)], 30), steel)
def cable(name, a, b, pts):                     # from socket to socket; pts are painting spots with how far they hang out
    q = [(*a, .1), *[(*B(x, y, n), n) for x, y, n in pts], (*b, .1)]
    for c in (a, b): keep(turned('plug', c, [(.014, .012), (.014, .04), (.0175, .044), (.0175, .078), (.014, .084), (.0112, .1)], 24), steel)
    ends = lambda c: [(c[0], c[1], .08), (c[0], c[1], .115)]
    keep(tube(name, [*ends(a), *q[1:-1], *ends(b)[::-1]], .0108), CAB[name], True, True, 60)
cable('orange', JT[1], PLUG, [(345, 640, .15), (345, 770, .16), (392, 930, .16), (500, 1090, .15), (680, 1175, .15), (860, 1125, .15), (1030, 975, .15), (1145, 800, .16), (1225, 620, .17), (1310, 470, .17)])
cable('yellow', JT[2], JB[6], [(492, 660, .13), (497, 790, .13), (545, 930, .12), (655, 1065, .11), (810, 1135, .11), (960, 1070, .11), (1085, 935, .12)])
cable('red', JB[7], JB[3], [(1255, 900, .13), (1165, 1055, .12), (1030, 1160, .12), (890, 1180, .12), (780, 1060, .12), (715, 900, .13)])
cable('wine', JT[7], JB[5], [(1290, 700, .12), (1240, 840, .12), (1150, 925, .11), (1050, 900, .11)])
body = join(parts, 'rack'); bm = bmesh.new(); bm.from_mesh(body.data); bm.normal_update()
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .92 and f.calc_center_median().y > .3 or f.normal.z < -.95 and f.calc_center_median().z < .01 and f.calc_center_median().y > -.02 or f.calc_area() < 1e-10], context='FACES'); bm.to_mesh(body.data); bm.free()

area((-.9, -1.2, .5), (X * .4, 0, .7), .7, 11, (1, .47, .15)); area((X * .75, -2.8, 2.5), (X / 2, 0, .8), 1.6, 29, (1, .72, .5)); area((X + 1.3, -.9, 1.9), (X, .2, 1.0), 1.0, 5, (1, .62, .4)); area((X / 2, 2.5, 3.0), (X / 2, .3, Hh), 1.5, 5, (.55, .72, .85)); world((.055, .04, .03), .5)
desk = block('desk', (-4, -4, -.1), (6, 4, 0)); desk.data.materials.append(mat('desk', (.13, .05, .02), rough=.4)); place.camera(S); desk.visible_camera = False
def live():                                             # the lamps, by effect, and the needle
    at = lambda s, t, n: [round(v, 5) for v in place.page((s, -n, t))]; q = f2
    return {'glows': [{'at': [round(x, 4) for x in place.page(g[:3])], 'r': round(g[3] * FOC / FAR / (H / 2) / F * 3.3, 4), 'of': k} for g, k in zip(GLOW, ('proton', 'proton', 'colony', 'colony', 'scratch', 'scratch'))],
        'spots': {'both': [at(q[0], q[1], .01), at(q[2], q[1], .01), at(q[2], q[3], .01), at(q[0], q[3], .01)]}}
if MODE == 'spots': f = ART / 'rack-3d.json'; j = json.loads(f.read_text()); j.update(live()); f.write_text(json.dumps(j)); sys.exit()
if MODE == 'preview': preview(TMP / 'preview.png', (1290, 190, 1672, 740), N)
else:
    bake([body], 2560, N, TMP)
    export([body], place, ART / 'rack-3d', (), live()); pack(TMP, ART / 'rack-3d.webp', .17, (1.17, 1.12, 1.07))
