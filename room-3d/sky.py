"""Paints the sky wider and taller than the window, so there is always sky behind it when the view tilts.
The mountains carry on by reflection and the stars are new; the moon is the painting's own."""
import cv2, numpy as np, pathlib
from PIL import Image
R = cv2.imread('/tmp/room.png').astype(np.float32); L, T, RR, B = 420, 420, 420, 260; W, H = 1672 + L + RR, 941 + T + B; rs = np.random.default_rng(12)
X = lambda u: u + L; Y = lambda v: v + T
clean = R[24:405, 560:1140].copy(); sky = np.zeros((H, W, 3), np.float32)      # nothing stands in front of this part
rows = np.array([np.median(R[24 + y, 566:760], 0) * 1.04 for y in range(230)]); rows = cv2.GaussianBlur(rows[:, None], (0, 0), sigmaX=1, sigmaY=22)[:, 0]
for y in range(H): sky[y] = rows[int(np.clip(y - Y(24), 0, 229))]
sky *= (1 + .05 * cv2.GaussianBlur(rs.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 60) / .005 * .02)[..., None]
for _ in range(900):
    x, y = rs.integers(4, W - 4), rs.integers(4, Y(250)); k = rs.random() ** 5; c = np.array([205, 215, 220]) * (.22 + .78 * k); q = np.zeros((9, 9), np.float32); q[4, 4] = 1; q = cv2.GaussianBlur(q, (0, 0), .55 + .5 * k); q /= q.max()
    if y > 4 and x > 4: sky[y - 4:y + 5, x - 4:x + 5] = np.maximum(sky[y - 4:y + 5, x - 4:x + 5], q[:sky[y - 4:y + 5, x - 4:x + 5].shape[0], :sky[y - 4:y + 5, x - 4:x + 5].shape[1], None] * c)
def land(u):                                   # which painted column shows here: back and forth over stretches with no moon
    if 560 <= u <= 1139: return u
    if u > 1139: k = (u - 1139) % 280; return 1139 - min(k, 280 - k)
    k = (560 - u) % 480; return 560 + min(k, 480 - k)
cols = np.array([land(x - L) for x in range(W)]); low = np.clip((np.arange(H) - Y(232)) / 40, 0, 1)
strip = R[:, cols.astype(int)]
for y in range(Y(232), H):
    v = min(y - T, 402); sky[y] = sky[y] * (1 - low[y]) + strip[v] * low[y]
keep = np.zeros((H, W), np.float32); keep[Y(46):Y(396), X(590):X(1112)] = 1; keep[Y(46):Y(92), X(452):X(1236)] = 1; keep = cv2.GaussianBlur(keep, (0, 0), 13); full = np.zeros_like(sky); full[Y(0):Y(941), X(0):X(1672)] = R
sky = sky * (1 - keep[..., None]) + full * keep[..., None]
for y in range(Y(402), H): k = y - Y(402); r = k % 150; sky[y] = sky[Y(402) - min(r, 150 - r)] * max(.1, .8 - k / 260)     # more ground, darker, for looking down
Image.fromarray(np.clip(sky[..., ::-1], 0, 255).astype(np.uint8)).save(pathlib.Path(__file__).parent.parent / 'look-around/art/sky.webp', quality=86, method=6); print([-L, -T, 1672 + RR, 941 + B])
