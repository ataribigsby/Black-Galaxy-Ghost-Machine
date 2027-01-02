'use strict';
// THE EFFECTS LAB'S ENGINE: turns the modules and cables into real sound.
(() => {
  const L=window.GhostLabModel;
  // Builds and rewires the real audio. It knows nothing about individual effects: see effects-rack.js and effect-*.js.
  class LabEngine {
    // source(id) gives the sound of a channel; channels() lists them all, for Bypass.
    constructor(ctx,source,destination,channels){this.ctx=ctx;this.source=source;this.destination=destination;this.channels=channels;this.units=new Map();this.edges=[];this.ready=false;}
    async init(state){
      const c=this.ctx;this.sink=c.createGain();this.master=c.createGain();   // master: where every channel is blended
      this.gate=c.createGain();this.limiter=c.createDynamicsCompressor();
      this.limiter.threshold.value=-3;this.limiter.knee.value=0;this.limiter.ratio.value=20;this.limiter.attack.value=.002;this.limiter.release.value=.1;
      this.analyser=c.createAnalyser();this.analyser.fftSize=256;this.meterData=new Float32Array(256);
      this.clean=c.createGain();this.sink.connect(this.gate).connect(this.clean).connect(this.limiter).connect(this.analyser).connect(this.destination);
      const code=`${window.GhostDSP.toString()}
${window.GhostScratchDSP.toString()}
${window.GhostColonyDSP.toString()}
${window.GhostCrunchDSP.toString()}
${window.BloodDSP.toString()}
${window.GhostDaylightDSP.toString()}
${window.HellDSP.toString()}
class GhostLabProcessor extends AudioWorkletProcessor {
  constructor(options){super();this.alive=true;this.dsp=options.processorOptions.type==='blood'?new BloodDSP(sampleRate,options.processorOptions.table):options.processorOptions.type==='helltrack'?new HellDSP(sampleRate):options.processorOptions.type==='crunch'?new GhostCrunchDSP(sampleRate):options.processorOptions.type==='daylight'?new GhostDaylightDSP(sampleRate):options.processorOptions.type==='colony'?new GhostColonyDSP(sampleRate):options.processorOptions.type==='scratch'?new GhostScratchDSP(sampleRate):new GhostDSP(options.processorOptions.type,sampleRate);this.wait=0;this.dsp.set(options.processorOptions.params);
    this.port.onmessage=e=>{if(e.data.dispose)this.alive=false;else if(e.data.reset)this.dsp.reset();else if(e.data.clock)this.dsp.clock(e.data.clock);else this.dsp.set(e.data.params);};}
  process(inputs,outputs){this.dsp.now=currentTime;this.dsp.process(inputs[0]||[],outputs[0]);const peaks=this.dsp.meter?.();if(peaks)this.port.postMessage(peaks);if(this.dsp.report&&(this.wait+=128)>=1536){this.wait=0;this.port.postMessage(this.dsp.report());}return this.alive;}
}
registerProcessor('ghost-lab',GhostLabProcessor);`;
      let url;
      try{if(!c.audioWorklet)throw new Error('No AudioWorklet');if(location.protocol==='file:')await c.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(code));else{url=URL.createObjectURL(new Blob([code],{type:'application/javascript'}));await c.audioWorklet.addModule(url);}this.worklet=true;}catch(err){console.warn('Lab compatibility mode',err);this.worklet=false;}finally{if(url)URL.revokeObjectURL(url);}
      this.ready=true;this.apply(state,{immediate:true});return this.worklet?'':'Your browser is using the older audio mode. Everything works, but Chrome may sound smoother.';
    }
    param(param,value){const t=this.ctx.currentTime;param.cancelScheduledValues(t);param.setTargetAtTime(value,t,.015);}
    // Runs one of the sample-by-sample effects in dsp.js, wrapped in the standard socket.
    dsp(type,params){
      const c=this.ctx,input=c.createGain(),output=c.createGain();let node,unit;
      const display={at:-Infinity,data:null};
      const sample=data=>{
        display.data=data;display.at=performance.now();
        if(type==='blood'&&display.ready===undefined){
          display.ready=true;display.onReady?.();
        }
      };
      if(this.worklet){
        node=new AudioWorkletNode(c,'ghost-lab',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,processorOptions:{type,params,table:type==='blood'?window.BloodDSP.compile():undefined}});
        node.port.onmessage=e=>sample(e.data);
        if(type==='blood')node.onprocessorerror=()=>{
          display.ready=false;display.onError?.();
        };
        unit={update:params=>node.port.postMessage({params}),reset:()=>node.port.postMessage({reset:true}),clock:type==='crunch'||type==='helltrack'?at=>node.port.postMessage({clock:at}):undefined,dispose:()=>{node.port.onmessage=null;node.port.postMessage({dispose:true});}};
        if(type==='scratch'){let last={heads:[]},when=0,length=params.length;const send=unit.update;unit.update=p=>{length=p.length;send(p);};node.port.onmessage=e=>{last=e.data;when=performance.now();};unit.report=()=>{const past=(performance.now()-when)/1000;return past>.4?{heads:[]}:{...last,heads:last.heads.map(h=>h+past/length)};};}
      }else{
        node=c.createScriptProcessor(1024,2,2);const dsp=type==='blood'?new window.BloodDSP(c.sampleRate):type==='helltrack'?new window.HellDSP(c.sampleRate):type==='crunch'?new window.GhostCrunchDSP(c.sampleRate):type==='daylight'?new window.GhostDaylightDSP(c.sampleRate):type==='colony'?new window.GhostColonyDSP(c.sampleRate):type==='scratch'?new window.GhostScratchDSP(c.sampleRate):new window.GhostDSP(type,c.sampleRate);dsp.set(params);
        node.onaudioprocess=e=>{dsp.now=e.playbackTime;dsp.process([e.inputBuffer.getChannelData(0),e.inputBuffer.getChannelData(1)],[e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1)]);const peaks=type==='blood'||type==='daylight'||type==='helltrack'?dsp.report():dsp.meter?.();if(peaks)sample(peaks);};
        unit={update:params=>dsp.set(params),reset:()=>dsp.reset(),report:dsp.report?()=>dsp.report():undefined,clock:dsp.clock?at=>dsp.clock(at):undefined,dispose:()=>{node.onaudioprocess=null;}};
      }
      input.connect(node).connect(output);const {dispose}=unit;
      return {...unit,input,output,display,dispose(){dispose();input.disconnect();node.disconnect();}};
    }
    update(id,params){this.units.get(id)?.update(params);}
    // The tempo and the beat, for effects that keep time. A module added later is told on arrival.
    clock(at){this.beat=at;for(const [id,unit] of this.units)if(!id.startsWith('helltrack'))unit.clock?.(at);}
    // Make the audio match the Lab: build new modules, rewire during a brief fade, retire removed ones.
    apply(state,{immediate=false,reset=false}={}){
      if(!this.ready)return;clearTimeout(this.routeTimer);
      this.labOff=state.bypass;
      if(reset)this.blood?.reset();
      window.BloodMachine?.sync();
      const connections=state.bypass?[...this.channels().map(from=>({from,to:'master'})),{from:'master',to:'output'}]:L.clone(state.connections);
      // A worklet may keep processing even when its outputs are unplugged. Build only
      // patched units. Keep input-only taps available to the tape deck as well.
      const keep=new Set();
      for(const {from,to} of connections){keep.add(from);keep.add(to);}
      for(const m of state.modules){
        if(!keep.has(m.id))continue;
        let unit=this.units.get(m.id);
        if(!unit){unit=L.types[m.type].create(this,m.params);this.units.set(m.id,unit);if(this.beat&&m.type!=='helltrack')unit.clock?.(this.beat);}
        unit.update(m.params);if(reset)unit.reset?.();
      }
      const rewire=()=>{
        for(const edge of this.edges){edge.from.disconnect(edge.gain);edge.gain.disconnect();}this.edges=[];
        for(const [id,unit]of this.units)if(!keep.has(id)){unit.dispose?.();unit.output.disconnect();this.units.delete(id);}
        const focus=window.HellFocus?.connect(this,state,connections);
        for(const e of connections){
          const from=e.from==='master'?this.master:L.channel(e.from)?this.source(e.from):this.units.get(e.from).output,
            to=e.to==='output'?this.sink:e.to==='master'?this.master:this.units.get(e.to).input,gain=this.ctx.createGain();
          const sources=focus?.get(e.to)?[focus.get(e.to).source]:[from,...(focus?.get(e.from)?.rest||[])];
          for(const node of sources){
            const link=node===from?gain:this.ctx.createGain();
            node.connect(link).connect(to);this.edges.push({from:node,gain:link});
          }
        }
        this.param(this.gate.gain,1);
      };
      if(immediate)rewire();else{const t=this.ctx.currentTime;this.gate.gain.cancelScheduledValues(t);this.gate.gain.setValueAtTime(this.gate.gain.value,t);this.gate.gain.linearRampToValueAtTime(0,t+.015);this.routeTimer=setTimeout(rewire,35);}
    }
    setBlood(p){
      if(!this.ready)return;
      const on=p.power&&!this.labOff;
      if(!on&&!this.blood)return;
      if(!this.blood){
        try{this.blood=this.dsp('blood',p);}
        catch(err){console.error(err);this.bloodFailed=true;return;}
        this.bloodFailed=false;
        const unit=this.blood;
        unit.output.gain.value=0;
        unit.display.onReady=()=>{if(this.blood===unit)this.routeBlood();};
        unit.display.onError=()=>{
          if(this.blood!==unit)return;
          this.bloodFailed=true;this.routeBlood();
          window.BloodMachine?.sync();
        };
        this.gate.connect(this.blood.input);this.blood.output.connect(this.limiter);
      }
      this.bloodOn=on;
      if(!this.bloodFailed)this.blood.update(p);
      this.routeBlood();
      clearTimeout(this.bloodTimer);
      if(!on||this.bloodFailed)this.bloodTimer=setTimeout(()=>{
        this.gate.disconnect(this.blood.input);this.blood.output.disconnect();this.blood.dispose();this.blood=null;
      },250);
    }
    routeBlood(){
      // Keep clean audio connected until the processor returns its first block.
      const on=this.bloodOn&&this.blood.display.ready===true;
      this.param(this.clean.gain,on?0:1);this.param(this.blood.output.gain,on?1:0);
    }
    level(){if(!this.ready)return 0;this.analyser.getFloatTimeDomainData(this.meterData);let peak=0;for(const v of this.meterData)peak=Math.max(peak,Math.abs(v));return peak;}
  }
  window.GhostLabEngine=LabEngine;
})();
