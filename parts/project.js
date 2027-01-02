'use strict';
// THE PROJECT: remembering it in the browser, Undo, Save and Open.
function syncConsole(){
  window.SecondScreens?.changed();warnCables();Arkadia.refresh();EqPanel.refresh();
  syncDials($('studio'));syncDials($('volumeControls'));updateClock();
  if(capture)return;
  if(sourceMode==='song'){
    const bar=playing&&displayedBar>=0?displayedBar:songCue,on=patterns.filter(p=>song.some(b=>b.id===p.id&&bar>=b.at&&bar<b.at+b.bars));
    $('title').textContent=!song.length?'Empty song':on.map(p=>p.name).join(' + ')||'Silence';
    $('program').textContent='Song • Bar '+String(bar+1).padStart(2,'0');
    return;
  }
  $('title').textContent=currentPattern()?.draft?'New pattern':currentPattern()?.name;
  $('program').textContent='Pattern '+String(patterns.findIndex(p=>p.id===selectedId)+1).padStart(2,'0');
}

function syncPattern(){
  const p=currentPattern();p.grid=pattern;p.octave=octave;
  if(p.draft&&(M.count(p.grid)||M.count(p.hits)||M.count(p.loops))){
    delete p.draft;renderBank();
  }
}
function snapshot(){syncPattern();song=M.fitSong(song,patterns);return M.clone({version:7,songKey:keyGuide.value,gravitron:gravitron.snapshot(),mixer,noteDefaults,patterns,selectedId,song,mode,sourceMode,screenMode,loop,instruments,settings,wave:inst.wave,bpm,lab:lab.getState()});}
function persist(){
  syncPattern();syncConsole();
  if(bootingKit)return;
  try{localStorage.setItem(STORAGE,JSON.stringify({...snapshot(),drumPanel,loopPanel,activeLoop,loopSlots:loopsBooting?loopSaved:loopKit.map(loopNotes),kitRef,kitInitialized:true,kitKeys:kit.map(s=>s?.key||null),reelKey:reel?.key||null,trim:reel&&reelNotes(reel),deck:{side:deckSide,out:tapeOut}}));}
  catch{status('Browser storage unavailable. Use Save to keep your work.');}
}
function validatePatch(raw){
  const p=M.normalize(raw,definitions,{seance:seanceKnobs,undertow:underKnobs,rumple:rumpleKnobs,orbit:orbitKnobs,fun:funKnobs,memory:MemoryMachine.schema});
  for(const pattern of p.patterns)pattern.arp=readArp(pattern.arp);
  p.mixer.eq=readEqs(p.mixer.eq,p.instruments);
  return p;
}
function applyPatch(raw,restoring=false){
  const p=validatePatch(raw);gravitron.stop();gravitron.restore(p.gravitron);keyGuide.restore(p.songKey);stop();arrDrag=null;
  mixer=p.mixer;window.BloodMachine?.sync();selectedHit=null;noteDefaults=p.noteDefaults;patterns=p.patterns;selectedId=p.selectedId;song=p.song;mode=p.mode;sourceMode=p.sourceMode;screenMode=p.screenMode;loop=p.loop;instruments=p.instruments;lab.setState(p.lab);
  pattern=currentPattern().grid;octave=currentPattern().octave;bpm=p.bpm;plugIn();
  $('tempo').value=bpm;mixDrums();
  labelNotes();render();renderBank();renderSong();updateMode();updateAudio();if(!restoring)persist();else syncConsole();
}
// Keep the suggestion with the open project, including across Undo. Never retain write access.
let projectFile={name:'studio-79-project.json'};
function undoState(){
  return {patch:snapshot(),projectFile,reel,loopKit,kit,kitRef,selection:chosen&&{r:chosen.r,c:chosen.c}};
}
function remember(){undoProject=undoState();$('undo').disabled=false;}

// downloaded project carries its own lossless-at-16-bit PCM reel.
function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),8000);
}
function waveFile(buffer,a=0,b=buffer.duration){
  const sr=buffer.sampleRate,start=Math.round(a*sr),n=Math.round(b*sr)-start;
  const bytes=new Uint8Array(44+n*4),v=new DataView(bytes.buffer);
  const put=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j));};
  const u32=(i,n)=>v.setUint32(i,n,true),u16=(i,n)=>v.setUint16(i,n,true);
  put(0,'RIFF');u32(4,36+4*n);put(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,2);u32(24,sr);u32(28,sr*4);u16(32,4);u16(34,16);put(36,'data');u32(40,n*4);
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(buffer.numberOfChannels===1?0:ch);
    for(let i=0;i<n;i++)v.setInt16(44+i*4+2*ch,Math.max(-32768,Math.min(32767,Math.round(data[start+i]*32768))),true);
  }
  return bytes;
}
function encode(bytes){
  const parts=[];
  for(let i=0;i<bytes.length;i+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
  return parts.join('');
}
function decodeTape(s){
  const binary=atob(s),data=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)data[i]=binary.charCodeAt(i);
  return data;
}
function unpack(t){
  if(!t)return null;
  if(t.bytes && !(t.bytes instanceof Uint8Array))throw new Error('Unknown tape format.');
  const {a,b,beat}=t,bytes=t.bytes||decodeTape(t.wav);
  const data=new DataView(bytes.buffer),sr=data.getUint32(24,true),n=(bytes.length-44)/4;
  if(!Number.isInteger(n)||n<1||sr<8000||sr>192000||n>126*sr||![a,b,beat].every(Number.isFinite)||a<0||b<=a||b>n/sr+.00001||beat<=0||beat>3||data.getUint32(0)!==0x52494646||data.getUint16(22,true)!==2)throw new Error('Unreadable reel.');
  const buffer=new AudioBuffer({numberOfChannels:2,sampleRate:sr,length:n});
  for(let ch=0;ch<2;ch++){
    const d=buffer.getChannelData(ch);
    for(let i=0;i<n;i++)d[i]=data.getInt16(44+i*4+ch*2,true)/32768;
  }
  // Reels saved before the deck knew a loop's own tempo kept the number of beats instead.
  const old=t.speed===undefined,fitted=old&&['keep','pitch'].includes(t.fit)&&Number.isInteger(t.beats)&&t.beats>0;
  const o=t.other,other=o&&[o.a,o.b].every(Number.isFinite)&&o.a>=0&&o.b>o.a&&o.b<=n/sr+.00001?{a:o.a,b:o.b}:null;
  return {buffer,a,b,other,cut:!!other&&t.cut===true,beat:fitted?(b-a)/t.beats:beat,key:t.key,match:old?fitted:t.match===true,hold:t.fit!=='pitch'&&t.hold!==false,
    speed:Number.isFinite(t.speed)?Math.max(.5,Math.min(2,t.speed)):1,name:typeof t.name==='string'&&t.name?t.name.slice(0,200):'Tape take',
    from:['take','file','name','ear','length','you'].includes(t.from)?t.from:'take'};
}
function setReel(data){
  reel=data?{...data,key:crypto.randomUUID()}:null;
  const take=reel;
  persist();drawTape();updateReelUI();
  tapeQueue=tapeQueue.then(()=>tapeStore(take&&{key:take.key,...reelNotes(take),bytes:waveFile(take.buffer)}))
    .catch(()=>status('Local tape storage unavailable. Use Save before closing.'));
}
let exportingWav=false;
$('wav').onclick=async()=>{
  if(!reel||capture||deckBusy||exportingWav)return;
  const r=reel,speed=tapeSpeed(r);
  const name=(bareName(r.name)||'Tape').replace(/[/\:*?"<>|]/g,'-')+(r.match?' '+bpm+'bpm':'')+'.wav';
  exportingWav=true;$('wav').disabled=true;
  try{
    await saveStudioFile(name,'wav',async()=>{
      const bytes=Math.abs(speed-1)<.0005?waveFile(r.buffer,r.a,r.b):waveFile(await bakeTape(r,speed));
      return new Blob([bytes],{type:'audio/wav'});
    });
  }catch(e){status('Could not export the tape. '+e.message);}
  finally{exportingWav=false;$('wav').disabled=!reel||!!capture||deckBusy;}
};
$('undo').onclick=()=>{
  if(!undoProject||capture||deckBusy||kitBusy||loopBusy){if(capture)status('Finish the take before undoing.');return;}
  const previous=undoState();
  stopLoop();
  projectFile=undoProject.projectFile;kitRef=undoProject.kitRef;
  if(kit!==undoProject.kit){kit=undoProject.kit;storeKit();}
  if(loopKit!==undoProject.loopKit){loopKit=undoProject.loopKit;storeLoops();}
  applyPatch(undoProject.patch);
  const point=undoProject.selection;
  if(point&&inWindow(point.r,point.c))chooseNote(point.r,point.c);
  else if(!point){chosen=null;render(false);}
  if(reel!==undoProject.reel)setReel(undoProject.reel);
  undoProject=previous;status('Restored the previous edit.');
};
function projectBlob(){
  const patch=snapshot();
  patch.kitInitialized=true;
  if(kitRef?.name)patch.kitName=kitRef.name;
  patch.samples=kit.map(s=>s&&{name:s.name,audio:encode(s.bytes)});
  if(loopKit.some(Boolean))patch.loops=loopKit.map(s=>s&&{...loopNotes(s),origin:s.origin,splices:s.splices,audio:encode(s.bytes)});
  if(reel)patch.tape={...reelNotes(reel),wav:encode(waveFile(reel.buffer))};
  const blob=new Blob([JSON.stringify(patch)],{type:'application/json'});
  if(blob.size>350000000)throw new Error('This project is too large. Export the tape, unload loops you aren’t using, or use shorter samples.');
  return blob;
}
function projectFilename(name,format='json'){
  const stem=name.trim().replace(format==='wav'?/\.wav$/i:/\.json$/i,'').trim();
  return stem?stem+'.'+format:'';
}
function downloadName(suggested,format,label){
  const dialog=$('projectDialog'),input=$('projectName'),wav=format==='wav';
  $('saveKind').textContent=wav?'Tape':label;
  $('projectHeading').textContent=wav?'Save WAV as':'Save '+label.toLowerCase()+' as';
  $('saveLabel').textContent='File name (.'+format+')';
  dialog.returnValue='';input.value=suggested.replace(wav?/\.wav$/i:/\.json$/i,'');
  dialog.showModal();input.select();
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>resolve(dialog.returnValue==='download'?projectFilename(input.value,format):''),{once:true});
  });
}
async function saveStudioFile(suggestedName,format,makeBlob,label='Project'){
  const wav=format==='wav';
  // Invoke the system picker directly from the click, before encoding large recordings.
  let handle;
  if(typeof window.showSaveFilePicker==='function'){
    try{
      handle=await window.showSaveFilePicker({
        id:wav?'studio-79-wav':'studio-79-project',suggestedName,excludeAcceptAllOption:true,
        types:[wav?{description:'WAV audio',accept:{'audio/wav':['.wav']}}:
          {description:'Studio 79 '+label.toLowerCase(),accept:{'application/json':['.json']}}]
      });
    }catch(e){
      if(e.name==='AbortError')return;
      if(!['SecurityError','NotAllowedError','NotSupportedError'].includes(e.name))throw e;
    }
  }
  if(!handle){
    const name=await downloadName(suggestedName,format,label);
    if(!name)return;
    download(await makeBlob(),name);
    status('Download requested for '+name+'.');return name;
  }
  const blob=await makeBlob(),stream=await handle.createWritable();
  try{await stream.write(blob);await stream.close();}
  catch(e){try{await stream.abort();}catch{}throw e;}
  status('Saved '+handle.name+'.');
  return handle.name;
}
$('save').onclick=async()=>{
  if(bootingKit||loopsBooting||kitBusy||loopBusy){status('Wait for samples to load.');return;}
  if(capture||deckBusy){status('Finish recording before saving the project.');return;}
  const file=projectFile,button=$('save');
  if(button.disabled)return;
  button.disabled=true;
  try{
    const name=await saveStudioFile(file.name,'json',projectBlob);
    if(name)file.name=name;
  }catch(e){status('Could not save project. '+e.message);}
  finally{button.disabled=false;}
};
$('load').onclick=()=>kitBusy||loopBusy?status('Wait for samples to load.'):capture||deckBusy?status('Finish recording first.'):$('fileInput').click();
$('fileInput').onchange=async()=>{
  const file=$('fileInput').files[0];if(!file)return;
  try{
    if(kitBusy)throw new Error('Wait for samples to load.');
    kitBusy=true;
    if(file.name?.toLowerCase().endsWith(KIT_EXT))throw new Error('Choose Drums, then Import kit to open this file.');
    if(file.size>350000000)throw new Error('Project too large.');
    const raw=JSON.parse(await file.text()),track=unpack(raw.tape);delete raw.tape;
    const samples=raw.samples,savedLoops=raw.loops;delete raw.samples;delete raw.loops;
    const p=validatePatch(raw),imported=await readKit(samples),nextLoops=await readLoops(savedLoops);
    const nextKit=raw.kitInitialized===true?imported:imported.map((s,i)=>s||factory[i]);
    const nextRef=await identifyKit(raw.kitName,nextKit);
    if(deckBusy||capture)throw new Error('Finish recording first.');
    remember();stopLoop();kitRef=nextRef;kit=nextKit;storeKit();loopKit=nextLoops;activeLoop=0;storeLoops();applyPatch(p);projectFile={name:projectFilename(file.name)||'studio-79-project.json'};if(track)deckSide=track.from==='take'?'record':'stretch';setReel(track);go(p.mode==='lab'?'lab':'keys');status('Project opened.');
  }catch(e){status('Could not open project. '+e.message);}
  finally{kitBusy=false;refreshSampler();$('fileInput').value='';}
};
