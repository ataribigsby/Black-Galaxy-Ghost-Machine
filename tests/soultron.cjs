'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(__dirname+'/../parts/orbit-'+n+'.js','utf8');
const {makeOrbit,orbKnobs,orbSounds,orbDefaults,orbHeard}=Function(read('sounds')+'\n'+read('dsp')+'\nreturn {makeOrbit,orbKnobs,orbSounds,orbDefaults,orbHeard}')();
const rate=44100,Engine=makeOrbit(rate);
function render(s,notes,seconds){
  const o=new Engine();o.set(s);
  notes.forEach((note,i)=>o.note(note,0,.72,100,i+1));
  const left=new Float32Array(128),right=new Float32Array(128);
  let power=0,peak=0;
  for(let n=0;n<rate*seconds;n+=128){
    o.run(left,right,n/rate);
    for(const a of [left,right])for(const x of a){power+=x*x;peak=Math.max(peak,Math.abs(x));}
  }
  return [10*Math.log10(power/(2*rate*seconds)),peak];
}
for(const [name,group,settings] of orbSounds){
  const s={...orbDefaults,...settings};
  for(const [id,,lo,hi] of orbKnobs)assert(s[id]>=lo&&s[id]<=hi,name+' '+id);
  const note=group==='Bass'?48:60;
  const [db,peak]=render(s,[note],1);
  const [chord,max]=render(orbHeard({...s,thrust:1}),[note,note+4,note+7],1);
  console.log(name,db.toFixed(1),peak.toFixed(2),chord.toFixed(1),max.toFixed(2));
  assert(Number.isFinite(db)&&Number.isFinite(chord)&&peak<1&&max<1,name);
}
const engine=new Engine(),out=()=>new Float32Array(128);
for(const mode of [0,1,2]){
  engine.set({...orbDefaults,play:mode});
  engine.note(60,0,1,90,1);engine.note(64,0,1,100,2);
  engine.run(out(),out(),0);
  if(mode){
    engine.cancel(2);
    assert.equal(engine.v[0].id,1);assert.equal(engine.v[0].target,60);
  }
  engine.set({...orbDefaults,play:mode?0:1});
  assert(!engine.v.some(v=>v.gate));assert(!engine.held.length);
}
