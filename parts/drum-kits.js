'use strict';
// DRUM KITS: loading samples, the kit menu, and .s79kit files. The factory sounds are in media/dust-79.js.
// Only replacements go into the browser database.
// Keep original sample bytes outside localStorage. A downloaded project includes the audio.
function storeKit(){
  const entries=kit.map((s,i)=>s&&!isStock(s,i)?{name:s.name,bytes:s.bytes,key:s.key}:null);
  kitQueue=kitQueue.then(()=>tapeStore(entries,'kit')).catch(()=>status('Could not autosave samples. Use Save to keep your kit.'));
}
let decoder;
async function decodeSlot(name,bytes,key=crypto.randomUUID()){
  if(typeof name!=='string'||!name||name.length>512||!(bytes instanceof Uint8Array)||!bytes.length)throw new Error('Invalid sample.');
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!decoder)decoder=new Offline(2,1,48000);
  let buffer;
  try{buffer=await decoder.decodeAudioData(bytes.slice().buffer);}
  catch{throw new Error('This file could not be decoded. Try a WAV, MP3 or M4A file.');}
  if(!buffer.length)throw new Error('The sample is empty.');
  return {name,bytes,buffer,key};
}

const factoryKey=i=>'dust79-v1-'+i;
const isStock=(s,i)=>s?.key===factoryKey(i);
let factory=[],bootingKit=true;
// An index lets the front panel list kits without decoding the entire shelf.
// Commit the name and its audio in one transaction, separate from the project.
const KIT_INDEX='ds13:index', DUST='Dust ’79', FACTORY='factory', EDIT='working';
const nameKey=name=>name.normalize('NFKC').replace(/[’‘`']/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const signature=(rows,settings)=>JSON.stringify(settings.map(({level,tune,pan},i)=>
  [rows[i]?.key||null,level,tune,pan]));
const dustSignature=signature(M.drumNames.map((_,i)=>({key:factoryKey(i)})),M.mixerDefaults().slots);
let kitIndex=[],kitRef=null,kitDialogState=null;
const kitMeta=id=>kitIndex.find(k=>k.id===id);
const kitLabel=id=>id===FACTORY?DUST:kitMeta(id)?.name;
function currentMemory(){
  const meta=kitMeta(kitRef?.id),sig=signature(kit,mixer.slots);
  if(meta&&meta.sig===sig)return meta.id;
  if(sig===dustSignature)return FACTORY;
  return EDIT;
}
function readIndex(list){
  if(list==null)return [];
  if(!Array.isArray(list)||list.some(k=>!k||typeof k.id!=='string'||typeof k.name!=='string'||typeof k.sig!=='string'))throw new Error('Cannot read the kit library.');
  return list.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));
}
async function fetchIndex(){
  return readIndex(await tapeStore(undefined,KIT_INDEX));
}
function libraryWrite(name,replace,remove=false,source={rows:kit,slots:mixer.slots}){
  const {rows,slots}=source;
  const id=replace?.id||crypto.randomUUID(),meta={id,name,sig:signature(rows,slots)};
  const samples=rows.map((s,i)=>!s?null:isStock(s,i)?s.key:{name:s.name,key:s.key,bytes:s.bytes});
  const entry={samples,slots:M.clone(slots)};
  return studioStore('readwrite',(store,done,fail)=>{
    const query=store.get(KIT_INDEX);
    query.onsuccess=()=>{
      try{
        const index=readIndex(query.result);
        const existing=index.find(k=>nameKey(k.name)===nameKey(name));
        if(existing?.id!==replace?.id||existing?.sig!==replace?.sig){
          kitIndex=index;
          throw new Error('This kit changed in another tab. Check its name and try again.');
        }
        const next=index.filter(k=>k.id!==id);
        if(remove)store.delete('ds13:'+id);
        else{store.put(entry,'ds13:'+id);next.push(meta);}
        store.put(next,KIT_INDEX);done({meta,index:readIndex(next)});
      }catch(e){fail(e);}
    };
  });
}
async function fetchKit(id){
  if(id===FACTORY){
    if(factory.length!==M.drumNames.length||factory.some(s=>!s))throw new Error('Dust ’79 is unavailable. Reload the studio.');
    return {rows:factory.slice(),slots:M.mixerDefaults().slots,ref:null};
  }
  const meta=kitMeta(id),data=await tapeStore(undefined,'ds13:'+id);
  if(!meta||!data)throw new Error('That kit is no longer in this browser.');
  if(!Array.isArray(data.samples)||data.samples.length!==M.drumNames.length||
    !M.validMixer({...M.mixerDefaults(),slots:data.slots}))throw new Error('Invalid kit settings.');
  const rows=await Promise.all(data.samples.map(async(s,i)=>{
    if(s===null)return null;
    if(s===factoryKey(i)&&factory[i])return factory[i];
    if(!s||typeof s.key!=='string'||s.key===factoryKey(i))throw new Error('A saved sample is missing.');
    if(kit[i]?.key===s.key)return kit[i];
    return decodeSlot(s.name,s.bytes,s.key);
  }));
  if(signature(rows,data.slots)!==meta.sig)throw new Error('The saved kit changed. Select it again.');
  return {rows,slots:data.slots,ref:{id,name:meta.name}};
}
// A portable project always owns its audio. Only link it to a local preset
// when every sample matches, even if another computer used the same name.
async function identifyKit(name,rows){
  if(typeof name!=='string'||!name.trim())return null;
  const meta=kitIndex.find(k=>k.name===name);
  if(meta)try{
    const data=await tapeStore(undefined,'ds13:'+meta.id);
    const matches=rows.every((s,i)=>{
      const sample=data.samples[i];
      if(!s)return sample===null;
      if(isStock(s,i))return sample===s.key;
      return sample?.name===s.name&&s.bytes.length===sample.bytes.length&&s.bytes.every((v,j)=>v===sample.bytes[j]);
    });
    if(matches){
      rows.forEach((s,i)=>{if(s&&!isStock(s,i))s.key=data.samples[i].key;});
      return {id:meta.id,name};
    }
  }catch{}
  return {name:name.slice(0,48)};
}
// Use the same database as tapes, without putting large sample buffers into localStorage.
function studioStore(mode,task){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('ghost-studio-79-notes',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('reels');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('reels',mode);
      let result,failure;
      const fail=e=>{failure=e;tx.abort();};
      tx.oncomplete=()=>{db.close();resolve(result);};
      tx.onabort=()=>{db.close();reject(failure||tx.error);};
      try{task(tx.objectStore('reels'),value=>{result=value;},fail);}catch(e){fail(e);}
    };
  });
}
function tapeStore(value,slot='current'){
  return studioStore(value===undefined?'readonly':'readwrite',(store,done)=>{
    const op=value===undefined?store.get(slot):value===null?store.delete(slot):store.put(value,slot);
    op.onsuccess=()=>done(op.result);
  });
}

// DS–13 portable kit v1. The original files follow the UTF-8 directory
// in row order. No local keys or URLs are needed to recover a sound.
const KIT_MAGIC='S79KIT01', KIT_PREFIX=44, KIT_EXT='.s79kit';
const tidyName=s=>s.trim().replace(/\s+/g,' ');
const fileStem=s=>s.replace(/[/\\:*?"<>|\u0000-\u001f]/g,'-').replace(/^[. ]+|[. ]+$/g,'')||'Studio 79';
const basename=s=>s.split(/[/\\]/).pop()||'Sample';
const isReserved=name=>[nameKey(DUST),'dust79','custom'].includes(nameKey(name));
function uniqueName(name){
  const taken=n=>isReserved(n)||kitIndex.some(k=>nameKey(n)===nameKey(k.name));
  let candidate=name;
  for(let n=2;taken(candidate);n++){
    const suffix=' ('+n+')';
    candidate=name.slice(0,48-suffix.length).trimEnd()+suffix;
  }
  return candidate;
}
async function kitDigest(bytes){
  if(!crypto.subtle)throw new Error('Open Studio 79 from the local file, localhost or HTTPS to use kit files.');
  return new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
}
const digestHex=async bytes=>Array.from(await kitDigest(bytes),n=>n.toString(16).padStart(2,'0')).join('');
async function packKit(name,rows,slots,controls){
  const samples=[],audio=[];
  for(const s of rows){
    if(!s){samples.push(null);continue;}
    samples.push({name:basename(s.name),size:s.bytes.length,sha256:await digestHex(s.bytes)});
    audio.push(s.bytes);
  }
  const directory=new TextEncoder().encode(JSON.stringify({name,samples,slots,controls}));
  const prefix=new Uint8Array(KIT_PREFIX);
  prefix.set(new TextEncoder().encode(KIT_MAGIC));
  new DataView(prefix.buffer).setUint32(8,directory.length,true);
  prefix.set(await kitDigest(directory),12);
  return new Blob([prefix,directory,...audio],{type:'application/octet-stream'});
}
async function unpackKit(file,progress){
  const read=async(start,size)=>new Uint8Array(await file.slice(start,start+size).arrayBuffer());
  const prefix=await read(0,KIT_PREFIX);
  if(prefix.length!==KIT_PREFIX||new TextDecoder().decode(prefix.subarray(0,8))!==KIT_MAGIC){
    throw new Error('Choose a Studio 79 .s79kit file. For a project, use Open in the main toolbar.');
  }
  const length=new DataView(prefix.buffer).getUint32(8,true);
  let offset=KIT_PREFIX+length;
  if(!length||length>65536||offset>file.size)throw new Error('The kit file is incomplete.');
  const directory=await read(KIT_PREFIX,length),digest=await kitDigest(directory);
  if(!digest.every((v,i)=>v===prefix[i+12]))throw new Error('The kit directory is damaged.');
  let data;
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(directory));}
  catch{throw new Error('The kit directory could not be read.');}
  const {name,samples,slots,controls}=data||{};
  const bad=()=>{throw new Error('This file does not contain a valid DS–13 kit.');};
  if(typeof name!=='string'||!nameKey(name)||name.length>48||!Array.isArray(samples)||
    samples.length!==M.drumNames.length||!controls||!M.validMixer({synthMute:false,
      drumLevel:controls.drumLevel,velocity:controls.velocity,drumMute:controls.drumMute,slots}))bad();
  let expected=offset;
  for(const s of samples){
    if(s===null)continue;
    if(!s||typeof s.name!=='string'||!s.name||s.name.length>512||typeof s.sha256!=='string'||
      !/^[0-9a-f]{64}$/.test(s.sha256)||!Number.isSafeInteger(s.size)||s.size<1||s.size>file.size-expected)bad();
    expected+=s.size;
  }
  if(expected!==file.size)throw new Error('The size of this kit does not match its sample list.');
  const rows=[];
  for(const [i,s] of samples.entries()){
    if(progress)progress(i);
    if(!s){rows.push(null);continue;}
    const bytes=await read(offset,s.size);offset+=s.size;
    if(await digestHex(bytes)!==s.sha256)throw new Error('The '+M.drumNames[i]+' sample is damaged.');
    const stock=factory[i];
    if(stock&&stock.name===s.name&&bytes.length===stock.bytes.length&&bytes.every((v,j)=>v===stock.bytes[j])){
      rows.push(stock);
    }else{
      try{rows.push(await decodeSlot(basename(s.name),bytes));}
      catch{throw new Error('Cannot decode '+M.drumNames[i]+' in this browser. Try a browser that supports this sample format.');}
    }
  }
  // Copy only drum settings, never the receiving studio's synth, song or wiring.
  const {drumLevel,velocity,drumMute}=controls;
  return {name:tidyName(name),rows,slots:slots.map(({level,tune,pan})=>({level,tune,pan})),
    controls:{drumLevel,velocity,drumMute}};
}

let kitOptions='';
function showMemory(){
  const menu=$('kitSelect'),value=currentMemory(),edited=value===EDIT;
  const working=kitRef?.name?kitRef.name+' *':'Custom';
  const options=JSON.stringify([edited,working,kitIndex.map(k=>[k.id,k.name])]);
  if(options!==kitOptions){
    kitOptions=options;
    const items=[new Option(DUST,FACTORY),...kitIndex.map(k=>new Option(k.name,k.id))];
    if(edited)items.unshift(new Option(working,EDIT));
    menu.replaceChildren(...items);
  }
  menu.value=value;
  menu.title=(edited?'Unsaved kit · ':'Choose a drum kit · ')+menu.selectedOptions[0].textContent;
  $('kitDisplay').classList.toggle('edited',edited);
  $('importKit').disabled=$('exportKit').disabled=menu.disabled=$('saveKit').disabled=bootingKit||kitBusy;
}
async function syncLibrary(){
  try{
    const list=await fetchIndex();
    if(kitBusy||bootingKit||$('kitDialog').open||$('kitFileDialog').open)return;
    kitIndex=list;showMemory();
  }catch{}
}
window.addEventListener('focus',syncLibrary);
async function switchKit(id,staged=null){
  if(kitBusy||id===EDIT)return;
  kitBusy=true;refreshSampler();
  try{
    // Leave the playing kit intact while the next one's files decode.
    const incoming=staged?.ref.id===id&&kitMeta(id)?.sig===signature(staged.rows,staged.slots)?staged:await fetchKit(id);
    remember();
    if(!playing)stopHits();
    kit=incoming.rows;mixer.slots=incoming.slots;kitRef=incoming.ref;
    if(incoming.controls){
      const {drumLevel,drumMute,velocity}=incoming.controls;
      mixer.drumLevel=drumLevel;mixer.drumMute=drumMute;mixer.velocity=velocity;
      refreshSwitch();
    }
    mixDrums();storeKit();persist();
    status((kitRef?.name||DUST)+' loaded.');
  }catch(e){
    status('Kit unchanged. '+(e.message||'Could not open this kit.'));
    try{kitIndex=await fetchIndex();}catch{}
  }finally{kitBusy=false;refreshSampler();}
}
const kitDialog=$('kitDialog');
function kitFormBusy(on){
  kitDialogState.busy=on;
  for(const el of $('kitForm').elements)el.disabled=on;
}
function kitMessage(text){
  $('kitError').textContent=text;$('kitError').hidden=!text;
  $('kitInput').setAttribute('aria-invalid',String(!!text));
}
function editKitName(){
  const state=kitDialogState,meta=kitMeta(kitRef?.id);
  state.action='save';state.replace=null;
  $('kitHeading').textContent=state.next?'Save before switching?':'Save kit as';
  $('kitInfo').textContent=state.next?'Your kit has unsaved changes. Save it before loading '+kitLabel(state.next)+'?':
    'Keep these 13 rows together, including empty slots and each drum’s level, tuning and pan.';
  $('namePlate').hidden=false;
  $('kitNote').textContent=state.staged?'The imported kit is in your library. Cancel to keep playing the current kit.':'Saved in this browser. Use Export kit for a file you can share.';
  $('kitAlt').hidden=!state.next&&!meta;
  $('kitAlt').textContent=state.next?'Switch without saving':'Remove saved kit…';
  $('kitCancel').textContent='Cancel';
  $('kitCommit').textContent=state.next?'Save & switch':'Save kit';
  $('kitCommit').classList.remove('danger');
  kitMessage('');
}
function nameKit(next=null,staged=null){
  if(kitBusy||kitDialog.open)return;
  kitDialogState={next,staged,busy:false};
  $('kitInput').value=kitRef?.name||'';
  editKitName();kitDialog.showModal();$('kitInput').focus();$('kitInput').select();
}
function confirmKit(meta,remove=false){
  const state=kitDialogState;
  state.action=remove?'remove':'replace';state.replace=meta;
  $('kitHeading').textContent=remove?'Remove saved kit?':'Replace saved kit?';
  $('kitInfo').textContent=remove?'Remove “'+meta.name+'” from this browser? The sounds in your current project will stay loaded.':
    '“'+meta.name+'” is already in your library. Replace its sounds and controls with the current kit?';
  $('kitNote').textContent=remove?'This removes the saved copy from the kit menu.':'Go back and use a different name to keep both kits.';
  $('namePlate').hidden=$('kitAlt').hidden=true;
  $('kitCancel').textContent='Back';
  $('kitCommit').textContent=remove?'Remove kit':state.next?'Replace & switch':'Replace kit';
  $('kitCommit').classList.toggle('danger',remove);
  kitMessage('');$('kitCancel').focus();
}
$('kitSelect').onchange=e=>{
  const next=e.target.value,current=currentMemory();
  if(next===current||kitBusy)return;
  e.target.value=current;
  if(current===EDIT)nameKit(next);else switchKit(next);
};
$('saveKit').onclick=()=>nameKit();
$('kitInput').oninput=()=>kitMessage('');
kitDialog.onclose=()=>{if(!kitDialog.open)kitDialogState=null;};
kitDialog.oncancel=e=>{if(kitDialogState?.busy)e.preventDefault();};
$('kitCancel').onclick=()=>{
  if(kitDialogState.action==='save')kitDialog.close();
  else{editKitName();$('kitInput').focus();$('kitInput').select();}
};
$('kitAlt').onclick=()=>{
  const {next,staged}=kitDialogState;
  if(next){kitDialog.close();switchKit(next,staged);}
  else confirmKit(kitMeta(kitRef.id),true);
};
$('kitForm').onsubmit=async e=>{
  e.preventDefault();
  const state=kitDialogState;
  if(state.busy)return;
  const remove=state.action==='remove';
  const name=state.replace?.name||$('kitInput').value.trim().replace(/\s+/g,' ');
  if(!name||!nameKey(name)){
    kitMessage('Enter a name for this kit.');$('kitInput').focus();return;
  }
  if(isReserved(name)){
    kitMessage('Choose a different name. That label belongs to the studio.');$('kitInput').select();return;
  }
  const same=kitIndex.find(k=>nameKey(k.name)===nameKey(name));
  if(!state.replace&&same){
    if(same.sig===signature(kit,mixer.slots)){
      kitRef={id:same.id,name:same.name};showMemory();persist();kitDialog.close();
      if(state.next)await switchKit(state.next,state.staged);else status(same.name+' is already saved.');
      return;
    }
    confirmKit(same);return;
  }
  kitFormBusy(true);
  try{
    const {meta,index}=await libraryWrite(name,state.replace,remove);
    kitIndex=index;kitRef=remove?null:{id:meta.id,name};
    showMemory();persist();
  }catch(error){
    kitFormBusy(false);editKitName();showMemory();
    kitMessage(error.name==='QuotaExceededError'?'Browser storage is full. Save your project to keep these sounds.':
      error.message?.includes('another tab')?error.message:'Could not save the kit library. Your current sounds are still loaded.');
    return;
  }
  kitFormBusy(false);kitDialog.close();
  if(state.next)await switchKit(state.next,state.staged);
  else status(remove?'Saved copy removed. Current sounds kept.':name+' saved to your kit library.');
};

const fileDialog=$('kitFileDialog');
let transfer=null;
function drumSettings(){
  const {drumLevel,velocity,drumMute}=mixer;
  return {drumLevel,velocity,drumMute};
}
function kitFileError(message){
  $('transferError').hidden=!message;
  $('transferError').textContent=message;
}
function transferBusy(busy){
  transfer.busy=busy;
  for(const el of $('transferForm').elements)el.disabled=busy;
  $('transferSubmit').textContent=busy?(transfer.importing?'Importing…':'Packing…'):(transfer.importing?'Import kit':'Download kit');
}
function startTransfer(importing){
  transfer={importing,busy:false};
  transferBusy(false);kitFileError('');
  $('transferDetail').hidden=$('transferSubmit').hidden=importing;
  $('transferTitle').textContent=importing?'Import kit':'Export kit';
  $('transferInfo').textContent=importing?'Checking the kit file…':'Download all 13 rows with the original audio files, empty slots and drum settings.';
  $('transferCancel').textContent='Cancel';
  $('drumRecall').hidden=!importing;
  $('useLevels').checked=true;
  fileDialog.showModal();
  return transfer;
}
function showTransfer(source){
  const importing=transfer.importing,{rows,controls}=source,count=rows.filter(Boolean).length;
  const size=rows.reduce((sum,s)=>sum+(s?.bytes.length||0),0);
  transfer.source=source;
  const name=importing?uniqueName(source.name):source.name;
  $('transferDetail').hidden=$('transferSubmit').hidden=false;
  $('transferName').value=name;
  $('transferCount').textContent=count+' / '+rows.length+' sounds';
  $('transferSize').textContent=size>=1000000?(size/1000000).toFixed(2)+' MB':Math.ceil(size/1000)+' KB';
  $('transferRows').replaceChildren(...rows.map((s,i)=>{
    const lamp=document.createElement('span');
    lamp.textContent=String(i+1).padStart(2,'0');lamp.classList.toggle('present',!!s);
    lamp.title=M.drumNames[i]+' · '+(s?.name||'Empty');return lamp;
  }));
  if(importing){
    $('transferInfo').textContent='Add this kit to your library and load it on the current pattern. Your hits and patch cables stay in place.';
    $('transferNote').textContent=name!==source.name?'That name is taken. A new copy will keep both kits.':'The original sounds, level, tuning and pan will load together.';
    $('drumSettings').textContent='Restore drum mix ('+Math.round(controls.drumLevel*100)+'%), mute ('+(controls.drumMute?'on':'off')+') and draw velocity ('+controls.velocity+').';
  }else{
    $('transferNote').textContent='One .s79kit file includes sample names and audio. Your patterns, synth and tape stay in the studio.';
  }
  $('transferName').focus();$('transferName').select();
}
function exportCurrentKit(){
  if(kitBusy||bootingKit||fileDialog.open)return;
  const name=currentMemory()===FACTORY?DUST:kitRef?.name||'My kit';
  startTransfer(false);
  showTransfer({name,rows:kit,slots:M.clone(mixer.slots),controls:drumSettings()});
}
$('exportKit').onclick=exportCurrentKit;
$('importKit').onclick=()=>{
  if(kitBusy||bootingKit||fileDialog.open)return;
  $('kitFromDisk').value='';$('kitFromDisk').click();
};
$('kitFromDisk').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file||kitBusy||fileDialog.open)return;
  const task=startTransfer(true);
  try{
    const data=await unpackKit(file,i=>{
      if(task!==transfer||!fileDialog.open)throw new Error('Cancelled');
      $('transferInfo').textContent='Checking sound '+(i+1)+' of '+M.drumNames.length+'…';
    });
    const list=await fetchIndex();
    if(task!==transfer||!fileDialog.open)return;
    kitIndex=list;showMemory();showTransfer(data);
  }catch(error){
    if(task!==transfer||!fileDialog.open)return;
    $('transferInfo').textContent='Your kit and library are unchanged.';
    $('transferCancel').textContent='Close';
    kitFileError(error.message||'Could not read this kit.');
  }
};
$('transferName').oninput=()=>kitFileError('');
$('transferCancel').onclick=()=>fileDialog.close();
fileDialog.oncancel=e=>{if(transfer?.busy)e.preventDefault();};
fileDialog.onclose=()=>{if(!fileDialog.open)transfer=null;};
$('transferForm').onsubmit=async e=>{
  e.preventDefault();
  if(!transfer?.source||transfer.busy)return;
  const {source,importing}=transfer;
  const name=tidyName($('transferName').value);
  if(!nameKey(name)){
    kitFileError('Give your kit a name.');$('transferName').focus();return;
  }
  if(importing&&uniqueName(name)!==name){
    kitFileError('That name is in use. Enter a new name to keep both kits.');$('transferName').select();return;
  }
  kitFileError('');transferBusy(true);
  if(!importing){
    try{
      const blob=await packKit(name,source.rows,source.slots,source.controls);
      download(blob,fileStem(name)+KIT_EXT);
      fileDialog.close();status('Kit download started · '+fileStem(name)+KIT_EXT);
    }catch(error){transferBusy(false);kitFileError(error.message||'Could not prepare the kit file.');}
    return;
  }
  try{
    // Commit once, only after every embedded sample was verified and decoded.
    const {index,meta}=await libraryWrite(name,null,false,source);
    const incoming={rows:source.rows,slots:source.slots,ref:{id:meta.id,name},controls:$('useLevels').checked?source.controls:null};
    kitIndex=index;showMemory();fileDialog.close();
    if(currentMemory()===EDIT)nameKit(meta.id,incoming);
    else await switchKit(meta.id,incoming);
  }catch(error){
    transferBusy(false);
    kitFileError(error.name==='QuotaExceededError'?'There is not enough browser storage to import this kit.':
      error.message||'The kit could not be added to this library.');
  }
};

async function readKit(entries){
  if(entries==null)return M.drumNames.map(()=>null);
  if(!Array.isArray(entries)||entries.length!==M.drumNames.length)throw new Error('Invalid drum kit.');
  const result=[];
  for(const [i,s] of entries.entries()){
    if(!s){result.push(null);continue;}
    if(factory[i]&&s.audio===factorySounds[i].audio&&s.name===factorySounds[i].name){
      result.push(factory[i]);continue;
    }
    result.push(await decodeSlot(s.name,decodeTape(s.audio)));
  }
  return result;
}
async function restoreKit(keys,initialized){
  kitBusy=true;refreshSampler();
  try{
    factory=await Promise.all(factorySounds.map(async({name,audio},i)=>{
      try{return await decodeSlot(name,decodeTape(audio),factoryKey(i));}catch{return null;}
    }));
    try{kitIndex=await fetchIndex();}catch{kitIndex=[];}
    const userKey=(id,i)=>id&&id!==factoryKey(i);
    let stored;
    if(Array.isArray(keys)&&keys.some(userKey)){
      try{stored=await tapeStore(undefined,'kit');}catch{}
      // If autosaving was interrupted, the library still owns a separate copy.
      if(kitMeta(kitRef?.id)&&keys.some((k,i)=>userKey(k,i)&&stored?.[i]?.key!==k)){
        try{
          const named=await tapeStore(undefined,'ds13:'+kitRef.id);
          stored=keys.map((k,i)=>stored?.[i]?.key===k?stored[i]:named?.samples?.[i]);
        }catch{}
      }
    }
    let missing=false;
    const loaded=await Promise.all(factory.map(async(sound,i)=>{
      const id=keys?.[i];
      if(userKey(id,i)){
        const custom=stored?.[i];
        if(custom?.key===id){
          try{return await decodeSlot(custom.name,custom.bytes,id);}catch{}
        }
        missing=true;
        return null;
      }
      return id||!initialized?sound:null;
    }));
    // The first undo snapshot can be taken while samples are still decoding.
    // Populate that same array now. Subsequent edits copy it before changing a row.
    kit.splice(0,kit.length,...loaded);
    if(missing)status('Some samples are missing here. Open your saved project to restore them.');
    else if(factory.some(s=>!s))status('Some Dust ’79 sounds could not load. Try reloading the studio.');
  }finally{
    kitBusy=false;bootingKit=false;refreshSampler();
  }
}
$('restoreSlot').onclick=()=>{
  const r=activeDrum;
  if(kitBusy||!factory[r]||isStock(kit[r],r))return;
  remember();stopHits(r);kit=kit.slice();kit[r]=factory[r];
  storeKit();persist();refreshSampler();status(M.drumNames[r]+' restored from Dust ’79.');
};
let slotToLoad=0;
function loadDrum(r){
  if(kitBusy){status('Finishing the current sample load.');return;}
  selectDrum(r);slotToLoad=r;
  $('drumFile').value='';$('drumFile').click();
}
$('drumFile').onchange=async()=>{
  const file=$('drumFile').files[0],r=slotToLoad;
  if(!file||kitBusy)return;
  kitBusy=true;refreshSampler();
  try{
    const sample=await decodeSlot(file.name,new Uint8Array(await file.arrayBuffer()));
    remember();stopHits(r);kit=kit.slice();kit[r]=sample;storeKit();persist();
    status(M.drumNames[r]+' loaded. Tap a step to place a hit.');
  }catch(e){status(e.message);}
  finally{kitBusy=false;$('drumFile').value='';refreshSampler();}
};
