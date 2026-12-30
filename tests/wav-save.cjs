// Exercise the reel export with a simulated picker and real WAV encoding.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const controls={},$=id=>controls[id]??={},downloads=[],messages=[];
const buffer={sampleRate:8000,duration:1,getChannelData:()=>new Float32Array(8000)};
const reel={name:'Take.aif',buffer,a:.25,b:.75,match:true,speed:1};
const env=vm.createContext({$,window:{},Blob,reel,bpm:120,bootingKit:false,loopsBooting:false,kitBusy:false,loopBusy:false,capture:false,deckBusy:false,
  tapeSpeed:r=>r.speed,bareName:name=>name.split('.')[0],status:m=>messages.push(m)});
vm.runInContext(fs.readFileSync(require.resolve('../parts/project.js'),'utf8'),env);
env.download=(blob,name)=>downloads.push(name);
const save=$('wav').onclick;
(async()=>{
  let opts,bytes,bakes=0;
  env.bakeTape=async()=>{bakes++;return {...buffer,duration:.25};};
  env.window.showSaveFilePicker=async o=>{
    opts=o;
    return {name:'Custom.wav',createWritable:async()=>({
      async write(blob){assert.equal(blob.type,'audio/wav');bytes=Buffer.from(await blob.arrayBuffer());},
      async close(){}
    })};
  };
  await save();
  assert.equal(opts.suggestedName,'Take 120bpm.wav');
  assert.equal(opts.types[0].accept['audio/wav'][0],'.wav');
  assert.equal(bytes.toString('ascii',8,12),'WAVE');
  assert.equal(bytes.length,44+4000*4);
  assert.equal(messages.at(-1),'Saved Custom.wav.');
  reel.speed=2;
  await save();assert.equal(bytes.length,44+2000*4);
  env.window.showSaveFilePicker=async()=>{throw new DOMException('Cancelled','AbortError');};
  await save();assert.equal(bakes,1);assert.equal(downloads.length,0);
  assert.equal($('wav').disabled,false);
  delete env.window.showSaveFilePicker;
  const dialog=$('projectDialog'),input=$('projectName');
  input.select=()=>{};dialog.showModal=()=>{};dialog.addEventListener=(_,fn)=>dialog.done=fn;
  const fallback=save();
  assert.equal($('projectHeading').textContent,'Save WAV as');
  assert.equal(input.value,'Take 120bpm');
  input.value='New name.WAV';dialog.returnValue='download';dialog.done();await fallback;
  assert.deepEqual(downloads,['New name.wav']);
  const project=$('save').onclick();
  assert.equal($('projectHeading').textContent,'Save project as');
  assert.equal(input.value,'studio-79-project');
  dialog.returnValue='cancel';dialog.done();await project;
  console.log('WAV picker, trim, speed, cancellation, fallback and project dialog passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
