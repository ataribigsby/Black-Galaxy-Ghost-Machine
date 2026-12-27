"""Put the pictures into media/:  python3 arkadia/pack.py"""
import pathlib
from PIL import Image
here=pathlib.Path(__file__).parent; media=here.parent/'media'
def webp(i,name):
    out=media/('arkadia-'+name+'.webp');i.save(out,'WEBP',quality=84,method=6);print(out.name,out.stat().st_size//1024,'KB')
for name in ('face','tiles','stick','coin','fire'):webp(Image.open(here/'art'/(name+'.png')).convert('RGB' if name=='face' else 'RGBA'),name)
pads=Image.open(here/'art/pads.png').convert('RGBA');w=pads.width//2      # one file each, so the page can stretch their middles
webp(pads.crop((0,0,w,pads.height)),'pad');webp(pads.crop((w,0,2*w,pads.height)),'pad-lit')
