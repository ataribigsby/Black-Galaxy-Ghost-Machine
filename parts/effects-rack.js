'use strict';
// THE MODULE RACK. Every Lab module is one entry here, and every entry has the same socket:
//   type    short permanent name, used in save files (never rename one after releasing it)
//   name    what players see;  tag: small caption;  color: card and cable color
//   params  the knobs: [key, label, min, max, step, starting value, unit]
//   create  builds the sound. Receives (audio, params), returns {input, output, update(params)}
//           plus optional reset() and dispose().
// The bigger effects have a file each: effect-*.js. The card, knobs, jacks, cables, saving, undo, and "Add a module" button all come from the entry.
((root)=>{
  const types={};
  function register(def){
    if(!/^[a-z]+$/.test(def.type)||['source','drums','loops','master','synth','output'].includes(def.type)||Object.hasOwn(types,def.type))throw new Error(`Bad module type: ${def.type}`);
    types[def.type]=def;
  }
  // Helper for effects that blend an untouched copy of the sound with a processed one.
  function dryWet(audio){
    const c=audio.ctx,input=c.createGain(),output=c.createGain(),dry=c.createGain(),wet=c.createGain();
    input.connect(dry).connect(output);wet.connect(output);
    return {input,output,wet,mix(v){audio.param(dry.gain,1-v);audio.param(wet.gain,v);}};
  }
  function softCurve(size,push){const curve=new Float32Array(size);for(let i=0;i<size;i++)curve[i]=Math.tanh((i/(size-1)*2-1)*push);return curve;}

  register({type:'drive',name:'Overdrive',tag:'Warm, crunchy distortion',color:'#ff925b',
    params:[['drive','Drive',1,20,.1,5,'×'],['tone','Tone',400,12000,100,4500,'Hz'],['mix','Mix',0,1,.01,.65,'%']],
    create(audio){
      const c=audio.ctx,io=dryWet(audio),pre=c.createGain(),shape=c.createWaveShaper(),tone=c.createBiquadFilter(),trim=c.createGain();
      shape.curve=softCurve(4096,2);shape.oversample='2x';tone.type='lowpass';trim.gain.value=.6;
      io.input.connect(pre).connect(shape).connect(tone).connect(trim).connect(io.wet);
      return {input:io.input,output:io.output,update(p){audio.param(pre.gain,p.drive);audio.param(tone.frequency,Math.min(p.tone,c.sampleRate*.45));io.mix(p.mix);}};
    }});
  // The first Bitcrusher. Projects that have it plugged in keep it, so they sound as they did; `legacy` keeps it out
  // of new projects and Add a module. The new one is effect-crunch.js.
  register({type:'crusher',name:'Classic Crusher',tag:'The first Bitcrusher',color:'#c6b5ff',legacy:true,
    params:[['bits','Bit depth',2,16,1,7,'bit'],['rate','Sample rate',1000,48000,100,9000,'Hz'],['mix','Mix',0,1,.01,.65,'%']],
    create:(audio,params)=>audio.dsp('crusher',params)});
  register({type:'lofi',name:'Lo-fi',tag:'A worn-out tape or radio',color:'#ffd16e',
    params:[['band','Bandwidth',500,12000,100,2800,'Hz'],['wow','Wow',0,1,.01,.3,'%'],['wear','Wear',0,1,.01,.35,'%'],['mix','Mix',0,1,.01,.7,'%']],
    create:(audio,params)=>audio.dsp('lofi',params)});
  register({type:'tape',name:'Tape delay',tag:'Echoes that fade like tape',color:'#69e8ff',
    params:[['time','Time',40,1000,5,280,'ms'],['feedback','Feedback',0,.82,.01,.38,'%'],['tone','Tone',500,10000,100,3200,'Hz'],['mix','Mix',0,1,.01,.35,'%']],
    create(audio){
      const c=audio.ctx,io=dryWet(audio),delay=c.createDelay(1.2),tone=c.createBiquadFilter(),feedback=c.createGain(),shape=c.createWaveShaper();
      shape.curve=softCurve(2048,1);tone.type='lowpass';feedback.gain.value=0;
      io.input.connect(delay);delay.connect(tone).connect(io.wet);tone.connect(shape).connect(feedback).connect(delay);
      return {input:io.input,output:io.output,
        update(p){audio.param(delay.delayTime,p.time/1000);audio.param(tone.frequency,Math.min(p.tone,c.sampleRate*.45));audio.param(feedback.gain,p.feedback);io.mix(p.mix);},
        dispose(){feedback.disconnect();}};
    }});
  register({type:'glitch',name:'Micro glitch',tag:'Grabs a slice and stutters it',color:'#ff74c2',
    params:[['slice','Slice',20,250,1,80,'ms'],['repeats','Repeats',2,16,1,4,'×'],['chance','Chance',0,1,.01,.65,'%'],['reverse','Reverse',0,1,1,0,'bool'],['mix','Mix',0,1,.01,.7,'%']],
    create:(audio,params)=>audio.dsp('glitch',params)});

  const api={types,register};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GhostModules=api;
})(typeof window==='undefined'?globalThis:window);

// Faces and screens hold still for people who ask for less motion.
const fxReduced=matchMedia('(prefers-reduced-motion: reduce)');
