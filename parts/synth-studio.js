'use strict';
// WALTER WHITEKEYS, the original studio synth: its waves, factory sounds, envelope picture and sound.
const voiceChoices=[['triangle','Velvet','M2 16 12 4 34 28 44 16'],['sine','Pure','M2 16C9 0 16 0 23 16S37 32 44 16'],['sawtooth','Golden','M2 26 22 6V26L44 6V26'],['square','Electric','M2 26V6H23V26H44V6']];
// Factory patches contain sound settings only. Level, master volume and swing stay put.
const patchKeys=Object.keys(defaults).filter(k=>!['volume','synthLevel','swing'].includes(k));
const sounds=[
  ['Studio ’79','triangle',{}],
  ['Walnut Bass','sawtooth',{waveB:'square',blend:.18,interval:0,fine:-4,sub:.77,attack:.005,decay:.18,sustain:.55,release:.17,cutoff:.38,resonance:3.2,bass:3,treble:-3,delay:0,reverb:.04}],
  ['Velour Keys','sine',{waveB:'triangle',blend:.34,interval:12,fine:3,attack:.01,decay:.57,sustain:.22,release:.78,cutoff:.69,lfoRate:4.6,tremolo:.25,delay:.08,reverb:.28}],
  ['String Room','sawtooth',{blend:.48,fine:-11,sub:.1,attack:.18,decay:.54,sustain:.62,release:1.4,cutoff:.57,resonance:.8,lfoRate:5.2,vibrato:6,delay:.09,reverb:.39}],
  ['Glass Chime','sine',{waveB:'sine',blend:.39,interval:12,fine:19,attack:.005,decay:.33,sustain:.05,release:1.82,cutoff:.91,bass:-4,treble:3,delay:.23,reverb:.36}],
  ['Brass Glow','square',{blend:.57,interval:0,fine:9,attack:.04,decay:.26,sustain:.48,release:.34,cutoff:.52,resonance:3.6,lfoRate:.8,sweep:7,vibrato:3,delay:.05,reverb:.14}],
  ['Moon Relay','triangle',{waveB:'square',blend:.28,interval:7,fine:2,attack:.09,decay:.38,sustain:.54,release:1.2,cutoff:.54,resonance:4.5,lfoShape:'triangle',lfoRate:.4,sweep:15,tremolo:.18,delay:.32,reverb:.43}],
  ['Radio Reed','square',{waveB:'triangle',blend:.55,fine:-6,filterMode:'bandpass',cutoff:.53,resonance:1.4,attack:.02,decay:.35,sustain:.61,release:.21,lfoRate:5.4,vibrato:13,delay:.13,reverb:.1}]
];

// Give short attacks enough glass to see, even with a long release.
let envelopeX;
const cursor=$('envCursor');
function drawEnvelope(){
  const {attack,decay,sustain,release}=settings;
  const width=seconds=>.14+Math.sqrt(seconds);
  const scale=288/(width(attack)+width(decay)+.85+width(release));
  const x1=6+scale*width(attack),x2=x1+scale*width(decay),x3=x2+scale*.85,y=39-sustain*34;
  envelopeX=[6,x1,x2,x3,294];
  const trace='M6 39 L'+x1+' 5 L'+x2+' '+y+' H'+x3+' Q'+(x3+(294-x3)*.18)+' 39 294 39';
  $('envLine').setAttribute('d',trace);$('envFill').setAttribute('d',trace+' Z');
  $('envGuides').setAttribute('d',[x1,x2,x3].map(x=>'M'+x+' 3 V40').join(' '));
}

function traceEnvelope(){
  if(!synthOpen||view!=='keys')return;
  let active;
  if(ctx&&!silent('synth:'+inst.id)&&settings.synthLevel&&!reduced.matches){
    const t=ctx.currentTime;
    for(const v of voices)if(!v.stopping&&v.rig.inst===inst&&t>=v.time&&t<v.end-.02)active=v;
  }
  if(!active){
    if(cursor.hasAttribute('transform'))cursor.removeAttribute('transform');
    return;
  }
  const {time,gate,attack,decay,release}=active,t=ctx.currentTime-time;
  const [a,b,c,d,e]=envelopeX;
  const x=t>=gate?d+(e-d)*(t-gate)/release:t<attack?a+(b-a)*t/attack:
    t<attack+decay?b+(c-b)*(t-attack)/decay:c+(d-c)*(t-attack-decay)/(gate-attack-decay);
  cursor.setAttribute('transform','translate('+Math.min(e,x)+' 0)');
}

function enableLayer(){
  if(settings.blend)return;
  settings.blend=.35;$('blend').value=.35;$('blendValue').value='35% B';
}

function buildStudio(inst,out){
  const input=ctx.createGain(),toneFilter=ctx.createBiquadFilter(),bass=ctx.createBiquadFilter(),treble=ctx.createBiquadFilter();
  bass.type='lowshelf';bass.frequency.value=250;treble.type='highshelf';treble.frequency.value=2500;
  const compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-16;compressor.knee.value=12;compressor.ratio.value=8;compressor.attack.value=0.003;compressor.release.value=0.2;
  input.connect(toneFilter).connect(bass).connect(treble).connect(compressor);
  const echo=ctx.createDelay(2),feedback=ctx.createGain(),echoWet=ctx.createGain();feedback.gain.value=0.28;
  treble.connect(echo);echo.connect(feedback).connect(echo);echo.connect(echoWet).connect(compressor);
  const reverb=ctx.createConvolver(),reverbWet=ctx.createGain();reverb.buffer=roomSound;treble.connect(reverb).connect(reverbWet).connect(compressor);
  const level=ctx.createGain();level.gain.value=inst.settings.synthLevel??1;compressor.connect(level).connect(out);
  // A single free-running LFO keeps all notes in a chord moving together.
  const lfo=ctx.createOscillator(),depth=()=>{const g=ctx.createGain();g.gain.value=0;lfo.connect(g);return g;};
  const pitchDepth=depth(),sweepDepth=depth(),levelDepth=depth();
  sweepDepth.connect(toneFilter.detune);levelDepth.connect(input.gain);lfo.start();
  return {input,toneFilter,bass,treble,echo,feedback,echoWet,reverb,reverbWet,lfo,pitchDepth,sweepDepth,levelDepth,join:compressor,level};
}
function disposeStudio(rig){
  for(const v of voices)if(v.rig===rig)releaseVoice(v);
  rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{try{rig.lfo.stop();}catch{}for(const n of Object.values(rig))if(n instanceof AudioNode)n.disconnect();},150);
}

function updateLayers(voice,initial=false){
  if(voice.stopping||voice.end<=ctx.currentTime)return;
  const {inst:{wave,settings},pitchDepth}=voice.rig;
  const at=initial?voice.time:Math.max(voice.time,ctx.currentTime);
  const scale=1/(1+settings.sub*.7);
  const layer=(id,shape,hz,cents,level)=>{
    let part=voice.layers[id];
    // Avoid spending oscillators on unused layers of a dense chord.
    if(!part){
      if(!level&&id!=='a')return;
      const osc=ctx.createOscillator(),mix=ctx.createGain();
      osc.frequency.value=hz;osc.detune.value=cents;mix.gain.value=0;
      osc.connect(mix).connect(voice.amp);pitchDepth.connect(osc.detune);
      part=voice.layers[id]={osc,mix};
      osc.onended=()=>{
        pitchDepth.disconnect(osc.detune);osc.disconnect();mix.disconnect();
        delete voice.layers[id];
        if(!Object.keys(voice.layers).length){voice.amp.disconnect();voices.delete(voice);}
      };
      osc.start(at);osc.stop(voice.end);
    }
    const {osc,mix}=part;
    if(osc.type!==shape)osc.type=shape;
    const set=(param,value)=>{
      param.cancelScheduledValues(at);
      if(initial)param.setValueAtTime(value,at);
      else param.setTargetAtTime(value,at,.012);
    };
    set(osc.detune,cents);set(mix.gain,level*scale);
  };
  layer('a',wave,voice.hz,0,1-settings.blend);
  layer('b',settings.waveB,voice.hz,settings.interval*100+settings.fine,settings.blend);
  layer('sub','sine',voice.hz/2,0,settings.sub*.7);
}

function updateStudio(rig,immediate){
  const t=ctx.currentTime,{settings}=rig.inst;
  const set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,0.025);};
  if(rig.toneFilter.type!==settings.filterMode)rig.toneFilter.type=settings.filterMode;
  set(rig.toneFilter.frequency,Math.min(cutoffHz(settings.cutoff),ctx.sampleRate*.45));set(rig.toneFilter.Q,settings.resonance);
  if(rig.lfo.type!==settings.lfoShape)rig.lfo.type=settings.lfoShape;
  set(rig.lfo.frequency,settings.lfoRate);set(rig.pitchDepth.gain,settings.vibrato);set(rig.sweepDepth.gain,settings.sweep*100);
  set(rig.input.gain,1-settings.tremolo/2);set(rig.levelDepth.gain,settings.tremolo/2);
  set(rig.bass.gain,settings.bass);set(rig.treble.gain,settings.treble);set(rig.echoWet.gain,settings.delay);set(rig.reverbWet.gain,settings.reverb);
  set(rig.echo.delayTime,60/bpm*.75);
}

function playStudio(rig,midi,time,gate,velocity){
  const {settings}=rig.inst,amp=ctx.createGain();
  const peak=.14*(velocity/100), attackEnd=time+settings.attack, decayEnd=attackEnd+settings.decay;
  const releaseStart=time+gate,end=releaseStart+settings.release;
  const sustain=peak*settings.sustain;
  // Lift the key at its actual gate. A quick tap can end partway up a slow attack.
  let releaseLevel;
  amp.gain.setValueAtTime(0,time);
  if(releaseStart<=attackEnd){
    releaseLevel=peak*gate/settings.attack;
    amp.gain.linearRampToValueAtTime(releaseLevel,releaseStart);
  }else{
    amp.gain.linearRampToValueAtTime(peak,attackEnd);
    releaseLevel=releaseStart>=decayEnd?sustain:peak+(sustain-peak)*(releaseStart-attackEnd)/settings.decay;
    amp.gain.linearRampToValueAtTime(releaseLevel,Math.min(decayEnd,releaseStart));
    amp.gain.setValueAtTime(releaseLevel,releaseStart);
  }
  if(releaseLevel>.0001)amp.gain.exponentialRampToValueAtTime(.0001,end);
  else amp.gain.linearRampToValueAtTime(0,end);
  const voice={hz:440*Math.pow(2,(midi-69)/12),time,end:end+.02,gate,attack:settings.attack,decay:settings.decay,release:settings.release,amp,rig,layers:{}};
  amp.connect(rig.input);voices.add(voice);updateLayers(voice,true);
  return voice;
}
