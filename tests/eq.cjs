// Spectral EQ: what is kept from a saved project, and which bands count as in use.
'use strict';
const assert=require('node:assert/strict'),read=f=>require('node:fs').readFileSync(__dirname+'/../parts/'+f+'.js','utf8');
const {readEq,readEqs,eqBent,eqFlat,eqGain}=Function('M','ctx',read('eq')+';return {readEq,readEqs,eqBent,eqFlat,eqGain}')({drumNames:['Kick','Snare']},null);
const bent=()=>{const e=eqFlat();e.bands[2]=[400,6,1];return e;};
assert.equal(eqBent(eqFlat()),false);assert.equal(eqBent(bent()),true);
assert.equal(readEq(undefined),undefined);assert.equal(readEq(eqFlat()),undefined);assert.deepEqual(readEq(bent()),bent());
for(const bad of [{bands:[]},{bands:Array(6).fill([1,0,1])},{bands:bent().bands.map((b,i)=>i===2?[400,99,1]:b)},{bands:bent().bands.map(()=>[NaN,0,1])},'x'])assert.equal(readEq(bad),undefined);
assert.deepEqual(Object.keys(readEqs({'synth:a':bent(),'synth:gone':bent(),'drum:1':bent(),'drum:9':bent(),drums:eqFlat()},[{id:'a'}])),['synth:a','drum:1']);
assert.deepEqual(readEqs(undefined,[{id:'a'}]),{});
assert.ok(Math.abs(eqGain(bent(),400,48000)-6)<.01);assert.equal(eqGain(eqFlat(),1000,48000),0);
const cut=eqFlat();cut.bands[0]=[100,0,1];assert.ok(Math.abs(eqGain(cut,100,48000)+3.01)<.02);assert.ok(eqGain(cut,25,48000)<-23);
console.log('Spectral EQ passed');
