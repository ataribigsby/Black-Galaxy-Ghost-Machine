# Soultron, the main synth
Its files and saved-project type are still called `orbit`, its first name, so projects made with it keep opening.
A plug-in instrument of type `orbit`. New and blank projects start on it.
- `parts/orbit-dsp.js` is the sound, one function that runs in the audio thread. `orbit-sounds.js` holds the knobs, the Thrust flight plans and the factory sounds. `orbit-panel.js` draws the dashboard, TV and window. `orbit.js` plugs it into the studio.
- A project keeps each knob as `ob_<id>`, except Echo and Space, which are the studio's own `delay` and `reverb`. Never rename a knob id or a sound.
- `python3 orbit/build.py face` renders the dashboard in Blender (`build.py lever` the Thrust handle), and `pack.py` puts them into `media/`. The live window, TV, four knobs and lever use the top 590 units of the 2000 by 1460 sheet. The main strip and four drawers use `orbBanks` in the panel. It also writes `art/bulbs.json`, whose list is copied into `orbit.js`.
- Lettering: Permanent Marker (`PermanentMarker-LICENSE.txt`).

The main strip keeps brightness, resonance, volume envelope, echo and space in view. Open one drawer at a time. Click it again to close it. Tips explains each knob. Double-click a knob to return to its starting sound. An asterisk marks an edited preset.

* Oscillators mixes and tunes the two sound sources.
* Filter shapes tone over the life of each note.
* Motion controls vibrato, filter sweeps, pulse movement and chorus.
* Playing sets chord or single-note behavior, glide, octave, sub, velocity, key tracking and unison.

Run `node tests/soultron.cjs` to check preset ranges, audio output, full Thrust chords and switching between play modes.
