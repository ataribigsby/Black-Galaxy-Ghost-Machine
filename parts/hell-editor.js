'use strict';
window.HellEditor=(()=>{
 const L=window.GhostLabModel,H=window.HellTrack,items=H.inventory,dialog=document.createElement('dialog');
 dialog.id='hellTrack';dialog.setAttribute('aria-label','Hell Track BMX effects');
 dialog.innerHTML=`
 <div class="htCab">
 <div class="htTop"><img src="media/hell-marquee.webp" alt="Hell Track"><button data-id="exit" aria-label="Back to Effects Lab">×</button></div>
 <div class="htDeck">
 <div class="htRow htMain">
  <div class="htPair"><button data-id="race">Race Day</button><button data-id="build">Track Builder</button></div>
  <select data-id="courses" aria-label="Race Day course"></select>
  <div class="htSpace"></div>
  <button data-id="enabled">FX on</button>
  <button data-id="tone" title="Hear the course on one held bass note, without patching a channel">Test bass</button>
  <button data-id="play">▶ Play Studio</button>
 </div>
 <div class="htGlass"><canvas width="1680" height="510" aria-label="Rider A in red and rider B in black and yellow on their effect lanes"></canvas>
 <div class="htHUD"><b data-id="lap"></b><b data-id="counter"></b></div>
 </div>
 <div class="htBoard">
  <div class="htTicks"></div>
  <div class="htLanes"><div class="htLane" data-lane="0" aria-label="Rider A"></div><div class="htLane" data-lane="1" aria-label="Rider B"></div><div class="htCursor"></div></div>
 </div>
 <div class="htInfo" data-id="info" role="status"></div>
 <section data-id="tools" hidden>
  <div class="htShelf" data-id="shelf"></div>
  <div class="htRow htEdit">
   <strong data-id="selection">Pick a section</strong>
   <label>Height <input data-id="height" type="range" min="0" max="100"></label>
   <label>Repeats <input data-id="count" type="range" min="1" max="16"><output data-id="quantity"></output></label>
   <button data-id="copy">Copy</button><button data-id="remove">Remove</button>
   <button data-id="clear">Clear track</button>
  </div>
 </section>
 <div class="htRow htBottom">
  <label>Feed <select data-id="feed" aria-label="Source to connect"></select></label><button data-id="patch">Connect</button>
  <span data-id="route"></span><div class="htSpace"></div>
  <button data-id="undo">Undo</button><button data-id="pit">Pit crew ▾</button><button data-id="tips">Tips</button>
 </div>
 <section data-id="pitbox" hidden>
  <div class="htRow">
   <label>Lap <select data-id="bars"><option value="0">Follow pattern</option><option value="1">1 bar</option><option value="2">2 bars</option><option value="4">4 bars</option><option value="8">8 bars</option></select></label>
   <label>Start <select data-id="start"><option value="0">Keep rolling</option><option value="1">Restart on note</option></select></label>
   <label>Mix <input data-id="mix" type="range" min="0" max="100"><output data-id="wet"></output></label>
   <label>Obstacle bite <input data-id="bite" type="range" min="0" max="100"></label>
  </div>
  <div class="htRow"><label>Focus <select data-id="focus"></select></label><span data-id="focusHelp"></span></div>
  <p>The red rider on A shapes the sound first. The black and yellow rider on B processes the result. Restart sends both back at each incoming note or hit, including Arkadia notes. All sounding voices on that input travel together.</p>
 </section>
 <section data-id="manual" hidden>
  <p>Try <b>Pump Track</b> with <b>Test bass</b>. One held note moves from one to four sweeps per beat. Listen to each change. Switch FX off to compare.</p>
  <p>Pick a Feed and press Connect to process your music. Play Studio uses the pattern or song chosen in the Lab. Close the cabinet to edit your notes or patch cables. Test bass is a separate audition and stops on exit.</p>
  <p>For a drum fill, connect <b>Drums</b> and try <b>Rail Yard</b>. To keep a take, choose <b>Hell Track</b> on the Tape Deck under <b>After one effect</b>. Use <b>Send to Loops</b> and mute the original part where the fill plays.</p>
  <p>To process a single loop, connect <b>Loops</b> directly as the only feed. Choose its slot in <b>Pit crew → Focus</b>. Restart responds to the launch of the loop. It cannot pick out individual hits inside a recording.</p>
  <p>In Track Builder, drag a piece to a lane, or tap a piece and then a spot. A new piece replaces anything underneath it. Pull the right edge to stretch time. Pull the top handle up to increase depth. Click a piece to learn what it does. Empty track passes sound through.</p>
  <p>Use Pit crew for lap length, retriggering, wet mix and extra controls. In Song mode, Follow pattern uses the length of the pattern open in the editor. The course belongs to this Lab module. Use another copy for independent effects.</p>
 </section></div></div>`;
 document.body.append(dialog);
 const q=sel=>dialog.querySelector(sel),el=id=>q('[data-id="'+id+'"]'),canvas=q('canvas'),lanes=[...dialog.querySelectorAll('.htLane')],cursor=q('.htCursor'),ticks=q('.htTicks');
 const feed=el('feed'),courses=el('courses'),focus=el('focus'),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),clone=L.clone;
 const pressed=(id,v)=>el(id).setAttribute('aria-pressed',String(v));
 let id,selected=-1,build=false,armed=null,tone=null,history=[],drag=null,dirty=true,raf=0,token=0,rendered=-1,wasPlaying=false;
 const params=()=>L.find(lab.state,id).params,course=()=>params().course,current=()=>course().blocks[selected],bars=()=>course().bars||currentPattern().bars;
 const count=()=>16*bars(),mark=()=>{dirty=true};
 const routes=()=>L.sources(lab.state.connections).filter(src=>L.reaches(lab.state.connections,src,id));
 const help=t=>el('info').textContent=t;
 function checkpoint(){lab.onBeforeChange();history.push(clone(course()));if(history.length>40)history.shift();el('undo').disabled=false}
 function commit(rewire=false){
  if(rewire)lab.changed();else{lab.engine?.update(id,params());lab.onChange()}
  tone?.unit.update(params());mark();
 }
 function edit(fn,custom=false){
  checkpoint();fn(course());if(custom)course().race=-1;
  commit();paint();
 }
 H.races.forEach((r,i)=>courses.add(new Option((i+1).toString().padStart(2,'0')+'  '+r.name,i)));
 courses.add(new Option('Custom track',-1));courses.lastChild.disabled=true;
 function routeUI(){
  const sources=routes(),b=window.HellFocus.available(lab.state.connections,id),target=feed.value;
  el('patch').textContent=sources.includes(target)?'Unplug':'Connect';
  pressed('patch',sources.includes(target));
  el('route').textContent=lab.state.bypass?'Lab bypass is on':sources.length?sources.map(L.label).join(' + '):'No feed connected';
  el('route').title=el('route').textContent;
  focus.replaceChildren(new Option('Whole channel',''));
  if(b){
   const names=b==='drums'?M.drumNames.map((n,i)=>kit[i]?.name||n):loopKit.map((s,i)=>s?.name||'Empty');
   names.forEach((name,i)=>focus.add(new Option((i+1)+'  '+name,b+':'+i)));
  }
  focus.disabled=!b;focus.value=course().focus?.startsWith(b+':')?course().focus:'';
  if(focus.value&&!lab.state.bypass)el('route').title=el('route').textContent=L.label(b)+' · '+focus.selectedOptions[0].text;
  el('focusHelp').textContent=b?'Only the chosen slot takes the course. The other slots pass through.':'For one slot, connect Drums or Loops directly as the sole input.';
 }
 function selectDetails(){
  const o=current();el('selection').textContent=o?(o.lane?'B  /  ':'A  /  ')+items[o.kind][0]:'Select a section';
  for(const k of ['height','count','bite','copy','remove'])el(k).disabled=!o;
  el('height').value=Math.round(100*(o?.height||0));el('count').value=o?.count||1;el('quantity').value=o?.count||'–';el('bite').value=Math.round(100*(o?.bite||0));
  el('bite').disabled=!o||['gap','triple','berm'].includes(o.kind);
  el('count').disabled=!o||['gap','gravel','echo'].includes(o.kind);
  for(const btn of el('shelf').children)btn.setAttribute('aria-pressed',String(armed===btn.dataset.kind));
 }
 function board(){
  ticks.replaceChildren();const divs=Math.min(16,bars()*4);
  ticks.style.gridTemplateColumns='repeat('+divs+',1fr)';
  for(let i=0;i<divs;i++){const t=document.createElement('i');t.textContent=bars()<=4?Math.floor(i/4)+1+'.'+(i%4+1):Math.floor(i/2)+1+'.'+(i%2?3:1);ticks.append(t)}
  for(const lane of lanes){lane.replaceChildren();lane.style.setProperty('--snap',100/count()+'%')}
  course().blocks.forEach((o,i)=>{
   const b=document.createElement('button');b.type='button';b.className='htTile';b.dataset.index=i;
   b.setAttribute('aria-label','Rider '+(o.lane?'B':'A')+' '+items[o.kind][0]+', step '+(Math.round(o.at*count())+1));
   b.title=items[o.kind][0]+' • '+items[o.kind][3];b.style.left=o.at*100+'%';b.style.width=o.width*100+'%';
   b.style.setProperty('--intensity',o.height*100+'%');b.classList.toggle('chosen',build&&selected===i);
   const short=o.width*lanes[o.lane].clientWidth<items[o.kind][0].length*7+10;
   b.innerHTML='<span>'+(short?items[o.kind][0].slice(0,2):items[o.kind][0])+'</span>';
   if(build&&selected===i)b.innerHTML+='<i class="htRaise"></i><i class="htStretch"></i>';
   lanes[o.lane].append(b);
  });
 }
 function paint(){
  const p=course();mark();pressed('race',!build);pressed('build',build);pressed('enabled',p.enabled);
  el('enabled').textContent=p.enabled?'FX on':'FX off';el('tools').hidden=!build;courses.value=p.race;
  el('bars').value=p.bars;el('start').value=+p.restart;el('mix').value=Math.round(p.mix*100);el('wet').value=el('mix').value+'%';
  el('undo').disabled=!history.length;el('clear').disabled=!p.blocks.length;
  const n=bars();el('lap').textContent=(p.bars?'LAP':'PATTERN')+'  /  '+n+(n===1?' BAR':' BARS');
  routeUI();board();selectDetails();
  if(!build)help(H.races[p.race]?.desc||'Custom course. Open Track Builder to shape it.');
  else if(armed)help(items[armed][3]+' Tap a lane to place it.');
  else if(current())help(items[current().kind][3]);
  else help('Drag a piece to a lane, or tap a piece and then a spot. Pull its edge to change the timing.');
 }
 function place(o){
  const p=course();
  p.blocks=p.blocks.filter(a=>a.lane!==o.lane||a.at+a.width<=o.at+1e-7||o.at+o.width<=a.at+1e-7);
  selected=p.blocks.push(o)-1;
 }
 function chooseBuilder(on){build=on;selected=-1;armed=null;paint()}
 function reveal(box){requestAnimationFrame(()=>box.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'}))}
 el('build').onclick=()=>{chooseBuilder(true);reveal(el('tools'))};
 el('race').onclick=()=>chooseBuilder(false);
 courses.onchange=()=>{build=false;armed=null;selected=-1;edit(p=>{p.race=+courses.value;p.blocks=clone(H.races[p.race].blocks)})};
 el('enabled').onclick=()=>edit(p=>p.enabled=!p.enabled);
 el('start').onchange=()=>edit(p=>p.restart=!!+el('start').value);
 el('bars').onchange=()=>{edit(p=>p.bars=+el('bars').value);syncTone()};
 for(const [button,box] of [['pit','pitbox'],['tips','manual']]){
  el(button).onclick=()=>{const a=el(box);a.hidden=!a.hidden;pressed(button,!a.hidden);if(!a.hidden)reveal(a)};
 }
 feed.onchange=routeUI;
 el('patch').onclick=()=>{
  const src=feed.value,connected=routes().includes(src);
  lab.show(src);lab.plugIn(id,src.startsWith('synth:')?'synth':src);routeUI();
  if(routes().includes(src)===connected)help($('status').textContent);
  else if(lab.state.bypass)help('Switch off Lab bypass to hear the course.');
  else help(L.label(src)+(connected?' unplugged.':' connected. Press Play Studio to hear your music.'));
 };
 focus.onchange=()=>{checkpoint();course().focus=focus.value||null;commit(true);paint()};
 el('undo').onclick=()=>{
  if(!history.length)return;
  const before=course().focus;
  params().course=history.pop();selected=-1;armed=null;commit(course().focus!==before);syncTone();paint();
 };
 el('clear').onclick=()=>edit(p=>{p.blocks=[];selected=-1;armed=null},true);
 el('remove').onclick=()=>{if(current())edit(p=>{p.blocks.splice(selected,1);selected=-1},true)};
 el('copy').onclick=()=>{
  const o=current();if(!o)return;
  for(let j=1;j<=count();j++){
   const at=(Math.round((o.at+o.width)*count())+j-1)%count()/count();
   if(at+o.width<=1.000001&&!course().blocks.some(b=>b.lane===o.lane&&at<b.at+b.width-1e-7&&at+o.width>b.at+1e-7))return edit(()=>place({...o,at}),true);
  }
  help('No free section that wide in this lane. Shorten a piece or remove one.');
 };
 for(const k of ['height','count','bite','mix']){
  const control=el(k);let active=false;
  control.oninput=()=>{
   if(!active){checkpoint();active=true}
   if(k==='mix'){course().mix=+control.value/100;el('wet').value=control.value+'%'}
   else if(current()){current()[k]=+control.value/(k==='count'?1:100);course().race=-1;courses.value=-1;board();selectDetails()}
   lab.engine?.update(id,params());tone?.unit.update(params());mark();
  };
  control.onchange=control.onblur=()=>{if(active){active=false;commit()}};
 }
 const icons=['∿','≋','▥','Ⅲ','⏢','∪','↗','↘','⁙','↝','»','Ⅱ'];
 Object.entries(items).forEach(([kind,[name,,sound,tip]],i)=>{
  const btn=document.createElement('button');btn.dataset.kind=kind;btn.type='button';btn.title=tip;
  btn.innerHTML='<b>'+icons[i]+'</b><span>'+name+'<small>'+sound+'</small></span>';el('shelf').append(btn);
 });
 function spot(e){
  for(const lane of lanes){
   const r=lane.getBoundingClientRect();
   if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)
    return {lane:+lane.dataset.lane,at:(e.clientX-r.left)/r.width};
  }
 }
 function applyPoint(pt,kind){
  if(!pt)return;
  const n=count(),old=course().blocks.find(o=>o.lane===pt.lane&&pt.at>=o.at&&pt.at<o.at+o.width);
  const width=old?.width||Math.min(4/n,1),at=old?.at??Math.min(1-width,Math.floor(pt.at*n)/n);
  armed=null;build=true;edit(()=>place(H.block(pt.lane,at,width,kind)),true);
 }
 dialog.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  const target=e.target.closest('[data-kind],.htTile,.htLane');if(!target)return;
  const ix=+target.dataset.index,o=course().blocks[ix];
  const mode=e.target.matches('.htStretch')?'width':e.target.matches('.htRaise')?'height':o?'move':'new';
  drag={x:e.clientX,y:e.clientY,pointer:e.pointerId,mode,ix,kind:target.dataset.kind,o:o&&{...o},was:clone(course()),started:false};
  dialog.setPointerCapture(e.pointerId);e.preventDefault();
 });
 dialog.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y,n=count();
  if(!d.started){
   if(Math.hypot(dx,dy)<5||!d.o&&!d.kind)return;
   d.started=true;build=true;
  }
  const pt=spot(e);
  for(const lane of lanes)lane.classList.toggle('target',pt?.lane===+lane.dataset.lane);
  if(d.o){
   const o=course().blocks[d.ix],orig=d.o;
   selected=d.ix;
   if(d.mode==='height')o.height=clamp(orig.height-dy/100,0,1);
   if(d.mode==='width'){
    const edge=Math.min(1,...course().blocks.filter(b=>b.lane===o.lane&&b.at>o.at).map(b=>b.at));
    o.width=Math.min(edge-o.at,Math.max(1/n,Math.round((orig.width+dx/lanes[0].clientWidth)*n)/n));
   }
   if(d.mode==='move'&&pt){o.at=clamp(Math.round((orig.at+dx/lanes[0].clientWidth)*n)/n,0,1-o.width);o.lane=pt.lane}
   board();mark();
  }else{
   help(items[d.kind][0]+'  •  '+(pt?'Lane '+(pt.lane?'B':'A')+' / step '+(1+Math.floor(pt.at*n)):'Drop on either lane'));
  }
 });
 function release(e){
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag,pt=spot(e);drag=null;
  for(const lane of lanes)lane.classList.remove('target');
  if(e.type==='pointercancel'||d.started&&d.mode==='move'&&!pt){params().course=d.was;paint();return}
  if(!d.started){
   if(d.kind){armed=armed===d.kind?null:d.kind;selected=-1}
   else if(armed&&pt)return applyPoint(pt,armed);
   else if(d.o){selected=d.ix;build=true}
   else selected=-1;
   paint();return;
  }
  if(d.kind){if(pt)applyPoint(pt,d.kind);else paint();return}
  const o=clone(course().blocks[d.ix]);params().course=d.was;armed=null;
  edit(p=>{p.blocks.splice(d.ix,1);place(o)},true);
 }
 dialog.addEventListener('pointerup',release);dialog.addEventListener('pointercancel',release);
 dialog.addEventListener('click',e=>{
  if(e.detail)return;
  const b=e.target.closest('[data-kind],.htTile');if(!b)return;
  build=true;
  if(b.dataset.kind){armed=b.dataset.kind;selected=-1}
  else if(armed){const o=course().blocks[b.dataset.index];applyPoint(o,armed);return}
  else selected=+b.dataset.index;
  paint();
 });
 function syncTone(){
  if(tone)tone.unit.clock({t:ctx.currentTime,pos:0,first:true,bpm,bars:currentPattern().bars});
 }
 function silence(){
  token++;
  if(tone){
   const {gain,osc,unit}=tone;gain.gain.setTargetAtTime(0,ctx.currentTime,.008);osc.stop(ctx.currentTime+.05);
   setTimeout(()=>{unit.dispose();unit.output.disconnect();gain.disconnect()},100);tone=null;
  }
  pressed('tone',false);el('tone').textContent='Test bass';mark();
 }
 el('tone').onclick=async()=>{
  if(tone){silence();return}
  if(capture||deckBusy){help('Finish the tape take before auditioning the test bass.');return}
  const request=++token;
  try{
   await ensureAudio();if(token!==request||!dialog.open)return;
   if(playing)stop();
   const unit=lab.engine.dsp('helltrack',params()),osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type='sawtooth';osc.frequency.value=65.406;
   gain.gain.value=0;gain.gain.setTargetAtTime(.13,ctx.currentTime,.022);
   osc.connect(unit.input);unit.output.connect(gain).connect(lab.engine.sink);
   tone={unit,osc,gain};syncTone();osc.start();pressed('tone',true);el('tone').textContent='■ Stop bass';
  }catch(err){silence();help(err.message)}
 };
 el('play').onclick=()=>{
  silence();
  if(!playing&&!routes().length)el('patch').click();
  $('play').click();
 };
 dialog.addEventListener('close',()=>{silence();cancelAnimationFrame(raf);drag=null;id=null});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
 el('exit').onclick=()=>dialog.close();
 function frame(t){
  if(!dialog.open)return;
  if(wasPlaying!==playing){wasPlaying=playing;el('play').textContent=playing?'■ Stop Studio':'▶ Play Studio';mark()}
  const unit=tone?.unit||lab.engine?.units.get(id);
  const moving=!!tone||playing&&!!unit;
  const pos=moving?(unit?.display?.data?.pos||0):0;
  const n=bars(),step=Math.floor(pos*n*16);
  el('counter').textContent=(step+1).toString().padStart(2,'0')+' / '+(16*n);
  cursor.style.left=(100*pos)+'%';
  if(dirty||(!reduced.matches&&moving&&t-rendered>=32)){
   window.drawHellRace(canvas,course(),reduced.matches?0:pos,n);rendered=t;dirty=false;
  }
  raf=requestAnimationFrame(frame);
 }
 function open(which){
  if(dialog.open)return;
  id=which;history=[];build=false;selected=-1;armed=null;drag=null;
  feed.replaceChildren();
  for(const src of [...channelIds(),'master'])feed.add(new Option(L.label(src),src));
  feed.value=routes()[0]||lab.source();
  wasPlaying=!playing;
  dialog.showModal();paint();dialog.scrollTop=0;raf=requestAnimationFrame(frame);
 }
 $('hellOpen').onclick=()=>{
  let m=lab.state.modules.find(m=>m.type==='helltrack');
  if(!m){lab.add('helltrack');m=lab.state.modules.find(m=>m.type==='helltrack')}
  if(m)open(m.id);
 };
 return {open};
})();
