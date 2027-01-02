'use strict';
(()=>{
 const {clamp,end,index,windowOf,level,render}=SpliceAudio;
 const desk=$('spliceDesk'),wave=$('spWave'),stage=$('spStage'),hint=$('spHint');
 const tools=[...desk.querySelectorAll('[data-tool]')],tips={
  move:'Drag tape to move or stage it. Bottom grips trim, top dots fade, gold line adjusts volume.',
  razor:'Click to split or drag across a region to isolate a slice. Then drag it up to staging.',
  blend:'Click the seam between two touching clips to crossfade them. Click again to remove.',
  echo:'Paint across the tape. Height sets echo send. Four eighth-note repeats wrap around the loop.',
  pencil:'Drag either end of a glowing line to shape its slope. Double-click the line to erase it.'
 };
 const history=[],future=[],ruler=25;
 let slot,row,reel,state,tool,zoom,scroll,grab,voice,token=0,session=0,frame,peaks;
 const n=()=>reel.length,span=()=>n()/zoom,px=t=>(t-scroll)*wave.clientWidth/span();
 const seconds=t=>(t/reel.sampleRate).toFixed(3)+' s';
 const gridsize=()=>n()/slot.beats/(+$('spSnap').value||1);
 const snap=t=>clamp(Math.round(+$('spSnap').value?Math.round(t/gridsize())*gridsize():t),0,n());
 const onStage=()=>state.stage.includes(state.sel);
 const clipAt=t=>state.clips.find(c=>c.at<=t&&t<end(c));
 function selectTool(name){
  tool=name;hint.textContent=tips[name];$('spGuide').hidden=true;
  tools.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===name)));
  wave.style.cursor=name==='move'?'grab':'crosshair';
 }
 for(const b of tools){b.title=tips[b.dataset.tool];b.onclick=()=>selectTool(b.dataset.tool);}
 function rememberEdit(previous=structuredClone(state)){
  silence();history.push(previous);if(history.length>80)history.shift();future.length=0;
 }
 function restore(from,to){
  if(!from.length||grab)return;
  silence();to.push(state);state=from.pop();refresh();
 }
 $('spUndo').onclick=()=>restore(history,future);
 $('spRedo').onclick=()=>restore(future,history);
 function marker(t){
  const x=px(t),h=$('spHead');
  h.hidden=x<0||x>wave.clientWidth;h.style.left=Math.min(x,wave.clientWidth-2)+'px';
  $('spTime').textContent=seconds(t);
 }
 function silence(){
  ++token;cancelAnimationFrame(frame);
  if(voice){voice.onended=null;voice.stop();voice.disconnect();voice=null;}
  $('spPlay').textContent='▶ Play';$('spSolo').textContent='▶ Slice';
  if(reel)marker(state.cursor);
 }
 async function listen(solo=false){
  if(voice){silence();return;}
  const id=++token;
  try{
   await ensureAudio();if(id!==token||!desk.open)return;
   const c=state.sel;
   const buffer=render(reel,solo?{clips:[{...c,at:0}],echoes:[]}:state,slot.beats);
   voice=ctx.createBufferSource();voice.buffer=buffer;voice.connect(loopChannels[row].gain);
   voice.onended=silence;
   if(solo){
    $('spSolo').textContent='■ Stop';voice.start(0,0,c.len/buffer.sampleRate);
   }else{
    const start=ctx.currentTime,offset=state.cursor%n();
    $('spPlay').textContent='■ Stop';voice.loop=true;voice.start(start,offset/buffer.sampleRate);
    function tick(){
     const t=(offset+(ctx.currentTime-start)*buffer.sampleRate)%n();
     if(zoom>1&&(t<scroll-1||t>=scroll+span()+1))pan(t);
     marker(t);frame=requestAnimationFrame(tick);
    }
    tick();
   }
  }catch(e){silence();hint.textContent=e.message;}
 }
 $('spPlay').onclick=()=>listen();
 $('spSolo').onclick=()=>listen(true);
 function cue(t){
  const resume=voice?.loop;silence();state.cursor=t;marker(t);if(resume)listen();
 }
 $('spStart').onclick=()=>{pan(0);cue(0);};
 document.addEventListener('visibilitychange',()=>{if(desk.open&&document.hidden)silence();});
 // A peak cache keeps zooming and handle motion independent of the full reel length.
 function preparePeaks(){
  peaks=new Float32Array(Math.ceil(n()/64));
  for(let ch=0;ch<reel.numberOfChannels;ch++){
   const data=reel.getChannelData(ch);
   for(let i=0;i<data.length;i++)peaks[i>>6]=Math.max(peaks[i>>6],Math.abs(data[i]));
  }
 }
 function trace(g,c,left,right,top,bottom,color){
  const w=right-left,h=(bottom-top)*.46,mid=top+h/.92,data=reel.getChannelData(0),rightData=reel.getChannelData(reel.numberOfChannels-1);
  const limit=Math.min(right,g.canvas.clientWidth);
  g.fillStyle=color;
  for(let x=Math.max(0,Math.ceil(left));x<limit;x++){
   const i=Math.floor((x-left)*c.len/w),j=Math.min(c.len-1,Math.floor((x+1-left)*c.len/w));
   const a=index(c,i),b=index(c,j);
   let high=0;
   if(j-i>=64){
    for(let p=Math.min(a,b)>>6;p<=(Math.max(a,b)>>6);p++)high=Math.max(high,peaks[p]);
   }else{
    for(let p=Math.min(a,b);p<=Math.max(a,b);p++)high=Math.max(high,Math.abs(data[p]),Math.abs(rightData[p]));
   }
   const amp=Math.min(1,high*level(c,i))*h;
   g.fillRect(x,mid-amp,1,Math.max(1,amp*2));
  }
 }
 function context(canvas){
  const d=Math.min(2,devicePixelRatio);
  canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);
  const g=canvas.getContext('2d');g.scale(d,d);return g;
 }
 function shelf(){
  stage.replaceChildren(...state.stage.map((c,i)=>{
   const b=document.createElement('button'),art=document.createElement('canvas'),tag=document.createElement('span');
   b.dataset.clip=i;b.setAttribute('aria-pressed',String(state.sel===c));
   b.title='Drag onto the play area to paste a copy';
   tag.textContent=(c.rev?'◀ ':'')+String(i+1).padStart(2,'0')+' · '+seconds(c.len);
   b.append(art,tag);return b;
  }));
  [...stage.children].forEach((b,i)=>{
   const art=b.firstChild;trace(context(art),state.stage[i],0,art.clientWidth,0,art.clientHeight,'#ffd491');
  });
  $('spCount').textContent=String(state.stage.length).padStart(2,'0');
 }
 function refresh(){
  if(!reel)return;
  shelf();draw();
  for(const id of ['spCopy','spDelete','spReverse','spSolo'])$(id).disabled=!state.sel;
  $('spLift').disabled=!state.sel||onStage();
  $('spPaste').disabled=!state.copy&&!onStage();
  $('spUndo').disabled=!history.length;$('spRedo').disabled=!future.length;
  $('spReverse').setAttribute('aria-pressed',String(!!state.sel?.rev));
  $('spApply').disabled=!state.clips.length;$('spNew').disabled=!state.clips.length||freeLoop()<0;
 }
 const gainY=g=>ruler+18+(wave.clientHeight-ruler-36)*(1-g/2);
 const echoY=v=>ruler+9+(1-v)*(wave.clientHeight-ruler-18);
 function draw(){
  if(!reel||!wave.clientWidth)return;
  const g=context(wave),w=wave.clientWidth,h=wave.clientHeight;
  function line(x,y,X,Y,col,size=1){
   g.strokeStyle=col;g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  }
  function dot(x,y,col){
   g.beginPath();g.arc(x,y,5.5,0,Math.PI*2);g.fillStyle=col;g.fill();g.lineWidth=1.6;g.strokeStyle='#182820';g.stroke();
  }
  g.fillStyle='#0d1615';g.fillRect(0,0,w,ruler);
  const beat=n()/slot.beats,step=beat/4;
  g.font='bold 12px monospace';
  for(let i=0;i<slot.beats*4;i++){
   const x=px(i*step);if(x<0||x>w)continue;
   const bar=i%16===0;
   line(x,i%4?20:0,x,h,bar?'#9fd3c070':i%4?'#a1bba91c':'#a1bba93a');
   if(!((i%16)&&beat*w/span()<38)&&!(i%4)){
    g.fillStyle=bar?'#ffe2a9':'#91b7ac';g.fillText((1+Math.floor(i/16))+'.'+(1+i/4%4),x+6,16);
   }
  }
  for(const c of state.clips){
   const l=px(c.at),r=px(end(c)),sel=c===state.sel;
   if(l>w||r<0)continue;
   g.save();g.beginPath();g.rect(l,ruler,r-l,h-ruler);g.clip();
   const bg=g.createLinearGradient(0,ruler,0,h);
   bg.addColorStop(0,sel?'#35645baf':'#24453fa0');bg.addColorStop(1,'#0b211d7a');
   g.fillStyle=bg;g.fillRect(l,ruler,r-l,h);
   trace(g,c,l,r,ruler,h,c.rev?'#f6b67d':sel?'#99f1d8':'#62b8a6');
   g.strokeStyle=sel?'#ffd089':'#729d92';g.lineWidth=sel?2:1;g.strokeRect(l+1,ruler+1,r-l-2,h-ruler-2);
   const y=gainY(c.gain);
   line(l,y+2,r,y+2,'#18221ccc',2);line(l,y,r,y,'#ffc362',2);
   for(const side of [0,1]){
    const edge=side?r:l,sign=side?-1:1,fade=px(side?end(c)-c.fo:c.at+c.fi);
    const x=clamp(fade,l+9,r-9);
    if(Math.abs(fade-edge)>1){
     g.fillStyle='#02070785';g.beginPath();g.moveTo(edge,h-3);g.lineTo(x,ruler+10);g.lineTo(edge,ruler);g.fill();
     line(edge,h-3,x,ruler+10,'#fff0bb',1.8);
    }
    if(r-l>24){
     dot(x,ruler+10,'#fff3cc');
     g.fillStyle='#ffce86';g.fillRect(edge+2*sign,h-20,sign*10,17);
     g.fillStyle='#684123';g.fillRect(edge+6*sign,h-16,sign*2,10);
    }
   }
   if(r-l>90){
    g.fillStyle='#0a211fe0';g.fillRect(l+16,h-23,72,19);
    g.fillStyle='#ffddb1';g.fillText((c.rev?'◀ ':'')+Math.round(c.gain*100)+'%',l+22,h-9);
   }
   if(c.blend&&state.clips.some(a=>end(a)===c.at)){
    g.fillStyle='#efdaa6e0';g.fillRect(l,ruler+26,16,28);g.fillStyle='#483321';g.fillText('×',l+4,ruler+44);
   }
   g.restore();
  }
  for(const s of state.echoes){
   const x=px(s.a),y=echoY(s.v),X=px(s.b),Y=echoY(s.w);
   const glow=g.createLinearGradient(0,Math.min(y,Y),0,h);
   glow.addColorStop(0,'#d376ffb0');glow.addColorStop(.6,'#a13cf880');glow.addColorStop(1,'#8d33ff15');
   g.fillStyle=glow;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineTo(X,h);g.lineTo(x,h);g.fill();
   g.shadowColor='#e277ff';g.shadowBlur=10;line(x,y,X,Y,'#f5baff',3);g.shadowBlur=0;
   dot(x,y,'#ffcbfd');dot(X,Y,'#ffcbfd');
  }
  if(grab?.range){
   const [a,b]=grab.range;
   g.fillStyle='#ffaf4b50';g.fillRect(px(a),ruler,px(b)-px(a),h-ruler);
   for(const t of [a,b])line(px(t),ruler,px(t),h,'#ffc175',2);
  }
  marker(state.cursor);
 }
 function pan(t){
  scroll=clamp(Math.round(t),0,Math.floor(n()-span()));
  const slider=$('spPan');slider.hidden=zoom===1;slider.max=Math.floor(n()-span());slider.value=scroll;
  $('spZoom').textContent=zoom+'×';$('spPlus').disabled=zoom>=64;$('spMinus').disabled=zoom===1;draw();
 }
 function magnify(scale){
  zoom=clamp(zoom*scale,1,64);pan(state.cursor-span()/2);
 }
 $('spPan').oninput=e=>pan(+e.target.value);
 $('spPlus').onclick=()=>magnify(2);$('spMinus').onclick=()=>magnify(.5);
 new ResizeObserver(()=>{if(desk.open&&reel){draw();shelf();}}).observe(wave);
 function lift(){
  const c=state.sel;rememberEdit();state.clips=state.clips.filter(x=>x!==c);
  state.stage.push(c);state.cursor=c.at;state.copy={...c};refresh();stage.scrollLeft=stage.scrollWidth;
  hint.textContent='Lifted to staging. Drag back down to paste a copy over the tape.';
 }
 function place(c,t,move=false){
  rememberEdit();
  if(move)state.clips=state.clips.filter(x=>x!==c);
  const copy={...c,at:clamp(t,0,n()-c.len),blend:false};
  state.clips=SpliceAudio.put(state.clips,copy);state.sel=copy;state.cursor=end(copy);
  refresh();hint.textContent='Placed at '+seconds(copy.at)+' · Undo restores covered tape.';
 }
 $('spLift').onclick=lift;
 $('spCopy').onclick=()=>{state.copy={...state.sel};refresh();hint.textContent='Copied. Click the ruler to set the paste point.';};
 $('spPaste').onclick=()=>place(onStage()?state.sel:state.copy,state.cursor);
 $('spReverse').onclick=()=>{
  rememberEdit();const c=state.sel;c.rev=!c.rev;[c.fi,c.fo]=[c.fo,c.fi];
  if(onStage())state.copy={...c};refresh();
 };
 $('spDelete').onclick=()=>{
  rememberEdit();const list=onStage()?state.stage:state.clips;
  list.splice(list.indexOf(state.sel),1);state.sel=null;refresh();
 };
 function pointer(e){
  const rect=wave.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  const raw=clamp(Math.round(scroll+x/rect.width*span()),0,n());
  return {x,y,raw,t:snap(raw),v:clamp(1-(y-ruler-9)/(rect.height-ruler-18),0,1)};
 }
 function action(c,p){
  if(p.y<ruler)return 'cue';
  if(tool!=='move')return tool;
  if(!c)return 'cue';
  const l=px(c.at),r=px(end(c)),left=p.x-l<r-p.x;
  if(p.y>wave.clientHeight-24&&Math.min(p.x-l,r-p.x)<15)return left?'left':'right';
  if(p.y<ruler+23){
   const a=Math.abs(p.x-clamp(px(c.at+c.fi),l+9,r-9)),b=Math.abs(p.x-clamp(px(end(c)-c.fo),l+9,r-9));
   if(Math.min(a,b)<13)return a<=b?'fi':'fo';
  }
  if(Math.abs(p.y-gainY(c.gain))<7)return 'gain';
  return 'move';
 }
 function begin(e,kind,c,p){
  silence();$('spGuide').hidden=true;desk.setPointerCapture(e.pointerId);
  grab={id:e.pointerId,kind,c,p,x:e.clientX,y:e.clientY,old:{...c},before:structuredClone(state)};
 }
 stage.onpointerdown=e=>{
  const b=e.target.closest('[data-clip]');if(!b||grab||e.button||!e.isPrimary)return;
  e.preventDefault();const c=state.stage[+b.dataset.clip];state.sel=c;state.copy={...c};
  begin(e,'stage',c,pointer(e));refresh();
 };
 desk.ondblclick=e=>{
  if(tool!=='pencil'||!inBox(e,wave))return;
  const p=pointer(e),i=state.echoes.findLastIndex(x=>p.x>=px(x.a)-14&&p.x<=px(x.b)+14);
  if(i>=0){rememberEdit();state.echoes.splice(i,1);refresh();}
 };
 wave.onpointerdown=e=>{
  if(e.button||!e.isPrimary||grab||!reel)return;
  e.preventDefault();
  const p=pointer(e),c=clipAt(p.raw),kind=action(c,p);
  if(kind==='cue'){cue(p.t);return;}
  if(kind==='blend'){
   const seams=state.clips.filter((b,i,a)=>i&&end(a[i-1])===b.at);
   const b=seams.sort((a,b)=>Math.abs(px(a.at)-p.x)-Math.abs(px(b.at)-p.x)).find(x=>Math.abs(px(x.at)-p.x)<22);
   if(!b){hint.textContent='Place two clips edge to edge, then click their join.';return;}
   rememberEdit();b.blend=!b.blend;state.sel=b;refresh();
   hint.textContent=b.blend?'Crossfade applied at '+seconds(b.at):'Crossfade removed.';return;
  }
  if(kind==='pencil'){
   const s=state.echoes.findLast(x=>p.x>=px(x.a)-14&&p.x<=px(x.b)+14);
   if(!s){hint.textContent='Paint an echo with the brush first.';return;}

   begin(e,'pencil',null,p);grab.stroke=s;grab.side=Math.abs(p.raw-s.a)<Math.abs(p.raw-s.b)?'v':'w';return;
  }
  if(kind==='echo'){
   begin(e,'echo',null,p);grab.stroke={a:p.t,b:p.t,v:p.v,w:p.v};state.echoes.push(grab.stroke);return;
  }
  if(kind!=='razor'){state.sel=c;state.cursor=c.at;refresh();}
  begin(e,kind,c,p);
 };
 // Preview gestures against the original window, never against a rounded previous frame.
 function drag(e){
  const d=grab,p=pointer(e),{kind,old,c}=d;
  if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<3)return;
  d.moved=true;
  if(kind==='move'||kind==='stage'){
   const target=inBox(e,$('spRack')),inside=inBox(e,wave);
   stage.classList.toggle('hot',target);
   const t=clamp(snap(p.raw-(kind==='move'?d.p.raw-c.at:0)),0,n()-c.len);
   d.range=inside?[t,t+c.len]:null;
   const ghost=$('spGhost');ghost.hidden=false;ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
   ghost.textContent=target?'Stage':inside?'Place · '+seconds(t):seconds(c.len);
  }else if(kind==='razor'){
   d.range=[d.p.t,p.t];hint.textContent='Cut · '+seconds(Math.abs(d.p.t-p.t));
  }else if(kind==='echo'){
   Object.assign(d.stroke,p.t<d.p.t?{a:p.t,b:d.p.t,v:p.v,w:d.p.v}:{a:d.p.t,b:p.t,v:d.p.v,w:p.v});
   hint.textContent='Echo send · '+Math.round(p.v*100)+'%';
  }else if(kind==='pencil'){
   d.stroke[d.side]=p.v;hint.textContent='Echo send · '+Math.round(p.v*100)+'%';
  }else if(kind==='gain'){
   c.gain=clamp(old.gain-2*(e.clientY-d.y)/(wave.clientHeight-ruler-36),0,2);
   hint.textContent='Volume · '+Math.round(100*c.gain)+'%';
  }else if(kind==='fi'||kind==='fo'){
   const left=kind==='fi',other=left?'fo':'fi';
   c[kind]=clamp(left?p.raw-c.at:end(c)-p.raw,0,c.len-c[other]);
   hint.textContent=(left?'Fade in · ':'Fade out · ')+seconds(c[kind]);
  }else{
   const i=state.clips.indexOf(c),minLen=Math.min(old.len,Math.max(1,Math.floor(reel.sampleRate*.002)));
   const prev=i?end(state.clips[i-1]):0,next=state.clips[i+1]?.at??n();
   const spare=n()-old.src-old.len;
   if(kind==='left'){
    const l=clamp(p.t-old.at,Math.max(prev-old.at,old.rev?-spare:-old.src),old.len-minLen);
    Object.assign(c,windowOf(old,l,old.len));
   }else{
    const r=clamp(p.t-old.at,minLen,Math.min(next-old.at,old.len+(old.rev?old.src:spare)));
    Object.assign(c,windowOf(old,0,r));
   }
   hint.textContent='Trim · '+seconds(c.at)+' – '+seconds(end(c))+' · '+seconds(c.len);
  }
  draw();
 }
 function inBox(e,el){
  const b=el.getBoundingClientRect();return e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom;
 }
 desk.addEventListener('pointermove',e=>{
  if(grab?.id===e.pointerId){drag(e);return;}
  if(e.target===wave&&reel){
   const p=pointer(e),kind=action(clipAt(p.raw),p);
   if(tool==='razor'||tool==='echo'){
    const guide=$('spGuide');guide.style.left=px(p.t)+'px';guide.hidden=p.y<ruler;
    guide.dataset.time=seconds(p.t);
   }
   wave.style.cursor=({move:'grab',gain:'ns-resize',left:'ew-resize',right:'ew-resize',fi:'ew-resize',fo:'ew-resize',cue:'pointer'})[kind]||'crosshair';
  }
 });
 wave.onpointerleave=()=>{$('spGuide').hidden=true;};
 function finish(e){
  const d=grab;if(!d||d.id!==e.pointerId)return;
  const commit=e.type==='pointerup';
  if(commit)drag(e);
  grab=null;stage.classList.remove('hot');$('spGhost').hidden=true;
  if(!commit){state=d.before;refresh();return;}
  if(d.kind==='move'||d.kind==='stage'){
   if(d.moved&&d.kind==='move'&&inBox(e,$('spRack')))lift();
   else if(d.range)place(d.c,d.range[0],d.kind==='move');
  }else if(d.kind==='razor'){
   const [a,b]=(d.range||[d.p.t,d.p.t]).sort((a,b)=>a-b);
   const count=state.clips.length;
   SpliceAudio.split(state.clips,a);SpliceAudio.split(state.clips,b);
   if(state.clips.length!==count)rememberEdit(d.before);
   state.cursor=a;state.sel=clipAt(a);if(a!==b)selectTool('move');
  }else if(!d.moved||d.kind==='echo'&&d.stroke.a===d.stroke.b)state=d.before;
  else rememberEdit(d.before);
  refresh();
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])desk.addEventListener(type,finish);
 wave.addEventListener('wheel',e=>{
  if(zoom===1||grab)return;
  e.preventDefault();pan(scroll+(e.deltaX||e.deltaY)*span()/wave.clientWidth);
 },{passive:false});
 desk.addEventListener('keydown',e=>{
  if(grab||!reel||e.target.matches('select')&&e.key!==' ')return;
  const key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
  const id=mod?({c:'spCopy',v:'spPaste',z:e.shiftKey?'spRedo':'spUndo',y:'spRedo'})[key]:
    ({delete:'spDelete',backspace:'spDelete',' ':'spPlay',r:'spReverse',home:'spStart'})[key];
  if(id){e.preventDefault();if(!e.repeat)$(id).click();}
 });
 function save(copy){
  if(grab||!reel)return;
  const target=copy?freeLoop(row):row;
  if(loopBusy||loopKit[row]!==slot||target<0){hint.textContent='Loop slots changed. Close and reopen the table.';return;}
  silence();
  const buffer=render(reel,state,slot.beats);
  const name=loopLabel(row).slice(0,copy?35:40)+(copy?' edit':'');
  const next={...slot,buffer,bytes:waveFile(buffer),key:crypto.randomUUID(),name:name+'.wav',label:name,
   a:0,b:buffer.duration,tune:0,reverse:false,quantize:0};
  if(copy)delete next.origin;
  next.splices=SpliceAudio.pack(reel,state);
  remember();loopKit=loopKit.slice();loopKit[target]=next;

  storeLoops();if(ctx)mixDrums();selectLoop(target);askFit(target);renderSong();persist();
  desk.close();status('Spliced tape in '+loopPlace(target)+'. Undo restores the previous slot.');
 }
 $('spNew').onclick=()=>save(true);$('spApply').onclick=()=>save(false);
 function leave(){
  if(!history.length||confirm('Discard the edits on this table? Apply or Save copy keeps your cuts and staged tape.'))desk.close();
 }
 $('spClose').onclick=leave;
 desk.oncancel=e=>{
  e.preventDefault();if(grab)finish({pointerId:grab.id,type:'pointercancel'});else leave();
 };
 desk.onclose=()=>{
  ++session;silence();grab=null;reel=peaks=state=slot=null;history.length=future.length=0;
  stage.classList.remove('hot');stage.replaceChildren();$('spGhost').hidden=true;wave.width=1;
 };
 $('loopBlade').onclick=async()=>{
  if(!loopKit[activeLoop]||loopBusy)return;
  if(capture){status('Finish recording before opening the splice table.');return;}
  stop();stopLoop();
  row=activeLoop;slot=loopKit[row];const id=++session;
  $('spName').textContent=loopPlace(row)+' · '+loopLabel(row);
  hint.textContent='Threading the tape…';
  $('spBoard').inert=true;desk.showModal();
  try{
   const cached=SpliceAudio.restore(slot);
   if(cached){
    reel=cached.reel;state=cached.state;
   }else{
    // Use the audible cut including direction, tuning and quantization, within the WAV slot limits.
    const rate=slot.buffer.sampleRate,frames=clamp(fitSize(slot,bpm),Math.ceil(rate*.1),rate*60);
    const fitted=await buildFit(slot,bpm,frames);
    if(id!==session||!desk.open)return;
    reel=fitted;const clip=SpliceAudio.fresh(n());
    state={clips:[clip],stage:[],echoes:[],sel:clip,cursor:0,copy:null};
   }
   preparePeaks();zoom=1;pan(0);selectTool('move');refresh();$('spBoard').inert=false;
   $('spPlay').focus({preventScroll:true});
  }catch(e){if(id===session){desk.close();status('Could not open the splice table. '+e.message);}}
 };
})();
