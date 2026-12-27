"""Puts the renders in art/ into media/:   python3 crunch/pack.py     (needs pip install pillow)
The screen in the face is painted flat, because the page draws its own screen over it."""
import base64, pathlib
from PIL import Image, ImageDraw
HERE = pathlib.Path(__file__).resolve().parent; ART = HERE / 'art'; MEDIA = HERE.parent / 'media'
def save(im, name, q): im.save(MEDIA / name, 'WEBP', quality=q, method=5)
face = Image.open(ART / 'face.png').convert('RGB'); ImageDraw.Draw(face).rounded_rectangle((684, 120, 1316, 568), 36, fill=(7, 7, 8))
save(face, 'crunch-face.webp', 86)
save(Image.open(ART / 'keys.png'), 'crunch-keys.webp', 90); save(Image.open(ART / 'disks.png'), 'crunch-disks.webp', 90)
ghost = Image.open(ART / 'ghost.png').convert('L').crop((0, 38, 640, 416)).resize((318, 188), Image.LANCZOS).crop((0, 0, 318, 150))
grey = bytes(max(0, min(255, round((v / 255 - .1) * 1.32 * 255))) for v in ghost.tobytes())
(MEDIA / 'crunch-ghost.js').write_text("'use strict';\n// The ghost on the Bitcrusher's screen: 318 by 150 shades of grey, rendered by crunch/build.py ghost.\n"
                                       "window.CRUNCH_GHOST='" + base64.b64encode(grey).decode() + "';\n")
