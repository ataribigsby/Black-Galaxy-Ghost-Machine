const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1400,height:860}});
 p.setDefaultTimeout(7000);
 const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 if(process.env.FALLBACK)await p.addInitScript(()=>Object.defineProperty(AudioContext.prototype,'audioWorklet',{get:()=>undefined}));
 await p.goto(/^https?:/.test(process.argv[2])?process.argv[2]:require('node:url').pathToFileURL(process.argv[2]||'index.html').href);
 await p.evaluate(async()=>{await Promise.all([kitRestore,loopRestore]);go('mixer')});
 await p.waitForTimeout(500);
 await p.screenshot({path:'/private/tmp/bloodmix.png'});
 await p.click('#mixMaster .bloodKey');await p.click('[aria-label="POWER"]');
 await p.keyboard.press('Space');await p.waitForFunction(()=>playing);
 await p.waitForTimeout(1800);
 console.log(await p.evaluate(()=>[lab.engine.worklet,lab.engine.blood?.display,mixer.blood]));
 const audible=async()=>{
   await p.waitForFunction(()=>lab.engine.blood.display.ready&&lab.engine.clean.gain.value<.001&&lab.engine.level()>.001);
   console.log('Master output confirmed');
 };
 await audible();
 assert.equal(await p.getAttribute('#bmOriginal','aria-pressed'),'true');
 await p.click('#bmChow');
 await p.click('#bmOriginal');assert.equal(await p.evaluate(()=>mixer.blood.chow),false);
 await p.click('#bmChow');
 const box=await p.locator('#bloodPanel [aria-label="TAPE"]').boundingBox();
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2-108);
 assert.match(await p.innerText('#bloodTip'),/grit/);
 await p.waitForTimeout(350);await audible();
 await p.screenshot({path:'/private/tmp/blood.png'});
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.up();
 await p.evaluate(()=>{const d=lab.engine.blood.display;d.ready=false;d.onError();});
 await p.waitForFunction(()=>lab.engine.clean.gain.value>.99&&lab.engine.level()>.001);
 await p.waitForTimeout(300);
 await p.click('[aria-label="POWER"]');await p.click('[aria-label="POWER"]');
 await audible();
 await p.keyboard.press('Space');await p.waitForFunction(()=>!playing);
 await p.focus('#bloodPanel [aria-label="TAPE"]');await p.keyboard.press('ArrowUp');
 await p.click('#bloodDone');await p.evaluate(()=>go('lab'));await p.click('#labPanel .bloodKey');
 assert.equal(await p.getAttribute('#bloodPanel [aria-label="TAPE"]','aria-valuenow'),'3.5');
 await p.click('#bloodDone');
 await p.evaluate(async()=>{
  const patch=JSON.parse(await projectBlob().text());applyPatch(patch);
  if(mixer.blood.tape!==3.5||!mixer.blood.power||!mixer.blood.chow)throw Error('Recall');
  delete patch.mixer.blood.chow;applyPatch(patch);
  if(document.querySelector('#bmOriginal').getAttribute('aria-pressed')!=='true')throw Error('Legacy tape');
  delete patch.mixer.blood;applyPatch(patch);
 });
 await p.waitForTimeout(400);
 assert(await p.evaluate(()=>!lab.engine.blood&&!document.body.classList.contains('bloodOn')));
 assert.deepEqual(errors,[]);console.log('Blood Machine passed');
 }finally{await browser.close()}
})();
