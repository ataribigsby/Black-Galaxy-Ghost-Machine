'use strict';
// THE PROJECT: remembering it in the browser, Undo, Save and Open.
function syncConsole(){
  warnCables();
  syncDials($('studio'));syncDials($('volumeControls'));updateClock();
  if(capture)return;
  if(sourceMode==='song'){
    const bar=playing&&displayedBar>=0?displayedBar:songCue,on=patterns.filter(p=>song.some(b=>b.id===p.id&&bar>=b.at&&bar<b.at+b.bars));
    $('title').textContent=!song.length?'Empty song':on.map(p=>p.name).join(' + ')||'Silence';
    $('program').textContent='Song • Bar '+String(bar+1).padStart(2,'0');
    return;
  }
  $('title').textContent=currentPattern()?.name;
  $('program').textContent='Pattern '+String(patterns.findIndex(p=>p.id===selectedId)+1).padStart(2,'0');
}

function syncPattern(){const p=currentPattern();p.grid=pattern;p.octave=octave;}
function snapshot(){syncPattern();song=M.fitSong(song,patterns);return M.clone({version:7,mixer,noteDefaults,patterns,selectedId,song,mode,sourceMode,loop,instruments,settings,wave:inst.wave,bpm,lab:lab.getState()});}
function persist(){
  syncConsole();
  if(bootingKit)return;
  try{localStorage.setItem(STORAGE,JSON.stringify({...snapshot(),drumPanel,loopPanel,loopSlots:loopsBooting?loopSaved:loopKit.map(loopNotes),kitRef,kitInitialized:true,kitKeys:kit.map(s=>s?.key||null),reelKey:reel?.key||null,trim:reel&&reelNotes(reel),deck:{side:deckSide,out:tapeOut}}));}
  catch{status('Browser storage unavailable. Use Save to keep your work.');}
}
function validatePatch(p){return M.normalize(p,definitions,{seance:seanceKnobs,undertow:underKnobs,rumple:rumpleKnobs});}
function applyPatch(raw,restoring=false){
  const p=validatePatch(raw);stop();
  mixer=p.mixer;selectedHit=null;noteDefaults=p.noteDefaults;patterns=p.patterns;selectedId=p.selectedId;song=p.song;mode=p.mode;sourceMode=p.sourceMode;loop=p.loop;lab.setState(p.lab);
  pattern=currentPattern().grid;octave=currentPattern().octave;instruments=p.instruments;bpm=p.bpm;plugIn();
  $('tempo').value=bpm;mixDrums();
  labelNotes();render();renderBank();renderSong();updateMode();updateAudio();if(!restoring)persist();else syncConsole();
}
function demoPattern() {
  const p=Array.from({length:ROWS},()=>Array(COLS).fill(false));
  // C major, A minor, F major, G major, with a rising melody.
  [[0,[0,4,7]],[4,[0,4,9]],[8,[0,5,9]],[12,[2,7,11]]].forEach(([s,notes])=>notes.forEach(n=>p[ROWS-1-n][s]=M.makeNote()));
  [[2,7],[3,9],[6,7],[7,4],[10,9],[11,7],[14,11],[15,7]].forEach(([s,n])=>p[ROWS-1-n][s]=M.makeNote());
  return M.fromWindow(p,octave);
}
function undoState(){
  return {patch:snapshot(),reel,loopKit,kit,kitRef,selection:chosen&&{r:chosen.r,c:chosen.c}};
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
    const data=buffer.getChannelData(ch);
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
$('wav').onclick=async()=>{
  if(!reel||capture||deckBusy)return;
  const r=reel,speed=tapeSpeed(r);
  try{download(new Blob([Math.abs(speed-1)<.0005?waveFile(r.buffer,r.a,r.b):waveFile(await bakeTape(r,speed))],{type:'audio/wav'}),bareName(r.name)+(r.match?' '+bpm+'bpm':'')+'.wav');}
  catch(e){status('Could not export the tape. '+e.message);}
};
$('undo').onclick=()=>{
  if(!undoProject||capture||deckBusy||kitBusy||loopBusy){if(capture)status('Finish the take before undoing.');return;}
  const previous=undoState();
  stopLoop();
  kitRef=undoProject.kitRef;
  if(kit!==undoProject.kit){kit=undoProject.kit;storeKit();}
  if(loopKit!==undoProject.loopKit){loopKit=undoProject.loopKit;storeLoops();}
  applyPatch(undoProject.patch);
  const point=undoProject.selection;
  if(point&&inWindow(point.r,point.c))chooseNote(point.r,point.c);
  else if(!point){chosen=null;render(false);}
  if(reel!==undoProject.reel)setReel(undoProject.reel);
  undoProject=previous;status('Restored the previous edit.');
};
$('save').onclick=()=>{
  if(kitBusy||loopBusy){status('Wait for samples to load.');return;}
  if(capture||deckBusy){status('Finish recording before saving the project.');return;}
  const patch=snapshot();
  patch.kitInitialized=true;
  if(kitRef?.name)patch.kitName=kitRef.name;
  patch.samples=kit.map(s=>s&&{name:s.name,audio:encode(s.bytes)});
  if(loopKit.some(Boolean))patch.loops=loopKit.map(s=>s&&{...loopNotes(s),audio:encode(s.bytes)});
  if(reel)patch.tape={...reelNotes(reel),wav:encode(waveFile(reel.buffer))};
  const blob=new Blob([JSON.stringify(patch)],{type:'application/json'});
  if(blob.size>350000000){status('This project is too large. Export the tape and use shorter samples.');return;}
  download(blob,'studio-79-project.json');
  status(reel?'Project saved with the full reel.':'Project saved.');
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
    remember();stopLoop();kitRef=nextRef;kit=nextKit;storeKit();loopKit=nextLoops;storeLoops();applyPatch(p);if(track)deckSide=track.from==='take'?'record':'stretch';setReel(track);go(p.mode==='lab'?'lab':'keys');status('Project opened.');
  }catch(e){status('Could not open project. '+e.message);}
  finally{kitBusy=false;refreshSampler();$('fileInput').value='';}
};
