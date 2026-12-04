# Black Galaxy Ghost Machine

A polyphonic browser instrument with a 13 × 16 note grid, named patterns, a song arranger, a modular effects Lab, and an ’80s laser / VHS / hi-fi stereo aesthetic.

**Open `index.html` to play.** It is a self-contained HTML file: no install, build, account, API key, external fonts, or server is required. Sound starts after a click or key gesture.

## Upload to GitHub

1. Unzip the release and open the `black-galaxy-ghost-machine` folder.
2. Create a GitHub repository, then upload the **contents of that folder**. `index.html` must be at the top level of the repository. Upload the extracted files, not the ZIP itself.
3. Commit the files to your `main` branch.
4. To make it playable online, open the repository’s **Settings → Pages**. Choose **Deploy from a branch**, select **main** and **/(root)**, then save.
5. GitHub Pages will show your site URL when deployment finishes.

A public repository works with GitHub Free. GitHub Pages normally publishes a public website; a private repository does not by itself make the website private. See the [official GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

You can also publish just `index.html` for a minimal site. The other files provide editable source, tests, and documentation.

## Play

- **13 notes × 16 steps:** lower C through upper C, with base octaves 2–6. Every column is one sixteenth note; each pattern is one bar of 4/4.
- **Polyphony:** stack notes vertically for chords. Notes have independent oscillators and ADSR envelopes, with overlapping release tails.
- **Pattern mode:** create, name, copy, and delete patterns. Each stores its notes and octave. Up to 64 patterns per project.
- **Song mode:** tap a pattern in the bank to append a one-bar card. Drag cards to reorder, or use Earlier / Later. Repeat or remove placements and choose looping or single playback. Up to 256 bars.
- **Sound:** four oscillator waveforms; attack, decay, sustain, release; low-pass cutoff and resonance; bass / treble EQ; echo, reverb, swing, and master volume.
- **Tempo:** type 30–300 BPM. Tempo, voice, and tone controls apply to the project.
- **Editing:** click or drag to paint notes. Arrow keys move between cells; Space or Enter toggles the focused cell. Space outside a control starts or stops playback.
- **Saving:** automatic browser save plus JSON project export/import. Save Project includes all patterns, their names, arrangement, tempo, and sound settings. Undo restores the last note or structural edit.

Switching between Pattern and Song, or modifying the arrangement, stops playback so the next Play starts from the beginning. Entering the Lab keeps the current pattern or song playing so you can patch and adjust effects live. Playback also pauses when the page is hidden. Stop fades voices; effect tails decay naturally.

## Lab: modular effects switchboard

Press **Lab** to reveal the patchboard. The complete synth mix, including its EQ, echo, and reverb, enters the **Full mix OUT** jack. Patch through any effects you want, then return to **Speakers IN**. The master volume remains last in the signal path.

- Drag from an **OUT** jack to an **IN**, or click OUT and then IN. Click an input to unplug it; the expandable Cable list also has individual Unplug buttons. Escape cancels a pending cable.
- Each effect input takes one cable; patching another replaces it. Outputs can feed multiple destinations, and Speakers can sum multiple returns for parallel processing. External feedback loops are rejected; use Tape delay’s Feedback knob for controlled repeats.
- **Direct** restores Full mix → Speakers. **Starter chain** patches Full mix → Overdrive → Lo-fi → Tape delay → Speakers. **Unpatch all** removes all cables and silences the return until you reconnect it.
- **Bypass Lab** temporarily sends the mix directly to Speakers without losing your cables. The Lab affects audio in all three views; leaving the Lab does not disable it.
- Choose **Current pattern** or **Song arrangement** as the playback source in the Lab. Changing this selector stops playback; press Play to restart. The return meter measures the processed signal before master volume.
- Routing edits briefly fade the return while reconnecting, avoiding cable-change clicks. Delay and glitch buffers can retain short tails. The output compressor controls peaks when parallel signals sum.

| Effect | Controls | Processing |
| --- | --- | --- |
| Overdrive | Drive, Tone, Mix | Oversampled soft saturation and a low-pass tone filter |
| Bitcrusher | Bit depth, Sample rate, Mix | Amplitude quantization and sample-and-hold reduction |
| Lo-fi | Bandwidth, Wow, Wear, Mix | Narrow-band filtering, modulated delay, soft saturation, and flutter |
| Tape delay | Time, Feedback, Tone, Mix | Dark, saturating feedback echoes; time changes bend pitch |
| Micro glitch | Slice, Repeats, Chance, Reverse, Mix | Captures the preceding 20–250 ms of live audio and repeats it in short, softened slices |

The first glitch cycle records the input before it can replay a slice. At Chance 100%, every subsequent cycle captures and repeats; at 0%, the signal passes through. Mix 0% bypasses an individual effect’s sound.

Custom processing uses an AudioWorklet on supported browsers. A ScriptProcessor compatibility path uses the same algorithms if worklets are unavailable; the Lab reports which engine is active. HTTPS (including GitHub Pages) or localhost gives the best worklet support. No worklet file or external dependency is fetched: the standalone build creates its module from embedded code.

Project export and autosave include every Lab parameter, cable, bypass state, selected view, and playback source. Earlier project formats load with a direct, unprocessed Lab connection.

## Keep your projects

Browser autosave belongs to the current browser and page origin. Before moving from a local file to GitHub Pages, use **Save Project**, then **Load Project** on the new site. No project data is uploaded by the instrument itself.

Older Starlite project files remain compatible. Original 12-row patches receive a blank upper-C row while every existing note keeps its pitch. The internal `starlite-patch-v1` storage key is deliberately retained to recover existing autosaves at the same location. Imported pattern names remain yours; the new theme never renames your patterns.

## Edit the code

- `index.html` — ready-to-play, self-contained release; generated from the source below.
- `dist/index.html` — editable page markup.
- `dist/style.css` — responsive layout and retro stereo styling. The Black Galaxy theme section contains the final skin.
- `dist/app.js` — Web Audio synthesis, scheduling, and interface behavior.
- `dist/model.js` — project validation, migration, pitch mapping, and song progression.
- `dist/lab-model.js` — module controls, cable validation, and routing defaults.
- `dist/lab.js` — switchboard interface, cable drawing, and native audio graph.
- `dist/dsp.js` — shared bitcrusher, lo-fi, and captured-slice DSP for worklets and compatibility mode.
- `build.mjs` — creates the standalone root `index.html`.
- `tests/model.test.cjs` — checks legacy imports, full-octave pitches, project round trips, reordering, and song progression.
- `tests/lab.test.cjs` — checks routing, feedback rejection, Lab persistence, quantization, stereo processing, captured slices, and DSP reset.

With Node.js installed, no dependencies need to be installed:

```sh
npm test
npm run build
```

Or run `node --test tests/*.test.cjs` and `node build.mjs` directly. After changing files in `dist`, rebuild and commit the updated root `index.html` along with your source. GitHub Pages serves that committed file; there is no remote build step.

For a local HTTP preview with Python installed:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Use `http://localhost:8000/dist/` while editing the separate source files.
