# Ghost Veil
The Blender source of the hologram models for Studio 79. The holograms themselves are `parts/ghost-veil.js` (the codex, the music mapping, the light and the drawing) and `parts/ghost-veil.css` (the Apparitions button and plate). They listen to the studio and never change sounds, patterns or saved projects.

`library.py`, `shrouds.py` and `sdf.py` build the models with Blender's Python module (`bpy`), and `pack.py` squeezes them into `media/ghost-forms.js`. Run them from this folder. Some folder paths inside need changing to run elsewhere.
