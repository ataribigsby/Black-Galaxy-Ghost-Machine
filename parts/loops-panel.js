'use strict';
// THE LOOP PANEL: the page keys on top, names on the left, one square per bar, the editor underneath.
// The panel has eight rows and shows one page at a time: always the page of the selected loop.
const loopFile=r=>loopKit[r].name.replace(/\.[a-z0-9]{2,5}$/i,'');
const loopLabel=r=>loopKit[r]?loopKit[r].label||loopFile(r):'Loop '+loopPlace(r);
// Type a new name for a loop where its name stands (see writeName in mixer-panel.js). An empty name goes back to the file's.
function renameLoop(r,at,ways){
  const s=loopKit[r];if(!s||loopBusy)return;
  writeName(at,{value:loopLabel(r),max:40,say:'Name for loop '+loopPlace(r),hint:'Enter saves, Esc cancels. Leave it empty to use the file’s name',...ways},text=>{
    const label=cleanLabel(text),chosen=label===loopFile(r)?undefined:label;
    if(loopKit[r]?.key!==s.key||loopBusy||chosen===loopKit[r].label)return;
    remember();loopKit=loopKit.slice();loopKit[r]={...loopKit[r],label:chosen};
    refreshLoops();refreshMixer();persist();status('Loop '+loopPlace(r)+' is now “'+loopLabel(r)+'”.');
  });
}
const beatText=n=>n%4?n+(n===1?' beat':' beats'):barText(n/4);
const loopRows=[],loopLanes=[],loopGrid=$('loopGrid');
const rowAt=i=>loopPage()*M.LOOP_ROWS+i,barRow=b=>+b.parentElement.dataset.loop;   // from a row or a square on show to its loop
for(let i=0;i<M.LOOP_ROWS;i++){
  const line=document.createElement('div'),name=document.createElement('button'),hear=document.createElement('button'),lane=document.createElement('div');
  name.type=hear.type='button';name.className='loopName';name.append(document.createElement('span'));hear.className='loopHear';
  name.onclick=()=>selectLoop(rowAt(i));hear.onclick=()=>{const r=rowAt(i);selectLoop(r);hearLoop(r);};
  line.append(name,hear);$('loopNames').append(line);loopRows.push(line);
  lane.className='loopLane';
  const art=document.createElement('canvas');art.width=1536;art.height=48;lane.append(art);loopGrid.append(lane);loopLanes.push(lane);
}
for(let i=0;i<M.PAGES;i++){const n=document.createElement('span');n.textContent=i+1;$('loopBars').append(n);}
function selectLoop(r){activeLoop=r;refreshLoops();}
// THE PAGE KEYS, A to H. Each has a lamp for every loop on its page: blue when loaded, amber while it sounds.
const loopPageKeys=Array.from({length:M.LOOP_PAGES},(_,g)=>{
  const key=document.createElement('button'),letter=document.createElement('b'),lamps=document.createElement('span');
  key.type='button';key.dataset.page=g;letter.textContent=pageLetter(g);lamps.append(...Array.from({length:M.LOOP_ROWS},()=>document.createElement('i')));
  key.append(letter,lamps);key.onclick=()=>turnPage(g);$('loopPages').append(key);return key;
});
function turnPage(g){
  const now=loopPage();if(g===now)return;
  const from=g*M.LOOP_ROWS,same=from+activeLoop%M.LOOP_ROWS,held=loopKit.findIndex((s,r)=>s&&loopPage(r)===g);
  selectLoop(loopKit[same]||held<0?same:held);persist();
  if(!reduced.matches)for(const el of [$('loopNames'),loopGrid])el.animate([{opacity:.15,transform:'translateX('+(g>now?14:-14)+'px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'});
}
$('loopPages').onkeydown=e=>{
  const now=loopPage(),to={ArrowLeft:now-1,ArrowUp:now-1,ArrowRight:now+1,ArrowDown:now+1,Home:0,End:M.LOOP_PAGES-1}[e.key];if(to===undefined)return;
  e.preventDefault();if(loopPageKeys[to]){turnPage(to);loopPageKeys[to].focus();}
};
function showPages(){
  const p=currentPattern(),now=loopPage();
  loopPageKeys.forEach((key,g)=>{
    let held=0,on=0;
    [...key.lastChild.children].forEach((lamp,i)=>{
      const r=g*M.LOOP_ROWS+i,s=loopKit[r],lit=!!s&&Object.keys(p.loops[r]).some(b=>+b<p.bars);held+=!!s;on+=lit;
      lamp.classList.toggle('held',!!s);lamp.classList.toggle('lit',lit);
    });
    key.setAttribute('aria-pressed',String(g===now));key.tabIndex=g===now?0:-1;
    key.title='Page '+pageLetter(g)+': '+(held?held+(held===1?' loop, ':' loops, ')+(on||'none')+' playing in this pattern':'empty');key.setAttribute('aria-label',key.title);
  });
}
function pickLoops(r){
  if(loopBusy){status('Finishing the current load.');return;}
  selectLoop(r);loopTarget=r;$('loopPick').value='';$('loopPick').click();
}
// Put a new set of loops in place, light their bars, and start matching the ones that just arrived.
function seatLoops(kit,rows){
  remember();const p=currentPattern(),blank=!M.count(p.grid)&&!M.count(p.hits)&&!M.count(p.loops);
  loopKit=kit;activeLoop=rows[0];
  // Files that ran over onto another page wait there switched off. A whole crate at once would only be noise.
  const here=rows.filter(i=>loopPage(i)===loopPage(rows[0]));
  for(const i of here)if(!Object.keys(p.loops[i]).length)for(let bar=0;bar<M.PAGES;bar++)p.loops[i][bar]=1;
  if(blank)p.bars=Math.min(M.PAGES,Math.max(1,...here.map(i=>Math.ceil(kit[i].beats/4))));
  storeLoops();if(ctx)mixDrums();showRanges();persist();if(screenMode==='song')renderSong();for(const i of rows)askFit(i);
  if(playing&&rows.some(i=>loopVoices[i]))for(const i of rows)endLoop(i,ctx.currentTime);
}
// Load files into row r, then into the empty rows after it, page after page.
async function takeLoops(files,r){
  files=[...files];if(!files.length||loopBusy)return;
  if(loopKit[r]?.origin&&!confirm('Replace the print in '+loopPlace(r)+' and remove its saved source? Save the project first to keep a copy.'))return;
  loopBusy=true;refreshLoops();const kit=loopKit.slice(),done=[],failed=[];let row=r;
  try{
    for(const file of files){
      if(done.length){row=freeLoop(r,kit);if(row<0){failed.push(loopsFull);break;}}
      try{
        if(file.size>60000000)throw new Error('Choose a file under 60 MB.');
        kit[row]=freshLoop(await decodeLoop(file.name.slice(0,200),new Uint8Array(await file.arrayBuffer())));done.push(row);
      }catch(e){failed.push(e.message);}
    }
    if(!done.length)return;
    seatLoops(kit,done);
  }finally{
    loopBusy=false;refreshLoops();
    const s=loopKit[done[0]],over=done.filter(i=>loopPage(i)!==loopPage(done[0]));
    status(failed.length?failed[0]:done.length>1?done.length+' loops loaded and matched to '+bpm+' BPM.'+(over.length?' '+over.length+' of them went onto page '+[...new Set(over.map(i=>pageLetter(loopPage(i))))].join(' and ')+', switched off for now.':''):'Loaded as '+beatText(s.beats)+' and matched to '+bpm+' BPM.'+(playing?'':' Press Play.'));
  }
}
$('loopPick').onchange=()=>takeLoops($('loopPick').files,loopTarget);
for(const type of ['dragover','dragleave','drop'])$('studio').addEventListener(type,e=>{
  if(!loopPanel||!e.dataTransfer?.types.includes('Files'))return;
  e.preventDefault();$('studio').classList.toggle('dropping',type==='dragover');
  if(type!=='drop')return;
  // Onto a row, onto a page key, or anywhere else for the first empty row of the page on show.
  const row=e.target.closest('[data-loop]')?.dataset.loop,page=e.target.closest('[data-page]')?.dataset.page,free=freeLoop((page??loopPage())*M.LOOP_ROWS);
  takeLoops(e.dataTransfer.files,row!==undefined?+row:free>=0?free:activeLoop);
});
// Loudness along a cut, 24 points to the beat, for drawing.
const inks=new Map();
function loopInk(s){
  const key=editKey(s);if(inks.has(key))return inks.get(key);
  const data=s.buffer.getChannelData(0),sr=s.buffer.sampleRate,from=s.a*sr,n=s.beats*24,size=(s.b-s.a)*sr/n,out=new Float32Array(n);let top=.01;
  for(let i=0;i<n;i++){
    const end=Math.min(data.length,from+(i+1)*size),hop=Math.max(1,Math.floor(size/120));
    for(let j=Math.floor(from+i*size);j<end;j+=hop)out[i]=Math.max(out[i],Math.abs(data[j]));
    top=Math.max(top,out[i]);
  }
  for(let i=0;i<n;i++)out[i]/=top;if(s.reverse)out.reverse();
  if(inks.size>160)inks.clear();inks.set(key,out);return out;
}
let loopUnit=4;
const loopLimit=M.PAGES*4;
function loopCells(){
  loopLanes.forEach((lane,i)=>{
    const art=lane.lastElementChild;
    lane.replaceChildren();lane.style.gridTemplateColumns='repeat('+loopLimit/loopUnit+',minmax(0,1fr))';
    for(let t=0;t<loopLimit;t+=loopUnit){
      const b=document.createElement('button');b.type='button';b.className='cell';b.dataset.beat=t;
      b.dataset.bar=Math.floor(t/4);b.tabIndex=!i&&!t?0:-1;
      if(!(t%4))b.classList.add('barStart');lane.append(b);
    }
    lane.append(art);
  });
}
loopCells();
$('loopResolution').onclick=e=>{
  const key=e.target.closest('button');if(!key)return;
  loopUnit=+key.value;
  for(const b of $('loopResolution').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===key));
  loopCells();refreshLoops();window.SecondScreens?.changed();
};
function loopBlock(row,t,bars){
  const boundary=bars*4;
  let a=t,b=t+1;
  while(a>0&&a!==boundary&&M.loopBeatOn(row,a-1))a--;
  while(b<loopLimit&&b!==boundary&&M.loopBeatOn(row,b))b++;
  return [a,b];
}
function renderLoops(){
  const p=currentPattern();
  loopLanes.forEach((lane,i)=>{
    const r=rowAt(i),s=loopKit[r],row=p.loops[r],art=lane.lastElementChild,g=art.getContext('2d'),unit=art.width/loopLimit;
    lane.dataset.loop=r;lane.classList.toggle('loaded',!!s);g.clearRect(0,0,art.width,art.height);
    for(let t=0;t<loopLimit;t+=loopUnit){
      const b=lane.children[t/loopUnit],outside=t>=p.bars*4;
      let count=0;for(let j=t;j<t+loopUnit;j++)count+=+M.loopBeatOn(row,j);
      b.setAttribute('aria-pressed',count===loopUnit?'true':count?'mixed':'false');b.classList.toggle('outside',outside);
      b.setAttribute('aria-label',loopLabel(r)+', bar '+(1+Math.floor(t/4))+', beat '+(1+t%4)+(outside?', outside pattern':''));
    }
    for(let t=0;t<loopLimit;){
      if(!M.loopBeatOn(row,t)){t++;continue;}
      const [a,b]=loopBlock(row,t,p.bars),x=a*unit+2,w=(b-a)*unit-4,h=art.height;
      g.globalAlpha=a>=p.bars*4?.28:s?1:.35;
      const fill=g.createLinearGradient(0,0,0,h);fill.addColorStop(0,'#c5e7ff');fill.addColorStop(1,'#609ed0');
      g.fillStyle=fill;g.beginPath();g.roundRect(x,3,w,h-6,5);g.fill();
      g.fillStyle='#14304d99';
      for(let j=a+1;j<b;j++)if(!(j%loopUnit))g.fillRect(j*unit,3,2,h-6);
      if(s){
        const ink=loopInk(s);g.fillStyle='#0b2030cc';
        for(let j=0;j<(b-a)*24;j++){
          const amp=Math.max(1,ink[j%ink.length]*h*.38);
          g.fillRect(x+3+j*(w-6)/((b-a)*24),h/2-amp,1,amp*2);
        }
      }
      g.fillStyle='#fff5ce';for(const edge of [x+1,x+w-4])g.fillRect(edge,10,3,h-20);
      g.globalAlpha=1;t=b;
    }
  });
  $('loopCount').textContent=loopKit.filter((s,r)=>s&&Object.keys(p.loops[r]).some(b=>+b<p.bars)).length+' playing';
  showPages();showLoopColumn();
}
function showLoopColumn(){
  if(!loopPanel)return;
  const bar=Math.floor(patternStep()/COLS);
  for(const lane of loopLanes)for(let i=0;i<loopLimit/loopUnit;i++)lane.children[i].classList.toggle('playhead',i===Math.floor(patternStep()/(loopUnit*4)));
  [...$('loopBars').children].forEach((n,i)=>n.classList.toggle('current',i===bar));
}
function markHeard(){
  loopRows.forEach((line,i)=>line.classList.toggle('heard',rowAt(i)===loopHeard));
  const on=loopHeard===activeLoop;$('loopHear').setAttribute('aria-pressed',String(on));$('loopHear').lastChild.textContent=on?'Stop':'Audition';
}
const loopKnobs=[['level','Level',0,1,.01,.8,v=>Math.round(v*100)+'%'],['tune','Tune',-24,24,1,0,v=>(v>0?'+':'')+v+' st'],
  ['pan','Pan',-1,1,.01,0,v=>v===0?'Center':(v<0?'L ':'R ')+Math.round(Math.abs(v)*100)]];
// Every change to a loop goes through here.
function changeLoop(change,quiet){
  const s=loopKit[activeLoop];if(!s||loopBusy)return;
  if(!quiet)remember();
  loopKit=loopKit.slice();loopKit[activeLoop]={...s,...change};
  if(ctx)mixDrums();askFit(activeLoop);refreshLoops();persist();
}
for(const [field,name,min,max,step,value,fmt] of loopKnobs){
  const wrap=document.createElement('label'),title=document.createElement('span'),dial=document.createElement('input'),out=document.createElement('output');
  wrap.className='control';wrap.htmlFor='loop-'+field;title.textContent=name;Object.assign(dial,{id:wrap.htmlFor,type:'range',min,max,step,value});
  dial.setAttribute('aria-label','Loop '+name.toLowerCase());out.id=dial.id+'Value';out.htmlFor=dial.id;out.value=fmt(value);
  dial.oninput=()=>{if(loopKit[activeLoop]?.[field]!==+dial.value)changeLoop({[field]:+dial.value},true);};
  for(const type of ['pointerdown','keydown','dblclick'])dial.addEventListener(type,()=>{if(!dial.disabled)remember();});
  wrap.append(title,out,dial);$('loopControls').append(wrap);
}
function drawLoop(){
  const canvas=$('loopWave'),g=canvas.getContext('2d'),{width:w,height:h}=canvas,s=loopKit[activeLoop];g.clearRect(0,0,w,h);
  for(const id of ['loopIn','loopOut'])$(id).hidden=!s;$('loopEmpty').hidden=!!s||loopBusy;
  if(!s)return;
  const d=s.buffer.duration,x=t=>t/d*w,data=s.buffer.getChannelData(0),size=data.length/w;
  if(drawLoop.key!==s.key){
    drawLoop.key=s.key;const ink=drawLoop.ink=new Float32Array(w/2);let top=.01;
    for(let i=0;i<ink.length;i++){for(let j=Math.floor(i*2*size),end=Math.min(data.length,(i+1)*2*size),hop=Math.max(1,Math.floor(size/60));j<end;j+=hop)ink[i]=Math.max(ink[i],Math.abs(data[j]));top=Math.max(top,ink[i]);}
    for(let i=0;i<ink.length;i++)ink[i]/=top;
  }
  g.fillStyle='#8cc6f22b';g.fillRect(x(s.a),0,x(s.b)-x(s.a),h);
  const beat=(s.b-s.a)/s.beats;
  for(let i=1;i<s.beats;i++){g.fillStyle=i%4?'#a9d6f82e':'#a9d6f88c';g.fillRect(x(s.a+i*beat)-1,0,i%4?1.5:2.5,h);}
  drawLoop.ink.forEach((v,i)=>{const at=i*2/w*d;g.fillStyle=at>=s.a&&at<s.b?'#b7e0ff':'#6f8ba088';const y=Math.max(1,v*h*.44);g.fillRect(i*2,h/2-y,1.5,y*2);});
  for(const [id,at] of [['loopIn',s.a],['loopOut',s.b]]){$(id).style.left=at/d*100+'%';$(id).setAttribute('aria-valuemin',0);$(id).setAttribute('aria-valuemax',d.toFixed(2));$(id).setAttribute('aria-valuenow',at.toFixed(2));$(id).setAttribute('aria-valuetext',at.toFixed(2)+' seconds');}
}
function refreshLoops(){
  const s=loopKit[activeLoop],off=!s||loopBusy;
  loopRows.forEach((line,i)=>{
    const r=rowAt(i),[name,hear]=line.children,label=loopLabel(r);line.dataset.loop=r;line.classList.toggle('selected',r===activeLoop);line.classList.toggle('loaded',!!loopKit[r]);
    name.firstChild.textContent=label;name.title=loopKit[r]?label:'Load a loop here';name.setAttribute('aria-label',loopKit[r]?'Select '+label:'Load a loop into '+loopPlace(r));
    hear.title=loopKit[r]?'Hear '+label:'Load a loop here';hear.setAttribute('aria-label',hear.title);
  });
  $('clearLoopSlot').title=s?'Unload “'+loopLabel(activeLoop)+'” from '+loopPlace(activeLoop)+' and keep its bars':'Loop '+loopPlace(activeLoop)+' is empty';
  $('loopStatus').textContent=loopKit.filter(Boolean).length+' / '+M.LOOPS;
  $('loopTitle').textContent=loopLabel(activeLoop);$('loopTitle').title=s?.name||'';$('loopRename').hidden=!s;$('loopRename').disabled=off;
  $('loopSize').textContent=loopBusy?'LOADING':s?beatText(s.beats):'EMPTY';
  if(s){
    const own=s.beats*60/(s.b-s.a),shift=12*Math.log2(bpm/own);
    $('loopMatch').textContent=(Math.abs(own-Math.round(own))<.06?Math.round(own):own.toFixed(1))+' → '+bpm+' BPM';
    $('loopMatchNote').textContent=Math.abs(shift)<.01?'Already at the song’s tempo':s.fit==='keep'?(own<bpm?'Sped up':'Slowed down')+', pitch kept':(own<bpm?'Sped up':'Slowed down')+', pitch '+(shift>0?'+':'')+shift.toFixed(1)+' st';
  }else{$('loopMatch').textContent='– –';$('loopMatchNote').textContent='Loads at the song’s tempo';}
  $('loopLoad').disabled=loopBusy;for(const id of ['loopHear','loopEject','clearLoopSlot','loopKeep','loopVari','loopBlade','loopBeats','loopReverse','loopReset'])$(id).disabled=off;
  for(const [id,fit] of [['loopKeep','keep'],['loopVari','pitch']]){const on=!!s&&s.fit===fit;$(id).setAttribute('aria-pressed',String(on));$(id).classList.toggle('primary',on);}
  for(const [field,,,,,value,fmt] of loopKnobs){const v=s?.[field]??value,dial=$('loop-'+field),free=field!=='tune'||s?.fit!=='pitch';dial.disabled=off||!free;dial.value=v;$('loop-'+field+'Value').value=free?fmt(v):'By speed';}
  const beats=s?.beats||4,lengths=[...new Set([1,2,4,8,16,32,64,beats])].sort((a,b)=>a-b);
  $('loopBeats').replaceChildren(...lengths.map(n=>new Option(beatText(n),n)));$('loopBeats').value=beats;
  const beat=s?(s.b-s.a)/s.beats:0,spare=.06*beat;
  $('loopFirst').disabled=$('loopLast').disabled=off||s.beats%2>0;
  $('loopDouble').disabled=off||s.beats*2>M.LOOP_BEATS||(s.b-s.a)*2>s.buffer.duration+spare;
  $('loopBack').disabled=off||s.a<beat-spare;$('loopAhead').disabled=off||s.b+beat>s.buffer.duration+spare;
  $('loopReverse').setAttribute('aria-pressed',String(!!s?.reverse));
  for(const button of $('loopQuantize').querySelectorAll('button')){
    button.disabled=off;
    button.setAttribute('aria-pressed',String(+button.value===(s?.quantize||0)));
  }
  $('loopStrength').value=s?.strength??.75;
  $('loopStrength').disabled=off||!s?.quantize;
  $('loopVolume').value=Math.round(mixer.loopLevel*100);$('loopVolumeVal').value=Math.round(mixer.loopLevel*100)+'%';
  const p=currentPattern(),lit=Object.keys(p.loops[activeLoop]).some(b=>+b<p.bars);
  $('loopHint').textContent=!s?'Click a row to load a loop. It matches the song’s tempo by itself.':
    !lit?'Tap a bar to play this loop there.':
    s.beats>p.bars*4&&M.loopFull(p,activeLoop)?'This loop is longer than the pattern, so it keeps rolling while the pattern repeats.':
    'Click to place or clear. Drag a block to move, its ends to resize, or Shift-drag to erase.';
  syncDials($('loopControls'));markHeard();drawLoop();renderLoops();
}
// THE EDITOR
$('loopFirst').onclick=()=>{const s=loopKit[activeLoop];changeLoop({b:(s.a+s.b)/2,beats:s.beats/2});};
$('loopLast').onclick=()=>{const s=loopKit[activeLoop];changeLoop({a:(s.a+s.b)/2,beats:s.beats/2});};
$('loopDouble').onclick=()=>{
  const s=loopKit[activeLoop],d=s.buffer.duration,size=(s.b-s.a)*2,b=Math.min(d,s.a+size);
  changeLoop({a:Math.max(0,b-size),b,beats:s.beats*2});
};
function slideLoop(by,quiet){                               // move the cut along the file, keeping its size
  const s=loopKit[activeLoop],size=s.b-s.a,a=Math.max(0,Math.min(s.buffer.duration-size,s.a+by));
  if(Math.abs(a-s.a)>1e-6)changeLoop({a,b:a+size},quiet);
}
const loopBeat=()=>{const s=loopKit[activeLoop];return (s.b-s.a)/s.beats;};
$('loopBack').onclick=()=>slideLoop(-loopBeat());$('loopAhead').onclick=()=>slideLoop(loopBeat());
$('loopReverse').onclick=()=>changeLoop({reverse:!loopKit[activeLoop].reverse});
$('loopRename').onclick=()=>renameLoop(activeLoop,$('loopTitle'),{after:()=>$('loopRename').focus({preventScroll:true})});
$('loopReset').onclick=()=>{const s=loopKit[activeLoop],{beats,b}=freshLoop(s);changeLoop({a:0,b,beats,reverse:false,quantize:0,strength:.75});};
$('loopQuantize').onclick=e=>{
  const button=e.target.closest('button'),s=loopKit[activeLoop];
  if(button&&s&&+button.value!==(s.quantize||0))changeLoop({quantize:+button.value});
};
$('loopStrength').onchange=()=>changeLoop({strength:+$('loopStrength').value});
$('loopBeats').onchange=()=>changeLoop({beats:+$('loopBeats').value});
$('loopKeep').onclick=()=>changeLoop({fit:'keep'});$('loopVari').onclick=()=>changeLoop({fit:'pitch'});
$('loopLoad').onclick=()=>pickLoops(activeLoop);$('loopHear').onclick=()=>hearLoop(activeLoop);
$('clearLoopSlot').onclick=$('loopEject').onclick=()=>{
  if(!loopKit[activeLoop]||loopBusy)return;
  if(loopKit[activeLoop].origin&&!confirm('Clear the print in '+loopPlace(activeLoop)+' and remove its saved source? Save the project first to keep a copy.'))return;
  remember();if(loopHeard===activeLoop)stopHearing();if(ctx)endLoop(activeLoop,ctx.currentTime);
  loopKit=loopKit.slice();loopKit[activeLoop]=null;storeLoops();persist();refreshLoops();status('Loop '+loopPlace(activeLoop)+' cleared. Bars kept. Undo restores the sample.');
};
$('loopFx').onclick=()=>{lab.show('loops');go('lab');};
{
  let held=false;const f=$('loopVolume');
  f.oninput=()=>{if(!held){remember();held=true;}mixer.loopLevel=+f.value/100;mixDrums();$('loopVolumeVal').value=f.value+'%';persist();};
  f.onchange=f.onblur=()=>{held=false;};
}
// Move one edge. With Snap on it jumps by the loop's own beats and the length follows.
// With Snap off it trims freely, and the same number of beats is refitted to the new cut.
function cutLoop(from,edge,t,quiet){
  const d=from.buffer.duration,beat=(from.b-from.a)/from.beats,start=edge==='a',fixed=start?from.b:from.a;
  let beats=from.beats,at;
  if($('loopSnap').checked){
    const most=Math.min(M.LOOP_BEATS,Math.floor((start?fixed:d-fixed)/beat+.06));
    beats=Math.max(1,Math.min(most,Math.round(Math.abs(t-fixed)/beat)));at=fixed+(start?-1:1)*beats*beat;
  }else at=start?Math.min(fixed-.05,t):Math.max(fixed+.05,t);
  at=Math.max(0,Math.min(d,at));
  if(Math.abs(at-loopKit[activeLoop][edge])>1e-6)changeLoop({[edge]:at,beats},quiet);
}
{
  const track=$('loopTrack');let drag=null;
  const time=e=>{const box=track.getBoundingClientRect();return (e.clientX-box.left)/box.width*loopKit[activeLoop].buffer.duration;};
  track.onpointerdown=e=>{
    const s=loopKit[activeLoop];if(!s||loopBusy||e.button!==0||!e.isPrimary)return;
    const edge=e.target.closest('.loopEdge'),t=time(e);if(!edge&&(t<s.a||t>s.b))return;
    e.preventDefault();edge?.focus({preventScroll:true});track.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,row:activeLoop,from:s,edge:edge?.id==='loopIn'?'a':edge?'b':null,grab:edge?t-(edge.id==='loopIn'?s.a:s.b):t-s.a,moved:false};
    track.classList.toggle('sliding',!edge);
  };
  track.onpointermove=e=>{
    if(drag?.id!==e.pointerId||drag.row!==activeLoop||!loopKit[activeLoop])return;
    const now=loopKit[activeLoop],t=time(e)-drag.grab,before=now;
    if(!drag.moved){if(Math.abs(t-(drag.edge?drag.from[drag.edge]:drag.from.a))/now.buffer.duration*track.clientWidth<3)return;remember();drag.moved=true;}
    if(drag.edge)cutLoop(drag.from,drag.edge,t,true);
    else{const beat=loopBeat(),by=t-now.a;slideLoop($('loopSnap').checked?Math.trunc(by/beat+Math.sign(by)*.3)*beat:by,true);}
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])track.addEventListener(type,e=>{if(drag?.id===e.pointerId){drag=null;track.classList.remove('sliding');}});
  for(const [id,edge] of [['loopIn','a'],['loopOut','b']])$(id).onkeydown=e=>{
    const way={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key],s=loopKit[activeLoop];if(!way||!s)return;
    e.preventDefault();cutLoop(s,edge,s[edge]+way*($('loopSnap').checked?loopBeat():.01));
  };
}
// Edits snap in beats. Drag previews always begin with the untouched row.
{
  let drag=null;
  function startBlock(b,e){
    const p=currentPattern(),r=barRow(b),row=p.loops[r],t=+b.dataset.beat;
    const rect=b.parentElement.getBoundingClientRect(),width=rect.width/loopLimit;
    const pos=e?(e.clientX-rect.left)/width:t;
    const at=Math.min(t+loopUnit-1,Math.max(t,Math.floor(pos)));
    const on=M.loopBeatOn(row,at);
    loopGrid.querySelector('[tabindex="0"]').tabIndex=-1;b.tabIndex=0;b.focus({preventScroll:true});
    selectLoop(r);if(!loopKit[r]&&!on)return;
    const [a,z]=loopBlock(row,at,p.bars),edge=Math.min(6,(z-a)*width*.24);
    const kind=e?.shiftKey||!loopKit[r]?'erase':!on||t>=p.bars*4?'paint':
      (pos-a)*width<edge?'left':(z-pos)*width<edge?'right':'move';
    drag={p,r,row:{...row},bars:p.bars,t,a,z,kind,width,left:rect.left,x:e?.clientX,id:e?.pointerId};
  }
  function preview(e){
    const d=drag,{p,r,t,kind,width}=d;
    const pos=e?(e.clientX-d.left)/width:t;
    const cell=Math.max(0,Math.min(loopLimit-loopUnit,Math.floor(pos/loopUnit)*loopUnit));
    const edge=Math.round(pos/loopUnit)*loopUnit;
    const row={...d.row};
    const mark=(a,b,on)=>{for(let j=a;j<b;j++)M.setLoopBeat(row,j,on);};
    let a=Math.min(cell,t),b=Math.max(cell,t)+loopUnit;
    let on=kind!=='erase';
    if(!d.moved){
      on=kind==='paint';
      if(on&&loopUnit===1&&loopKit[r].beats===2&&t%4<3)b=t+2;
    }else if(kind!=='paint'&&kind!=='erase'){
      mark(d.a,d.z,false);a=d.a;b=d.z;
      if(kind==='left')a=Math.max(0,Math.min(b-loopUnit,edge));
      if(kind==='right')b=Math.min(loopLimit,Math.max(a+loopUnit,edge));
      if(kind==='move'){
        const shift=Math.max(-a,Math.min(loopLimit-b,Math.round((e.clientX-d.x)/width/loopUnit)*loopUnit));
        a+=shift;b+=shift;
      }
    }
    mark(a,b,on);
    const bars=on?Math.max(d.bars,Math.ceil(b/4)):d.bars;
    if(!d.changed){remember();d.changed=true;}
    p.loops[r]=row;if(p.bars!==bars){p.bars=bars;showRanges();}
    refreshLoops();
  }
  function finish(e){
    if(!drag||e&&drag.id!==e.pointerId)return;
    if(e&&e.type!=='pointerup'){
      drag.p.loops[drag.r]=drag.row;drag.p.bars=drag.bars;showRanges();refreshLoops();
    }else{
      preview(e);persist();window.SecondScreens?.changed();
    }
    drag=null;
  }
  loopGrid.onpointerdown=e=>{
    const b=e.target.closest('.cell');if(!b||e.button||!e.isPrimary||drag)return;
    e.preventDefault();startBlock(b,e);if(drag)loopGrid.setPointerCapture(e.pointerId);
  };
  loopGrid.onpointermove=e=>{
    if(!drag){
      const b=e.target.closest('.cell');if(!b)return;
      const rect=b.parentElement.getBoundingClientRect(),w=rect.width/loopLimit,pos=(e.clientX-rect.left)/w;
      const row=currentPattern().loops[barRow(b)],at=Math.floor(pos);
      const [a,z]=loopBlock(row,at,currentPattern().bars);
      b.style.cursor=!M.loopBeatOn(row,at)?'cell':Math.min(pos-a,z-pos)*w<Math.min(6,(z-a)*w*.24)?'ew-resize':'grab';return;
    }
    if(e.pointerId!==drag.id||!drag.moved&&Math.abs(e.clientX-drag.x)<4)return;
    drag.moved=true;preview(e);
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])loopGrid.addEventListener(type,finish);
  loopGrid.onclick=e=>{const b=e.target.closest('.cell');if(!e.detail&&b&&!drag){startBlock(b);finish();}};
  loopGrid.onkeydown=e=>{
    const b=e.target.closest('.cell'),move={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(!b||!move)return;
    e.preventDefault();const next=loopLanes[Math.max(0,Math.min(M.LOOP_ROWS-1,barRow(b)%M.LOOP_ROWS+move[0]))].children[Math.max(0,Math.min(loopLimit/loopUnit-1,+b.dataset.beat/loopUnit+move[1]))];
    b.tabIndex=-1;next.tabIndex=0;next.focus({preventScroll:true});
  };
}
// The white line over the cut, and the lights beside the names.
let loopTempo=0,loopsLit='';
function loopTick(){
  if(loopTempo!==bpm){loopTempo=bpm;if(loopPanel)refreshLoops();if(loopHeard>=0)keepHearing();}
  if(!loopPanel||view!=='keys')return;
  const v=loopVoices[activeLoop],s=loopKit[activeLoop],head=$('loopHead'),now=ctx?.currentTime||0;head.hidden=!v||!s||now<v.origin;
  if(!head.hidden){const share=((now-v.origin)%v.length)/v.length,at=s.reverse?s.b-share*(s.b-s.a):s.a+share*(s.b-s.a);head.style.left=at/s.buffer.duration*100+'%';}
  const lit=loopPage()+loopVoices.map(v=>v?1:0).join('');if(lit===loopsLit)return;loopsLit=lit;
  loopRows.forEach((line,i)=>line.classList.toggle('sounding',!!loopVoices[rowAt(i)]));
  loopPageKeys.forEach((key,g)=>[...key.lastChild.children].forEach((lamp,i)=>lamp.classList.toggle('sounding',!!loopVoices[g*M.LOOP_ROWS+i])));
}
$('loopPanelKey').onclick=()=>flipPanel('loops');
