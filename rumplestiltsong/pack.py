"""Put the pictures into index.html:  python3 rumplestiltsong/pack.py"""
import base64, io, json, pathlib, re
from PIL import Image
here=pathlib.Path(__file__).parent; page=here.parent/'index.html'
def webp(name,mode,width,quality):
    i=Image.open(here/'art'/(name+'.png')).convert(mode);b=io.BytesIO()
    if i.width>width:i=i.resize((width,round(i.height*width/i.width)),Image.LANCZOS)
    i.save(b,'WEBP',quality=quality,method=6);print(name,len(b.getvalue())//1024,'KB');return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
s=page.read_text(encoding='utf-8')
face=webp('face','RGB',1600,82);art={'night':webp('night','RGB',1128,82),'wheel':webp('wheel','RGBA',560,84),'imp':webp('imp','RGBA',436,84)}
s,n=re.subn(r'(<img id="rsArt" alt="" src=")[^"]*(")',lambda m:m[1]+face+m[2],s);assert n==1
s,n=re.subn(r'window\.RUMPLE_ART=\{.*?\};',lambda m:'window.RUMPLE_ART='+json.dumps(art,separators=(',',':'))+';',s);assert n==1
page.write_text(s,encoding='utf-8')
