#!/usr/bin/env python3
"""Join the solid room to a studio page.   python3 solid-room/attach.py index.html out.html
The page needs the look-around/ folder beside it (room.js and art/). Without it, the painting shows instead."""
import pathlib, sys
here = pathlib.Path(__file__).parent; src, out = sys.argv[1:3]; s = pathlib.Path(src).read_text()
if 'window.SolidStudio=' in s: sys.exit('This page already has the solid room.')
def swap(old, new):
    global s
    assert s.count(old) == 1, ('expected once', s.count(old), old[:60]); s = s.replace(old, new)
css, js = (here / 'studio.css').read_text(), (here / 'studio.js').read_text()
swap('/* HAUNTED PAIR: the Ghostvision television and the Black Galaxy boombox */', css + '\n/* HAUNTED PAIR: the Ghostvision television and the Black Galaxy boombox */')
i = s.index('<script', s.index('id="ghostForms"')); s = s[:i] + '<script>\n' + js + '</script>\n' + s[i:]
swap('window.GhostVeil?.hit(r,velocity,time);', 'window.GhostVeil?.hit(r,velocity,time);if(!mixer.drumMute)window.SolidStudio?.hit(r,velocity,time);')
swap('Cabinet.draw();roomMechanics.tick();requestAnimationFrame(animate)', 'Cabinet.draw();roomMechanics.tick();window.SolidStudio?.tick();requestAnimationFrame(animate)')
swap("if(view!=='home'&&!document.body.classList.contains('backstep')){refresh=true;return;}", "if(window.SolidStudio?.on||(view!=='home'&&!document.body.classList.contains('backstep'))){refresh=true;return;}")
swap('window.GhostVeil?.attach({', """window.SolidStudio?.attach({get ctx(){return ctx;},get meters(){return meters;},get playing(){return playing;},get step(){return displayedStep;},
    get running(){return !!loopNode||!!(capture&&capture.start);},get recording(){return !!capture&&!capture.end;},lab,model:window.GhostLabModel,
    score(){                                                  // the bar on the sequencer's screen: the one playing, or the open page
      const notes=[],hits=[],rows=M.drumNames.length;
      if(sourceMode==='song'){
        const bar=displayedBar>=0?displayedBar:Math.min(songCue||0,Math.max(0,M.songLength(song)-1));
        if(M.songLength(song))for(let c=0;c<COLS;c++){const now=M.songStep(song,patterns,bar,c);for(const k of now.notes.values())notes.push([c,k.r,Math.min(k.length,COLS-c)]);for(const r of now.hits.keys())hits.push([c,r,rows]);}
        return {steps:COLS,step:displayedStep,notes,hits};
      }
      const p=currentPattern(),page=displayedStep>=0?Math.floor(displayedStep/COLS):p.page||0,first=page*COLS;
      M.eachNote(p.grid,(key,r,c)=>{if(c<first+COLS&&c+key.length>first)notes.push([Math.max(0,c-first),r,Math.min(c+key.length,first+COLS)-Math.max(c,first)]);});
      p.hits.forEach((row,r)=>{for(let c=0;c<COLS;c++)if(row[first+c])hits.push([c,r,rows]);});
      return {steps:COLS,step:displayedStep>=0?displayedStep-first:-1,notes,hits};
    }});
  window.GhostVeil?.attach({""")
# The holograms' camera leans with the room, and the window frame and screen that hide them stay lined up.
swap('D=15,V=M4.mul(M4.persp(2*Math.atan(ah/2/D),aw/ah,1,60),new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,-D,1]));', 'D=15,flat=M4.mul(M4.persp(2*Math.atan(ah/2/D),aw/ah,1,60),new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,-D,1])),lean=window.SolidStudio?.lean,V=lean?M4.mul(flat,lean):flat;')
swap('gl.uniform1i(U.uMask,portrait.matches?0:o.mask);', 'gl.uniform1i(U.uMask,portrait.matches?0:o.mask);const slip=o.mask&&window.SolidStudio?.slip(o.mask);if(slip)gl.uniform4f(U.uArt,slip[0],slip[1],S.w/targets.w,S.h/targets.h);')
pathlib.Path(out).write_text(s); print('Joined:', out)
