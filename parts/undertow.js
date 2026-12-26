'use strict';
// THE UNDERTOW, a bass. Each note is a bright wave run through a filter that snaps shut (the pluck),
// then a drive stage for growl. A pure low sine goes round the drive so the bottom stays clean.
function buildUndertow(inst,out){
  const parts=[],keep=n=>(parts.push(n),n),gain=v=>{const g=keep(ctx.createGain());g.gain.value=v;return g;};
  const turning=hz=>{const o=keep(ctx.createOscillator());o.frequency.value=hz;o.start();return o;};
  const input=gain(1),low=gain(1),shape=keep(ctx.createWaveShaper()),after=gain(1),body=gain(1);shape.oversample='2x';
  const join=keep(ctx.createDynamicsCompressor());join.threshold.value=-12;join.knee.value=12;join.ratio.value=4;join.attack.value=.012;join.release.value=.25;
  const reverb=keep(ctx.createConvolver()),reverbWet=gain(0),level=gain(inst.settings.synthLevel??1);
  const thin=keep(ctx.createBiquadFilter());thin.type='highpass';thin.frequency.value=180; // the room skips the lowest notes, to avoid mud
  const scope=keep(ctx.createAnalyser());scope.fftSize=4096;
  const lfo=turning(2),wobble=gain(0),sag=turning(.63),drift=gain(0);lfo.connect(wobble);sag.connect(drift);
  reverb.buffer=roomSound;input.connect(shape).connect(after).connect(body);low.connect(body);body.connect(join);
  body.connect(thin).connect(reverb).connect(reverbWet).connect(join);join.connect(level).connect(out);level.connect(scope);
  return {parts,input,low,shape,after,reverbWet,join,level,scope,lfo,wobble,drift,drive:null,lastHz:0,last:null};
}
function updateUndertow(rig,immediate){
  const t=ctx.currentTime,{settings:s}=rig.inst;
  const set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.03);};
  if(rig.drive!==s.uwGrowl){
    rig.drive=s.uwGrowl;const k=.6+s.uwGrowl*s.uwGrowl*18,curve=new Float32Array(1024);
    for(let i=0;i<1024;i++){const x=i/511.5-1;curve[i]=Math.tanh(k*x)/Math.tanh(k);}
    rig.shape.curve=curve;
  }
  set(rig.after.gain,1/(1+s.uwGrowl*1.6));set(rig.reverbWet.gain,s.reverb);
  set(rig.lfo.frequency,bpm/60*2);set(rig.wobble.gain,s.uwWobble*2400);set(rig.drift.gain,s.uwDrift*35);
}
function playUndertow(rig,midi,time,gate,velocity){
  const {settings:s,wave}=rig.inst,hz=440*Math.pow(2,(midi+12*s.uwDrop-69)/12),peak=.3*(velocity/100);
  const made=[],gain=v=>{const g=ctx.createGain();g.gain.value=v;made.push(g);return g;};
  const amp=gain(0),lowAmp=gain(0),choke=gain(1),lowChoke=gain(1),floor=gain(1),filter=ctx.createBiquadFilter();made.push(filter);
  // One note at a time, like four strings under one hand: a later note hushes the one before.
  if(rig.last&&time>rig.last.time+.001&&time<rig.last.end)for(const g of [rig.last.choke,rig.last.lowChoke])g.gain.setTargetAtTime(0,time,.012);
  const off=time+gate,end=off+s.uwLift,rise=Math.min(s.uwAttack,gate),top=peak*rise/s.uwAttack;
  const held=Math.max(.0002,top*Math.exp(-(gate-rise)*3/s.uwRing));
  for(const g of [amp.gain,lowAmp.gain]){
    g.setValueAtTime(0,time);g.linearRampToValueAtTime(top,time+rise);
    if(gate>rise)g.exponentialRampToValueAtTime(held,off);
    g.exponentialRampToValueAtTime(.0001,end);
  }
  const dark=Math.min(110*Math.pow(2,s.uwTone*5.5),ctx.sampleRate*.3),bright=Math.min(dark*Math.pow(2,s.uwPluck*3),ctx.sampleRate*.4);
  filter.type='lowpass';filter.Q.value=s.uwBite*16;   // lowpass Q is in decibels
  filter.frequency.setValueAtTime(bright,time);filter.frequency.setTargetAtTime(dark,time+.004,s.uwSnap/3);
  rig.wobble.connect(filter.detune);
  const voice={hz,time,end:end+.02,gate,attack:s.uwAttack,decay:s.uwRing,release:s.uwLift,amp,choke,lowChoke,rig,layers:{}};
  const from=s.uwGlide&&rig.lastHz?rig.lastHz:hz;
  const layer=(id,type,ratio,cents,dest,level)=>{
    const osc=ctx.createOscillator(),mix=ctx.createGain();osc.type=type;osc.detune.value=cents;mix.gain.value=level;
    osc.frequency.setValueAtTime(from*ratio,time);if(from!==hz)osc.frequency.exponentialRampToValueAtTime(hz*ratio,time+s.uwGlide);
    rig.drift.connect(osc.detune);osc.connect(mix).connect(dest);osc.start(time);osc.stop(voice.end);voice.layers[id]={osc,mix};
    osc.onended=()=>{rig.drift.disconnect(osc.detune);osc.disconnect();mix.disconnect();delete voice.layers[id];
      if(!Object.keys(voice.layers).length){rig.wobble.disconnect(filter.detune);for(const n of made)n.disconnect();voices.delete(voice);}};
  };
  const share=1/(1+s.uwThick*.6);
  layer('a',wave,1,0,filter,share);
  if(s.uwThick)layer('b',wave,1,6+s.uwThick*16,filter,s.uwThick*.8*share);
  layer('sub','sine',.5,0,floor,s.uwFloor);
  filter.connect(amp).connect(choke).connect(rig.input);
  floor.connect(lowAmp).connect(lowChoke).connect(rig.low);   // the floor misses the drive
  // releaseVoice() fades voice.amp; hush takes the floor down with it when Stop is pressed.
  voice.hush=t=>lowChoke.gain.setTargetAtTime(0,t,.006);
  voices.add(voice);rig.lastHz=hz;rig.last=voice;return voice;
}
function followUndertow(){}
function disposeUndertow(rig){
  for(const v of voices)if(v.rig===rig)releaseVoice(v);
  rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{for(const n of rig.parts)n.disconnect();},150);
}
// The radar screen: the bass wave as a green trace, a slow sweep, and range rings. Runs only while open.
let swimming=false;const wavebuf=new Float32Array(4096);
function swim(){
  if(swimming)return;swimming=true;const g=$('undertowGlass').getContext('2d'),calm=matchMedia('(prefers-reduced-motion:reduce)');
  g.fillStyle='#03140f';g.fillRect(0,0,868,436);
  const draw=now=>{
    if($('undertowPanel').hidden){swimming=false;return;}
    const rig=rigs.get(inst.id);
    if(rig?.scope)rig.scope.getFloatTimeDomainData(wavebuf);else wavebuf.fill(0);
    let start=0;for(let i=1;i<2000;i++)if(wavebuf[i-1]<0&&wavebuf[i]>=0){start=i;break;}
    g.fillStyle='rgba(3,20,15,.28)';g.fillRect(0,0,868,436);      // old trace fades like phosphor
    g.strokeStyle='rgba(110,255,170,.09)';g.lineWidth=1.5;g.beginPath();
    for(let r=70;r<500;r+=70){g.moveTo(434+r,218);g.arc(434,218,r,0,7);}
    g.moveTo(0,218);g.lineTo(868,218);g.moveTo(434,0);g.lineTo(434,436);g.stroke();
    if(!calm.matches){const a=now/1400;g.strokeStyle='rgba(110,255,170,.2)';g.lineWidth=3;g.beginPath();g.moveTo(434,218);g.lineTo(434+Math.cos(a)*520,218+Math.sin(a)*520);g.stroke();}
    g.strokeStyle='#9dffc4';g.shadowColor='#3dff94';g.shadowBlur=14;g.lineWidth=4;g.lineJoin='round';g.beginPath();
    for(let x=0;x<=868;x+=3){const y=218-(wavebuf[start+Math.floor(x*2)]||0)*430;x?g.lineTo(x,y):g.moveTo(x,y);}
    g.stroke();g.shadowBlur=0;requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

// The Undertow's own knobs. It also uses Echo, Space and the mix from the list above.
const underKnobs=[   // listed in the order they sit on the console: two rows of seven
  ['uwTone','Tone',0,1,.01,.34,'under',percent,'From dark and round to bright'],
  ['uwGrowl','Growl',0,1,.01,.08,'under',percent,'Grit on top. The low floor stays clean'],
  ['uwFloor','Floor',0,1,.01,.65,'under',percent,'A pure low tone one octave under the note'],
  ['uwBite','Bite',0,1,.01,.1,'under',percent,'A nasal peak in the filter. Turn up for squelch'],
  ['uwPluck','Pluck',0,1,.01,.3,'under',percent,'How much brighter each note starts'],
  ['uwSnap','Snap',.02,.6,.01,.18,'under',v=>v.toFixed(2)+' s','How long the bright start takes to close'],
  ['uwAttack','Attack',.003,.4,.001,.012,'under',v=>v.toFixed(2)+' s','From a sharp hit to a slow swell'],
  ['uwDrop','Depth',-2,0,1,-1,'under',v=>v===0?'As drawn':v+' oct','How far below the drawn note the bass plays'],
  ['uwGlide','Glide',0,.3,.005,0,'under',v=>v?v.toFixed(2)+' s':'Off','Slide from the last note into the next'],
  ['uwRing','Ring',.1,4,.05,1.8,'under',v=>v.toFixed(2)+' s','How long a held note takes to die away'],
  ['uwLift','Release',.02,1,.01,.14,'under',v=>v.toFixed(2)+' s','How quickly the note stops when it ends'],
  ['uwThick','Thicken',0,1,.01,.2,'under',percent,'A second, slightly out of tune string'],
  ['uwWobble','Wobble',0,1,.01,0,'under',percent,'The tone opens and closes in time with the song'],
  ['uwDrift','Drift',0,1,.01,.1,'under',percent,'Pitch sags like a dying tape machine'],
];

const underDefaults={...defaults,...Object.fromEntries(underKnobs.map(d=>[d[0],d[5]])),delay:0,reverb:.05};
const underSounds=[
  ['Low Orbit','sawtooth',{}],
  ['Moon Boot','triangle',{uwTone:.45,uwFloor:.4,uwPluck:.45,uwSnap:.09,uwRing:.7,uwLift:.09,reverb:.12}],
  ['Missile Silo','sine',{uwTone:.2,uwGrowl:0,uwFloor:.9,uwPluck:0,uwRing:4,uwLift:.3,uwThick:0,uwAttack:.05,reverb:.16}],
  ['Dead Satellite','square',{uwTone:.3,uwFloor:.5,uwThick:.6,uwDrift:.7,uwRing:3,uwLift:.5,uwAttack:.08,reverb:.22}],
  ['Blown Intercom','sawtooth',{uwTone:.55,uwGrowl:.8,uwFloor:.55,uwPluck:.2,uwRing:2.4,uwThick:.35}],
  ['Re-entry','sawtooth',{uwTone:.3,uwGrowl:.2,uwBite:.55,uwWobble:.7,uwGlide:.14,uwRing:3.5,uwPluck:.1}]
];
