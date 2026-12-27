# Strange Daylight, the mastering set

`build.py` makes the panel in Blender: an army footlocker with a round window, seen straight on. Run it with Blender's Python module (`pip install bpy`), from the studio's folder:

    python3 strange-daylight/build.py day       # the panel by day
    python3 strange-daylight/build.py uv        # the same panel under blacklight, with its hidden markings
    python3 strange-daylight/build.py open      # the two flip switches with their red covers up (and uvopen)
    python3 strange-daylight/build.py ufo       # the visitor
    python3 strange-daylight/pack.py            # puts them into media/

The words, pointers and window are drawn live by `parts/effect-daylight.js`. Knob positions are in its `KNOBS` table and match the picture, 2100 by 1240 dots.
The sound is `parts/effect-daylight-dsp.js`. The lettering on the lid is Stardos Stencil, under the SIL Open Font License.
