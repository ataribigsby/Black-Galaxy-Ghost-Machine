'use strict';
// The demo cassette in the Junk Drawer is the only way to install a Memory Machine.
const MemoryMachine=(()=>{
  const knobs=[
    ['mmPosition','Position',0,1,.001,.38,'memory',percent,'Move the center head along the recording'],
    ['mmSpread','Spread',0,.5,.001,.08,'memory',percent,'Distance between the three heads'],
    ['mmGrain','Grain',18,360,1,125,'memory',v=>v+' ms','Length of each fragment'],
    ['mmScatter','Scatter',0,1,.01,.12,'memory',percent,'Randomize the starting point of each fragment'],
    ['mmDrift','Drift',0,50,1,6,'memory',v=>v+' ct','Detune individual grains'],
    ['mmRise','Rise',.005,1,.005,.035,'memory',v=>Math.round(v*1000)+' ms','How slowly the sound swells'],
    ['mmTail','Tail',.03,3,.01,.82,'memory',v=>v.toFixed(2)+' s','How long the sound lingers']
  ];
  // 0 is the built-in recording, 1 is the reel. Loop and drum slots keep their existing project storage.
  const schema=[...knobs,['mmSlot','Source',0,1+M.LOOPS+M.drumNames.length,1,0]];
  const base={...defaults,...Object.fromEntries(schema.map(k=>[k[0],k[5]])),delay:.08,reverb:.28,cutoff:.85};
  const sounds=[
    ['Midway lights','sine',{}],
    ['Still photograph','sine',{mmSpread:0,mmScatter:0,mmDrift:0,mmGrain:245,mmTail:1.3}],
    ['Fireflies','sine',{mmSpread:.22,mmGrain:32,mmScatter:.68,mmDrift:24,mmRise:.005,mmTail:.18}],
    ['Sleepwalking','sine',{mmSpread:.17,mmGrain:310,mmScatter:.34,mmDrift:12,mmRise:.32,mmTail:2.5}]
  ];
  const kind={model:'Memory Machine',name:'Memory Machine',is:'Granular sampler',drawerOnly:true,
    sounds,keys:knobs.map(k=>k[0]),base};
  const installed=()=>instruments.filter(i=>i.type==='memory');
  function inspect(){
    const machines=installed(),on=machines.length>0,full=instruments.length>=M.MAX_INSTRUMENTS;
    const used=machines.flatMap(i=>users(i.id));
    $('mmPower').setAttribute('aria-checked',String(on));
    $('mmPower').textContent=on?'Power on':'Power off';
    $('mmUse').hidden=!on;
    $('mmUse').textContent=inst.type==='memory'?'Open instrument':'Use on '+currentPattern().name;
    $('mmInfo').textContent=on?(used.length?'Playing on '+used.map(p=>p.name).join(', ')+'. Choose another instrument for those patterns before switching off.':
      'Ready in your instrument list. Switch off to remove it from this project.'):
      full?'All eight instrument slots are full. Remove an unused instrument first.':
      'Switch on to add a granular sampler to this project. Your current pattern will keep its sound.';
    $('mmPower').disabled=on?!!used.length:full;
  }
  $('mmPower').onclick=()=>{
    const list=installed();
    if(!list.length)newInstrument(currentPattern(),false,'memory',false);
    else{
      if(list.some(i=>users(i.id).length))return;
      remember();
      for(const i of list)lab.removeSynth(i.id);
      instruments=instruments.filter(i=>i.type!=='memory');
      refreshInstrument();
    }
    inspect();
  };
  $('mmUse').onclick=()=>{
    const i=inst.type==='memory'?inst:installed()[0];
    if(!i)return;
    $('gravityPanel').close();
    go('keys');switchMode('pattern');flipPanel('synth');
    assignInstrument(currentPattern(),i.id);toggleSynth(true);
  };

  // Original C4 test tone with changing harmonics, so the three heads hear different timbres.
  let demo;
  function source(slot){
    if(!slot){
      if(!demo){
        const sr=24000;
        demo=new AudioBuffer({numberOfChannels:1,length:sr*4,sampleRate:sr});
        const data=demo.getChannelData(0);
        for(let i=0;i<data.length;i++){
          const t=i/sr,p=2*Math.PI*261.625565*t+.08*Math.sin(14*t);
          data[i]=.42*Math.sin(p)+.2*Math.sin(2*p)*Math.cos(2*t)+.16*Math.sin(3.003*p)*Math.sin(4*t)+.1*Math.sin(5*p)*Math.cos(7*t);
        }
      }
      return demo;
    }
    return (slot===1?reel:slot<=M.LOOPS+1?loopKit[slot-2]:kit[slot-2-M.LOOPS])?.buffer;
  }
  const heads=s=>[-1,0,1].map(n=>Math.min(1,Math.max(0,s.mmPosition+n*s.mmSpread)));
  // Render overlapping Hann-windowed grains into a circular stereo buffer once per patch.
  // Chords share the texture. Wrapping the tails across zero keeps held notes seamless.
  function texture(rig,s){
    const audio=source(s.mmSlot),key=[s.mmPosition,s.mmSpread,s.mmGrain,s.mmScatter,s.mmDrift].join('/');
    if(rig.cloud&&rig.source===audio&&rig.key===key)return rig.cloud;
    const sr=audio?.sampleRate||24000,n=2*sr,cloud=ctx.createBuffer(2,n,sr);
    if(!audio)return cloud;
    const left=cloud.getChannelData(0),right=cloud.getChannelData(1);
    const a=audio.getChannelData(0),b=audio.getChannelData(audio.numberOfChannels>1?1:0);
    const size=Math.round(sr*s.mmGrain/1000),count=Math.ceil(n*4/size),positions=heads(s);
    let seed=79;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
    const window=new Float32Array(size);
    for(let i=0;i<size;i++)window[i]=.5-.5*Math.cos(2*Math.PI*i/size);
    for(let k=0;k<count;k++){
      const h=k%3,start=Math.floor(k*n/count),rate=2**(random()*s.mmDrift/600);
      const room=Math.max(0,a.length-size*rate);
      const from=Math.min(room,Math.max(0,positions[h]*a.length-size*rate/2+random()*s.mmScatter*a.length));
      const pan=.5+(h-1)*.32,l=Math.sqrt(1-pan),r=Math.sqrt(pan);
      for(let i=0;i<size;i++){
        const x=(from+i*rate)%a.length,j=Math.floor(x),next=(j+1)%a.length,f=x-j,t=(start+i)%n;
        left[t]+=(a[j]+(a[next]-a[j])*f)*window[i]*l;
        right[t]+=(b[j]+(b[next]-b[j])*f)*window[i]*r;
      }
    }
    Object.assign(rig,{cloud,key,source:audio});return cloud;
  }
  function play(rig,midi,time,gate,velocity){
    const s=rig.inst.settings,osc=ctx.createBufferSource(),amp=ctx.createGain();
    osc.buffer=texture(rig,s);osc.loop=true;osc.playbackRate.value=2**((midi-60)/12);
    const rise=Math.min(gate,s.mmRise),off=time+gate,end=off+s.mmTail;
    const peak=.24*velocity/100*Math.sqrt(rise/s.mmRise);
    amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(peak,time+rise);
    amp.gain.setValueAtTime(peak,off);amp.gain.exponentialRampToValueAtTime(.00001,end);
    osc.connect(amp).connect(rig.input);osc.start(time);osc.stop(end);
    const voice={time,gate,end,amp,rig,attack:rise,decay:.01,release:s.mmTail,layers:{grain:{osc}}};
    voices.add(voice);osc.onended=()=>{voices.delete(voice);osc.disconnect();amp.disconnect();};
    return voice;
  }
  const engine={name:kind.name,build:buildStudio,update:updateStudio,dispose:disposeStudio,play,follow(){}};
  const select=$('mmSource'),wave=$('mmWave'),file=$('mmFile');
  let drawn,listedLoops,listedKit,listedReel;
  function refresh(){
    if(inst.type!=='memory')return;
    const slot=settings.mmSlot,audio=source(slot);
    if(listedLoops!==loopKit||listedKit!==kit||listedReel!==reel||Number(select.value)!==slot||drawn!==audio){
      listedLoops=loopKit;listedKit=kit;listedReel=reel;
      const options=[new Option('Midway • Factory tape',0)];
      if(reel?.buffer)options.push(new Option('Tape reel',1));
      loopKit.forEach((s,r)=>{if(s?.buffer)options.push(new Option(loopPlace(r)+' • '+(s.label||s.name),r+2));});
      kit.forEach((s,r)=>{if(s?.buffer)options.push(new Option('Kit • '+s.name,M.LOOPS+2+r));});
      if(!audio)options.push(new Option('Recording unavailable',slot));
      select.replaceChildren(...options);select.value=slot;
    }
    $('mmHear').disabled=!audio;
    $('mmTime').textContent=audio?audio.duration.toFixed(2)+' s':'—';
    $('mmReadout').textContent=audio?'HEADS　'+heads(settings).map(x=>(x*audio.duration).toFixed(2)).join('　/　'):'Source missing • choose a recording';
    heads(settings).forEach((x,i)=>$('mmHeads').children[i].style.left=x*100+'%');
    if(drawn===audio)return;
    drawn=audio;
    const g=wave.getContext('2d'),w=wave.width,h=wave.height;
    g.clearRect(0,0,w,h);if(!audio)return;
    const data=audio.getChannelData(0),stride=data.length/w;
    g.fillStyle='#9df3ca';
    for(let x=0;x<w;x+=3){
      let peak=0;
      for(let j=0;j<40;j++)peak=Math.max(peak,Math.abs(data[Math.floor((x+3*j/40)*stride)]));
      g.fillRect(x,h/2-peak*h*.46,2,1+peak*h*.92);
    }
  }
  select.onchange=()=>{remember();settings.mmSlot=Number(select.value);refresh();persist();};
  $('mmLoad').onclick=()=>{file.value='';file.click();};
  file.onchange=async()=>{
    const f=file.files[0],target=inst;if(!f||target.type!=='memory')return;
    if(loopBusy||loopsBooting)return status('Wait for the loops to load.');
    loopBusy=true;
    try{
      if(f.size>60000000)throw Error('Choose a file under 60 MB.');
      const sample=freshLoop(await decodeLoop(f.name.slice(0,200),new Uint8Array(await f.arrayBuffer())));
      if(!instruments.includes(target))return;
      const r=loopKit.findIndex((s,r)=>!s&&!patterns.some(p=>Object.keys(p.loops[r]).length));if(r<0)throw Error('Free a loop slot to store this recording.');
      remember();loopKit=loopKit.slice();loopKit[r]=sample;target.settings.mmSlot=r+2;
      storeLoops();persist();refresh();status('Recording stored in loop '+loopPlace(r)+'.');
    }catch(e){status(e.message);}
    finally{loopBusy=false;refreshLoops();}
  };
  $('mmHear').onclick=async()=>{
    try{await ensureAudio();if(inst.type==='memory'){hushPreview();previewVoice=note(M.topRow(3),ctx.currentTime+.02,1.2);}}
    catch(e){status(e.message);}
  };
  let seeking=false;
  function seek(e){
    const box=wave.getBoundingClientRect();
    const dial=$('mmPosition');
    dial.value=(e.clientX-box.left)/box.width;
    if(+dial.value===settings.mmPosition)return;
    if(!seeking){remember();seeking=true;}
    settings.mmPosition=+dial.value;
    $('mmPositionValue').value=percent(settings.mmPosition);
    syncDials($('memoryControls'));refreshPatch();
  }
  wave.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;wave.setPointerCapture(e.pointerId);seek(e);};
  wave.onpointermove=e=>{if(wave.hasPointerCapture(e.pointerId))seek(e);};
  wave.onlostpointercapture=()=>{if(seeking)persist();seeking=false;};
  return {kind,knobs,schema,engine,inspect,refresh};
})();
