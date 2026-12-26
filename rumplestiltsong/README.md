# Rumplestiltsong (cello and viola)
A plug-in instrument of type `rumple`. Its code is inside `index.html` (search `RUMPLESTILTSONG` for the sound, `function spin(` for the screen, `rumpleKnobs` for the knobs).
- `build.py face`, `build.py wheel` and `build.py imp` render the oak panel, the spinning wheel and the little man in Blender. `night.py` paints the forest behind them. `pack.py` puts all four pictures into `index.html`.
- Knob positions on the panel are set where `rumpleKnobs.forEach` gives each knob its `--x` and `--y`; they match the numbers in `build.py`.
- The strings stay on three separate audio channels until the wooden body, so the screen can draw each one. The gold thread shows the finished sound.
- The lettering is Almendra Bold (`Almendra-OFL.txt` is its license).
