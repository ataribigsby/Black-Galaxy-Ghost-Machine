"""Put the renders into media/:  python3 orbit/pack.py"""
import pathlib
from PIL import Image
here=pathlib.Path(__file__).parent; media=here.parent/'media'
Image.open(here/'art'/'face.png').convert('RGB').save(media/'orbit-face.webp','WEBP',quality=86,method=6)
Image.open(here/'art'/'lever.png').save(media/'orbit-lever.webp','WEBP',quality=90)
