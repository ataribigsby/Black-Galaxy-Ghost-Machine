const assert=require('node:assert/strict');
global.window=global;require('../parts/blood-dsp.js');
function run(opts={},frequency=1000,scale=.25,sr=48000){
 const dsp=new BloodDSP(sr),left=new Float32Array(128),right=new Float32Array(128),out=[left.slice(),right.slice()];
 dsp.set({compress:0,tape:0,output:0,protect:true,slow:true,match:false,...opts});
 let input=0,processed=0;
 for(let n=0;n<sr*4;n+=128){
  for(let j=0;j<128;j++){left[j]=Math.sin((n+j)*frequency*Math.PI*2/sr)*scale;right[j]=left[j]*.5;}
  dsp.process([left,right],out);
  if(n>sr*3)for(let j=0;j<128;j++){
   assert(Number.isFinite(out[0][j])&&Number.isFinite(out[1][j]));
   if(!opts.tape)assert.equal(out[1][j],out[0][j]*.5);
   input+=left[j]**2;processed+=out[0][j]**2;
  }
 }
 return {...dsp.report(),change:10*Math.log10(processed/input)};
}
assert.equal(run().change,0);
const gr=[0,2,4,6,8,10].map(compress=>run({compress}).gr);
console.log('Reduction at each setting',gr);assert(gr.every((x,i)=>!i||x>gr[i-1]));
assert(run({compress:6},45).gr<run({compress:6,protect:false},45).gr);
assert(Math.abs(run({compress:6,tape:4,match:true}).change)<1);
for(const sr of [44100,48000,96000]){
 const hot=run({tape:10},800,.8,sr);assert(hot.change< -3&&hot.gr===0&&hot.glow>.1);
}
console.log('Stereo linking, bass protection, match and tape passed');
for(const sr of [44100,48000,96000]){
 const hot=run({chow:true,tape:10},800,.8,sr);
 assert(hot.change< -3&&hot.gr===0&&hot.glow>.1);
}
assert.equal(run({chow:true}).change,0);
assert(Math.abs(run({chow:true,compress:4,tape:3,match:true}).change)<1);
const dsp=new BloodDSP(48000),silence=new Float32Array(4096),out=[silence.slice(),silence.slice()];
dsp.set({chow:true,tape:10,compress:0,slow:true,protect:true,match:false,output:0});
dsp.process([silence.map((_,i)=>i%2?8:-8),silence],out);
assert(out[1].every(x=>Math.abs(x)<1e-8)&&out[0].every(Number.isFinite));
dsp.process([silence],out);
assert(Math.abs(out[0].at(-1))<1e-6);
console.log('CHOW drive, clean path, match, isolation and silence passed');
// Verify the playback table against direct integration across the audio band.
dsp.initChow();
for(const hz of [50,1000,8000,16000]){
  const fast={index:64,m:0},exact={field:0,m:dsp.rest};
  let error=0,power=0;
  for(let i=0;i<4800;i++){
    const field=2*Math.sin(2*Math.PI*i*hz/48000);
    const ref=dsp.cycle(exact,field)-dsp.zero;
    error+=(dsp.magnetic(fast,field)-ref)**2;power+=ref**2;
  }
  assert(error/power<1e-6);
}
