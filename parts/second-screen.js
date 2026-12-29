'use strict';
// THE SECOND SCREEN: opens the Big Sequencer or the Big Mixer in a window of its own, for a second monitor.
// The new window is only glass. All the code, the sound and the project stay here in the studio's window, so the
// two always agree and there is nothing to send back and forth. Each big view is a file: big-sequencer.js, big-mixer.js.
//   SecondScreens.views[name]={title, build(face, win)} and build returns {draw(changed), key(event), close()}
window.SecondScreens=(()=>{
  const views={},open=new Map(),menu=$('secondMenu'),key=$('secondKey');
  const canOpen=matchMedia('(min-width:900px) and (pointer:fine)');
  const watching=()=>[...open.values()].some(s=>!s.win.closed&&!s.win.document.hidden);
  function fit(){key.hidden=!canOpen.matches;if(key.hidden)showMenu(false);}
  canOpen.addEventListener('change',fit);

  // Which monitor? Chrome and Edge can tell, once the visitor allows it. Elsewhere the window is dragged over by hand.
  async function seat(win,name){
    if(!('getScreenDetails' in window)||!screen.isExtended)return false;
    try{
      const all=await window.getScreenDetails(),free=all.screens.filter(s=>s!==all.currentScreen);
      if(!free.length||win.closed)return false;
      const spot=free[[...open.keys()].indexOf(name)%free.length];
      win.moveTo(spot.availLeft,spot.availTop);win.resizeTo(spot.availWidth,spot.availHeight);
      return true;
    }catch{return false;}                                      // permission refused
  }
  function show(name){
    showMenu(false);
    const old=open.get(name);if(old&&!old.win.closed){old.win.focus();return;}
    const w=Math.min(1500,screen.availWidth-60),h=Math.min(950,screen.availHeight-60);
    const win=window.open('','ghost-screen-'+name,'popup,width='+w+',height='+h+',left='+((screen.availLeft||0)+40)+',top='+((screen.availTop||0)+30));
    if(!win){status('The browser blocked the new window. Allow pop-ups for this page, then try again.');return;}
    const doc=win.document,view=views[name];
    doc.open();doc.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><title></title></head><body class="second"></body></html>');doc.close();
    doc.title=view.title+' · Ghost Machine';
    const looks=[];                                            // the window waits for its styles, so nothing is measured too soon
    for(const sheet of document.querySelectorAll('head link[rel=stylesheet],head style')){
      const copy=doc.importNode(sheet,true);if(sheet.href){copy.href=sheet.href;looks.push(new Promise(ok=>{copy.onload=copy.onerror=ok;}));}doc.head.append(copy);
    }
    doc.body.innerHTML='<header class="second-bar"><h1></h1>'+
      '<div class="second-play"><button type="button" class="s-rewind" aria-label="Back to the start" title="Back to the start"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 4h3v16H3zM20 4v16L7 12Z"/></svg></button>'+
      '<button type="button" class="s-play" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M5 3v18l16-9Z"/></svg>Play</button>'+
      '<button type="button" class="s-stop"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M4 4h16v16H4Z"/></svg>Stop</button></div>'+
      '<label class="s-tempo"><input type="number" min="30" max="300" inputmode="numeric" aria-label="Tempo in beats per minute">BPM</label><output class="s-clock"></output>'+
      '<p class="s-note" role="status"></p><button type="button" class="s-undo">Undo</button><button type="button" class="s-full" aria-pressed="false">Fill screen</button></header><main class="second-face"></main>';
    const q=s=>doc.querySelector(s),s={win,name,dirty:true,ready:false};doc.body.style.visibility='hidden';open.set(name,s);
    q('h1').textContent=view.title;
    q('.s-play').onclick=()=>$('play').click();q('.s-stop').onclick=()=>$('stop').click();q('.s-rewind').onclick=()=>$('rewind').click();
    q('.s-undo').onclick=()=>$('undo').click();
    const tempo=q('.s-tempo input');
    tempo.onchange=()=>{remember();$('tempo').value=tempo.value;commitTempo();};
    q('.s-full').onclick=()=>doc.fullscreenElement?doc.exitFullscreen():doc.documentElement.requestFullscreen?.().catch(()=>status('This browser would not fill the screen.'));
    if(!doc.documentElement.requestFullscreen)q('.s-full').hidden=true;
    doc.addEventListener('fullscreenchange',()=>q('.s-full').setAttribute('aria-pressed',String(!!doc.fullscreenElement)));
    // Space plays here too, and a reload would only load a second studio.
    for(const type of ['keydown','keyup'])win.addEventListener(type,e=>{
      const typing=e.target.closest?.('input:not([type=range]),select');
      if(e.code==='Space'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(typing&&typing.type!=='number')){e.preventDefault();e.stopImmediatePropagation();if(type==='keydown'&&!e.repeat)$('play').click();return;}
      if(type==='keyup')return;
      const command=(e.metaKey||e.ctrlKey)&&!e.altKey,letter=e.key.toLowerCase();
      if(command&&letter==='r'||e.key==='F5'){e.preventDefault();return;}
      if(command&&letter==='z'&&!typing){e.preventDefault();$('undo').click();return;}
      if(!typing)s.view.key?.(e);
    },true);
    s.view=view.build(q('.second-face'),win);
    win.addEventListener('resize',()=>{s.dirty=true;});win.addEventListener('pagehide',()=>shut(name));
    doc.addEventListener('visibilitychange',restIfUnseen);
    doc.fonts?.ready.then(()=>{s.dirty=true;});
    Promise.race([Promise.all(looks),new Promise(ok=>setTimeout(ok,4000))]).then(()=>{s.ready=s.dirty=true;doc.body.style.visibility='';});
    const tick=()=>{
      if(open.get(name)!==s||win.closed)return;
      win.requestAnimationFrame(tick);
      // With the studio's own window covered or on another tab, its browser stops drawing it, so keep the music going from here.
      if(document.hidden){schedule();oneFrame();}
      if(!s.ready)return;
      const changed=s.dirty;s.dirty=false;
      if(changed){
        q('.s-play').setAttribute('aria-pressed',String(playing));q('.s-undo').disabled=$('undo').disabled;
        if(doc.activeElement!==tempo)tempo.value=bpm;
      }
      const clock=$('clock').textContent;if(s.clock!==clock)q('.s-clock').value=s.clock=clock;
      const note=$('status').classList.contains('show')?$('status').textContent:'';if(s.note!==note)q('.s-note').textContent=s.note=note;
      s.view.draw(changed);
    };
    win.requestAnimationFrame(tick);watch();fit();
    seat(win,name).then(placed=>{
      win.focus();s.dirty=true;
      status(placed?view.title+' is on your other monitor. Fill screen makes it cover everything.':'Drag this window to your other monitor, then press Fill screen.');
    });
  }
  function shut(name){
    const s=open.get(name);if(!s)return;
    open.delete(name);s.view.close?.();setTimeout(()=>s.win.close(),0);   // a reload would leave it empty
   key.classList.toggle('open',open.size>0);restIfUnseen();
  }
  let watcher=0;
  function watch(){
    key.classList.add('open');
    watcher||=setInterval(()=>{for(const [name,s] of open)if(s.win.closed)shut(name);if(!open.size){clearInterval(watcher);watcher=0;}},1000);
  }
  // Closing a window that covered the studio uncovers it a moment later, so look again before stopping the music.
  let unseen=0;
  function restIfUnseen(){clearTimeout(unseen);unseen=setTimeout(pauseHidden,500);}
  addEventListener('pagehide',()=>{for(const s of open.values())s.win.close();});

  // THE KEY at the top of the page, and its small menu.
  function showMenu(on,back=false){menu.hidden=!on;key.setAttribute('aria-expanded',String(on));if(on)menu.querySelector('button').focus({preventScroll:true});else if(back)key.focus({preventScroll:true});}
  key.onclick=()=>showMenu(menu.hidden);
  menu.querySelectorAll('button').forEach(b=>{b.onclick=()=>show(b.dataset.screen);});
  menu.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();showMenu(false,true);return;}
    const by={ArrowDown:1,ArrowUp:-1}[e.key],keys=[...menu.querySelectorAll('button')];
    if(by){e.preventDefault();keys[(keys.indexOf(document.activeElement)+by+keys.length)%keys.length].focus();}
  });
  addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest?.('#secondMenu,#secondKey'))showMenu(false);},true);
  // A monitor plugged in while the studio is open lights the key.
  function found(tell){
    const two=screen.isExtended===true;key.classList.toggle('found',two);
    if(two&&tell&&canOpen.matches)status('Second monitor found. Press Second screen at the top to use it.');
  }
  let had=screen.isExtended===true;
  screen.addEventListener?.('change',()=>{const now=screen.isExtended===true;found(now&&!had);had=now;});
  found(false);fit();
  return {views,show,watching,changed(){for(const s of open.values())s.dirty=true;}};
})();
