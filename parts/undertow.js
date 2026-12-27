'use strict';
// Station 6. Keep the four saved wave IDs as string profiles. No free-running synth oscillators.
// Position along the string determines which harmonics the player excites and the pickup hears.
const bassStrings={
  sawtooth:{name:'Flatwound',energy:.52,pluck:.24,pickup:.22,fall:1.36,cut:1,ring:1,noise:.75},
  square:{name:'Roundwound',energy:.77,pluck:.17,pickup:.14,fall:1.17,cut:1.28,ring:1.12,noise:1},
  triangle:{name:'Upright',energy:.58,pluck:.32,pickup:.36,fall:1.22,cut:.84,ring:.74,noise:1.45},
  sine:{name:'Deep bass',energy:.24,pluck:.25,pickup:.18,fall:2.25,cut:.65,ring:1.2,noise:.28}
};
function bassStringWave(rig,type,pick){
  const key=type+pick;
  if(rig.strings.has(key))return rig.strings.get(key);
  const model=bassStrings[type],at=Math.PI*model.pluck*(pick ? .59 : 1),pickup=Math.PI*model.pickup;
  const real=new Float32Array(49),imag=new Float32Array(49);
  // The fundamental travels on a separate clean path. Normalize the upper partials for even levels.
  let power=0;
  for(let n=2;n<imag.length;n++){
    imag[n]=Math.sin(at*n)*Math.sin(pickup*n)/Math.pow(n,model.fall-(pick ? .24 : 0));
    power+=imag[n]**2;
  }
  const energy=model.energy*(pick?1.26:1);
  for(let n=2;n<imag.length;n++)imag[n]*=energy/Math.sqrt(power);
  const wave=ctx.createPeriodicWave(real,imag,{disableNormalization:true});
  rig.strings.set(key,wave);return wave;
}
function buildUndertow(inst,out){
  const parts=[],keep=n=>(parts.push(n),n),gain=v=>{const g=keep(ctx.createGain());g.gain.value=v;return g;};
  const low=gain(1),upper=gain(1),ampIn=gain(1),ampOut=gain(1),shape=keep(ctx.createWaveShaper());
  const curve=new Float32Array(2049);
  for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(2.5*(i/1024-1))/2.5;
  shape.curve=curve;shape.oversample='2x';
  const cabinet=keep(ctx.createBiquadFilter());cabinet.type='lowpass';cabinet.frequency.value=3800;cabinet.Q.value=-3;
  const body=keep(ctx.createBiquadFilter());body.type='highpass';body.frequency.value=23;body.Q.value=-3;
  const join=keep(ctx.createDynamicsCompressor());join.threshold.value=-10;join.knee.value=8;join.ratio.value=4;join.attack.value=.006;join.release.value=.115;
  const reverb=keep(ctx.createConvolver()),reverbWet=gain(0),level=gain(inst.settings.synthLevel??1);
  const thin=keep(ctx.createBiquadFilter());thin.type='highpass';thin.frequency.value=220;
  const scope=keep(ctx.createAnalyser());scope.fftSize=4096;
  // Only a little of the root reaches the amp. Its clean path survives even a fully driven cabinet.
  const send=gain(.38);
  low.connect(body);low.connect(send).connect(ampIn);upper.connect(ampIn);
  ampIn.connect(shape).connect(ampOut).connect(cabinet).connect(body);
  reverb.buffer=roomSound;cabinet.connect(thin).connect(reverb).connect(reverbWet).connect(join);
  body.connect(join).connect(level).connect(out);level.connect(scope);
  // A short band of string contact noise, reused by every note on this instrument.
  const contact=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.046),ctx.sampleRate);
  const data=contact.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i*6/data.length);
  return {parts,low,upper,ampIn,ampOut,reverbWet,join,level,scope,contact,strings:new Map(),last:null};
}
function updateUndertow(rig,immediate){
  const t=ctx.currentTime,{settings:s}=rig.inst;
  const set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.018);};
  const drive=1+12*s.uwGrowl**2;
  set(rig.ampIn.gain,drive);set(rig.ampOut.gain,1/Math.pow(drive,.64));
  set(rig.low.gain,.60+.77*s.uwFloor);set(rig.upper.gain,1.22-.32*s.uwFloor);
  set(rig.reverbWet.gain,s.reverb);
}
function playUndertow(rig,midi,time,gate,velocity){
  const {settings:s,wave}=rig.inst,model=bassStrings[wave],pick=s.uwPick,mute=s.uwMute;
  const hz=440*2**((midi+12*s.uwDrop-69)/12),touch=velocity/100;
  const made=[],keep=n=>(made.push(n),n),gain=v=>{const g=keep(ctx.createGain());g.gain.value=v;return g;};
  const filter=keep(ctx.createBiquadFilter()),color=keep(ctx.createBiquadFilter());
  filter.type='lowpass';filter.Q.value=-4;
  color.type='bandpass';color.frequency.value=pick?2160:wave==='triangle'?630:1120;color.Q.value=.85;
  const amp=gain(0),edge=gain(0),choke=gain(1),edgeChoke=gain(1);
  const last=rig.last,off=time+gate,release=mute?Math.min(.09,s.uwLift):s.uwLift;
  if(last&&time>last.time+.001&&time<last.end){
    for(const g of last.chokes)g.gain.setTargetAtTime(0,time,.006);
  }
  const rise=Math.min(gate*.65,(pick ? .003 : .009)*(1-.55*s.uwPluck));
  // Compensate short muted notes and leave headroom for the loudest picked accents.
  const decay=s.uwRing*model.ring*(mute ? .26 : 1);
  const trim=(mute ? 1.13 : 1)*(wave==='sine' ? .91 : 1);
  const top=.19*trim*touch**.8;
  const held=Math.max(.0001,top*Math.exp(-(gate-rise)*2.2/decay));
  amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(top,time+rise);
  amp.gain.exponentialRampToValueAtTime(held,off);amp.gain.exponentialRampToValueAtTime(.00004,off+release);
  // Playing harder briefly stretches the string sharp, then the pitch settles.
  const slide=s.uwGlide&&last&&!last.stopping&&time>=last.time+.001&&time<=last.off+.115;
  const start=slide?last.hz:hz,travel=slide?Math.min(s.uwGlide,gate*.75):0;
  const root=keep(ctx.createOscillator()),string=keep(ctx.createOscillator());
  string.setPeriodicWave(bassStringWave(rig,wave,pick));
  for(const osc of [root,string]){
    osc.frequency.setValueAtTime(start,time);
    if(travel)osc.frequency.exponentialRampToValueAtTime(hz,time+travel);
    osc.detune.setValueAtTime((5+20*s.uwPluck)*touch,time);osc.detune.setTargetAtTime(0,time,.021);
  }
  const click=keep(ctx.createBufferSource()),contact=gain((pick ? .48 : .23)*model.noise*s.uwPluck*touch);
  click.buffer=rig.contact;click.connect(color).connect(contact).connect(filter);
  string.connect(filter);
  root.connect(amp).connect(choke).connect(rig.low);
  // Frequency follows the note. The two throttles also work on an already sounding string.
  const bright=keep(ctx.createBiquadFilter());bright.type='lowpass';bright.Q.value=-3;
  filter.connect(bright).connect(edge).connect(edgeChoke).connect(rig.upper);
  const rest=Math.min(ctx.sampleRate*.38,Math.max(365,9*hz)*model.cut*(mute ? .54 : 1));
  filter.frequency.setValueAtTime(Math.min(ctx.sampleRate*.42,rest*(1+8*s.uwPluck*touch)),time);
  filter.frequency.setTargetAtTime(rest,time+rise,mute ? .019 : .054);
  // Accent the upper string at the instant of contact, then leave the root to ring.
  edge.gain.setValueAtTime(0,time);
  const accent=top*(.78+.95*s.uwPluck*touch);
  edge.gain.linearRampToValueAtTime(accent,time+rise);
  const settle=Math.min(off,time+rise+.085);
  edge.gain.exponentialRampToValueAtTime(Math.max(.0001,top*.78*Math.exp(-(settle-time-rise)*2.8/decay)),settle);
  if(off>settle)edge.gain.exponentialRampToValueAtTime(Math.max(.0001,held*.55),off);
  edge.gain.exponentialRampToValueAtTime(.00004,off+release);
  const end=off+release+.01;
  const voice={rig,hz,time,end,off,gate,amp,bright,model,mute,chokes:[choke,edgeChoke],
    layers:{root:{osc:root},string:{osc:string},contact:{osc:click}}};
  voice.hush=t=>edgeChoke.gain.setTargetAtTime(0,t,.005);
  followUndertow(voice);
  root.onended=()=>{for(const node of made)node.disconnect();voices.delete(voice);};
  for(const source of [root,string,click]){source.start(time);source.stop(end);}
  voices.add(voice);rig.last=voice;return voice;
}
function followUndertow(v){
  const tone=v.rig.inst.settings.uwTone;
  if(v.tone===tone)return;
  const freq=Math.min(ctx.sampleRate*.4,(85+1.9*v.hz)*2**(4.6*tone)*v.model.cut*(v.mute ? .64 : 1));
  if(v.tone===undefined)v.bright.frequency.value=freq;
  else v.bright.frequency.setTargetAtTime(freq,ctx.currentTime,.016);
  v.tone=tone;
}
function disposeUndertow(rig){
  for(const v of voices)if(v.rig===rig)releaseVoice(v);
  rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{for(const n of rig.parts)n.disconnect();},150);
}
// The radar screen: the bass wave as a green trace, a slow sweep, and range rings. Runs only while open.
let swimming=false;const wavebuf=new Float32Array(4096);
function swim(){
  if(swimming)return;swimming=true;const g=$('undertowGlass').getContext('2d'),calm=matchMedia('(prefers-reduced-motion:reduce)');
  const needle=$('uwNeedle'),signal=$('uwSignal'),crest=$('uwPeak');
  let last=performance.now(),level=0;
  g.fillStyle='#03140f';g.fillRect(0,0,868,436);
  const draw=now=>{
    if($('undertowPanel').hidden){swimming=false;return;}
    const rig=rigs.get(inst.id);
    if(rig?.scope)rig.scope.getFloatTimeDomainData(wavebuf);else wavebuf.fill(0);
    // Follow the bass scope only. A slow mechanical return keeps the needle readable.
    let peak=0;
    for(let i=0;i<wavebuf.length;i+=3)peak=Math.max(peak,Math.abs(wavebuf[i]));
    const dt=Math.min(.12,(now-last)/1000);last=now;
    const target=Math.min(1,Math.sqrt(peak)*1.08);
    level+=(target-level)*(1-Math.exp(-dt*(target>level?16:3.6)));
    needle.style.transform='rotate('+(-61+level*123).toFixed(1)+'deg)';
    signal.classList.toggle('on',level>.035);crest.classList.toggle('on',level>.88);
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

// Reuse saved ranges for older songs. New switches default to fingerstyle, open strings.
const underKnobs=[
  ['uwFloor','Low End',0,1,.01,.65,'under',percent,'Push up to give the lowest part of each note more weight'],
  ['uwTone','Brightness',0,1,.01,.34,'under',percent,'Push up to bring out the string and pick sound'],
  ['uwPluck','Pluck',0,1,.01,.3,'under',percent,'How hard the string is struck at the start of a note'],
  ['uwRing','Sustain',.1,4,.05,1.8,'under',v=>v.toFixed(2)+' s','How long a held note rings before fading'],
  ['uwLift','Release',.02,1,.01,.14,'under',v=>Math.round(v*1000)+' ms','How long a note trails off after you let go'],
  ['uwGrowl','Amp Drive',0,1,.01,.08,'under',percent,'Turn up for a gritty amp sound with clear low notes'],
  ['uwGlide','Slide',0,.3,.005,0,'under',v=>v?Math.round(v*1000)+' ms':'Off','Slide between closely spaced notes'],
  ['uwDrop','Octave',-2,0,1,-1,'under',v=>v===0?'As drawn':-v+' down','Play at the drawn pitch or one or two octaves lower'],
  ['uwPick','Pick',0,1,1,0,'under',v=>v?'Pick':'Fingers','Use a pick for a harder, clearer attack'],
  ['uwMute','Palm mute',0,1,1,0,'under',v=>v?'Muted':'Open','Rest the palm against the strings for short, soft notes']
];
const underDefaults={...defaults,...Object.fromEntries(underKnobs.map(d=>[d[0],d[5]])),delay:0,reverb:.05};
// Each recipe sets both levers, five continuous knobs, both playing switches and room amount.
// Keep levels independent of preset changes. All start one octave below the grid.
const underSounds=[];
function bassBank(group,recipes){
  for(const [name,w,uwFloor,uwTone,uwPluck,uwRing,uwLift,uwGrowl,uwGlide,uwPick,uwMute,reverb] of recipes){
    const wave={F:'sawtooth',R:'square',U:'triangle',D:'sine'}[w];
    underSounds.push([name,wave,{uwFloor,uwTone,uwPluck,uwRing,uwLift,uwGrowl,uwGlide,uwPick,uwMute,reverb},group]);
  }
}
bassBank('Fingerstyle',[
  ['Pocket 79','F',.65,.34,.30,1.8,.14,.08,0,0,0,.05],
  ['Round Neck','R',.64,.43,.32,2.45,.17,.12,.02,0,0,.03],
  ['Velvet Flats','F',.78,.21,.15,2.7,.22,.04,.03,0,0,.06],
  ['Bridge Funk','R',.39,.86,.84,1.2,.06,.21,0,0,0,.02],
  ['Disco Floor','R',.58,.69,.63,1.65,.09,.26,0,0,0,.04],
  ['Fretless','F',.56,.56,.16,3.25,.24,.14,.095,0,0,.13]
]);
bassBank('Short & muted',[
  ['Foam Bridge','F',.68,.42,.47,2.35,.08,.12,0,0,1,.03],
  ['Thumb Tap','R',.72,.61,.83,1.55,.06,.08,0,0,1,.01],
  ['Palm Pick','F',.52,.72,.74,2.8,.07,.24,0,1,1,.05],
  ['Dust Pocket','D',.7,.45,.48,3.15,.09,.34,.015,0,1,.02],
  ['Tic Tac','R',.38,.91,.94,1.35,.04,.27,0,1,1,.04],
  ['Old 45','F',.6,.38,.53,3.6,.08,.48,0,1,1,.01]
]);
bassBank('Picked & bright',[
  ['Studio Pick','F',.58,.59,.63,2.15,.12,.12,0,1,0,.05],
  ['New Strings','R',.46,.95,.7,2.6,.14,.08,0,1,0,.06],
  ['Short Scale','F',.72,.53,.48,1.25,.08,.23,.01,1,0,.02],
  ['Surf Bass','R',.42,.74,.83,1.8,.12,.29,0,1,0,.22],
  ['Punk Downbeat','R',.44,.66,.92,1.05,.06,.44,0,1,0,.02],
  ['Felt Pick','F',.63,.32,.26,2.9,.21,.09,.035,1,0,.07]
]);
bassBank('Upright',[
  ['Jazz Trio','U',.57,.57,.61,2.4,.2,.06,.025,0,0,.15],
  ['Walking Bass','U',.52,.67,.76,1.75,.09,.11,0,0,0,.08],
  ['Wood & Gut','U',.73,.36,.5,3.1,.23,.16,.035,0,0,.11],
  ['Dry Pluck','U',.42,.8,.92,1.3,.07,.03,0,0,0,0],
  ['Bass Bar','U',.56,.81,.8,3.5,.08,.22,0,0,1,.09],
  ['Slow Waltz','U',.61,.47,.28,3.8,.36,.05,.07,0,0,.23]
]);
bassBank('Deep & dub',[
  ['Sound System','D',.91,.28,.22,3.1,.27,.18,.04,0,0,.03],
  ['Dub Flats','F',.86,.14,.38,2.5,.18,.26,0,0,0,.08],
  ['Clean Sub','D',.85,.08,.07,3.85,.33,0,0,0,0,0],
  ['Boom Bap','D',.73,.56,.8,1.35,.11,.28,.025,0,0,.02],
  ['Deep Slide','D',.8,.41,.27,3.65,.26,.24,.145,0,0,.06],
  ['Reel Bass','F',.81,.24,.24,2.1,.17,.45,.02,0,0,.03]
]);
bassBank('Driven amps',[
  ['Tube Combo','F',.58,.56,.44,2.55,.19,.51,0,0,0,.08],
  ['Garage Stack','R',.55,.62,.72,2.3,.14,.74,0,1,0,.06],
  ['Bass Fuzz','R',.69,.82,.46,3.5,.22,.97,.035,0,0,.03],
  ['Dirty Flats','F',.61,.37,.66,1.9,.13,.78,.015,1,0,.04],
  ['Broken Cone','R',.48,.77,.84,2.8,.07,.88,0,1,1,.01],
  ['Valve Dub','D',.82,.47,.36,3.2,.27,.68,.065,0,0,.07]
]);
