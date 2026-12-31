'use strict';
// THE NOTE GRID: drawing, selecting and copying synth notes, and the keyboard beside them.
let chosen=null;

// The editable window can span several bars and octaves. COLS and ROWS remain the model's single-bar units.
// Keep every pitch mounted. Only the time window needs to be rebuilt when it moves.
const gridRows=M.HEIGHT;
let gridCols=COLS;
const gridFirst=()=>Math.min(columnStart(),M.STEPS-gridCols);
// Keep the active bar for copy/paste even when the window backs up at the pattern end.
const viewShift=p=>p.page<M.PAGES-1&&Number.isInteger(p.shift)&&p.shift>0&&p.shift<COLS?p.shift:0;
const columnStart=()=>{const p=currentPattern();return p.page*COLS+viewShift(p);};
const LAST_VIEW=M.STEPS-COLS;
const pitchName=r=>noteNames[(M.HEIGHT-1-r)%12]+Math.floor((M.HEIGHT-1-r)/12+M.LOW);
const stepText=n=>n+(n===1?' step':' steps');
const barText=n=>n+(n===1?' bar':' bars');
const stepNumber=n=>String(n).padStart(2,'0');
const spanText=(first,count=COLS)=>stepNumber(first+1)+'–'+stepNumber(first+count);
const rangeText=page=>spanText(page*COLS);
const keyAtSelection=()=>chosen?.grid===pattern?pattern[chosen.r][chosen.c]:null;
const isChosen=(r,c)=>chosen?.grid===pattern&&chosen.r===r&&chosen.c===c;
const visibleCell=(r,c)=>cells[r*gridCols+Math.max(0,c-gridFirst())];
const barButtons=[];
for(let i=0;i<M.PAGES;i++){
  const opt=document.createElement('option');opt.value=i+1;opt.textContent=barText(i+1);
  $('barCount').append(opt);
  const b=document.createElement('button');
  b.type='button';b.textContent=i+1;
  b.addEventListener('click',()=>moveWindow(octave,i));
  $('barLamps').append(b);barButtons.push(b);
}
function showRanges(){
  const p=currentPattern(),page=p.page,first=gridFirst(),range=spanText(first,gridCols);
  noteZoom.syncPitch();
  $('pageLeft').disabled=$('stepLeft').disabled=first===0;
  $('pageRight').disabled=$('stepRight').disabled=first===M.STEPS-gridCols;
  $('stepRange').value=range;
  $('barCount').value=p.bars;
  $('grid').setAttribute('aria-label','Octave '+$('octave').value+', steps '+range+'. Enter adds or removes. Shift and arrows adjust length and velocity. Delete erases.');
  const notes=M.barMap(p,drumPanel?'drums':'synth');
  barButtons.forEach((b,i)=>{
    const label='Bar '+(i+1)+', steps '+rangeText(i)+(i>=p.bars?', outside loop':'')+(notes[i]?(drumPanel?', contains drum hits':', contains notes'):'');
    b.setAttribute('aria-label',label);b.title=label;
    b.setAttribute('aria-pressed',String(i===page));
    b.classList.toggle('partly',i!==page&&i*COLS<first+gridCols&&(i+1)*COLS>first);
    b.classList.toggle('included',i<p.bars);
    b.classList.toggle('filled',!!notes[i]);
  });
  stepLabels.forEach((label,i)=>label.textContent=first+i+1);
  markBeats(cells,first,gridCols);
  $('stepLabels').classList.toggle('threeDigits',first+gridCols>=100);
  paintPlayhead();
}
// The shading of beats and the lines between bars travel with the steps. The drum grid uses this too.
function markBeats(list,first,width=COLS){
  list.forEach((cell,i)=>{
    const c=first+i%width;
    cell.classList.toggle('alt',Math.floor(c/4)%2===1);
    cell.classList.toggle('onBeat',c%4===0);
    cell.classList.toggle('onBar',c%COLS===0&&c>first);
  });
}
function lookAt(first){
  const p=currentPattern();
  p.page=Math.floor(first/COLS);p.shift=first%COLS;
}
const moveWindow=(nextOctave,page)=>moveView(nextOctave,page*COLS);
function moveView(nextOctave,first,save=true){
  const p=currentPattern();
  if(nextOctave<M.LOW||nextOctave>M.HIGH||first<0||first>LAST_VIEW)return;
  if(octave===nextOctave&&columnStart()===first)return;
  // Choosing a bar by hand while the music plays means "stay here".
  if(follow&&playing&&first!==columnStart()){setFollow(false);status('Follow is off, so the grid stays on steps '+spanText(first)+'.');}
  endPaint();finishFader();
  octave=p.octave=nextOctave;lookAt(first);
  // Keep the selection only when a boundary C or a held note is still in view.
  if(chosen&&!inWindow(chosen.r,chosen.c))chosen=null;
  render(false);if(save)persist();
}
// Copy and Paste work on a whole bar, so show that bar squarely first.
function squareUp(){moveWindow(octave,currentPattern().page);}
// FOLLOW: turn the grid to the bar being heard. The browser remembers the switch; projects don't hold it.
let follow=false;
function setFollow(on){
  follow=on;$('follow').setAttribute('aria-pressed',String(on));
  $('follow').title=on?'The grid turns to the bar you hear. Click to keep it still.':'Turn the grid to each bar as it plays';
  try{localStorage.setItem('grid-follow',on?'on':'off');}catch{}
  followBar();
}
function followBar(){
  if(!follow||!playing)return;
  const at=patternStep();
  if(at<0||screenMode!=='pattern'||view!=='keys'||synthOpen||loopPanel)return;
  // Never move the grid under a drag or an open question. It catches up on the next step.
  if(gesture||fader||beatDrag||drumFader||!noteMenu.hidden||document.querySelector('dialog[open]'))return;
  const p=currentPattern(),bar=Math.floor(at/COLS);
  if(at<gridFirst()||at>=gridFirst()+gridCols||(gridCols===COLS&&columnStart()!==bar*COLS)){lookAt(bar*COLS);render(false);}
  noteZoom.follow(at-gridFirst());
}
$('follow').onclick=()=>setFollow(!follow);
try{follow=localStorage.getItem('grid-follow')==='on';}catch{}
setFollow(follow);
function inWindow(r,c){
  const key=pattern[r]?.[c],first=gridFirst();
  return key&&noteZoom.visible(r)&&c<first+gridCols&&c+key.length>first;
}
$('octaveDown').onclick=()=>noteZoom.shiftRows(12);
$('octaveUp').onclick=()=>noteZoom.shiftRows(-12);
$('pageLeft').onclick=()=>moveWindow(octave,Math.ceil(gridFirst()/COLS)-1);
$('pageRight').onclick=()=>moveWindow(octave,Math.floor(gridFirst()/COLS)+1);
// The inner arrows go one step at a time, and keep going while held.
for(const [id,by] of [['stepLeft',-1],['stepRight',1]]){
  const key=$(id);let timer=0;
  const nudge=save=>moveView(octave,gridFirst()+by,save);
  const rest=()=>{if(!timer)return;clearTimeout(timer);timer=0;persist();};
  key.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||key.disabled)return;
    nudge(false);
    const again=()=>{if(key.disabled){rest();return;}nudge(false);timer=setTimeout(again,85);};
    timer=setTimeout(again,380);
  });
  for(const event of ['pointerup','pointercancel','pointerleave'])key.addEventListener(event,rest);
  window.addEventListener('blur',rest);
  key.addEventListener('click',e=>{if(e.detail===0)nudge(true);});   // from the keyboard
}
$('barCount').onchange=()=>{
  const bars=Number($('barCount').value),p=currentPattern();
  if(bars===p.bars)return;
  endPaint();remember();p.bars=bars;
  const outside=M.barMap(p).slice(bars).some(Boolean);
  if(p.page>=bars){lookAt((bars-1)*COLS);chosen=null;}
  render(false);persist();
  if(outside)status('Notes beyond the loop are kept. Extend the loop to hear them again.');
};
function extendFor(c,key){
  const p=currentPattern();
  p.bars=Math.max(p.bars,Math.ceil((c+key.length)/COLS));
}
// The settings for a note about to be drawn. One longer than a bar stops at the end of the loop instead of stretching it.
const nextNote=c=>({...noteDefaults,length:Math.min(noteDefaults.length,Math.max(COLS,M.span(currentPattern())-c))});
// The Length fader moves in quarter steps up to 16, then in whole steps, so short notes stay easy to set.
const faderPlace=n=>n<=COLS?n*4:COLS*3+n,faderLength=at=>at<=COLS*4?at/4:at-COLS*3;
function lightNotes(){
  const sounding=new Set(),now=patternStep();
  for(const bar of $('grid').querySelectorAll('.noteBar')){
    const start=Number(bar.dataset.start),row=Number(bar.parentElement.dataset.row);
    const on=now>=start&&now<start+pattern[row][start].length;
    bar.classList.toggle('lit',on);if(on)sounding.add(row);
  }
  for(const key of $('noteLabels').children)key.classList.toggle('lit',sounding.has(+key.dataset.row));
}
function renderRow(r){
  window.SecondScreens?.changed();
  const row=pattern[r],now=patternStep(),name=pitchName(r),first=gridFirst(),last=first+gridCols;
  if(r<0||r>=gridRows)return;
  for(let c=first;c<last;c++){
    const cell=visibleCell(r,c),start=M.ownerAt(row,c),key=row[start],selected=isChosen(r,start)||isPicked(r,start);
    cell.dataset.row=r;cell.dataset.col=c;
    let label=name+', step '+(c+1)+keyGuide.description(r);
    if(key){
      if(start!==c)label+=', held from step '+(start+1);
      label+=', '+stepText(key.length)+', velocity '+key.velocity;
      if(c>=M.span(currentPattern()))label+=', outside loop';
    }
    cell.setAttribute('aria-label',label);cell.setAttribute('aria-pressed',String(selected));
    cell.classList.toggle('occupied',!!key);
    let bar=cell.firstElementChild;
    if(!key||c!==Math.max(first,start)){bar?.remove();continue;}
    if(!bar){
      bar=document.createElement('span');bar.setAttribute('aria-hidden','true');
      bar.className='noteBar';cell.append(bar);
    }
    bar.dataset.start=start;
    bar.classList.toggle('selected',selected);
    bar.classList.toggle('lit',now>=start&&now<start+key.length);
    bar.classList.toggle('incoming',start<first);
    bar.classList.toggle('outgoing',start+key.length>last);
    bar.classList.toggle('muted',c>=M.span(currentPattern()));
    bar.style.setProperty('--length',Math.min(last,start+key.length)-c);
    bar.style.setProperty('--force',(key.velocity/127).toFixed(3));
  }
}
function updateStrip(){
  const group=pickedNotes(),many=group.length>1,lead=group.length?leadNote(group):null;
  $('lassoActions').disabled=!lassoOn||!group.length;
  $('lassoActions').title=!lassoOn?'Turn on Lasso first':!group.length?'Select notes with Lasso':'Transpose or delete selected notes';
  const selected=lead?pattern[lead.r][lead.c]:keyAtSelection(),key=selected||noteDefaults,at=lead||chosen;
  const length=$('noteLength'),velocity=$('noteVelocity'),hear=$('hearNote');
  hear.disabled=!keyAtSelection()||many;
  $('noteStrip').setAttribute('aria-label',many?'Selected notes':selected?'Selected note':'Next note');
  $('pitchDisplay').textContent=many?group.length+' notes':selected?pitchName(at.r):'Next';
  hear.title=many?'The faders change all '+group.length+' notes together':selected?'Hear '+pitchName(at.r)+' at step '+(at.c+1):'Set the next note with the faders';
  // The fader reaches to the end of the loop. Its scale stays put while it is being moved.
  if(!fader){
    const reach=Math.max(COLS,M.span(currentPattern())-(selected?at.c:0),Math.ceil(key.length));
    length.max=faderPlace(selected&&!many?Math.min(reach,M.limitAt(pattern[at.r],at.c)):reach);
  }
  length.value=faderPlace(key.length);velocity.value=key.velocity;
  $('lengthValue').value=stepText(key.length);$('velocityValue').value=key.velocity;
  length.setAttribute('aria-valuetext',stepText(key.length));
  const p=currentPattern();
  const bar=p.page+1;
  $('copySynthBar').title='Copy notes starting in bar '+bar+' across all octaves, with lengths and velocities';
  $('pasteSynthBar').disabled=!synthClip;
  $('pasteSynthBar').title=!synthClip?'Copy a synth bar first':synthClip.notes.length?
    'Replace all synth notes starting in bar '+bar+' with the notes from bar '+(synthClip.page+1):
    'Clear all synth notes starting in bar '+bar;
  $('gestureHint').textContent=lassoOn?lassoHint(group.length):synthClip&&!synthClip.notes.length?'Empty bar copied. Paste clears note starts in bar '+bar+'.':
    synthClip&&p.page>=p.bars?'Paste notes here to extend the loop.':
    synthClip&&!selected?'Paste replaces the synth notes in bar '+bar+' across all octaves.':
    p.page>=p.bars?
    'Outside loop. Draw here to extend it to '+barText(p.page+1)+'.':
    selected?'Next note  ·  '+stepText(noteDefaults.length)+'  ·  velocity '+noteDefaults.velocity:
    'Click to add or remove. Drag a note to move it, or its end for length. Hold Option and drag for velocity.';
}
function chooseNote(r,c){
  const old=chosen;
  chosen=c>=0?{grid:pattern,r,c}:null;
  if(old&&old.r!==r)renderRow(old.r);
  renderRow(r);updateStrip();
}
function render(pick=true){
  noteZoom.syncPitch();
  if(!keyAtSelection()||!inWindow(chosen.r,chosen.c)){
    chosen=null;
    if(pick){
      for(let c=gridFirst();c<gridFirst()+gridCols&&!chosen;c++){
        for(let r=noteZoom.lastRow();r>=noteZoom.firstRow();r--){
          const start=M.ownerAt(pattern[r],c);
          if(start>=0){chosen={grid:pattern,r,c:start};break;}
        }
      }
    }
  }
  for(let r=0;r<gridRows;r++)renderRow(r);
  countNotes();updateStrip();showRanges();refreshSampler();
}
function countNotes(){
  const n=M.count(pattern);
  $('noteCount').textContent=n+(n===1?' note':' notes');
}
function labelNotes(){
  $('noteLabels').replaceChildren();
  for(let r=0;r<gridRows;r++){
    // A white key reaches halfway under each black neighbour. The grid's edges trim the outer Cs.
    const i=r,name=pitchName(r),black=name.includes('♯'),key=document.createElement('i');
    const above=!black&&i>0&&pitchName(r-1).includes('♯')?.5:0,below=!black&&i<gridRows-1&&pitchName(r+1).includes('♯')?.5:0;
    key.className=black?'black':'white';key.dataset.row=r;key.title=name;
    key.style.top=(i-above)/gridRows*100+'%';key.style.height=(1+above+below)/gridRows*100+'%';
    const degree=keyGuide.degree(r);
    if(degree){
      key.classList.add('inKey');
      if(degree.root)key.classList.add('tonic');
      key.title=degree.name+name.slice(-1)+keyGuide.description(r);
    }
    if(degree||(!black&&name.startsWith('C'))){
      const tag=document.createElement('b');
      tag.textContent=degree?(degree.name+(degree.root||name.startsWith('C')&&!black?name.slice(-1):'')):name;
      key.append(tag);
    }
    $('noteLabels').append(key);
  }
}
// Press a key to hear it, or slide along the keyboard.
{
  const board=$('noteLabels');let held=null,last=null;
  const press=async e=>{
    const key=document.elementFromPoint(e.clientX,e.clientY)?.closest('#noteLabels>i');
    if(!key||key===last)return;
    last?.classList.remove('down');last=key;key.classList.add('down');
    try{await ensureAudio();note(+key.dataset.row,ctx.currentTime+.01,.35,M.HIGH,noteDefaults.velocity);}catch(err){status(err.message);}
  };
  const lift=()=>{held=null;last?.classList.remove('down');last=null;};
  board.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();held=e.pointerId;board.setPointerCapture(held);press(e);});
  board.addEventListener('pointermove',e=>{if(e.pointerId===held)press(e);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(event,lift);
}

function buildNoteGrid(){
  cells.length=stepLabels.length=0;
  $('grid').replaceChildren();$('stepLabels').replaceChildren();
  $('synthFace').style.setProperty('--gridRows',gridRows);
  $('synthFace').style.setProperty('--gridCols',gridCols);
  $('grid').setAttribute('aria-label',gridRows+' notes by '+gridCols+' steps');
  const fragment=document.createDocumentFragment();
  for(let r=0;r<gridRows;r++) for(let c=0;c<gridCols;c++) {
    const b=document.createElement('button');b.type='button';b.className=`cell${Math.floor(c/4)%2?' alt':''}${noteNames[(gridRows-1-r)%12].includes('♯')?' sharp':''}`;
    b.dataset.row=r;b.dataset.col=c;b.tabIndex=r===M.topRow(octave)+ROWS-1&&c===0?0:-1;b.setAttribute('aria-pressed','false');
    fragment.append(b);cells.push(b);
  }
  for(let c=0;c<gridCols;c++){const label=document.createElement('span');label.textContent=c+1;$('stepLabels').append(label);stepLabels.push(label);}
  $('grid').append(fragment);
}
buildNoteGrid();

const gridPane=$('grid');
let gesture=null,fader=null,previewVoice=null,previewToken=0;
function focusCell(cell){
  const prior=gridPane.querySelector('[tabindex="0"]');
  if(prior!==cell){if(prior)prior.tabIndex=-1;cell.tabIndex=0;}
  cell.focus({preventScroll:true});
}
function hushPreview(){
  previewToken++;
  if(!previewVoice||!voices.has(previewVoice))return;
  releaseVoice(previewVoice);previewVoice=null;
}
async function audition(){
  const key=keyAtSelection();
  if(!key||playing||starting)return;
  hushPreview();
  const token=previewToken,{r,c}=chosen;
  try{
    await ensureAudio();
    if(token!==previewToken||playing||starting||keyAtSelection()!==key)return;
    previewVoice=note(r,ctx.currentTime+.01,M.gate(key.length,c,bpm,settings.swing),M.HIGH,key.velocity);
  }catch(e){status(e.message);}
}
function beginEdit(action){
  if(!action.changed){remember();action.changed=true;}
}
function changeKey(action,field,value){
  if(pickedNotes().length){changePicked(action,field,value);return;}
  const key=keyAtSelection();
  const max=field==='length'?(key?M.limitAt(pattern[chosen.r],chosen.c):M.STEPS):127;
  const next=Math.max(field==='length' ? .25 : 1,Math.min(max,value));
  if(next===(key||noteDefaults)[field])return;
  beginEdit(action);
  noteDefaults[field]=next;
  if(key){
    key[field]=next;
    // Pulling back in the same drag gives back the bars it added.
    if(field==='length'){const p=currentPattern();action.bars??=p.bars;p.bars=action.bars;extendFor(chosen.c,key);}
    renderRow(chosen.r);
    if(field==='length')showRanges();
  }
  updateStrip();
}
function saveGesture(){
  if(chosen&&!inWindow(chosen.r,chosen.c)){chosen=null;updateStrip();}
  persist();
}
function paintCell(action,cell){
  if(!cell?.classList.contains('cell'))return;
  const r=+cell.dataset.row,c=+cell.dataset.col,start=M.ownerAt(pattern[r],c);
  if(action.kind==='erase'){
    if(start<0)return;
    beginEdit(action);delete pattern[r][start];
    if(isChosen(r,start)){chosen=null;hushPreview();}
    renderRow(r);updateStrip();
  }else{
    if(start>=0)return;
    beginEdit(action);
    const key=M.place(pattern,r,c,nextNote(c));
    extendFor(c,key);chooseNote(r,c);
  }
  countNotes();showRanges();
}
function removeSelected(){
  if(removePicked())return;
  if(!keyAtSelection())return;
  const {r,c}=chosen;
  paintCell({kind:'erase'},visibleCell(r,c));persist();
  focusCell(visibleCell(r,c));
}
function endPaint(e){
  const g=gesture;
  if(!g||(e?.pointerId!==undefined&&e.pointerId!==g.id))return;
  gesture=null;
  if(gridPane.hasPointerCapture(g.id))gridPane.releasePointerCapture(g.id);
  gridPane.removeAttribute('data-drag');
  if(e?.type==='pointerup'&&lassoOn&&g.kind==='edit'&&!g.moved){pickOnly(g.r,g.start);audition();return;}
  if(g.kind==='box'){closeBox(g,e?.type==='pointerup');return;}
  // A click without a drag switches an existing note off. On the empty step beside a note, it adds one.
  if(e?.type==='pointerup'&&g.kind==='edit'&&!g.moved){g.kind=g.cell.classList.contains('occupied')?'erase':'paint';paintCell(g,g.cell);}
  if(g.changed)saveGesture();
  if(e?.type==='pointerup'&&g.kind!=='erase'&&!g.heard)audition();
}
// Which note's right edge is within reach of the pointer? Rows are thin, so the whole height of the row counts,
// and so does the first sliver of an empty step just after the note.
function edgeAt(cell,x){
  const r=+cell.dataset.row,c=+cell.dataset.col,box=cell.getBoundingClientRect();
  const start=M.ownerAt(pattern[r],c);
  if(start>=0){
    const bar=visibleCell(r,start).firstElementChild.getBoundingClientRect();
    return x>=bar.right-Math.min(14,bar.width*.35)?start:-1;
  }
  return c>gridFirst()&&x-box.left<=Math.min(7,box.width*.18)?M.ownerAt(pattern[r],c-1):-1;
}
// The pointer's shape says what a drag would do.
gridPane.addEventListener('pointermove',e=>{
  if(gesture)return;
  const cell=e.target.closest('.cell');
  gridPane.dataset.reach=!cell||e.shiftKey?'':edgeAt(cell,e.clientX)>=0?'length':cell.classList.contains('occupied')?(e.altKey?'velocity':'move'):'';
});
gridPane.addEventListener('pointerleave',()=>gridPane.removeAttribute('data-reach'));
// Wait for a tap or a deliberate one-finger drag before committing a touch to a note.
const gridTouches=new Map();
let pendingTouch=null;
gridPane.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'){beginNote(e);return;}
  e.preventDefault();
  gridPane.setPointerCapture(e.pointerId);
  gridTouches.set(e.pointerId,e);
  pendingTouch=gridTouches.size===1&&e.isPrimary?e:null;
  if(gridTouches.size===2){endPaint();noteZoom.resetPan();}
});
function beginNote(e){
  const cell=e.target.closest('.cell');
  // Control and press counts as a right click on a Mac, and one browser even calls it button 2. With the lasso on it adds notes.
  const adding=lassoOn&&(e.shiftKey||e.ctrlKey||e.metaKey);
  if(!cell||!(e.button===0||adding&&e.ctrlKey&&e.button===2)||!e.isPrimary||gesture||fader)return;
  e.preventDefault();focusCell(cell);
  const r=+cell.dataset.row,c=+cell.dataset.col,edge=e.shiftKey||e.altKey?-1:edgeAt(cell,e.clientX);
  const start=edge>=0?edge:M.ownerAt(pattern[r],c);
  const kind=lassoOn?(start<0?'box':'edit'):e.shiftKey?'erase':start<0?'paint':'edit';
  // Places are kept in steps and rows of the pattern, not of the window, so the view can slide during a drag.
  const g=gesture={id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,from:gridPlace(e.clientX,e.clientY),kind,cell,r,start};
  if(e.pointerType!=='touch')gridPane.setPointerCapture(g.id);
  if(lassoOn&&!lassoPress(g,adding))return;
  if(kind!=='edit'){paintCell(g,cell);return;}
  chooseNote(r,start);
  const key=pattern[r][start];
  g.length=key.length;g.velocity=key.velocity;
  g.axis=edge>=0?'length':e.altKey?'velocity':'move';
}
gridPane.addEventListener('pointermove',e=>{
  const old=gridTouches.get(e.pointerId);
  if(old){
    gridTouches.set(e.pointerId,e);
    if(gridTouches.size===2){
      // Each finger contributes half the movement of the midpoint.
      noteZoom.pan((old.clientX-e.clientX)/2,(old.clientY-e.clientY)/2);
      return;
    }
    if(pendingTouch){
      if(Math.hypot(e.clientX-pendingTouch.clientX,e.clientY-pendingTouch.clientY)<8)return;
      beginNote(pendingTouch);pendingTouch=null;
    }
  }
  const g=gesture;
  if(!g||g.id!==e.pointerId)return;
  g.px=e.clientX;g.py=e.clientY;
  if(g.kind==='erase'||g.kind==='paint'){
    const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.cell');
    if(hit)paintCell(g,hit);
    return;
  }
  dragNote(g);
  if(g.axis!=='velocity')noteZoom.slide(g);
});
function dragNote(g){
  if(!g.moved&&Math.max(Math.abs(g.px-g.x),Math.abs(g.py-g.y))<5)return;
  g.moved=true;
  const to=gridPlace(g.px,g.py),across=to.x-g.from.x;
  if(g.kind==='box'){stretchBox(g,to);return;}
  gridPane.dataset.drag=g.axis;
  if(g.axis==='length'){
    const length=Math.abs(across)<.35?g.length:Math.max(1,Math.round(g.length+across));
    changeKey(g,'length',length);
  }else if(g.axis==='velocity')changeKey(g,'velocity',g.velocity-Math.round((g.py-g.y)*.85));
  else moveNotes(g,Math.round(to.y-g.from.y),Math.round(across));
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])gridPane.addEventListener(event,e=>{
  if(gridTouches.delete(e.pointerId)){
    if(pendingTouch&&e.type==='pointerup')beginNote(pendingTouch);
    pendingTouch=null;
  }
  endPaint(e);
});
window.addEventListener('blur',endPaint);
gridPane.addEventListener('click',e=>{
  if(e.detail!==0)return;
  const cell=e.target.closest('.cell');
  if(!cell)return;
  const r=+cell.dataset.row,c=+cell.dataset.col,start=M.ownerAt(pattern[r],c);
  if(lassoOn){if(start>=0)togglePick(r,start);return;}
  paintCell({kind:start<0?'paint':'erase'},cell);persist();
  if(start<0)audition();
});
gridPane.addEventListener('keydown',e=>{
  const cell=e.target.closest('.cell');
  if(!cell||gesture||e.ctrlKey||e.metaKey||e.altKey)return;
  const r=+cell.dataset.row,c=+cell.dataset.col,start=M.ownerAt(pattern[r],c);
  if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();
    if(removePicked())return;
    if(start>=0){chooseNote(r,start);removeSelected();}
    return;
  }
  if(e.key==='Escape'&&pickedNotes().length){e.preventDefault();e.stopPropagation();clearPicks();return;}
  const delta={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
  if(!delta)return;
  e.preventDefault();
  const [dr,dc]=delta;
  if(e.shiftKey&&start>=0){
    if(lassoOn&&!isPicked(r,start))pickOnly(r,start);
    chooseNote(r,start);
    const key=keyAtSelection(),edit={};
    changeKey(edit,dc?'length':'velocity',dc?key.length+dc*.25:key.velocity-dr);
    if(edit.changed){focusCell(visibleCell(r,start));noteZoom.show(visibleCell(r,start));saveGesture();audition();}
  }else{
    const nextR=Math.max(0,Math.min(M.HEIGHT-1,r+dr)),nextC=Math.max(0,Math.min(M.STEPS-1,c+dc));
    if(nextC<gridFirst()||nextC>=gridFirst()+gridCols)moveWindow(octave,Math.floor(nextC/COLS));
    focusCell(visibleCell(nextR,nextC));noteZoom.show(visibleCell(nextR,nextC));
  }
});
function finishFader(){
  if(!fader)return;
  const changed=fader.changed;fader=null;
  if(changed){updateStrip();saveGesture();audition();}
}
for(const [id,field] of [['noteLength','length'],['noteVelocity','velocity']]){
  const input=$(id);
  input.addEventListener('input',()=>{
    if(gesture){updateStrip();return;}
    if(!fader)fader={};
    changeKey(fader,field,field==='length'?faderLength(Number(input.value)):Number(input.value));
  });
  for(const event of ['change','pointercancel','blur'])input.addEventListener(event,finishFader);
  input.addEventListener('keydown',e=>{
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSelected();}
  });
}
$('copySynthBar').onclick=()=>{
  endPaint();finishFader();squareUp();
  synthClip=M.copySynthBar(currentPattern());
  const bar=synthClip.page+1,n=synthClip.notes.length;
  $('synthBarMemory').textContent=stepNumber(bar);
  $('synthBarMemory').setAttribute('aria-label','Copied synth bar '+bar);
  updateStrip();
  if(n)$('gestureHint').textContent='Bar '+bar+' copied · '+n+(n===1?' note':' notes')+' across all octaves. Choose a bar to paste.';
};
function pasteSynth(fit=false){
  endPaint();finishFader();squareUp();
  const p=currentPattern(),bar=p.page+1,plan=M.planSynthPaste(p,synthClip);
  if(!plan)return;
  if(!plan.changed){
    $('gestureHint').textContent='Bar '+bar+' already matches the copied notes.';
    return;
  }
  if(!fit&&(plan.incoming||plan.shortened)){
    const lines=[];
    if(plan.incoming)lines.push('A note held from the previous bar would end early where the same pitch starts again.');
    if(plan.shortened)lines.push('A copied note would end early at the next strike of its pitch or the end of step '+M.STEPS+'.');
    $('fitInfo').textContent=lines.join(' ')+' The original lengths stay in the copy.';
    $('fitDialog').showModal();
    return;
  }
  remember();
  pattern=p.grid=plan.rows;p.bars=plan.bars;chosen=null;
  render(false);persist();
  const n=synthClip.notes.length;
  const visible=synthClip.notes.some(({r})=>noteZoom.visible(r));
  $('gestureHint').textContent=n?n+(n===1?' note':' notes')+' pasted in bar '+bar+'. '+(visible?'Choose another bar to repeat.':'Use the octave arrows to see the notes.'):
    'Note starts cleared in bar '+bar+'. Undo restores them.';
}
$('pasteSynthBar').onclick=()=>pasteSynth();
$('fitCancel').onclick=()=>$('fitDialog').close();
$('fitCommit').onclick=()=>{$('fitDialog').close();pasteSynth(true);};
$('hearNote').onclick=()=>{
  if(playing||starting)status('Stop the sequencer to hear this note on its own.');
  else audition();
};
