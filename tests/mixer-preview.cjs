// Run against a local Studio with at least two loaded loops.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);
  await page.goto(process.argv[2],{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{await Promise.all([kitRestore,loopRestore]);});
  if(!await page.locator('#mixerPanel').isVisible())await page.evaluate(()=>go('mixer'));
  const fold=page.locator('[data-channel="loops"] .mix-fold');
  if(await fold.getAttribute('aria-expanded')==='false')await fold.click();
  const keys=page.locator('#mixStrips .mix-preview button');
  const state=()=>page.evaluate(()=>JSON.stringify([song,patterns,loopKit.map(loopNotes),mixer]));
  const before=await state();
  assert.equal(await keys.count(),await page.evaluate(()=>loopKit.filter(Boolean).length));
  await keys.first().click();
  await page.waitForSelector('#mixStrips .mix-preview button[aria-pressed=true] + .lit');
  await keys.nth(1).click();
  await page.waitForFunction(()=>loopHeard===loopKit.map((s,r)=>s?r:-1).filter(i=>i>=0)[1]);
  await page.waitForTimeout(320);
  assert.equal(await keys.first().getAttribute('aria-pressed'),'false');
  await keys.nth(1).click();
  await page.waitForFunction(()=>loopHeard<0&&!document.querySelector('#mixStrips .mix-preview .lit'));
  assert.equal(await state(),before);
  await keys.first().click();
  await page.waitForFunction(()=>loopHeard>=0);
  await page.click('#play');
  await page.waitForFunction(()=>playing&&loopHeard<0&&document.querySelector("#mixStrips .mix-preview button:disabled")&&document.querySelector('#mixStrips .mix-preview .lit'));
  assert.ok(await keys.first().isDisabled());
  await page.click('#stop');
  await page.waitForFunction(()=>!document.querySelector('#mixStrips .mix-preview .lit'));
  await page.click('#secondKey');
  const popup=page.waitForEvent('popup');
  await page.click('[data-screen="mixer"]');
  const big=await popup;
  await big.locator('.mix-preview button').first().click();
  await big.waitForSelector('.mix-preview button[aria-pressed=true] + .lit');
  await big.locator('.mix-preview button').first().click();
  await page.waitForFunction(()=>loopHeard<0);
  assert.deepEqual(errors,[]);
  console.log('Mixer preview, signal, song playback, Big Mixer and unchanged project passed');
 }finally{await browser.close();}
})();
