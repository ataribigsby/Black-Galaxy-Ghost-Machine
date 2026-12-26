# Working on Black Galaxy Ghost Machine

Several chats work on this studio at once. **GitHub's `main` branch is the master copy.** A copy in a chat, a zip or a downloads folder is out of date as soon as another chat uploads. Every push to `main` goes live on the public page about a minute later.

## Every upload, in this order
1. `git pull` first, even if you pulled earlier in the same chat.
2. Add your part to that fresh `index.html`. Never replace the whole file with a copy from somewhere else.
3. Run `python3 check.py`. If it reports anything missing, stop and fix it.
4. Open the page and test it: your part, Play, the holograms, and saving then reopening a project.
5. Commit and push. If the push is refused, another chat got there first: go back to step 1. Never force push.
6. Check that the live page matches: https://ataribigsby.github.io/Black-Galaxy-Ghost-Machine/

If you are given a zip or a full `index.html` made elsewhere, it will lack newer parts. Find what changed between it and the commit it was made from, and add only those changes.

## Where things are
- `index.html` is the whole app. The public page also loads the 3D room from `look-around/` (`room.js` and `art/`), so never move or remove that folder. If it can't load, the painting shows instead.
- `ghost-veil/` is the source of the hologram layer. `veil.js` and `veil.css` are copied inside `index.html`, so change both places. `attach.py` adds the layer to a page that has none.
- `haunted-pair/` is the source of the TV (`pair.js`, `pair.css`, `pair.html`) and the boombox (`boombox.js`, `boombox.css`). Change those files, then run `python3 haunted-pair/put.py`, which copies them into `index.html`. `hooks.js` holds the small doors into the studio: `HauntedDrums`, `HauntedLoops` (uses `takeLoops`), `HauntedTape` (uses the Tape Deck's `loadTape`) and `HauntedStudio`. The boombox's knobs live in `machine()`, which both plays live and prints files, so what is heard is what is sent. Its moving parts are drawn over the picture in the picture's own 1900 by 1458 dots. Cassettes live in the browser's `haunted-cassettes` database, not in the project; a recorded song also keeps its notes and hits so the holograms can dance to it. `attach.py` adds the pair to a page that has none.
- `seance-cabinet/` is the Blender source of the ghost choir's face. Its pictures sit in the `seanceArt` script inside `index.html`, and the `Cabinet` block moves them. While it is open it borrows the studio's own knobs, then puts them back.
- `rumplestiltsong/` is the Blender source of the cello and viola's face, wheel and little man. `pack.py` puts the pictures into `index.html`; the sound and screen live only there (see its README).
- `look-around/` is a separate test page: the whole room as solid objects that move with a phone's tilt or the mouse. Only the sky is still a flat picture. `room.js` is the engine, shared with the studio; `index.html` is just the test page around it. Fabian's Mac has a copy in `~/projects/lid-view` that also follows the laptop lid.
- `solid-room/` joins that room to the real studio, and is live on the public page. `studio.js` and `studio.css` are copied inside `index.html`, so change both places. `attach.py` adds it to a page that has none. Fabian's Mac has a copy in `~/projects/lid-view/studio` that also follows the laptop lid. Name plates, the TV button and the holograms lean with the room (`follow` in `studio.js`), and the cube key at the top opens its small panel. A phone held upright still shows the painting.
- `pair-3d/` is the solid TV and boombox, built from `haunted-pair/build.py`. `build.py bake 40` takes about 17 minutes.
- `sequencer-3d/`, `tape-deck-3d/`, `rack-3d/` and `speaker-3d/` are the Blender sources of the solid gear in `look-around/`. `build.py bake 36` in the last three takes about 7 minutes and writes straight to `look-around/art`; for the sequencer run `build.py bake 48` (12 minutes), then `pack.py`. `build.py preview` gives a quick picture to compare with the painting. `build.py spots` in the first three rewrites where the live screens, needles and lamps sit, without baking.
- `room-3d/` is the room itself: desk, chair, window wall and two shelf walls. Put the original painting at `/tmp/room.png` (it is the big PNG inside `index.html`), then run `build.py preview 24`, `build.py seen`, `build.py bake 24` (about 10 minutes; name one part to bake only that, or `bake 2` for a quick draft), then `pack.py`. `light.py` holds the lamps. The desk and window wall take the painting itself wherever its painter could see them, and Blender's version everywhere else. Bake the gear first: the room loads it to cast its shadows. `sky.py` paints the sky past the window's edges. An earlier, brighter room, which Fabian chose to replace, is kept at `look-around-brighter/` so he can compare (it borrows the gear, and the flat `pair.webp`, from `look-around/art`). `look-around/cut.py` is the older flat-layer version: `pair.webp` still comes from it, and `pack.py` reads its outlines.
- `solid/kit.py` holds the shared tools. Its `Place` finds the lens the painter used for each piece. Parts that turn are baked without light, and the page works out their shine. The page mirrors the one speaker to make the pair. On the test page its cones move to a stand-in beat; in the studio they follow the real drums.
- Loops (the LP-8) live in `index.html` in two blocks: `THE LOOP DECK` (sound, tempo matching, loading) and `THE LOOP PANEL` (squares and editor). Loops belong to the project in `loopKit`; each pattern lights bars in `pattern.loops`. A slot in `loopKit` is replaced on every edit, never changed in place, because Undo keeps the old one. `GhostStretch.fit` runs in a worker made from the `ghostStretch` script, so that script must not use anything outside itself.
- The Tape Deck (RT-7) is the block `THE TAPE DECK` in `index.html`, with its look in the CSS block of the same name. One reel, worked from two sides: record the studio, or stretch a loop. `reel.beat` is how long one beat of the tape itself lasts, and speed always comes from that, never from the pattern's length, so a long loop is never squeezed. Change speed or cut through `setDeck`. The splice switch swaps the cut between two sets of edges (`reel.cut` says which is on, `reel.other` holds the other), and the recording itself is never shortened.
- The Tape Deck and Loops share `readBeats` (finds a loop's tempo from the file, its name, or by listening), `buildFit` (stretching, in a background worker) and `seatLoops` (puts loops in their rows). A change to one of these changes both.
- `check.py` lists the finished parts. Add a line for each new part.

## Adding a new part
- Keep it in its own clearly named block, and let old saved projects open without it.
- Each pattern names its instrument in `pattern.synth`; the project lists them in `instruments`. A new kind of instrument goes in the `INSTRUMENTS` table (`build`, `update`, `play`, `dispose`), and `normalize` must accept its `type`. `settings` always means the open pattern's instrument.
- An effect goes in through `register({type:...})` and then appears in the Lab by itself.
- Give the holograms something to react to where it makes sense. `window.GhostVeil` listens to notes and hits.
- Anything needing Python on Fabian's Mac cannot run on the public page. Keep it in its own project, and make the page work without it.
- This repository is public. No keys, personal files, or audio that belongs to someone else.

## Fabian's taste
Large, readable type and no typewriter fonts. The Studio view stays uncluttered. New objects match the 1979 walnut and brushed metal room. Explain things in plain language, one question at a time.
