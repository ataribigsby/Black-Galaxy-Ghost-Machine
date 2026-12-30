// Synthetic stereo blocks at different positions on a single long-running audio clock.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(require.resolve('../parts/'+n+'.js'),'utf8');
const tv=read('tv'),box=read('boombox');
class BufferStub{
  constructor({length}){this.data=[new Float32Array(length),new Float32Array(length)];}
  getChannelData(i){return this.data[i];}
}
const splice=Function('AudioBuffer',box.slice(box.indexOf('  function splice(chunks'),box.indexOf('  /* ---------- hits:'))+';return splice')(BufferStub);
const take=Function('chunks','sound','pairs','a','b','box','stalled=false',tv.slice(tv.indexOf('    pairs.sort('),tv.indexOf('    if(peak<2e-4)'))+'return {out,peak};');
for(const sampleRate of [44100,48000]){
  for(const start of [0,60,7200]){
    const base=start*sampleRate;
    const chunks=Array.from({length:40},(_,i)=>({end:base+4096*(i+1),l:new Float32Array(4096),r:new Float32Array(4096)}));
    const hit=Math.round(1.25*sampleRate);
    chunks[hit>>12].l[hit%4096]=.5;chunks[hit>>12].r[hit%4096]=-.25;
    const {out,peak}=take(chunks,{sampleRate},[start-10],11,12,{splice});
    assert.equal(peak,.5);assert.equal(out.data[0].length,Math.round(1.4*sampleRate));
    assert.equal(out.data[0][Math.round(.45*sampleRate)],.5);
    assert.equal(out.data[1][Math.round(.45*sampleRate)],-.25);
  }
}
assert.throws(()=>take([],{sampleRate:44100},[1],0,1,{splice}),/Nothing reached/);
console.log('Repeated TV takes, stereo timing, padding and empty input passed');
