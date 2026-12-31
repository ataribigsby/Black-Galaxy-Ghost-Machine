# Black Galaxy Ghost Machine · Studio 79

Studio 79 is a browser studio with a two-part sequencer, a sample-based drum machine, a patch bay and a reel-to-reel recorder. The page is **index.html**. Its working parts are in **parts**, and its pictures, lettering and Dust ’79 drum sounds are in **media**, so keep the folder together.

## Open the studio

Open `index.html` in a current browser (it needs the `parts` and `media` folders beside it), or serve the folder on localhost. For example, run `python3 -m http.server 8000 --bind 127.0.0.1` from the folder and open [the studio](http://127.0.0.1:8000/). The file tools use browser APIs available on localhost and HTTPS. Enable local browser storage to keep named kits between sessions.

Select **Drums** in the sequencer. Click a triangle to listen to a sound, click its name to replace it, or choose **Original** to restore that row from Dust ’79. Tap a step to add a hit and drag up or down to change its velocity. **Play** runs both instruments. **Mute** follows the selected instrument and remembers its setting. The question mark opens the field guide.

## Repeat a synth bar

In **Synth**, press **Copy bar**, choose a destination with the numbered keys or the step arrows, then press **Paste bar**. The amber number between the buttons shows which bar you copied. You can paste again in another bar or pattern. Synth and Drums each keep their own copy until you replace it or reload.

The copy includes all note starts in the displayed 16 steps, from C1 to C7. Each note keeps its pitch, length and velocity. A held note belongs to the bar where it starts, even when its tail extends into the next bar. Paste replaces note starts across all octaves in the selected bar and leaves the drums alone. Pasting an empty bar clears those starts.

Pasting beyond the loop extends it. If a note would overlap another strike of the same pitch or run past step 128, choose **Fit and paste** to shorten only the conflicting notes, or **Cancel** to leave the pattern alone. The copy retains the full lengths. **Undo** restores the last edit.

## Shape the synth

Choose a preset in the green window above Oscillator A. Try **Walnut Bass** for low end, **String Room** for a slow swell, or **Moon Relay** for movement. **Studio ’79** restores the original tone. Changing presets leaves notes, drum sounds, swing, routing and mix levels alone.

Press **Synth controls** to shape the sound as the sequencer runs. With playback stopped, **Audition** plays one note. Press **Grid** or **Song** to get back.

- Choose a waveform for Oscillator B, blend it with A, tune it in semitones and cents, or add **Sub** for a sine wave an octave down.
- Set attack, decay, sustain and release while watching the green envelope display.
- Choose low pass, band pass or high pass. Use **Brightness** for the filter frequency and **Resonance** for emphasis.
- Set the LFO shape and rate. Raise **Vibrato**, **Sweep** or **Tremolo** to vary pitch, filter frequency or volume.
- Use **Synth mix** to balance the synth against the drums.

Drag a knob up or down, hold Shift for fine adjustment and double-click to reset it. The green window reads **Custom** when you edit a sound. **Save** in the main toolbar keeps your sound with the project.

## Repeat a drum bar

Kick sits at the bottom, with Snare directly above it. In **Drums**, the lights under the numbered keys show which bars contain hits. Switch to **Synth** to see where the synth plays.

1. View the bar you want to repeat and press **Copy bar** below the drum grid. The amber window shows the copied bar number.
2. Choose a destination with a numbered key or the step arrows. Press **Paste bar**. The selected bar gets all 16 steps across all 13 rows, including rests and velocities.
3. Choose more bars and press **Paste bar** again. The copy stays available across patterns until you copy another bar or reload the studio.

Each paste replaces the drums in the visible bar and leaves synth notes and kit settings alone. Pasting a beat beyond the loop extends it. Pasting an empty bar clears those 16 steps. **Undo** restores the last edit. The **Copy** button beside **New** still duplicates the whole pattern.

## Print a pattern and bring it back

In **Sequencer**, pull the red **Print to Loop** lever on the right all the way down. Release it early to cancel. A tap, click or keyboard activation also opens the print controls for the selected pattern. Name the take and pick an empty, unassigned slot on any page. Studio plays one pass in real time, up to 60 seconds. It records the synth, arpeggiator and drums through their channel effects. Existing loops stay separate. The recording ends at the pattern boundary. The Loops strip and master effects apply during playback.

The printed pattern takes the loop's name. In Song, its row wears that name on masking tape and its blocks show the recording's waveform, ready to place like any other pattern.

The Loops panel then moves to the next empty slot. A successful print also opens a new pattern with the same instrument, octave and bar count. The new print, and any loops that were playing with it, are switched on there so you can write the next part over them. When you print that part, the loops carried over come out of it again, so each printed row in Song holds one part. Loops whose squares you changed stay, and so does everything in a pattern you have already placed in the song. Pattern playback is selected so you can start writing immediately. If all 64 pattern slots are full, the printed pattern stays open instead. The original pattern now plays the recording wherever it appears in Song. Studio disconnects effects that belonged only to the printed parts when no other pattern uses those live channels. Shared and master effects continue running. Cancel leaves the live pattern alone. Undo reverses a finished print.

**Loops → Resurrect** lists the project's printed slots. Select a take and confirm to restore its notes, hits, instrument, drum sounds and channel effects. A pattern still playing that print with no new live parts returns to live editing. Otherwise Studio creates a separate editable pattern. The project keeps its current tempo, swing and master settings. Shared instruments, drum rows and effect settings can affect other patterns. The old recording stays available, so printing a revision gives it a new slot.

The source belongs to the slot. Save the project before clearing or replacing it. The saved project includes both the recording and its source. An exported WAV only contains audio.

During Studio playback, slow frames or a lagging audio clock temporarily switch the 3D room to the still background. The ghosts stay active. The room comes back when playback stops and the Look around preference stays unchanged.

## Start from a loop

In the sequencer, press **Loops** beside Drums. Click a row to select it, then press **Browse** to pick a sound from the Sample Crate, or drop sound files on the panel. Each one is matched to the song's tempo as it loads and starts with the next **Play**. Change the tempo and every loop follows.

- **Starred loops.** In Browse, click ☆ beside a loop. Turn on **Starred** to filter the current folder and search. Stars stay in this browser.
- **Pages.** The keys **A** to **H** above the squares are pages of eight loops, like the banks on a sampler, so a project holds up to 64. The panel shows one page at a time, but every page keeps playing. Each key has eight lamps: blue for a loaded loop, brighter when it plays in the open pattern, and amber while it sounds. Drop files on a key to load them there. When a page is full, the rest go onto the next one, switched off until you light their bars.
- **Squares.** Each one is a bar. Tap or drag to switch the loop on or off. A loop that is longer than the pattern keeps rolling while the pattern repeats.
- **Editor.** Under **Keep**, **1st half** and **2nd half** cut the loop in half. **Double** takes in twice as much of the file. Drag the amber edges to trim, or drag the middle to slide. **Snap** moves everything in whole beats. **Reset** goes back to the start. The file itself is never changed.
- **Plays as.** The studio works out a loop's length from tempo data in the file, then from a tempo in its name (such as `Funk_92bpm.wav`), and otherwise from the closest fit. If a loop sounds twice too fast or too slow, change this.
- **Keep pitch** holds the notes where they are. **Pitch follows speed** works like a record.
- **Loop effects** opens the loops' own patch bay in the Effects Lab.

Loops on every page are shared by all patterns, and each pattern has its own squares. So one page can hold the verse and the next the chorus. **Save** in the main toolbar keeps the loops inside the project file. WAV, MP3, M4A, FLAC and plain AIFF files up to 60 seconds work. Apple Loops in `.caf` format may not open in Chrome.

## Choose an instrument

Each pattern chooses its own synth. The nameplate beside the notes shows which one. Click its picture to open the synth and turn its knobs, or the arrow to open the menu of instruments. The top cards are the ones already in your project. The cards under **Add an instrument** bring in a new Soultron, Séance Cabinet, Undertow, Rumplestiltsong or Walter Whitekeys, or a copy of the one playing now. Patterns on different synths play together without interfering. Patterns that share a synth share its knobs. A project holds up to eight.

**First Song** opens in Song mode on a first visit. Existing sessions still reopen where you left off. Choose **Load demo** to bring back all 14 bars at 110 BPM, including the kit, two loops and tape. Save your current project first. Undo restores it until your next edit.

**Undertow · Station 6** — Open the bass on **Intro w Undertow** to try 36 presets. Use the two throttles to balance Low End and Brightness. Flip Pick for a firmer attack or Palm mute for shorter notes. Drag Pluck for the strength of the attack, Sustain for the held sound and Release for the tail. Amp Drive adds grit. Slide connects adjacent notes. Octave follows the grid or moves down one or two octaves. A harder note plays louder and brings out the string. Older projects still open, though their Undertow parts use the new bass engine. The retired synth modulation controls have no effect.


### The Séance Cabinet

A choir of ghosts, made without recordings. In the menu of instruments, press **Séance Cabinet**. **Mouth** morphs the vowel from ooh to aah to eee, **Breath** turns singing into whispering, and **Crowd** sets how many ghosts sing each note. Open it for **Throat** (the size of the singers), **Drift**, **Swell** and **Fade**.

## Build a song

Name your patterns, then press **Song**. Every pattern has its own row, with bars running left to right. Click a bar to place a pattern, or drag to paint. Blocks in the same column play together. Click a block to remove it, drag it to move it, or drag its right edge to cut it short or let it repeat. Click a bar number to play from there. The space bar plays and stops from anywhere.

## Meet the ghosts

Press **Play** in the Studio view. The Ghost Veil fills the room with holograms that answer the music. Press the small crescent moon at the top right to see all 15, learn what calls each one, set their strength or turn them off. They never change your sounds or saved projects. The source is in [ghost-veil](ghost-veil/README.md).

## Sample from the television

Click the television or the boombox on top of the sequencer and both come forward.

1. Paste a YouTube link and press **Watch**.
2. Press **Set start** and **Set end** as it plays. **Hear it** plays just that part.
3. Press **Send to boombox**. The browser asks to share this tab. Allow it with tab audio on. The part plays through once while the boombox tapes it, with a little extra at each end. Nothing is uploaded.
4. Click the boombox’s window to open the sound large. Drag the two orange handles to choose a part. They catch on the drum hits. **Trim** drops the rest, **Normalize** makes it as loud as it can go without distorting, and **Undo** steps back.
5. The four brass knobs are speed, bass, treble and worn tape. Drag one up or down, and double-click to reset it. The same four are in the waveform window. Everything you send or save uses the handles and the knobs.
6. **Send to** with the two reels threads it onto the Tape Deck, ready to time-stretch, and takes you there. **Send to Loops** puts it in the first empty row, matched to the song’s tempo. **Send to Drums** puts it on a drum. **Save file** downloads a WAV.
7. **Keep** puts it on the **Cassette shelf**. **Record my song** on the shelf plays the song once and puts it on a cassette. **Watch the ghosts** plays the cassette in the room while the holograms dance to it. Cassettes stay in this browser on this computer, so use Save file for anything you can’t lose.

Taping needs Chrome or Edge on a computer. In any other browser, press **Load a sound** to put an audio file on the boombox. Tape and share only material you have permission to use. The source is in [haunted-pair](haunted-pair/README.md).

### Hell Track

In **Effects Lab**, use the Hell Track module to choose a course, adjust Mix or bypass the effect. Click its race screen to edit the course or use the [direct link](https://ataribigsby.github.io/Black-Galaxy-Ghost-Machine/#hell-track). Try **Pump Track** on a sustained synth part to hear the wobble speed up each beat. Switch **FX** off to compare.

In **Track Builder**, drag an obstacle to a lane or tap it and then tap a spot. Select it to see what it does. Pull its right edge to stretch it or its top handle to change the depth. The red rider on A shapes the audio first. The black and yellow rider on B processes the result.

Try **Mouth Off** on a sustained bass. Select the first Halfpipe and tap **RAD** beside its name. Set the vowels to **OO** and **AH**, then raise **Oscillator mix** to give the voice a buzz. Select a different Halfpipe to give it a different answer.

Each RAD panel has an **Edit** menu. Choose a rider and step to change one piece, or choose the obstacle defaults to change every piece of that type that still uses them. **Use default** reconnects a customized piece. **Reset** restores the factory defaults for that type. Defaults belong to the Hell Track module and stay in place when you switch courses. Saved courses from earlier versions keep their placements and envelopes and use the new sounds.

| Obstacle | What you hear |
| --- | --- |
| Rollers | Separate bass, mid and high distortion into a resonant low-pass sweep and stereo compression |
| Whoops | Wavefolding, a moving band-pass filter, ring modulation and saturation |
| Halfpipe | Three formant peaks moving between vowels, with harmonic drive and an input-sensitive oscillator |
| Gravel | Hard clipping, reduced bit depth and sample-rate reduction |
| Tabletop | A moving EQ boost that backs off on loud hits |
| Launch and Drop | Rising or falling pitch bends with a separate frequency shift in hertz |
| Berm | Stereo panning with a pair of moving comb filters |
| Finish | Tempo-synced ping-pong delay with tone and drive |
| Washboard | Rhythmic pulses with adjustable edges and ring modulation |
| Triple | A captured slice repeated forward, in reverse or alternating |
| Gap | A cut with separate fade-out and fade-in times |

**Pit crew → Sub Protection** starts on. It combines clean bass with the processed sound at a 110 Hz crossover. Turn it off for full-range distortion or pitch dives. Cuts and stutters still affect the entire sound. For a gradual change in effect depth, adjust the course or selected obstacle's attack, decay, sustain and release in Pit crew.

Choose a **Feed**, then press **Play Song** or **Play Pattern**. Changing the feed moves Hell Track to the new channel and leaves the previous channel’s other effects in place. Press the same button to stop or the other one to switch. For a single drum or loop, use Drums or Loops as the only direct feed and choose **Pit crew → Focus**. The Tape Deck can record **After one effect → Hell Track**. **Send to Loops** puts the take in a free slot.

### Flux Capacitor · FC–88

Try it on a sparse drum pattern. Switch **88 MPH** off, set **Time** to 250 ms and leave **Spacing** at 50%. Each hit now has echoes at 125, 250 and 375 ms. Watch the three tubes light up in turn. **Width** pans the early and late echoes apart. **Charge** feeds them back for more repeats.

Switch **88 MPH** on to hear the early head play short slices at double speed and the late head play them backward. The center echo keeps its original pitch and direction. Pull **Mix** down to tuck the echoes behind the beat.

### Colony Collapse · CC–6

A hive of fuzz. **Colony** adds distortion and zooms the honeycomb out, **Collapse** is a ragged bit crush that drops out near the top, **Drone** and **Sting** add the octave below and above, and **Wobble** sways a detuned copy by up to 25 cents.

### Proton Drive · PX–84

Hold a synth note and start with **Cyclotron** at 0.5 Hz. **Power** drives one beam into saturation and the other into wavefolding. Turn **Focus** to find a frequency you like. Raise **Arc** to sweep the beams in opposite directions across the stereo field. At zero, the distortion holds steady.

Press **Cross streams** to multiply the two distorted signals together. Listen for a metallic growl as the beams pass each other. The four red lamps show the sweep speed and the blue column follows the input level. Use **Mix** to bring back the clean attack.

## Keep a kit or share it

| Action | What it keeps |
| --- | --- |
| **Save kit** | A named preset for this browser and site, including the sample assignments and each row’s level, tune and pan. |
| **Export kit** | A portable `.s79kit` file containing the active kit, including unsaved changes, original sample files, slot settings and the current drum mix, mute and draw velocity. |
| **Save** in the main toolbar | A project file with the sequence, synth, current kit, effects, routing and tape, if recorded. |

To share, use **Drums → Export kit**, give the kit a name and select **Download kit**. The original audio, file names and any metadata embedded in the samples travel with the kit. Share only material you have permission to distribute.

On the receiving computer, open this version of Studio 79 and choose **Drums → Import kit**. Review the sound count and name. If that name already exists, the studio suggests a separate copy. Leave the checkbox selected to restore the drum mix, mute and draw velocity on load, or clear it to keep the current project’s values. A muted kit needs to be unmuted to hear it.

The kit file preserves empty rows and all sample bytes. The receiving browser must be able to decode the original sample formats. WAV files are a good choice for moving between systems. Patterns, synth settings, patch cables and tape stay with the project. See [the file format](KIT-FORMAT.md) for details.

## Publish on GitHub Pages

1. If you downloaded an archive, unzip it. Place `index.html` and its folders at the top of your repository and commit them. Keep personal kits and project backups elsewhere.
2. In the repository, open **Settings → Pages**. Choose **Deploy from a branch**.
3. Select the branch containing these files, choose **/(root)**, and save. Open the site link when GitHub finishes publishing.

There is no build step. To make a single file you can double-click or send to a friend, run `python3 one-file.py studio.html`. That copy shows the painted room instead of the 3D one. See [GitHub’s Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Each browser manages its own library. Export important kits and projects before clearing site data or moving to another address. Studio 79 processes your samples locally.

## Included assets

Dust ’79 uses edited drum one-shots generated with Sound. The embedded [Unbounded typeface](https://github.com/google/fonts/tree/main/ofl/unbounded) is distributed under the [SIL Open Font License](Unbounded-OFL.txt).
