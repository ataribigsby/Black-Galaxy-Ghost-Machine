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
  <b class="htName">A</b><b class="htName">B</b>
  <div class="htScroll"><div class="htLong"><div class="htTicks"></div>
  <div class="htLanes"><div class="htLane" data-lane="0" aria-label="Rider A"></div><div class="htLane" data-lane="1" aria-label="Rider B"></div><div class="htBeyond" hidden><span>Not reached by this pattern</span></div><div class="htCursor"></div></div></div></div>
 </div>
 <div class="htInfo" data-id="info" role="status"></div>
 <section data-id="tools" hidden>
  <div class="htShelf" data-id="shelf"></div>
  <div class="htRow htEdit">
   <div class="htSelection"><strong data-id="selection">Pick a section</strong>
    <button data-id="tune" aria-controls="htGuide" aria-expanded="false" hidden>Open RAD</button></div>
   <label>Strength <input data-id="height" type="range" min="0" max="100"></label>
   <label>Repeats <input data-id="count" type="range" min="1" max="32"><output data-id="quantity"></output></label>
   <button data-id="copy">Copy</button><button data-id="remove">Remove</button>
   <button data-id="fill" title="Copy what you have built until the track is full">Repeat to end</button><button data-id="clear">Clear track</button>
  </div>
 </section>
 <div class="htRow htBottom">
  <label>Feed <select data-id="feed" aria-label="Hell Track feed"></select></label>
  <span data-id="route"></span><div class="htSpace"></div>
  <button data-id="undo">Undo</button><button data-id="pit">Pit crew ▾</button><button data-id="tips">Tips</button>
 </div>
 <section data-id="pitbox" hidden>
  <div class="htRow">
   <label>Track length <select data-id="bars"><option value="0">Same as the pattern</option><option value="1">Repeat every bar</option><option value="2">Repeat every 2 bars</option><option value="4">Repeat every 4 bars</option><option value="8">Repeat every 8 bars</option></select></label>
   <label>Start <select data-id="start"><option value="0">Keep rolling</option><option value="1">Restart on note</option></select></label>
   <label>Mix <input data-id="mix" type="range" min="0" max="100"><output data-id="wet"></output></label>
   <label>Bite <input data-id="bite" type="range" min="0" max="100"></label>
  </div>
  <div class="htSub">
   <button data-id="protect" role="switch" aria-checked="true" aria-describedby="htSubHelp"><i></i>Sub Protection</button>
   <span id="htSubHelp">Keeps clean bass below 110 Hz under wubs and growls. Chops, stutters, glitches and pitch swings use the whole sound.</span>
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
  <p><b>1. Pick a Feed.</b> That is the sound that rides the track. Then press <b>Space</b> to play or stop.</p>
  <p><b>2. Pick a course</b> in Race Day, or open <b>Track Builder</b> and drag sounds onto a lane. Red rider A changes the sound first, then yellow rider B changes the result. Empty track leaves the sound alone.</p>
  <p><b>3. Shape a piece.</b> Click it. Pull its right edge for length and its top for strength. <b>Repeats</b> sets how fast it wubs, chops or stutters. <b>Open RAD</b> has ready-made sounds and all of its knobs. Drag a piece off both lanes to remove it.</p>
  <p><b>Length.</b> The track is as long as the pattern and starts with it, in Song too. If the pattern gets longer, the new track is empty: press <b>Repeat to end</b> to fill it. To go round in a shorter loop on purpose, use <b>Pit crew → Track length</b>.</p>
  <p><b>Keep it.</b> Pull the Print to Loop lever to record a pattern with its effects. For a single drum or loop, pick Drums or Loops as the feed and then <b>Pit crew → Focus</b>.</p>
 </section></div></div>`;
 document.body.append(dialog);
 const q=sel=>dialog.querySelector(sel),el=id=>q('[data-id="'+id+'"]'),canvas=q('canvas'),lanes=[...dialog.querySelectorAll('.htLane')],cursor=q('.htCursor'),ticks=q('.htTicks');
 const feed=el('feed'),courses=el('courses'),focus=el('focus'),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),clone=L.clone;
 const scroller=q('.htScroll'),selectedPiece=()=>build&&selected>=0;
 const pressed=(id,v)=>el(id).setAttribute('aria-pressed',String(v));
 let id,selected=-1,build=false,armed=null,history=[],drag=null,dirty=true,raf=0,rendered=-1,wasPlaying=null;
 const params=()=>L.find(lab.state,id).params,course=()=>params().course,current=()=>course().blocks[selected],bars=()=>course().bars||Math.max(course().span,currentPattern().bars);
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
 // The newest courses first. Their numbers are saved in projects, so the list itself never changes order.
 [...H.races.keys()].sort((a,b)=>(a<6)-(b<6)||a-b).forEach((i,n)=>courses.add(new Option((n+1).toString().padStart(2,'0')+'  '+H.races[i].name,i)));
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
  option.textContent=o?(o.lane?'B · ':'A · ')+items[o.kind][2]:'Select an obstacle';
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
  const o=current();el('selection').textContent=o?(o.lane?'B  /  ':'A  /  ')+items[o.kind][2]:'Select a section';
  el('tune').hidden=!o;
  if(o)el('tune').setAttribute('aria-label','Edit selected '+items[o.kind][2]+' sound');
  for(const k of ['height','count','bite','copy','remove'])el(k).disabled=!o;
  el('height').value=Math.round(100*(o?.height||0));el('count').value=o?.count||1;el('quantity').value=o?speed(o):'–';el('bite').value=Math.round(100*(o?.bite||0));
  el('bite').disabled=!o||['gap','triple','berm','launch','drop','skid'].includes(o.kind);
  el('count').disabled=!o||['gap','gravel','echo'].includes(o.kind);
  for(const btn of el('shelf').querySelectorAll('[data-kind]'))btn.setAttribute('aria-pressed',String(armed===btn.dataset.kind));
 }
 // Repeats, said as the length of one repeat, when it is one a musician would know.
 const known={16:'1 bar',8:'1/2',4:'1/4',2:'1/8',1:'1/16',.5:'1/32',6:'1/4 dotted',3:'1/8 dotted',1.5:'1/16 dotted'};
 function speed(o){
  const each=o.width*count()/o.count,near=(a,b)=>Math.abs(a-b)<.01;
  for(const [n,name] of Object.entries(known)){if(near(each,+n))return o.count+' × '+name;if(+n<=8&&near(each,n*2/3)&&Number.isInteger(Math.log2(n)))return o.count+' × '+name+' triplet'}
  return String(o.count);
 }
 function board(){
  const n=bars(),reach=course().bars?1:currentPattern().bars/n,beyond=q('.htBeyond');
  q('.htLong').style.width=Math.max(1,n/2)*100+'%';
  beyond.hidden=reach>=1;beyond.style.left=reach*100+'%';
  ticks.replaceChildren();const divs=n*4;
  ticks.style.gridTemplateColumns='repeat('+divs+',1fr)';
  for(let i=0;i<divs;i++){const t=document.createElement('i');t.textContent=Math.floor(i/4)+1+'.'+(i%4+1);ticks.append(t)}
  for(const lane of lanes){lane.replaceChildren();lane.style.setProperty('--snap',100/count()+'%')}
  course().blocks.forEach((o,i)=>{
   const b=document.createElement('button');b.type='button';b.className='htTile';b.dataset.index=i;
   b.setAttribute('aria-label','Rider '+(o.lane?'B':'A')+' '+items[o.kind][2]+', step '+(Math.round(o.at*count())+1));
   b.title=items[o.kind][2]+' • '+items[o.kind][3];b.style.left=o.at*100+'%';b.style.width=o.width*100+'%';
   b.style.setProperty('--intensity',o.height*100+'%');b.classList.toggle('chosen',build&&selected===i);
   const short=o.width*lanes[o.lane].clientWidth<items[o.kind][2].length*7+10;
   b.innerHTML='<span>'+(short?items[o.kind][2].slice(0,2):items[o.kind][2])+'</span>';
   if(build&&selected===i)b.innerHTML+='<i class="htRaise"></i><i class="htStretch"></i>';
   lanes[o.lane].append(b);
  });
 }
 function paint(){
  const p=course();mark();pressed('race',!build);pressed('build',build);pressed('enabled',p.enabled);
  el('protect').setAttribute('aria-checked',String(p.protect));
  el('enabled').textContent=p.enabled?'FX on':'FX off';el('tools').hidden=!build;courses.value=p.race;
  el('bars').value=p.bars;el('start').value=+p.restart;el('mix').value=Math.round(p.mix*100);el('wet').value=el('mix').value+'%';
  el('undo').disabled=!history.length;el('clear').disabled=el('fill').disabled=!p.blocks.length;
  const n=bars();el('lap').textContent=(p.bars?'REPEATS EVERY':'SAME AS PATTERN  /')+'  '+n+(n===1?' BAR':' BARS');
  routeUI();board();selectDetails();
  if(!build)help(H.races[p.race]?.desc||'Custom course. Open Track Builder to shape it.');
  else if(armed)help(items[armed][3]+' Tap a lane to place it.');
  else if(current())help(items[current().kind][3]);
  else help('Drag a piece onto a lane to add it. Drag it off both lanes to remove it.'+(n>2?' Scroll the lanes sideways to see all '+n+' bars.':''));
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
 courses.onchange=()=>{build=false;armed=null;selected=-1;edit(p=>{p.race=+courses.value;p.bars=0;p.fixed=false;p.span=currentPattern().bars;p.blocks=H.lay(p.race,p.span)})};
 el('enabled').onclick=()=>edit(p=>p.enabled=!p.enabled);
 el('protect').onclick=()=>edit(p=>p.protect=!p.protect);
 el('start').onchange=()=>edit(p=>p.restart=!!+el('start').value);
 el('bars').onchange=()=>{
  const to=+el('bars').value,from=bars();selected=-1;
  edit(p=>{
   if(to)p.blocks=H.spread(p.blocks,from,to);
   else{p.span=Math.max(from,currentPattern().bars);p.blocks=H.spread(p.blocks,from,p.span)}
   p.bars=to;p.fixed=!!to;
  });
 };
 el('fill').onclick=()=>{
  const n=bars(),p=course(),used=Math.ceil(Math.max(...p.blocks.map(o=>o.at+o.width))*n-1e-6);
  if(used>=n){help('The track is already full. Remove the pieces after the part you want to repeat.');return}
  selected=-1;
  edit(p=>p.blocks=H.spread(p.blocks.map(o=>({...o,at:o.at*n/used,width:o.width*n/used})),used,n),true);
  help('The first '+(used===1?'bar':used+' bars')+' now repeats to the end. Every copy is its own piece.');
 };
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
 const icons={rollers:'∿',whoops:'≋',pipe:'∪',triple:'Ⅲ',wash:'▥',wipe:'✸',launch:'↗',drop:'↘',skid:'◉',table:'⏢',gravel:'⁙',berm:'↝',echo:'»',gap:'Ⅱ'};
 const rhythm=kind=>!['gap','gravel','echo'].includes(kind);
 // RAD edits either one placed piece or the starting sound of every piece of that kind,
 // with one undo point per slider gesture. The top row holds ready-made sounds.
 function radEditor(kind){
  const p=course(),name=items[kind][2],fields=H.controls[kind];
  const panel=document.createElement('div');panel.className='htSound';
  panel.innerHTML='<div class="htScope"><label>Change <select aria-label="Change sound for"></select></label><button type="button">Reset</button></div><div class="htFlavors"></div><div class="htControls"></div><small></small>';
  const scope=panel.querySelector('select'),reset=panel.querySelector('.htScope button'),grid=panel.querySelector('.htControls'),note=panel.querySelector('small'),tray=panel.querySelector('.htFlavors');
  scope.add(new Option('Every '+name,-1));
  p.blocks.forEach((o,i)=>{
   if(o.kind===kind)scope.add(new Option('Only '+(o.lane?'B':'A')+', '+(Math.floor(o.at*bars()+1e-6)+1)+'.'+(Math.floor(o.at*count()/4+1e-6)%4+1)+' '+name,i));
  });
  scope.value=current()?.kind===kind?selected:-1;
  const target=()=>p.blocks[+scope.value];
  const values=()=>target()?.rad||p.rad[kind];
  const inputs=[];
  function store(data){
   const piece=target();
   if(piece){piece.rad=data;p.race=-1;courses.value=-1}
   else p.rad[kind]=data;
  }
  function sync(){
   const piece=target(),data=values();
   for(const {k,input,out,unit,own,row} of inputs){
    if(own){row.hidden=!piece;if(!piece)continue;input.value=own.get(piece);out.value=own.show(piece);continue}
    input.value=data[k];
    if(out){out.value=data[k]+unit;input.setAttribute('aria-valuetext',out.value)}
   }
   for(const b of tray.children){
    const want=H.dialSettings(kind,H.flavors[kind][b.textContent]);
    b.setAttribute('aria-pressed',String(Object.keys(want).every(k=>want[k]===data[k])));
   }
   reset.textContent=piece?'Undo changes':'Reset';
   reset.disabled=!!piece&&!piece.rad;
   note.textContent=piece?'This changes one piece only.':scope.length===1?'Put '+name+' on the track to hear these.':'This changes every '+name+' that has no sound of its own.';
  }
  function knob(k,title,input,hint){
   const label=document.createElement('label'),out=input.type==='range'?document.createElement('output'):null;
   label.append(title);if(out)label.append(out);label.append(input);
   input.setAttribute('aria-label',title);
   if(hint){const em=document.createElement('em');em.textContent=hint;label.append(em)}
   grid.append(label);return {k,input,out,row:label};
  }
  const slider=(min,max)=>Object.assign(document.createElement('input'),{type:'range',min,max});
  function listen(input,change){
   let active=false;
   input.oninput=()=>{
    if(!active){checkpoint();active=true}
    change(+input.value);sync();lab.engine?.update(id,params());
   };
   input.onchange=input.onblur=()=>{if(active){active=false;commit()}};
  }
  const mine=(title,min,max,hint,own)=>{
   const item=knob('',title,slider(min,max),hint);
   inputs.push({...item,own});
   listen(item.input,v=>{own.set(target(),v);p.race=-1;courses.value=-1;board();selectDetails()});
  };
  if(rhythm(kind))mine('Repeats',1,32,'More is faster',{get:o=>o.count,set:(o,v)=>o.count=v,show:speed});
  mine('Strength',0,100,'How much of the effect you hear',{get:o=>Math.round(o.height*100),set:(o,v)=>o.height=v/100,show:o=>Math.round(o.height*100)+'%'});
  for(const [k,[title,min,max,,unit,hint]] of Object.entries(fields)){
   const choices=Array.isArray(unit),input=choices?document.createElement('select'):slider(min,max);
   input.dataset.rad=k;
   if(choices)unit.forEach((text,i)=>input.add(new Option(text,i)));
   inputs.push({...knob(k,title,input,hint),k,unit});
   listen(input,v=>store({...values(),[k]:v}));
  }
  for(const [title,data] of Object.entries(H.flavors[kind]||{})){
   const b=document.createElement('button');b.type='button';b.textContent=title;
   b.onclick=()=>{edit(()=>store(H.dialSettings(kind,data)),!!target());sync()};
   tray.append(b);
  }
  tray.hidden=!tray.children.length;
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
  const [name,,sound,tip]=items[kind];
  guide.setAttribute('role',rad?'region':'tooltip');
  guide.setAttribute('aria-label',sound+' knobs');
  guide.innerHTML='<strong>'+sound+'</strong><div>'+tip+'</div>';
  if(rad){
   rad.setAttribute('aria-expanded','true');
   radEditor(kind);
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
 Object.entries(items).forEach(([kind,[name,,sound,tip]])=>{
  const wrap=document.createElement('div'),btn=document.createElement('button'),rad=document.createElement('button');
  wrap.className='htObstacle';
  btn.dataset.kind=kind;btn.type='button';btn.setAttribute('aria-description',tip);
  btn.innerHTML='<b>'+icons[kind]+'</b><span>'+sound+'<small>'+name+'</small></span>';
  rad.type='button';rad.className='htRad';rad.textContent='RAD';
  rad.setAttribute('aria-label',sound+' knobs');rad.setAttribute('aria-controls',guide.id);rad.setAttribute('aria-expanded','false');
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
  const r=q('.htScroll').getBoundingClientRect(),pad=6;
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
    help(remove?'Release to remove '+items[o.kind][2]+'. Move back onto a lane to keep it.':'Drop on either lane to move. Drag off both lanes to remove.');
   }
  }else{
   help(items[d.kind][2]+'  •  '+(pt?'Lane '+(pt.lane?'B':'A')+' / step '+(1+Math.floor(pt.at*n)):'Drop on either lane'));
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
   help(items[d.o.kind][2]+' removed. Press Undo to restore it.');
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
  // Keep the riders in view on a long track, but never move it under the player's hand.
  if(moving&&!drag&&!scroller.matches(':hover')&&!selectedPiece()){
   const x=pos*scroller.scrollWidth,w=scroller.clientWidth;
   if(x<scroller.scrollLeft||x>scroller.scrollLeft+w-8)scroller.scrollLeft=x-8;
  }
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
  if(H.fitPattern(course(),currentPattern().bars)){lab.engine?.update(id,params());lab.onChange()}
  dialog.showModal();paint();dialog.scrollTop=scroller.scrollLeft=0;raf=requestAnimationFrame(frame);
 }
 function openFirst(){
  let m=lab.state.modules.find(m=>m.type==='helltrack');
  if(!m){lab.add('helltrack');m=lab.state.modules.find(m=>m.type==='helltrack')}
  if(m)open(m.id);
 }
 return {open,openFirst};
})();
