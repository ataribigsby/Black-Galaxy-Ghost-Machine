// node tests/splice.cjs [path to Studio html]. Everything runs in an ephemeral profile.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1360,height:850}});
  page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  await page.goto(require('node:url').pathToFileURL(process.argv[2]||'index.html').href);
  await page.evaluate(async()=>{
   await Promise.all([kitRestore,loopRestore]);
   go('keys');switchMode('pattern');flipPanel('loops');
   const buffer=new AudioBuffer({sampleRate:48000,length:192000,numberOfChannels:2});
   for(let k=0;k<2;k++){
    const data=buffer.getChannelData(k);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*Math.exp(-(i%12000)/2800)*((i%24000<12000)?1.9:.8);
   }
   bpm=120;loopKit.fill(null);loopKit[0]={...freshLoop({name:'Bench test.wav',buffer,bytes:waveFile(buffer),key:crypto.randomUUID()}),b:4,beats:8};
   selectLoop(0);
  });
  const click=s=>page.click(s),tool=t=>click('[data-tool='+t+']');
  await page.locator('.loopTools').screenshot({path:'/private/tmp/splice-tools.png'});
  await click('#loopBlade');await page.waitForSelector('#spliceDesk[open] #spWave');await page.waitForTimeout(650);
  await page.evaluate(async()=>{
   const image=new Image();image.src=getComputedStyle($('spBoard')).backgroundImage.split('url("')[1].split('")')[0];await image.decode();
  });
  await page.screenshot({path:'/private/tmp/splice-main.png'});
  const box=async s=>page.locator(s).boundingBox();
  const w=await box('#spWave'),rack=await box('#spStage');
  const point=(x,y)=>[w.x+w.width*x,w.y+w.height*y];
  const drag=async(a,b)=>{await page.mouse.move(...a);await page.mouse.down();await page.mouse.move(...b,{steps:10});await page.mouse.up()};
  await tool('razor');await drag(point(.25,.5),point(.5,.5));
  await drag(point(.33,.43),[rack.x+100,rack.y+20]);
  assert.equal(await page.locator('#spStage button').count(),1);
  await click('#spReverse');await click('#spCopy');
  await page.mouse.click(...point(.25,.04));await click('#spPaste');
  await tool('blend');await page.mouse.click(...point(.5,.4));
  assert.match(await page.textContent('#spHint'),/Crossfade applied/);
  await tool('echo');await drag(point(.4,.24),point(.8,.79));
  await tool('pencil');await drag(point(.8,.79),point(.8,.65));
  await page.screenshot({path:'/private/tmp/splice-edit.png'});
  await page.mouse.dblclick(...point(.62,.43));await click('#spUndo');
  await tool('move');await drag([w.x+w.width*.25+9,w.y+35],point(.315,.17));
  assert.match(await page.textContent('#spHint'),/Fade in/);
  await drag(point(.36,(w.height+25)/2/w.height),point(.36,.71));
  assert.match(await page.textContent('#spHint'),/Volume/);
  await drag([w.x+w.width*.5-5,w.y+w.height-6],point(.4375,.9));
  assert.match(await page.textContent('#spHint'),/Trim/);
  await click('#spUndo');await click('#spRedo');
  const stage=await box('#spStage button');await drag([stage.x+24,stage.y+20],point(.625,.4));
  assert.match(await page.textContent('#spHint'),/Placed/);
  await click('#spPlus');await click('#spMinus');await page.keyboard.press('Space');
  await page.waitForFunction(()=>$('spPlay').textContent.includes('Stop'));await page.keyboard.press('Space');
  await click('#spNew');await page.waitForSelector('#spliceDesk',{state:'hidden'});
  assert(await page.evaluate(async()=>{
   const [a,b]=loopKit;
   if(activeLoop!==1||a.buffer===b.buffer||a.key===b.key||a.bytes.length!==b.bytes.length)return false;
   const decoded=await decodeLoop(b.name,b.bytes);
   return decoded.buffer.length===b.buffer.length&&b.buffer.getChannelData(0).every(Number.isFinite);
  }));
  await page.evaluate(async()=>{
   const saved=JSON.parse(await projectBlob().text());
   const reopened=await readLoops(saved.loops);
   loopKit=reopened;selectLoop(1);
   const edit=SpliceAudio.restore(loopKit[1]);
   if(edit.state.echoes.length!==1||edit.state.echoes[0].w<.32||!edit.state.stage[0].rev)throw Error('Lost splice data');
  });
  await click('#loopBlade');await page.waitForTimeout(450);
  assert.equal(await page.locator('#spStage button').count(),1);
  await page.setViewportSize({width:1024,height:640});await page.waitForTimeout(300);
  await page.screenshot({path:'/private/tmp/splice-small.png'});
  await click('#spApply');await page.waitForSelector('#spliceDesk',{state:'hidden'});
  await click('#undo');
  assert.deepEqual(errors,[]);console.log('Splice table passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
