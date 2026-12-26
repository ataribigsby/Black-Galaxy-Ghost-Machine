# Turns the rendered layers into small pictures in media/seance/ and writes where they sit into parts/seance-cabinet-art.js.   python3 pack.py L
import sys,json,io,os
from PIL import Image
src=sys.argv[1];m=json.load(open(f'{src}/meta.json'));os.makedirs('../media/seance',exist_ok=True);out={}
o=lambda n:Image.open(f'{src}/{n}.png').convert('RGBA')
def save(n,im,q):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,alpha_quality=90,method=6);open(f'../media/seance/{n}.webp','wb').write(b.getvalue());out[n]=f'media/seance/{n}.webp';return len(b.getvalue())
tot=save('frame',o('frame'),88)+save('back',o('back').convert('RGB'),82)+save('fore',o('fore'),86)+save('cap',o('cap'),92)
W=m['win'];B=Image.new('RGBA',(2000,974));b0=o('back');B.paste(b0,tuple(W[:2]))
for i in(5,4,3,2,1,0):
    full=o(f's{i}');tot+=save(f's{i}',full,86);F=m['s'][i]['full'];C=m['s'][i]['face'];im=full.copy()
    for p in('ooh','half','aah','eee'):tot+=save(f's{i}_{p}',o(f's{i}_{p}'),88)
    im.paste(o(f's{i}_aah'),(C[0]-F[0],C[1]-F[1]))
    if i<5:B.alpha_composite(im,tuple(F[:2]))
B.alpha_composite(o('fore'),tuple(W[:2]));fr=o('frame');A=Image.new('RGBA',(2000,974));A.alpha_composite(B);A.alpha_composite(fr)
A.convert('RGB').save(f'{src}_all.png');tot+=save('thumb',A.resize((320,156),Image.LANCZOS),84)
open('../parts/seance-cabinet-art.js','w').write('/* Pictures of the Séance Cabinet, rendered in Blender. Made by seance-cabinet/pack.py */\nwindow.SEANCE_ART='+json.dumps({'at':m,'img':out},separators=(',',':'))+';\n');print(round(tot/1e6,2),'MB')
