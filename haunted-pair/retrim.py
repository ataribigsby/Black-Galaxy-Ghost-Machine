"""Crop the empty margins off the room cut-outs and save them small. Run: Blender -b --python retrim.py"""
import bpy, json, os
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "renders")
for n in ("room", "tall"):
    i = bpy.data.images.load(os.path.join(R, n + ".png")); w, h = i.size
    p = np.empty(w*h*4, np.float32); i.pixels.foreach_get(p); p = p.reshape(h, w, 4)
    a = p[..., 3]; print(n, "corner", a[5, 5], a[-5, 5], "median", np.median(a), "share over .012/.05", (a > .012).mean(), (a > .05).mean())
    cut = max(.02, float(np.median(a)) * 1.5)
    p[..., 3] = np.where(a < cut, 0, a)
    solid = a > max(cut, .03); print("edge rows", solid[:3].sum(1), solid[-3:].sum(1), "edge cols", solid[:, :3].sum(0), solid[:, -3:].sum(0))
    rows, cols = np.where(solid.sum(1) > 12)[0], np.where(solid.sum(0) > 6)[0]
    core = np.zeros_like(solid); ry = np.split(rows, np.where(np.diff(rows) > 40)[0] + 1); cx = np.split(cols, np.where(np.diff(cols) > 40)[0] + 1)
    ry, cx = max(ry, key=len), max(cx, key=len); core[max(ry[0]-60, 0):ry[-1]+12, max(cx[0]-60, 0):cx[-1]+60] = True
    ys, xs = np.where(solid & core); x0, x1, y0, y1 = max(xs.min()-6, 0), min(xs.max()+6, w), max(ys.min()-6, 0), min(ys.max()+6, h)
    c = p[y0:y1, x0:x1]; t = bpy.data.images.new("t", x1-x0, y1-y0, alpha=True); t.pixels.foreach_set(c.ravel())
    t.filepath_raw = os.path.join(R, n + "-trim.webp"); t.file_format = "WEBP"; t.save(quality=90)
    f = os.path.join(R, n + ".json"); d = json.load(open(f)); d["box"] = [float(v) for v in (x0/w, 1-y1/h, x1/w, 1-y0/h)]; json.dump(d, open(f, "w")); print("BOX", d["box"], c.shape)
