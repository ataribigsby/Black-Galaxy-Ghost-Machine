const test=require('node:test');
const assert=require('node:assert/strict');
const Lab=require('../dist/lab-model.js');
const DSP=require('../dist/dsp.js');
const Model=require('../dist/model.js');
const params=id=>Lab.defaults().modules[id];
function render(id,p,input,rate=8000){const dsp=new DSP(id,rate);dsp.set(p);const output=[new Float32Array(input[0].length),new Float32Array(input[0].length)];for(let i=0;i<input[0].length;i+=128)dsp.process(input.map(x=>x.subarray(i,i+128)),output.map(x=>x.subarray(i,i+128)));return output;}
const signal=n=>[Float32Array.from({length:n},(_,i)=>.3*Math.sin(i*.087)+.1*Math.sin(i*.317)),Float32Array.from({length:n},(_,i)=>.2*Math.cos(i*.053))];
const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
test('cables support parallel returns and replace occupied effect inputs',()=>{
  let edges=Lab.connect([], 'source','drive');edges=Lab.connect(edges,'drive','output');edges=Lab.connect(edges,'source','output');
  assert.equal(Lab.route(edges),true);assert.equal(edges.length,3);
  edges=Lab.connect(edges,'source','tape');edges=Lab.connect(edges,'tape','drive');assert.equal(edges.filter(e=>e.to==='drive').length,1);assert.equal(edges.find(e=>e.to==='drive').from,'tape');
});
test('feedback loops, duplicates, bad directions, and self-patches are rejected',()=>{
  const chain=[{from:'source',to:'drive'},{from:'drive',to:'tape'},{from:'tape',to:'output'}];
  assert.throws(()=>Lab.connect(chain,'tape','drive'),/feedback loop/);
  for(const edges of [[{from:'output',to:'drive'}],[{from:'source',to:'source'}],[{from:'drive',to:'drive'}],[{from:'source',to:'output'},{from:'source',to:'output'}]])assert.throws(()=>Lab.validateConnections(edges));
  assert.equal(Lab.route([{from:'source',to:'drive'}]),false);
});
test('old projects receive a transparent Lab and new projects save cables and parameters',()=>{
  const old={version:2,patterns:[{id:'a',name:'A',octave:3,grid:Model.emptyGrid()}],selectedId:'a',song:['a'],mode:'song',loop:true,bpm:120,wave:'sine',settings:{volume:.5}};
  const p=Model.normalize(old,[['volume','Volume',0,1]]);assert.equal(p.version,3);assert.equal(p.sourceMode,'song');assert.deepEqual(p.lab.connections,[{from:'source',to:'output'}]);
  p.mode='lab';p.lab.connections=[{from:'source',to:'glitch'},{from:'glitch',to:'output'}];p.lab.modules.glitch.reverse=1;
  assert.deepEqual(Model.normalize(JSON.parse(JSON.stringify(p)),[['volume','Volume',0,1]]),p);
  p.lab.modules.tape.feedback=1;assert.throws(()=>Model.normalize(p,[['volume','Volume',0,1]]));
});
test('bitcrusher quantizes, holds samples, preserves stereo, and bypasses at zero mix',()=>{
  const x=signal(8000),p={...params('crusher'),bits:3,rate:2000,mix:1},y=render('crusher',p,x);
  assert.ok(difference(x[0],y[0])>.02);assert.ok(difference(y[0],y[1])>.01);
  for(const v of y[0])assert.ok(Math.abs(v*4-Math.round(v*4))<1e-6);
  assert.deepEqual(render('crusher',{...p,mix:0},x),x);
});
test('lo-fi modifies the signal without generating noise from silence',()=>{
  const x=signal(16000),y=render('lofi',{...params('lofi'),mix:1},x);
  assert.ok(difference(x[0],y[0])>.02);assert.ok(y[0].every(Number.isFinite));
  const silence=[new Float32Array(8000),new Float32Array(8000)];assert.deepEqual(render('lofi',params('lofi'),silence),silence);
});
test('glitch captures and repeats real past slices, supports reverse, and respects chance zero',()=>{
  const x=signal(4000),p={slice:40,repeats:4,chance:1,reverse:0,mix:1},y=render('glitch',p,x),reversed=render('glitch',{...p,reverse:1},x);
  // First 1280 samples warm up; the following four 320-sample slices repeat exactly.
  assert.ok(difference(y[0].slice(1280,1600),y[0].slice(1600,1920))<1e-7);
  assert.ok(difference(y[0],reversed[0])>.01);assert.ok(difference(x[0],y[0])>.02);
  assert.deepEqual(render('glitch',{...p,chance:0},x),x);
  assert.deepEqual(render('glitch',{...p,mix:0},x),x);
});
test('DSP reset clears captured audio and sample holds',()=>{
  for(const id of ['crusher','lofi','glitch']){const dsp=new DSP(id,8000);dsp.set({...params(id),mix:1,chance:1});const x=signal(4000),y=[new Float32Array(4000),new Float32Array(4000)];dsp.process(x,y);dsp.reset();const zero=[new Float32Array(4000),new Float32Array(4000)];dsp.process(zero,y);assert.ok(y.every(channel=>channel.every(v=>v===0)));}
});
