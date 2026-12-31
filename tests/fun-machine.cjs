'use strict';
// Plays every factory sound of the Fun Machine, softly, hard and as a big chord, and checks that it is
// about as loud as the others, never clips, goes silent afterwards, and that each knob does something.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=n=>__dirname+'/../parts/'+n+'.js';
const source=fs.readFileSync(path('fun-machine'),'utf8').split('const funLoads=')[0].replace("'use strict';",'');
const {makeFun,funKnobs,funSounds,funDefaults,funHeard,FUN_BANKS}=Function('defaults','percent',fs.readFileSync(path('fun-machine-dsp'),'utf8')+source+';return {makeFun,funKnobs,funSounds,funDefaults,funHeard,FUN_BANKS}')({},v=>v);
const rate=48000,Fun=makeFun(rate);
function render(settings,notes,seconds,{vel=100,gate=.72}={}){
  const o=new Fun();o.bpm=110;o.set(funHeard({...funDefaults,...settings}));notes.forEach((n,i)=>o.note(n,0,gate,vel,i+1));
  const all=new Float32Array(Math.ceil(seconds*rate/128)*128),L=new Float32Array(128),R=new Float32Array(128);let power=0,peak=0;
  for(let n=0;n<all.length;n+=128){o.run(L,R,n/rate);for(let i=0;i<128;i++){assert(Number.isFinite(L[i])&&Number.isFinite(R[i]));power+=(L[i]**2+R[i]**2)/2;peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));all[n+i]=L[i]*.7+R[i]*.3;}}
  return {db:10*Math.log10(power/all.length+1e-12),peak,all,o};
}
module.exports={render,funSounds,funKnobs,funDefaults,rate};
if(require.main===module){
  assert.equal(FUN_BANKS.reduce((n,b)=>n+b[1],0),funSounds.length);
  for(const [name,,s] of funSounds){
    for(const id in s)if(id.startsWith('fm')){const k=funKnobs.find(k=>k[0]===id);assert(k&&s[id]>=k[2]&&s[id]<=k[3],name+' '+id);}
    const one=render(s,[60],1),low=render(s,[36],1),soft=render(s,[60],1,{vel:40}),chord=render(s,[48,60,64,67,71],1,{vel:127});
    console.log(name.padEnd(24),...[one.db,low.db,soft.db,chord.db].map(v=>v.toFixed(1).padStart(6)),chord.peak.toFixed(2));
    assert(one.db>-27&&one.db<-13,name+' level');assert(chord.peak<.97,name+' peak');
  }
  const long=render({fmSustain:1,fmYears:1,fmFlutes:.5},[60],14,{gate:.5});
  assert(long.all.slice(-4800).every(v=>v===0),'goes silent');
  // each knob from one end to the other must change the sound
  const base={fmVibrato:1,fmTremolo:1,fmRepeat:1,fmDrive:.2,fmFlutes:.2};
  for(const [id,,lo,hi] of funKnobs){
    const b=id==='fmLate'?{fmVibrato:1}:id==='fmFast'?{fmRotor:1}:base,from=render({...b,[id]:lo},[52,60],1.2),to=render({...b,[id]:hi},[52,60],1.2);let d=0;for(let i=0;i<from.all.length;i++)d+=(from.all[i]-to.all[i])**2;
    const change=10*Math.log10(d/from.all.length+1e-12);console.log('  '+id.padEnd(12),change.toFixed(1),(to.db-from.db).toFixed(1));assert(change>-48,id+' does nothing');
  }
  const t=process.hrtime.bigint(),n=render({fmYears:.8,fmRotor:1,fmFlutes:.5,fmChord:4,fmSustain:1},[36,48,55,60,64],4,{gate:3});console.log('busiest: '+(Number(process.hrtime.bigint()-t)/4e7).toFixed(1)+'% of one processor');
}
