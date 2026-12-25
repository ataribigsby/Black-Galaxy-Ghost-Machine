#!/usr/bin/env python3
"""Add the haunted TV and boombox to a Studio 79 index.html:  python3 attach.py studio.html out.html"""
import base64, hashlib, json, pathlib, re, sys
here = pathlib.Path(__file__).resolve().parent; art = here / 'art'
src = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
if 'HAUNTED PAIR' in src: sys.exit('This file already has the TV and boombox.')
def once(anchor, new):
    global src
    n = src.count(anchor)
    if n != 1: sys.exit(f'Expected one place to connect, found {n}: {anchor[:70]!r}')
    src = src.replace(anchor, new)
b64 = lambda name: base64.b64encode((art / name).read_bytes()).decode()
place = {k: json.loads((art / f).read_text()) for k, f in
         (('wide', 'room.json'), ('tall', 'tall.json'), ('tvface', 'tvface.json'), ('boxface', 'boxface.json'))}

# 1. the room without its lamp. Stops if someone has repainted the room since.
OLD = {'43b225fa3932a2bb3d7e21b46179d93003c75327a328c73b52df4ce47a5379bf': 'room-tall.png',
       '7530e359917729a22582d88b25a10ac21be326292ab7867aa0984b274413a5d4': 'room-wide.png'}
swapped = 0
for uri in set(re.findall(r'data:image/png;base64,([A-Za-z0-9+/=]{100000,})', src)):
    new = OLD.get(hashlib.sha256(base64.b64decode(uri)).hexdigest())
    if new: once(uri, b64(new)); swapped += 1
if swapped != 2: sys.exit('The room painting has changed since the pair was made. Paint the lamp out of the new one first.')
# 2. the breathing light the lamp used to give, now low behind the sequencer
once('lamp:[508,444,188,151]', 'lamp:[425,545,170,150]'); once('lamp:[396,880,145,111]', 'lamp:[330,950,150,115]')
# 3. the hologram moths circle the television instead
def tube(k, w, h):
    q = place[k]['spots']['tube']; return f"lamp:[{round(sum(p[0] for p in q)/4*w)},{round(sum(p[1] for p in q)/4*h)+70}]"
once('lamp:[515,430]', tube('wide', 1672, 941)); once('lamp:[396,860]', tube('tall', 1122, 1402))
once('They circle the lamp.', 'They circle the television.')
# the drum machine's own loader, opened up so the boombox can hand it a clip
once("  $('ejectSlot').onclick=()=>{", '''  window.HauntedDrums={names:()=>M.drumNames.map((_,i)=>displayDrum(i)),async load(r,name,bytes){
    if(kitBusy)throw new Error('The drum machine is busy loading. Try again in a moment.');
    kitBusy=true;refreshSampler();
    try{const sample=await decodeSlot(name,bytes);remember();stopHits(r);kit=kit.slice();kit[r]=sample;storeKit();persist();}
    finally{kitBusy=false;selectDrum(r);}
  }};
  $('ejectSlot').onclick=()=>{''')
# 4. the pair, its close-ups and its code
tall = re.search(r'<source media="([^"]+)"', src)[1]
webp = lambda n: 'data:image/webp;base64,' + b64(f'{n}-trim.webp')
once('<div id="wideGear"></div>', f'<div id="hauntPair"><picture><source media="{tall}" srcset="{webp("tall")}"><img alt="" src="{webp("room")}"></picture><div class="haunt-tube"></div></div><div id="wideGear"></div>')
once('</style></head>', (here / 'pair.css').read_text() + '</style></head>')
markup = f'''<section id="leanIn" hidden aria-label="Television and boombox">
  <button type="button" class="haunt-back"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m14 5-7 7 7 7"/></svg>Studio</button>
  <div class="stand">
    <div class="face-on" data-face="tv"><img alt="" src="{webp("tvface")}"><div class="haunt-tube"></div><div class="screen" hidden><div></div></div></div>
    <div class="face-on" data-face="box"><img alt="" src="{webp("boxface")}"><canvas class="window" hidden tabindex="0" role="group" aria-label="Waveform. Drag to select a part. Arrow keys move the end, Shift and arrow keys move the start."></canvas><div class="label" hidden></div>
      <button type="button" class="keycap key-play do-play" aria-label="Play clip" aria-pressed="false" title="Play clip"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6 3.5v17l14-8.5z"/></svg></button>
      <button type="button" class="keycap key-stop" aria-label="Stop clip" title="Stop"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M5 5h14v14H5z"/></svg></button>
      <button type="button" class="keycap key-trim do-trim" aria-label="Trim" title="Trim: keep only the selected part"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 3v18M17 3v18M7 12h10"/></svg></button>
      <button type="button" class="keycap key-loud do-loud" aria-label="Normalize" title="Normalize: as loud as it can go without distorting"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M5 20v-5M12 20V10M19 20V4"/></svg></button>
      <button type="button" class="keycap key-save do-save" aria-label="Save" title="Save: keep this clip as a sound file"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11m-5-4 5 5 5-5M4 20h16"/></svg></button>
      <button type="button" class="keycap key-drum do-drum" aria-label="Send to Drums" title="Send to Drums: play this clip from the drum machine"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><ellipse cx="12" cy="8" rx="9" ry="4"/><path d="M3 8v8c0 2.200 4 4 9 4s9-1.800 9-4V8"/></svg></button></div>
    <div class="shelf"><form class="controls">
      <input class="link" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="YouTube link" aria-label="YouTube link"><button type="submit">Watch</button>
      <input class="time start" type="text" autocomplete="off" placeholder="Start" aria-label="Clip start time"><button type="button" class="set-start">Set start</button>
      <input class="time end" type="text" autocomplete="off" placeholder="End" aria-label="Clip end time"><button type="button" class="set-end">Set end</button>
      <button type="button" class="hear">Hear it</button><button type="button" class="send">Send to boombox</button>
    </form><div class="haunt-line"><p class="say" role="status"></p><button type="button" class="do-load">Load a sound</button><input type="file" class="sound-file" accept="audio/*,.wav,.aif,.aiff,.mp3,.m4a,.flac,.ogg" hidden></div></div>
    <div class="shelf tape" hidden>
      <div class="tools"><b>Boombox</b><button type="button" class="do-play toggle" aria-pressed="false">Play</button><button type="button" class="do-trim">Trim</button><button type="button" class="do-loud">Normalize</button><button type="button" class="do-save">Save</button><button type="button" class="do-drum">Send to Drums</button><button type="button" class="do-open" hidden>Open drums</button><button type="button" class="do-undo" disabled>Undo edit</button></div>
      <div class="pick" hidden><div class="drums" role="group" aria-label="Choose a drum"></div><button type="button" class="pick-no">Cancel</button></div>
      <p class="say" aria-hidden="true"></p>
    </div>
  </div>
</section>
'''
i = src.rindex('</body>')
src = src[:i] + markup + '<script>\n' + (here / 'pair.js').read_text().replace('/*PLACES*/{}', json.dumps(place)) + '</script>\n' + src[i:]
pathlib.Path(sys.argv[2]).write_text(src, encoding='utf-8'); print('attached', round(len(src) / 1e6, 2), 'MB')
