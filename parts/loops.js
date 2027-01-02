'use strict';
// THE LOOP DECK (LP-8). Eight pages of eight loops, like the banks on a sampler, shared by every pattern. All pages
// can sound at once, whichever one is on show. Loops are numbered straight through, so page B starts at 8. A pattern lights the bars each one
// plays in pattern.loops. A loop in loopKit is never changed in place: an edit makes a new copy,
// so Undo can keep the old one. a and b are where the cut starts and ends in the file, in seconds,
// and beats is how many beats that cut fills. The file itself is never altered.
let loopPanel=false,activeLoop=0,loopKit=Array(M.LOOPS).fill(null),loopBusy=false,loopsBooting=true,loopSaved=null,loopQueue=Promise.resolve(),loopRestore=Promise.resolve();
let loopBus,loopBars=0,loopTarget=0,loopHeard=-1,loopHeardAt=0;
// Where a loop sits, as printed on the panel: A1 to H8.
const pageLetter=g=>String.fromCharCode(65+g),loopPage=(r=activeLoop)=>Math.floor(r/M.LOOP_ROWS),loopPlace=r=>pageLetter(loopPage(r))+(r%M.LOOP_ROWS+1);
// The first empty place from here on, going round to the start if need be, or -1 when all are taken.
function freeLoop(from=0,slots=loopKit){for(let i=0;i<slots.length;i++){const r=(from+i)%slots.length;if(!slots[r])return r;}return -1;}
const loopsFull='All '+M.LOOPS+' loops are full. Unload one in Loops first.';
const loopChannels=[],loopVoices=Array(M.LOOPS).fill(null),fits=new Map(),fitting=new Map();
function initLoops(){
  loopBus=ctx.createGain();loopBus.connect(strip('loops').gate);
  for(let r=0;r<M.LOOPS;r++){const gain=ctx.createGain(),pan=ctx.createStereoPanner();eqPlace('loop:'+r,gain,pan);pan.connect(loopBus);loopChannels.push({gain,pan});
    const ride=ctx.createGain();ride.connect(gain);loopRides.push({node:ride,param:ride.gain,last:null});}   // follows the song's volume lines
}
function mixLoops(set){
  set(loopBus.gain,mixer.loopLevel);
  loopChannels.forEach(({gain,pan},r)=>{set(gain.gain,loopKit[r]?.level??.8);set(pan.pan,loopKit[r]?.pan??0);});
}
// MATCHING THE TEMPO. Each cut is rebuilt to fill its beats exactly. That work happens in a
// background worker, so the sequencer never stumbles while a loop is being refitted.
const editKey=s=>[s.key,s.a.toFixed(5),s.b.toFixed(5),s.beats,s.fit,s.fit==='keep'?s.tune:0,!!s.reverse,s.quantize||0,s.strength??.75].join();
const fitSize=(s,tempo)=>Math.round(s.beats*60/tempo*s.buffer.sampleRate);
// A few workers share the jobs, so a song that uses many loops is ready soon after the tempo changes.
let fitCrew,fitJob=0;const fitJobs=new Map();
function crew(){
  if(fitCrew!==undefined)return fitCrew;
  try{
    const url=URL.createObjectURL(new Blob(['const GhostStretch=('+makeStretch+')();onmessage=e=>{const {id,parts,opt}=e.data;try{const out=GhostStretch.fit(parts,opt);postMessage({id,out},out.map(c=>c.buffer));}catch{postMessage({id});}};'],{type:'text/javascript'}));
    fitCrew=Array.from({length:Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1))},()=>new Worker(url));
    for(const worker of fitCrew){
      worker.onmessage=e=>{const done=fitJobs.get(e.data.id);fitJobs.delete(e.data.id);done?.(e.data.out);};
      worker.onerror=()=>{fitCrew=null;for(const done of fitJobs.values())done();fitJobs.clear();};
    }
  }catch{fitCrew=null;}
  return fitCrew;
}
async function buildFit(s,tempo,frames=fitSize(s,tempo)){
  const sr=s.buffer.sampleRate,from=Math.round(s.a*sr),to=Math.min(s.buffer.length,Math.round(s.b*sr));
  // Unedited prints already have the right length at their original tempo.
  if(s.origin&&from===0&&to===s.buffer.length&&Math.abs(frames-to)<=1&&!s.tune&&!s.reverse&&!s.quantize)return s.buffer;
  const opt={frames,mode:s.fit,tune:s.tune,reverse:!!s.reverse,rate:sr,steps:s.quantize?s.beats*s.quantize:0,strength:s.strength??.75};
  const parts=()=>Array.from({length:Math.min(2,s.buffer.numberOfChannels)},(_,ch)=>s.buffer.getChannelData(ch).slice(from,to));
  let out;
  if(crew()){const sent=parts(),id=++fitJob;out=await new Promise(done=>{fitJobs.set(id,done);fitCrew[id%fitCrew.length].postMessage({id,parts:sent,opt},sent.map(c=>c.buffer));});}
  if(!out)out=GhostStretch.fit(parts(),opt);
  const buffer=new AudioBuffer({numberOfChannels:out.length,length:opt.frames,sampleRate:sr});
  out.forEach((c,ch)=>buffer.copyToChannel(c,ch));
  return buffer;
}
// Ask for a loop at the current tempo. One job at a time per loop: a fast tempo change skips the steps in between.
function askFit(r){
  if(fitting.has(r))return fitting.get(r);
  const work=(async()=>{
    for(;;){
      const s=loopKit[r],tempo=bpm;if(!s)return;
      const edit=editKey(s),key=edit+'@'+fitSize(s,tempo);
      if(!fits.has(key)){
        const buffer=await buildFit(s,tempo);
        fits.set(key,{buffer,edit});trimFits();
      }
      if(loopKit[r]&&editKey(loopKit[r])+'@'+fitSize(loopKit[r],bpm)===key)return;
    }
  })().catch(e=>status('Could not fit that loop. '+e.message)).finally(()=>{fitting.delete(r);if(loopHeard===r)keepHearing();});
  fitting.set(r,work);return work;
}
// Keep the newest fit of every loop in the project, and a few older ones for Undo and for going back to a tempo.
function trimFits(){
  const mine=new Set(loopKit.filter(Boolean).map(editKey)),spare=[];
  for(const [key,f] of [...fits].reverse())if(!mine.delete(f.edit))spare.push(key);
  for(const key of spare.slice(24))fits.delete(key);
}
// The loops that will sound when Play is pressed. Play waits for these only; the rest are fitted afterwards, one by one.
function loopsInPlay(){
  const on=sourceMode==='song'?patterns.filter(p=>song.some(b=>b.id===p.id)):[currentPattern()];
  return loopKit.flatMap((s,r)=>s&&on.some(p=>Object.keys(p.loops[r]).some(bar=>+bar<p.bars))?[r]:[]);
}
const isFit=r=>fits.has(editKey(loopKit[r])+'@'+fitSize(loopKit[r],bpm));
async function fitForPlay(){
  const rows=loopsInPlay(),waiting=rows.filter(r=>!isFit(r)).length;
  if(waiting>4)status('Matching '+waiting+' loops to '+bpm+' BPM. Play starts when they’re ready.');
  await Promise.all(rows.map(askFit));
}
async function fitRest(token){for(let r=0;r<M.LOOPS;r++)if(loopKit[r]){await askFit(r);if(!playing||token!==startToken)return;}}
function readyFit(r){
  const s=loopKit[r],edit=editKey(s),exact=fits.get(edit+'@'+fitSize(s,bpm));
  if(exact)return exact.buffer;
  askFit(r);
  let near=null;for(const f of fits.values())if(f.edit===edit)near=f.buffer;
  return near;                                              // same cut at another tempo: play it faster or slower for a moment
}
function endLoop(r,t){
  const v=loopVoices[r];if(!v)return;loopVoices[r]=null;
  v.gain.gain.cancelScheduledValues(t);v.gain.gain.setTargetAtTime(0,t,.003);
  try{v.node.stop(t+.025);}catch{}
}
function endLoops(t=ctx?.currentTime){for(let r=0;r<M.LOOPS;r++)endLoop(r,t);}
// Keep loop r sounding so that `beat` beats of it have gone by at `time`. If it already is, leave it be.
function runLoop(r,beat,time){
  const s=loopKit[r];if(!s){endLoop(r,time);return;}
  const buffer=readyFit(r),v=loopVoices[r];if(!buffer)return;
  const length=s.beats*60/bpm,phase=(beat%s.beats)*60/bpm,exact=buffer.duration/length,rate=Math.abs(exact-1)<1e-4?1:exact;
  if(v&&v.buffer===buffer&&Math.abs(v.rate-rate)<1e-4){
    const drift=((time-v.origin-phase)%length+length*1.5)%length-length/2;
    if(Math.abs(drift)<.004)return;
  }
  endLoop(r,time);
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  node.buffer=buffer;node.loop=true;node.playbackRate.value=rate;
  // Easing in stops a click when the first moment heard is already mid-wave.
  let abrupt=phase>.001;for(let ch=0;ch<buffer.numberOfChannels;ch++)if(Math.abs(buffer.getChannelData(ch)[0])>.003)abrupt=true;
  if(abrupt){gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(1,time+.004);}
  node.connect(gain).connect(loopRides[r].node);node.onended=()=>{node.disconnect();gain.disconnect();};
  window.HellTrack.clock({t:time,note:true},'loops',r);
  node.start(time,phase*rate);
  loopVoices[r]={node,gain,buffer,rate,origin:time-phase,length};
}
function scheduleLoops(runs,s,time){
  if(s%2)return;                                            // odd steps may swing; loops keep to the straight beat
  for(let r=0;r<M.LOOPS;r++)if(runs[r]<0)endLoop(r,time);else runLoop(r,runs[r]*4+(s%4)/4,time);
}
// Audition: one loop on its own, while the sequencer is stopped.
// Only the last click may start audio after tempo fitting finishes.
let pendingHear=null;
function stopHearing(){pendingHear=null;if(loopHeard<0)return;endLoop(loopHeard,ctx.currentTime);loopHeard=-1;markHeard();}
function keepHearing(){
  if(loopHeard<0||playing)return;
  const t=ctx.currentTime+.02,v=loopVoices[loopHeard];
  if(!v)loopHeardAt=t;
  const share=v?((t-v.origin)%v.length)/v.length:0;         // stay at the same place in the loop when it changes
  runLoop(loopHeard,share*(loopKit[loopHeard]?.beats||1),t);
}
async function hearLoop(r){
  if(loopHeard===r||pendingHear?.slot===r){stopHearing();return;}
  if(!loopKit[r]){pickLoops(r);return;}
  if(playing||starting){status('Press Stop first to hear one loop on its own.');return;}
  if(silent('loops')){status(silent('loops'));return;}
  stopHearing();
  const request=pendingHear={slot:r,key:loopKit[r].key};
  try{
    await ensureAudio();
    if(pendingHear!==request)return;
    await askFit(r);
    if(pendingHear!==request||playing||starting||loopKit[r]?.key!==request.key||!loopKit[r]||!isFit(r))return;
    loopHeard=r;keepHearing();markHeard();
  }catch(e){if(pendingHear===request)status(e.message);}
  finally{if(pendingHear===request)pendingHear=null;}
}
// LOADING. Work out how many beats a file holds: from tempo data inside it (Logic, ACID and Apple
// Loops), then from a tempo in its name ("Funk_92bpm.wav"), then by listening to it. Only a sound
// with no beat to hear falls back on whichever length lands nearest the song's tempo.
function readBeats(bytes,name,buffer,most=M.LOOP_BEATS){
  const seconds=buffer.duration,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=i=>String.fromCharCode(bytes[i],bytes[i+1],bytes[i+2],bytes[i+3]);
  const at=(tempo,from)=>{                                  // a file a little longer than its beats has a tail: leave it off
    const n=seconds*tempo/60,near=Math.round(n);
    const beats=Math.min(most,Math.abs(n-near)<.06&&near?near:n>=3.75?Math.floor((n+.25)/4)*4:Math.max(1,Math.floor(n+.1)));
    return {beats,b:Math.min(seconds,beats*60/tempo),from};
  };
  const whole=n=>Number.isInteger(n)&&n>=1&&n<=1024,fair=n=>n>=40&&n<=240;
  try{
    const wav=tag(0)==='RIFF',aiff=tag(0)==='FORM',marks=new Set();
    if(wav||aiff)for(let i=12;i+8<=bytes.length;){
      const size=v.getUint32(i+4,wav);
      if(wav&&tag(i)==='acid'&&!(v.getUint32(i+8,true)&1)){const n=v.getUint32(i+20,true);if(whole(n))return at(n*60/seconds,'file');}
      if(aiff&&tag(i)==='basc'){const n=v.getUint32(i+12);if(whole(n))return at(n*60/seconds,'file');}
      // Logic writes its tempo into the markers of every WAV it bounces.
      if(wav&&tag(i)==='LIST'&&size<100000)for(const [,n] of String.fromCharCode(...bytes.subarray(i+8,Math.min(bytes.length,i+8+Math.min(size,60000)))).matchAll(/Tempo: ?(\d+(?:\.\d+)?)/g))marks.add(+n);
      i+=8+size+size%2;
    }
    if(marks.size===1&&fair([...marks][0]))return at([...marks][0],'file');
  }catch{}
  const named=name.match(/(\d{2,3}(?:\.\d+)?)[\s_-]*bpm/i)||name.match(/bpm[\s_-]*(\d{2,3}(?:\.\d+)?)/i);
  if(named&&fair(+named[1]))return at(+named[1],'name');
  for(const [,n] of name.matchAll(/(?<![\d.])(\d{2,3})(?![\d.])/g)){
    const beats=seconds*n/60;
    if(n>=60&&n<=200&&beats>3.9&&Math.abs(beats-Math.round(beats/4)*4)<.06)return at(+n,'name');
  }
  const mono=buffer.getChannelData(0).slice();
  for(let ch=1;ch<buffer.numberOfChannels;ch++){const c=buffer.getChannelData(ch);for(let i=0;i<mono.length;i++)mono[i]+=c[i];}
  const heard=GhostStretch.hear(mono,buffer.sampleRate);
  return heard?at(heard.bpm,'ear'):{beats:GhostStretch.guess(seconds,bpm),b:seconds,from:'length'};
}
// Chrome cannot open AIFF, the format Logic likes, so read plain AIFF files here.
function readAiff(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=i=>String.fromCharCode(...bytes.subarray(i,i+4));
  if(bytes.length<54||tag(0)!=='FORM'||!['AIFF','AIFC'].includes(tag(8)))return null;
  let form=null,data=0;
  for(let i=12;i+8<=bytes.length;){
    const size=v.getUint32(i+4),at=i+8;
    if(tag(i)==='COMM')form={channels:v.getInt16(at),frames:v.getUint32(at+2),bits:v.getInt16(at+6),rate:v.getUint32(at+10)*2**(v.getUint16(at+8)-16383-31),kind:tag(8)==='AIFC'?tag(at+18):'NONE'};
    if(tag(i)==='SSND')data=at+8+v.getUint32(at);
    i=at+size+size%2;
  }
  if(!form||!data||form.channels<1||!form.frames||!(form.rate>=8000&&form.rate<=192000))return null;
  const {channels,bits,kind}=form,size=Math.ceil(bits/8),float=/^fl32$/i.test(kind),little=kind==='sowt';
  if(!float&&!little&&!['NONE','twos','in24','in32'].includes(kind)||![2,3,4].includes(size))return null;
  const frames=Math.min(form.frames,Math.floor((bytes.length-data)/(size*channels))),keep=Math.min(2,channels);
  if(frames<1)return null;
  const buffer=new AudioBuffer({numberOfChannels:keep,length:frames,sampleRate:form.rate});
  for(let ch=0;ch<keep;ch++){
    const out=buffer.getChannelData(ch);
    for(let i=0;i<frames;i++){
      const at=data+(i*channels+ch)*size;
      out[i]=float?v.getFloat32(at):size===2?v.getInt16(at,little)/32768:size===3?(little?v.getInt8(at+2)*65536+v.getUint16(at,true):v.getInt8(at)*65536+v.getUint16(at+1))/8388608:v.getInt32(at,little)/2147483648;
    }
  }
  return buffer;
}
async function decodeLoop(name,bytes,key=crypto.randomUUID()){
  const plain=readAiff(bytes),s=plain?{name,bytes,buffer:plain,key}:await decodeSlot(name,bytes,key),d=s.buffer.duration;
  if(d<.1||d>60)throw new Error('A loop can be up to 60 seconds long.');
  return s;
}
const freshLoop=s=>{const {beats,b}=readBeats(s.bytes,s.name,s.buffer);return {...s,a:0,b,beats,fit:'keep',tune:0,reverse:false,level:.8,pan:0};};
// A name you typed for a loop, or undefined to go by its file's name. The file's own name is kept either way.
const cleanLabel=t=>typeof t==='string'&&t.trim().slice(0,40)||undefined;
// The settings kept with a project. Anything out of range falls back to a fresh start.
const loopNotes=s=>s&&{name:s.name,key:s.key,a:s.a,b:s.b,beats:s.beats,fit:s.fit,tune:s.tune,reverse:s.reverse,level:s.level,pan:s.pan,quantize:s.quantize||0,strength:s.strength??.75,eq:s.eq,label:s.label};
function dressLoop(s,n){
  const d=s.buffer.duration,within=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
  if(n?.splices?.version===1)s={...s,splices:n.splices};
  if(n?.origin?.patch)s={...s,origin:n.origin};
  if(typeof n?.label==='string')s={...s,label:cleanLabel(n.label)};
  if(!n||!within(n.a,0,d)||!within(n.b,0,d+.001)||n.b-n.a<.02||!Number.isInteger(n.beats)||!within(n.beats,1,M.LOOP_BEATS))return freshLoop(s);
  return {...s,a:n.a,b:Math.min(d,n.b),beats:n.beats,fit:n.fit==='pitch'?'pitch':'keep',tune:Number.isInteger(n.tune)&&within(n.tune,-24,24)?n.tune:0,
    quantize:[1,2,4].includes(n.quantize)?n.quantize:0,strength:[.25,.5,.75,1].includes(n.strength)?n.strength:.75,
    reverse:n.reverse===true,level:within(n.level,0,1)?n.level:.8,pan:within(n.pan,-1,1)?n.pan:0,eq:readEq(n.eq),label:cleanLabel(n.label)};
}
// Each page is kept under its own name in the browser, so loading one loop never rewrites all the others.
const loopStored=Array(M.LOOP_PAGES).fill(null),pageSlot=g=>g?'loops:'+pageLetter(g):'loops';
const pageKeys=slots=>slots.map(s=>s?.key||'').join();
function storeLoops(){
  for(let g=0;g<M.LOOP_PAGES;g++){
    const slots=loopKit.slice(g*M.LOOP_ROWS,(g+1)*M.LOOP_ROWS),keys=pageKeys(slots);if(loopStored[g]===keys)continue;
    loopStored[g]=keys;const entries=slots.some(Boolean)?slots.map(s=>s&&{name:s.name,bytes:s.bytes,key:s.key,origin:s.origin,splices:s.splices}):null;
    loopQueue=loopQueue.then(()=>tapeStore(entries,pageSlot(g))).catch(()=>{loopStored[g]=null;status('Could not autosave loops. Use Save to keep them.');});
  }
}
async function restoreLoops(notes){
  try{
    if(!Array.isArray(notes)||!notes.some(Boolean))return;
    loopBusy=true;let missing=false;const stored=(await Promise.all(loopStored.map(async(_,g)=>{
      const from=g*M.LOOP_ROWS,none=Array(M.LOOP_ROWS).fill(null);if(!notes.slice(from,from+M.LOOP_ROWS).some(Boolean))return none;
      const page=await tapeStore(undefined,pageSlot(g)).catch(()=>null);if(!Array.isArray(page))return none;
      loopStored[g]=pageKeys(page);return none.map((_,i)=>page[i]);
    }))).flat();
    const loaded=await Promise.all(loopKit.map(async(_,r)=>{
      const n=notes[r],s=stored?.[r];if(!n)return null;
      try{if(s?.key===n.key)return dressLoop(await decodeLoop(s.name,s.bytes,s.key),{...n,origin:s.origin,splices:s.splices});}catch{}
      missing=true;return null;
    }));
    // The first Undo may already hold this array, so fill it rather than replace it.
    loopKit.splice(0,M.LOOPS,...loaded);if(missing)status('Some loops are missing here. Open your saved project to restore them.');
  }finally{loopBusy=loopsBooting=false;if(ctx)mixDrums();refreshLoops();if(screenMode==='song')renderSong();}
}
async function readLoops(entries){                          // from a saved project; older ones have none
  if(entries==null)return Array(M.LOOPS).fill(null);
  // Projects saved before there were pages hold eight, which become page A.
  if(!Array.isArray(entries)||![M.LOOP_ROWS,M.LOOPS].includes(entries.length))throw new Error('Invalid loops.');
  return Promise.all([...entries,...Array(M.LOOPS-entries.length).fill(null)].map(async n=>n?dressLoop(await decodeLoop(n.name,decodeTape(n.audio)),n):null));
}
