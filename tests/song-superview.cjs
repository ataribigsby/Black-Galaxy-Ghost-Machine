// node tests/song-superview.cjs index.html [optional project JSON]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await page.goto(pathToFileURL(process.argv[2]||'index.html').href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.evaluate(async()=>{await Promise.all([kitRestore,loopRestore])});
  if(process.argv[3]){
   await page.setInputFiles('#fileInput',process.argv[3]);
   await page.waitForFunction(()=>$('status').textContent==='Project opened.');
  }
  await page.evaluate(()=>{
   go('keys');switchMode('song');choosePlays('song');
   if(!song.length)song.push({id:patterns[0].id,at:0,bars:1});
   delete patterns[0].draft;
   while(patterns.length<15)patterns.push({...M.clone(patterns[0]),id:crypto.randomUUID(),name:'Track '+patterns.length});
   renderSong();
  });
  await page.click('#songSuperView');
  for(const [width,height] of [[1024,600],[1440,900],[1280,720]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(200);
   const info=await page.evaluate(()=>{
    const box=$('arranger').getBoundingClientRect(),rows=[...$('arrRows').children];
    return {rows:rows.filter(r=>r.getBoundingClientRect().bottom<=Math.min(innerHeight,box.bottom)).length,
     left:box.left,bottom:box.bottom,height:document.documentElement.scrollHeight,
     menus:[...document.querySelectorAll('.deck,.top,.studio-bar,.song-head')].filter(e=>e.offsetHeight).length};
   });
   console.log(width,info);assert(info.rows>=10&&info.bottom<=height&&info.menus===0);
  }
  if(process.env.SONG_SCREENSHOT)await page.screenshot({path:process.env.SONG_SCREENSHOT});
  const state=()=>page.evaluate(()=>({ids:patterns.map(p=>p.id),selectedId,song}));
  const colors=()=>page.evaluate(()=>Object.fromEntries([...$('arrRows').children].map(r=>[r.dataset.id,r.style.getPropertyValue('--tone')])));
  const palette=await colors();
  const original=await state(),expected=structuredClone(original);
  expected.ids.splice(4,0,expected.ids.shift());
  const grip=page.locator('.arr-grip');
  async function drag(from,to){
   const a=await grip.nth(from).boundingBox(),b=await grip.nth(to).boundingBox();
   await page.mouse.move(a.x+12,a.y+a.height/2);await page.mouse.down();
   await page.mouse.move(b.x+12,b.y+b.height*(to>from?.8:.2),{steps:10});await page.mouse.up();
  }
  await page.keyboard.press('Space');await page.waitForFunction(()=>playing);
  await drag(0,4);assert.deepEqual(await state(),expected);
  assert(await page.evaluate(()=>playing));
  await page.keyboard.press('Space');await page.waitForFunction(()=>!playing);
  await drag(4,0);assert.deepEqual(await state(),original);
  await page.keyboard.press('Escape');assert(await page.isVisible('.deck'));
  await page.click('#undo');assert.deepEqual(await state(),expected);
  await page.evaluate(()=>applyPatch(snapshot()));assert.deepEqual(await state(),expected);
  assert.deepEqual(await colors(),palette);
  await page.waitForTimeout(200);
  await drag(1,0);
  assert.equal((await state()).ids[0],expected.ids[1]);
  await page.keyboard.press('Alt+ArrowDown');
  assert.deepEqual(await state(),expected);
  const handle=await grip.first().boundingBox(),box=await page.locator('#arranger').boundingBox();
  await page.mouse.move(handle.x+12,handle.y+10);await page.mouse.down();
  await page.mouse.move(handle.x+12,box.y+box.height-6);
  await page.waitForFunction(()=>$('arranger').scrollTop>60);
  await page.mouse.up();
  assert((await state()).ids.indexOf(expected.ids[0])>=5);
  assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
