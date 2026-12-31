#!/usr/bin/env python3
"""Run before every upload:  python3 check.py
Confirms that every finished part of the studio is still there and that the parts fit together. It also
updates the ?v= stamps in index.html, which make browsers fetch a part again only when it has changed."""
import collections, hashlib, pathlib, re, shutil, subprocess, sys, tempfile
here = pathlib.Path(__file__).resolve().parent
page = (here / 'index.html').read_text(encoding='utf-8'); wrong = []
listed = re.findall(r'<(?:script src|link rel="stylesheet" href)="((?:parts|media)/[^"?]+)', page)
code = {n: (here / n).read_text(encoding='utf-8') for n in listed if (here / n).exists()}
PARTS = {  # part: text that must be somewhere in the studio. Add a line for each new part.
    'Sequencer': ['id="patternPanel"', 'id="copySynthBar"'],
    'Notes toggle on and off': ["g.kind==='edit'&&!g.moved"],
    'SuperView and Lasso actions': ['id="superView"', 'id="zoomX"', 'id="zoomY"', 'id="lassoActions"', 'lassoActions.onclick'],
    'Notes longer than a bar': ['const nextNote=', 'function watchLong('],
    'Note size slider': ['id="noteZoom"', 'const noteZoom=', 'function edgeAt('],
    'View slides one step at a time': ['id="stepLeft"', 'function moveView(', 'function walkView('],
    'Moving notes and the Lasso': ['id="lasso"', 'function moveNotes(', 'function changePicked('],
    'Lasso right-click menu': ["noteMenu.id='noteMenu'", 'function transposePicked('],
    'Grid follows playback': ['id="follow"', 'function followBar('],
    'Synth keyboard': ['Vertical keyboard beside', "#noteLabels>i')"],
    'Drum machine': ['id="sampler"', 'id="copyBar"'],
    'Loops': ['id="loopPanelKey"', 'id="loopEditor"', 'function scheduleLoops(', 'function stretchHits(', 'M.songLoops('],
    'Pages of loops': ['id="loopPages"', 'function turnPage(', 'function freeLoop(', 'LOOP_PAGES=8'],
    'Song arranger': ['id="arrRows"', 'function songStep('],
    'Song volume lines': ['function rideSong(', 'const SongVolume=', 'rideSong(songBar,step', 'SongVolume.dress('],
    'Song / Pattern switch': ['id="hearSong"', 'function choosePlays(', 'function patternStep('],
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
    'Instruments per pattern': ['id="nameplate"', 'id="instDrawer"', 'id="drawerKinds"', 'const PICTURES=', 'function syncRigs(', 'const INSTRUMENTS='],
    'A patch bay for each instrument, Drums, Loops and Master': ['id="labChannels"', 'const channelSound=', 'function separate(', 'slideIn('],
    'Loop names': ['function renameLoop(', 'function writeName(', 'function tapeName(', 'id="loopRename"'],
    'Mixer': ['id="mixerPanel"', 'function mixerTick(', 'function silent(', 'const stripGain='],
    'Spectral EQ': ['function eqPlace(', 'const EqPanel=', 'EqPanel.tick()', 'eqSync();window', 'readEqs(p.mixer.eq'],
    'Cable warning': ['id="cableWarn"', 'function warnCables(', 'function cutOff('],
    'Colony Collapse': ["type:'colony'", 'class GhostColonyDSP', 'function combPanel'],
    'Gaggintosh': ["type:'crunch'", 'class GhostCrunchDSP', 'window.CRUNCH_GHOST=', 'class CrunchPanel', 'window.GhostCrunch.sync('],
    'Strange Daylight': ["type:'daylight'", "type:'daydrums'", 'class GhostDaylightDSP', 'const DaylightWindow=', 'class DaylightPanel', 'function daylightCard('],
    'Séance Cabinet': ['window.SEANCE_ART=', 'const Cabinet=', 'function playSeance(', 'id="seancePanel"', 'seance:(metal'],
    'Soultron synth': ['function makeOrbit(', 'const orbSounds=', 'function OrbitPanel(', 'function playOrbit(', 'id="orbitPanel"', 'orbit:(metal', "type:'orbit'"],
    'Fun Machine electric piano': ['function makeFun(', 'const funSounds=', 'function playFun(', 'furnishFun();', 'id="funPanel"', 'fun:(metal'],
    'Undertow bass': ['function playUndertow(', 'id="undertowPanel"', 'undertow:(metal'],
    'Rumplestiltsong strings': ['window.RUMPLE_ART=', 'function playRumple(', 'function spin(', 'id="rumplePanel"', 'rumple:(metal'],
    'Ghost Veil': ['window.GHOST_FORMS=', 'window.GhostVeil=', 'window.GhostVeil?.note(', 'window.GhostVeil?.hit(', 'window.GhostVeil?.attach('],
    'TV and boombox': ['id="hauntPair"', 'id="leanIn"', 'window.HauntedPair=', 'window.HauntedDrums=', 'tapeLive('],
    'Boombox: waveform window': ['window.HauntedBoombox=', 'class="haunt-plate wave-window"', 'class="grip a"'],
    'Boombox: knobs, graffiti, Send to Loops': ['function machine(', 'function graffiti(', 'window.HauntedLoops=', 'window.HauntedTape='],
    'Boombox: cassette shelf': ['class="haunt-plate tape-shelf"', 'haunted-cassettes', 'async rollSong('],
    'Sample Crate': ['id="crate"', 'const Crate=', 'id="loopBrowse"', 'id="drumBrowse"', 'id="tapeBrowse"'],
    'Print to Loop': ['id="printLoop"', 'function nextStage(', 'function lift(', 'function ownPrint(', 'function printInk('],
    'Demo song': ['const DEMO_SONG=', 'function loadDemo(', 'id="demoDialog"', 'applyPatch(DEMO_SONG,true)'],
    'Blank project': ['id="blank"', 'function startBlank(', 'id="blankDialog"'],
    'Arkadia Retrocade arpeggiator': ['id="arkadiaPanel"', 'id="arkOpen"', 'function playArp(', 'const Arkadia=', 'for(const b of song){\n        const p=songBar', 'pattern.arp=readArp('],
    'Arkadia Retrocade tips and printing': ['id="arkTips"', 'const TIPS=', 'function printArp('],
    'Second screen': ['id="secondKey"', 'window.SecondScreens=', 'function pauseHidden(', 'if(document.hidden){schedule();oneFrame();}'],
    'Big Sequencer and Big Mixer': ['SecondScreens.views.keys=', 'SecondScreens.views.mixer=', 'mixChannels(EACH)'],
    '3D room': ['window.SolidStudio=', 'window.SolidStudio?.hit(', 'window.SolidStudio?.tick(', 'window.SolidStudio?.attach(', 'window.SolidStudio?.lean', 'id="roomOn"'],
    'Opens on the Studio': ["go('keys');go('home',true);"],
}
everything = page + '\n'.join(code.values())
for name, marks in PARTS.items():
    lost = [m for m in marks if m not in everything]
    print('MISSING' if lost else 'ok     ', name)
    if lost: wrong.append(f'{name}: could not find ' + ', '.join(lost))
if 'class="wide-button"' in everything: wrong.append('Clean studio: the Wide view buttons are back')

# The parts fit together
wrong += [f'{n}: index.html asks for it, but the file is not there' for n in listed if n not in code]
wrong += [f'{n}: listed twice in index.html' for n, k in collections.Counter(listed).items() if k > 1]
wrong += [f'parts/{f.name}: index.html never loads it. Add its line in the right place' for f in sorted((here / 'parts').iterdir())
          if f.suffix in ('.js', '.css') and 'parts/' + f.name not in listed]
for n, text in {'index.html': page, **code}.items():
    if not n.startswith('media/'):
        wrong += [f'{n}: {p} is not there' for p in sorted(set(re.findall(r'media/[\w/-]+\.\w+', text))) if not (here / p).exists()]
wrong += ['look-around/' + n + ': the 3D room needs it' for n in ['room.js', 'art/sky.webp', 'art/tv-3d.bin', 'art/room-wall.bin'] if not (here / 'look-around' / n).exists()]

# All parts share one set of names, so two parts must never use the same one for different things
owner = {}
for n in [n for n in listed if n.endswith('.js') and n in code]:
    for name in re.findall(r'^(?:async )?(?:function\*?|class|const|let) ([\w$]+)', code[n], re.M):
        if name in owner: wrong.append(f'The name "{name}" is used by both {owner[name]} and {n}. Rename the newer one')
        owner[name] = n
        if name in ('name', 'top', 'open', 'close', 'print', 'find', 'focus', 'blur', 'scroll', 'history', 'location', 'event', 'length', 'parent', 'self', 'origin', 'screen', 'alert', 'confirm', 'prompt', 'fetch'):
            wrong.append(f'{n}: the browser already uses the name "{name}". Choose another')
    if not re.match(r"(?:\s|/\*.*?\*/|//[^\n]*)*'use strict'|/\*", code[n], re.S): wrong.append(f"{n}: start it with 'use strict';")
if shutil.which('node'):                                       # catches typing mistakes too, where Node is installed
    with tempfile.TemporaryDirectory() as box:
        whole = pathlib.Path(box) / 'studio.js'; small = [n for n in listed if n.endswith('.js') and n in code and not n.startswith('media/')]
        for n in small:
            whole.write_text(code[n], encoding='utf-8'); r = subprocess.run(['node', '--check', str(whole)], capture_output=True, text=True)
            if r.returncode: wrong.append(f'{n} cannot run: ' + ' '.join(r.stderr.replace(str(whole), n).split('\n')[:5]))
        whole.write_text('\n'.join(code[n] for n in small), encoding='utf-8'); r = subprocess.run(['node', '--check', str(whole)], capture_output=True, text=True)
        if r.returncode and not any('cannot run' in w for w in wrong): wrong.append('The parts clash when loaded together: ' + ' '.join(r.stderr.split('\n')[1:5]))

if wrong: sys.exit('\nDo not upload yet:\n- ' + '\n- '.join(wrong))
stamped = re.sub(r'(<(?:script src|link rel="stylesheet" href)=")((?:parts|media)/[^"?]+)(?:\?v=\w+)?"',
                 lambda m: f'{m[1]}{m[2]}?v={hashlib.sha256((here / m[2]).read_bytes()).hexdigest()[:8]}"', page)
if stamped != page: (here / 'index.html').write_text(stamped, encoding='utf-8'); print('\nStamps updated in index.html.')
print('\nEverything is here:', len(listed), 'files, and they fit together.')
