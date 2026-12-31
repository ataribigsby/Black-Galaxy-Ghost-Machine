'use strict';
// A print travels with its slot. Only the living layers are captured, before
// master effects. Existing loop rows remain independent in the arrangement.
(()=>{
 const L=window.GhostLabModel,desk=$('printDesk'),dest=$('printSlot'),library=$('printSource'),
  submit=$('printGo'),msg=$('printMessage'),progress=$('printProgress'),name=$('printName');
 let revive=false,busy=false,job=null,raf=0,lastPrint=-1;
 const hasNotes=p=>M.count(p.grid)>0,hasDrums=p=>M.count(p.hits)>0;
 const inputs=p=>[...(hasNotes(p)?['synth:'+p.synth]:[]),...(hasDrums(p)?['drums']:[])];
 const free=r=>!loopKit[r]&&!patterns.some(p=>Object.keys(p.loops[r]).length);
 const seconds=p=>p.bars*240/bpm;
 const printed=(p,row)=>p&&p.bars&&M.loopFull(p,row)&&!hasNotes(p)&&!hasDrums(p);
 const sourceSlot=()=>loopKit[+library.value];
 const inUse=()=>capture||deckBusy||kitBusy||loopBusy||starting;
 function message(text){msg.textContent=text}
 function describe(){
  submit.disabled=false;message('');$('printInfo').textContent='';
  if(revive&&!library.length){
   $('printHelp').textContent='Print a pattern with synth notes or drums to add its source to this library.';
   submit.disabled=true;return;
  }
  try{
   const patch=revive?validatePatch(M.clone(sourceSlot().origin.patch)):snapshot();
   const p=patch.patterns.find(x=>x.id===patch.selectedId),instrument=patch.instruments.find(i=>i.id===p.synth);
   const channels=inputs(p),effects=patch.lab.modules.filter(m=>channels.some(id=>L.reaches(patch.lab.connections,id,m.id)));
   const summary=[hasNotes(p)&&instrument.name,hasDrums(p)&&'Drums'].filter(Boolean).join(' + ');
   $('printInfo').textContent=p.name+' · '+p.bars+(p.bars===1?' bar':' bars')+' · '+patch.bpm+' BPM\n'+
    (summary||'No live parts')+(patch.lab.bypass?' · FX bypassed':effects.length?' → '+effects.map(m=>L.label(m.id)).join(' + '):'');
   if(revive){
    const target=patterns.find(x=>x.id===p.id);
    const replace=printed(target,+library.value)&&target.bars===p.bars;
    $('printHelp').textContent=(replace?'Restore the live parts in “'+target.name+'” and switch off this loop there.':'Make a new editable pattern. The arrangement stays as it is.')+
      ' The audio stays in its slot. Restoring shared sounds and channel effects can change other patterns. Tempo stays at '+bpm+' BPM.';
    if(!replace&&patterns.length>=M.MAX_PATTERNS)throw Error('Free a pattern before restoring this source.');
   }else{
    $('printHelp').textContent='Print one pass with channel effects. This pattern takes the loop’s name and keeps the recording in place of its live parts, ready to place in Song. '+
     (patterns.length<M.MAX_PATTERNS?'A new pattern opens with the loop playing under it, for your next part.':'The pattern bank is full. This print will stay open.');
    if(!channels.length)throw Error('Add synth notes or drum hits first.');
    if(!dest.length)throw Error('No empty, unassigned slot is available.');
    if(seconds(p)>60)throw Error('Shorten the pattern to 60 seconds or less for a loop.');
    for(const ch of channels){
     if(silent(ch))throw Error(silent(ch));
     if(!patch.lab.bypass&&!L.reaches(patch.lab.connections,ch,'master'))throw Error('Connect '+L.label(ch)+' to Master before printing.');
    }
    if(silent('loops')||!mixer.loopLevel)message('Your Loops channel is muted or turned down. Raise it to hear the print.');
    else if(!patch.lab.bypass&&L.trace(patch.lab.connections,'loops')?.length)message('Effects on the Loops channel will also color this print on playback.');
   }
  }catch(e){submit.disabled=true;message(e.message)}
 }
 function open(restore){
  if(inUse()){status('Finish recording or loading sounds first.');return}
  revive=restore;library.replaceChildren();dest.replaceChildren();
  loopKit.forEach((s,r)=>{
   if(s?.origin?.patch)library.add(new Option(loopPlace(r)+' · '+loopLabel(r),r));
   if(free(r))dest.add(new Option(loopPlace(r),r));
  });
  const shown=loopKit[activeLoop]?.origin?activeLoop:lastPrint;
  if(loopKit[shown]?.origin)library.value=shown;
  const preferred=Array.from(dest.options).find(opt=>loopPage(+opt.value)===loopPage());
  if(preferred)dest.value=preferred.value;
  name.value=currentPattern().name;
  $('printInputs').hidden=restore;$('printShelf').hidden=!restore;
  $('printTitle').textContent=submit.textContent=restore?'Resurrect':'Print to Loop';
  describe();desk.showModal();if(!restore)name.select();
 }
 function lock(on){
  busy=on;submit.hidden=on;$('printOptions').hidden=on;
  $('printCancel').disabled=$('printClose').disabled=on;
  progress.hidden=!on||revive;progress.value=0;
  cancelAnimationFrame(raf);
 }
 function finish(error){
  if(job){if(error)sourceMode=job.previous;job=null;syncConsole();showPlays()}
  lock(false);
  if(error)message(error);else desk.close();
 }
 function cancel(){
  if(busy){
   if(!job||capture?.print!==job)return;
   cancelTake();stop();
  }
  desk.close();
 }
 function monitor(){
  if(!job)return;
  if(capture?.print===job&&capture.start){
   progress.value=Math.max(0,(ctx.currentTime-capture.start/ctx.sampleRate)/job.duration);
   $('printCancel').disabled=$('printClose').disabled=false;
   if(progress.value>=1&&ctx.currentTime-capture.start/ctx.sampleRate>job.duration+2){
    cancelTake();stop();message('Recording stopped responding. No changes made.');return;
   }
  }
  raf=requestAnimationFrame(monitor);
 }
 function archive(){
  const patch=snapshot(),p=patch.patterns.find(x=>x.id===patch.selectedId);
  // Keep a normalized, self-contained source without the arrangement or
  // other loops. This also prevents recursive copies when printing again.
  p.loops=M.emptyLoops();delete p.under;patch.patterns=[p];patch.song=[];
  const samples=kit.map((s,r)=>s&&Object.keys(p.hits[r]).length?{name:s.name,audio:encode(s.bytes)}:null);
  return {patch,samples};
 }
 // Keep the old pattern ID for Song and Resurrect. Put the empty writing
 // space in the same undo transaction as the print, never in the arrangement.
 function nextStage(patch,p){
  if(patch.patterns.length>=M.MAX_PATTERNS)return false;
  let n=patch.patterns.length+1;
  while(patch.patterns.some(other=>other.name==='Pattern '+n))n++;
  const id=crypto.randomUUID();
  // Everything heard under the take plays on, so the next part is written on
  // top of it. `under` remembers which squares were carried over (see lift).
  const loops=M.clone(p.loops),under={};
  loops.forEach((row,r)=>{if(Object.keys(row).length)under[r]={...row}});
  patch.patterns.push({id,name:'Pattern '+n,synth:p.synth,octave:p.octave,bars:p.bars,page:0,
   grid:M.emptyGrid(),hits:M.emptyHits(),loops,under});
  patch.selectedId=id;
  patch.mode=patch.screenMode=patch.sourceMode='pattern';
  return true;
 }
 // Loops carried in from the last take were only there to write against. Take
 // them out of the printed pattern, so its row in Song is this part alone.
 // Squares the player has changed stay, and so does a pattern already placed
 // in the song: printing must never change how the arrangement sounds.
 function lift(p,song){
  if(!song.some(b=>b.id===p.id))for(const r in p.under||{}){
   if(p.loops[r]&&JSON.stringify(p.loops[r])===JSON.stringify(p.under[r]))p.loops[r]={};
  }
  delete p.under;
 }
 function freeze(buffer,row,origin,title){
  if(!free(row)||currentPattern().id!==origin.patch.selectedId)throw Error('The destination or pattern changed. Try again.');
  if(Math.abs(buffer.duration-job.duration)>.006)throw Error('The pass ended out of time. Your live pattern is unchanged.');
  let peak=0;
  for(let c=0;c<2;c++){const data=buffer.getChannelData(c);for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]))}
  if(!Number.isFinite(peak)||peak<.000001)throw Error('No usable audio reached Master. Check the channel routing and levels.');
  // Offset the loop bus level as far as the WAV headroom allows. Fade
  // the last two milliseconds so a held note cannot click on the seam.
  const scale=Math.min(mixer.loopLevel?1/mixer.loopLevel:1,.99/peak);
  const fade=Math.ceil(buffer.sampleRate*.002);
  for(let c=0;c<2;c++){const data=buffer.getChannelData(c);for(let i=0;i<data.length;i++)data[i]*=scale;
   for(let i=0;i<fade;i++)data[data.length-1-i]*=i/fade;
  }
  const patch=snapshot(),p=patch.patterns.find(x=>x.id===patch.selectedId);
  patch.sourceMode=job.previous;
  const slot={name:title+'.wav',key:crypto.randomUUID(),buffer,bytes:waveFile(buffer),a:0,b:buffer.duration,
   beats:p.bars*4,fit:'keep',tune:0,reverse:false,pan:0,level:1,origin};
  const sources=inputs(p),panel=drumPanel||!hasNotes(p)?'drums':'synth';
  p.grid=M.emptyGrid();p.hits=M.emptyHits();if(p.arp)p.arp.on=false;
  for(let i=0;i<p.bars;i++)p.loops[row][i]=1;
  // Disconnect only branches with no other live parts. The Lab disposes of
  // unused DSP units, keeping shared effects and all master cables running.
  for(const id of sources)if(!patch.patterns.some(other=>inputs(other).includes(id)))patch.lab=L.runStraight(patch.lab,id);
  p.name=title;
  const fresh=nextStage(patch,p);lift(p,patch.song);const ready=validatePatch(patch);
  sourceMode=job.previous;remember();loopKit=loopKit.slice();loopKit[row]=slot;activeLoop=row;
  chosen=null;Arkadia.show(false);
  if(fresh&&lassoOn)$('lasso').click();
  applyPatch(ready);storeLoops();
  if(screenMode==='song')switchMode('pattern');
  // Move on to the next empty slot, ready for whatever comes next.
  lastPrint=row;
  for(let i=1;i<M.LOOPS;i++){const r=(row+i)%M.LOOPS;if(free(r)){activeLoop=r;break;}}
  flipPanel(fresh?panel:'loops');showRanges();refreshLoops();askFit(row);persist();
  finish();status('Printed “'+title+'” to '+loopPlace(row)+(fresh?'. It is in Song under that name, and plays under your new pattern.':'. It is in Song under that name. Pattern bank full.'));
 }
 async function printPattern(){
  const row=+dest.value,title=name.value.trim();
  if(!title){message('Name the loop first.');name.focus();return}
  if(!dest.length||!free(row))throw Error('Choose a free slot.');
  lock(true);message('Preparing the pattern…');
  stopLoop();stop();gravitron.stop();
  await Promise.all([ensureAudio(),kitRestore,loopRestore]);
  const origin=archive();
  job={previous:sourceMode,duration:seconds(currentPattern()),fail:finish,done(buffer){
   try{freeze(buffer,row,origin,title)}catch(e){finish(e.message)}
  }};
  lab.engine.apply(lab.state,{reset:true,immediate:true});
  sourceMode='pattern';showPlays();message('Printing “'+title+'” to '+loopPlace(row)+'…');monitor();
  await recordTake(job);
 }
 // Restore just the saved channels. Retain unrelated modules, the Loops
 // strip, and the current master chain even if the arrangement has evolved.
 function restoreChannels(next,saved,p){
  const ids=inputs(p),edges=saved.lab.connections,used=n=>ids.some(s=>L.carries(edges,s,n));
  let rack=next.lab;
  for(const id of ids){
   rack=L.clear(rack,id);
   next.mixer.desk[id]=saved.mixer.desk[id];
   next.mixer.eq[id]=saved.mixer.eq[id];
  }
  for(const m of saved.lab.modules.filter(m=>used(m.id))){
   // Never silently add a second output to a shared effect.
   if(rack.connections.some(e=>e.from===m.id&&!edges.some(old=>old.from===e.from&&old.to===e.to)))
    throw Error('The routing for '+L.label(m.id)+' is now shared with a different output. Move it to a separate path and try again.');
   const i=rack.modules.findIndex(x=>x.id===m.id);
   if(i<0)rack.modules.push(m);else rack.modules[i]=m;
  }
  for(const e of edges.filter(e=>used(e.from))){
   if(!rack.connections.some(c=>c.from===e.from&&c.to===e.to))rack.connections.push(e);
  }
  next.lab=rack;
 }
 async function resurrect(){
  lock(true);message('Restoring the source…');
  const row=+library.value,origin=sourceSlot().origin,saved=validatePatch(M.clone(origin.patch));
  const p=saved.patterns.find(x=>x.id===saved.selectedId),next=snapshot(),old=next.patterns.find(x=>x.id===p.id);
  const replace=printed(old,row)&&old.bars===p.bars;
  if(replace){p.loops=old.loops;p.loops[row]={};p.name=old.name;next.patterns[next.patterns.indexOf(old)]=p}
  else{p.id=crypto.randomUUID();p.loops=M.emptyLoops();next.patterns.push(p)}
  next.selectedId=p.id;next.mode=next.screenMode=next.sourceMode='pattern';
  if(hasNotes(p)){
   const i=next.instruments.findIndex(x=>x.id===p.synth),instrument=saved.instruments.find(x=>x.id===p.synth);
   if(i<0)next.instruments.push(instrument);else next.instruments[i]=instrument;
  }
  restoreChannels(next,saved,p);
  let restored;
  if(hasDrums(p)){
   restored=await readKit(origin.samples);
   next.mixer.drumLevel=saved.mixer.drumLevel;
   p.hits.forEach((hits,r)=>{
    if(!Object.keys(hits).length)return;
    next.mixer.slots[r]=saved.mixer.slots[r];
    next.mixer.eq['drum:'+r]=saved.mixer.eq['drum:'+r];
   });
  }
  const ready=validatePatch(next);
  stopLoop();stop();remember();
  if(restored){kit=kit.map((s,i)=>Object.keys(p.hits[i]).length?restored[i]:s);kitRef=null;storeKit()}
  applyPatch(ready);flipPanel(hasNotes(p)?'synth':'drums');refreshSampler();showRanges();persist();
  finish();status('“'+p.name+'” is live again. Print to a new slot to keep both takes.');
 }
 submit.onclick=async()=>{
  if(busy||inUse())return;
  try{if(revive)await resurrect();else await printPattern()}catch(e){finish(e.message)}
 };
 library.onchange=describe;
 $('printCancel').onclick=$('printClose').onclick=cancel;
 desk.oncancel=e=>{e.preventDefault();cancel()};
 // The grip travels 56% of the plate height. A short pull releases the
 // spring. One deliberate pull (or keyboard activation) opens the desk.
 const lever=$('printLoop'),teeth=12;
 let drag=null,travel=0,animation=0,ratchet=null,nextTooth=0;
 function clickTooth(end){
  if(!ctx||ctx.state==='closed'||!master)return;
  if(!ratchet){
   // A steel pawl hits twice. Keep some body around 650 Hz so that
   // the click survives small speakers. The master still controls volume.
   ratchet=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.066),ctx.sampleRate);
   const samples=ratchet.getChannelData(0);
   let peak=0;
   for(let i=0;i<samples.length;i++){
    const t=i/ctx.sampleRate,v=t-.009;
    const noise=(Math.random()*2-1)*(Math.exp(-t*570)+(v>0 ? .57*Math.exp(-v*630):0));
    const ring=.63*Math.sin(2*Math.PI*653*t)*Math.exp(-t*100)
     +.44*Math.sin(2*Math.PI*1617*t)*Math.exp(-t*157)
     +.3*Math.sin(2*Math.PI*3230*t)*Math.exp(-t*235);
    samples[i]=noise+ring;
    peak=Math.max(peak,Math.abs(samples[i]));
   }
   for(let i=0;i<samples.length;i++)samples[i]/=peak;
  }
  // Schedule even while the context is waking on the first gesture.
  // Space out rapid crossings so a fast pull still sounds like teeth.
  const now=ctx.currentTime;
  if(nextTooth>now+.145&&!end)return;
  const src=ctx.createBufferSource(),level=ctx.createGain();
  src.buffer=ratchet;src.playbackRate.value=end ? .63:.95+Math.random()*.10;
  level.gain.value=end ? .46:.32;
  src.connect(level).connect(master);src.onended=()=>{src.disconnect();level.disconnect()};
  const at=Math.max(now,nextTooth);src.start(at);nextTooth=at+.026;
 }
 function position(fraction,sound=false){
  const t=Math.min(1,Math.max(0,fraction)),i=Math.round(t*32);
  if(sound)for(let n=Math.floor(travel*teeth)+1;n<=Math.floor(t*teeth);n++)clickTooth(n===teeth);
  travel=t;lever.style.backgroundPosition=(i%11*10)+'% '+Math.floor(i/11)*50+'%';
 }
 function move(to,ms,then){
  cancelAnimationFrame(animation);
  const initial=travel,start=performance.now();
  function tick(now){
   const t=reduced.matches||!ms?1:Math.min(1,Math.max(0,(now-start)/ms));
   position(initial+(to-initial)*(1-(1-t)**2),to===1);
   if(t<1)animation=requestAnimationFrame(tick);
   else{animation=0;then?.()}
  }
  tick(start);
 }
 function release(){move(0,220)}
 function pull(){
  if(desk.open||view!=='keys')return;
  move(1,Math.round((1-travel)*310),()=>{
   if(view==='keys'&&!$('patternPanel').hidden)open(false);
   if(!desk.open)release();
  });
 }
 lever.onpointerdown=e=>{
  if(drag||e.button!==0||!e.isPrimary)return;
  cancelAnimationFrame(animation);
  drag={id:e.pointerId,y:e.clientY,x:e.clientX,from:travel,span:lever.getBoundingClientRect().height*.56,moved:false};
  lever.setPointerCapture(e.pointerId);
  ensureAudio().catch(()=>{}); // The pull still works if sound is unavailable.
 };
 lever.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,dy)<4)return;
  drag.moved=true;position(drag.from+dy/drag.span,true);
 };
 lever.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  if(ctx?.state!=='running')ensureAudio().catch(()=>{});
  lever.onpointermove(e);
  const full=!drag.moved||travel>=.93;
  drag=null;
  if(full)pull();else release();
 };
 function abort(){if(drag){drag=null;release()}}
 lever.onpointercancel=lever.onlostpointercapture=abort;
 window.addEventListener('blur',abort);
 lever.onclick=e=>{if(!e.detail){ensureAudio().catch(()=>{});pull()}};
 desk.addEventListener('close',release);
 $('reviveLoop').onclick=()=>open(true);
})();
