"""Turns the baked light into the finished pictures. Run after `build.py seen`, `build.py preview` and the bakes.
On the desk and window wall, whatever the original painter's eye could see is taken straight from the painting
(/tmp/room.png, see look-around/cut.py), and Blender's version fills in everything that was hidden.
python3 pack.py [part ...]"""
import sys, pathlib, numpy as np, cv2
from PIL import Image
W, H, G = 1672, 941, 1.5 * 941 / 2; TMP = pathlib.Path('/tmp/room'); ART = pathlib.Path(__file__).parent.parent / 'look-around/art'
def tonecurve(a, deep=.13, tone=(1.02, .985, .95)):
    a = np.clip(a, 0, None); s = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-8), 1 / 2.4) - .055); s = np.clip(s, 0, 1)
    return np.clip((s - 2 * deep * s * (1 - s) * (1 - 1.1 * s)) * np.array(tone, np.float32), 0, 1).astype(np.float32)
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
P = cv2.imread('/tmp/room.png')[..., ::-1].astype(np.float32) / 255; V = np.load(TMP / 'seen.npy').astype(np.float32)
q = cv2.imread(str(TMP / 'preview.png'))[..., 2::-1].astype(np.float32) / 255; R = np.clip((q - 2 * .13 * q * (1 - q) * (1 - 1.1 * q)) * np.array((1.02, .985, .95), np.float32), 0, 1)      # Blender's own view, same tones
ids = np.round(V[..., 1]).astype(int); poly = lambda pts: cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(pts, np.int32)], 255)
# the painted things that must not be copied onto the desk or wall behind them, with their soft edges
import re; src = (ART.parent / 'cut.py').read_text(); env = {'poly': lambda *p: np.maximum.reduce([poly(x) for x in p]), 'cv2': cv2}
painted = np.zeros((H, W), np.uint8)
for n in ('spk', 'tape', 'rack', 'con', 'chair'):
    exec(re.search(r'^%s=.*$' % n, src, re.M)[0], env); painted |= env[n]
painted |= poly([(0, 728), (120, 724), (250, 736), (308, 752), (306, 782), (262, 800), (120, 802), (0, 790)]) | poly([(1388, 748), (1465, 748), (1490, 716), (1672, 714), (1672, 790), (1500, 788), (1460, 778), (1388, 772)]) | poly([(1360, 640), (1600, 640), (1600, 712), (1360, 712)])
def visible(k, soft=5):                                      # 1 where part k is in plain sight, fading out before anything in front
    bad = cv2.dilate(((ids != k) | (painted > 0)).astype(np.uint8), np.ones((13, 13), np.uint8)); return np.clip(blur(1. - bad.astype(np.float32), soft) * 2 - 1, 0, 1) * (1 - bad)
def look(img, u, v): return cv2.remap(img, np.clip(u, 0, W - 1).astype(np.float32), np.clip(v, 0, H - 1).astype(np.float32), cv2.INTER_CUBIC if img.ndim == 3 else cv2.INTER_LINEAR)
for g in sys.argv[1:] or ('desk', 'wall', 'chair', 'shelf-left', 'shelf-right'):
    d = np.load(TMP / (g + '.npz')); light = d['light'].astype(np.float32); hit = light.sum(-1) > 0; a = tonecurve(light); a = cv2.bilateralFilter(a, 5, .055, 2)
    if g in ('desk', 'wall'):
        k = {'desk': 1, 'wall': 2}[g]; pos = d['spot']; nrm = d['facing'].astype(np.float32) * 2 - 1; z = np.maximum(pos[..., 1], .1); u, v = W / 2 + G * pos[..., 0] / z, H / 2 - G * pos[..., 2] / z
        M = visible(k, 13 if g == 'desk' else 5); far = V[..., 0]; near = cv2.erode(far, np.ones((3, 3), np.uint8))
        on = (z - look(near, u, v) < (.09 if g == 'desk' else .05)) & (u > 1) & (u < W - 2) & (v > 1) & (v < H - 2)
        dist = np.linalg.norm(pos, axis=-1) + 1e-6; cosv = -(nrm * pos).sum(-1) / dist; w = look(M, u, v) * on * np.clip((cosv - .10) / .10, 0, 1)
        # even out Blender's brightness and colour so it meets the painting without a seam
        S = 26; m = (M > .5).astype(np.float32); top = blur(P * m[..., None], S) + 2e-3 * blur(P * m[..., None], 160); bot = blur(R * m[..., None], S) + 2e-3 * blur(R * m[..., None], 160); fix = np.clip(top / np.maximum(bot, 1e-6), .55, 1.6)
        cu = np.clip(u, 0, W - 1); cv = np.clip(v, 0, H - 1); f = look(blur(fix.astype(np.float32), 6), cu, cv); a = np.clip(a * f, 0, 1); w = w[..., None]; print(g, 'from the painting: %.0f%%' % (100 * (w[hit] > .5).mean()))
        if g == 'desk':                               # the painted desk is worn; lay the same wear, folded back and forth, over the hidden wood
            fold = lambda x, a_, b_: a_ + np.abs((x - a_) % (2 * (b_ - a_)) - (b_ - a_)); zz = fold(pos[..., 1], 2.18, 2.68); xx = fold(pos[..., 0] + .11 * np.floor((pos[..., 1] - 2.18) / .5), 0, .58) + (1200 - W / 2) / G * zz
            wear = np.clip(P / np.maximum(blur(P, 14), .02), .45, 2.2); got = look(wear, W / 2 + G * xx / zz, H / 2 + G * 1.03 / zz); flat = np.clip((nrm[..., 2] - .8) / .15, 0, 1)[..., None] * (np.abs(pos[..., 2:] + 1.03) < .01)
            a = np.clip(a * (1 + flat * .85 * (got - 1)), 0, 1)
        a = a * (1 - w) + np.clip(look(P, u, v), 0, 1) * w
    if g == 'chair': a = np.clip(a * np.array((1., .97, .9), np.float32), 0, 1)
    im = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(im).save(ART / f'room-{g}.webp', quality=84, method=5); print(g, im.shape, (ART / f'room-{g}.webp').stat().st_size)
