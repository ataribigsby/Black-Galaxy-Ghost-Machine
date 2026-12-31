// Test the same DSP class the Lab runs in AudioWorklet, using synthetic signals.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const win={GhostLabModel:{clone:structuredClone},GhostModules:{register(){}}};
const env=vm.createContext({window:win});
for(const name of ['hell-track','hell-dsp','hell-focus']){
  vm.runInContext(fs.readFileSync(require.resolve('../parts/'+name+'.js'),'utf8'),env);
}
const {HellDSP,HellTrack:H,HellFocus:F}=win,sr=16000;
const unit=opts=>{
  const d=new HellDSP(sr);
  d.set({course:H.clean({...H.clean(),...opts})});
  d.clock({t:0,pos:0,bpm:120,bars:4,first:true});
  return d;
};
function process(d,len,signal){
  const src=Float32Array.from({length:len},(_,i)=>signal(i));
  const a=new Float32Array(len),b=new Float32Array(len);
  for(let i=0;i<len;i+=128){
    d.now=i/sr;
    d.process([src.subarray(i,i+128)],[a.subarray(i,i+128),b.subarray(i,i+128)]);
  }
  assert(a.every(Number.isFinite)&&b.every(Number.isFinite));
  return a;
}
const full=(kind,n=1,lane=0)=>H.block(lane,0,1,kind,n,1,.5);
const steady=i=>.15+.1*Math.sin(i*.052);
for(const kind of Object.keys(H.inventory)){
  const a=process(unit({blocks:[full(kind,3)]}),sr*2,steady);
  assert(a.some((v,i)=>Math.abs(v-steady(i))>.004),kind);
}
for(const {blocks} of H.races)process(unit({blocks}),sr*2,steady);
for(const opts of [{blocks:[]},{enabled:false},{mix:0}]){
  assert(process(unit(opts),sr,steady).every((v,i)=>v===Math.fround(steady(i))));
}
const wet=process(unit({blocks:[full('rollers'),full('gap',1,1)]}),sr,steady);
assert(Math.abs(wet[sr-1])<1e-6);
const long=process(unit({bars:4,blocks:[full('triple',4)]}),8*sr,i=>i<2*sr?.25:0);
assert.equal(long[7*sr],.25);
for(const restart of [true,false]){
  const d=unit({restart,bars:0});
  d.clock({t:1,note:true});d.locate(2);assert.equal(d.report().bars,4);
  assert.equal(d.report().pos,restart?.125:.25);
  d.clock({stop:true});assert.equal(d.events.length,0);
}
assert.throws(()=>H.clean({blocks:[{...full('wash'),width:0}]}));
assert.throws(()=>H.clean({blocks:[full('typo')]}));
const one=[{from:'loops',to:'helltrack'}];
assert.equal(F.available(one,'helltrack'),'loops');
assert.equal(F.available([...one,{from:'drums',to:'helltrack'}],'helltrack'),'');
console.log('Hell Track presets, obstacles, timing, focus rules, silent gaps and bypass passed');

// Moving the cabinet must preserve the old instrument's other effects.
win.GhostModules.types={helltrack:{name:'Hell Track'},drive:{name:'Drive'}};
vm.runInContext(fs.readFileSync(require.resolve('../parts/effects-model.js'),'utf8'),env);
const labModel=win.GhostLabModel;
const original={modules:['helltrack','drive'].map(type=>({type,id:type})),connections:[
  {from:'synth:1',to:'drive'},{from:'drive',to:'master'},{from:'drums',to:'master'},
  {from:'loops',to:'master'},{from:'master',to:'output'}
]};
const routed=labModel.selectFeed(original,'helltrack','synth:1');
assert.equal(labModel.selectFeed(routed,'helltrack','synth:1'),routed);
for(const target of ['drums','loops','master']){
  const {connections}=labModel.selectFeed(routed,'helltrack',target);
  assert.deepEqual(Array.from(labModel.trace(connections,'synth:1')),['drive']);
  assert.deepEqual(Array.from(labModel.trace(connections,target)),['helltrack']);
}
assert.deepEqual(Array.from(labModel.trace(routed.connections,'synth:1')),['helltrack','drive']);
console.log('Hell Track single feed and previous routing passed');

// Full-height gap on a constant signal reveals exactly the dry fraction.
const envTest={attack:25,decay:25,sustain:40,release:25};
for(const lane of [0,1]){
 const a=process(unit({blocks:[full('gap',1,lane)],env:envTest}),sr*2,()=>1);
 for(const [t,expected] of [[.125,.5],[.25,0],[.375,.3],[.625,.6],[.875,.8]]){
  assert(Math.abs(a[t*sr*2]-expected)<.001);
 }
}
const custom={...full('gap'),env:{sustain:25}};
const overridden=process(unit({blocks:[custom],env:envTest}),sr*2,()=>1);
assert(Math.abs(overridden[sr]-.75)<.001);
assert.equal(H.clean({blocks:[]}).env.sustain,100);
const limited=H.envelope({attack:60,decay:50,release:60},'decay');
assert.equal(limited.attack+limited.decay+limited.release,100);
assert.equal(limited.decay,50);
console.log('Envelope stages, lane depth, defaults and obstacle override passed');
