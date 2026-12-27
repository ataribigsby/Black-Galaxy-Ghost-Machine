'use strict';
// INSTRUMENTS: the table of kinds, the sound panel and its knobs, the nameplate and the drawer.
// What a new instrument of each kind is made of.
const KINDS={
  orbit:{model:'Backyard Orbit',name:'Orbit',sounds:orbitSounds,keys:orbitKeys,base:orbitDefaults},
  studio:{model:'Studio synth',name:'Synth',sounds,keys:patchKeys,base:defaults},
  seance:{model:'The Séance Cabinet',name:'Choir',sounds:seanceSounds,keys:[...seanceKnobs.map(d=>d[0]),'delay','reverb'],base:seanceDefaults},
  undertow:{model:'The Undertow',name:'Bass',sounds:underSounds,keys:[...underKnobs.map(d=>d[0]),'delay','reverb'],base:underDefaults},
  rumple:{model:'Rumplestiltsong',name:'Strings',sounds:rumpleSounds,keys:[...rumpleKnobs.map(d=>d[0]),'delay','reverb'],base:rumpleDefaults}
};
const wears=(i,[,w,v])=>i.wave===w&&KINDS[i.type].keys.every(k=>i.settings[k]===(v[k]??KINDS[i.type].base[k]));

const INSTRUMENTS={orbit:{name:'Backyard Orbit',build:buildOrbit,update:updateOrbit,play:playOrbit,follow:followOrbit,dispose:disposeOrbit},
  rumple:{name:'Rumplestiltsong',build:buildRumple,update:updateRumple,play:playRumple,follow:followRumple,dispose:disposeRumple},
  undertow:{name:'The Undertow',build:buildUndertow,update:updateUndertow,play:playUndertow,follow:followUndertow,dispose:disposeUndertow},
  studio:{name:'Studio synth',build:buildStudio,update:updateStudio,play:playStudio,follow:updateLayers,dispose:disposeStudio},
  seance:{name:'Séance Cabinet',build:buildSeance,update:updateSeance,play:playSeance,follow:followSeance,dispose:disposeSeance}};

const patchSelect=$('patchSelect');

const customSound=new Option('Custom','custom');customSound.disabled=true;
let listed='';
function listSounds(){
  if(listed===inst.type)return;listed=inst.type;
  patchSelect.replaceChildren(...KINDS[inst.type].sounds.map(([name],i)=>new Option(stepNumber(i+1)+'  '+name,i)),customSound);
}

function refreshPatch(){
  listSounds();const index=KINDS[inst.type].sounds.findIndex(x=>wears(inst,x));
  patchSelect.value=index<0?'custom':String(index);
  $('layerPanel').classList.toggle('active',settings.blend>0||settings.sub>0);
  $('motionPanel').classList.toggle('active',!!(settings.vibrato||settings.sweep||settings.tremolo));
  drawEnvelope();
}

function syncSoundPanel(){
  [...definitions,...seanceKnobs,...underKnobs,...rumpleKnobs].forEach(([id,,,,,initial,,format])=>{const v=settings[id]??initial;$(id).value=v;$(id+'Value').value=format(v);});
  renderVoices();showOrbit();
}
function recallSound(i){
  const {sounds,keys,base}=KINDS[inst.type];
  if(!sounds[i]||wears(inst,sounds[i]))return;
  remember();
  const [,w,values]=sounds[i];inst.wave=w;
  for(const k of keys)settings[k]=values[k]??base[k];
  syncSoundPanel();updateAudio();persist();
}

// THE NAMEPLATE AND THE DRAWER
// Each finish is [metal, light, name]. The picture, the drawer and the open panel all wear it.
const FINISHES=[['#4a4a43','#86f4df','Graphite'],['#8e2f22','#ffb27a','Oxblood'],['#b98325','#fff0a8','Mustard'],['#2f5a7c','#9adcff','Harbor'],
  ['#4f6a35','#d5f58a','Moss'],['#c9bda0','#ff8f4d','Bone'],['#8a4a63','#ffc0cf','Rosewood'],['#1d6a68','#ffd58a','Lagoon']];

const finishOf=i=>(i.type==='seance'?SHADES:i.type==='rumple'?SPINS:FINISHES)[i.finish%FINISHES.length];

function machine(i){
  if(i.type==='orbit'){const [metal,light]=finishOf(i);return '<svg viewBox="0 0 120 64" aria-hidden="true" class="machine"><rect x="3" y="4" width="114" height="57" rx="7" fill="#b3251a" stroke="'+metal+'" stroke-width="3"/>'+
    '<circle cx="23" cy="21" r="13" fill="#d8d6ca"/><circle cx="23" cy="21" r="9" fill="#141a3c"/><circle cx="26" cy="18" r="3" fill="#f3ead0"/>'+
    '<rect x="42" y="9" width="42" height="26" rx="5" fill="#ddd3b4"/><rect x="46" y="12" width="29" height="20" rx="4" fill="#05080c"/><path d="M49 24q4-9 8 0t8 0 7-3" fill="none" stroke="'+light+'" stroke-width="1.8"/>'+
    '<rect x="102" y="9" width="7" height="26" fill="#e0a81e"/><rect x="99" y="17" width="13" height="5" rx="2" fill="#8e1512"/><rect x="10" y="40" width="100" height="17" rx="2" fill="#7cbcb2"/>'+
    [0,1,2,3,4,5,6].map(k=>'<circle cx="'+(19+k*13.6)+'" cy="48.5" r="4.6" fill="'+['#14130f','#efe6d0','#d9a51c','#1f5aa0'][k%4]+'"/>').join('')+'</svg>';}
  if(i.type==='undertow')return fish(i);
  if(i.type==='rumple')return wheelPicture(i);
  if(i.type==='seance')return cabinet(i);
  const [metal,light]=finishOf(i),keys=Array.from({length:12},(_,k)=>'<rect x="'+(11+k*8.2)+'" y="38" width="7.5" height="19" rx="1" fill="#efe6d0"/>').join('')+
    [0,1,3,4,5,7,8,10].map(k=>'<rect x="'+(16.6+k*8.2)+'" y="38" width="4.8" height="11.5" rx=".8" fill="#17130f"/>').join('');
  const knobs=[0,1,2,3].map(k=>'<g transform="translate('+(62+k*12.4)+' 21) rotate('+(-60+k*47)+')"><circle r="4.9" fill="#120f0c"/><circle r="3.6" fill="#d9d0bb"/><path d="M0-1V-4.6" stroke="#fff6dc" stroke-width="1.5"/></g>').join('');
  return '<svg viewBox="0 0 120 64" aria-hidden="true" class="machine"><rect x="1" y="7" width="118" height="54" rx="4" fill="#0a0806"/>'+
    '<rect x="8" y="8" width="104" height="51" fill="'+metal+'"/><path d="M8 8H112V11H8Z" fill="#fff" opacity=".35"/><path d="M8 11H112V20Q60 30 8 22Z" fill="#fff" opacity=".1"/>'+
    '<rect x="14" y="14" width="35" height="15" rx="2" fill="#0b1c19"/><path d="M17 22q4-9 8 0t8 0 8 0 5-3" fill="none" stroke="'+light+'" stroke-width="1.9"/>'+knobs+
    '<rect x="9" y="35.500" width="102" height="23" fill="#0f0c0a"/>'+keys+
    '<path d="M2 9q0-2 2-2h5v53H4q-2 0-2-2ZM118 9q0-2-2-2h-5v53h5q2 0 2-2Z" fill="#7a4526"/><path d="M4 9V58M116 9V58" stroke="#a9693f" stroke-width="1"/></svg>';
}
const users=id=>patterns.filter(p=>p.synth===id);
// Point the knobs at the open pattern's instrument.
function plugIn(){
  inst=instruments.find(i=>i.id===currentPattern().synth)||instruments[0];currentPattern().synth=inst.id;settings=inst.settings;
  syncSoundPanel();showInstrument();
}
function showInstrument(){
  const [metal,light]=finishOf(inst);
  $('studio').style.setProperty('--inst-metal',metal);$('studio').style.setProperty('--inst-light',light);
  $('studio').dataset.kind=inst.type;$('instModel').textContent=KINDS[inst.type].model;refreshSwitch();
  $('morePicture').innerHTML=machine(inst);$('moreName').textContent=inst.name;
  if(document.activeElement!==$('instName'))$('instName').value=inst.name;
  lab.follow(inst.id);
}
function refreshInstrument(){plugIn();mixDrums();updateAudio();if(sourceMode==='song')renderSong();persist();}
function assignInstrument(p,id){
  if(p.synth===id)return;
  remember();p.synth=id;refreshInstrument();status(p.name+' now plays '+instruments.find(i=>i.id===id).name+'.');
}
function newInstrument(p,copy,type){
  if(instruments.length>=M.MAX_INSTRUMENTS){status('The drawer holds '+M.MAX_INSTRUMENTS+' instruments. Remove one no pattern uses.');return;}
  remember();
  const from=instruments.find(i=>i.id===p.synth),taken=new Set(instruments.map(i=>i.name));if(copy)type=from.type;
  const kind=KINDS[type];let n=1;while(taken.has(kind.name+' '+n))n++;
  let finish=0;while(instruments.some(i=>i.type===type&&i.finish%FINISHES.length===finish))finish++;
  const made={id:crypto.randomUUID(),type,name:kind.name+' '+n,finish,wave:from.wave,settings:{...from.settings}};
  let sound=null;
  if(!copy){
    // Start on a factory sound nobody is using, so you can hear that it is a different synth.
    sound=kind.sounds.find(x=>!instruments.some(i=>i.type===type&&wears(i,x)))||kind.sounds[0];
    made.wave=sound[1];made.settings={...kind.base,volume:from.settings.volume,swing:from.settings.swing};
    for(const k of kind.keys)made.settings[k]=sound[2][k]??kind.base[k];
  }
  instruments.push(made);lab.addSynth(made.id);p.synth=made.id;refreshInstrument();
  status(p.name+' now plays '+made.name+(sound?', starting on '+sound[0]+'.':', a copy of '+from.name+'.'));
}
function removeInstrument(id){
  if(users(id).length||instruments.length===1)return;
  remember();const gone=instruments.find(i=>i.id===id);lab.removeSynth(id);instruments=instruments.filter(i=>i.id!==id);refreshInstrument();status(gone.name+' removed. Undo brings it back.');
}
const drawer=$('instDrawer');let drawerFrom=null,drawerFor=null;
function closeDrawer(focus){
  if(drawer.hidden)return;drawer.hidden=true;drawerFrom?.setAttribute('aria-expanded','false');
  if(focus)(drawerFrom?.isConnected?drawerFrom:$('arrRows').querySelector('[data-id="'+drawerFor+'"] .arr-inst'))?.focus({preventScroll:true});
}
function openDrawer(from,p){
  if(!drawer.hidden&&drawerFrom===from){closeDrawer();return;}
  closeDrawer();drawerFrom=from;drawerFor=p.id;fillDrawer();drawer.hidden=false;from.setAttribute('aria-expanded','true');
  const at=from.getBoundingClientRect(),w=drawer.offsetWidth,h=drawer.offsetHeight,room=innerHeight-10;
  drawer.style.left=Math.max(10,Math.min(innerWidth-w-10,at.right-w))+'px';
  drawer.style.top=Math.max(10,at.bottom+8+h<room?at.bottom+8:Math.min(at.top,room-h))+'px';
  drawer.querySelector('[aria-pressed=true]').focus({preventScroll:true});
}
function fillDrawer(){
  const p=patterns.find(p=>p.id===drawerFor),full=instruments.length>=M.MAX_INSTRUMENTS;
  $('drawerTitle').textContent='What plays '+p.name+'?';
  $('drawerCards').replaceChildren(...instruments.map(i=>{
    const card=document.createElement('div'),pick=document.createElement('button'),name=document.createElement('strong'),use=document.createElement('small'),n=users(i.id).length;
    card.className='inst-card';card.style.setProperty('--inst-light',finishOf(i)[1]);
    pick.type='button';pick.innerHTML=machine(i);name.textContent=i.name;use.textContent=n?n+(n===1?' pattern':' patterns'):'Not in use';
    pick.append(name,use);pick.setAttribute('aria-pressed',String(p.synth===i.id));
    pick.onclick=()=>{assignInstrument(p,i.id);closeDrawer(true);};card.append(pick);
    if(!n&&instruments.length>1){
      const bin=document.createElement('button');bin.type='button';bin.className='inst-bin';bin.textContent='×';bin.title='Remove '+i.name;bin.setAttribute('aria-label','Remove '+i.name);
      bin.onclick=()=>{removeInstrument(i.id);fillDrawer();drawer.querySelector('[aria-pressed=true]').focus({preventScroll:true});};card.append(bin);
    }
    return card;
  }));
  $('drawerOrbit').disabled=$('drawerNew').disabled=$('drawerChoir').disabled=$('drawerBass').disabled=$('drawerStrings').disabled=$('drawerCopy').disabled=full;$('drawerCopy').textContent='Copy '+instruments.find(i=>i.id===p.synth).name;
  $('drawerNote').textContent=full?'The drawer is full. Remove an instrument no pattern uses to make room.':'Patterns that share an instrument share its knobs.';
}
for(const [id,copy,type] of [['drawerOrbit',false,'orbit'],['drawerNew',false,'studio'],['drawerChoir',false,'seance'],['drawerBass',false,'undertow'],['drawerStrings',false,'rumple'],['drawerCopy',true]])$(id).onclick=()=>{const p=patterns.find(p=>p.id===drawerFor);newInstrument(p,copy,type);closeDrawer(true);};
$('instMenu').onclick=()=>openDrawer($('instMenu'),currentPattern());
addEventListener('pointerdown',e=>{if(!drawer.hidden&&!drawer.contains(e.target)&&!drawerFrom?.contains(e.target))closeDrawer();},true);
addEventListener('resize',()=>closeDrawer());
addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();e.stopImmediatePropagation();closeDrawer(true);}},true);
let naming=false;
$('instName').onfocus=()=>{naming=false;$('instName').select();};
$('instName').oninput=()=>{const v=$('instName').value.trim();if(!v)return;if(!naming){remember();naming=true;}inst.name=v;$('moreName').textContent=v;persist();};
$('instName').onblur=()=>{$('instName').value=inst.name;};
$('instName').onkeydown=e=>{if(e.key==='Enter')e.target.blur();e.stopPropagation();if(e.key==='Escape'){e.preventDefault();e.target.blur();}};
patchSelect.onchange=()=>recallSound(+patchSelect.value);
function stepPatch(d){
  const i=patchSelect.value==='custom'?(d===1?-1:0):+patchSelect.value;
  const n=KINDS[inst.type].sounds.length;recallSound((i+d+n)%n);
}
$('prevPatch').onclick=()=>stepPatch(-1);$('nextPatch').onclick=()=>stepPatch(1);
const waveformNames={sine:'Sine',triangle:'Triangle',sawtooth:'Sawtooth',square:'Square'};
const waveGlyphs=voiceChoices.map(([value,,path])=>[value,waveformNames[value],path]);
const selectors=[
  ['voices','wave',voiceChoices],['oscBKeys','waveB',waveGlyphs],
  ['lfoKeys','lfoShape',waveGlyphs],
  ['filterKeys','filterMode',[['lowpass','Low pass'],['bandpass','Band pass'],['highpass','High pass']]]
];
function renderVoices(){
  for(const [id,key] of selectors){
    const current=key==='wave'?inst.wave:settings[key];
    for(const b of $(id).children){
      const on=b.dataset.wave===current;
      b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;
    }
  }
  refreshPatch();
}
for(const [id,key,choices] of selectors){
  const bank=$(id);
  for(const [value,name,path] of choices){
    const b=document.createElement('button');b.type='button';b.dataset.wave=value;b.setAttribute('role','radio');
    if(path)b.innerHTML='<svg viewBox="0 0 46 32" aria-hidden="true"><path d="'+path+'"/></svg>';
    if(key==='wave'||!path)b.append(name);
    else b.setAttribute('aria-label',(key==='waveB'?'Oscillator B ':'LFO ')+name);
    b.title=key==='wave'?name+' · '+waveformNames[value]:key==='waveB'?name+' · Select to bring in B':name;
    b.onclick=()=>{
      const current=key==='wave'?inst.wave:settings[key];
      if(current===value&&(key!=='waveB'||settings.blend))return;
      remember();
      if(key==='wave')inst.wave=value;
      else{settings[key]=value;if(key==='waveB')enableLayer();}
      renderVoices();updateAudio();persist();
    };
    bank.append(b);
  }
  bank.onkeydown=e=>{
    const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;
    e.preventDefault();const all=[...bank.children],i=all.findIndex(b=>b.tabIndex===0);
    const b=all[(i+d+all.length)%all.length];b.click();b.focus();
  };
}

for(const [id,label,min,max,increment,value,group,format,hint] of [...definitions,...seanceKnobs,...underKnobs,...rumpleKnobs]){
  const wrap=document.createElement('label');wrap.className='control';wrap.htmlFor=id;
  const name=document.createElement('span');name.textContent=label;
  const output=document.createElement('output');output.id=`${id}Value`;output.htmlFor=id;output.value=format(value);
  const slider=document.createElement('input');slider.setAttribute('aria-label',label);Object.assign(slider,{id,type:'range',min,max,step:increment,value});
  let dragging=false,changed=false;
  slider.addEventListener('pointerdown',()=>{dragging=true;changed=false;});
  for(const ev of ['pointerup','pointercancel','lostpointercapture','blur'])slider.addEventListener(ev,()=>{dragging=false;});
  slider.addEventListener('input',()=>{
    const next=Number(slider.value);
    if(settings[id]===next)return;
    if(!dragging||!changed)remember();
    if(dragging)changed=true;
    settings[id]=next;output.value=format(next);
    if(M.SHARED.includes(id))for(const i of instruments)i.settings[id]=next;
    if(group==='mix')mixDrums();
    else{
      if(group==='layer'&&['interval','fine'].includes(id)&&!settings.blend)enableLayer();
      refreshPatch();updateAudio();
    }
    persist();
  });
  if(group==='mix'){
    const label=document.createElement('label');label.htmlFor=id;label.textContent='Synth mix';
    $('mixControls').append(label,slider,output);
    slider.title=hint;slider.ondblclick=()=>{slider.value=value;slider.dispatchEvent(new Event('input'));};
    continue;
  }
  wrap.append(name,output,slider);wrap.title=(hint?hint+'. ':'')+'Drag up or down to adjust.';$(`${group}Controls`).append(wrap);
}
underKnobs.forEach(([id],i)=>{const k=$(id).closest('.control');k.style.setProperty('--c',i%7);k.style.setProperty('--r',i<7?60.9:82.6);});
rumpleKnobs.forEach(([id],i)=>{const k=$(id).closest('.control'),low=i>2;k.classList.toggle('bobbin',!low);k.style.setProperty('--x',low?6.25+(i-3)*12.5:9.375);k.style.setProperty('--y',low?80:[12.5,34.09,55.68][i]);});

// The instruments being played: each one a pattern uses, and the open pattern's.
const playedSynths=()=>instruments.filter(i=>i===inst||users(i.id).length);
// Give every instrument a pattern uses a rig, and unplug the rest, so spare ones cost nothing.
function syncRigs(){
  if(!ctx||!synthBus)return;
  const live=playedSynths();
  for(const [id,rig] of rigs)if(!live.some(i=>i.id===id)){rigs.delete(id);INSTRUMENTS[rig.inst.type].dispose(rig);}
  for(const i of live){
    let rig=rigs.get(i.id);
    if(rig)rig.inst=i;
    else{rig=INSTRUMENTS[i.type].build(i,strip('synth:'+i.id).gate);rig.inst=i;rigs.set(i.id,rig);INSTRUMENTS[i.type].update(rig,true);}
  }
  // The tape's "Synth path" joins the first instrument in use, as it always has.
  const first=rigs.get(live[0].id);
  if(rackFor!==first){rackIn.disconnect();rackIn.connect(first.join);rackFor=first;}
}

function releaseVoice(voice){
  if(voice.stopping)return;
  voice.stopping=true;voice.hush?.(ctx.currentTime);
  const gain=voice.amp.gain,t=ctx.currentTime;
  if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(t);
  else gain.cancelScheduledValues(t);
  gain.setTargetAtTime(0,t,.006);
  for(const {osc} of Object.values(voice.layers))osc.stop(Math.min(voice.end,t+.04));
}

function updateAudio(immediate=false){
  if(!ctx)return;
  syncRigs();for(const rig of rigs.values())INSTRUMENTS[rig.inst.type].update(rig,immediate);
  for(const voice of voices)INSTRUMENTS[voice.rig.inst.type].follow(voice);
  const t=ctx.currentTime,volume=master.gain;volume.cancelScheduledValues(t);
  if(immediate)volume.setValueAtTime(settings.volume*.7,t);else volume.setTargetAtTime(settings.volume*.7,t,.025);
}
// Plays a note on an instrument: the open pattern's, unless told which.
function note(row,time,gate,register=M.HIGH,velocity=100,who=inst){
  const rig=rigs.get(who.id),midi=M.pitch(row,register);
  const voice=INSTRUMENTS[who.type].play(rig,midi,time,gate,velocity);
  if(!silent('synth:'+who.id))window.GhostVeil?.note(midi,time,gate,velocity);
  return voice;
}

function toggleSynth(open){
  if(drumPanel||loopPanel||synthOpen===open)return;
  endPaint();finishFader();synthOpen=open;updateMode();
  const panel=$(open?({orbit:'orbitPanel',seance:'seancePanel',undertow:'undertowPanel',rumple:'rumplePanel'}[inst.type]||'moreSound'):sourceMode==='song'?'songPanel':'patternPanel');
  if(!reduced.matches)panel.animate([
    {transform:'perspective(980px) rotateX(10deg) translateY(-4px)',opacity:.35},
    {transform:'perspective(980px) rotateX(0deg) translateY(0)',opacity:1}
  ],{duration:240,easing:'ease-out'});
  // The instrument leans in toward you, and settles back when you leave it.
  if(!reduced.matches)$('screen').animate([{transform:open?'scale(.9)':'scale(1.05)',opacity:.4},{transform:'none',opacity:1}],{duration:300,easing:'cubic-bezier(.2,.8,.3,1)'});
  if(open&&Cabinet.seated!=='full')$('leaveSynth').focus({preventScroll:true});
  else if(open){}
  else $('more').focus({preventScroll:true});
  if($('studio').getBoundingClientRect().top<0)window.scrollTo(0,0);
}
$('more').onclick=()=>toggleSynth(!synthOpen);
$('leaveSynth').onclick=()=>toggleSynth(false);
$('auditionSynth').onclick=async()=>{
  if(playing||starting){status('Stop playback to audition one note.');return;}
  if(silent('synth:'+inst.id)){status(silent('synth:'+inst.id));return;}
  if(settings.synthLevel===0){status('Turn up Synth mix to audition.');return;}
  hushPreview();
  const token=previewToken,r=keyAtSelection()?chosen.r:M.topRow(octave)+ROWS-1;
  try{
    await ensureAudio();
    if(token!==previewToken||playing||starting||!synthOpen)return;
    previewVoice=note(r,ctx.currentTime+.01,.85,M.HIGH,100);
  }catch(e){status(e.message);}
};
