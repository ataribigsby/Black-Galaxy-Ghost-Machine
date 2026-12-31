'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await page.goto(process.argv[2]||'http://127.0.0.1:8128/',{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{await Promise.all([kitRestore,loopRestore]);go('home',true)});
  const click=s=>page.click('#'+s);
  const before=await page.evaluate(()=>{drawerFor=selectedId;fillDrawer();return inst.id;});
  assert.equal(await page.locator('#instDrawer').textContent().then(t=>t.includes('Memory Machine')),false);
  await click('gravityKey');await click('drawerTape');

  await click('mmPower');
  assert.equal(await page.evaluate(()=>inst.id),before);
  await page.evaluate(()=>fillDrawer());
  assert.equal(await page.locator('#drawerKinds [data-add=memory]').count(),0);
  assert.match(await page.locator('#drawerCards').textContent(),/Memory Machine/);
  await click('mmPower');await page.evaluate(()=>fillDrawer());
  assert.doesNotMatch(await page.locator('#drawerCards').textContent(),/Memory Machine/);
  await click('mmPower');await click('mmUse');
  await page.waitForSelector('#memoryPanel',{state:'visible'});

  await click('mmHear');
  await page.waitForFunction(()=>[...voices].some(v=>v.rig.inst.type==='memory'));
  const signal=await page.evaluate(()=>{
    const v=[...voices].find(v=>v.rig.inst===inst);
    return [v.layers.grain.osc.playbackRate.value,...[0,1].map(c=>v.layers.grain.osc.buffer.getChannelData(c).reduce((a,x)=>a+x*x,0))];
  });
  console.log(signal);assert.equal(signal[0],1);assert.ok(signal.slice(1).every(x=>x>1));
  const slot=await page.evaluate(async()=>{
    const r=freeLoop(0),transfer=new DataTransfer();
    const audio=voices.values().next().value.layers.grain.osc.buffer;
    transfer.items.add(new File([waveFile(audio)],'Texture.wav',{type:'audio/wav'}));
    $('mmFile').files=transfer.files;await $('mmFile').onchange();
    if(settings.mmSlot!==r+2)throw Error($('status').textContent);
    if(Object.keys(currentPattern().loops[r]).length)throw Error('Imported audio was triggered as a loop');
    const save=new DataTransfer();
    save.items.add(new File([projectBlob()],'Texture.json',{type:'application/json'}));
    $('fileInput').files=save.files;
    await $('fileInput').onchange();
    if($('status').textContent!=='Project opened.')throw Error($('status').textContent);
    return r+2;
  });
  assert.equal(await page.evaluate(()=>settings.mmSlot),slot);
  assert.equal(await page.evaluate(()=>loopKit[settings.mmSlot-2].name),'Texture.wav');
  await page.evaluate(()=>{go('home',true);});
  await click('gravityKey');await click('drawerTape');
  assert.ok(await page.isDisabled('#mmPower'));
  await click('gravityBack');await click('drawerPedal');
  assert.ok(await page.isVisible('#gravityRack'));
  assert.equal(await page.evaluate(()=>inst.type),'memory');
  assert.deepEqual(errors,[]);
  console.log('Memory Machine passed');
 }finally{await browser.close();}
})();
