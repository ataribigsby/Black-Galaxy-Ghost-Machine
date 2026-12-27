# Arkadia Retrocade (the arpeggiator)
Its rules, presets and timing are in `parts/arpeggiator.js`. The cabinet, both games on its screen and the tips are in `parts/arkadia.js`, and its look is in `parts/arkadia.css`.
- `build.py face` renders the cabinet in Blender. `build.py pads`, `tiles`, `stick`, `coin` and `fire` render the parts that light up or move, as strips. `pack.py` puts them all into `media/`.
- The face is measured on a sheet 1600 by 660. `arkadia.css` places every control by the same numbers.
- The little drawings on the screen (ghost, moths, tapes, eyes, saucers, ship) are letters in `arkadia.js`, one letter for each colour. They are our own. Keep it that way: no characters, names or sounds from real games.
- The lettering is Righteous (`Righteous-OFL.txt` is its license).
