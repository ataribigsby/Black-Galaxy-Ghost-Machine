# The haunted pair

A Ghostvision television and a Black Galaxy boombox, modelled in Blender. They stand on the sequencer in the Studio view and come forward together.

- `pair.js`, `pair.css` and `pair.html` are the television and the way both pieces come forward.
- `boombox.js` and `boombox.css` are the boombox: its sound, moving parts, waveform window, cassette shelf and graffiti.
- `hooks.js` is how they reach the studio's drums, loops and song.
- `put.py` copies all of these into `index.html`. Run it after every change: `python3 haunted-pair/put.py`.
- `attach.py` adds the pair to a page that has none: `python3 attach.py studio.html out.html`. It also swaps in the room without its lamp and sends the hologram moths to circle the television.
- The graffiti lettering is Sedgwick Ave Display, under the open licence in `art/graffiti-OFL.txt`.
- `build.py` models and renders both pieces: `Blender -b --python build.py -- room 3344 144`. The views are `room`, `tall`, `tvface` and `boxface`. It writes to `renders/`.
- `retrim.py` crops the renders and `unlamp.py` paints the lamp out of the room. `unlamp.py` needs the original paintings as `reference/art04.png` (wide) and `reference/art03.png` (tall), which are inside `index.html` in commit 237a56b.
- `art/` holds the finished pictures and the positions of each part.

The television is taped live with the browser's own tab sharing. When the page is served by the private sampler program on 127.0.0.1:5810, it asks that program for an exact clip instead. The public page never looks for it. Add `?friend` to the address there to try the public behaviour.
