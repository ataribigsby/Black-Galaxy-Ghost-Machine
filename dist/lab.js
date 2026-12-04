'use strict';
(() => {
  const L=window.GhostLabModel;
  const label=id=>id==='source'?'Full mix':id==='output'?'Speakers':L.modules[id].name;
  const color=id=>L.modules[id]?.color||'#64ffe5';
  class LabEngine {
    constructor(ctx,source,destination,onStatus){this.ctx=ctx;this.source=source;this.destination=destination;this.onStatus=onStatus;this.ports={};this.edges=[];this.custom=[];this.ready=false;}
    async init(state){
      const c=this.ctx;this.sink=c.createGain();this.gate=c.createGain();this.limiter=c.createDynamicsCompressor();
      this.limiter.threshold.value=-3;this.limiter.knee.value=0;this.limiter.ratio.value=20;this.limiter.attack.value=.002;this.limiter.release.value=.1;
      this.analyser=c.createAnalyser();this.analyser.fftSize=256;this.meterData=new Float32Array(256);
      this.sink.connect(this.gate).connect(this.limiter).connect(this.analyser).connect(this.destination);
      this.ports.source={output:this.source};this.ports.output={input:this.sink};
      const code=`${window.GhostDSP.toString()}\nclass GhostLabProcessor extends AudioWorkletProcessor { constructor(options){super();this.dsp=new GhostDSP(options.processorOptions.type,sampleRate);this.dsp.set(options.processorOptions.params);this.port.onmessage=e=>{if(e.data.reset)this.dsp.reset();else this.dsp.set(e.data.params);};} process(inputs,outputs){this.dsp.process(inputs[0]||[],outputs[0]);return true;} } registerProcessor('ghost-lab',GhostLabProcessor);`;
      let url;
      try{if(!c.audioWorklet)throw new Error('No AudioWorklet');url=URL.createObjectURL(new Blob([code],{type:'application/javascript'}));await c.audioWorklet.addModule(url);this.worklet=true;}catch{this.worklet=false;}finally{if(url)URL.revokeObjectURL(url);}
      for(const id of Object.keys(L.modules))this.ports[id]=this.createModule(id,state.modules[id]);
      this.ready=true;this.route(state,true);return this.worklet?'Audio engine: worklet':'Audio engine: compatibility mode';
    }
    param(param,value){const t=this.ctx.currentTime;param.cancelScheduledValues(t);param.setTargetAtTime(value,t,.015);}
    createModule(id,p){
      const c=this.ctx,input=c.createGain(),output=c.createGain(),unit={input,output};
      if(['crusher','lofi','glitch'].includes(id)){
        let node;
        if(this.worklet){node=new AudioWorkletNode(c,'ghost-lab',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,processorOptions:{type:id,params:p}});unit.update=params=>node.port.postMessage({params});unit.reset=()=>node.port.postMessage({reset:true});}
        else{node=c.createScriptProcessor(1024,2,2);const dsp=new window.GhostDSP(id,c.sampleRate);dsp.set(p);node.onaudioprocess=e=>dsp.process([e.inputBuffer.getChannelData(0),e.inputBuffer.getChannelData(1)],[e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1)]);unit.update=params=>dsp.set(params);unit.reset=()=>dsp.reset();}
        input.connect(node).connect(output);this.custom.push(node);return unit;
      }
      const dry=c.createGain(),wet=c.createGain();input.connect(dry).connect(output);wet.connect(output);
      if(id==='drive'){
        const pre=c.createGain(),shape=c.createWaveShaper(),tone=c.createBiquadFilter(),trim=c.createGain();
        const curve=new Float32Array(4096);for(let i=0;i<curve.length;i++)curve[i]=Math.tanh((i/(curve.length-1)*2-1)*2);shape.curve=curve;shape.oversample='2x';
        input.connect(pre).connect(shape).connect(tone).connect(trim).connect(wet);tone.type='lowpass';
        unit.update=params=>{this.param(pre.gain,params.drive);this.param(tone.frequency,Math.min(params.tone,c.sampleRate*.45));this.param(trim.gain,.6);this.param(dry.gain,1-params.mix);this.param(wet.gain,params.mix);};
      }else{
        const delay=c.createDelay(1.2),tone=c.createBiquadFilter(),feedback=c.createGain(),shape=c.createWaveShaper();
        const curve=new Float32Array(2048);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=Math.tanh(x);}shape.curve=curve;
        input.connect(delay);delay.connect(tone).connect(wet);tone.connect(shape).connect(feedback).connect(delay);tone.type='lowpass';
        unit.update=params=>{this.param(delay.delayTime,params.time/1000);this.param(tone.frequency,Math.min(params.tone,c.sampleRate*.45));this.param(feedback.gain,params.feedback);this.param(dry.gain,1-params.mix);this.param(wet.gain,params.mix);};
      }
      unit.update(p);return unit;
    }
    update(id,p){if(this.ready)this.ports[id].update(p);}
    route(state,immediate=false){
      if(!this.ready)return;clearTimeout(this.routeTimer);
      const connect=()=>{
        for(const edge of this.edges){edge.from.disconnect(edge.gain);edge.gain.disconnect();}this.edges=[];
        const links=state.bypass?[{from:'source',to:'output'}]:state.connections;
        for(const e of links){const from=this.ports[e.from].output,to=this.ports[e.to].input,gain=this.ctx.createGain();from.connect(gain).connect(to);this.edges.push({from,gain});}
        this.param(this.gate.gain,1);
      };
      if(immediate)connect();else{const t=this.ctx.currentTime;this.gate.gain.cancelScheduledValues(t);this.gate.gain.setValueAtTime(this.gate.gain.value,t);this.gate.gain.linearRampToValueAtTime(0,t+.015);this.routeTimer=setTimeout(connect,35);}
    }
    setState(state){if(!this.ready)return;for(const id of Object.keys(L.modules))this.update(id,state.modules[id]);for(const id of ['crusher','lofi','glitch'])this.ports[id].reset();this.route(state);}
    level(){if(!this.ready)return 0;this.analyser.getFloatTimeDomainData(this.meterData);let peak=0;for(const v of this.meterData)peak=Math.max(peak,Math.abs(v));return peak;}
  }
  class GhostLab {
    constructor({onChange,onBeforeChange,status}){
      this.onChange=onChange;this.onBeforeChange=onBeforeChange;this.status=status;this.state=L.defaults();this.pending=null;this.engine=null;
      this.board=document.getElementById('patchBoard');this.svg=document.getElementById('patchCables');this.list=document.getElementById('cableList');
      this.build();this.render();
      new ResizeObserver(()=>this.draw()).observe(this.board);
      document.getElementById('labBypass').addEventListener('change',e=>{this.onBeforeChange();this.state.bypass=e.target.checked;this.changed();});
      document.getElementById('labDirect').addEventListener('click',()=>this.preset('direct'));
      document.getElementById('labStarter').addEventListener('click',()=>this.preset('starter'));
      document.getElementById('labUnpatch').addEventListener('click',()=>{this.onBeforeChange();this.state.connections=[];this.changed();this.status('All cables removed. Patch Full mix to Speakers to hear audio.');});
      document.getElementById('labCancel').addEventListener('click',()=>{this.pending=null;this.render();});
      this.board.addEventListener('keydown',e=>{if(e.key==='Escape'){this.pending=null;this.render();}});
      window.addEventListener('pointermove',e=>{if(this.drag){this.drag.moved ||= Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)>7;if(this.drag.moved)this.draw({x:e.clientX,y:e.clientY});}});
      window.addEventListener('pointerup',e=>{
        if(!this.drag)return;const drag=this.drag;this.drag=null;
        if(drag.moved){this.ignoreClickUntil=performance.now()+300;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.patch-jack[data-kind="input"]');if(target)this.connect(drag.id,target.dataset.module);else{this.pending=null;this.render();}}
      });
      window.addEventListener('pointercancel',()=>{if(this.drag){this.drag=null;this.pending=null;this.render();}});
    }
    getState(){return L.clone(this.state);}
    setState(raw){this.state=L.normalize(raw);this.pending=null;if(this.engine)this.engine.setState(this.state);this.render();}
    async attach(ctx,source,destination){this.engine=new LabEngine(ctx,source,destination,this.status);const message=await this.engine.init(this.state);document.getElementById('labEngine').textContent=message;return message;}
    build(){
      const makeJack=(id,kind)=>{const button=document.createElement('button');button.type='button';button.className='patch-jack';button.dataset.module=id;button.dataset.kind=kind;button.setAttribute('aria-label',`${label(id)} ${kind}`);button.title=kind==='output'?'Drag or click to begin a cable':'Click to connect, or unplug this input';button.innerHTML='<span class="jack-ring" aria-hidden="true"></span><span>'+kind.toUpperCase()+'</span>';
        button.addEventListener('pointerdown',e=>{if(kind==='output'&&e.button===0){this.drag={id,x:e.clientX,y:e.clientY,moved:false};this.pending=id;this.draw();}});
        button.addEventListener('click',()=>{if(performance.now()<(this.ignoreClickUntil||0))return;if(kind==='output'){this.pending=id;this.render();this.status(`${label(id)} selected. Choose an input, or press Escape to cancel.`);}else if(this.pending)this.connect(this.pending,id);else{this.onBeforeChange();this.state.connections=this.state.connections.filter(e=>e.to!==id);this.changed();this.status(`${label(id)} input unplugged.`);}});return button;};
      const io=document.getElementById('labIO');
      for(const id of ['source','output']){const card=document.createElement('div');card.className='lab-terminal';card.style.setProperty('--module-color',color(id));const text=document.createElement('div');text.innerHTML=id==='source'?'<strong>FULL MIX</strong><small>After synth, EQ, echo & reverb</small>':'<strong>SPEAKERS</strong><small>Return / master volume</small>';card.append(text,makeJack(id,id==='source'?'output':'input'));io.append(card);}
      const rack=document.getElementById('labModules');
      for(const [id,module]of Object.entries(L.modules)){
        const card=document.createElement('section');card.className='lab-module';card.dataset.module=id;card.style.setProperty('--module-color',module.color);
        const header=document.createElement('header');const title=document.createElement('h3');title.textContent=module.name;const tag=document.createElement('small');tag.textContent=module.tag;header.append(tag,title);
        const jacks=document.createElement('div');jacks.className='module-jacks';jacks.append(makeJack(id,'input'),makeJack(id,'output'));card.append(header,jacks);
        const controls=document.createElement('div');controls.className='lab-sliders';
        for(const [key,name,min,max,step,value,unit]of module.params){const wrap=document.createElement('label');wrap.className='control';const title=document.createElement('span');title.textContent=name;const output=document.createElement('output');output.id=`lab-${id}-${key}-value`;const slider=document.createElement('input');Object.assign(slider,{id:`lab-${id}-${key}`,type:'range',min,max,step,value});slider.setAttribute('aria-label',`${module.name} ${name}`);wrap.htmlFor=slider.id;output.htmlFor=slider.id;
          slider.addEventListener('pointerdown',()=>this.onBeforeChange());slider.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key))this.onBeforeChange();});
          slider.addEventListener('input',()=>{this.state.modules[id][key]=Number(slider.value);output.value=this.format(Number(slider.value),unit);if(this.engine)this.engine.update(id,this.state.modules[id]);this.onChange();});
          wrap.append(title,output,slider);controls.append(wrap);
        }
        card.append(controls);rack.append(card);
      }
    }
    format(value,unit){return unit==='%'?`${Math.round(value*100)}%`:unit==='bool'?(value?'ON':'OFF'):unit==='Hz'?(value>=1000?`${(value/1000).toFixed(1)} kHz`:`${value} Hz`):`${Number(value.toFixed(1))} ${unit}`;}
    connect(from,to){
      try{const next=L.connect(this.state.connections,from,to);this.onBeforeChange();this.state.connections=next;this.pending=null;this.changed();this.status(`${label(from)} patched to ${label(to)}.`);}catch(e){this.status(e.message);this.pending=null;this.render();}
    }
    preset(kind){this.onBeforeChange();this.state.bypass=false;this.pending=null;
      this.state.connections=kind==='direct'?[{from:'source',to:'output'}]:[{from:'source',to:'drive'},{from:'drive',to:'lofi'},{from:'lofi',to:'tape'},{from:'tape',to:'output'}];
      this.changed();this.status(kind==='direct'?'Full mix patched directly to Speakers.':'Starter chain: Full mix → Overdrive → Lo-fi → Tape delay → Speakers.');
    }
    changed(){if(this.engine)this.engine.route(this.state);this.render();this.onChange();}
    render(){
      document.getElementById('labBypass').checked=this.state.bypass;
      const connected=this.state.bypass||L.route(this.state.connections);
      document.getElementById('labSignal').textContent=this.state.bypass?'BYPASS · DIRECT SIGNAL':connected?'SIGNAL ROUTED':'NO ROUTE TO SPEAKERS';
      document.getElementById('labHint').textContent=this.pending?`${label(this.pending)} OUT selected. Choose an IN jack.`:'Drag OUT to IN, or click an OUT then an IN. Click an input to unplug it.';
      document.getElementById('labCancel').hidden=!this.pending;
      this.board.classList.toggle('lab-bypassed',this.state.bypass);
      for(const [id,m]of Object.entries(L.modules))for(const [key,,,,,,unit]of m.params){const value=this.state.modules[id][key];document.getElementById(`lab-${id}-${key}`).value=value;document.getElementById(`lab-${id}-${key}-value`).value=this.format(value,unit);}
      this.board.querySelectorAll('.patch-jack').forEach(j=>{const on=this.state.connections.some(e=>e[j.dataset.kind==='input'?'to':'from']===j.dataset.module);j.classList.toggle('patched',on);j.classList.toggle('selected',this.pending===j.dataset.module&&j.dataset.kind==='output');j.setAttribute('aria-pressed',String(j.classList.contains('selected')));});
      this.list.replaceChildren();
      this.state.connections.forEach((edge,index)=>{const row=document.createElement('div');row.className='cable-row';row.style.setProperty('--cable-color',color(edge.from));const text=document.createElement('span');text.textContent=`${label(edge.from)} → ${label(edge.to)}`;const remove=document.createElement('button');remove.textContent='UNPLUG';remove.setAttribute('aria-label',`Unplug ${label(edge.from)} to ${label(edge.to)}`);remove.addEventListener('click',()=>{this.onBeforeChange();this.state.connections.splice(index,1);this.changed();});row.append(text,remove);this.list.append(row);});
      requestAnimationFrame(()=>this.draw());
    }
    draw(pointer){
      if(document.getElementById('labPanel').getAttribute('aria-hidden')==='true')return;
      const rect=this.board.getBoundingClientRect(),w=this.board.clientWidth,h=this.board.scrollHeight;if(!w||!h)return;
      this.svg.setAttribute('viewBox',`0 0 ${w} ${h}`);this.svg.style.height=h+'px';this.svg.replaceChildren();
      const point=(id,kind)=>{const jack=this.board.querySelector(`[data-module="${id}"][data-kind="${kind}"] .jack-ring`);if(!jack)return null;const r=jack.getBoundingClientRect();return {x:r.left+r.width/2-rect.left,y:r.top+r.height/2-rect.top};};
      const path=(a,b,stroke,preview=false)=>{if(!a||!b)return;const d=`M ${a.x} ${a.y} C ${a.x} ${a.y+75}, ${b.x} ${b.y+75}, ${b.x} ${b.y}`;
        for(const [width,color]of [[7,'#03050bdd'],[4,stroke],[1,'#ffffff55']]){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',width);if(preview)p.setAttribute('stroke-dasharray','5 5');this.svg.append(p);}};
      for(const edge of this.state.connections)path(point(edge.from,'output'),point(edge.to,'input'),color(edge.from));
      if(this.pending&&pointer)path(point(this.pending,'output'),{x:pointer.x-rect.left,y:pointer.y-rect.top},color(this.pending),true);
    }
    tick(){
      if(!this.engine||document.getElementById('labPanel').getAttribute('aria-hidden')==='true')return;
      const peak=this.engine.level(),db=20*Math.log10(Math.max(peak,1e-5));
      document.getElementById('labMeterFill').style.width=`${Math.max(0,Math.min(100,(db+60)/60*100))}%`;
      document.getElementById('labMeterValue').textContent=db<=-60?'−∞ dB':`${Math.round(db)} dB`;
    }
  }
  window.GhostLab=GhostLab;
})();
