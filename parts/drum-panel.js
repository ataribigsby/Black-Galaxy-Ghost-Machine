'use strict';
// THE DRUM PANEL: the sampler, the hit grid and its keys.
let drumClip=null,synthClip=null;
const drumLabels=[],pads=[],drumSteps=[],padGrid=$('beatGrid');
const rowHits=r=>currentPattern().hits[r];
const selectedVelocity=()=>selectedHit&&selectedHit.owner===currentPattern()?rowHits(activeDrum)[selectedHit.step]||mixer.velocity:mixer.velocity;

$('ejectSlot').onclick=()=>{
  if(!kit[activeDrum]||kitBusy)return;
  remember();stopHits(activeDrum);kit=kit.slice();kit[activeDrum]=null;
  storeKit();persist();refreshSampler();status('Sample unloaded. The hits are still in your pattern.');
};
$('loadSlot').onclick=()=>loadDrum(activeDrum);
$('testSlot').onclick=$('hitMonitor').onclick=()=>previewHit(activeDrum,selectedVelocity());
function drawSample(){
  const canvas=$('sampleWave'),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,y=h/2;
  g.clearRect(0,0,w,h);g.lineWidth=1;g.strokeStyle='#7addc33a';g.beginPath();
  for(let i=0;i<=w;i+=w/16){g.moveTo(i,0);g.lineTo(i,h);}
  for(let i=0;i<=h;i+=h/4){g.moveTo(0,i);g.lineTo(w,i);}g.stroke();
  const audio=kit[activeDrum]?.buffer;
  g.fillStyle='#86ede1';
  if(!audio){g.fillRect(0,y-1,w,2);return;}
  const data=audio.getChannelData(0),step=data.length/w;
  for(let x=0;x<w;x++){
    let lo=0,hi=0,end=Math.min(data.length,Math.ceil((x+1)*step));
    for(let i=Math.floor(x*step);i<end;i+=Math.max(1,Math.floor(step/200))){hi=Math.max(hi,data[i]);lo=Math.min(lo,data[i]);}
    g.fillRect(x,y-hi*y*.92,1,Math.max(1,(hi-lo)*y*.92));
  }
}

// Build from the top down. Sound IDs and saved hits still count up from Kick.
for(const [r,name] of [...M.drumNames.entries()].reverse()){
  const line=document.createElement('div'),slot=document.createElement('button'),listen=document.createElement('button');
  slot.textContent=name;slot.className='loadName';slot.setAttribute('aria-label','Load '+name+' sample');
  slot.onclick=()=>loadDrum(r);
  listen.className='rowMonitor';listen.setAttribute('aria-label','Select and audition '+name);
  listen.title='Select and audition '+name;
  listen.onclick=()=>{selectDrum(r);if(kit[r])previewHit(r);};
  line.append(slot,listen);$('kitNames').append(line);drumLabels[r]=line;
  for(let c=0;c<COLS;c++){
    const b=document.createElement('button');
    b.className='cell beat'+(Math.floor(c/4)%2?' alt':'');
    b.dataset.drum=r;b.dataset.offset=c;b.tabIndex=!r&&!c?0:-1;
    padGrid.append(b);pads[r*COLS+c]=b;
  }
}
for(let c=0;c<COLS;c++){
  const text=document.createElement('span');drumSteps.push(text);$('beatSteps').append(text);
}
const slotKnobs=[
  ['level','Level',0,1,.01,.8,v=>Math.round(v*100)+'%'],
  ['tune','Tune',-24,24,1,0,v=>(v>0?'+':'')+v+' st'],
  ['pan','Pan',-1,1,.01,0,v=>v===0?'Center':(v<0?'L ':'R ')+Math.round(Math.abs(v)*100)]
];
for(const [field,name,min,max,step,value,fmt] of slotKnobs){
  const wrap=document.createElement('label'),title=document.createElement('span'),dial=document.createElement('input'),out=document.createElement('output');
  wrap.className='control';wrap.htmlFor='slot-'+field;title.textContent=name;
  Object.assign(dial,{id:wrap.htmlFor,type:'range',min,max,step,value});
  dial.setAttribute('aria-label','Sample '+name.toLowerCase());out.id=dial.id+'Value';out.htmlFor=dial.id;out.value=fmt(value);
  dial.oninput=()=>{mixer.slots[activeDrum][field]=+dial.value;out.value=fmt(+dial.value);mixDrums();showMemory();persist();};
  dial.addEventListener('pointerdown',remember);dial.addEventListener('keydown',remember);dial.addEventListener('dblclick',remember);
  wrap.append(title,out,dial);$('slotControls').append(wrap);
}
function flashHit(r){
  const line=drumLabels[r];
  if(!line||!drumPanel||reduced.matches)return;
  clearTimeout(line.flashTimer);line.classList.add('fired');
  line.flashTimer=setTimeout(()=>line.classList.remove('fired'),105);
}
function displayDrum(i){
  return isStock(kit[i],i)&&i>=11?(i===11?'Clap':'Rim click'):M.drumNames[i];
}
function refreshSampler(){
  const slot=kit[activeDrum];
  $('slotTitle').textContent=displayDrum(activeDrum);
  $('sampleTime').textContent=kitBusy?'LOADING':slot?slot.buffer.duration.toFixed(2)+' s':'EMPTY';
  $('fileName').textContent=slot?.name||'Choose a sound file';
  $('fileName').title=slot?.name||'';
  $('loadSlot').disabled=kitBusy;
  $('restoreSlot').disabled=kitBusy||!factory[activeDrum]||isStock(slot,activeDrum);
  showMemory();
  $('testSlot').disabled=$('hitMonitor').disabled=$('ejectSlot').disabled=!slot||kitBusy;
  $('kitStatus').textContent=kit.filter(Boolean).length+' / '+kit.length;
  for(const [i,line] of drumLabels.entries()){
    line.classList.toggle('selected',i===activeDrum);line.classList.toggle('loaded',!!kit[i]);
    const displayName=displayDrum(i);
    line.firstChild.textContent=displayName;
    line.firstChild.setAttribute('aria-label','Load '+displayName+' sample');
    line.lastChild.setAttribute('aria-label','Select and audition '+displayName);
    line.lastChild.title='Select and audition '+displayName;
    line.lastChild.disabled=kitBusy;
    line.firstChild.title='Load '+displayName+(kit[i]?' · '+kit[i].name:'');
    line.firstChild.disabled=kitBusy;
  }
  for(const [field,,,,,,fmt] of slotKnobs){
    const value=mixer.slots[activeDrum][field];
    $('slot-'+field).disabled=kitBusy;
    $('slot-'+field).value=value;$('slot-'+field+'Value').value=fmt(value);
  }
  syncDials($('slotControls'));drawSample();renderHits();refreshLoops();
}
function updateHitStrip(){
  const v=selectedVelocity(),d=mixer.drumLevel;
  $('hitForce').value=v;$('hitForceVal').value=v;
  $('drumVolume').value=Math.round(d*100);$('drumVolumeVal').value=Math.round(d*100)+'%';
  const p=currentPattern(),n=M.count(p.hits);
  $('hitCount').textContent=n+(n===1?' hit':' hits');
  $('clearRow').disabled=!Object.keys(rowHits(activeDrum)).length;
  $('clearRow').title='Clear all '+M.drumNames[activeDrum]+' hits in this pattern';
  const bar=p.page+1;
  $('copyBar').title='Copy all drum rows in bar '+bar+' (steps '+rangeText(p.page)+')';
  $('pasteBar').disabled=!drumClip;
  $('pasteBar').title=!drumClip?'Copy a drum bar first':drumClip.empty?
    'Clear drum hits in bar '+bar+' with the copied empty bar':
    'Replace the drums in bar '+bar+' with the hits and velocities from bar '+(drumClip.page+1);
  if(drumClip){
    $('hitHint').textContent=drumClip.empty?'Empty bar copied. Paste clears the drums in bar '+bar+'.':
      p.page>=p.bars?'Paste drums to extend the loop to '+barText(bar)+'.':
      'Paste replaces only the drums in bar '+bar+'.';
    return;
  }
  $('hitHint').textContent=p.page>=p.bars?'Draw here to extend the loop to '+barText(bar)+'.':
    !kit[activeDrum]?'Click '+M.drumNames[activeDrum]+' to load a sample. Empty rows stay silent.':
    'Tap to add or erase. Drag a hit up or down for velocity.';
}
function renderHits(){
  window.SecondScreens?.changed();
  const p=currentPattern(),first=columnStart();
  if(selectedHit&&(selectedHit.owner!==p||selectedHit.step<first||selectedHit.step>=first+COLS||!rowHits(activeDrum)[selectedHit.step]))selectedHit=null;
  padGrid.setAttribute('aria-label','Drum steps '+spanText(first)+'. Enter toggles a hit. Shift and up or down change velocity.');
  drumSteps.forEach((label,i)=>label.textContent=first+i+1);
  markBeats(pads,first);
  $('beatSteps').classList.toggle('threeDigits',first+COLS>=100);
  pads.forEach((b,i)=>{
    const r=Math.floor(i/COLS),step=first+i%COLS,v=p.hits[r][step];
    b.setAttribute('aria-label',displayDrum(r)+', step '+(step+1)+(v?', velocity '+v:''));
    b.setAttribute('aria-pressed',String(!!v));
    b.classList.toggle('chosenHit',!!v&&r===activeDrum&&selectedHit?.step===step);
    b.classList.toggle('inactiveBar',step>=M.span(p));
    if(v)b.style.setProperty('--strike',(v/127).toFixed(3));
  });
  showHitColumn();updateHitStrip();
}
function showHitColumn(){
  if(!drumPanel)return;
  const now=patternStep(),local=now<0?-1:now-columnStart();
  drumSteps.forEach((label,i)=>label.classList.toggle('current',local===i));
  for(const b of padGrid.querySelectorAll('.playhead'))b.classList.remove('playhead');
  if(local>=0&&local<COLS)for(let r=0;r<ROWS;r++)pads[r*COLS+local].classList.add('playhead');
}
function selectDrum(r,step=null){
  activeDrum=r;selectedHit=step===null?null:{owner:currentPattern(),step};refreshSampler();
}

let beatDrag=null,drumFader=false;
function beatFocus(b){
  const last=padGrid.querySelector('[tabindex="0"]');if(last)last.tabIndex=-1;
  b.tabIndex=0;b.focus({preventScroll:true});
}
function beatEdit(action){
  if(!action.changed){remember();action.changed=true;}
}
function writeBeat(action,b,erase){
  const r=+b.dataset.drum,c=columnStart()+(+b.dataset.offset);
  if(action.seen.has(b))return;
  action.seen.add(b);
  if(erase?!rowHits(r)[c]:!!rowHits(r)[c])return;
  beatEdit(action);
  if(erase)delete rowHits(r)[c];
  else{rowHits(r)[c]=mixer.velocity;extendFor(c,{length:1});}
  selectDrum(r,erase?null:c);
  showRanges();
}
function changeVelocity(v){
  mixer.velocity=Math.max(1,Math.min(127,Math.round(v)));
  if(selectedHit)rowHits(activeDrum)[selectedHit.step]=mixer.velocity;
  renderHits();
}
function endBeat(e){
  const a=beatDrag;
  if(!a||(e?.pointerId!==undefined&&a.id!==e.pointerId))return;
  beatDrag=null;
  if(padGrid.hasPointerCapture(a.id))padGrid.releasePointerCapture(a.id);
  if(e?.type==='pointerup'&&a.kind==='held')writeBeat(a,a.cell,true);
  if(a.changed)persist();
  if(e?.type==='pointerup'&&a.kind!=='erase'&&selectedHit&&!playing&&kit[activeDrum])previewHit(activeDrum,selectedVelocity());
}
padGrid.onpointerdown=e=>{
  const b=e.target.closest('.beat');
  if(!b||e.button!==0||!e.isPrimary||beatDrag)return;
  e.preventDefault();beatFocus(b);
  const r=+b.dataset.drum,c=columnStart()+(+b.dataset.offset),v=rowHits(r)[c];
  const kind=e.shiftKey?'erase':v?'held':'paint';
  const a=beatDrag={id:e.pointerId,kind,x:e.clientX,y:e.clientY,v,cell:b,seen:new Set()};
  padGrid.setPointerCapture(a.id);
  if(kind==='held')selectDrum(r,c);
  else writeBeat(a,b,kind==='erase');
};
padGrid.onpointermove=e=>{
  const a=beatDrag;if(!a||a.id!==e.pointerId)return;
  const dx=e.clientX-a.x,dy=e.clientY-a.y;
  if(a.kind==='held'){
    if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;
    if(Math.abs(dy)>Math.abs(dx))a.kind='velocity';
    else{a.kind='erase';writeBeat(a,a.cell,true);}
  }
  if(a.kind==='velocity'){beatEdit(a);changeVelocity(a.v-dy);return;}
  const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.beat');
  if(hit)writeBeat(a,hit,a.kind==='erase');
};
for(const event of ['pointerup','pointercancel','lostpointercapture'])padGrid.addEventListener(event,endBeat);
window.addEventListener('blur',endBeat);
padGrid.onclick=e=>{
  const b=e.target.closest('.beat');if(e.detail!==0||!b)return;
  const erase=b.getAttribute('aria-pressed')==='true';
  writeBeat({seen:new Set()},b,erase);persist();
  if(!playing&&!erase&&kit[activeDrum])previewHit(activeDrum);
};
padGrid.onkeydown=e=>{
  const b=e.target.closest('.beat');if(!b||beatDrag)return;
  const r=+b.dataset.drum,c=columnStart()+(+b.dataset.offset),v=rowHits(r)[c];
  if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();if(v){writeBeat({seen:new Set()},b,true);persist();}return;
  }
  const move={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
  if(!move)return;
  e.preventDefault();const [dr,dc]=move;
  if(e.shiftKey&&dr&&v){remember();selectDrum(r,c);changeVelocity(v-dr);persist();return;}
  const next=Math.max(0,Math.min(M.STEPS-1,c+dc));
  if(next<columnStart()||next>=columnStart()+COLS)moveWindow(octave,Math.floor(next/COLS));
  beatFocus(pads[Math.max(0,Math.min(ROWS-1,r-dr))*COLS+next-columnStart()]);
};
for(const id of ['hitForce','drumVolume']){
  const f=$(id);
  f.oninput=()=>{
    if(!drumFader){remember();drumFader=true;}
    if(id==='hitForce')changeVelocity(+f.value);
    else{mixer.drumLevel=+f.value/100;mixDrums();updateHitStrip();}
    persist();
  };
  f.onchange=f.onblur=()=>{drumFader=false;};
}
$('copyBar').onclick=()=>{
  endBeat();squareUp();
  drumClip=M.copyDrumBar(currentPattern());
  $('barMemory').textContent=stepNumber(drumClip.page+1);
  $('barMemory').setAttribute('aria-label','Copied drum bar '+(drumClip.page+1));
  updateHitStrip();
  if(!drumClip.empty)$('hitHint').textContent='Bar '+(drumClip.page+1)+' copied. Choose another bar, then press Paste bar.';
};
$('pasteBar').onclick=()=>{
  if(!drumClip)return;
  endBeat();squareUp();
  const p=currentPattern(),bar=p.page+1;
  if(!M.pasteDrumBar(p,drumClip,remember)){
    $('hitHint').textContent='Bar '+bar+' already matches the copied drums.';
    return;
  }
  selectedHit=null;
  renderHits();showRanges();persist();
  $('hitHint').textContent=drumClip.empty?'Drums cleared in bar '+bar+'. Undo restores them.':
    'Drums pasted in bar '+bar+'. Choose another bar to repeat.';
};
$('clearRow').onclick=()=>{
  remember();currentPattern().hits[activeDrum]={};selectedHit=null;stopHits(activeDrum);
  renderHits();showRanges();persist();
};
