# The haunted pair
The Blender source of the Ghostvision television and the Black Galaxy boombox, which stand on the sequencer in the Studio view and come forward together.

- The working parts are in `parts/`: `tv.js`, `tv.css`, `boombox.js`, `boombox.css`, and `tv-boombox-doors.js`, which is how they reach the studio's drums, loops, tape and song. Their markup is the last section of `index.html`.
- `build.py` models and renders both pieces: `Blender -b --python build.py -- room 3344 144`. The views are `room`, `tall`, `tvface` and `boxface`. It writes to `renders/`.
- `retrim.py` crops the renders. The finished crops go into `media/` as `tv-boombox-wide.webp` (room), `tv-boombox-tall.webp` (tall), `tv-face.webp` and `boombox-face.webp`. `art/` holds the positions of each part, which are also `PLACES` in `parts/tv.js`.
- `unlamp.py` paints the lamp out of the room. It needs the original paintings as `reference/art04.png` (wide) and `reference/art03.png` (tall), which are inside `index.html` in commit 237a56b. The results are `media/room-wide.png` and `media/room-tall.png`.
- The graffiti lettering is Sedgwick Ave Display (`media/graffiti.woff2`), under the open licence in `art/graffiti-OFL.txt`.

The television is taped live with the browser's own tab sharing. When the page is served by the private sampler program on 127.0.0.1:5810, it asks that program for an exact clip instead. The public page never looks for it. Add `?friend` to the address there to try the public behaviour.
