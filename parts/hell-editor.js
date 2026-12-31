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
  <button data-id="song">▶ Play Song</button>
  <button data-id="pattern">▶ Play Pattern</button>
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
   <div class="htSelection"><strong data-id="selection">Pick a section</strong>
    <button data-id="tune" aria-controls="htGuide" aria-expanded="false" hidden>RAD</button></div>
   <label>Height <input data-id="height" type="range" min="0" max="100"></label>
   <label>Repeats <input data-id="count" type="range" min="1" max="16"><output data-id="quantity"></output></label>
   <button data-id="copy">Copy</button><button data-id="remove">Remove</button>
   <button data-id="clear">Clear track</button>
  </div>
 </section>
 <div class="htRow htBottom">
  <label>Feed <select data-id="feed" aria-label="Hell Track feed"></select></label>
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
  <div class="htSub">
   <button data-id="protect" role="switch" aria-checked="true" aria-describedby="htSubHelp"><i></i>Sub Protection</button>
   <span id="htSubHelp">Keep clean bass below 110 Hz. Gates and stutters still shape the whole sound.</span>
  </div>
  <div class="htEnvelope">
   <div class="htEnvTitle"><strong>Effect envelope</strong>
    <select data-id="envScope" aria-label="Apply envelope to"><option value="course">Course default</option><option value="piece">Selected obstacle</option></select>
    <button data-id="envReset">Reset</button>
   </div>
   <div class="htEnvBody">
    <svg viewBox="0 0 208 88" preserveAspectRatio="none" role="img" aria-label="Effect depth from the start to the end of the obstacle">
     <path class="htEnvGrid" d="M4 4H204 M4 24H204 M4 44H204 M4 64H204 M4 84H204 M54 4V84 M104 4V84 M154 4V84"/>
     <path data-id="envCurve" stroke="#ffd06a" stroke-width="2.5" stroke-linejoin="round" fill="#ffab3833"/>
    </svg>
    <div class="htEnvDials"></div>
   </div>
   <p data-id="envHelp"></p>
  </div>
  <div class="htRow"><label>Focus <select data-id="focus"></select></label><span data-id="focusHelp"></span></div>
  <p>The red rider on A shapes the sound first. The black and yellow rider on B processes the result. Restart sends both back at each incoming note or hit, including Arkadia notes. All sounding voices on that input travel together.</p>
 </section>
 <section data-id="manual" hidden>
  <p>Choose a Feed to move Hell Track to that channel. The previous channel keeps playing without Hell Track. Use FX off to bypass the course. Play Song runs the arrangement. Play Pattern plays the current pattern. Press <b>Space</b> to play or stop the current song or pattern while editing. Close the cabinet to edit your notes or patch cables.</p>
  <p>For a drum fill, choose <b>Drums</b> and try <b>Rail Yard</b>. To keep a take, choose <b>Hell Track</b> on the Tape Deck under <b>After one effect</b>. Use <b>Send to Loops</b> and mute the original part where the fill plays.</p>
  <p>To process a single loop, choose <b>Loops</b> as the feed. Choose its slot in <b>Pit crew → Focus</b>. Restart responds to the launch of the loop. It cannot pick out individual hits inside a recording.</p>
  <p>Hover over an obstacle to see what it changes. Tap <b>RAD</b> for its controls. In Track Builder, drag a piece to a lane, or tap a piece and then a spot. A new piece replaces anything underneath it. Drag the body of a piece off both lanes and release to remove it. Pull the right edge to stretch time. Pull the top handle up to increase depth. Click a piece to learn what it does. Empty track passes sound through.</p>
  <p>Try <b>Mouth Off</b> with a held bass note. Select one Halfpipe and tap <b>RAD</b> beside its name to change its vowels. The Edit menu lets you target a single piece or set defaults for that obstacle type. <b>Use default</b> reconnects a piece to those settings. Each Hell Track module keeps its defaults when you change courses.</p>
  <p><b>Sub Protection</b> in Pit crew keeps the lowest part of each rider’s input under the effects. Turn it off for full-range pitch dives and distortion. A Gap still goes silent at full height.</p>
  <p>In Pit crew, Attack fades the effect in. Decay brings it down to the Sustain level. Release fades back to the original sound before the obstacle ends. Times are percentages of the obstacle, so they follow the tempo. If the times exceed 100%, the other stages shorten to fit.</p>
  <p>In Song mode, Follow pattern uses the length of the pattern open in the editor. The course belongs to this Lab module. Use another copy for independent effects.</p>
 </section></div></div>`;
 document.body.append(dialog);
 const q=sel=>dialog.querySelector(sel),el=id=>q('[data-id="'+id+'"]'),canvas=q('canvas'),lanes=[...dialog.querySelectorAll('.htLane')],cursor=q('.htCursor'),ticks=q('.htTicks');
 const feed=el('feed'),courses=el('courses'),focus=el('focus'),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),clone=L.clone;
 const pressed=(id,v)=>el(id).setAttribute('aria-pressed',String(v));
 let id,selected=-1,build=false,armed=null,history=[],drag=null,dirty=true,raf=0,rendered=-1,wasPlaying=null;
 const params=()=>L.find(lab.state,id).params,course=()=>params().course,current=()=>course().blocks[selected],bars=()=>course().bars||currentPattern().bars;
 const count=()=>16*bars(),mark=()=>{dirty=true};
 const routes=()=>L.sources(lab.state.connections).filter(src=>L.reaches(lab.state.connections,src,id));
 const help=t=>el('info').textContent=t;
 function checkpoint(){lab.onBeforeChange();history.push(clone(course()));if(history.length>40)history.shift();el('undo').disabled=false}
 function commit(rewire=false){
  if(rewire)lab.changed();else{lab.engine?.update(id,params());lab.onChange()}
  mark();
 }
 function edit(fn,custom=false){
  checkpoint();fn(course());if(custom)course().race=-1;
  commit();paint();
 }
 H.races.forEach((r,i)=>courses.add(new Option((i+1).toString().padStart(2,'0')+'  '+r.name,i)));
 courses.add(new Option('Custom track',-1));courses.lastChild.disabled=true;
 function routeUI(){
  const sources=routes(),b=window.HellFocus.available(lab.state.connections,id);
  feed.value=sources.length===1?sources[0]:'';
  el('route').textContent=lab.state.bypass?'Lab bypass is on':sources.length>1?sources.map(L.label).join(' + '):sources.length?'':'On play · '+L.label(lab.source());
  el('route').title=el('route').textContent;
  focus.replaceChildren(new Option('Whole channel',''));
  if(b){
   if(b==='drums')M.drumNames.forEach((n,i)=>focus.add(new Option((i+1)+'  '+(kit[i]?.name||n),b+':'+i)));
   // Loops fill several pages, so list the loaded ones, and the chosen one even if it has been unloaded.
   else loopKit.forEach((s,i)=>{if(s||course().focus===b+':'+i)focus.add(new Option(loopPlace(i)+'  '+(s?.name||'Empty'),b+':'+i));});
  }
  focus.disabled=!b;focus.value=course().focus?.startsWith(b+':')?course().focus:'';
  if(focus.value&&!lab.state.bypass)el('route').title=el('route').textContent=L.label(b)+' · '+focus.selectedOptions[0].text;
  el('focusHelp').textContent=b?'Only the chosen slot takes the course. The other slots pass through.':'For one slot, choose Drums or Loops as the feed.';
 }
 const scope=el('envScope'),stages=Object.keys(H.envelope());
 const localEnv=()=>scope.value==='piece'&&current();
 function paintEnvelope(){
  const o=current(),option=scope.options[1];
  option.disabled=!o;
  option.textContent=o?(o.lane?'B · ':'A · ')+items[o.kind][0]:'Select an obstacle';
  if(!o)scope.value='course';
  const piece=localEnv(),e=piece?.env||course().env;
  for(const k of stages){
   el(k).value=e[k];el(k+'Value').value=e[k]+'%';
  }
  const a=4+2*e.attack,d=a+2*e.decay,r=204-2*e.release,y=84-.8*e.sustain;
  el('envCurve').setAttribute('d','M4 84 L'+a+' 4 L'+d+' '+y+' H'+r+' L204 84');
  el('envReset').textContent=piece?'Use default':'Reset';
  el('envReset').disabled=!!piece&&!piece.env;
  el('envHelp').textContent=piece?'Only this obstacle changes. Use default links it back to the course.':
   'Both riders use this shape on each obstacle unless it has its own envelope. Times follow obstacle length. Sustain sets effect depth.';
 }
 scope.onchange=paintEnvelope;
 el('envReset').onclick=()=>{
  const piece=localEnv();
  edit(p=>{if(piece)delete piece.env;else p.env=H.envelope()},!!piece);
 };
 for(const k of stages){
  const label=document.createElement('label'),title=k[0].toUpperCase()+k.slice(1);
  label.innerHTML=title+'<output data-id="'+k+'Value"></output><input data-id="'+k+'" aria-label="'+title+'" type="range" min="0" max="100">';
  q('.htEnvDials').append(label);
  const slider=el(k);let active=false;
  slider.oninput=()=>{
   if(!active){checkpoint();active=true}
   const p=course(),piece=localEnv(),target=piece||p;
   target.env=H.envelope({...target.env||p.env,[k]:+slider.value},k);
   if(piece){p.race=-1;courses.value=-1}
   paintEnvelope();lab.engine?.update(id,params());
  };
  slider.onchange=slider.onblur=()=>{if(active){active=false;commit()}};
 }
 function selectDetails(){
  paintEnvelope();
  const o=current();el('selection').textContent=o?(o.lane?'B  /  ':'A  /  ')+items[o.kind][0]:'Select a section';
  el('tune').hidden=!o;
  if(o)el('tune').setAttribute('aria-label','Edit selected '+items[o.kind][0]+' sound');
  for(const k of ['height','count','bite','copy','remove'])el(k).disabled=!o;
  el('height').value=Math.round(100*(o?.height||0));el('count').value=o?.count||1;el('quantity').value=o?.count||'–';el('bite').value=Math.round(100*(o?.bite||0));
  el('bite').disabled=!o||['gap','triple','berm'].includes(o.kind);
  el('count').disabled=!o||['gap','gravel','echo'].includes(o.kind);
  for(const btn of el('shelf').querySelectorAll('[data-kind]'))btn.setAttribute('aria-pressed',String(armed===btn.dataset.kind));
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
  el('protect').setAttribute('aria-checked',String(p.protect));
  el('enabled').textContent=p.enabled?'FX on':'FX off';el('tools').hidden=!build;courses.value=p.race;
  el('bars').value=p.bars;el('start').value=+p.restart;el('mix').value=Math.round(p.mix*100);el('wet').value=el('mix').value+'%';
  el('undo').disabled=!history.length;el('clear').disabled=!p.blocks.length;
  const n=bars();el('lap').textContent=(p.bars?'LAP':'PATTERN')+'  /  '+n+(n===1?' BAR':' BARS');
  routeUI();board();selectDetails();
  if(!build)help(H.races[p.race]?.desc||'Custom course. Open Track Builder to shape it.');
  else if(armed)help(items[armed][3]+' Tap a lane to place it.');
  else if(current())help(items[current().kind][3]);
  else help('Drag a piece onto a lane to add it. Drag it off both lanes to remove it.');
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
 el('protect').onclick=()=>edit(p=>p.protect=!p.protect);
 el('start').onchange=()=>edit(p=>p.restart=!!+el('start').value);
 el('bars').onchange=()=>{edit(p=>p.bars=+el('bars').value)};
 for(const [button,box] of [['pit','pitbox'],['tips','manual']]){
  el(button).onclick=()=>{const a=el(box);a.hidden=!a.hidden;pressed(button,!a.hidden);if(!a.hidden)reveal(a)};
 }
 function selectFeed(src){
  let next;
  try{next=L.selectFeed(lab.state,id,src)}
  catch(error){routeUI();help(error.message);return false}
  if(next!==lab.state){
   lab.show(src,()=>{
    lab.onBeforeChange();lab.state=next;lab.pending=null;lab.changed();lab.onPatch();
   });
  }
  routeUI();
  if(lab.state.bypass)help('Switch off Lab bypass to hear the course.');
  return true;
 }
 feed.onchange=()=>selectFeed(feed.value);
 focus.onchange=()=>{checkpoint();course().focus=focus.value||null;commit(true);paint()};
 el('undo').onclick=()=>{
  if(!history.length)return;
  const before=course().focus;
  params().course=history.pop();selected=-1;armed=null;commit(course().focus!==before);paint();
 };
 el('clear').onclick=()=>edit(p=>{p.blocks=[];selected=-1;armed=null},true);
 el('remove').onclick=()=>{if(current())edit(p=>{p.blocks.splice(selected,1);selected=-1},true)};
 el('copy').onclick=()=>{
  const o=current();if(!o)return;
  for(let j=1;j<=count();j++){
   const at=(Math.round((o.at+o.width)*count())+j-1)%count()/count();
   if(at+o.width<=1.000001&&!course().blocks.some(b=>b.lane===o.lane&&at<b.at+b.width-1e-7&&at+o.width>b.at+1e-7))return edit(()=>place({...clone(o),at}),true);
  }
  help('No free section that wide in this lane. Shorten a piece or remove one.');
 };
 for(const k of ['height','count','bite','mix']){
  const control=el(k);let active=false;
  control.oninput=()=>{
   if(!active){checkpoint();active=true}
   if(k==='mix'){course().mix=+control.value/100;el('wet').value=control.value+'%'}
   else if(current()){current()[k]=+control.value/(k==='count'?1:100);course().race=-1;courses.value=-1;board();selectDetails()}
   lab.engine?.update(id,params());mark();
  };
  control.onchange=control.onblur=()=>{if(active){active=false;commit()}};
 }
 const icons=['∿','≋','▥','Ⅲ','⏢','∪','↗','↘','⁙','↝','»','Ⅱ'];
 // Hover names the processors. Pinned RAD panels edit either a module's
 // defaults or one placed piece, with one undo point per slider gesture.
 const guides={
  rollers:['Multiband drive · cutoff · compression','Turn up Mid drive for the growl. Compression tames the peaks as the filter opens.','Blends in the wub.','Hills per section.','Pushes the mids and highs harder.'],
  whoops:['Wavefolding · band-pass · ring modulation','Wavefold adds harmonics for the filter to pick out. Carrier tunes the metallic sound. Raise Ring mix to hear it.','Blends in the growl.','Sweeps per section.','Folds the waveform harder.'],
  wash:['Pulse gate · ring modulation','Pulse width sets how long the gate stays open. Soft edge rounds the cuts. Ring mix adds a metallic buzz.','Deepens each cut.','Pulses per section.','Shortens the pulses.'],
  triple:['Slice capture · replay','The first pass records the slice. Reverse or alternate the repeats, or shorten the slice for choppy gaps.','Blends in the stutter.','More repeats make the slice shorter.'],
  table:['Moving EQ · dynamic cut','Peak frequency sets the top of the sweep. Dynamic cut pulls the boost back on loud hits.','Blends in the EQ.','Sweeps per section.','Increases the boost.'],
  pipe:['Three formants · harmonics · oscillator','Each sweep goes from the first vowel to the last and back. A larger throat sounds deeper. Blend in the oscillator for a robotic voice.','Blends in the voice.','Vowel sweeps per section.','Sharpens the formants.'],
  launch:['Pitch bend ↑ · frequency shift','Pitch range controls the climb in semitones. Shift moves all harmonics up by the same number of hertz.','Sets the climb distance.','Climbs per section.','Widens the pitch range.'],
  drop:['Pitch bend ↓ · frequency shift','Pitch range controls the dive in semitones. Shift subtracts the same number of hertz from every harmonic.','Sets the dive distance.','Dives per section.','Widens the pitch range.'],
  gravel:['Hard clipping · bit crush · sample rate','Clip drive flattens peaks. Lower the bit depth for steps in volume or the sample rate for a gritty digital whistle.','Blends in the crunch.',null,'Drives harder into the clipper.'],
  berm:['Stereo pan · comb filters','The delay moves in opposite directions in each ear. Feedback makes the hollow ringing last longer.','Blends in the stereo movement.','Pan cycles per section.'],
  echo:['Ping-pong delay · tape saturation','Delay follows the beat. Lower Tone to darken the repeats. Drive softens the peaks on each bounce.','Sets the echo depth.',null,'Feeds more of each echo into the next.'],
  gap:['Volume cut · fades','Fade out eases into silence and Fade in returns to the input. Short fades make a hard stop.','Sets how much sound is removed.']
 };
 function radEditor(kind){
  const p=course(),name=items[kind][0],fields=H.controls[kind];
  const panel=document.createElement('div');panel.className='htSound';
  panel.innerHTML='<div class="htScope"><label>Edit <select aria-label="Edit sound for"></select></label><button type="button">Reset</button></div><div class="htControls"></div><small></small>';
  const scope=panel.querySelector('select'),reset=panel.querySelector('button'),grid=panel.querySelector('.htControls'),note=panel.querySelector('small');
  scope.add(new Option(name+' defaults',-1));
  p.blocks.forEach((o,i)=>{
   if(o.kind===kind)scope.add(new Option((o.lane?'B':'A')+' · Step '+(Math.round(o.at*count())+1)+' · '+name,i));
  });
  scope.value=current()?.kind===kind?selected:-1;
  const target=()=>p.blocks[+scope.value];
  const values=()=>target()?.rad||p.rad[kind];
  const inputs=[];
  function sync(){
   const piece=target(),data=values();
   for(const {k,input,out,unit} of inputs){
    input.value=data[k];
    if(out){out.value=data[k]+unit;input.setAttribute('aria-valuetext',out.value)}
   }
   reset.textContent=piece?'Use default':'Reset';
   reset.disabled=!!piece&&!piece.rad;
   note.textContent=piece?(piece.rad?'Custom sound for this piece. Choose Use default to link it back.':'Move a control to customize this piece only.'):
    scope.length===1?'Place '+name+' to hear these settings.':'Both riders use these settings unless a piece has its own.';
  }
  for(const [k,[title,min,max,,unit]] of Object.entries(fields)){
   const label=document.createElement('label'),choices=Array.isArray(unit);
   label.textContent=title;
   const input=document.createElement(choices?'select':'input'),out=choices?null:document.createElement('output');
   input.dataset.rad=k;input.setAttribute('aria-label',title);
   if(choices)unit.forEach((text,i)=>input.add(new Option(text,i)));
   else{input.type='range';input.min=min;input.max=max;label.append(out)}
   inputs.push({k,input,out,unit});label.append(input);grid.append(label);
   let active=false;
   input.oninput=()=>{
    if(!active){checkpoint();active=true}
    const piece=target(),data={...values(),[k]:+input.value};
    if(piece){piece.rad=data;p.race=-1;courses.value=-1}
    else p.rad[kind]=data;
    sync();lab.engine?.update(id,params());
   };
   input.onchange=input.onblur=()=>{if(active){active=false;commit()}};
  }
  reset.onclick=()=>{
   const piece=target();
   edit(()=>{if(piece)delete piece.rad;else p.rad[kind]=H.dialSettings(kind)},!!piece);
   sync();positionGuide();
  };
  scope.onchange=()=>{sync();positionGuide()};
  sync();guide.append(panel);
 }
 const guide=document.createElement('aside');
 guide.className='htGuide';guide.id='htGuide';guide.hidden=true;
 dialog.append(guide);
 let pinned=null,anchor=null;
 function hideGuide(){
  pinned?.setAttribute('aria-expanded','false');
  pinned=null;anchor=null;guide.hidden=true;
 }
 function positionGuide(){
  if(!anchor)return;
  const r=anchor.getBoundingClientRect(),w=guide.offsetWidth,h=guide.offsetHeight;
  const y=r.top>=h+12?r.top-h-7:r.bottom+7;
  guide.style.left=clamp(r.left+r.width/2-w/2,8,innerWidth-w-8)+'px';
  guide.style.top=clamp(y,8,innerHeight-h-8)+'px';
 }
 function showGuide(kind,wrap,rad){
  if(drag||(!rad&&pinned))return;
  hideGuide();anchor=wrap;pinned=rad;
  const [name,,sound,tip]=items[kind],[parameter,detail,height,repeats,bite]=guides[kind];
  const lines=[['Height',height],['Width','Sets the section length.'],['Repeats',repeats],['Bite',bite]].filter(([,v])=>v);
  guide.setAttribute('role',rad?'region':'tooltip');
  guide.setAttribute('aria-label',name+' parameters');
  guide.innerHTML='<strong>'+name+' · '+sound+'</strong><b>'+parameter+'</b><div>'+(rad?detail:tip)+'</div>';
  if(rad){
   rad.setAttribute('aria-expanded','true');
   radEditor(kind);
   const details=document.createElement('details');
   details.innerHTML='<summary>Track controls</summary><dl>'+lines.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl><small>Drag the right edge for width. Pit crew shapes the effect envelope.</small>';
   details.ontoggle=positionGuide;guide.append(details);
   const close=document.createElement('button');close.className='htClose';close.type='button';close.textContent='×';close.setAttribute('aria-label','Close parameter guide');
   close.onclick=()=>{hideGuide();rad.focus({preventScroll:true})};guide.append(close);
  }
  guide.classList.toggle('pinned',!!rad);guide.hidden=false;guide.scrollTop=0;positionGuide();
  if(rad)guide.querySelector('select').focus({preventScroll:true});
 }
 el('tune').onclick=()=>{
  const button=el('tune');
  if(pinned===button)hideGuide();else if(current())showGuide(current().kind,button,button);
 };
 Object.entries(items).forEach(([kind,[name,,sound,tip]],i)=>{
  const wrap=document.createElement('div'),btn=document.createElement('button'),rad=document.createElement('button');
  wrap.className='htObstacle';
  btn.dataset.kind=kind;btn.type='button';btn.setAttribute('aria-description',guides[kind][0]+'. '+tip);
  btn.innerHTML='<b>'+icons[i]+'</b><span>'+name+'<small>'+sound+'</small></span>';
  rad.type='button';rad.className='htRad';rad.textContent='RAD';
  rad.setAttribute('aria-label',name+' parameters');rad.setAttribute('aria-controls',guide.id);rad.setAttribute('aria-expanded','false');
  wrap.append(btn,rad);el('shelf').append(wrap);
  wrap.onpointerenter=e=>{if(e.pointerType==='mouse'&&!e.buttons)showGuide(kind,wrap,null)};
  wrap.onpointerleave=()=>{if(!pinned&&anchor===wrap)hideGuide()};
  btn.onfocus=()=>{if(btn.matches(':focus-visible'))showGuide(kind,wrap,null)};
  btn.onblur=()=>{if(!pinned&&anchor===wrap)hideGuide()};
  rad.onclick=()=>{if(pinned===rad)hideGuide();else showGuide(kind,wrap,rad)};
 });
 dialog.addEventListener('pointerdown',e=>{
  if(!guide.contains(e.target)&&e.target!==pinned)hideGuide();
 },true);
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!guide.hidden){
   e.preventDefault();e.stopPropagation();const back=pinned;hideGuide();back?.focus({preventScroll:true});
  }
 },true);
 dialog.addEventListener('scroll',hideGuide);
 dialog.addEventListener('close',hideGuide);
 window.addEventListener('resize',positionGuide);
 function spot(e){
  for(const lane of lanes){
   const r=lane.getBoundingClientRect();
   if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)
    return {lane:+lane.dataset.lane,at:(e.clientX-r.left)/r.width};
  }
 }
 // The gap between lanes and a small margin around their edges are safe.
 function offTrack(e){
  const r=q('.htLanes').getBoundingClientRect(),pad=6;
  return e.clientX<r.left-pad||e.clientX>r.right+pad||e.clientY<r.top-pad||e.clientY>r.bottom+pad;
 }
 function applyPoint(pt,kind){
  if(!pt)return;
  const n=count(),old=course().blocks.find(o=>o.lane===pt.lane&&pt.at>=o.at&&pt.at<o.at+o.width);
  const width=old?.width||Math.min(4/n,1),at=old?.at??Math.min(1-width,Math.floor(pt.at*n)/n);
  armed=null;build=true;edit(()=>place(H.block(pt.lane,at,width,kind)),true);
 }
 dialog.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0||!e.isPrimary)return;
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
   if(d.mode==='move'){
    const remove=!pt&&offTrack(e);
    q('.htTile.chosen').classList.toggle('removing',remove);
    help(remove?'Release to remove '+items[o.kind][0]+'. Move back onto a lane to keep it.':'Drop on either lane to move. Drag off both lanes to remove.');
   }
  }else{
   help(items[d.kind][0]+'  •  '+(pt?'Lane '+(pt.lane?'B':'A')+' / step '+(1+Math.floor(pt.at*n)):'Drop on either lane'));
  }
 });
 function release(e){
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag,pt=spot(e);drag=null;
  for(const lane of lanes)lane.classList.remove('target');
  if(e.type!=='pointerup'){params().course=d.was;paint();return}
  if(d.started&&d.mode==='move'&&!pt){
   params().course=d.was;
   if(!offTrack(e)){paint();return}
   selected=-1;armed=null;
   edit(p=>p.blocks.splice(d.ix,1),true);
   help(items[d.o.kind][0]+' removed. Press Undo to restore it.');
   return;
  }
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
 dialog.addEventListener('lostpointercapture',release);
 dialog.addEventListener('click',e=>{
  if(e.detail)return;
  const b=e.target.closest('[data-kind],.htTile');if(!b)return;
  build=true;
  if(b.dataset.kind){armed=b.dataset.kind;selected=-1}
  else if(armed){const o=course().blocks[b.dataset.index];applyPoint(o,armed);return}
  else selected=+b.dataset.index;
  paint();
 });
 const transports={song:'Song',pattern:'Pattern'};
 // Capture both events so a focused control never also handles the space bar.
 for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
  if(!dialog.open||e.ctrlKey||e.metaKey||e.altKey||(e.code!=='Space'&&e.key!==' '))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(type==='keydown'&&!e.repeat)el(sourceMode).click();
 },true);
 for(const source of Object.keys(transports))el(source).onclick=()=>{
  if(starting)return;
  if(playing&&sourceMode===source){$('play').click();return}
  if(source==='song'&&!song.length){help('Add a pattern to the song first, or press Play Pattern.');return}
  if(sourceMode!==source){
   if(capture){help('Finish recording before switching playback.');return}
   $('labSource').value=source;
   $('labSource').dispatchEvent(new Event('change'));
  }
  if(!routes().length&&!selectFeed(lab.source()))return;
  $('play').click();
 };
 dialog.addEventListener('close',()=>{
  cancelAnimationFrame(raf);
  if(drag)params().course=drag.was;
  for(const lane of lanes)lane.classList.remove('target');
  drag=null;id=null;
 });
 el('exit').onclick=()=>dialog.close();
 function frame(t){
  if(!dialog.open)return;
  const active=playing?sourceMode:'';
  if(wasPlaying!==active){
   wasPlaying=active;
   for(const [key,name] of Object.entries(transports)){
    pressed(key,key===active);
    el(key).textContent=(key===active?'■ Stop ':'▶ Play ')+name;
   }
   mark();
  }
  const unit=lab.engine?.units.get(id);
  const moving=playing&&!!unit;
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
  id=which;history=[];build=false;selected=-1;armed=null;drag=null;scope.value='course';
  feed.replaceChildren(new Option('Choose feed',''));
  feed.firstChild.disabled=feed.firstChild.hidden=true;
  for(const src of [...channelIds(),'master'])feed.add(new Option(L.label(src),src));
  wasPlaying=null;
  dialog.showModal();paint();dialog.scrollTop=0;raf=requestAnimationFrame(frame);
 }
 function openFirst(){
  let m=lab.state.modules.find(m=>m.type==='helltrack');
  if(!m){lab.add('helltrack');m=lab.state.modules.find(m=>m.type==='helltrack')}
  if(m)open(m.id);
 }
 return {open,openFirst};
})();
