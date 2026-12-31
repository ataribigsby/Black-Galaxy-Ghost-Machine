'use strict';
// INSTRUMENTS: the table of kinds, the sound panel and its knobs, the nameplate and the drawer.
// What a new instrument of each kind is made of.
// name: what the menu calls it, and a new one's name before the number. is: what it does, in a word or two.
const KINDS={
  memory:MemoryMachine.kind,
  orbit:{model:'Soultron',name:'Soultron',is:'The main synth',sounds:orbitSounds,keys:orbitKeys,base:orbitDefaults},
  fun:{model:'The Fun Machine',name:'Fun Machine',is:'Electric piano',sounds:funSounds,keys:[...funKnobs.map(d=>d[0]),'delay','reverb'],base:funDefaults},
  seance:{model:'The Séance Cabinet',name:'Séance Cabinet',is:'Ghost choir',sounds:seanceSounds,keys:[...seanceKnobs.map(d=>d[0]),'delay','reverb'],base:seanceDefaults},
  undertow:{model:'The Undertow',name:'The Undertow',is:'Bass',sounds:underSounds,keys:[...underKnobs.map(d=>d[0]),'delay','reverb'],base:underDefaults},
  rumple:{model:'Rumplestiltsong',name:'Rumplestiltsong',is:'Cello and viola',sounds:rumpleSounds,keys:[...rumpleKnobs.map(d=>d[0]),'delay','reverb'],base:rumpleDefaults},
  studio:{model:'Walter Whitekeys',name:'Walter Whitekeys',is:'The original synth',sounds,keys:patchKeys,base:defaults}
};
const wears=(i,[,w,v])=>i.wave===w&&KINDS[i.type].keys.every(k=>i.settings[k]===(v[k]??KINDS[i.type].base[k]));

const INSTRUMENTS={memory:MemoryMachine.engine,orbit:{name:'Soultron',build:buildOrbit,update:updateOrbit,play:playOrbit,follow:followOrbit,dispose:disposeOrbit},
  fun:{name:'Fun Machine',build:buildFun,update:updateFun,play:playFun,follow:followFun,dispose:disposeFun},
  rumple:{name:'Rumplestiltsong',build:buildRumple,update:updateRumple,play:playRumple,follow:followRumple,dispose:disposeRumple},
  undertow:{name:'The Undertow',build:buildUndertow,update:updateUndertow,play:playUndertow,follow:followUndertow,dispose:disposeUndertow},
  studio:{name:'Walter Whitekeys',build:buildStudio,update:updateStudio,play:playStudio,follow:updateLayers,dispose:disposeStudio},
  seance:{name:'Séance Cabinet',build:buildSeance,update:updateSeance,play:playSeance,follow:followSeance,dispose:disposeSeance}};

const patchSelect=$('patchSelect');

const customSound=new Option('Custom','custom');customSound.disabled=true;
let listed='';
const bassPreset=new WeakMap();
function listSounds(){
  if(listed===inst.type)return;listed=inst.type;
  const kind=inst.type==='undertow'?'Bass':'Synth',short=kind.toLowerCase();
  $('patchWindow').setAttribute('aria-label',kind+' presets');
  patchSelect.setAttribute('aria-label',kind+' preset');patchSelect.title='Choose a '+short+' preset';
  for(const [id,direction] of [['prevPatch','Previous'],['nextPatch','Next']]){
    $(id).title=direction+' '+short+' preset';$(id).setAttribute('aria-label',$(id).title);
  }
  $('mixControls').querySelector('label').textContent=kind+' mix';
  $('synthLevel').setAttribute('aria-label',kind+' mix');$('synthLevel').title='Set the '+short+' level independently of the drums';
  patchSelect.replaceChildren();
  let bank=patchSelect;
  KINDS[inst.type].sounds.forEach(([name,,,group],i)=>{
    if(inst.type==='undertow'&&bank.label!==group){
      bank=document.createElement('optgroup');bank.label=group;patchSelect.append(bank);
    }
    bank.append(new Option(stepNumber(i+1)+'  '+name,i));
  });
  patchSelect.append(customSound);
}

function refreshPatch(){
  listSounds();const index=KINDS[inst.type].sounds.findIndex(x=>wears(inst,x));
  patchSelect.value=index<0?'custom':String(index);
  if(inst.type==='undertow'){
    if(index>=0)bassPreset.set(inst,index);
    $('uwVoice').textContent=bassStrings[inst.wave].name;
  }
  showFun();MemoryMachine.refresh();
  $('layerPanel').classList.toggle('active',settings.blend>0||settings.sub>0);
  $('motionPanel').classList.toggle('active',!!(settings.vibrato||settings.sweep||settings.tremolo));
  drawEnvelope();
}

function syncSoundPanel(){
  [...definitions,...seanceKnobs,...underKnobs,...rumpleKnobs,...funKnobs,...MemoryMachine.knobs].forEach(([id,,,,,initial,,format])=>{const v=settings[id]??initial;$(id).value=v;$(id+'Value').value=format(v);});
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

const users=id=>patterns.filter(p=>p.synth===id);
// Point the knobs at the open pattern's instrument.
function plugIn(){
  inst=instruments.find(i=>i.id===currentPattern().synth)||instruments[0];currentPattern().synth=inst.id;settings=inst.settings;
  syncSoundPanel();showInstrument();
}
function showInstrument(){
  const [metal,light]=finishOf(inst);
  $('studio').style.setProperty('--inst-metal',metal);$('studio').style.setProperty('--inst-light',light);
  $('studio').dataset.kind=inst.type;$('instModel').textContent=coolNamed(inst)?'':KINDS[inst.type].model;refreshSwitch();
  $('morePicture').innerHTML=machine(inst);$('moreName').textContent=inst.name;
  if(document.activeElement!==$('instName'))$('instName').value=inst.name;
  lab.follow(inst.id);
}
function refreshInstrument(){plugIn();mixDrums();updateAudio();if(screenMode==='song')renderSong();persist();}
function assignInstrument(p,id){
  if(p.synth===id)return;
  remember();p.synth=id;refreshInstrument();status(p.name+' now plays '+instruments.find(i=>i.id===id).name+'.');
}
// The finish a new instrument of this kind gets: the first one no other of its kind is wearing.
function freshFinish(type){let f=0;while(instruments.some(i=>i.type===type&&i.finish%FINISHES.length===f))f++;return f;}
// Whether an instrument's own name already says which kind it is, as "Soultron 2" does and "Lead" does not.
const coolNamed=i=>i.name.startsWith(KINDS[i.type].name);
function newInstrument(p,copy,type,assign=true){
  if(instruments.length>=M.MAX_INSTRUMENTS){status('The drawer holds '+M.MAX_INSTRUMENTS+' instruments. Remove one no pattern uses.');return;}
  remember();
  const from=instruments.find(i=>i.id===p.synth),taken=new Set(instruments.map(i=>i.name));if(copy)type=from.type;
  const kind=KINDS[type];let n=1;while(taken.has(kind.name+' '+n))n++;
  const finish=freshFinish(type);
  const made={id:crypto.randomUUID(),type,name:kind.name+' '+n,finish,wave:from.wave,settings:{...from.settings}};
  let sound=null;
  if(!copy){
    // Start on a factory sound nobody is using, so you can hear that it is a different synth.
    sound=kind.sounds.find(x=>!instruments.some(i=>i.type===type&&wears(i,x)))||kind.sounds[0];
    made.wave=sound[1];made.settings={...kind.base,volume:from.settings.volume,swing:from.settings.swing};
    for(const k of kind.keys)made.settings[k]=sound[2][k]??kind.base[k];
  }
  instruments.push(made);lab.addSynth(made.id);if(assign)p.synth=made.id;refreshInstrument();
  if(!assign)return made;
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
  closeDrawer();drawerFrom=from;drawerFor=p.id;fillDrawer();drawer.hidden=false;drawer.scrollTop=0;from.setAttribute('aria-expanded','true');
  const at=from.getBoundingClientRect(),w=drawer.offsetWidth,h=drawer.offsetHeight,room=innerHeight-10;
  drawer.style.left=Math.max(10,Math.min(innerWidth-w-10,at.right-w))+'px';
  drawer.style.top=Math.max(10,at.bottom+8+h<room?at.bottom+8:Math.min(at.top,room-h))+'px';
  drawer.querySelector('[aria-pressed=true]').focus({preventScroll:true});
}
function fillDrawer(){
  const p=patterns.find(p=>p.id===drawerFor),full=instruments.length>=M.MAX_INSTRUMENTS;
  $('drawerTitle').textContent='What plays '+p.name+'?';
  const current=instruments.find(i=>i.id===p.synth);
  // One card: a picture, a big name and a small line under it.
  const face=(b,i,title,line)=>{
    const name=document.createElement('strong'),use=document.createElement('small');
    b.type='button';b.innerHTML=machine(i);name.textContent=title;use.textContent=line;b.append(name,use);b.style.setProperty('--inst-light',finishOf(i)[1]);return b;
  };
  $('drawerCards').replaceChildren(...instruments.map(i=>{
    const card=document.createElement('div'),n=users(i.id).length,use=n?n+(n===1?' pattern':' patterns'):'Not in use',own=coolNamed(i);
    // Lead with the instrument's cool name. A name the player gave it goes on the line below.
    const pick=face(document.createElement('button'),i,own?i.name:KINDS[i.type].name,own?use:i.name+' · '+use);
    card.className='inst-card';pick.setAttribute('aria-pressed',String(p.synth===i.id));
    pick.onclick=()=>{assignInstrument(p,i.id);closeDrawer(true);};card.append(pick);
    if(!n&&instruments.length>1){
      const bin=document.createElement('button');bin.type='button';bin.className='inst-bin';bin.textContent='×';bin.title='Remove '+i.name;bin.setAttribute('aria-label','Remove '+i.name);
      bin.onclick=()=>{removeInstrument(i.id);fillDrawer();drawer.querySelector('[aria-pressed=true]').focus({preventScroll:true});};card.append(bin);
    }
    return card;
  }));
  // Then one card for each kind there is, and one to copy what plays now. A new kind in KINDS appears by itself.
  const adds=(b,label,copy,type)=>{b.className='inst-add';b.dataset.add=copy?'copy':type;b.setAttribute('aria-label',label);b.disabled=full;b.onclick=()=>{newInstrument(p,copy,type);closeDrawer(true);};return b;};
  $('drawerKinds').replaceChildren(...Object.entries(KINDS).filter(([,kind])=>!kind.drawerOnly).map(([type,kind])=>
    adds(face(document.createElement('button'),{type,finish:freshFinish(type)},kind.name,kind.is),'Add '+kind.name+', '+kind.is,false,type)),
    adds(face(document.createElement('button'),current,'Make a copy','Of '+current.name),'Copy '+current.name,true));
  $('drawerNote').textContent=full?'The drawer is full. Remove an instrument no pattern uses to make room.':'Patterns that share an instrument share its knobs.';
}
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
  const i=patchSelect.value==='custom'?(bassPreset.get(inst)??(d===1?-1:0)):+patchSelect.value;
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

for(const [id,label,min,max,increment,value,group,format,hint] of [...definitions,...seanceKnobs,...underKnobs,...rumpleKnobs,...funKnobs,...MemoryMachine.knobs]){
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
for(const [id,label,,,,,,,hint] of underKnobs){
  const input=$(id),wrap=input.parentElement;
  if(id==='uwFloor'||id==='uwTone'){
    wrap.classList.add('throttle');input.dataset.throttle='1';
    input.setAttribute('aria-orientation','vertical');
  }else if(id==='uwPick'||id==='uwMute'){
    wrap.classList.add('toggle');input.dataset.knob='switch';input.hidden=true;
    const key=document.createElement('button');
    key.type='button';key.className='uwSwitch';key.setAttribute('role','switch');
    key.setAttribute('aria-label',label);key.setAttribute('aria-description',hint);
    key.onclick=e=>{e.preventDefault();input.value=+input.value?0:1;input.dispatchEvent(new Event('input',{bubbles:true}));};
    wrap.removeAttribute('for');wrap.prepend(key);wrap.title=hint+'. Click to switch.';
  }
  const help=()=>{$('uwHint').textContent=hint;};
  const clear=()=>{$('uwHint').textContent='';};
  wrap.addEventListener('pointerenter',help);wrap.addEventListener('pointerleave',clear);
  wrap.addEventListener('focusin',help);wrap.addEventListener('focusout',clear);
}
rumpleKnobs.forEach(([id],i)=>{const k=$(id).closest('.control'),low=i>2;k.classList.toggle('bobbin',!low);k.style.setProperty('--x',low?6.25+(i-3)*12.5:9.375);k.style.setProperty('--y',low?80:[12.5,34.09,55.68][i]);});

furnishFun();

// The instruments being played: each one a pattern uses, and the open pattern's.
const playedSynths=()=>instruments.filter(i=>i===inst||users(i.id).length);
// Give every instrument a pattern uses a rig, and unplug the rest, so spare ones cost nothing.
function syncRigs(){
  if(!ctx||!synthBus)return;
  const live=playedSynths();
  // Then a second copy for each pattern with a volume line in the song, played through that pattern's own fader.
  // One no longer needed waits for Stop, so its last notes can ring out.
  const wanted=new Map(live.map(i=>[i.id,{i}]));
  for(const id of riddenIds()){
    const p=patterns.find(p=>p.id===id),i=p&&live.find(i=>i.id===p.synth);songFader(id);
    if(i&&(M.count(p.grid)||p.arp?.on))wanted.set(twinKey(i.id,id),{i,ride:id});
  }
  for(const [id,rig] of rigs)if(!wanted.has(id)&&!(playing&&rig.fade&&live.includes(rig.inst))){rigs.delete(id);INSTRUMENTS[rig.inst.type].dispose(rig);if(rig.fade)setTimeout(()=>{songFaders.get(rig.ride)?.source.disconnect(rig.fade.gain);rig.fade.disconnect();},300);}
  for(const [id,{i,ride}] of wanted){
    let rig=rigs.get(id);
    if(rig)rig.inst=i;
    else{
      const out=strip('synth:'+i.id).gate,fade=ride&&riddenGain(ride);fade?.connect(out);
      rig=INSTRUMENTS[i.type].build(i,fade||out);rig.inst=i;if(fade)Object.assign(rig,{fade,ride});rigs.set(id,rig);INSTRUMENTS[i.type].update(rig,true);}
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
// ride names the pattern whose volume line it follows in the song, if it has one.
function note(row,time,gate,register=M.HIGH,velocity=100,who=inst,ride){
  if(ride!==undefined&&!rigs.has(twinKey(who.id,ride)))syncRigs();
  const rig=ride!==undefined&&rigs.get(twinKey(who.id,ride))||rigs.get(who.id),midi=M.pitch(row,register);
  window.HellTrack.clock({t:time,note:true},'synth:'+who.id);
  const voice=INSTRUMENTS[who.type].play(rig,midi,time,gate,velocity);
  velocity*=Math.min(1,rideLevel(ride));
  if(!silent('synth:'+who.id)&&velocity>=1)window.GhostVeil?.note(midi,time,gate,velocity);
  return voice;
}

function toggleSynth(open){
  if(drumPanel||loopPanel||synthOpen===open)return;
  endPaint();finishFader();synthOpen=open;updateMode();
  const panel=$(open?({memory:'memoryPanel',orbit:'orbitPanel',fun:'funPanel',seance:'seancePanel',undertow:'undertowPanel',rumple:'rumplePanel'}[inst.type]||'moreSound'):screenMode==='song'?'songPanel':'patternPanel');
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
  if(settings.synthLevel===0){status('Turn up '+$('mixControls').querySelector('label').textContent+' to audition.');return;}
  hushPreview();
  const token=previewToken,r=keyAtSelection()?chosen.r:M.topRow(octave)+ROWS-1;
  try{
    await ensureAudio();
    if(token!==previewToken||playing||starting||!synthOpen)return;
    previewVoice=note(r,ctx.currentTime+.01,.85,M.HIGH,100);
  }catch(e){status(e.message);}
};
