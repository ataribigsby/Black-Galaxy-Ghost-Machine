"""Paint the lamp out of both studio pictures but keep its light, as if it were tucked behind the sequencer.
Run: Blender -b --python unlamp.py"""
import bpy, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REF = os.path.join(HERE, "reference")
rng = np.random.default_rng(3)

def load(name):
    i = bpy.data.images.load(os.path.join(REF, name)); w, h = i.size
    p = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(p)
    return p.reshape(h, w, 4)[::-1].copy()                    # top row first
def store(p, name):
    h, w = p.shape[:2]; i = bpy.data.images.new(name, w, h, alpha=False)
    q = p[::-1].copy(); q[..., 3] = 1; i.pixels.foreach_set(np.clip(q, 0, 1).ravel())
    i.filepath_raw = os.path.join(REF, name); i.file_format = "PNG"; i.save()
def blur(a, s):
    k = np.exp(-.5 * (np.arange(-int(3*s), int(3*s) + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, len(k)//2, "edge"), k, "valid"), ax, a)
    return a
def light(p, cx, cy, sx, sy, k, hold):
    """Warm light added like a lamp would: brightens what is there, plus a little haze in the air."""
    h, w = p.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    g = np.exp(-(((x-cx)/sx)**2 + ((y-cy)/sy)**2)) * hold
    c = np.array([1, .47, .12], np.float32)
    p[..., :3] = 1 - (1 - p[..., :3] * (1 + 1.5 * g[..., None] * c * k)) * (1 - g[..., None] * c * .20 * k)

# ---- wide picture
p = load("art04.png"); src = p.copy(); h, w = p.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
shade = (((x-513)/98)**2 + ((y-444)/88)**2 < 1) & (y < 462)
stem = (np.abs(x-508) < 30 + np.clip((y-560)/60, 0, 1)**2 * 48) & (y >= 440) & (y < 628)
base = (((x-491)/62)**2 + ((y-638)/27)**2 < 1)
cheek = 581 - (y - 472) * (581 - 494) / (701 - 472)           # left edge of the sequencer
keep = ((y > 466) & (x > cheek - 5)) | (x < 428.5) | (((x-347)/89)**2 + ((y-344)/108)**2 < 1)
fill = p.copy()
m = (x > 400) & (x < 640) & (y > 340) & (y < 472)             # the right speaker and sill, mirrored
fill[m] = src[y[m].astype(int), (1700 - x[m]).astype(int)]
wall = src[470:606, 432:470].mean(axis=(1))                   # dark panelling, row by row
wall = np.stack([np.convolve(np.pad(wall[:, c], 12, 'edge'), np.ones(25)/25, 'valid') for c in range(4)], 1)
for r in range(462, 612):
    t = np.clip((r - 462) / 12, 0, 1); row = wall[min(max(r-470, 0), len(wall)-1)]
    fill[r, 400:640, :3] = fill[r, 400:640, :3] * (1-t) * (r < 472) + row[:3] * (t if r < 472 else 1)
for r in range(612, 672):                                     # desk, continued up from the clear part below
    s = int(np.clip(668 + (668 - r) * .8, 0, h-1)); cols = np.arange(400, 560); fill[r, 400:560] = src[s, np.minimum(cols, 972 - cols)] * np.array([.80, .70, .62, 1], np.float32)
edge = np.clip((y - 606) / 8, 0, 1)[606:618, 400:560, None]
fill[606:618, 400:560] = fill[600:601, 400:560] * (1 - edge) + fill[618:630, 400:560] * edge
fill[..., :3] += (rng.random((h, w, 1)) - .5) * .014 * ((y > 462) & (y < 612))[..., None]
mask = blur((shade | stem | base).astype(np.float32), 5); mask = np.clip(mask * 2.6, 0, 1) * ~keep
p[..., :3] = p[..., :3] * (1 - mask[..., None]) + fill[..., :3] * mask[..., None]
soft = blur((~((y > 470) & (x > cheek - 1)) & ~((x < 427) & (y > 206))).astype(np.float32), 1)
light(p, 505, 600, 125, 125, .45, soft)
store(p, "room-wide.png")

# ---- phone picture
p = load("art03.png"); src = p.copy(); h, w = p.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
lamp = ((((x-402)/76)**2 + ((y-882)/72)**2 < 1) & (y < 896)) | ((np.abs(x-396) < 24 + np.clip((y-975)/45, 0, 1)**2 * 38) & (y >= 880) & (y < 1036))
fill = src.copy(); fill[:, 300:500] = src[:, 442:642]
reel = ((x-269.5)/74)**2 + ((y-885)/92)**2 < 1
keep = (x < 337.5) | reel | (y > 1033)
mask = np.clip(blur(lamp.astype(np.float32), 4) * 2.6, 0, 1) * ~keep
p[..., :3] = p[..., :3] * (1 - mask[..., None]) + fill[..., :3] * mask[..., None]
soft = blur((~(y > 1033) & ~((x < 337) & (y > 768))).astype(np.float32), 1)
light(p, 396, 1028, 120, 125, .9, soft)
store(p, "room-tall.png")
print("PAINTED")
