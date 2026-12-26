#!/usr/bin/env python3
"""Copy this folder's working parts into the studio:  python3 haunted-pair/put.py
Run it after changing pair.css, boombox.css, pair.html, pair.js, boombox.js or hooks.js. It replaces only
those parts of index.html, keeps the pictures already there, and can be run as often as you like."""
import base64, pathlib, re, sys
here = pathlib.Path(__file__).resolve().parent; page = here.parent / 'index.html'
src = page.read_text(encoding='utf-8'); read = lambda n: (here / n).read_text(encoding='utf-8')
def swap(start, end, new):
    """Replace from `start` up to `end`, which must each be there once (`end` is looked for after `start`)."""
    global src
    if src.count(start) != 1: sys.exit(f'Expected one {start[:60]!r}, found {src.count(start)}')
    i = src.index(start); j = src.find(end, i)
    if j < 0: sys.exit(f'Could not find the end of {start[:60]!r}')
    old = src[i:j]; src = src[:i] + new + src[j:]; return old
font = base64.b64encode((here / 'art' / 'graffiti.woff2').read_bytes()).decode()
css = (read('pair.css') + read('boombox.css').replace('FONT', font)).strip()
swap('/* HAUNTED PAIR: the Ghostvision television', '\n.haunt-end{}' if '\n.haunt-end{}' in src else '@media(prefers-reduced-motion:reduce){.haunt-tube{animation:none}}', css)
if '\n.haunt-end{}' not in src:                                # first run: drop the old last line and leave a marker
    tail = '@media(prefers-reduced-motion:reduce){.haunt-tube{animation:none}}'; k = src.rindex(tail); src = src[:k] + '\n.haunt-end{}' + src[k + len(tail):]
start = '  // Doors the television and boombox use' if '  // Doors the television and boombox use' in src else '  window.HauntedDrums={'
swap(start, "  $('ejectSlot').onclick=()=>{", read('hooks.js'))
i = src.index('<section id="leanIn"'); old = src[i:src.index('</section>', i)]
art = {k: re.search(rf'data-face="{f}"><img alt="" src="([^"]+)"', old)[1] for k, f in (('tvface', 'tv'), ('boxface', 'box'))}
html = read('pair.html')
for k, uri in art.items(): html = html.replace('{webp("%s")}' % k, uri)
swap('<section id="leanIn"', '\n<script>\n', html.rstrip())
i = src.index('const PLACES='); places = src[i + 13:src.index(';\n', i)]
first = '/* THE BOOMBOX: holds one clip' if '/* THE BOOMBOX: holds one clip' in src else '/* HAUNTED PAIR: the TV and boombox stand'
swap(first, '</script>', read('boombox.js') + read('pair.js').replace('/*PLACES*/{}', places))
page.write_text(src, encoding='utf-8'); print('The television and boombox are up to date in index.html:', round(len(src) / 1e6, 2), 'MB')
