"""Put the pictures into media/:  python3 rumplestiltsong/pack.py"""
import pathlib
from PIL import Image
here=pathlib.Path(__file__).parent; media=here.parent/'media'
def webp(name,mode,width,quality):
    i=Image.open(here/'art'/(name+'.png')).convert(mode);out=media/('rumple-'+name+'.webp')
    if i.width>width:i=i.resize((width,round(i.height*width/i.width)),Image.LANCZOS)
    i.save(out,'WEBP',quality=quality,method=6);print(out.name,out.stat().st_size//1024,'KB')
webp('face','RGB',1600,82);webp('night','RGB',1128,82);webp('wheel','RGBA',560,84);webp('imp','RGBA',436,84)
