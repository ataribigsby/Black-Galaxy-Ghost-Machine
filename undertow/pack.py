"""Put the console render into index.html:  python3 undertow/pack.py"""
import base64, io, pathlib, re
from PIL import Image
here=pathlib.Path(__file__).parent; page=here.parent/'index.html'
b=io.BytesIO();Image.open(here/'art'/'console.png').convert('RGB').save(b,'WEBP',quality=82,method=6)
s=page.read_text(encoding='utf-8')
s,n=re.subn(r'(<img id="uwArt" alt="" src=")[^"]*(")',lambda m:m[1]+'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()+m[2],s)
assert n==1; page.write_text(s,encoding='utf-8'); print('console art',len(b.getvalue())//1024,'KB')
