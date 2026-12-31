"""Put the renders into media/:  python3 fun-machine/pack.py"""
import pathlib
from PIL import Image
here=pathlib.Path(__file__).parent; media=here.parent/'media'
for name in ('face','lit'): Image.open(here/'art'/(name+'.png')).convert('RGB').save(media/('fun-'+name+'.webp'),'WEBP',quality=88,method=6)
