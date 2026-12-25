"""Turns the baked light into a picture and copies the model to look-around/art."""
import numpy as np, shutil, pathlib, cv2
from PIL import Image
T = pathlib.Path('/tmp/seq'); OUT = pathlib.Path(__file__).parent.parent / 'look-around/art'
a = np.clip(np.load(T / 'bake.npy').astype(np.float32), 0, None)
s = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-8), 1 / 2.4) - .055)
s = np.clip(s, 0, 1); s = np.clip(s - .16 * s * (1 - s) * (1 - 1.1 * s) * 2, 0, 1)      # deeper shadows, like the painting
s *= np.array([1.03, .985, .95], np.float32)
b = (np.clip(s, 0, 1) * 255).astype(np.uint8)
b = cv2.bilateralFilter(b, 5, 14, 2)                                                    # quiets the speckle
Image.fromarray(b).save(OUT / 'sequencer-3d.webp', quality=86, method=6); shutil.copy(T / 'sequencer.bin', OUT / 'sequencer-3d.bin')
