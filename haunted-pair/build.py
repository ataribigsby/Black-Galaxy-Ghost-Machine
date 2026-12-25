"""Builds the haunted CRT television and boombox in Blender, then renders them.
Run:  Blender -b --python build.py -- [tv|box|both] [width] [samples]
The front of everything faces -Y. One unit is about 10 cm."""
import bpy, math, os, sys, random
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
VIEW = args[0] if args else "both"
WIDTH = int(args[1]) if len(args) > 1 else 1200
SAMPLES = int(args[2]) if len(args) > 2 else 96
random.seed(79)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
GHOST = (0.05, 0.85, 0.72)
AMBER = (1.0, 0.42, 0.08)

# ------------------------------------------------------------ materials
def material(name, color, metal=0.0, rough=0.5, coat=0.0, emit=None, power=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = power
    return m

def grain(m, scale, dark, light, rough=(0.3, 0.55), bump=0.05, detail=8):
    """Stretched noise: wood grain or brushing, depending on scale and colors."""
    t = m.node_tree; n = t.nodes; b = n["Principled BSDF"]
    co = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    ns = n.new("ShaderNodeTexNoise"); ns.inputs["Detail"].default_value = detail
    ns.inputs["Scale"].default_value = 1; ns.inputs["Distortion"].default_value = 0.6
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.32; ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[0].color = (*dark, 1); ramp.color_ramp.elements[1].color = (*light, 1)
    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value, rr.inputs["To Max"].default_value = rough
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = 0.02
    fac = ns.outputs[0]
    t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], ns.inputs["Vector"])
    t.links.new(fac, ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Base Color"])
    t.links.new(fac, rr.inputs[0]); t.links.new(rr.outputs[0], b.inputs["Roughness"])
    t.links.new(fac, bp.inputs["Height"]); t.links.new(bp.outputs[0], b.inputs["Normal"])
    return m

WALNUT = grain(material("walnut", (.2, .08, .03), coat=.35), (.7, 9, 9), (.035, .011, .004), (.21, .075, .026), (.3, .5), .12)
WALNUT_V = grain(material("walnut upright", (.2, .08, .03), coat=.35), (9, 9, .7), (.035, .011, .004), (.21, .075, .026), (.3, .5), .12)
STEEL = grain(material("brushed steel", (.5, .47, .42), 1), (1.2, 60, 60), (.33, .30, .26), (.56, .52, .46), (.24, .46), .04)
BLACK = grain(material("black enamel", (.012, .012, .013)), (30, 30, 30), (.008, .008, .009), (.02, .019, .018), (.38, .6), .08)
BRASS = grain(material("aged brass", (.6, .36, .12), 1), (5, 5, 5), (.26, .13, .035), (.75, .47, .17), (.2, .5), .03)
CHROME = material("chrome", (.72, .7, .67), 1, .14)
DARK = material("shadow", (.004, .004, .005), 0, .85)
CONE = grain(material("paper cone", (.05, .04, .03)), (14, 14, 14), (.018, .015, .013), (.06, .05, .04), (.7, .9), .1)
CREAM = material("cream key", (.68, .55, .37), 0, .4, .3)
ORANGE = material("orange key", (.75, .14, .02), 0, .38, .3)
GLOW = material("ghost light", (0, .3, .26), emit=(.01, .68, .56), power=3.2)
ETCH = material("etched brass", (.30, .155, .05), 1, .38)
SMOKE = material("ghost smoke", (0, .1, .09), emit=(.01, .68, .56), power=1)
_t = SMOKE.node_tree; _n = _t.nodes.new("ShaderNodeTexNoise"); _r = _t.nodes.new("ShaderNodeMapRange"); _c = _t.nodes.new("ShaderNodeTexCoord")
_n.inputs["Scale"].default_value = 1.7; _n.inputs["Detail"].default_value = 6; _n.inputs["Distortion"].default_value = 1.4
_r.inputs["From Min"].default_value = .36; _r.inputs["From Max"].default_value = .68; _r.inputs["To Min"].default_value = .15; _r.inputs["To Max"].default_value = 3.6
_t.links.new(_c.outputs["Object"], _n.inputs["Vector"]); _t.links.new(_n.outputs[0], _r.inputs[0])
_t.links.new(_r.outputs[0], _t.nodes["Principled BSDF"].inputs["Emission Strength"])
LAMP = material("amber lamp", AMBER, emit=AMBER, power=14)
DIAL = material("lit dial", (.9, .6, .3), 0, .5, emit=(1, .5, .16), power=1.5)
INK = material("ink", (.02, .012, .008), 0, .7)
TAPE = material("tape", (.045, .018, .01), 0, .35)
GLASS = material("glass", (.9, 1, .98), 0, .04)
GLASS.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 1
GLASS.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.12

# ------------------------------------------------------------ shapes
parent = None
def add(name, mesh, mat, loc=(0, 0, 0), smooth=False):
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    o.location = loc; o.parent = parent
    if mat: o.data.materials.append(mat)
    if smooth and hasattr(mesh, "polygons"):
        for p in mesh.polygons: p.use_smooth = True
    return o

def box(name, size, loc, mat, bevel=.04, rot=None, segments=4):
    x, y, z = (s / 2 for s in size)
    v = [(a*x, b*y, c*z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f)
    o = add(name, m, mat, loc)
    if rot: o.rotation_euler = rot
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL"); b.width = bevel; b.segments = segments
        w = o.modifiers.new("normals", "WEIGHTED_NORMAL"); w.keep_sharp = True
        for p in m.polygons: p.use_smooth = True
    return o

def loft(name, rings, loc, mat, seg=192, cap=False, uv=None):
    """Skin a stack of rounded rectangles. Each ring: (half width, half height, squareness, y)."""
    v, f = [], []
    for a, b, n, y in rings:
        for i in range(seg):
            t = 2 * math.pi * i / seg; c, s = math.cos(t), math.sin(t)
            v.append((a * math.copysign(abs(c) ** (2/n), c), y, b * math.copysign(abs(s) ** (2/n), s)))
    for r in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            f.append((r*seg + i, r*seg + j, (r+1)*seg + j, (r+1)*seg + i))
    if cap: f.append(tuple(range((len(rings)-1)*seg, len(rings)*seg)))
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.validate()
    if uv:
        layer = m.uv_layers.new()
        for l in m.loops:
            p = m.vertices[l.vertex_index].co
            layer.data[l.index].uv = (p.x / uv[0] / 2 + .5, p.z / uv[1] / 2 + .5)
    return add(name, m, mat, loc, True)

def turned(name, profile, loc, mat, seg=72, cap=True):
    """A lathe-turned part: (radius, y) steps from back to front."""
    return loft(name, [(max(r, .0005), max(r, .0005), 2, y) for r, y in profile], loc, mat, seg, cap)

def wire(name, lines, loc, mat, thick, taper=True):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"
    c.bevel_depth = thick; c.bevel_resolution = 3
    for pts in lines:
        s = c.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_smooth = True
        for i, p in enumerate(pts):
            s.points[i].co = (p[0], p[2] if len(p) > 2 else 0, p[1], 1)
            s.points[i].radius = 1 - .72 * i / max(1, len(pts) - 1) if taper else 1
    return add(name, c, mat, loc)

def scroll(x, z, angle, size, turn, depth, out):
    """Filigree: a stem that curls into a spiral and throws off smaller curls."""
    pts, a = [(x, z)], angle
    steps = 46
    for i in range(steps):
        u = i / steps
        a += turn * (.02 + .32 * u ** 1.7)
        x += math.cos(a) * size * (1 - u) ** .9 * .062; z += math.sin(a) * size * (1 - u) ** .9 * .062
        pts.append((x, z))
        if depth and i in (9, 19):
            scroll(x, z, a - turn * .75, size * (.56 if i == 9 else .42), -turn, depth - 1, out)
    out.append(pts)

def filigree(name, loc, size, mat, thick=.011, flip=(1, 1), depth=2, spread=True, clip=None):
    lines = []
    scroll(0, 0, .12, size, 1, depth, lines)
    if spread: scroll(0, 0, math.pi / 2 - .12, size, -1, depth, lines)
    lines = [[(p[0] * flip[0], p[1] * flip[1]) for p in l] for l in lines]
    if clip:                                   # stop each tendril at the edge of its panel
        x0, x1, z0, z1 = clip; kept = []
        for l in lines:
            k = []
            for p in l:
                if not (x0 < loc[0] + p[0] < x1 and z0 < loc[2] + p[1] < z1): break
                k.append(p)
            if len(k) > 3: kept.append(k)
        lines = kept
    return wire(name, lines, loc, mat, thick)

FONT = None
for path in ("/System/Library/Fonts/Supplemental/Futura.ttc", "/System/Library/Fonts/Avenir Next.ttc"):
    try: FONT = bpy.data.fonts.load(path); break
    except Exception: pass
def text(body, loc, size, mat, spacing=1.0):
    c = bpy.data.curves.new(body, "FONT"); c.body = body; c.size = size
    c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = .008; c.space_character = spacing
    if FONT: c.font = FONT
    o = add(body, c, mat, loc); o.rotation_euler = (math.pi / 2, 0, 0)
    return o

def knob(loc, r, depth=.3, mat=CHROME, ticks=11, angle=.6):
    x, y, z = loc
    turned("knob skirt", [(r*1.12, 0), (r*1.12, -.05), (r*1.02, -.08)], loc, BLACK)
    turned("knob", [(r*.92, -.06), (r*.9, -depth*.8), (r*.84, -depth*.93), (r*.74, -depth), (r*.7, -depth*.97), (0, -depth*.97)], loc, mat)
    ridges = []
    for i in range(36):
        t = i * math.tau / 36
        ridges.append([(math.cos(t)*r*.92, math.sin(t)*r*.92, -.08), (math.cos(t)*r*.9, math.sin(t)*r*.9, -depth*.82)])
    wire("knurl", ridges, loc, mat, r*.035, False)
    wire("pointer", [[(math.sin(angle)*r*.25, math.cos(angle)*r*.25), (math.sin(angle)*r*.68, math.cos(angle)*r*.68)]], (x, y - depth*.985, z), INK, r*.045, False)
    marks = []
    for i in range(ticks):
        t = -2.35 + 4.7 * i / (ticks - 1)
        marks.append([(math.sin(t)*r*1.25, math.cos(t)*r*1.25), (math.sin(t)*r*1.42, math.cos(t)*r*1.42)])
    wire("ticks", marks, (x, y - .008, z), BRASS, r*.022 + .003, False)

def screw(loc):
    turned("screw", [(.055, 0), (.055, -.02), (.04, -.035), (0, -.037)], loc, CHROME, 24)
    a = random.random() * 3
    wire("slot", [[(-math.cos(a)*.04, -math.sin(a)*.04), (math.cos(a)*.04, math.sin(a)*.04)]], (loc[0], loc[1]-.037, loc[2]), INK, .006, False)

def light(name, kind, loc, power, color, size=.2, target=None):
    d = bpy.data.lights.new(name, kind); d.energy = power; d.color = color
    if kind == "AREA": d.size = size
    else: d.shadow_soft_size = size
    o = add(name, d, None, loc)
    if target: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o

# ------------------------------------------------------------ what glows on the tube
def ghost_picture():
    w, h = 960, 720
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = (x / w - .5) * 2 * w / h, (y / h - .5) * 2          # v runs bottom to top
    rng = np.random.default_rng(79)
    def soft(edge, width): return 1 / (1 + np.exp(-np.clip(edge / width, -40, 40)))
    # a veiled mourner, turned slightly away: bowed head, sloping shoulders, lace falling into nothing
    lean = .05 * np.sin(v * 1.7 + .4)
    p = u - lean
    head = np.sqrt(np.clip(1 - ((v - .47) / .25) ** 2, 0, 1)) * .165
    fall = np.clip(.52 - v, 0, 2)
    drape = np.where(v < .52, .135 + .30 * (1 - np.exp(-fall * 2.3)) + .13 * fall ** 2.1, 0)
    half = np.maximum(head, drape)
    half = half + (.016 * np.sin(v * 21) + .012 * np.sin(v * 47 + 2)) * np.clip(.3 - v, 0, 1)
    inside = soft(half - np.abs(p), .012) * (v < .72)
    q = p / np.maximum(half, .04)                                # -1..1 across the cloth
    wander = q * 9 + 1.3 * np.sin(v * 2.7 + q * 2) + .5 * np.sin(v * 7.1)
    cloth = .30 + .45 * np.abs(np.sin(wander)) ** 2.4 + .25 * np.abs(np.sin(wander * 2.3 + v * 3)) ** 5
    lace = .80 + .20 * np.sin(p * 150 + 5 * np.sin(v * 9)) * np.sin(v * 130)
    edge = np.exp(-((half - np.abs(p)) / .035) ** 2)
    hollow = np.exp(-(((p + .02) / .088) ** 2 + ((v - .45) / .15) ** 2) ** 1.6)
    glint = sum(np.exp(-(((p + .02 - ex) / .011) ** 2 + ((v - .475) / .008) ** 2)) for ex in (-.037, .037))
    fade = np.clip((v + 1.0) / .75, 0, 1) ** 1.1
    ghost = inside * (cloth * lace * .78 + edge * .55) * fade
    ghost = ghost * (1 - .93 * hollow) + glint * .75
    # moths of light circling the head
    for k in range(9):
        t = k * 2.4 + .7; mx, my = math.cos(t) * (.42 + .06 * k), .42 + math.sin(t) * (.13 + .032 * k); z = .030 + .004 * (k % 4)
        du, dv = (u - mx) / z, (v - my) / z
        wing = np.exp(-((np.abs(du) - .75) ** 2 * 2.2 + (dv - np.abs(du) * .55) ** 2 * 3.4)) + .8 * np.exp(-(du ** 2 * 30 + dv ** 2 * 3))
        ghost += wing * (.42 + .05 * (k % 3))
    body = inside * fade
    halo = np.exp(-(u ** 2 * 1.9 + (v - .1) ** 2) * 1.7) * .20
    picture = ghost + halo * (1 - body * .8)
    for _ in range(4):                                         # torn bands of bad reception
        r = rng.integers(0, h - 30); n = rng.integers(5, 24)
        picture[r:r+n] = np.roll(picture[r:r+n], rng.integers(-55, 55), axis=1) * 1.15
    picture += rng.random((h, w)) ** 9 * .13
    picture *= .72 + .28 * np.sin(y * math.pi * 2 / 5)
    picture = np.clip(picture, 0, 1.4)
    rgb = np.ones((h, w, 4), np.float32)
    rgb[..., 0] = picture ** 2.2 * .55; rgb[..., 1] = picture ** 1.05; rgb[..., 2] = picture ** 1.15 * .93
    img = bpy.data.images.new("reception", w, h, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgb.ravel()); img.pack()
    return img

def tube_material(power):
    m = material("phosphor", (.004, .012, .012), 0, .09, 1)
    t = m.node_tree; n = t.nodes.new("ShaderNodeTexImage"); n.image = ghost_picture()
    b = t.nodes["Principled BSDF"]
    t.links.new(n.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = power
    return m

# ------------------------------------------------------------ the television
def television(at, turn=0):
    global parent
    parent = bpy.data.objects.new("TELEVISION", None); scene.collection.objects.link(parent); parent.location = at
    parent.rotation_euler = (0, 0, turn)
    # cabinet: walnut shell, dark face set inside it
    box("cabinet", (6.2, 3.0, 4.5), (0, 1.5, 2.85), WALNUT, .22, segments=8)
    box("face", (5.78, .2, 4.08), (0, -.02, 2.85), BLACK, .09)
    loft("brass trim", [(2.96, 2.11, 14, .0), (2.96, 2.11, 14, -.13), (2.93, 2.08, 14, -.16), (2.88, 2.03, 14, -.13), (2.88, 2.03, 14, 0)], (0, 0, 2.85), BRASS)
    # the tube
    sx, a, b = -.82, 1.83, 1.52
    loft("tube surround", [(a+.2, b+.2, 4.2, -.1), (a+.2, b+.2, 4.2, -.27), (a+.16, b+.16, 4.2, -.32), (a+.09, b+.09, 4.2, -.32), (a+.03, b+.03, 4.2, -.26), (a-.03, b-.03, 4.2, -.1)], (sx, 0, 2.95), STEEL)
    loft("brass lip", [(a+.05, b+.05, 4.2, -.27), (a+.045, b+.045, 4.2, -.335), (a+.005, b+.005, 4.2, -.335), (a-.01, b-.01, 4.2, -.24)], (sx, 0, 2.95), BRASS)
    rings = [(a*r, b*r, 2 + 2.2 * r**2, -.12 - .19 * (1 - r*r)) for r in [1 - i/24 for i in range(24)] + [.002]]
    loft("tube", rings, (sx, 0, 2.95), tube_material(2.3), uv=(a, b), cap=True)
    # control column
    cx = 2.1
    box("control plate", (1.18, .08, 3.55), (cx, -.13, 2.88), STEEL, .04)
    knob((cx, -.17, 4.12), .37, .34, BRASS, 13, .5)
    knob((cx, -.17, 3.08), .37, .34, BRASS, 13, -1.1)
    for i, x in enumerate((-.34, 0, .34)): knob((cx + x, -.17, 2.36), .1, .17, CHROME, 7, i - .8)
    # speaker slots with something behind them
    box("slot light", (.92, .02, .86), (cx, -.172, 1.62), GLOW, 0)
    for i in range(10):
        box("louvre", (.98, .09, .066), (cx, -.215, 1.2 + i * .093), BLACK, .016, rot=(.35, 0, 0))
    for x in (-.5, .5): box("louvre end", (.05, .1, 1.0), (cx + x, -.21, 1.62), BRASS, .015)
    for x in (-.5, .5):
        for z in (1.18, 4.58): screw((cx + x, -.17, z))
    turned("pilot", [(.075, 0), (.075, -.05), (.05, -.06)], (-2.62, -.12, 1.06), BRASS, 32)
    turned("pilot glow", [(.05, -.05), (.04, -.085), (0, -.1)], (-2.62, -.12, 1.06), LAMP, 32)
    text("GHOSTVISION", (sx, -.13, 1.045), .21, CREAM, 1.35)
    # legs and rabbit ears
    for x in (-2.45, 2.45):
        for y in (.45, 2.5):
            bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=.075, radius2=.15, depth=.75, location=(x * 1.03, y, .33))
            o = bpy.context.object; o.parent = parent; o.data.materials.append(WALNUT_V); o.rotation_euler = (0, -.13 * math.copysign(1, x), 0)
            for p in o.data.polygons: p.use_smooth = True
    turned("aerial base", [(.42, .2), (.42, -.2), (.3, -.3), (0, -.3)], (0, 1.7, 5.14), BLACK).rotation_euler = (-math.pi / 2, 0, 0)
    left = [(0, 0), (-.95, 1.35), (-1.72, 2.62), (-1.86, 2.80), (-2.10, 2.92), (-3.02, 3.30), (-3.20, 3.34)]
    right = [(0, 0), (.42, 1.45), (.78, 2.85), (.86, 3.02), (1.02, 3.20), (1.62, 3.78), (1.98, 4.28), (2.05, 4.52)]
    left, right = ([(x * 1.08, z * .83) for x, z in l] for l in (left, right))
    for pts in (left, right):
        wire("aerial", [pts], (0, 1.7, 5.3), CHROME, .034)
        n = 2                                                # telescoping joints
        for (x0, z0), (x1, z1) in zip(pts[:n], pts[1:n+1]):
            wire("aerial sleeve", [[(x0 + (x1-x0)*.0, z0 + (z1-z0)*.0), (x0 + (x1-x0)*.62, z0 + (z1-z0)*.62)]], (0, 1.7, 5.3), CHROME, .045 if z0 == 0 else .036, False)
        x, z = pts[-1]
        turned("aerial tip", [(0, .075), (.055, .05), (.075, 0), (.055, -.05), (0, -.075)], (x, 1.7, 5.3 + z), BRASS, 24)
    light("tube spill", "AREA", (sx, -.75, 2.95), 26, GHOST, 2.4, (sx, -5, 1.2))
    light("slot spill", "POINT", (cx, -.5, 1.6), 5, GHOST, .3)
    parent = None

# ------------------------------------------------------------ the boombox
def speaker(x, z, r):
    turned("speaker ring", [(r*1.1, 0), (r*1.1, -.1), (r*1.06, -.15), (r*.98, -.15), (r*.95, -.09), (r*.94, 0)], (x, -.1, z), CHROME, 128, False)
    turned("ghost ring", [(r*.94, -.015), (r*.80, -.012)], (x, -.1, z), SMOKE, 96, False)
    turned("cone", [(r*.84, -.03), (r*.8, -.075), (r*.74, -.05), (r*.28, -.012), (r*.27, -.03), (r*.2, -.08), (0, -.1)], (x, -.1, z), CONE, 96)
    # the grille is filigree: spokes that bloom into spirals between two brass hoops
    lines = []
    for k in range(8):
        t = k * math.tau / 8
        one = []
        for side in (1, -1): scroll(0, 0, side * .10, r * .60, side * 1.12, 2, one)
        for l in one:
            pts = [(r*.27 + p[0], p[1]) for p in l]
            pts = [(q[0]*math.cos(t) - q[1]*math.sin(t), q[0]*math.sin(t) + q[1]*math.cos(t)) for q in pts]
            keep = []
            for p in pts:
                if math.hypot(*p) > r * .965: break
                keep.append(p)
            if len(keep) > 2: lines.append(keep)
    wire("grille", lines, (x, -.255, z), BRASS, .0165)
    circle = lambda q: [(math.cos(i*math.tau/96)*q, math.sin(i*math.tau/96)*q) for i in range(97)]
    wire("hoops", [circle(r*.27), circle(r*.97)], (x, -.25, z), BRASS, .016, False)
    for k in range(4):
        t = math.pi/4 + k * math.pi/2
        screw((x + math.cos(t)*r*1.27, -.12, z + math.sin(t)*r*1.27))
    light("speaker spill", "POINT", (x, -.62, z), 2.2, GHOST, .3)

def meter(x, z):
    box("meter case", (.86, .1, .52), (x, -.15, z), BLACK, .04)
    box("meter face", (.74, .02, .4), (x, -.2, z), DIAL, .01)
    arc = [(math.sin(t)*.36, math.cos(t)*.36 - .22) for t in np.linspace(-.8, .8, 24)]
    marks = [[(math.sin(t)*.33, math.cos(t)*.33 - .22), (math.sin(t)*.39, math.cos(t)*.39 - .22)] for t in np.linspace(-.8, .8, 9)]
    wire("meter scale", [arc] + marks, (x, -.214, z), INK, .005, False)
    wire("needle", [[(0, -.18), (-.17, .12)]], (x, -.222, z), INK, .007, False)

def boombox(at, turn=0):
    global parent
    parent = bpy.data.objects.new("BOOMBOX", None); scene.collection.objects.link(parent); parent.location = at
    parent.rotation_euler = (0, 0, turn)
    H, Z = 3.7, 1.97
    box("body", (7.5, 1.7, H), (0, .85, Z), BLACK, .16, segments=6)
    for x in (-3.86, 3.86): box("cheek", (.3, 1.86, H + .12), (x, .83, Z), WALNUT_V, .1, segments=6)
    box("front", (7.3, .14, H - .24), (0, -.03, Z), STEEL, .06)
    for x in (-2.55, 2.55): speaker(x, 1.55, 1.02)
    # wide window up top: this is where the live waveform will go
    loft("window frame", [(1.42, .42, 9, 0), (1.42, .42, 9, -.1), (1.38, .38, 9, -.13), (1.33, .33, 9, -.13), (1.31, .31, 9, -.03)], (0, -.09, 3.22), BRASS)
    box("window", (2.66, .02, .66), (0, -.115, 3.22), material("window glass", (.003, .014, .014), 0, .1, 1), .01)
    rng = np.random.default_rng(5); bars = []
    for i in range(78):
        u = i / 77; e = (.03 + .23 * abs(math.sin(u*9.2)) * (.35 + .65*rng.random())) * math.sin(math.pi*u) ** .45
        bars.append([(-1.2 + 2.4*u, -e), (-1.2 + 2.4*u, e)])
    wire("waveform", bars, (0, -.135, 3.22), GLOW, .0085, False)
    for x in (-1.98, 1.98): meter(x, 3.3)
    for x in (-3.3, -2.8, 2.8, 3.3): knob((x, -.1, 3.3), .155, .24, BRASS, 9, x * .4)
    # cassette door
    loft("door frame", [(1.2, .76, 9, 0), (1.2, .76, 9, -.12), (1.16, .72, 9, -.16), (1.09, .65, 9, -.16), (1.07, .63, 9, -.03)], (0, -.09, 1.98), STEEL)
    box("door well", (2.14, .02, 1.26), (0, -.115, 1.98), DARK, .01)
    box("cassette", (1.84, .06, 1.08), (0, -.145, 1.98), BLACK, .05)
    box("cassette label", (1.62, .02, .8), (0, -.18, 2.03), CREAM, .03)
    box("label stripe", (1.62, .022, .13), (0, -.182, 1.75), ORANGE, .01)
    text("SPIRITS, SIDE A", (0, -.196, 2.31), .135, INK, 1.15)
    loft("cassette window", [(.56, .2, 6, 0), (.56, .2, 6, -.02)], (0, -.18, 2.03), DARK, cap=True)
    for x, r in ((-.33, .185), (.33, .12)):
        turned("tape pack", [(r, 0), (r, -.012)], (x, -.198, 2.03), TAPE, 48)
        turned("hub", [(.082, 0), (.082, -.02)], (x, -.206, 2.03), CREAM, 40)
        turned("hub hole", [(.05, 0), (.05, -.004)], (x, -.225, 2.03), GLOW, 32)
        teeth = [[(math.cos(t)*.052, math.sin(t)*.052), (math.cos(t)*.027, math.sin(t)*.027)] for t in np.linspace(0, math.tau, 7)[:-1]]
        wire("teeth", teeth, (x, -.232, 2.03), CREAM, .009, False)
    for fx in (-1, 1):
        for fz in (-1, 1):
            filigree("plate etching", (-fx * 3.6, -.1, Z - fz * 1.68), 1.7, ETCH, .012, (fx, fz), 3, clip=(-3.61, 3.61, Z - 1.69, Z + 1.69))
            filigree("door etching", (-fx * 1.27, -.1, 1.98 - fz * .84), .72, ETCH, .010, (-fx, -fz), 2, clip=(-3.61, 3.61, Z - 1.69, Z + 1.69))
    # piano keys
    box("key well", (2.44, .06, .52), (0, -.1, .72), DARK, .03)
    for i in range(6):
        box("key", (.355, .3, .4), (-.96 + i * .384, -.24, .72), ORANGE if i == 0 else CREAM, .045, rot=(-.12, 0, 0))
    text("BLACK GALAXY", (0, -.112, .32), .15, INK, 1.4)
    for x in (-1.62, 1.62): turned("lamp", [(.05, 0), (.045, -.05), (0, -.07)], (x, -.1, .36), LAMP if x < 0 else GLOW, 28)
    for x in (-3.5, 3.5): screw((x, -.1, .38))
    # handle, aerial, feet
    for x in (-2.9, 2.9): box("handle arm", (.24, .3, .85), (x, .85, 4.12), CHROME, .06)
    box("handle", (6.05, .36, .28), (0, .85, 4.6), WALNUT, .13, segments=6)
    for x in (-2.55, 2.55): box("handle band", (.12, .39, .31), (x, .85, 4.6), BRASS, .1)
    wire("aerial", [[(0, 0), (1.9, 2.35)]], (1.4, 1.5, 3.8), CHROME, .03)
    turned("aerial tip", [(0, .06), (.05, .03), (.06, 0), (.05, -.03), (0, -.06)], (3.3, 1.5, 6.15), BRASS, 20)
    for x in (-3, 3): box("foot", (.6, 1.2, .14), (x, .85, .08), DARK, .03)
    parent = None

# ------------------------------------------------------------ stage and camera
bpy.context.preferences.addons.get("cycles") or bpy.ops.preferences.addon_enable(module="cycles")
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"; prefs.get_devices()
for d in prefs.devices: d.use = d.type == "METAL"
scene.cycles.device = "GPU"; scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True; scene.cycles.max_bounces = 7
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"

world = bpy.data.worlds.new("night"); scene.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (.010, .015, .022, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1

if VIEW == "tv": television((0, 0, 0)); mid, span = (0, 0, 3.75), 8.6
elif VIEW == "box": boombox((0, 0, 0)); mid, span = (0, 0, 2.75), 9.6
elif VIEW in ("room", "tall"):
    # pixels per unit, centre of the sequencer, its top edge, picture size
    PPU, MID, TOP, PW, PH = (47, 903, 471, 1672, 941) if VIEW == "room" else (36, 572, 1034, 1122, 1402)
    TURN = math.radians(22); C = (MID - PW / 2) / PPU
    television((C - 3.55, 0, 0), TURN); boombox((C + 3.19, 0, 0), -TURN); mid, span = (C, 0, 3), 16.8
elif VIEW == "tvface": television((0, 0, 0)); mid, span = (0, 0, 3), 16.8
elif VIEW == "boxface": boombox((0, 0, 0)); mid, span = (0, 0, 3), 16.8
else:
    television((-4.0, .5, 0)); boombox((4.1, -.35, 0), -.10); mid, span = (.1, 0, 3.15), 16.8
desk = grain(material("desk", (.1, .04, .015), coat=.5), (.5, 7, 7), (.03, .010, .004), (.13, .045, .016), (.22, .42), .1)
if VIEW in ("room", "tall"):
    box("sequencer top", (13.7, 5, .02), (C, 1.2, -.011), BLACK, 0).is_shadow_catcher = True
elif VIEW not in ("tvface", "boxface"): box("desk", (60, 26, .5), (0, 6, -.27), desk, .1)
CUT = VIEW in ("room", "tall", "tvface", "boxface")
scene.render.film_transparent = CUT
if not CUT: box("wall", (60, .3, 30), (0, 16, 10), material("wall", (.02, .013, .010), 0, .7), 0)

m = Vector(mid)
light("lamp", "AREA", m + Vector((-7.5, -6.5, 6.5)), 1050, (1, .56, .25), 2.6, m)
light("moon", "AREA", m + Vector((8.5, -3.5, 7)), 330, (.30, .62, .80), 3.2, m)
fill = light("front fill", "AREA", m + Vector((0, -12, 3)), 330, (1, .74, .5), 8, m)
# light every surface except the picture tube, so no lamp shape shows in the glass
skip = bpy.data.collections.new("not lit by fill")
for o in scene.objects:
    if o.type == "MESH" and o.data.materials and o.data.materials[0].name in ("phosphor", "window glass"): skip.objects.link(o)
fill.light_linking.receiver_collection = skip
for link in skip.collection_objects: link.light_linking.link_state = "EXCLUDE"
light("rim", "AREA", m + Vector((2, 7.5, 7)), 520, (1, .5, .2), 5, m)

cam = bpy.data.cameras.new("camera"); cam.lens = 70; cam.sensor_width = 36
cam_o = add("camera", cam, None, m + Vector((0, -span * 70 / 36, span * .13)))
cam_o.rotation_euler = (m - cam_o.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam_o
cam.sensor_fit = "HORIZONTAL"
aspect = 1.0 if VIEW == "tv" else .72 if VIEW == "box" else .5625
if VIEW in ("room", "tall"):                                 # match the painting; eye just above the sequencer
    cam_o.location = (0, -42, 1.2); cam_o.rotation_euler = (math.pi / 2, 0, 0)
    cam.lens = 36 * 42 / (PW / PPU); cam.shift_y = -(PH / 2 - (TOP - 1.2 * PPU)) / PW; aspect = PH / PW
elif CUT:                                                    # face on, from far away so it is nearly flat
    w, z0, z1 = (6.9, -.1, 9.3) if VIEW == "tvface" else (8.6, -.1, 6.5)
    cam_o.location = (0, -90, (z0 + z1) / 2); cam_o.rotation_euler = (math.pi / 2, 0, 0)
    cam.lens = 36 * 90 / w; aspect = (z1 - z0) / w; cam.clip_end = 500
scene.render.resolution_x = WIDTH
scene.render.resolution_y = round(WIDTH * aspect)

out = os.path.join(HERE, "renders", VIEW + ".png")
scene.render.filepath = out
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "haunted-" + VIEW + ".blend"))
bpy.ops.render.render(write_still=True)

# Halation: let bright teal and amber bleed into the air, as film would.
img = bpy.data.images.load(out); w, h = img.size
px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
bright = np.clip(px[..., :3] - .52, 0, 1) * px[..., 3:]
fy, fx = np.meshgrid(np.fft.fftfreq(h), np.fft.rfftfreq(w), indexing="ij")
bloom = np.zeros_like(bright)
for sigma, k in ((w / 260, .35), (w / 70, .38), (w / 24, .30)):
    g = np.exp(-2 * (math.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    for c in range(3): bloom[..., c] += k * np.fft.irfft2(np.fft.rfft2(bright[..., c]) * g, s=(h, w))
bloom = np.clip(bloom, 0, 1)
if CUT:
    a = px[..., 3:].copy(); p = np.clip(px[..., :3], 0, 1) * a
    p = 1 - (1 - p) * (1 - bloom); a = 1 - (1 - a) * (1 - bloom.max(2, keepdims=True))
    px[..., :3] = p / np.maximum(a, 1e-4); px[..., 3:] = a
else: px[..., :3] = 1 - (1 - np.clip(px[..., :3], 0, 1)) * (1 - bloom)
img.pixels.foreach_set(px.ravel()); img.filepath_raw = out; img.file_format = "PNG"; img.save()
print("RENDERED", out)

if CUT:                                                      # trim to what is there and note where it sits
    import json
    ys, xs = np.where(px[..., 3] > .012); pad = 4
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, w); y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, h)
    if VIEW in ("tvface", "boxface"): x0, y0, x1, y1 = 0, 0, w, h
    c = px[y0:y1, x0:x1]; t = bpy.data.images.new("trim", x1 - x0, y1 - y0, alpha=True)
    t.pixels.foreach_set(c.astype(np.float32).ravel())
    t.filepath_raw = out.replace(".png", "-trim.png"); t.file_format = "PNG"; t.save()
    t.filepath_raw = out.replace(".png", "-trim.webp"); t.file_format = "WEBP"; t.save(quality=88)
    from bpy_extras.object_utils import world_to_camera_view as see
    bpy.context.view_layer.update()
    spots = {}
    def spot(name, holder, x, z, half_w, half_h, y=-.3):     # four corners of a part, as fractions of the picture
        o = bpy.data.objects.get(holder)
        if o: spots[name] = [[round(q.x, 5), round(1 - q.y, 5)] for q in (see(scene, cam_o, o.matrix_world @ Vector((x + i * half_w, y, z + j * half_h))) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1)))]
    spot("tv", "TELEVISION", 0, 2.55, 3.1, 2.55, 0); spot("tube", "TELEVISION", -.82, 2.95, 1.83, 1.52)
    spot("box", "BOOMBOX", 0, 2.35, 4.0, 2.4, 0); spot("wave", "BOOMBOX", 0, 3.22, 1.31, .31, -.13)
    spot("left", "BOOMBOX", -2.55, 1.55, 1.0, 1.0, -.2); spot("right", "BOOMBOX", 2.55, 1.55, 1.0, 1.0, -.2)
    json.dump({"box": [x0 / w, 1 - y1 / h, x1 / w, 1 - y0 / h], "spots": spots}, open(out.replace(".png", ".json"), "w"))
