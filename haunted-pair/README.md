# The haunted pair

A Ghostvision television and a Black Galaxy boombox, modelled in Blender. They stand on the sequencer in the Studio view and come forward together.

- `pair.js` and `pair.css` are the working parts. They are copied inside `index.html`.
- `attach.py` adds the pair to a page that has none: `python3 attach.py studio.html out.html`. It also swaps in the room without its lamp, opens the drum loader as `window.HauntedDrums`, and sends the hologram moths to circle the television.
- `build.py` models and renders both pieces: `Blender -b --python build.py -- room 3344 144`. The views are `room`, `tall`, `tvface` and `boxface`. It writes to `renders/`.
- `retrim.py` crops the renders and `unlamp.py` paints the lamp out of the room. `unlamp.py` needs the original paintings as `reference/art04.png` (wide) and `reference/art03.png` (tall), which are inside `index.html` in commit 237a56b.
- `art/` holds the finished pictures and the positions of each part.

The television is taped live with the browser's own tab sharing. When the page is served by the private sampler program on 127.0.0.1:5810, it asks that program for an exact clip instead. The public page never looks for it. Add `?friend` to the address there to try the public behaviour.
