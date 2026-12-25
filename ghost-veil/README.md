# Ghost Veil
The hologram layer for Studio 79. It listens to the studio and never changes sounds, patterns or saved projects.

Attach it to a Studio 79 page that has no holograms yet:

    python3 attach.py index.html index-with-ghosts.html

If the studio's code has moved, the script stops and names the spot it could not find.

- `veil.js`: the codex, the music mapping, the light and the drawing
- `veil.css`: the Apparitions button and plate
- `forms.b64`: the compressed models
- `library.py`, `shrouds.py`, `sdf.py`, `pack.py`: build the models with Blender's Python module (`bpy`). Their folder paths need changing to run elsewhere.
