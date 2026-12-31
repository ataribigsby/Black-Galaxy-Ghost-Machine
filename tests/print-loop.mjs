// Browser integration test. Run with Playwright installed and a local Studio
// served at the URL passed to node tests/print-loop.mjs. Uses a fresh context.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({hasTouch:true,viewport:{width:1280,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 async function ready(){
  await page.evaluate(async()=>{
   await Promise.all([kitRestore,loopRestore]);
   go('keys');switchMode('pattern');
  });
 }
 await page.goto(process.argv[2]||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
 await ready();
 await page.evaluate(()=>{
  flipPanel('synth');
  const p=currentPattern();
  patterns=[p];song=[{id:p.id,at:0,of:1,bars:1}];sourceMode='song';p.bars=1;p.page=0;p.arp.on=false;
  p.grid=pattern=M.emptyGrid();p.hits=M.emptyHits();p.loops=M.emptyLoops();
  pattern[30][0]={length:4,velocity:85};p.hits[0][4]=104;
  lab.state=GhostLabModel.selectFeed(lab.state,'helltrack','synth:'+p.synth);
  lab.changed();render();renderBank();showRanges();
 });
 const slot=21; // C6
 const click=id=>page.locator('#'+id).click();
 const lever=page.locator('#printLoop');
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:900});
  assert(await lever.isVisible());
  await click('songMode');
  assert(await lever.isHidden());
  assert(await page.evaluate(()=>{
   const style=getComputedStyle($('screen'));
   return style.paddingLeft===style.paddingRight&&!$('printRail').getClientRects().length;
  }));
  await click('patternMode');
 }
 await lever.click({trial:true});
 async function pull(distance){
  const r=await lever.boundingBox(),x=r.x+r.width/2,y=r.y+.23*r.height;
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x,y+r.height*distance,{steps:14});await page.mouse.up();
 }
 // Listen at the actual monitor output on the cold first pull.
 await page.evaluate(()=>{
  $('printLoop').addEventListener('pointerdown',()=>{
   const meter=ctx.createAnalyser();meter.fftSize=32768;master.connect(meter);
   window.disconnectMeter=()=>master.disconnect(meter);
   window.ratchetPeak=()=>{
    const samples=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(samples);
    return samples.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
   };
  },{once:true});
 });
 await pull(.26);
 await page.waitForFunction(()=>window.ratchetPeak()>0,null,{timeout:4000});
 const peak=await page.evaluate(()=>{const v=window.ratchetPeak();window.disconnectMeter();return v});
 console.log('First pull peak',20*Math.log10(peak),'dBFS');
 assert(peak>.055&&peak<.8);
 await page.waitForTimeout(400);
 assert(!await page.locator('#printDesk').isVisible());
 assert.equal(await lever.evaluate(e=>e.style.backgroundPosition),'0% 0%');
 async function print(accessible=false){
  if(accessible)await lever.press('Enter');else await pull(.56);
  await page.locator('#printSlot').selectOption(String(slot));
  await page.locator('#printName').fill('Kitchen Take');
  await click('printGo');
 }
 await print();await page.waitForFunction(()=>capture?.print&&capture.start>0);
 await click('printCancel');
 assert(await page.evaluate(r=>!playing&&!capture&&!loopKit[r]&&patterns.length===1&&sourceMode==='song'&&pattern[30][0].length===4,slot));
 await click('lasso');
 await print(true);
 await page.waitForFunction(()=>!$('printDesk').open);
 await page.evaluate(async()=>{await loopQueue});
 assert(await page.evaluate(async r=>{
  const s=loopKit[r],fresh=currentPattern(),p=patterns.find(x=>x.id===song[0].id),file=JSON.parse(await projectBlob().text());
  const restored=await readLoops(file.loops);
  return fresh.id!==p.id&&fresh.bars===p.bars&&fresh.synth===p.synth&&patterns.length===2&&
    fresh.page===0&&!lassoOn&&!M.count(fresh.grid)&&!M.count(fresh.hits)&&M.loopFull(fresh,r)&&M.count(fresh.loops)===M.count(p.loops)&&p.name==='Kitchen Take'&&ownPrint(p)===r&&ownPrint(fresh)<0&&
    sourceMode==='pattern'&&screenMode==='pattern'&&!loopPanel&&file.selectedId===fresh.id&&
    restored[r].origin.patch.selectedId===p.id&&s.beats===4&&
    Math.abs(s.buffer.duration-240/bpm)<.001&&M.loopFull(p,r)&&
    !M.count(p.grid)&&!M.count(p.hits)&&!lab.engine.units.has('helltrack');
 },slot));
 assert.equal(await page.evaluate(()=>activeLoop),slot+1);
 // Clicking an empty slot, by name or square, selects it and opens no file window.
 let choosers=0;page.on('filechooser',()=>choosers++);
 await click('loopPanelKey');
 await page.locator('.loopName').nth(6).click();assert.equal(await page.evaluate(()=>activeLoop%8),6);
 await page.locator('.loopLane').nth(7).locator('.cell').first().click();assert.equal(await page.evaluate(()=>activeLoop%8),7);
 await page.waitForTimeout(300);assert.equal(choosers,0);
 await click('synthPanelKey');
 await page.evaluate(()=>$('undo').click());
 assert(await page.evaluate(r=>patterns.length===1&&!loopKit[r]&&sourceMode==='song'&&pattern[30][0].length===4,slot));
 await page.evaluate(()=>$('undo').click());
 await page.evaluate(()=>{selectPattern(song[0].id);$('play').click()});
 await page.waitForFunction(()=>playing&&lab.engine.level()>.001);
 await page.evaluate(()=>stop());
 await page.reload({waitUntil:'domcontentloaded'});await ready();
 await click('loopPanelKey');await click('reviveLoop');
 await page.locator('#printSource').selectOption(String(slot));
 await click('printGo');await page.waitForFunction(()=>!$('printDesk').open);
 assert(await page.evaluate(r=>{
  const p=currentPattern();
  return loopKit[r]&&!M.loopFull(p,r)&&p.grid[30][0].length===4&&p.hits[0][4]===104&&
   GhostLabModel.reaches(lab.state.connections,'synth:'+p.synth,'helltrack');
 },slot));
 await page.evaluate(()=>$('undo').click());
 assert(await page.evaluate(r=>M.loopFull(currentPattern(),r),slot));
 assert.deepEqual(errors,[]);
 console.log('Print cancellation, blank stage, song placement, DSP release, playback, source recovery, save and Undo passed.');
}finally{await browser.close()}
