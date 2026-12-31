# Working on Black Galaxy Ghost Machine

Several chats work on this studio at once. **GitHub's `main` branch is the master copy.** A copy in a chat, a zip or a downloads folder is out of date as soon as another chat uploads. Every push to `main` goes live on the public page about a minute later.

## Every upload, in this order
1. `git pull` first, even if you pulled earlier in the same chat.
2. Change only the files of your own part, listed below. Never replace a file with a copy from somewhere else.
3. Run `python3 check.py`. If it reports anything, stop and fix it. It also updates the `?v=` stamps in `index.html`, which make browsers fetch the parts that changed, so upload `index.html` along with your part.
4. Open the page and test it: your part, Play, the holograms, and saving then reopening a project.
5. Commit and push. If the push is refused, another chat got there first: go back to step 1. Never force push. If only `?v=` stamps conflict, keep either side and run `check.py` again.
6. Check that the live page matches: https://ataribigsby.github.io/Black-Galaxy-Ghost-Machine/

If you are given a zip or a full page made elsewhere, it will lack newer parts. Find what changed between it and the commit it was made from, and add only those changes. Until commit df651c8 the whole studio was one `index.html`.

**Trial copies for Fabian:** `python3 one-file.py trial.html` packs the studio, with your changes, into one page he can double-click. It shows the painted room, not the 3D one. Never upload it or edit it. To test the real thing, run `python3 -m http.server 8000 --bind 127.0.0.1` in the folder.

## How the studio is put together
- `index.html` is the page: the markup of every panel, with a comment above each section, then the list of files to load. It holds no working code and no pictures.
- `parts/` holds the working code, a `.js` for what a part does and a `.css` for how it looks. Read only the files of the part you are changing.
- `media/` holds pictures, lettering, the hologram models and the factory drum sounds. Do not open these as text: some are megabytes long. If you change a picture, give it a new name, so nobody sees the old one from their browser's memory.
- All the parts share one set of names, as if they were still one file. So a part can use another's functions directly, but no two parts may use the same name at the top level. `check.py` catches that.
- The order of the list matters. While it is loading, a part can use only what is above it; inside a function that runs later, it can use everything. `start.js` puts everything on screen. For `.css`, later files win.
- A part is an ordinary script, not a module, because modules do not work in a page opened by double-clicking.

| To change | Look in `parts/` |
| --- | --- |
| Names everything shares, what is playing, the message line | `core.js` |
| Shared look, sizes for small windows | `studio.css`, `studio-sizes.css`, `fonts.css` |
| Icons and how knobs turn | `dials.js` |
| Studio view: painting, needles, 3D room, holograms | `studio-room.js`, `room-3d.*`, `ghost-veil.*` |
| Television and boombox | `tv.*`, `boombox.*`, `tv-boombox-doors.js` |
| Moving between views | `navigation.js` |
| Synth notes and the keyboard beside them | `note-grid.*`, `keyboard.css` |
| Moving notes, and the Lasso that works on several at once | `note-lasso.*` |
| The slider that makes the notes bigger, and scrolling the enlarged grid | `note-zoom.*` |
| Second screen: opening a window on another monitor, then what each window shows | `second-screen.*`, `big-sequencer.js`, `big-mixer.js` |
| Drums: playing, panel, kits and kit files | `drums.js`, `drum-panel.*`, `drum-kits.*` |
| Synth, Drums and Loops switch | `sequencer-panels.js` |
| Loops: sound and loading, then the panel | `loops.js`, `loops-panel.*` |
| Sample Crate: look through a folder of sounds, preview, load | `sample-crate.*` |
| Patterns, then the song | `patterns.js`, `song.*` |
| Print to Loop: the lever, its window, and Resurrect | `print-loop.*` |
| The volume line on each song block: its sound, then its window | `song-volume.*` |
| Which instrument plays, its knobs, the menu of instruments (the drawer) | `instruments.*` |
| The little picture of each instrument, shown in the menu, nameplate, song, Mixer and Lab | `instrument-pictures.js` |
| Each instrument | `orbit*` (Soultron, the main synth; see `orbit/README.md`), `synth-studio.*` (Walter Whitekeys, the original synth), `seance-cabinet.*`, `undertow.*`, `rumplestiltsong.*`, `fun-machine.*` with its sound in `fun-machine-dsp.js` (Fun Machine, the electric piano) |
| Channels: the paths from drums, synths and loops to the Lab, then the Mixer page | `mixer.js`, `mixer-panel.*` |
| Effects Lab: rack and simple effects, cable rules, sound engine, board | `effects-rack.js`, `effects-model.js`, `effects-engine.js`, `effects-lab.*`, `effects-plugs.css`, `effects-tools.css`, `cable-warning.js` |
| Each big effect | `effect-scratch.*`, `effect-flux-proton.*`, `effect-colony.*`, `effect-crunch.*` with its sound in `effect-crunch-dsp.js` (Gaggintosh, the bitcrusher), `effect-daylight.*` with its sound in `effect-daylight-dsp.js`; `effects-dsp.js` is the sound of flux, proton, the classic crusher, lo-fi and glitch |
| Spectral EQ, a tone curve for any one sound: its sound, then its panel | `eq.js`, `eq-panel.*` |
| Arkadia Retrocade, the arpeggiator: rules, presets and timing, then the cabinet and its tips | `arpeggiator.js`, `arkadia.*` |
| Play, Stop, tempo and the clock | `transport.js` |
| The Song / Pattern switch beside Play | `play-switch.*` |
| Tape Deck, and the stretching it shares with Loops | `tape-deck.*`, `tape-stretch.js` |
| The demo song, for first visits and Load demo | `demo-song.js` |
| Blank project | `blank-project.js` |
| What a project holds, then saving, opening and Undo | `project-format.js`, `project.js` |

## Where things come from, and how they work
- The page loads the 3D room from `look-around/` (`room.js` and `art/`), so never move or remove that folder. If it can't load, the painting shows instead.
- `ghost-veil/` is the Blender source of the hologram models. The layer itself is `parts/ghost-veil.js` and `.css`.
- `haunted-pair/` is the Blender source of the TV and the boombox. Their markup is the last section of `index.html`. `tv-boombox-doors.js` holds the small doors into the studio: `HauntedDrums`, `HauntedLoops` (uses `takeLoops`), `HauntedTape` (uses the Tape Deck's `loadTape`) and `HauntedStudio`. The boombox's knobs live in `machine()`, which both plays live and prints files, so what is heard is what is sent. Its moving parts are drawn over the picture in the picture's own 1900 by 1458 dots. Cassettes live in the browser's `haunted-cassettes` database, not in the project; a recorded song also keeps its notes and hits so the holograms can dance to it.
- `seance-cabinet/` is the Blender source of the ghost choir's face. Its pictures are in `media/seance/`, `parts/seance-cabinet-art.js` says where they sit, and the `Cabinet` block in `seance-cabinet.js` moves them. While it is open it borrows the studio's own knobs, then puts them back.
- `rumplestiltsong/` is the Blender source of the cello and viola's face, wheel and little man. `pack.py` puts the pictures into `media/`. `undertow/` is the same for the bass.
- `fun-machine/` is the Blender source of the Fun Machine. `build.py face` renders it with everything off and `build.py lit` with every tab pressed, lamp lit and key down. `pack.py` puts both into `media/`, and the page lays pieces of the lit one over the other. The places of knobs, tabs and keys are the same numbers in `build.py` and `fun-machine.js`. Its lettering is Shrikhand (`fun-machine/Shrikhand-OFL.txt`). `node tests/fun-machine.cjs` checks the level and safety of every sound.
- `crunch/` is the Blender source of Gaggintosh's computer, keys, floppy disks and screen ghost. `build.py` renders them into `crunch/art/`, `pack.py` puts them into `media/`. `cal.py` measures the sound and writes the knob tables inside `effect-crunch-dsp.js`, so that the whole turn of a knob does something: run it after changing that sound. The first Bitcrusher is still `crusher` in `effects-rack.js`, marked `legacy`, so older projects sound the same. `kind` is saved as a number, so new disks go at the end.
- `strange-daylight/` is the Blender source of the mastering set's panel. `build.py day`, `uv`, `open`, `uvopen` and `ufo` render it, `pack.py` puts it into `media/`. Its lettering is Stardos Stencil (`strange-daylight/StardosStencil-OFL.txt`), baked into the picture. Strange Daylight is two modules behind one card: `daylight` on Master and `daydrums` on Drums. The marks in its entry (`only`, `last`, `late`, `single`, `partOf`, `sides`) are rules in `effects-model.js` and `effects-lab.js` that any effect may use. The night recipes are the `X` table in `effect-daylight.js`. They never overwrite the player's own knobs: `eff()` works out what sounds, and `touch` keeps the knobs moved at night.
- `arkadia/` is the Blender source of the arpeggiator's cabinet, lit buttons, joystick and coin slot. `build.py face` and the others render them, `pack.py` puts them into `media/`. Its lettering is Righteous (`arkadia/Righteous-OFL.txt`).
- `look-around/` is a separate test page: the whole room as solid objects that move with a phone's tilt or the mouse. Only the sky is still a flat picture. `room.js` is the engine, shared with the studio; `index.html` is just the test page around it. Fabian's Mac has a copy in `~/projects/lid-view` that also follows the laptop lid.
- `parts/room-3d.js` and `.css` join that room to the real studio. Fabian's Mac has a copy in `~/projects/lid-view/studio` that also follows the laptop lid. Name plates, the TV button and the holograms lean with the room (`follow` in `room-3d.js`), and the cube key at the top opens its small panel. A phone held upright still shows the painting.
- `pair-3d/` is the solid TV and boombox, built from `haunted-pair/build.py`. `build.py bake 40` takes about 17 minutes.
- `sequencer-3d/`, `tape-deck-3d/`, `rack-3d/` and `speaker-3d/` are the Blender sources of the solid gear in `look-around/`. `build.py bake 36` in the last three takes about 7 minutes and writes straight to `look-around/art`; for the sequencer run `build.py bake 48` (12 minutes), then `pack.py`. `build.py preview` gives a quick picture to compare with the painting. `build.py spots` in the first three rewrites where the live screens, needles and lamps sit, without baking.
- `room-3d/` is the room itself: desk, chair, window wall and two shelf walls. Put the original painting at `/tmp/room.png` (it is `media/room-wide.png`), then run `build.py preview 24`, `build.py seen`, `build.py bake 24` (about 10 minutes; name one part to bake only that, or `bake 2` for a quick draft), then `pack.py`. `light.py` holds the lamps. The desk and window wall take the painting itself wherever its painter could see them, and Blender's version everywhere else. Bake the gear first: the room loads it to cast its shadows. `sky.py` paints the sky past the window's edges. An earlier, brighter room, which Fabian chose to replace, is kept at `look-around-brighter/` so he can compare (it borrows the gear, and the flat `pair.webp`, from `look-around/art`). `look-around/cut.py` is the older flat-layer version: `pair.webp` still comes from it, and `pack.py` reads its outlines.
- `solid/kit.py` holds the shared tools. Its `Place` finds the lens the painter used for each piece. Parts that turn are baked without light, and the page works out their shine. The page mirrors the one speaker to make the pair. On the test page its cones move to a stand-in beat; in the studio they follow the real drums.
- Loops (the LP-8) are `loops.js` (sound, tempo matching, loading) and `loops-panel.js` (squares and editor). `loopKit` holds 64 loops, 8 pages of 8 numbered straight through (`M.LOOP_PAGES`, `M.LOOP_ROWS`); older projects hold 8, which become page A. The panel always shows the page of `activeLoop`, and all pages sound. Use `loopPlace(r)` for a loop's place (A1 to H8), `loopLabel(r)` for the name to show (the player's own `label`, or else the file's), and `freeLoop(from)` for the next empty place. The browser keeps each page under its own name (`loops`, `loops:B` …), so `storeLoops` only writes pages that changed. Play waits for `loopsInPlay()` (`fitForPlay`), and `fitRest` matches the others afterwards. Loops belong to the project in `loopKit`; each pattern lights bars in `pattern.loops`. A slot in `loopKit` is replaced on every edit, never changed in place, because Undo keeps the old one. `GhostStretch.fit` runs in a background worker made from `makeStretch` in `tape-stretch.js`, so that function must not use anything outside itself.
- The Sample Crate reads a folder on the visitor's own computer and uploads nothing. Chrome and Edge use `showDirectoryPicker`, and the folder's handle is kept in the browser database (`tapeStore`, slot `crate`). Safari and Firefox lack it, so a hidden `webkitdirectory` file input stands in and the folder is picked again after each reload. It loads through `takeLoops`, `HauntedDrums` and `HauntedTape`, finds tempos with `readBeats` and stretches with `buildFit`, so a change to those changes it too. Its preview goes straight to `master`.
- Arkadia Retrocade: each pattern keeps its own setting in `pattern.arp` (none means off), read by `readArp`. While its coin is in, the clock skips that pattern's grid notes and calls `playArp`, in Pattern and in Song. In `M.songStep`, notes that belong to a run carry `run`. The run goes through the same `note()` as everything else, so instruments, effects, mixer and holograms need nothing extra. Presets are found by name, so never rename one. Every control in the cabinet needs a `data-tip` with an entry in `TIPS`.
- Print to Loop records a pattern's live parts into a loop slot, with their source in the slot's `origin`. The pattern keeps its id, takes the loop's name and plays the recording. `ownPrint(p)` in `song.js` finds that loop, and is how a Song row knows to wear tape. The new pattern that opens carries the loops that were playing, listed in `pattern.under`, only to write against: `lift` takes them out again when that pattern is printed, unless their squares were changed or the pattern is already in the song.
- Song volume lines: a block may carry `vol`, `[[step, level], ...]` counted from its own first step; none means 100%. A pattern with a line anywhere in the song is played through its own copy of its instrument and its own fader (`songFaders`), so another pattern sharing that instrument is untouched. Anything new that makes sound in the song must take the pattern's `ride`, as `note()` and `triggerHit()` do, or it will ignore the line. When several patterns light the same loop at once, the louder line wins.
- The Tape Deck (RT-7): one reel, worked from two sides: record the studio, or stretch a loop. `reel.beat` is how long one beat of the tape itself lasts, and speed always comes from that, never from the pattern's length, so a long loop is never squeezed. Change speed or cut through `setDeck`. The splice switch swaps the cut between two sets of edges (`reel.cut` says which is on, `reel.other` holds the other), and the recording itself is never shortened.
- The Tape Deck and Loops share `readBeats` (finds a loop's tempo from the file, its name, or by listening), `buildFit` (stretching, in a background worker) and `seatLoops` (puts loops in their rows, and lights only those on the first one's page). A change to one of these changes both.
- A synth note can last up to `M.STEPS`, the longest pattern. The Length fader's scale isn't even, so read it through `faderLength` and `faderPlace`. The clock keeps an eye on notes longer than a bar (`watchLong` in `transport.js`) and stops them when they are shortened, removed or left behind.
- `check.py` lists the finished parts. Add a line for each new part.

- The Effects Lab's cables start from channels: `drums`, `loops` and one `synth:<instrument id>` for each instrument. Each channel's cables end at `master`, and one more run goes from `master` to `output`. `effects-model.js` holds those rules, and `normalize` there turns the two cables of older projects (`source` and `drums`) into one set for each channel, sounding the same. `mixer.js` gives each instrument its own `strip`. The board shows one channel at a time (`lab.show(id)`), and slides one place, up then down in turn. A new instrument needs nothing extra: `newInstrument` runs its cable straight to Master.
- Spectral EQ is not a Lab module and has no cables. Every channel, drum row and loop row has an `eqPlace` between its level and its pan. Its browser filters exist only while a band there is in use: each costs about as much as the next, so never build them in advance. A loop's curve is in its `loopKit` slot; all others are in `mixer.eq`, under the Mixer's own ids. Change a curve only through `setEq`, with a new object. New filters start at rest and then move, because adding or removing one mid-wave clicks. Lab Bypass turns the EQs off too. Any copy of a channel's sound that must match it exactly, as in `hell-focus.js`, needs an `eqPlace` with the same id.
- The Mixer page only shows and changes levels that live elsewhere: an instrument's `synthLevel`, `mixer.drumLevel`, `mixer.loopLevel`, `mixer.slots`, each loop's own level and pan, and the main `volume`. Its own additions, pan, mute and solo for each channel, are in `mixer.desk`. To ask whether a channel can be heard, use `silent('drums')`, `silent('loops')` or `silent('synth:'+id)`, never the mute switches directly, because Solo counts too. Names on masking tape are drawn by `tapeName` for both mixers. The tape's picture comes from `mixer-tape/tape.py`.

- The second-screen windows are empty pages that the studio draws into. All code, sound and data stay in the studio's own window, so in those files use `win.document`, never `document` or `$`, to find things on the second screen. Any change to notes, hits, loops or levels must reach `SecondScreens.changed()`, or the second screen shows it late; `persist()`, `renderRow`, `renderHits` and `refreshMixer` already call it. While the studio's window is covered, the second screen keeps the music going through `schedule()` and `oneFrame()`. The Big Sequencer has its own lasso, separate from `note-lasso.js`, but moves notes with the same `shiftNotes`.

- What plays and what shows are separate. `sourceMode` is what Play plays, set only by the switch beside Play (`choosePlays`). `screenMode` is what the Sequencer shows, set by the Pattern and Song tabs (`switchMode`). Ask `sourceMode` about sound and `screenMode` about the screen. To light a step in the open pattern, use `patternStep()`: it also knows where the pattern is while the song plays.

## Adding a new part
- Give it its own `.js` and `.css` in `parts/`, starting with a comment that says what it is, and add them to the list in `index.html`. Pictures go in `media/`. Let old saved projects open without it.
- Each pattern names its instrument in `pattern.synth`; the project lists them in `instruments`. A new kind of instrument goes in the `INSTRUMENTS` table (`build`, `update`, `play`, `dispose`), and `normalize` must accept its `type`. Keep its knobs, factory sounds, sound and screen in its own file, as `undertow.js` does, and add it to `KINDS`, `INSTRUMENTS` and the knob list in `instruments.js`, and draw its picture in `instrument-pictures.js`. The menu then shows a card for it by itself. `settings` always means the open pattern's instrument.
- An effect goes in through `window.GhostModules.register({type:...})` in its own `effect-*.js`, and then appears in the Lab by itself.
- Give the holograms something to react to where it makes sense. `window.GhostVeil` listens to notes and hits.
- Anything needing Python on Fabian's Mac cannot run on the public page. Keep it in its own project, and make the page work without it.
- This repository is public. No keys, personal files, or audio that belongs to someone else.

## Fabian's taste
Large, readable type and no typewriter fonts. The Studio view stays uncluttered. New objects match the 1979 walnut and brushed metal room. Explain things in plain language, one question at a time.
