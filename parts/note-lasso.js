'use strict';
// MOVING NOTES AND THE LASSO: dragging one note or many, and changing many together. The drags themselves start in note-grid.js.
let lassoOn=false,picks={grid:null,at:new Set()};   // the notes in the lasso, as 'row,step'

const isPicked=(r,c)=>picks.grid===pattern&&picks.at.has(r+','+c);
function pickedNotes(){
  if(picks.grid!==pattern)return [];
  return [...picks.at].map(s=>s.split(',').map(Number)).filter(([r,c])=>pattern[r][c]).map(([r,c])=>({r,c}));
}
// The faders show one note of the group: the last one touched, or else the earliest.
const leadNote=group=>group.find(n=>isChosen(n.r,n.c))||group.reduce((a,b)=>b.c<a.c?b:a);
const lassoHint=n=>!n?'Lasso is on. Draw a box around the notes you want.':
  (n===1?'1 note picked. Drag it to move it':n+' notes picked. Drag one to move them all')+', or its end for length. Use Lasso actions to transpose.';
function setPicks(notes){
  picks={grid:pattern,at:new Set(notes.map(n=>n.r+','+n.c))};
  if(chosen&&!isPicked(chosen.r,chosen.c))chosen=null;
}
function redrawNotes(){
  for(let r=rowStart();r<rowStart()+gridRows;r++)renderRow(r);
  countNotes();updateStrip();showRanges();
}
function pickOnly(r,c){setPicks([{r,c}]);chosen={grid:pattern,r,c};redrawNotes();}
function clearPicks(){setPicks([]);chosen=null;redrawNotes();}
function togglePick(r,c){
  const group=pickedNotes();
  setPicks(isPicked(r,c)?group.filter(n=>n.r!==r||n.c!==c):[...group,{r,c}]);
  redrawNotes();
}
$('lasso').onclick=()=>{
  endPaint();finishFader();
  lassoOn=!lassoOn;$('lasso').setAttribute('aria-pressed',String(lassoOn));
  gridPane.classList.toggle('lassoing',lassoOn);
  clearPicks();
};

// Where the pointer is, in steps and rows of the whole pattern.
function gridPlace(x,y){
  const box=gridPane.getBoundingClientRect();
  return {x:(x-box.left)/box.width*gridCols+gridFirst(),y:(y-box.top)/box.height*gridRows+rowStart()};
}

// Pressing on the grid with the lasso on. Answers whether a drag of notes should follow.
function lassoPress(g,adding){
  if(adding||g.kind==='box'){                               // adding may start on top of a note: only a click there picks it
    g.kind='box';g.keep=adding?pickedNotes():[];
    setPicks(g.keep);redrawNotes();return false;
  }
  if(!isPicked(g.r,g.start)){setPicks([{r:g.r,c:g.start}]);redrawNotes();}
  return true;
}
function stretchBox(g,to){
  if(!g.box){g.box=document.createElement('div');g.box.id='lassoBox';gridPane.append(g.box);}
  const top=rowStart(),clampY=y=>Math.max(top,Math.min(top+gridRows,y)),clampX=x=>Math.max(0,Math.min(M.STEPS,x));
  const x0=clampX(Math.min(g.from.x,to.x)),x1=clampX(Math.max(g.from.x,to.x)),y0=clampY(Math.min(g.from.y,to.y)),y1=clampY(Math.max(g.from.y,to.y));
  // Only the part of the box that is in view is drawn. What it caught in an earlier bar stays caught.
  const first=gridFirst(),a=Math.max(0,x0-first),b=Math.min(gridCols,x1-first);
  Object.assign(g.box.style,{left:a/gridCols*100+'%',width:Math.max(0,b-a)/gridCols*100+'%',top:(y0-top)/gridRows*100+'%',height:(y1-y0)/gridRows*100+'%'});
  const caught=[...g.keep];
  for(let r=Math.floor(y0);r<Math.min(M.HEIGHT,Math.ceil(y1));r++)
    for(const s of Object.keys(pattern[r])){const c=+s;if(c<x1&&c+pattern[r][c].length>x0)caught.push({r,c});}
  setPicks(caught);redrawNotes();
}
function closeBox(g,released){
  g.box?.remove();
  if(released&&!g.moved&&g.start>=0)togglePick(g.r,g.start);else updateStrip();
}

// Move notes by some rows and steps. Always worked out from how things stood when the drag began, so a note that
// was covered on the way past comes back. On landing, a note ends early where its pitch is struck again.
function shiftNotes(base,notes,dr,dc){
  const rows=base.map(row=>({...row}));
  for(const {r,c} of notes)delete rows[r][c];
  for(const {r,c} of notes){
    const row=rows[r+dr],at=c+dc,key=base[r][c],prior=M.ownerAt(row,at);
    if(prior>=0&&prior<at)row[prior]={...row[prior],length:at-prior};
    row[at]={...key,length:Math.min(key.length,M.limitAt(row,at))};
  }
  return rows;
}
function putRows(rows){pattern.forEach((row,r)=>{for(const c of Object.keys(row))delete row[c];Object.assign(row,rows[r]);});}
function moveNotes(g,dr,dc){
  if(!g.base){
    const group=pickedNotes();
    g.base=M.clone(pattern);g.bars=currentPattern().bars;g.dr=g.dc=0;
    g.notes=group.length?group:[{r:g.r,c:g.start}];g.grouped=group.length>0;
  }
  // The note in hand stays on the glass. The whole group stays inside the pattern.
  dr=Math.max(rowStart()-g.r,Math.min(rowStart()+gridRows-1-g.r,dr));
  dr=Math.max(-Math.min(...g.notes.map(n=>n.r)),Math.min(M.HEIGHT-1-Math.max(...g.notes.map(n=>n.r)),dr));
  dc=Math.max(-Math.min(...g.notes.map(n=>n.c)),Math.min(M.STEPS-1-Math.max(...g.notes.map(n=>n.c)),dc));
  if(dr===g.dr&&dc===g.dc)return;
  beginEdit(g);
  const newPitch=dr!==g.dr,rows=shiftNotes(g.base,g.notes,dr,dc),p=currentPattern();
  g.dr=dr;g.dc=dc;
  putRows(rows);
  const moved=g.notes.map(n=>({r:n.r+dr,c:n.c+dc}));
  p.bars=g.bars;for(const n of moved)extendFor(n.c,pattern[n.r][n.c]);
  if(g.grouped)setPicks(moved);
  chosen={grid:pattern,r:g.r+dr,c:g.start+dc};
  redrawNotes();
  if(newPitch){g.heard=true;audition();}
}

// Length or velocity for every note in the lasso. Each keeps its difference from the others until it reaches a limit.
function changePicked(action,field,value){
  if(!action.group){
    const group=pickedNotes(),lead=leadNote(group);
    action.group=group.map(n=>({...n,was:pattern[n.r][n.c][field]}));
    action.was=pattern[lead.r][lead.c][field];action.bars=currentPattern().bars;
  }
  const by=value-action.was,next=action.group.map(({r,c,was})=>field==='velocity'?Math.max(1,Math.min(127,was+by)):
    Math.max(Math.min(was,action===gesture?1:.25),Math.min(M.limitAt(pattern[r],c),was+by)));
  if(action.group.every((n,i)=>pattern[n.r][n.c][field]===next[i]))return;
  beginEdit(action);
  currentPattern().bars=action.bars;
  action.group.forEach((n,i)=>{const key=pattern[n.r][n.c];key[field]=next[i];extendFor(n.c,key);});
  redrawNotes();
}
function removePicked(){
  const group=pickedNotes();
  if(!group.length)return false;
  remember();hushPreview();
  for(const {r,c} of group)delete pattern[r][c];
  clearPicks();persist();
  status(group.length===1?'Note removed. Undo brings it back.':group.length+' notes removed. Undo brings them back.');
  return true;
}

// A drag past the side of the glass walks the view along, one step at a time. noteZoom.slide sets the pace.
function canWalk(g,by){
  const first=gridFirst(),next=first+by;
  if(next<0||next>M.STEPS-gridCols||g.axis==='velocity')return false;
  if(g.kind==='edit'&&g.axis==='length'){
    if(!chosen)return false;
    return by<0?chosen.c<first:chosen.c+M.limitAt(pattern[chosen.r],chosen.c)>first+gridCols;
  }
  if(g.kind==='edit'&&g.base&&by>0)return Math.max(...g.notes.map(n=>n.c))+g.dc<M.STEPS-1;
  return true;
}
function walkView(by){lookAt(gridFirst()+by);redrawNotes();}

// Raise or lower the group by semitones. After an octave the glass turns with it, so the notes stay in sight.
const canTranspose=by=>pickedNotes().every(({r})=>r-by>=0&&r-by<M.HEIGHT);
function transposePicked(by){
  const group=pickedNotes();
  if(!group.length||!canTranspose(by))return;
  endPaint();finishFader();remember();hushPreview();
  const lead=leadNote(group),before=M.count(pattern);
  putRows(shiftNotes(M.clone(pattern),group,-by,0));
  const moved=group.map(({r,c})=>({r:r-by,c})),lost=before-M.count(pattern);
  setPicks(moved);chosen={grid:pattern,r:lead.r-by,c:lead.c};
  const outside=moved.some(({r})=>r<rowStart()||r>=rowStart()+gridRows),turn=bottomOctave()+Math.sign(by);
  if(((gridRows===ROWS&&Math.abs(by)===12)||outside)&&turn>=M.LOW&&turn<=M.HIGH){octave=currentPattern().octave=turn;labelNotes();}
  redrawNotes();persist();audition();
  status((group.length===1?'1 note':group.length+' notes')+' moved '+(by>0?'up ':'down ')+(Math.abs(by)===12?'an octave':'a semitone')+'.'+
    (lost?' '+(lost===1?'A note already there was replaced.':lost+' notes already there were replaced.')+' Undo brings '+(lost===1?'it':'them')+' back.':''));
}

// THE TOOLBAR AND RIGHT-CLICK MENU for the notes in the lasso.
const noteMenu=document.createElement('div');
noteMenu.id='noteMenu';noteMenu.hidden=true;noteMenu.setAttribute('role','menu');
const noteMenuTitle=document.createElement('p');noteMenu.append(noteMenuTitle);
for(const [label,by] of [['Transpose +1 octave',12],['Transpose −1 octave',-12],['Transpose +1 semitone',1],['Transpose −1 semitone',-1],['Delete',0]]){
  const b=document.createElement('button');
  b.type='button';b.textContent=label;b.dataset.by=by;b.setAttribute('role','menuitem');
  b.onclick=()=>{closeNoteMenu(true);if(by)transposePicked(by);else removePicked();};
  noteMenu.append(b);
}
document.body.append(noteMenu);
const noteMenuKeys=()=>[...noteMenu.querySelectorAll('button:enabled')];
const lassoActions=$('lassoActions');
lassoActions.onclick=()=>{
  if(!noteMenu.hidden){closeNoteMenu(true);return;}
  const rect=lassoActions.getBoundingClientRect();
  lassoActions.setAttribute('aria-expanded','true');
  openNoteMenu(rect.left,rect.bottom+5);
};
function openNoteMenu(x,y){
  const n=pickedNotes().length;
  noteMenuTitle.textContent=n===1?'1 note':n+' notes';noteMenu.setAttribute('aria-label',noteMenuTitle.textContent);
  for(const b of noteMenu.querySelectorAll('button')){
    b.disabled=!canTranspose(+b.dataset.by);
    b.title=b.disabled?'A note would go past the '+(+b.dataset.by>0?'highest':'lowest')+' key':'';
  }
  noteMenu.hidden=false;
  noteMenu.style.left=Math.max(8,Math.min(x,innerWidth-noteMenu.offsetWidth-8))+'px';
  noteMenu.style.top=Math.max(8,Math.min(y,innerHeight-noteMenu.offsetHeight-8))+'px';
  noteMenuKeys()[0].focus({preventScroll:true});
}
function closeNoteMenu(back=false){
  if(noteMenu.hidden)return;
  noteMenu.hidden=true;
  if(lassoActions.getAttribute('aria-expanded')==='true'){
    lassoActions.setAttribute('aria-expanded','false');
    if(back)lassoActions.focus({preventScroll:true});
  }else if(back)gridPane.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
}
gridPane.addEventListener('contextmenu',e=>{
  if(!lassoOn)return;
  // Control and drag on a Mac also asks for this menu. There it means "add to the lasso", so no menu opens.
  if(gesture||e.ctrlKey){e.preventDefault();return;}
  const cell=e.target.closest('.cell'),r=+cell?.dataset.row,start=cell?M.ownerAt(pattern[r],+cell.dataset.col):-1;
  if(start>=0&&!isPicked(r,start))pickOnly(r,start);
  if(!pickedNotes().length)return;
  e.preventDefault();finishFader();openNoteMenu(e.clientX,e.clientY);
});
noteMenu.addEventListener('contextmenu',e=>e.preventDefault());
noteMenu.addEventListener('keydown',e=>{
  if(e.key==='Tab'){e.preventDefault();closeNoteMenu(true);return;}
  const by={ArrowDown:1,ArrowUp:-1}[e.key];if(!by)return;
  e.preventDefault();
  const keys=noteMenuKeys();keys[(keys.indexOf(document.activeElement)+by+keys.length)%keys.length].focus();
});
addEventListener('pointerdown',e=>{if(!noteMenu.contains(e.target)&&!lassoActions.contains(e.target))closeNoteMenu();},true);
addEventListener('wheel',()=>closeNoteMenu(),{capture:true,passive:true});
for(const event of ['resize','blur'])addEventListener(event,()=>closeNoteMenu());
addEventListener('keydown',e=>{if(e.key==='Escape'&&!noteMenu.hidden){e.preventDefault();e.stopImmediatePropagation();closeNoteMenu(true);}},true);
