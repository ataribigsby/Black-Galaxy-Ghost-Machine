# Rumplestiltsong (cello and viola)
A plug-in instrument of type `rumple`. Its code is `parts/rumplestiltsong.js` (the sound first, then `function spin(` for the screen and `rumpleKnobs` for the knobs) and its look is `parts/rumplestiltsong.css`.
- `build.py face`, `build.py wheel` and `build.py imp` render the oak panel, the spinning wheel and the little man in Blender. `night.py` paints the forest behind them. `pack.py` puts all four pictures into `media/`.
- Knob positions on the panel are set in `parts/instruments.js`, where `rumpleKnobs.forEach` gives each knob its `--x` and `--y`; they match the numbers in `build.py`.
- The strings stay on three separate audio channels until the wooden body, so the screen can draw each one. The gold thread shows the finished sound.
- The lettering is Almendra Bold (`Almendra-OFL.txt` is its license).
