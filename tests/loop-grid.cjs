const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:940}});p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 await p.goto(require('node:url').pathToFileURL(process.argv[2]||'index.html').href);
 await p.evaluate(async()=>{
  await Promise.all([kitRestore,loopRestore]);go('keys');switchMode('pattern');flipPanel('loops');
  loopKit[14]={...loopKit[0],beats:2,b:1,label:'Two-beat fill'};
  const a=currentPattern();a.bars=2;a.page=0;a.loops=M.emptyLoops();a.loops[14][0]=1;
  selectLoop(14);showRanges();
 });
 const row=()=>p.evaluate(()=>currentPattern().loops[14]);
 const grid=n=>p.click('#loopResolution [value="'+n+'"]');
 const lane=p.locator('.loopLane[data-loop="14"]');
 await grid(2);await lane.locator('button').first().click();
 assert.deepEqual(await row(),{0:'0011'});
 await p.locator('#loopFace').screenshot({path:'/private/tmp/loop-half.png'});
 await grid(4);await grid(2);
 assert.equal(await p.evaluate(()=>validatePatch(JSON.parse(JSON.stringify(snapshot()))).patterns.find(a=>a.id===selectedId).loops[14][0]),'0011');
 for(const mode of ['pattern','song']){
  const starts=await p.evaluate(async mode=>{
   const a=currentPattern();bpm=120;song=[{id:a.id,at:0,bars:2,of:2}];songCue=0;sourceMode=mode;
   const starts=[],original=AudioBufferSourceNode.prototype.start;let first;
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer===readyFit(14))starts.push([args[0]-first,args[1]]);
    return original.apply(this,args);
   };
   try{
    await start({onStart:t=>first=t});
    await new Promise(r=>setTimeout(r,2350));
    if(loopVoices[14])throw Error('Fill still running in bar two');
   }finally{stop();AudioBufferSourceNode.prototype.start=original}
   return starts;
  },mode);
  console.log(mode,starts);assert.equal(starts.length,1);assert(Math.abs(starts[0][0]-1)<.001);assert.equal(starts[0][1],0);
 }
 const b=await lane.boundingBox(),u=b.width/16;
 async function drag(from,to){
  const xy=t=>[b.x+t*u,b.y+b.height/2];
  await p.mouse.move(...xy(from));await p.mouse.down();await p.mouse.move(...xy(to),{steps:5});await p.mouse.up();
 }
 await drag(1.5,2.5);assert.deepEqual(await row(),{1:'1100'});
 await drag(2.95,4);assert.deepEqual(await row(),{1:1});
 await grid(1);await drag(3.95,3.5);assert.deepEqual(await row(),{1:'1110'});
 await p.click('#undo');assert.deepEqual(await row(),{1:1});
 assert.deepEqual(errors,[]);console.log('Loop editing passed');
 }finally{await browser.close()}
})();
