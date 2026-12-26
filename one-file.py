#!/usr/bin/env python3
"""Pack the whole studio into one web page you can double-click or send:   python3 one-file.py trial.html
It only reads the studio's files. The page it makes is a copy for trying things out: never edit it or upload it.
The 3D room needs the folder, so a one-file copy shows the painted room."""
import base64, pathlib, re, sys
here = pathlib.Path(__file__).resolve().parent
KIND = {'.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'}
def read(name): return (here / name.split('?')[0]).read_text(encoding='utf-8')
def data(m):
    f = here / m[0]
    return f'data:{KIND[f.suffix]};base64,' + base64.b64encode(f.read_bytes()).decode()
def pictures(text): return re.sub(r'media/[\w/-]+\.(?:webp|png|jpg|woff2)', data, text)
def style(m): return '<style>\n' + pictures(read(m[1]).replace('../media/', 'media/')) + '</style>'
def script(m):
    code = pictures(read(m[1]))
    if '</script' in code.lower(): sys.exit(m[1] + ' contains "</script", which would end the page early. Write it as "<\\/script".')
    return '<script>\n' + code + '</script>'
if len(sys.argv) != 2: sys.exit(__doc__)
out = pathlib.Path(sys.argv[1]).resolve()
if out == here / 'index.html': sys.exit('That would replace the studio itself. Choose another name.')
page = pictures(read('index.html'))
page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', style, page)
page = re.sub(r'<script src="([^"]+)"></script>', script, page)
out.write_text(page, encoding='utf-8'); print(out, round(len(page) / 1e6, 1), 'MB')
