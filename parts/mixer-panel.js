'use strict';
// THE MIXER PAGE (MX-12): a strip for every channel, with Master at the end.
// It keeps nothing of its own. Every strip reads and writes levels that live elsewhere (see mixer.js),
// so a fader here and the same control in the Sequencer always agree.
const mixRows=[],mixOpen=new Set();                          // the strips on show; which of Drums and Loops are open
let mixShape='',mixHeld=null,mixNext=0;
const mixPercent=v=>Math.round(v*100)+'%',mixPan=v=>Math.abs(v)<.005?'Center':(v<0?'L ':'R ')+Math.round(Math.abs(v)*100);
const MIX_ART={
  drums:'<svg viewBox="0 0 120 64" aria-hidden="true"><path d="M8 21V45Q60 71 112 45V21" fill="#8e2f22"/><path d="M8 45Q60 71 112 45V50Q60 76 8 50Z" fill="#d9d0bb"/><ellipse cx="60" cy="21" rx="52" ry="15" fill="#efe6d0" stroke="#d9d0bb" stroke-width="4"/><path d="M24 34V55M44 38V60M76 38V60M96 34V55" stroke="#d9d0bb" stroke-width="2.5"/></svg>',
  loops:'<svg viewBox="0 0 120 64" aria-hidden="true" fill="none"><path d="M60 32C48 12 40 9 31 9a23 23 0 0 0 0 46c9 0 17-3 29-23s20-23 29-23a23 23 0 0 1 0 46c-9 0-17-3-29-23Z" stroke="#4d8c85" stroke-width="13"/><path d="M60 32C48 12 40 9 31 9a23 23 0 0 0 0 46c9 0 17-3 29-23s20-23 29-23a23 23 0 0 1 0 46c-9 0-17-3-29-23Z" stroke="#c6f4e8" stroke-width="2.5" stroke-dasharray="7 5"/></svg>',
  master:'<svg viewBox="0 0 120 64" aria-hidden="true"><rect x="22" y="1" width="76" height="62" rx="5" fill="#6d3a1d"/><rect x="28" y="6" width="64" height="52" rx="3" fill="#15110d"/><circle cx="60" cy="33" r="22" fill="#2c2925" stroke="#8a8272" stroke-width="2"/><circle cx="60" cy="33" r="13" fill="#191612"/><circle cx="60" cy="33" r="5.500" fill="#d8a765"/></svg>'
};
function deskMute(id,on){if(id==='drums')mixer.drumMute=on;else if(id==='loops')mixer.loopMute=on;else setDesk(id,{mute:on});}
// The Mute and Solo keys, here and on the Big Mixer.
function pressMute(id){
  remember();
  // With every synth muted at once, a lit Mute key lets this one back and leaves the others off.
  if(id.startsWith('synth:')&&mixer.synthMute){mixer.synthMute=false;for(const i of instruments)setDesk('synth:'+i.id,{mute:'synth:'+i.id!==id});}
  else deskMute(id,!mutedOf(id));
  mixDrums();persist();
}
function pressSolo(id){
  remember();const on=!deskOf(id).solo;setDesk(id,{solo:on});
  if(on){deskMute(id,false);if(id.startsWith('synth:')&&mixer.synthMute){mixer.synthMute=false;for(const i of instruments)if('synth:'+i.id!==id)setDesk('synth:'+i.id,{mute:true});}}
  mixDrums();persist();
}
// Everything a strip shows, and how to change it. The Big Mixer asks for Drums and Loops with every part showing.
function mixChannels(unfolded=mixOpen){
  const synths=instruments.map(i=>({id:'synth:'+i.id,name:i.name,art:machine(i),light:finishOf(i)[1],note:patterns.some(p=>p.synth===i.id)?'':'Not in a pattern',home:1,
    level:()=>instruments.find(x=>x.id===i.id)?.settings.synthLevel??1,setLevel:v=>{instruments.find(x=>x.id===i.id).settings.synthLevel=v;}}));
  const group=(id,name,key,parts)=>[{id,name,art:MIX_ART[id],light:id==='drums'?'#ffb27a':'#87ede0',home:.8,level:()=>mixer[key],setLevel:v=>{mixer[key]=v;},folds:true},...(unfolded.has(id)?parts():[])];
  const drums=()=>mixer.slots.map((_,r)=>({id:'drum:'+r,part:true,name:M.drumNames[r],home:.8,hide:!kit[r],level:()=>mixer.slots[r].level,setLevel:v=>{mixer.slots[r].level=v;},
    pan:()=>mixer.slots[r].pan,setPan:v=>{mixer.slots[r].pan=v;}})).filter(c=>!c.hide);
  const change=(r,fresh)=>{if(!loopKit[r])return;loopKit=loopKit.slice();loopKit[r]={...loopKit[r],...fresh};};
  const loops=()=>loopKit.map((s,r)=>({id:'loop:'+r,part:true,loopSlot:r,place:loopPlace(r),name:s?loopLabel(r):'',file:s?.name,hide:!s,home:.8,level:()=>loopKit[r]?.level??.8,setLevel:v=>change(r,{level:v}),
    pan:()=>loopKit[r]?.pan??0,setPan:v=>change(r,{pan:v})})).filter(c=>!c.hide);
  return [...synths,...group('drums','Drums','drumLevel',drums),...group('loops','Loops','loopLevel',loops)];
}
const mixMain={id:'master',name:'Master',art:MIX_ART.master,light:'#ffcd76',home:.55,level:()=>settings.volume,setLevel:v=>{$('volume').value=v;$('volume').dispatchEvent(new Event('input'));}};
// Swaps a name on show for a box to type in, on this screen or the second one. `next(way)` is where Tab leads,
// so several can be named in a row; `after` is for Enter and Esc.
function writeName(at,{value,max,say,hint,next,after},save){
  if(at.hidden)return;
  const field=at.ownerDocument.createElement('input');let over=false;
  Object.assign(field,{type:'text',className:'name-field',maxLength:max,value,autocomplete:'off',spellcheck:false,title:hint});field.setAttribute('aria-label',say);
  if(at.classList.contains('mix-tape')){field.classList.add('mix-tape');field.style.cssText=at.style.cssText;}
  const end=keep=>{if(over)return;over=true;const text=field.value;field.remove();at.hidden=false;if(keep)save(text);};
  field.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();end(e.key==='Enter');after?.();}
    else if(e.key==='Tab'&&next){e.preventDefault();end(true);next(e.shiftKey?-1:1);}
  };
  field.onblur=()=>end(true);
  at.hidden=true;at.after(field);field.focus();field.select();
}
function renameInstrument(id,at,ways){
  const i=instruments.find(x=>x.id===id);if(!i)return;
  writeName(at,{value:i.name,max:24,say:'Name for '+i.name,hint:'Enter saves, Esc cancels',...ways},text=>{
    const name=text.trim().slice(0,24),now=instruments.find(x=>x.id===id);if(!name||!now||name===now.name)return;
    remember();now.name=name;if(now===inst)showInstrument();refreshMixer();persist();status('Now called “'+name+'”.');
  });
}
// THE TAPE. Names you can change are written in marker on masking tape, as on a studio desk: click one to write another.
// Shared with the Big Mixer, whose strips are redrawn on the next frame, so it hands over `redraw` to have the next
// name ready at once. `home` holds all the strips, for Tab.
function tapeName(title,c,home,redraw=()=>{}){
  const doc=title.ownerDocument,key=doc.createElement('button'),name=doc.createElement('span'),loop=c.place&&+c.id.slice(5);
  const words=c.name.replace(/_+/g,' ').replace('Rumplestiltsong','Rumple\u00adstiltsong'),seed=[...c.id].reduce((n,x)=>(n*31+x.charCodeAt(0))%997,7);
  const long=Math.max(...words.split(/[ \u00ad]/).map(w=>w.length)),room=!c.part?100:doc===document?90:62;      // write smaller to fit, as a hand would
  key.type='button';key.className='mix-tape';key.dataset.tape=c.id;key.title=(c.file||c.name)+'. Click to rename';key.setAttribute('aria-label','Rename '+(c.place?'loop '+c.place+', ':'')+c.name);
  key.style.cssText='--piece:'+seed%4+';--tilt:'+((seed%9-4)*.45).toFixed(2)+'deg;--pen:'+Math.max(12.5,Math.min(22,room/long/.67,room*1.75/words.length/.6)).toFixed(1)+'px';
  name.textContent=words;key.append(name);title.replaceChildren();title.removeAttribute('title');title.classList.add('taped');
  if(c.place){const place=doc.createElement('small');place.className='mix-place';place.textContent=c.place;title.append(place);}
  title.append(key);
  const all=()=>[...home().querySelectorAll('button.mix-tape')],mine=()=>all().find(k=>k.dataset.tape===c.id);
  const ways={after:()=>{redraw();mine()?.focus({preventScroll:true});},next:way=>{redraw();const list=all(),to=list[list.indexOf(mine())+way];if(to){to.scrollIntoView({block:'nearest',inline:'nearest'});to.click();}else mine()?.focus();}};
  key.onclick=()=>c.place?renameLoop(loop,key,ways):renameInstrument(c.id.slice(6),key,ways);
}
// Both desks share the Loop Deck's audition. The lamp follows channel audio,
// independently of whether the preview button or the arrangement started it.
function loopPreview(row,host){
  const {c}=row,box=host.ownerDocument.createElement('div');
  box.className='mix-preview';
  box.innerHTML='<button type="button"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2L18 10 5 18Z"/></svg></button><i aria-hidden="true" title="Loop signal"></i>';
  const key=box.firstElementChild,lamp=box.lastElementChild,r=c.loopSlot;
  let state,until=0;
  key.onclick=()=>hearLoop(r);
  row.preview=(peak=0)=>{
    const now=performance.now(),on=loopHeard===r||pendingHear?.slot===r;
    const next=on?'Stop preview':playing||starting?'Stop playback to preview':'Preview';
    if(state!==next){
      state=next;
      key.title=next+' '+c.place+' · '+c.name;
      key.setAttribute('aria-label',key.title);key.setAttribute('aria-pressed',String(on));
      key.disabled=!on&&(playing||starting);
      key.querySelector('path').setAttribute('d',on?'M3 3H17V17H3Z':'M5 2L18 10 5 18Z');
    }
    if(peak>.001)until=now+135;
    lamp.classList.toggle('lit',now<until);
  };
  host.append(box);row.preview();
}
function buildStrip(c){
  const el=document.createElement('section'),master=c===mixMain,whole=!c.part&&!master;
  el.className='mix-strip'+(c.part?' part':'')+(master?' master':'');el.dataset.channel=c.id;el.setAttribute('aria-label',c.name);if(c.light)el.style.setProperty('--light',c.light);
  el.innerHTML=(c.part?'':'<div class="mix-art">'+c.art+(c.note?'<p class="mix-use"></p>':'')+'</div>')+'<h2></h2>'+
    (master?'':'<label class="control mix-pan"><span>Pan</span><output></output><input type="range" min="-1" max="1" step=".01" value="0" data-home="0"></label>')+
    (whole?'<div class="mix-keys"><button type="button" class="mix-mute">Mute</button><button type="button" class="mix-solo">Solo</button></div>':'')+
    '<div class="mix-run">'+(c.part?'':'<div class="mix-meter" aria-hidden="true"><i></i><i></i></div>')+'<div class="mix-fader"><input type="range" min="0" max="1" step=".01"></div></div><output class="mix-level"></output>'+
    (c.part?'':'<button type="button" class="mix-fx">Effects</button>')+(c.folds?'<button type="button" class="mix-fold"></button>':'');
  const q=s=>el.querySelector(s),row={c,el,fader:q('.mix-fader input'),level:q('.mix-level'),pan:q('.mix-pan input'),panOut:q('.mix-pan output'),mute:q('.mix-mute'),solo:q('.mix-solo'),fold:q('.mix-fold'),bars:[...el.querySelectorAll('.mix-meter i')],pos:[0,0]};
  q('h2').textContent=c.name.replace('Rumplestiltsong','Rumple\u00adstiltsong');q('h2').title=c.name;if(q('.mix-use'))q('.mix-use').textContent=c.note;
  if(master){
    const key=document.createElement('button');key.type='button';key.className='bloodKey';
    key.setAttribute('aria-haspopup','dialog');key.textContent='The Blood Machine';q('.mix-run').before(key);
  }
  if(c.place||c.id.startsWith('synth:'))tapeName(q('h2'),c,()=>$('mixStrips'));
  if(c.place){
    loopPreview(row,el);
    q('.mix-run').before(q('.mix-preview'));
  }
  row.getPan=c.pan||(()=>deskOf(c.id).pan);row.setPan=c.setPan||(v=>setDesk(c.id,{pan:v}));
  row.fader.setAttribute('aria-label',c.name+' level');
  // One Undo step for each drag, however far it goes. The Master fader is the Volume knob, which does its own.
  const edit=(input,set)=>{
    input.addEventListener('pointerdown',()=>{mixHeld=null;},true);input.addEventListener('blur',()=>{mixHeld=null;});
    input.addEventListener('input',()=>{if(!master&&mixHeld!==input){remember();mixHeld=input;}set(+input.value);if(master)refreshMixer();else{mixDrums();persist();}});
  };
  edit(row.fader,c.setLevel);row.fader.addEventListener('dblclick',()=>{row.fader.value=c.home;row.fader.dispatchEvent(new Event('input'));});
  if(row.pan){row.pan.setAttribute('aria-label',c.name+' pan');edit(row.pan,row.setPan);bindDials(el);}
  if(whole){
    row.mute.onclick=()=>pressMute(c.id);row.solo.onclick=()=>pressSolo(c.id);
  }
  if(q('.mix-fx')){q('.mix-fx').setAttribute('aria-label',c.name+' effects');q('.mix-fx').onclick=()=>{lab.show(c.id);go('lab');};}
  if(row.fold){
    const open=mixOpen.has(c.id);row.fold.textContent=open?'Hide each':'Show each';row.fold.setAttribute('aria-expanded',String(open));
    row.fold.onclick=()=>{
      if(!open&&!(c.id==='drums'?kit:loopKit).some(Boolean)){status(c.id==='drums'?'No drum sounds are loaded.':'No loops are loaded yet. Add some under Loops in the Sequencer.');return;}
      open?mixOpen.delete(c.id):mixOpen.add(c.id);refreshMixer();
      const strip=mixRows.find(r=>r.c.id===c.id).el;strip.querySelector('.mix-fold').focus({preventScroll:true});
      if(!open)$('mixStrips').scrollTo({left:strip.offsetLeft-$('mixStrips').offsetLeft-2,behavior:reduced.matches?'auto':'smooth'});
    };
  }
  mixRows.push(row);return el;
}
// Bring the page up to date. Strips are only rebuilt when the list of them changes, never during a drag.
function refreshMixer(){
  window.SecondScreens?.changed();
  const solo=soloing();$('mixerKey').classList.toggle('solo',solo);$('mixerKey').title=solo?'Something is on Solo':'';
  if(view!=='mixer')return;
  const list=mixChannels(),shape=JSON.stringify([list.map(c=>[c.id,c.name,c.light,c.note,c.file]),[...mixOpen]]);
  if(shape!==mixShape){
    releaseLoopTaps();mixShape=shape;mixRows.length=0;const at=$('mixStrips').scrollLeft;
    $('mixStrips').replaceChildren(...list.map(buildStrip));$('mixMaster').replaceChildren(buildStrip(mixMain));$('mixStrips').scrollLeft=at;
  }
  for(const row of mixRows){
    const {c,el}=row,v=c.level();row.fader.value=v;row.level.value=mixPercent(v);row.fader.setAttribute('aria-valuetext',mixPercent(v));row.fader.style.setProperty('--at',v*100+'%');
    if(row.pan){row.pan.value=row.getPan();row.panOut.value=mixPan(row.getPan());}
    if(row.mute){
      row.mute.setAttribute('aria-pressed',String(mutedOf(c.id)||c.id.startsWith('synth:')&&mixer.synthMute));row.solo.setAttribute('aria-pressed',String(deskOf(c.id).solo));
      row.mute.setAttribute('aria-label','Mute '+c.name);row.solo.setAttribute('aria-label','Solo '+c.name);el.classList.toggle('quiet',!!silent(c.id));
    }
  }
  syncDials($('mixerPanel'));
  $('mixerClear').hidden=!solo;$('mixerNote').textContent=solo?'Only channels on Solo can be heard.':'Click a piece of tape to write a name.';
}
$('mixerClear').onclick=()=>{remember();for(const id of channelIds())if(deskOf(id).solo)setDesk(id,{solo:false});mixDrums();persist();$('mixStrips').focus({preventScroll:true});};
// The Sequencer's own controls catch up when you go back to them.
function leaveMixer(){releaseLoopTaps();syncSoundPanel();refreshSampler();updateHitStrip();showMemory();refreshSwitch();}
// THE METERS. Each strip listens to its left and right after the pan; Master borrows the two needles' readings.
function mixTap(id){
  const s=strip(id);if(s.taps)return s.taps;
  const split=ctx.createChannelSplitter(2);s.pan.connect(split);
  return s.taps=[0,1].map(i=>{const a=ctx.createAnalyser();a.fftSize=1024;split.connect(a,i);return {a,data:new Float32Array(1024)};});
}
function releaseLoopTaps(){
  for(const row of mixRows)if(row.signal){
    row.signal.from.disconnect(row.signal.analyser);row.signal=null;
  }
}
function loopPeak(row){
  const from=loopChannels[row.c.loopSlot]?.pan;
  if(!from)return 0;
  if(!row.signal){
    const analyser=ctx.createAnalyser();analyser.fftSize=2048;
    from.connect(analyser);
    row.signal={from,analyser,data:new Float32Array(analyser.fftSize)};
  }
  const {analyser,data}=row.signal;
  analyser.getFloatTimeDomainData(data);
  let peak=0;for(const sample of data)peak=Math.max(peak,Math.abs(sample));
  return peak;
}
function mixerTick(){
  if(view!=='mixer'||!ctx||!meters.length||performance.now()<mixNext)return;
  mixNext=performance.now()+(reduced.matches?180:32);
  for(const row of mixRows){
    if(row.preview)row.preview(loopPeak(row));
    if(!row.bars.length)continue;
    row.bars.forEach((bar,i)=>{
      let target;
      if(row.c===mixMain)target=meters[i].pos;
      else{
        const {a,data}=mixTap(row.c.id)[i];a.getFloatTimeDomainData(data);let v=0;for(const n of data)v+=n*n;
        target=Math.max(0,Math.min(1,(20*Math.log10(Math.sqrt(v/data.length)+.000001)+50)/38));
      }
      const pos=row.pos[i]+(target-row.pos[i])*(target>row.pos[i]?.6:.18);
      if(Math.abs(pos-row.pos[i])<.0005&&pos>.001)return;
      row.pos[i]=pos<.001?0:pos;bar.style.setProperty('--up',row.pos[i].toFixed(3));
    });
  }
}
