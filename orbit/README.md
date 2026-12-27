# Soultron, the main synth
Its files and saved-project type are still called `orbit`, its first name, so projects made with it keep opening.
A plug-in instrument of type `orbit`. New and blank projects start on it.
- `parts/orbit-dsp.js` is the sound, one function that runs in the audio thread. `orbit-sounds.js` holds the knobs, the Thrust flight plans and the factory sounds. `orbit-panel.js` draws the dashboard, TV and window. `orbit.js` plugs it into the studio.
- A project keeps each knob as `ob_<id>`, except Echo and Space, which are the studio's own `delay` and `reverb`. Never rename a knob id or a sound.
- `python3 orbit/build.py face` renders the dashboard in Blender (`build.py lever` the Thrust handle), and `pack.py` puts them into `media/`. Positions are on a 2000 by 1460 sheet, matched by `orbSpots` in the panel. It also writes `art/bulbs.json`, whose list is copied into `orbit.js`.
- Lettering: Permanent Marker (`PermanentMarker-LICENSE.txt`).
