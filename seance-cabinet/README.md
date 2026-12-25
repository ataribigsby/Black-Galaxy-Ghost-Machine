# The Séance Cabinet

The face of the ghost choir instrument, modelled and rendered in Blender from these scripts.

1. `pip install bpy scikit-image scipy pillow`
2. `python3 lace.py` draws the veil's lace, and `python3 heads.py` sculpts the faces: six singers with five mouths each.
3. `mkdir L && python3 build.py 64 "$PWD/L"` renders the layers (about 25 minutes on two cores). Use 4 instead of 64 for a quick draft, and add layer names such as `s0 frame` to render only those.
4. `python3 pack.py L` makes `art/` and `art.js`. Put the contents of `art.js` inside `<script id="seanceArt">` in `index.html`.

Every layer is seen through the same camera on a 2000 x 974 sheet, so they line up. The code that moves them is the `Cabinet` block in `index.html`. The sound is `buildSeance`, `playSeance` and their neighbours.
