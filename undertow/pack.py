"""Put the console render into media/:  python3 undertow/pack.py"""
import pathlib
from PIL import Image
here=pathlib.Path(__file__).parent; out=here.parent/'media'/'undertow-console.webp'
Image.open(here/'art'/'console.png').convert('RGB').save(out,'WEBP',quality=82,method=6); print(out.name,out.stat().st_size//1024,'KB')
