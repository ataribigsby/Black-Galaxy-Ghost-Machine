'use strict';
// THE ARRANGER. One row per pattern, bars from left to right. Blocks in the same column play together.
let songCue=0,songSound=false,barWide=48,arrBars=16,arrDrag=null;
const tones=['#83dccb','#f4ab62','#dd8f86','#d6c27c','#93bfe0','#b9a3d8'];
function restSong(){
  const n=M.songLength(song),seconds=Math.round(n*COLS*60/bpm/4);
  $('songPosition').textContent=n?barText(n)+' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Nothing placed yet';
  $('arrHead').hidden=true;SongVolume.rest();document.querySelectorAll('.arr-row.sounding').forEach(el=>el.classList.remove('sounding'));
}
// The loop a pattern was printed to, or -1. Its row wears masking tape, and its blocks show the recording.
function ownPrint(p){
  if(M.count(p.grid)||M.count(p.hits))return -1;
  return loopKit.findIndex((s,r)=>s?.origin?.patch?.selectedId===p.id&&Object.keys(p.loops[r]).some(b=>+b<p.bars));
}
// The recording's outline across one pass of the pattern, in the bars where it plays.
function printInk(p,r){
  const s=loopKit[r],ink=loopInk(s),n=p.bars*96,dots=Math.min(480,n),up=[],down=[];
  for(let i=0;i<dots;i++){
    const at=Math.floor(i*n/dots),end=Math.max(at+1,Math.floor((i+1)*n/dots));let top=0;
    if(p.loops[r][Math.floor(at/96)])for(let j=at;j<end;j++)top=Math.max(top,ink[j%ink.length]);
    const x=(i/dots*160).toFixed(1),y=.5+top*27;up.push(x+' '+(29-y).toFixed(1));down.unshift(x+' '+(29+y).toFixed(1));
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 58" width="160" height="58" preserveAspectRatio="none"><path fill="#17140f" opacity=".86" d="M'+up.concat(down).join('L')+'Z"/></svg>';
}
function songTone(p,index){
  return Number.isInteger(p.songTone)&&p.songTone>=0&&p.songTone<tones.length?p.songTone:index%tones.length;
}
function renderSong(){
  if(arrDrag)return;
  song=M.fitSong(song,patterns);
  const n=M.songLength(song),box=$('arranger'),label=parseFloat(getComputedStyle(box).getPropertyValue('--label'))||170;
  arrBars=Math.min(M.MAX_SONG,Math.max(16,Math.ceil((n+4)/8)*8));
  barWide=Math.max(matchMedia('(max-width:680px)').matches?34:38,Math.floor(((box.clientWidth||900)-label)/arrBars*100)/100);
  $('arrSheet').style.setProperty('--bar',barWide+'px');$('arrSheet').style.setProperty('--bars',arrBars);
  const ruler=$('arrRuler');ruler.replaceChildren();
  for(let i=0;i<arrBars;i++){
    const mark=document.createElement('button');mark.type='button';mark.textContent=i+1;mark.dataset.bar=i;mark.tabIndex=-1;
    mark.className=i%4?'':'four';mark.setAttribute('aria-label','Play from bar '+(i+1));ruler.append(mark);
  }
  $('arrRows').replaceChildren(...patterns.filter(p=>!p.draft).map((p,i)=>{
    const row=document.createElement('div'),name=document.createElement('button'),lane=document.createElement('div');
    row.className='arr-row';row.dataset.id=p.id;row.style.setProperty('--tone',tones[songTone(p,i)]);
    const print=ownPrint(p),ink=starMap(p);ink.setAttribute('preserveAspectRatio','none');ink.setAttribute('width',160);ink.setAttribute('height',58);
    const art=print>=0?printInk(p,print):new XMLSerializer().serializeToString(ink).replaceAll('#86f4df','#0a1f1a').replaceAll('#ffad60','#4c1c06').replaceAll('#9cc9ec','#0c2a4a').replaceAll('#21403d','#0004');
    row.style.setProperty('--ink','url("data:image/svg+xml,'+encodeURIComponent(art)+'")');
    name.type='button';name.className='arr-name';name.title='Select '+p.name+'. Choose Pattern to edit'+(arpOf(p).on?'. Arkadia Retrocade is on':'');
    const title=document.createElement('strong'),size=document.createElement('small');title.textContent=p.name;const plays=instruments.find(i=>i.id===p.synth)||instruments[0],loops=loopKit.some((s,r)=>s&&M.count([p.loops[r]])),drumsOnly=!M.count(p.grid)&&(M.count(p.hits)>0||loops);
    if(print>=0){row.classList.add('printed');row.style.setProperty('--piece',i%4);}
    size.textContent=barText(p.bars)+' · '+(print>=0?'Printed loop '+loopPlace(print):drumsOnly?[M.count(p.hits)&&'Drums',loops&&'Loops'].filter(Boolean).join(' + '):plays.name);name.append(title,size);
    name.onclick=()=>{
      if(selectedId===p.id)return;
      closeDrawer(false);selectPattern(p.id);markSongSelection();
    };
    lane.className='arr-lane';lane.tabIndex=0;lane.setAttribute('role','group');lane.dataset.cursor=0;
    const grip=document.createElement('button');
    grip.type='button';grip.className='arr-grip';grip.title='Drag to reorder · Alt + ↑ or ↓';
    grip.setAttribute('aria-label','Move '+p.name+' up or down');
    grip.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown');
    row.append(name,grip);
    if(!drumsOnly){
      const plug=document.createElement('button');plug.type='button';plug.className='arr-inst';plug.innerHTML=machine(plays);
      plug.title=plays.name+'. Click to change';plug.setAttribute('aria-label',p.name+' plays '+plays.name+'. Change instrument');plug.setAttribute('aria-haspopup','dialog');plug.setAttribute('aria-expanded','false');
      plug.onclick=()=>openDrawer(plug,p);row.classList.add('plugged');row.append(plug);
    }
    row.append(lane);paintLane(row);return row;
  }));
  markSongSelection();
  $('arrNew').disabled=patterns.length>=M.MAX_PATTERNS;
  markCue();if(playing&&displayedBar>=0)moveHead(displayedBar,Math.max(0,displayedStep));else restSong();
  SongVolume.sync();
}
function markSongSelection(){
  for(const row of $('arrRows').children){
    row.querySelector('.arr-name').setAttribute('aria-pressed',String(row.dataset.id===selectedId));
  }
  const p=currentPattern(),trash=$('songDelete');
  trash.disabled=!!p.draft;
  trash.title=p.draft?'No pattern selected':'Delete pattern “'+p.name+'”';
}
$('songDelete').onclick=()=>askDeletePattern(currentPattern());
function paintLane(row){
  const p=patterns.find(p=>p.id===row.dataset.id),lane=row.lastElementChild,mine=M.songRow(song,p.id);
  lane.replaceChildren(...mine.map(b=>{
    const el=document.createElement('i');el.className='arr-block';el.dataset.at=b.at;
    el.style.left=b.at*barWide+'px';el.style.width=b.bars*barWide+'px';el.style.setProperty('--tile',p.bars*barWide+'px');
    el.append(document.createElement('b'));SongVolume.dress(el,b,p.name);return el;
  }));
  const cursor=document.createElement('u');cursor.style.left=lane.dataset.cursor*barWide+'px';lane.append(cursor);
  lane.setAttribute('aria-label',p.name+'. '+(mine.length?'Plays at bar '+mine.slice(0,24).map(b=>b.bars>1?(b.at+1)+' to '+(b.at+b.bars):b.at+1).join(', '):'Not in the song yet')+
    '. Bar '+(+lane.dataset.cursor+1)+' chosen. Arrow keys choose a bar, Enter places or removes a block, V opens its volume line.');
}
function markCue(){$('arrRuler').querySelectorAll('.cue').forEach(m=>m.classList.remove('cue'));$('arrRuler').children[songCue]?.classList.add('cue');}
const blockAt=(id,bar)=>song.find(b=>b.id===id&&bar>=b.at&&bar<b.at+b.bars);
function songEdit(g){if(!g.changed){remember();g.changed=true;}}
function placeBlock(g,id,at){
  const room=M.roomAt(song,id,at),p=patterns.find(p=>p.id===id);
  if(!room||song.length>=M.MAX_BLOCKS)return;
  songEdit(g);song.push({id,at,bars:Math.min(p.bars,room),of:p.bars});
}
function finishSong(g){
  if(!g.changed)return;
  if(!song.length&&playing&&sourceMode==='song')stop();
  renderSong();persist();if(!playing)syncConsole();
}
$('arrRows').addEventListener('pointerdown',e=>{
  const lane=e.target.closest('.arr-lane');if(rowMove||!lane||e.button!==0||!e.isPrimary||arrDrag||e.target.closest('.arr-vol'))return;
  const row=lane.parentElement,id=row.dataset.id,x=e.clientX-lane.getBoundingClientRect().left,bar=Math.max(0,Math.min(arrBars-1,Math.floor(x/barWide)));
  if(e.pointerType==='mouse')e.preventDefault();lane.focus({preventScroll:true});lane.dataset.cursor=bar;
  const block=blockAt(id,bar),edge=block&&(block.at+block.bars)*barWide-x<Math.min(11,barWide*.3);
  const g=arrDrag={pid:e.pointerId,lane,row,id,bar,x:e.clientX,block,kind:e.shiftKey?'erase':!block?'paint':edge?'length':'move',size:patterns.find(p=>p.id===id).bars,from:block&&{...block}};
  lane.setPointerCapture(e.pointerId);
  if(e.pointerType==='mouse'){if(g.kind==='paint')placeBlock(g,id,bar);if(g.kind==='erase')eraseBlock(g,bar);}
  paintLane(row);
});
function eraseBlock(g,bar){const b=blockAt(g.id,bar);if(b){songEdit(g);song.splice(song.indexOf(b),1);}}
$('arrRows').addEventListener('pointermove',e=>{
  const g=arrDrag;if(!g||g.pid!==e.pointerId)return;
  if(!g.moved&&Math.abs(e.clientX-g.x)<5)return;
  g.moved=true;
  const bar=Math.max(0,Math.min(arrBars-1,Math.floor((e.clientX-g.lane.getBoundingClientRect().left)/barWide))),shift=Math.round((e.clientX-g.x)/barWide);
  if(g.kind==='paint'){const way=bar<g.bar?-1:1;for(let at=g.bar;way>0?at<=bar:at+g.size>bar&&at>=0;at+=way*g.size)placeBlock(g,g.id,at);}
  else if(g.kind==='erase'){for(let b=Math.min(g.last??g.bar,bar);b<=Math.max(g.last??g.bar,bar);b++)eraseBlock(g,b);g.last=bar;}
  else if(g.kind==='length'){
    const bars=Math.max(1,Math.min(g.from.bars+shift,M.roomAt(song,g.id,g.from.at,g.block)));
    if(bars!==g.block.bars){songEdit(g);if(!song.includes(g.block))return;g.block.bars=bars;}
  }else{
    const at=Math.max(0,g.from.at+shift);
    if(at!==g.block.at&&at+g.block.bars<=arrBars&&M.roomAt(song,g.id,at,g.block)>=g.block.bars){songEdit(g);g.block.at=at;}
  }
  g.lane.dataset.drag=g.kind;paintLane(g.row);
});
function endSong(e){
  const g=arrDrag;if(!g||g.pid!==e.pointerId)return;
  arrDrag=null;delete g.lane.dataset.drag;
  if(e.type==='pointerup'&&!g.moved){
    if(g.kind==='paint')placeBlock(g,g.id,g.bar);             // a finger places its block when it lifts, so scrolling is safe
    else eraseBlock(g,g.bar);
  }
  if(g.changed)finishSong(g);else paintLane(g.row);
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('arrRows').addEventListener(type,endSong);
$('arrRows').addEventListener('keydown',e=>{
  const lane=e.target.closest('.arr-lane');if(!lane||arrDrag||e.target!==lane||e.ctrlKey||e.metaKey||e.altKey)return;
  const row=lane.parentElement,id=row.dataset.id,bar=+lane.dataset.cursor,g={},block=blockAt(id,bar);
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const d=e.key==='ArrowLeft'?-1:1;
    if(e.shiftKey&&block){const bars=Math.max(1,Math.min(block.bars+d,M.roomAt(song,id,block.at,block)));if(bars!==block.bars){songEdit(g);block.bars=bars;}}
    else lane.dataset.cursor=Math.max(0,Math.min(arrBars-1,bar+d));
  }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    const next=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling;
    if(next){next.lastElementChild.dataset.cursor=bar;paintLane(next);next.lastElementChild.focus();}
  }else if(e.key==='Enter'){if(block)eraseBlock(g,bar);else placeBlock(g,id,bar);}
  else if((e.key==='Delete'||e.key==='Backspace')&&block)eraseBlock(g,bar);
  else if(e.key.toLowerCase()==='v'&&block){e.preventDefault();SongVolume.open(id,block.at);return;}
  else return;
  e.preventDefault();paintLane(row);
  if(g.changed){
    if(!song.length&&playing&&sourceMode==='song')stop();
    persist();if(!playing){restSong();syncConsole();}
    if(M.songLength(song)+2>arrBars){renderSong();const again=[...$('arrRows').children].find(r=>r.dataset.id===id).lastElementChild;again.dataset.cursor=bar;paintLane(again.parentElement);again.focus();}
  }
});
$('arrRuler').onclick=e=>{
  const mark=e.target.closest('button');if(!mark)return;
  if(capture){status('Finish recording before moving to another bar.');return;}
  const bar=+mark.dataset.bar;if(bar>=M.songLength(song)){status('That bar is past the end of your song.');return;}
  songCue=bar;markCue();
  if(sourceMode!=='song')status('Marker set at bar '+(bar+1)+'. Push the switch beside Play to Song to hear it from there.');
  else if(playing){stop();start();}else syncConsole();
};
$('arrNew').onclick=()=>{switchMode('pattern');makePattern(false);};
$('songSound').onclick=()=>{songSound=!songSound;if(!songSound)synthOpen=false;updateMode();renderSong();};
new ResizeObserver(()=>{if(screenMode==='song'&&view==='keys'&&!arrDrag&&Math.abs(($('arranger').clientWidth||0)-(+$('arranger').dataset.w||0))>2){$('arranger').dataset.w=$('arranger').clientWidth;renderSong();}}).observe($('arranger'));

function moveHead(bar,s){
  SongVolume.head(bar,s);$('arrHead').hidden=false;$('arrHead').style.translate=(bar+s/COLS)*barWide+'px 0';
  if(s%COLS===0||!$('arrRows').querySelector('.sounding'))for(const row of $('arrRows').children)row.classList.toggle('sounding',!!blockAt(row.dataset.id,bar));
}
function showSongPosition(bar,s){
  const fresh=displayedBar!==bar;displayedBar=bar;moveHead(bar,s);
  if(!fresh)return;
  $('songPosition').textContent='Bar '+(bar+1)+' of '+M.songLength(song);syncConsole();
  const box=$('arranger'),label=$('arrTop').firstElementChild.offsetWidth,x=bar*barWide;
  if(!arrDrag&&view==='keys'&&(x<box.scrollLeft||x+barWide>box.scrollLeft+box.clientWidth-label))box.scrollLeft=Math.max(0,x-barWide);
}

// Keep the switch on the pinned ruler, even when the transport is out of sight.
function setSongSuper(on){
  document.body.classList.toggle('songSuper',on);
  $('songSuperView').setAttribute('aria-pressed',String(on));
}
$('songSuperView').onclick=()=>setSongSuper(!document.body.classList.contains('songSuper'));

// Blocks and selection refer to pattern IDs, so only the bank order needs to change.
function moveSongRow(row,target){
  if(!target||row===target)return;
  const from=patterns.findIndex(p=>p.id===row.dataset.id),to=patterns.findIndex(p=>p.id===target.dataset.id);
  if(from<0||to<0)return;
  remember();
  // Freeze the current palette before the first move in an older project.
  patterns.forEach((p,i)=>{p.songTone=songTone(p,i);});
  const [pattern]=patterns.splice(from,1);
  patterns.splice(to,0,pattern);
  renderBank();renderSong();persist();
  const moved=[...$('arrRows').children].find(r=>r.dataset.id===pattern.id);
  moved.querySelector('.arr-grip').focus({preventScroll:true});
  moved.scrollIntoView({block:'nearest',inline:'nearest'});
}
let rowMove=null;
function trackRowMove(released=false){
  const g=rowMove,box=$('arranger'),rows=$('arrRows');
  if(!g.row.isConnected)return finishRowMove(false);
  const top=$('arrTop').getBoundingClientRect().bottom,bottom=box.getBoundingClientRect().top+box.clientHeight;
  const speed=Math.min(0,g.y-top-28)+Math.max(0,g.y-bottom+28);
  if(!released&&speed)box.scrollTop+=Math.max(-14,Math.min(14,speed/3));
  const bounds=rows.getBoundingClientRect(),count=rows.childElementCount;
  const slot=Math.max(0,Math.min(count,Math.round((g.y-bounds.top)*count/bounds.height)));
  const target=rows.children[slot>g.index?slot-1:slot];
  if(g.target!==target){
    g.target?.classList.remove('insertAbove','insertBelow');
    g.target=target;
    if(target!==g.row)target.classList.add(slot>g.index?'insertBelow':'insertAbove');
  }
  if(!released)g.frame=requestAnimationFrame(()=>trackRowMove());
}
function finishRowMove(commit){
  const g=rowMove;if(!g)return;
  rowMove=null;cancelAnimationFrame(g.frame);
  g.row.classList.remove('lifting');
  g.target?.classList.remove('insertAbove','insertBelow');
  if(commit&&g.row.isConnected)moveSongRow(g.row,g.target);
}
$('arrRows').addEventListener('pointerdown',e=>{
  const grip=e.target.closest('.arr-grip');
  if(!grip||arrDrag||rowMove||!e.isPrimary||e.button!==0)return;
  e.preventDefault();
  const row=grip.parentElement;
  grip.setPointerCapture(e.pointerId);
  rowMove={row,pid:e.pointerId,index:[...$('arrRows').children].indexOf(row),y:e.clientY};
});
$('arrRows').addEventListener('pointermove',e=>{
  const g=rowMove;if(!g||e.pointerId!==g.pid||(!g.frame&&Math.abs(e.clientY-g.y)<4))return;
  g.y=e.clientY;
  if(!g.frame){g.row.classList.add('lifting');trackRowMove();}
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('arrRows').addEventListener(type,e=>{
  if(e.pointerId!==rowMove?.pid)return;
  if(type==='pointerup'&&rowMove.frame){
    rowMove.y=e.clientY;trackRowMove(true);
  }
  finishRowMove(type==='pointerup');
});
$('arrRows').addEventListener('keydown',e=>{
  if(!e.target.matches('.arr-grip')||!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key)||rowMove||arrDrag)return;
  e.preventDefault();
  const row=e.target.parentElement;
  moveSongRow(row,e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling);
});
