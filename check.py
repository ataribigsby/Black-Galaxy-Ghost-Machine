#!/usr/bin/env python3
"""Run before every upload:  python3 check.py
Confirms that every finished part of the studio is still inside index.html."""
import pathlib, sys
page = pathlib.Path(__file__).with_name('index.html').read_text(encoding='utf-8')
PARTS = {  # part: text that must be on the page. Add a line for each new part.
    'Sequencer': ['id="patternPanel"', 'id="copySynthBar"'],
    'Notes toggle on and off': ["g.kind==='edit'&&!g.moved"],
    'Synth keyboard': ['Vertical keyboard beside', "#noteLabels>i')"],
    'Drum machine': ['id="sampler"', 'id="copyBar"'],
    'Loops': ['id="loopPanelKey"', 'id="loopEditor"', 'function scheduleLoops(', 'function stretchHits(', 'M.songLoops('],
    'Song arranger': ['id="arrRows"', 'function songStep('],
    'Space bar plays': ["Space is always Play and Stop"],
    'Synth controls': ['id="moreSound"', 'Walnut Bass'],
    'Tape Deck': ['id="tape"', 'id="waveform"'],
    'Tape Deck, two sides': ['id="sideRecord"', 'id="sideStretch"', 'function updateSpeedUI(', 'data-step="4"'],
    'Tape time stretch': ['id="deckMatch"', 'window.GhostStretch=', 'id="loadLoop"', 'function fitPlan(', 'function growPattern('],
    'Loops know their own tempo': ['function hear(', 'function readBeats('],
    'Tape splice switch': ['id="splice"', 'function splice(', 'function razor('],
    'Tape to Loops': ['id="toLoops"', 'function tapeToLoops(', 'function seatLoops('],
    'Effects Lab': ['id="labPanel"', "type:'tape'", "type:'glitch'"],
    'Scratch Your Name': ["type:'scratch'", 'class GhostScratchDSP'],
    'Flux Capacitor and Proton Drive': ["type:'flux'", "type:'proton'", 'function instrumentGlass'],
    'Instruments per pattern': ['id="nameplate"', 'id="instDrawer"', 'function syncRigs(', 'const INSTRUMENTS='],
    'Cable warning': ['id="cableWarn"', 'function warnCables(', 'function cutOff('],
    'Colony Collapse': ["type:'colony'", 'class GhostColonyDSP', 'function combPanel'],
    'Séance Cabinet': ['window.SEANCE_ART=', 'const Cabinet=', 'function playSeance(', 'id="seancePanel"', 'id="drawerChoir"'],
    'Undertow bass': ['function playUndertow(', 'id="undertowPanel"', 'id="drawerBass"'],
    'Rumplestiltsong strings': ['window.RUMPLE_ART={"night"', 'function playRumple(', 'function spin(', 'id="rumplePanel"', 'id="drawerStrings"'],
    'Ghost Veil': ['id="ghostForms"', 'window.GhostVeil=', 'window.GhostVeil?.note(', 'window.GhostVeil?.hit(', 'window.GhostVeil?.attach('],
    'TV and boombox': ['id="hauntPair"', 'id="leanIn"', 'window.HauntedPair=', 'window.HauntedDrums=', 'tapeLive('],
    'Boombox: waveform window': ['window.HauntedBoombox=', 'class="haunt-plate wave-window"', 'class="grip a"'],
    'Boombox: knobs, graffiti, Send to Loops': ['function machine(', 'function graffiti(', 'window.HauntedLoops=', 'window.HauntedTape='],
    'Boombox: cassette shelf': ['class="haunt-plate tape-shelf"', 'haunted-cassettes', 'async rollSong('],
    '3D room': ['window.SolidStudio=', 'window.SolidStudio?.hit(', 'window.SolidStudio?.tick(', 'window.SolidStudio?.attach(', 'window.SolidStudio?.lean', 'id="roomOn"'],
    'Opens on the Studio': ["go('keys');go('home',true);"],
}
missing = [name for name, marks in PARTS.items() if any(m not in page for m in marks)]
if 'class="wide-button"' in page: missing.append('Clean studio (the Wide view buttons are back)')
for name in PARTS: print('MISSING' if name in missing else 'ok     ', name)
room = pathlib.Path(__file__).with_name('look-around')
lost = [n for n in ['room.js', 'art/sky.webp', 'art/tv-3d.bin', 'art/room-wall.bin'] if not (room / n).exists()]
if lost: missing.append('3D room files in look-around/: ' + ', '.join(lost))
if missing: sys.exit('\nDo not upload. Lost or changed: ' + ', '.join(missing))
print('\nEverything is here:', round(len(page) / 1e6, 1), 'MB')
