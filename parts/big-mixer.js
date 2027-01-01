'use strict';
// THE BIG MIXER, for a second monitor: every instrument, drum and loop at once, with long faders that read in
// decibels. Like the Mixer page it keeps nothing of its own: mixChannels() in mixer-panel.js lists the same levels.
SecondScreens.views.mixer={title:'Big Mixer',build(face,win){
  const doc=win.document,rows=[],EACH=new Set(['drums','loops']);let shape='',next=0;
  face.className='second-face big-mix';
  face.innerHTML='<div class="bm-tools"><p>Hold Shift while dragging for fine control. Click a number to type a level, such as −6 dB or 70%. Double-click a fader or knob to reset it.</p><button type="button" class="bm-solo" hidden>Turn Solo off</button><button type="button" class="bm-peaks">Clear peaks</button></div>'+
    '<div class="bm-main"></div><div class="bm-parts"><section><h2>Each drum</h2><div class="bm-bank" data-bank="drum"></div></section><section><h2>Each loop</h2><div class="bm-bank" data-bank="loop"></div></section></div>';
  const q=s=>face.querySelector(s),decibels=v=>v<=.00001?'−∞':(20*Math.log10(v)).toFixed(1).replace('-','−').replace(/^−0\.0$/,'0.0');
  // '-6', '−6 dB', '70%' or '70'. Levels stop at 0 dB, so a bare number above that must be a percentage.
  function readLevel(text){
    const t=text.trim().replace('−','-');if(/^-?\s*(∞|inf|off)/i.test(t))return 0;
    const n=parseFloat(t);if(!Number.isFinite(n))return null;
    return Math.max(0,Math.min(1,/%/.test(t)||n>0?n/100:10**(n/20)));
  }
  const marks=[[1,'0'],[.708,'3'],[.501,'6'],[.316,'10'],[.178,'15'],[.0562,'25'],[0,'∞']];
  function edit(input,set,home){
    let held=null,saved=false;
    const change=v=>{
      const min=+input.min,max=+input.max;v=Math.max(min,Math.min(max,v));
      if(!saved){if(!input.dataset.main)remember();saved=true;}
      set(Math.round(v/+input.step)*+input.step);mixDrums();persist();
    };
    // Relative drags: the cap never jumps to the pointer.
    input.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();input.focus({preventScroll:true});input.setPointerCapture(e.pointerId);saved=false;held={y:e.clientY,x:e.clientX,v:+input.value,id:e.pointerId};});
    input.addEventListener('pointermove',e=>{
      if(held?.id!==e.pointerId)return;
      const knob=input.dataset.turn,long=knob?170:Math.max(60,input.offsetWidth-24),by=held.y-e.clientY+(knob?e.clientX-held.x:0);
      held.v+=by/long*(input.max-input.min)/(e.shiftKey?10:1);held.v=Math.max(+input.min,Math.min(+input.max,held.v));held.x=e.clientX;held.y=e.clientY;
      if(by)change(held.v);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])input.addEventListener(type,()=>{held=null;});
    input.addEventListener('focus',()=>{saved=false;});
    input.addEventListener('keydown',e=>{
      const way={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!way)return;
      e.preventDefault();change(+input.value+way*(e.shiftKey||+input.step>=1?+input.step:.01));
    });
    input.addEventListener('dblclick',()=>{saved=false;change(home);});
  }
  const knob=(name,min,max,step)=>'<label class="bm-knob"><span>'+name+'</span><i class="dial" aria-hidden="true"><b><i></i></b></i><input data-turn="1" type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output></output></label>';
  function build(c){
    const main=c===mixMain,part=!!c.part,drum=c.id.startsWith('drum:'),slot=drum?+c.id.slice(5):-1,el=doc.createElement('section');
    el.className='bm-strip'+(part?' part':'')+(main?' master':'');el.setAttribute('aria-label',c.name);if(c.light)el.style.setProperty('--light',c.light);
    el.innerHTML=(part?'':'<div class="mix-art">'+c.art+'</div>')+'<h3></h3>'+(main?'':'<div class="bm-knobs">'+knob('Pan',-1,1,.01)+(drum?knob('Tune',-24,24,1):'')+'</div>')+
      (part||main?'':'<div class="mix-keys"><button type="button" class="mix-mute">Mute</button><button type="button" class="mix-solo">Solo</button></div>')+
      '<div class="bm-run"><div class="bm-marks" aria-hidden="true">'+marks.map(([v,t])=>'<i style="bottom:'+v*100+'%">'+t+'</i>').join('')+'</div><div class="bm-fader"><input type="range" min="0" max="1" step="'+(main?.01:.001)+'"'+(main?' data-main="1"':'')+'></div>'+
      '<div class="bm-meter" aria-hidden="true"><i></i><i></i></div></div><input class="bm-level" type="text" spellcheck="false" autocomplete="off"><output class="bm-peak" title="The loudest it has been"></output>'+
      (part?'':'<button type="button" class="bm-fx" title="Open the Effects Lab in the studio’s window"></button>');
    const f=s=>el.querySelector(s),turns=el.querySelectorAll('.bm-knob input'),row={c,el,slot,fader:f('.bm-fader input'),level:f('.bm-level'),peakOut:f('.bm-peak'),mute:f('.mix-mute'),solo:f('.mix-solo'),fx:f('.bm-fx'),pan:turns[0],tune:turns[1],bars:[...el.querySelectorAll('.bm-meter i')],pos:[0,0],peak:0};
    f('h3').textContent=c.name;f('h3').title=c.name;row.fader.setAttribute('aria-label',c.name+' level');row.level.setAttribute('aria-label',c.name+' level in decibels');
    if(c.place||c.id.startsWith('synth:'))tapeName(f('h3'),c,()=>q('.bm-main').parentElement,refresh);
    if(c.place)loopPreview(row,f('.bm-knobs'));
    row.getPan=c.pan||(()=>deskOf(c.id).pan);
    edit(row.fader,c.setLevel,c.home);
    if(row.pan){row.pan.setAttribute('aria-label',c.name+' pan');edit(row.pan,c.setPan||(v=>setDesk(c.id,{pan:v})),0);}
    if(row.tune){row.tune.setAttribute('aria-label',c.name+' tuning');edit(row.tune,v=>{mixer.slots[slot].tune=Math.round(v);refreshSampler();},0);}
    if(slot>=0)f('h3').onclick=()=>previewHit(slot);
    row.level.onfocus=()=>row.level.select();
    row.level.onkeydown=e=>{if(e.key==='Enter')row.level.blur();if(e.key==='Escape'){row.level.value='';row.level.blur();}};
    row.level.onblur=()=>{const v=readLevel(row.level.value);if(v!==null&&Math.abs(v-c.level())>.0005){if(!main)remember();c.setLevel(main?Math.round(v*100)/100:v);mixDrums();persist();}SecondScreens.changed();};
    if(row.mute){row.mute.onclick=()=>pressMute(c.id);row.solo.onclick=()=>pressSolo(c.id);}
    if(row.fx)row.fx.onclick=()=>{lab.show(c.id);go('lab');status(c.name+' effects are open in the studio’s window.');};
    rows.push(row);return el;
  }
  // The names of the effects a channel runs through, in order.
  function effects(id){
    const L=window.GhostLabModel,edges=lab.state.connections;if(lab.state.bypass)return 'Effects bypassed';
    const on=lab.state.modules.filter(m=>L.reaches(edges,id,m.id));
    on.sort((a,b)=>L.reaches(edges,a.id,b.id)?-1:L.reaches(edges,b.id,a.id)?1:0);
    return on.map(m=>L.types[m.type].name).join(', ')||'No effects';
  }
  function refresh(){
    const list=mixChannels(EACH),now=JSON.stringify(list.map(c=>[c.id,c.name,c.light,c.file]));
    if(now!==shape){
      shape=now;unplug();rows.length=0;
      q('.bm-main').replaceChildren(...list.filter(c=>!c.part).map(build),build(mixMain));
      for(const bank of ['drum','loop']){const box=q('[data-bank='+bank+']'),mine=list.filter(c=>c.id.startsWith(bank+':'));box.replaceChildren(...mine.map(build));box.parentElement.hidden=!mine.length;box.parentElement.style.flexGrow=mine.length;}
    }
    for(const row of rows){
      const {c}=row,v=c.level();row.fader.value=v;row.fader.style.setProperty('--at',v*100+'%');row.fader.setAttribute('aria-valuetext',decibels(v)+' decibels');
      if(doc.activeElement!==row.level){row.level.value=decibels(v)+(c.part?'':' dB');row.level.title=(v*100).toFixed(1)+'%';}
      if(row.pan){row.pan.value=row.getPan();turn(row.pan,mixPan(row.getPan()));}
      if(row.tune){const t=mixer.slots[row.slot].tune;row.tune.value=t;turn(row.tune,(t>0?'+':'')+t+' st');}
      if(row.mute){row.mute.setAttribute('aria-pressed',String(mutedOf(c.id)||c.id.startsWith('synth:')&&mixer.synthMute));row.solo.setAttribute('aria-pressed',String(deskOf(c.id).solo));row.el.classList.toggle('quiet',!!silent(c.id));}
      if(row.fx)row.fx.textContent=effects(c.id);
    }
    q('.bm-solo').hidden=!soloing();
  }
  function turn(input,text){const box=input.parentElement;box.style.setProperty('--angle',(-135+270*(input.value-input.min)/(input.max-input.min))+'deg');box.querySelector('output').value=text;input.setAttribute('aria-valuetext',text);}
  q('.bm-solo').onclick=()=>$('mixerClear').click();
  q('.bm-peaks').onclick=()=>{for(const row of rows)row.peak=0;};
  // THE METERS listen after each channel's pan. Unplugged when the window closes.
  const source=row=>{const [kind,n]=row.c.id.split(':');return row.c===mixMain?master:kind==='drum'?channels[n]?.pan:kind==='loop'?loopChannels[n]?.pan:strip(row.c.id).pan;};
  function tap(row){
    const from=source(row);if(!from)return null;
    const split=ctx.createChannelSplitter(2);from.connect(split);
    return row.tap={from,split,ears:[0,1].map(i=>{const a=ctx.createAnalyser();a.fftSize=2048;split.connect(a,i);return {a,data:new Float32Array(2048)};})};
  }
  function unplug(){for(const {tap} of rows)if(tap){try{tap.from.disconnect(tap.split);}catch{}tap.split.disconnect();}}
  function listen(){
    if(!ctx||!meters.length||performance.now()<next)return;
    next=performance.now()+(reduced.matches?180:33);
    for(const row of rows){
      const t=row.tap||tap(row);if(!t)continue;let top=0;
      t.ears.forEach(({a,data},i)=>{
        a.getFloatTimeDomainData(data);let sum=0;for(const n of data){sum+=n*n;const m=n<0?-n:n;if(m>top)top=m;}
        const target=Math.max(0,Math.min(1,(20*Math.log10(Math.sqrt(sum/data.length)+.000001)+50)/38)),pos=row.pos[i]+(target-row.pos[i])*(target>row.pos[i]?.6:.18),now=pos<.001?0:pos;
        if(now!==row.pos[i]){row.pos[i]=now;row.bars[i].style.setProperty('--up',now.toFixed(3));}
      });
      row.preview?.(top);
      row.peak=Math.max(row.peak,top);const text='Peak '+(row.peak<.00001?'–':decibels(row.peak));
      if(row.said!==text){row.said=text;row.peakOut.value=text;row.peakOut.classList.toggle('over',row.c===mixMain&&row.peak>1);}
    }
  }
  return {draw(changed){if(changed)refresh();listen();},close:unplug};
}};
