// Run the Save handler with simulated file pickers. Never write to a user's disk.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const controls={},$=id=>controls[id]??={};
const messages=[],downloads=[],calls=[];
const env=vm.createContext({
  $,window:{},Blob,btoa,kitBusy:false,loopBusy:false,bootingKit:false,loopsBooting:false,capture:false,deckBusy:false,
  status:m=>messages.push(m),kitRef:{name:'Test kit'},kit:[{name:'Kick',bytes:Uint8Array.of(1)}],
  loopKit:[{name:'Keys',bytes:Uint8Array.of(2)}],loopNotes:s=>({name:s.name}),
  reel:{},reelNotes:()=>({name:'Take'})
});
vm.runInContext(fs.readFileSync(require.resolve('../parts/project.js'),'utf8'),env);
env.snapshot=()=>({version:7});env.waveFile=()=>Uint8Array.of(3);
env.download=(blob,name)=>downloads.push(name);
const save=$('save').onclick;
(async()=>{
  let data;
  env.window.showSaveFilePicker=async opts=>{
    calls.push(opts);
    return {name:'My tune.json',createWritable:async()=>({
      async write(blob){data=JSON.parse(await blob.text());},
      async close(){assert.equal(messages.length,0);}
    })};
  };
  await save();
  assert.equal(data.samples[0].audio,'AQ==');assert.equal(data.loops[0].audio,'Ag==');assert.equal(data.tape.wav,'Aw==');
  assert.equal(messages.at(-1),'Saved My tune.json.');
  env.window.showSaveFilePicker=async opts=>{calls.push(opts);throw new DOMException('Cancelled','AbortError');};
  await save();assert.equal(calls.at(-1).suggestedName,'My tune.json');
  assert.equal(messages.length,1);assert.equal(downloads.length,0);assert.equal($('save').disabled,false);
  let aborted=false;
  env.window.showSaveFilePicker=async()=>({createWritable:async()=>({
    write(){throw Error('Disk full');},abort(){aborted=true;}
  })});
  await save();assert.ok(aborted);assert.match(messages.at(-1),/Could not save project. Disk full/);
  delete env.window.showSaveFilePicker;
  const dialog=$('projectDialog'),input=$('projectName');
  input.select=()=>{};dialog.showModal=()=>{};dialog.addEventListener=(_,fn)=>dialog.done=fn;
  const cancel=save();dialog.returnValue='cancel';dialog.done();await cancel;
  assert.equal(downloads.length,0);
  const fallback=save();assert.equal(input.value,'My tune');
  input.value='Mix two.json';dialog.returnValue='download';dialog.done();await fallback;
  assert.deepEqual(downloads,['Mix two.json']);
  console.log('Save, embedded audio, next filename, cancellation, write errors and fallback passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
