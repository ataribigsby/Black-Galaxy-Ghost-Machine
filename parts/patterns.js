'use strict';
// PATTERNS: the bank, new, copy, rename, delete, and Pattern or Song mode.
function renderBank(){
  $('patternSelect').replaceChildren();
  for(const p of patterns){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;$('patternSelect').append(option);}
  $('patternSelect').value=selectedId;$('patternName').value=currentPattern().name;
  $('deletePattern').disabled=patterns.length===1;
  $('newPattern').disabled=$('duplicatePattern').disabled=patterns.length>=M.MAX_PATTERNS;
}
function updateMode(){
  const songView=sourceMode==='song';
  $('screen').dataset.mode=mode;
  for(const name of ['pattern','song']){
    const on=name===sourceMode,button=$(name+'Mode');
    button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1;$(name+'Panel').hidden=synthOpen||!on;
  }
  refreshSwitch();
  const kitParent=songView?$('sampler'):$('navigator');
  if($('kitDisplay').parentElement!==kitParent)kitParent.prepend($('kitDisplay'));
  $('clear').title=songView?'Clear the arrangement':loopPanel?'Turn off every loop in this pattern, keeping the sounds':drumPanel?'Clear all hits in this pattern, keeping samples':'Clear synth notes across all octaves and bars';
  $('clear').hidden=synthOpen;
  $('demo').hidden=songView||drumPanel||loopPanel||synthOpen;$('clear').textContent=songView?'Clear song':loopPanel?'Clear loops':drumPanel?'Clear hits':'Clear notes';
  $('screen').classList.toggle('song-wide',songView&&!songSound);$('songSound').setAttribute('aria-pressed',String(songSound));
  $('songLoop').checked=loop;$('labSource').value=sourceMode;
  if(view==='lab')requestAnimationFrame(()=>lab.draw());
}

function switchMode(next){
  if(synthOpen)toggleSynth(false);
  if(sourceMode===next)return;
  endPaint();syncPattern();stop();sourceMode=mode=next;
  updateMode();if(mode==='song')renderSong();persist();
}
function editName(first=false){
  if(first!==true)remember();$('patternName').hidden=false;$('patternSelect').hidden=$('rename').hidden=true;
  $('patternName').focus(); $('patternName').select();
}
function endName(){
  $('patternName').hidden=true;$('patternSelect').hidden=$('rename').hidden=false;
}

function selectPattern(id){
  endPaint();syncPattern();stop();selectedId=id;pattern=currentPattern().grid;octave=currentPattern().octave;plugIn();
  labelNotes();render();renderBank();persist();
}
function makePattern(copy){
  if(patterns.length>=M.MAX_PATTERNS)return;remember();syncPattern();
  const id=crypto.randomUUID(),name=copy?`${currentPattern().name.slice(0,33)} copy`:`Pattern ${patterns.length+1}`;
  patterns.push({id,name,grid:copy?M.clone(pattern):emptyGrid(),hits:copy?M.clone(currentPattern().hits):M.emptyHits(),loops:copy?M.clone(currentPattern().loops):M.emptyLoops(),octave,bars:copy?currentPattern().bars:1,page:copy?currentPattern().page:0,synth:inst.id});selectPattern(id);
  editName(true);status(copy?'Pattern copied. Give it a name and make it your own.':'New pattern ready. Give it a name and add some notes.');
}
function starMap(p){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 160 58');svg.setAttribute('class','mini-pattern');svg.setAttribute('aria-hidden','true');
  const n=M.span(p),dx=160/n;
  let top=Infinity,bottom=-Infinity;
  M.eachNote(p.grid,(key,r,c)=>{if(c<n){top=Math.min(top,r);bottom=Math.max(bottom,r);}});
  M.eachNote(p.hits,(v,r,c)=>{
    if(c>=n)return;
    const hit=document.createElementNS(ns,'rect');
    hit.setAttribute('x',c*dx);hit.setAttribute('y',52+(M.drumNames.length-1-r)*4/(M.drumNames.length-1));
    hit.setAttribute('width',Math.max(1,dx*.72));hit.setAttribute('height',2);
    hit.setAttribute('fill','#ffad60');hit.setAttribute('opacity',.4+.6*v/127);svg.append(hit);
  });
  // Loops are thin blue lines along the top.
  p.loops.forEach((row,r)=>{if(loopKit[r])for(let b=0;b<p.bars;b++)if(row[b]){
    const line=document.createElementNS(ns,'rect');line.setAttribute('x',b*COLS*dx);line.setAttribute('y',1+r*2.4);line.setAttribute('width',COLS*dx);line.setAttribute('height',1.5);line.setAttribute('fill','#9cc9ec');svg.append(line);
  }});
  if(!Number.isFinite(top))return svg;
  const dy=Math.min(4,50/(bottom-top+1)),margin=(58-(bottom-top+1)*dy)/2;
  for(let i=1;i<p.bars;i++){
    const mark=document.createElementNS(ns,'rect');
    mark.setAttribute('x',i*COLS*dx);mark.setAttribute('width',.65);mark.setAttribute('height',58);
    mark.setAttribute('fill','#21403d');svg.append(mark);
  }
  M.eachNote(p.grid,(key,r,c)=>{
    if(c>=n)return;
    const bar=document.createElementNS(ns,'rect');
    bar.setAttribute('x',(c+.06)*dx);bar.setAttribute('y',margin+(r-top)*dy);
    bar.setAttribute('width',Math.max(1,(Math.min(key.length,n-c)-.12)*dx));bar.setAttribute('height',dy*.85);
    bar.setAttribute('rx',.65);bar.setAttribute('fill','#86f4df');bar.setAttribute('opacity',.34+.66*key.velocity/127);
    svg.append(bar);
  });
  return svg;
}

$('patternMode').addEventListener('click',()=>switchMode('pattern'));
$('songMode').addEventListener('click',()=>switchMode('song'));

$('labSource').addEventListener('change',()=>{stop();sourceMode=$('labSource').value;persist();status('Playback source changed. Press Play to start.');});
for(const name of ['pattern','song'])$(`${name}Mode`).addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'pattern':e.key==='End'?'song':name==='song'?'pattern':'song';switchMode(next);$(`${next}Mode`).focus();}});
$('patternSelect').addEventListener('change',()=>selectPattern($('patternSelect').value));

$('patternName').addEventListener('input',()=>{const value=$('patternName').value.trim();if(value){currentPattern().name=value;$('patternSelect').selectedOptions[0].textContent=value;persist();}});
$('patternName').addEventListener('blur',()=>{$('patternName').value=currentPattern().name;endName();});
$('newPattern').addEventListener('click',()=>makePattern(false));$('duplicatePattern').addEventListener('click',()=>makePattern(true));
$('deletePattern').addEventListener('click',()=>{if(patterns.length===1)return;remember();stop();const old=selectedId;patterns=patterns.filter(p=>p.id!==old);song=song.filter(b=>b.id!==old);selectedId=patterns[0].id;pattern=currentPattern().grid;octave=currentPattern().octave;plugIn();labelNotes();render();renderBank();renderSong();persist();status('Pattern and its song placements removed. Undo restores them.');});
$('songLoop').addEventListener('change',()=>{remember();loop=$('songLoop').checked;persist();status(loop?'Song looping enabled.':'Song will play once, then stop.');});

$('rename').onclick=editName;
$('patternName').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};

$('clear').addEventListener('click',()=>{
  remember();
  if(mode==='song'){stop();song=[];songCue=0;renderSong();status('Song arrangement cleared. Undo brings it back.');}
  else if(loopPanel){
    currentPattern().loops=M.emptyLoops();refreshLoops();status('Loops turned off in this pattern. The sounds are still loaded.');
  }
  else if(drumPanel){
    stopHits();currentPattern().hits=M.emptyHits();selectedHit=null;render(false);status('Drum hits cleared. Samples and synth notes kept.');
  }
  else{
    hushPreview();pattern=emptyGrid();syncPattern();render();
    status('All octaves and bars cleared. Undo brings your notes back.');
  }
  persist();
});
$('demo').addEventListener('click',()=>{
  remember();const p=currentPattern();
  p.page=0;if(!M.count(p.hits))p.bars=1;pattern=demoPattern();syncPattern();render();persist();
  status('Demo loaded. Press Play, then make it yours.');
});
// Tape lives in IndexedDB, apart from the small version-7 project. A
