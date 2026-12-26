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
once("  $('ejectSlot').onclick=()=>{", (here / 'hooks.js').read_text() + "  $('ejectSlot').onclick=()=>{")
# 4. the pair, its close-ups and its code
tall = re.search(r'<source media="([^"]+)"', src)[1]
webp = lambda n: 'data:image/webp;base64,' + b64(f'{n}-trim.webp')
once('<div id="wideGear"></div>', f'<div id="hauntPair"><picture><source media="{tall}" srcset="{webp("tall")}"><img alt="" src="{webp("room")}"></picture><div class="haunt-tube"></div></div><div id="wideGear"></div>')
font = base64.b64encode((art / 'graffiti.woff2').read_bytes()).decode()
css = (here / 'pair.css').read_text() + (here / 'boombox.css').read_text().replace('FONT', font)
once('</style></head>', css + '</style></head>')
markup = (here / 'pair.html').read_text().replace('{webp("tvface")}', webp('tvface')).replace('{webp("boxface")}', webp('boxface'))
i = src.rindex('</body>')
src = src[:i] + markup + '<script>\n' + (here / 'boombox.js').read_text() + (here / 'pair.js').read_text().replace('/*PLACES*/{}', json.dumps(place)) + '</script>\n' + src[i:]
pathlib.Path(sys.argv[2]).write_text(src, encoding='utf-8'); print('attached', round(len(src) / 1e6, 2), 'MB')
