'use strict';
// THE FUN MACHINE: a 1970s electric piano in a home organ's cabinet. Its knobs, tabs, factory sounds,
// the way its sound joins the studio, and its panel. The sound itself is in fun-machine-dsp.js.
const FUN_BEATS=['1/8','1/8 trip','1/16','1/16 trip','1/32'],FUN_CHORDS=['Single notes','Octave','Major','Minor','Seventh'];
const funSwitch=v=>v?'On':'Off',funHz=v=>v.toFixed(1)+' Hz';
// Never rename an id: saved projects use them. x and y are places on the 2000 by 1000 picture.
const funKnobs=[
  ['fmBell','Bell',0,1,.01,.45,'fun',percent,'The glassy chime at the start of each note'],
  ['fmBark','Bark',0,1,.01,.4,'fun',percent,'The growl when you play hard. Loud notes growl more than soft ones'],
  ['fmRing','Ring',.3,8,.05,3.2,'fun',v=>v.toFixed(1)+' s','How long a held note rings'],
  ['fmDamper','Damper',.03,1,.01,.12,'fun',v=>Math.round(v*1000)+' ms','How quickly the felt quiets a note when you let go'],
  ['fmTone','Tone',0,1,.01,.62,'fun',percent,'Dark and mellow on the left, bright and clear on the right'],
  ['fmDrive','Drive',0,1,.01,.1,'fun',percent,'Pushes the little amplifier. Warm first, then dirty'],
  ['fmFlutes','Organ',0,1,.01,0,'fun',percent,'Mixes in organ pipes that hold as long as the key is down'],
  ['fmRepRate','Repeat speed',0,4,1,2,'fun',v=>FUN_BEATS[v],'How fast the Repeat tab strikes. It follows the song’s tempo'],
  ['fmTape','Old tape',0,1,.01,0,'fun',percent,'A stretched tape: wobbly pitch, dull highs, then gaps in the sound'],
  ['fmBattery','Low battery',0,1,.01,0,'fun',percent,'Notes sag out of tune and the power sputters. Chords drain it faster'],
  ['fmChip','Toy chip',0,1,.01,0,'fun',percent,'Crunches the sound down to a cheap talking toy'],
  ['fmCone','Torn speaker',0,1,.01,0,'fun',percent,'A ripped paper speaker: thin, fuzzy and rattling'],
  ['fmDust','Dust',0,1,.01,0,'fun',percent,'Crackle, hum and hiss while you play'],
  ['fmYears','Years stored',0,1,.01,0,'fun',v=>v?Math.round(v*50)+' years':'Brand new','Ages everything at once. Keys drift out of tune and some go weak'],
  ['fmVibDepth','Depth',0,1,.01,.35,'fun',percent,'How far Vibrato bends the pitch'],
  ['fmVibRate','Speed',2,9,.1,5.8,'fun',funHz,'How fast Vibrato wobbles'],
  ['fmTremDepth','Depth',0,1,.01,.6,'fun',percent,'How far Tremolo swings between left and right'],
  ['fmTremRate','Speed',.5,10,.1,4.2,'fun',funHz,'How fast Tremolo swings'],
  ['fmVibrato','Vibrato',0,1,1,0,'fun',funSwitch,'Vibrato: a steady wobble in pitch, like a singer’s'],
  ['fmLate','Delay',0,1,1,0,'fun',funSwitch,'Vibrato delay: each note starts still, then the vibrato creeps in'],
  ['fmTremolo','Tremolo',0,1,1,0,'fun',funSwitch,'Tremolo: the sound rocks from one speaker to the other'],
  ['fmRotor','Rotor',0,1,1,0,'fun',funSwitch,'Rotor: a speaker that spins inside the cabinet'],
  ['fmFast','Fast',0,1,1,0,'fun',funSwitch,'Rotor fast: listen to it speed up and slow down'],
  ['fmRepeat','Repeat',0,1,1,0,'fun',funSwitch,'Repeat: strikes held notes again and again, like a banjo or marimba'],
  ['fmWow','Wow- wow',0,1,1,0,'fun',funSwitch,'Wow-wow: each note opens and closes, like a hand over a trumpet'],
  ['fmGlide','Glide',0,1,1,0,'fun',funSwitch,'Glide: each note slides up into place, like a Hawaiian guitar'],
  ['fmSustain','Sustain',0,1,1,0,'fun',funSwitch,'Sustain: notes keep ringing after you let go'],
  ['fmChord','One-finger chords',0,4,1,0,'fun',v=>FUN_CHORDS[v],'One-finger chords: every single note plays a whole chord']
];
const funTabs=['fmVibrato','fmLate','fmTremolo','fmRotor','fmFast','fmRepeat','fmWow','fmGlide','fmSustain'];
const FUN_TAB_X=[78,178,478,778,878,1008,1108,1208,1308,1438,1538,1638,1738];   // the last four are the chords
const funDefaults={...defaults,...Object.fromEntries(funKnobs.map(d=>[d[0],d[5]])),delay:0,reverb:.12};
// The names here are saved in no project, but the numbers are copied into them.
const funSounds=[
  // Electric piano
  ['Sunday Velvet',{fmTremolo:1,fmTremDepth:.55,fmTremRate:3.6}],
  ['Bell Bottoms',{fmBell:.85,fmBark:.2,fmTone:.8,fmDrive:0,fmTremolo:1,fmTremDepth:.35,fmTremRate:5,reverb:.2}],
  ['Bark at the Moon Roof',{fmBell:.3,fmBark:.85,fmDrive:.35,fmTone:.66,fmRing:2.4,reverb:.06}],
  ['Conversation Pit',{fmBell:.15,fmBark:.25,fmTone:.34,fmDrive:.05,fmRing:4.5,fmDamper:.22,reverb:.16}],
  ['Night Driving',{fmBell:.5,fmBark:.35,fmTone:.55,fmRing:5,fmSustain:1,fmVibrato:1,fmLate:1,fmVibDepth:.18,delay:.24,reverb:.3}],
  // Family room organ
  ['Roller Rink',{fmFlutes:.85,fmBell:.3,fmBark:.2,fmRotor:1,fmFast:1,fmTone:.7,reverb:.2}],
  ['Church Basement',{fmFlutes:.7,fmBell:.2,fmBark:.12,fmTone:.5,fmRotor:1,fmSustain:1,reverb:.34}],
  ['Banjo Button',{fmRepeat:1,fmRepRate:3,fmBell:.6,fmBark:.5,fmTone:.82,fmRing:1,reverb:.05}],
  ['Tiki Marimba',{fmRepeat:1,fmRepRate:2,fmBell:.12,fmBark:.08,fmTone:.5,fmRing:1.2,fmFlutes:.12,fmVibrato:1,fmVibDepth:.2,reverb:.2}],
  ['Hawaiian Shirt',{fmGlide:1,fmVibrato:1,fmLate:1,fmVibDepth:.5,fmVibRate:5.4,fmBell:.25,fmTone:.6,fmRing:5,fmSustain:1,reverb:.24}],
  ['Wow-Wow Casserole',{fmWow:1,fmBark:.7,fmDrive:.35,fmTone:.8,fmBell:.3,fmRing:2.4}],
  ['One-Finger Wedding',{fmChord:2,fmFlutes:.4,fmRotor:1,fmBell:.4,fmTone:.62,reverb:.22}],
  // Left in the garage
  ['Garage Sale',{fmYears:.45,fmTremolo:1,fmTremDepth:.5,fmTremRate:3.2}],
  ['Dying Batteries',{fmBattery:.75,fmFlutes:.3,fmTone:.6,fmBell:.4,fmDust:.15}],
  ['Melted Cassette',{fmTape:.8,fmDust:.3,fmTone:.5,fmRing:5,fmSustain:1,fmBell:.35,reverb:.24}],
  ['Talking Toy',{fmChip:.7,fmBell:.6,fmTone:.8,fmRing:1.6,fmVibrato:1,fmVibDepth:.3,reverb:.03}],
  ['Drive-In Speaker',{fmCone:.7,fmDrive:.3,fmBark:.6,fmTape:.18,fmDust:.35,fmTone:.7}],
  ['Haunted Rec Room',{fmYears:.75,fmFlutes:.3,fmChord:3,fmRotor:1,fmVibrato:1,fmLate:1,fmVibDepth:.4,fmSustain:1,delay:.2,reverb:.42}]
].map(([name,v])=>[name,'sawtooth',v]);
const FUN_BANKS=[['Electric piano',5],['Family room organ',7],['Left in the garage',6]];

// What the sound engine is told. Years stored wears every part a little, on top of its own knob.
function funHeard(s){
  const p={};for(const [id,,,,,initial] of funKnobs)p[id[2].toLowerCase()+id.slice(3)]=s[id]??initial;
  const age=p.years,worn=(k,much)=>p[k]=1-(1-p[k])*(1-much*age);
  if(age){worn('tape',.5);worn('battery',.42);worn('cone',.3);worn('dust',.75);worn('chip',.06);p.tone*=1-.2*age;}
  return p;
}
function funObey(o,d){if(d.bpm)o.bpm=d.bpm;if(d.set)o.set(d.set);if(d.note)o.note(...d.note);if(d.cancel!=null)o.cancel(d.cancel);if(d.lift!=null)o.lift(d.lift);}
const funLoads=new WeakMap();
// Puts the sound in the browser's audio thread. A double-clicked page refuses the first kind of address and takes the second.
function loadFun(context){
  if(!funLoads.has(context))funLoads.set(context,(async()=>{
    const code=makeFun.toString()+';'+funObey.toString()+`;const Fun=makeFun(sampleRate);
registerProcessor('fun-machine',class extends AudioWorkletProcessor{
  constructor(){super();this.alive=true;this.o=new Fun();this.port.onmessage=e=>{if(e.data.dispose)this.alive=false;else funObey(this.o,e.data);};}
  process(_,out){this.o.run(out[0][0],out[0][1],currentTime);return this.alive;}
});`;
    if(!context.audioWorklet)return false;
    for(const url of [()=>URL.createObjectURL(new Blob([code],{type:'application/javascript'})),()=>'data:application/javascript;base64,'+btoa(unescape(encodeURIComponent(code)))])
      try{await context.audioWorklet.addModule(url());return true;}catch{}
    return false;
  })());
  return funLoads.get(context);
}
function buildFun(inst,out){
  const context=ctx,gain=v=>{const g=context.createGain();g.gain.value=v;return g;};
  const dry=gain(1),join=gain(1),level=gain(inst.settings.synthLevel??1),scope=context.createAnalyser();scope.fftSize=1024;
  const echo=context.createDelay(2.5),feedback=gain(.32),echoWet=gain(0),room=context.createConvolver(),roomWet=gain(0);room.buffer=roomSound;
  dry.connect(join);dry.connect(echo);echo.connect(feedback).connect(echo);echo.connect(echoWet).connect(join);dry.connect(room).connect(roomWet).connect(join);
  join.connect(level).connect(out);level.connect(scope);
  const rig={join,level,scope,echo,echoWet,roomWet,node:null,waiting:[],sent:'',hits:[],nodes:[dry,join,level,scope,echo,feedback,echoWet,room,roomWet]};
  rig.send=m=>rig.node?rig.node.port.postMessage(m):rig.waiting.push(m);
  loadFun(context).then(threaded=>{
    if(rig.gone)return;
    if(threaded)rig.node=new AudioWorkletNode(context,'fun-machine',{numberOfInputs:0,outputChannelCount:[2]});
    else{const o=new (makeFun(context.sampleRate))(),node=context.createScriptProcessor(1024,0,2);
      node.onaudioprocess=e=>o.run(e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1),e.playbackTime||context.currentTime);
      node.port={postMessage:m=>funObey(o,m)};rig.node=node;}
    rig.node.connect(dry);for(const m of rig.waiting.splice(0))rig.node.port.postMessage(m);
  });
  return rig;
}
function updateFun(rig,immediate){
  const t=ctx.currentTime,s=rig.inst.settings,set=(param,v)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(v,t);else param.setTargetAtTime(v,t,.025);};
  const heard=funHeard(s),next=JSON.stringify([heard,bpm]);if(next!==rig.sent){rig.sent=next;rig.send({set:heard,bpm});}
  set(rig.echoWet.gain,s.delay);set(rig.roomWet.gain,s.reverb);set(rig.echo.delayTime,60/bpm*.75);set(rig.level.gain,s.synthLevel??1);
}
let funNotes=0;
function playFun(rig,midi,time,gate,velocity){
  const id=++funNotes,s=rig.inst.settings,tail=s.fmSustain?6:Math.max(.2,s.fmDamper*5);
  for(const v of voices)if(v.rig===rig&&v.end<ctx.currentTime)voices.delete(v);
  rig.send({note:[midi,time,gate,velocity,id]});
  if(rig.hits.length<60)setTimeout(()=>rig.hits.push({id,midi,vel:velocity/127,off:performance.now()+gate*1000}),Math.max(0,(time-ctx.currentTime)*1000));
  const still={cancelScheduledValues(){},setTargetAtTime(){}};
  const voice={hz:440*2**((midi-69)/12),time,end:time+gate+tail,gate,attack:.003,decay:s.fmRing,release:tail,amp:{gain:still},layers:{},rig,
    hush:()=>{rig.send({cancel:id});if(rig.hits.length<60)rig.hits.push({id,gone:true});},lift:()=>{rig.send({lift:id});rig.hits.push({id,gone:true});voice.end=ctx.currentTime+tail;}};
  voices.add(voice);return voice;
}
function followFun(){}
function disposeFun(rig){
  for(const v of voices)if(v.rig===rig){releaseVoice(v);voices.delete(v);}
  rig.gone=true;rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{if(rig.node){rig.node.port.postMessage({dispose:true});rig.node.disconnect();}for(const n of rig.nodes)n.disconnect();},150);
}

// ---------- THE PANEL
const FUN_SHARED=[['funEcho','Echo','delay','Repeats that follow the song’s tempo'],['funSpace','Space','reverb','How much room you hear around the piano'],['funLevel','Volume','synthLevel','How loud this instrument is in the song. The same as its fader in the Mixer']];
const FUN_LOW=48,funKeys=new Map(),funDown=new Map();   // the lowest key is C3. funDown: which keys are lit, and until when
const funOrigins=new WeakMap();
let funShown=null,funShownAt=-9e9,funLighting=false,funPointing=null;
// Runs once, when instruments.js has made the sliders.
function furnishFun(){
  const board=$('funControls'),face=$('funFace');
  const place=(el,x,y,w,h)=>{for(const [k,v] of Object.entries({'--x':x,'--y':y,'--w':w,'--h':h}))if(v!==undefined)el.style.setProperty(k,v);};
  const hint=(el,id)=>{
    const show=()=>{funShown=id;funPointing=id;funShownAt=performance.now();},hide=()=>{if(funPointing===id){funPointing=null;funShownAt=performance.now()-1100;}};
    el.addEventListener('pointerenter',show);el.addEventListener('pointerleave',hide);el.addEventListener('focusin',show);el.addEventListener('focusout',hide);
  };
  // Echo, Space and Volume are the studio's own settings, so their knobs here move those.
  for(const [id,label,key] of FUN_SHARED){
    const wrap=document.createElement('label'),name=document.createElement('span'),out=document.createElement('output'),s=document.createElement('input');
    wrap.className='control';wrap.htmlFor=id;name.textContent=label;out.id=id+'Value';out.htmlFor=id;
    Object.assign(s,{id,type:'range',min:0,max:definitions.find(d=>d[0]===key)[3],step:.01,value:key==='synthLevel'?1:funDefaults[key]});s.setAttribute('aria-label',label);
    let fresh=true;for(const ev of ['pointerdown','keydown','change'])s.addEventListener(ev,()=>{fresh=true;});
    s.addEventListener('input',()=>{const v=+s.value;if(settings[key]===v)return;if(fresh)remember();fresh=false;settings[key]=v;out.value=percent(v);if(key==='synthLevel')$('synthLevel').value=v;refreshPatch();updateAudio();persist();});
    wrap.append(name,out,s);board.append(wrap);
  }
  const spots=[...[118,1426].flatMap(x=>[118,302].flatMap(y=>[0,1,2,3].map(i=>[x+i*152,y])))];
  // Eight on the left, then the wear on the right with Echo and Space after it.
  ['fmBell','fmBark','fmRing','fmDamper','fmTone','fmDrive','fmFlutes','fmRepRate','fmTape','fmBattery','fmChip','fmCone','fmDust','fmYears','funEcho','funSpace'].forEach((id,i)=>{
    const knob=$(id).closest('.control');place(knob,...spots[i]);knob.classList.toggle('worn',i>7);hint(knob,id);
  });
  [['fmVibDepth',328],['fmVibRate',424],['fmTremDepth',622],['fmTremRate',714],['funLevel',1886]].forEach(([id,x])=>{const knob=$(id).closest('.control');place(knob,x,574);knob.classList.add('small');hint(knob,id);});
  // Tabs. Pressing one lays a piece of the lit picture over the dark one.
  const tab=(name,i,id,on,press)=>{
    const b=document.createElement('button');b.type='button';b.className='funTab';b.textContent=name;place(b,FUN_TAB_X[i],478,92,190);
    b.setAttribute('role','switch');b.isOn=on;b.onclick=press;hint(b,id);board.append(b);return b;
  };
  const change=(id,v)=>{const s=$(id);s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}));funShown=id;funShownAt=performance.now();};
  for(const id of [...funTabs,'fmChord']){const s=$(id);s.dataset.knob='tab';s.closest('.control').hidden=true;}
  funTabs.forEach((id,i)=>{const b=tab(funKnobs.find(k=>k[0]===id)[1],i,id,()=>settings[id]===1,()=>change(id,settings[id]?0:1));b.setAttribute('aria-description',funKnobs.find(k=>k[0]===id)[8]);});
  ['Octave','Major','Minor','7th'].forEach((name,i)=>tab(name,i+9,'fmChord',()=>settings.fmChord===i+1,()=>change('fmChord',settings.fmChord===i+1?0:i+1)).setAttribute('aria-label',FUN_CHORDS[i+1]+' chord from one key'));
  // Keys you can play with the mouse or a finger.
  const bed=$('funKeys');let white=0;
  for(let n=0;n<37;n++){
    const black=[1,3,6,8,10].includes(n%12),k=document.createElement('i');k.className=black?'black':'';k.dataset.midi=FUN_LOW+n;
    if(black)place(k,76+white*84-25,722,50,146);else place(k,76+84*white++,722,84,238);
    bed.append(k);funKeys.set(FUN_LOW+n,k);
  }
  let held=null,on=null;
  const press=async e=>{
    const midi=+document.elementFromPoint(e.clientX,e.clientY)?.dataset?.midi||null;if(midi===on)return;
    on=midi;held?.lift?.();held=null;if(!midi)return;
    if(silent('synth:'+inst.id)){status(silent('synth:'+inst.id));return;}
    await ensureAudio().catch(x=>status(x.message));if(on!==midi||ctx?.state!=='running')return;
    const r=bed.getBoundingClientRect(),low=(e.clientY-r.top)/r.height;    // nearer the front edge is louder
    held=note((M.HIGH+1)*12+M.ROWS-1-midi,ctx.currentTime+.005,20,M.HIGH,Math.round(62+60*Math.min(1,low)));
  };
  bed.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();bed.setPointerCapture(e.pointerId);press(e);};
  bed.onpointermove=e=>{if(bed.hasPointerCapture(e.pointerId))press(e);};
  bed.onlostpointercapture=()=>{on=null;held?.lift?.();held=null;};
  // The name of the sound, between the two ivory buttons.
  const pick=$('funSound');let at=0;
  for(const [name,count] of FUN_BANKS){const g=document.createElement('optgroup');g.label=name;for(let i=0;i<count;i++,at++)g.append(new Option(funSounds[at][0],at));pick.append(g);}
  const custom=new Option('Custom','custom');custom.disabled=true;pick.append(custom);
  pick.onchange=()=>{recallSound(+pick.value);pick.blur();};
  const step=d=>{const i=funSounds.findIndex(x=>x[0]===funOrigins.get(inst));recallSound(((i<0&&d<0?0:i)+d+funSounds.length)%funSounds.length);};
  $('funPrev').onclick=()=>step(-1);$('funNext').onclick=()=>step(1);
  face.addEventListener('input',e=>{if(e.target.id!=='funSound'){funShown=e.target.id;funShownAt=performance.now();}});
}
// Set every tab, knob and the name to match the instrument.
function showFun(){
  if(inst.type!=='fun')return;
  for(const b of $('funControls').querySelectorAll('.funTab'))b.setAttribute('aria-checked',String(b.isOn()));
  for(const [id,,key] of FUN_SHARED){$(id).value=settings[key];$(id+'Value').value=percent(settings[key]);}
  window.syncDials($('funControls'));
  const rest=(id,off)=>$(id).closest('.control').classList.toggle('resting',off);
  rest('fmVibDepth',!settings.fmVibrato);rest('fmVibRate',!settings.fmVibrato);rest('fmTremDepth',!settings.fmTremolo);rest('fmTremRate',!settings.fmTremolo);rest('fmRepRate',!settings.fmRepeat);
  const i=funSounds.findIndex(x=>wears(inst,x));if(i>=0)funOrigins.set(inst,funSounds[i][0]);
  const from=funOrigins.get(inst);$('funSound').querySelector('[value=custom]').textContent=from?from+' *':'Custom';$('funSound').value=i<0?'custom':String(i);
}
// THE LIGHT WINDOW: a colored bulb for each note, behind ribbed glass, as home organs had. Runs only while open.
const FUN_BULBS=['#ff4b2b','#ff7a1f','#ffa51f','#ffd23c','#c9d63a','#59b85a','#2fb5a0','#3a8fe0','#5d62e8','#9a55dc','#dc4fae','#ff4a6e'];
const funWave=new Float32Array(1024),funGlow=new Float32Array(12);
function lightFun(){
  if(funLighting)return;funLighting=true;const g=$('funGlass').getContext('2d'),W=600,H=262,calm=matchMedia('(prefers-reduced-motion:reduce)');let last=performance.now(),heat=0;
  const draw=now=>{
    if($('funPanel').hidden){funLighting=false;return;}
    const dt=Math.min(.1,(now-last)/1000);last=now;
    const rig=shownRig(inst.id),wear=funHeard(settings);
    if(rig){
      for(const h of rig.hits.splice(0)){
        if(h.gone){for(const [m,k] of funDown)if(k.id===h.id)funDown.delete(m);continue;}
        for(const add of [[0],[0,12],[0,4,7],[0,3,7],[0,4,7,10]][settings.fmChord]){funDown.set(h.midi+add,{id:h.id,off:h.off});funGlow[(h.midi+add)%12]=Math.max(funGlow[(h.midi+add)%12],.45+.6*h.vel);}
      }
      rig.scope.getFloatTimeDomainData(funWave);
    }else funWave.fill(0);
    for(const [m,k] of funDown)if(now>k.off)funDown.delete(m);
    for(const [m,k] of funKeys)k.classList.toggle('down',funDown.has(m));
    let loud=0;for(const v of funWave)loud=Math.max(loud,Math.abs(v));heat+=(Math.min(1,loud*2)-heat)*Math.min(1,dt*9);
    // A low battery dims the bulbs, and age burns some of them out.
    const flicker=wear.battery>.3&&!calm.matches?1-(wear.battery-.3)*.8*Math.random():1,power=(1-.4*wear.battery)*flicker;
    g.globalCompositeOperation='source-over';g.fillStyle='#160a05';g.fillRect(0,0,W,H);
    // rainbow arches, one for each note name, rising from the bottom of the glass
    for(let i=0;i<12;i++){
      const held=[...funDown.keys()].some(m=>m%12===i),dead=settings.fmYears>.3+.065*((i*5)%12);
      funGlow[i]+=((held?.5:0)-funGlow[i])*Math.min(1,dt*(held?2.5:3.2));
      g.globalAlpha=(dead?.07:.2)+(dead?.12:.8)*Math.min(1,funGlow[i])*power;g.strokeStyle=FUN_BULBS[i];g.lineWidth=17;g.beginPath();g.arc(W/2,H+44,292-i*19,Math.PI,0);g.stroke();
    }
    g.globalAlpha=1;
    // the sound itself is the sun at the middle
    let from=0;for(let i=1;i<500;i++)if(funWave[i-1]<0&&funWave[i]>=0){from=i;break;}
    g.strokeStyle='#fff3cf';g.lineWidth=5;g.lineJoin='round';g.shadowColor='#ffae3b';g.shadowBlur=8+22*heat;g.beginPath();
    for(let i=0;i<=120;i++){const a=Math.PI*(1+i/120),r=52+Math.max(-34,Math.min(34,(funWave[from+i*4]||0)*70*Math.sin(Math.PI*i/120)));g[i?'lineTo':'moveTo'](W/2+Math.cos(a)*r,H+4+Math.sin(a)*r);}
    g.stroke();g.shadowBlur=0;
    // ribbed glass
    g.fillStyle='rgba(0,0,0,.16)';for(let x=0;x<W;x+=12)g.fillRect(x,0,5,H);g.fillStyle='rgba(255,240,210,.05)';for(let x=6;x<W;x+=12)g.fillRect(x,0,2,H);
    const own=FUN_SHARED.find(k=>k[0]===funShown),showing=funShown&&(funPointing===funShown||now-funShownAt<1800),def=showing&&(funKnobs.find(k=>k[0]===funShown)||own&&['',own[1],,,,,,percent,own[3]]);
    g.textAlign='center';
    if(def){
      const value=settings[own?own[2]:funShown];
      g.fillStyle='rgba(18,8,3,.84)';g.fillRect(0,0,W,H);g.fillStyle='#ffd98a';g.font='400 50px FunLetters,serif';
      // Vibrato and Tremolo share the words Depth and Speed, so say whose it is.
      const whose=/^fmVib(D|R)/.test(funShown)?'Vibrato ':/^fmTrem(D|R)/.test(funShown)?'Tremolo ':funShown==='fmLate'?'Vibrato ':'';
      g.fillText((whose+(whose?def[1].toLowerCase():def[1])).replace('- ','-'),W/2,66,W-40);g.fillStyle='#ff9a3f';g.font='700 38px Inter,system-ui,sans-serif';g.fillText(def[7](value),W/2,116);
      const words=def[8].replace(/^[^:]{3,20}: (.)/,(_,c)=>c.toUpperCase()).split(' '),lines=[''];g.fillStyle='#fff3dc';g.font='600 27px Inter,system-ui,sans-serif';
      for(const w of words){const longer=(lines.at(-1)+' '+w).trim();if(g.measureText(longer).width>W-56)lines.push(w);else lines[lines.length-1]=longer;}
      lines.forEach((line,i)=>g.fillText(line,W/2,166+i*34));
    }else{
      g.font='400 78px FunLetters,serif';g.lineJoin='round';g.lineWidth=12;g.strokeStyle='#2a0f05';g.strokeText('Fun Machine',W/2,92);
      g.shadowColor='#ff8a2a';g.shadowBlur=(10+26*heat)*power;g.fillStyle='#ffe9b8';g.globalAlpha=.62+.38*power;g.fillText('Fun Machine',W/2,92);g.globalAlpha=1;g.shadowBlur=0;
    }
    const shine=g.createLinearGradient(0,0,W*.5,H);shine.addColorStop(0,'rgba(255,255,255,.16)');shine.addColorStop(.42,'rgba(255,255,255,.03)');shine.addColorStop(.43,'rgba(255,255,255,0)');g.fillStyle=shine;g.fillRect(0,0,W,H);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
