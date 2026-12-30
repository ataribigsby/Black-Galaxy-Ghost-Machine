// Use deterministic stereo readings and a fake save target. No audio hardware or files needed.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const nodes={},$=id=>nodes[id]??={},source=(left,right)=>({connect(split){split.levels=[left,right];}});
let now=0,report;
const env={
  $,window:{},performance:{now:()=>now},Blob,ctx:null,master:{...source(1.25,.25),gain:{value:1}},
  lab:{getState:()=>({bypass:false})},strips:new Map(),channelIds:()=>[],view:'home',playing:false,
  starting:false,sourceMode:'pattern',mode:'pattern',bpm:110,loop:true,selectedId:'test',displayedBar:0,
  displayedStep:1,songCue:0,loopBars:0,voices:new Set(),activeLoop:0,loopHeard:-1,mixer:{loopLevel:.9},
  settings:{},instruments:[],patterns:[],song:[],kit:[],loopNode:null,capture:null,tapeOut:'direct',
  reel:null,Crate:{diagnostics:()=>({})},loopKit:[],loopVoices:[],loopChannels:[],loopNotes:s=>({name:s.name}),
  saveStudioFile:async(name,format,makeBlob)=>{
    assert.match(name,/^Studio-79-debug-.*\.json$/);assert.equal(format,'json');
    report=JSON.parse(await makeBlob().text());return name;
  }
};
vm.runInNewContext(fs.readFileSync(require.resolve('../parts/audio-debug.js'),'utf8'),env);
(async()=>{
  const save=$('debugExport').onclick,tick=env.window.StudioAudioDebug.tick;
  tick();await save();assert.equal(report.audio.state,'not started');
  env.ctx={state:'running',currentTime:2,createChannelSplitter:()=>({connect(a,i){a.level=this.levels[i];}}),
    createAnalyser:()=>({getFloatTimeDomainData(array){array.fill(this.level);}})};
  const param={value:0};
  env.lab.engine={ready:true,gate:source(2,1),units:new Map(),limiter:{...source(.7,.5),
    reduction:-6,threshold:param,knee:param,ratio:param,attack:param,release:param}};
  for(let i=0;i<2;i++){
    env.loopVoices.push({rate:1});env.loopKit.push({name:'loop'+i,bytes:'private bytes'});
    env.loopChannels.push({pan:source(.7,.5),gain:{gain:{value:.8}}});
  }
  now=100;tick();await save();
  assert.equal(report.meterError,null);assert.deepEqual(report.recent[0].activeLoopSlots,[1,2]);
  assert.equal(report.recent[0].strongestLimiterReductionDb,-6);
  assert.deepEqual(report.recent[0].levels.output.map(c=>c.windowsAtFullScale),[1,0]);
  assert.ok(!JSON.stringify(report).includes('private bytes'));
  now+=13000;await save();assert.equal(report.recent.length,0);
  console.log('Audio report, stereo overload, limiter, active loops, byte exclusion and expiration passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
