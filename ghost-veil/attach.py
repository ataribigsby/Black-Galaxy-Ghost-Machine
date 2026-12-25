#!/usr/bin/env python3
"""Attach the Ghost Veil to any Studio 79 index.html:  python3 attach.py studio.html out.html"""
import sys,pathlib
here=pathlib.Path(__file__).resolve().parent
src=pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
if 'GHOST VEIL' in src: sys.exit('This file already has the Ghost Veil.')
data=next(p for p in(here/'forms.b64',here/'out/forms.b64') if p.exists()).read_text()
def once(anchor,new):
    global src
    n=src.count(anchor)
    if n!=1: sys.exit(f'Expected one place to connect, found {n}: {anchor[:70]!r}')
    src=src.replace(anchor,new)
once("    amp.connect(input);voices.add(voice);updateLayers(voice,true);\n","    amp.connect(input);voices.add(voice);updateLayers(voice,true);\n    window.GhostVeil?.note(midi,time,gate,velocity);\n")
once("    node.start(time);\n  }\n  async function previewHit","    node.start(time);\n    window.GhostVeil?.hit(r,velocity,time);\n  }\n  async function previewHit")
once("    ++startToken;playing=false;clearInterval(timer);queue=[];","    window.GhostVeil?.hush();\n    ++startToken;playing=false;clearInterval(timer);queue=[];")
# The step-back button is called Studio.
for old,new in(('aria-label="Zoom out to wide view" title="Zoom out to wide view (Esc)">Wide view</button>','aria-label="Back to the Studio" title="Back to the Studio (Esc)">Studio</button>'),('Select <b>Wide view</b>','Select <b>Studio</b>')):
    if old not in src: print('Note: did not find',old[-30:])
    src=src.replace(old,new)
# Open on the wide Studio view. Stepping through the Sequencer first finishes the normal setup.
if src.count("\n  go('keys');\n")==1: src=src.replace("\n  go('keys');\n","\n  go('keys');go('home',true);\n")
else: print('Note: could not find the opening view, so it was left alone.')
once("\n  requestAnimationFrame(animate);\n","""
  // The Ghost Veil only reads these. It has no way to change them.
  window.GhostVeil?.attach({get ctx(){return ctx;},get meters(){return meters;},get settings(){return settings;},get mixer(){return mixer;},
    get playing(){return playing;},get step(){return displayedStep;},get bpm(){return bpm;},get passSteps(){return passSteps;},lab,model:window.GhostLabModel});
  requestAnimationFrame(animate);
""")
once("</style></head>",(here/'veil.css').read_text()+"</style></head>")
i=src.index("<script>",src.index('<dialog id="manual">'))
src=src[:i]+'<script type="text/plain" id="ghostForms">'+data+'</script>\n<script>\n'+(here/'veil.js').read_text()+'</script>\n'+src[i:]
pathlib.Path(sys.argv[2]).write_text(src,encoding='utf-8');print('attached',round(len(src)/1e6,2),'MB')
