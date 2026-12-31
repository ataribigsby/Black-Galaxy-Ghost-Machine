'use strict';
// SOULTRON, PLUGGED IN: what a project keeps, the sound's way into the studio, and the panel's hookup.
const ORB_PLANKNOB=['plan','Flight plan',0,6,1,0];
// Echo and Space are the studio's own settings; every other knob is kept as ob_<id>.
const orbKey=id=>id==='delay'||id==='reverb'?id:'ob_'+id;
const orbitKnobs=[...orbKnobs,ORB_PLANKNOB].filter(k=>orbKey(k[0])!==k[0]).map(([id,label,min,max,step,initial])=>['ob_'+id,label,min,max,step,initial]);
const orbStored=values=>Object.fromEntries(Object.entries(values).map(([k,v])=>[orbKey(k),v]));
const orbitDefaults={...defaults,...orbStored({...orbDefaults,level:.5})};
const orbitKeys=[...orbitKnobs.map(k=>k[0]),'delay','reverb'];
const orbitSounds=orbSounds.map(([name,,values])=>[name,'sawtooth',orbStored({...orbDefaults,...values})]);
const orbRead=s=>Object.fromEntries([...orbKnobs,ORB_PLANKNOB].map(k=>[k[0],s[orbKey(k[0])]??k[5]]));

// A starting instrument's settings, on the first factory sound.
const orbStart=volume=>({...orbitDefaults,...orbitSounds[0][2],volume});

function orbObey(o,d){if(d.bpm)o.bpm=d.bpm;if(d.set)o.set(d.set);if(d.note)o.note(...d.note);if(d.cancel!=null)o.cancel(d.cancel);}
const orbLoads=new WeakMap();
// A page opened by double-clicking may not load an audio thread from a blob address, so there is a second way in, and a third.
function loadOrbit(context){
  if(!orbLoads.has(context))orbLoads.set(context,(async()=>{
    const code=makeOrbit.toString()+';'+orbObey.toString()+`;const Orbit=makeOrbit(sampleRate);
registerProcessor('backyard-orbit',class extends AudioWorkletProcessor{
  constructor(){super();this.alive=true;this.o=new Orbit();this.port.onmessage=e=>{if(e.data.dispose)this.alive=false;else orbObey(this.o,e.data);};}
  process(_,out){this.o.run(out[0][0],out[0][1],currentTime);return this.alive;}
});`;
    if(!context.audioWorklet)return false;
    for(const url of [()=>URL.createObjectURL(new Blob([code],{type:'application/javascript'})),()=>'data:application/javascript;base64,'+btoa(unescape(encodeURIComponent(code)))])
      try{await context.audioWorklet.addModule(url());return true;}catch{}
    return false;
  })());
  return orbLoads.get(context);
}

function buildOrbit(inst,out){
  const context=ctx,join=context.createGain(),level=context.createGain(),dry=context.createGain(),scope=context.createAnalyser();
  level.gain.value=inst.settings.synthLevel??1;scope.fftSize=2048;
  const echo=context.createDelay(2),feedback=context.createGain(),echoWet=context.createGain(),reverb=context.createConvolver(),reverbWet=context.createGain();
  feedback.gain.value=.32;echoWet.gain.value=reverbWet.gain.value=0;reverb.buffer=roomSound;
  dry.connect(join);dry.connect(echo);echo.connect(feedback).connect(echo);echo.connect(echoWet).connect(join);dry.connect(reverb).connect(reverbWet).connect(join);
  join.connect(level).connect(out);level.connect(scope);
  const rig={join,level,dry,scope,echo,echoWet,reverbWet,node:null,waiting:[],sent:'',hits:[],nodes:[join,level,dry,scope,echo,feedback,echoWet,reverb,reverbWet]};
  rig.send=m=>rig.node?rig.node.port.postMessage(m):rig.waiting.push(m);
  loadOrbit(context).then(threaded=>{
    if(rig.gone)return;
    if(threaded)rig.node=new AudioWorkletNode(context,'backyard-orbit',{numberOfInputs:0,outputChannelCount:[2]});
    else{const o=new (makeOrbit(context.sampleRate))(),node=context.createScriptProcessor(1024,0,2);
      node.onaudioprocess=e=>o.run(e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1),e.playbackTime||context.currentTime);
      node.port={postMessage:m=>orbObey(o,m)};rig.node=node;}
    rig.node.connect(dry);for(const m of rig.waiting.splice(0))rig.node.port.postMessage(m);
  });
  return rig;
}
function updateOrbit(rig,immediate){
  const t=ctx.currentTime,s=rig.inst.settings,heard=orbHeard(orbRead(s)),set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.025);};
  const next=JSON.stringify([heard,bpm]);if(next!==rig.sent){rig.sent=next;rig.send({set:heard,bpm});}
  set(rig.echoWet.gain,heard.delay);set(rig.reverbWet.gain,heard.reverb);set(rig.echo.delayTime,60/bpm*.75);set(rig.level.gain,s.synthLevel??1);
}
let orbNotes=0;
function playOrbit(rig,midi,time,gate,velocity){
  const id=++orbNotes,h=orbHeard(orbRead(rig.inst.settings));
  for(const v of voices)if(v.rig===rig&&v.end<ctx.currentTime)voices.delete(v);
  rig.send({note:[midi,time,gate,velocity,id]});
  if(rig.hits.length<60)setTimeout(()=>rig.hits.push({midi,vel:velocity/127}),Math.max(0,(time-ctx.currentTime)*1000));
  const still={cancelScheduledValues(){},setTargetAtTime(){}};
  const voice={hz:440*Math.pow(2,(midi-69)/12),time,end:time+gate+h.release+.05,gate,attack:h.attack,decay:h.decay,release:h.release,amp:{gain:still},layers:{},rig,hush:()=>rig.send({cancel:id})};
  voices.add(voice);return voice;
}
function followOrbit(){}
function disposeOrbit(rig){
  for(const v of voices)if(v.rig===rig){releaseVoice(v);voices.delete(v);}
  rig.gone=true;rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{if(rig.node){rig.node.port.postMessage({dispose:true});rig.node.disconnect();}for(const n of rig.nodes)n.disconnect();},150);
}

// THE PANEL: the dashboard with its own sound picker, working on whichever instrument is open.
const ORB_BULBS=[[31, 36, "ff3b28"], [108, 56, "ffb52a"], [187, 27, "3f9bff"], [248, 36, "44d66b"], [339, 46, "ff7ad0"], [405, 43, "ff3b28"], [472, 22, "ffb52a"], [563, 51, "3f9bff"], [629, 42, "44d66b"], [703, 31, "ff7ad0"], [789, 36, "ff3b28"], [857, 55, "ffb52a"], [926, 26, "3f9bff"], [1006, 39, "44d66b"], [1076, 48, "ff7ad0"], [1162, 40, "ff3b28"], [1235, 24, "ffb52a"], [1313, 53, "3f9bff"], [1380, 41, "44d66b"], [1447, 29, "ff7ad0"], [1528, 40, "ff3b28"], [1600, 54, "ffb52a"], [1682, 25, "3f9bff"], [1750, 40, "44d66b"], [1838, 47, "ff7ad0"], [1909, 39, "ff3b28"], [1977, 26, "ffb52a"]];
const orbOrigins=new WeakMap();
let orbitPanel=null,orbArmed=false,orbLast=0;
const orbWave=new Float32Array(2048);
function showOrbit(){
  if(inst.type!=='orbit')return;
  if(!orbitPanel){
    const host=$('orbitBoard');
    orbitPanel=OrbitPanel(host,{art:'media/orbit-face.webp',lever:'media/orbit-lever.webp',bulbs:ORB_BULBS,
      get:()=>orbRead(settings),
      before:()=>{orbArmed=true;},
      set:(k,v)=>{if(orbArmed||performance.now()-orbLast>800)remember();orbArmed=false;orbLast=performance.now();settings[orbKey(k)]=v;refreshPatch();updateAudio();persist();showOrbit();},
      home:k=>{const i=orbitSounds.findIndex(x=>x[0]===orbOrigins.get(inst));return (i<0?orbDefaults[k]:orbitSounds[i][2][orbKey(k)])??orbDefaults[k];},
      tips:()=>$('orbTips').getAttribute('aria-pressed')==='true',
      live:()=>playing||[...voices].some(v=>v.rig.inst===inst&&!v.stopping&&v.end+2>ctx.currentTime),
      sound:()=>{const rig=shownRig(inst.id);let level=0;if(rig){rig.scope.getFloatTimeDomainData(orbWave);let q=0;for(const v of orbWave)q+=v*v;level=Math.sqrt(q/orbWave.length);}else orbWave.fill(0);return {wave:orbWave,level,hits:rig?rig.hits:[]};}});
    const pick=$('orbSound');
    for(const [i,[name,group]] of orbSounds.entries()){let g=[...pick.children].find(o=>o.label===group);if(!g){g=document.createElement('optgroup');g.label=group;pick.append(g);}g.append(new Option(name,i));}
    const custom=new Option('Custom','custom');custom.disabled=true;pick.append(custom);
    pick.onchange=()=>{recallSound(+pick.value);pick.blur();};const step=d=>{
      const start=orbitSounds.findIndex(x=>x[0]===orbOrigins.get(inst));
      recallSound(((start<0&&d<0?0:start)+d+orbitSounds.length)%orbitSounds.length);
    };
    $('orbPrev').onclick=()=>step(-1);$('orbNext').onclick=()=>step(1);
    $('orbTips').onclick=()=>{$('orbTips').setAttribute('aria-pressed',String($('orbTips').getAttribute('aria-pressed')!=='true'));orbitPanel.hideTip();};
  }
  const i=orbitSounds.findIndex(x=>wears(inst,x));if(i>=0)orbOrigins.set(inst,orbitSounds[i][0]);
  const origin=orbOrigins.get(inst);
  $('orbSound').querySelector('[value=custom]').textContent=origin?origin+' *':'Custom';
  $('orbSound').value=i<0?'custom':String(i);orbitPanel.refresh();
}
