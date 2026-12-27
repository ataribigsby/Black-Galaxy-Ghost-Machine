"""Put the renders into media/:  python3 strange-daylight/pack.py"""
import pathlib
from PIL import Image
here=pathlib.Path(__file__).parent; art=here/'art'; media=here.parent/'media'
def save(im,name,q=84):
    im.save(media/name,'WEBP',quality=q,method=6); print(name,(media/name).stat().st_size//1024,'KB')
for n in ('day','uv'): save(Image.open(art/(n+'.png')).convert('RGB'),f'daylight-{n}.webp')
both=Image.new('RGB',(360,420))                       # the two switches with their covers up: by day, then under blacklight
for i,n in enumerate(('open','uvopen')): both.paste(Image.open(art/(n+'.png')).convert('RGB'),(180*i,0))
save(both,'daylight-switches.webp',88); save(Image.open(art/'ufo.png'),'daylight-ufo.webp',90)
