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
const long=process(unit({bars:4,blocks:[{...full('triple',4),rad:{gate:100,punch:0}}]}),8*sr,i=>i<2*sr?.25:0);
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

// Old projects get useful defaults. Invalid values cannot reach the filters.
const legacy=H.clean({blocks:[full('pipe')],mix:1});
assert.equal(legacy.protect,true);
assert.equal(legacy.rad.pipe.to,4);
assert.equal(legacy.blocks[0].rad,undefined);
const customRad=H.clean({blocks:[{...full('pipe'),rad:{to:50,from:-1,pitch:NaN}}],protect:false,rad:{pipe:{from:2},gravel:{bits:0}}});
assert.equal(customRad.rad.gravel.bits,2);
assert.equal(customRad.rad.pipe.from,2);
assert.equal(customRad.blocks[0].rad.from,0);
assert.equal(customRad.blocks[0].rad.pitch,legacy.rad.pipe.pitch);
assert.equal(customRad.blocks[0].rad.to,4);
assert.deepEqual(H.clean(JSON.parse(JSON.stringify(customRad))),customRad);

const sine=(hz,i)=>Math.sin(2*Math.PI*hz*i/sr);
const signal=i=>.11*sine(44,i)+.065*sine(213,i)+.04*sine(1300,i);
const changes={rollers:{shape:3},whoops:{ring:90},wipe:{seed:12},skid:{stop:30},wash:{width:20},triple:{direction:1},table:{gain:0},
 pipe:{from:2,to:1},launch:{move:4},drop:{range:24},gravel:{rate:800},berm:{feedback:0},echo:{time:0},gap:{down:100}};
for(const kind of Object.keys(H.inventory)){
  const piece=full(kind,4);
  const defaults=process(unit({blocks:[piece]}),sr,signal);
  const opts=changes[kind];
  const local=process(unit({blocks:[{...piece,rad:opts}]}),sr,signal);
  assert(defaults.some((v,i)=>Math.abs(v-local[i])>.001),kind+' RAD must change audio');
  const global=process(unit({blocks:[piece],rad:{[kind]:opts}}),sr,signal);
  assert.deepEqual(global,local,kind+' default should match the same local settings');
  const silence=process(unit({blocks:[piece]}),1024,()=>0);
  assert(silence.every(v=>v===0),kind+' must not generate sound from silence');
}
console.log('RAD defaults, overrides, reload, safety and distinct sound controls passed');

// Measure the fundamental independently of its distortion harmonics.
function amplitude(a,hz){
  const start=a.length/2;
  let re=0,im=0;
  for(let i=start;i<a.length;i++){
    re+=a[i]*Math.cos(2*Math.PI*hz*i/sr);
    im+=a[i]*sine(hz,i);
  }
  return 2*Math.hypot(re,im)/(a.length-start);
}
const sub=i=>.1*sine(40,i),voice=[full('pipe')];
const protectedBass=amplitude(process(unit({blocks:voice}),sr,sub),40);
const unprotectedBass=amplitude(process(unit({blocks:voice,protect:false}),sr,sub),40);
assert(Math.abs(protectedBass-.1)<.01&&protectedBass>unprotectedBass*2);
const stacked=[{...full('whoops'),height:.5},{...full('pipe',1,1),height:.5}];
assert(Math.abs(amplitude(process(unit({blocks:stacked,mix:.5}),sr,sub),40)-.1)<.01);
const gated=process(unit({blocks:[full('pipe'),full('wash',1,1)]}),sr*2,signal);
assert.equal(gated[sr*1.5],0);
const crusher=process(unit({blocks:[full('gravel')],protect:false,rad:{gravel:{bits:3,rate:1000}}}),sr,signal);
assert(crusher.slice(sr/2).every((v,i)=>!(i%16)||v===crusher[sr/2+i-1]));
// A single-sideband shift should move a sine up or down, with a weak mirror.
for(const sign of [1,-1]){
  const d=new HellDSP(sr),z=new Float64Array(17);
  const shifted=Float32Array.from({length:sr},(_,i)=>d.sideband(z,sine(800,i),i&1,Math.cos(2*Math.PI*100*i/sr),sign*sine(100,i)));
  assert(amplitude(shifted,800+sign*100)>.95);
  assert(amplitude(shifted,800-sign*100)<.02);
}
console.log('Protected sub, two-rider blend, rhythmic cuts, bit crusher and frequency shifter passed');

// A course that follows the pattern is as long as the pattern, starts with it, and never goes round early.
{
 const gap=H.block(0,0,.25,'gap',1,1),one=H.clean({blocks:[gap],bars:1,race:-1});
 const p=structuredClone(one);
 assert.equal(H.fitPattern(p,4),true);
 assert.equal(p.bars,0);assert.equal(p.span,4);assert.equal(p.blocks.length,4);   // laid out, sounding the same
 const fixed=H.clean({blocks:[gap],bars:1,fixed:true});
 assert.equal(H.fitPattern(fixed,4),false);assert.equal(fixed.bars,1);
 const own=H.clean({...H.clean(),blocks:[gap],bars:0,span:2,race:-1});                                // two bars of track, four of pattern
 const mk=bars=>{const d=new HellDSP(sr);d.set({course:own});d.clock({t:0,pos:9,at:0,bpm:120,bars,first:true});return process(d,sr*8,()=>1)};
 const long=mk(4);
 assert(Math.abs(long[sr*.5])<1e-6&&long[sr*2]===1&&long[sr*4.5]===1);           // silent once, then empty track
 assert(Math.abs(mk(1)[sr*2.5])<1e-6);                                          // a one-bar pattern starts it again
 assert.equal(H.fitPattern(own,4),true);assert.equal(own.span,4);assert.equal(own.blocks.length,1);assert.equal(own.blocks[0].width,.125);
}
// Quiet and loud sounds get the same amount of effect, and a wub really closes.
{
 const bass=g=>i=>{let v=0;for(let k=1;k<40;k++)v+=Math.sin(2*Math.PI*55*k*i/sr)/k;return v*g};
 const rms=(a,from,to)=>Math.sqrt(a.slice(from*sr,to*sr).reduce((s,v)=>s+v*v,0)/((to-from)*sr));
 for(const g of [.03,.3]){
  const a=process(unit({bars:1,blocks:[full('rollers',1)]}),sr*2,bass(g));
  assert(rms(a,.9,1.1)>rms(a,1.9,1.98)*3,'wub must open and close at level '+g);
 }
 for(const kind of Object.keys(H.inventory))for(const rad of [{},...Object.values(H.flavors[kind]||{})]){
  const out=process(unit({bars:1,blocks:[{...full(kind,7),rad:H.dialSettings(kind,rad)}]}),sr*2,bass(.4));
  const top=out.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  assert(top>.02&&top<1.2,kind+' level '+top);
 }
 for(const [kind,set] of Object.entries(H.flavors))for(const [name,rad] of Object.entries(set))for(const k of Object.keys(rad))
  assert(k in H.controls[kind]&&H.dialSettings(kind,rad)[k]===rad[k],kind+' '+name+' '+k);
}
console.log('Pattern length, quiet and loud sounds, and every ready-made sound passed');
