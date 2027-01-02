const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',console.error);
  await page.goto(process.argv[2]||'http://127.0.0.1:8129/');
  await page.evaluate(async()=>{
   await Promise.all([loopRestore,kitRestore]);go('mixer');
   song=song.filter(b=>b.at===0).map(b=>({...b,bars:1}));
   sourceMode='pattern';loop=true;songCue=1;
  });
  await page.click('#exportMix');await page.click('#mixCancel');
  await page.waitForSelector('#mixProgress',{state:'hidden'});
  console.log(await page.textContent('#status'));
  const file=page.waitForEvent('download',{timeout:30000});
  await page.click('#exportMix');
  await page.waitForSelector('#mixProgress',{state:'hidden'});
  console.log(await page.textContent('#status'));
  const wav=fs.readFileSync(await (await file).path());
  assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt16LE(22),2);
  assert(wav.subarray(44).some(x=>x));
  const seconds=(wav.length-44)/4/wav.readUInt32LE(24);
  assert(Math.abs(seconds-await page.evaluate(()=>HauntedStudio.song.seconds+2.5))<.001);
  assert.deepEqual(await page.evaluate(()=>[sourceMode,loop,songCue,playing]),['pattern',true,1,false]);
  console.log('Stereo WAV OK',seconds);
 }finally{await browser.close()}
})();
