const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();page.setDefaultTimeout(20000);
  page.on('pageerror',console.error);
  await page.goto(process.argv[2]||'http://127.0.0.1:8176/');
  await page.evaluate(async()=>{
   await Promise.all([loopRestore,kitRestore]);go('mixer');
   song=song.filter(b=>b.at===0).map(b=>({...b,bars:1}));
  });
  const levels=[];
  for(const output of [0,-12]){
   await page.evaluate(output=>{
    mixer.blood={power:true,chow:true,compress:4,tape:3,match:false,output};BloodMachine.sync();
   },output);
   await page.waitForTimeout(500);
   const file=page.waitForEvent('download');
   await page.click('#exportMix');
   const wav=fs.readFileSync(await (await file).path());
   assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt16LE(22),2);
   let energy=0;for(let j=44;j<wav.length;j+=2)energy+=wav.readInt16LE(j)**2;
   levels.push(energy);
  }
  const delta=10*Math.log10(levels[1]/levels[0]);console.log('WAV output change',delta);
  assert(delta< -6&&delta> -17);
 }finally{await browser.close()}
})();
