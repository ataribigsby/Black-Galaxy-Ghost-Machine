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
  patterns=[p];song=[];p.bars=1;p.page=0;p.arp.on=false;
  p.grid=pattern=M.emptyGrid();p.hits=M.emptyHits();p.loops=M.emptyLoops();
  pattern[30][0]={length:4,velocity:85};p.hits[0][4]=104;
  lab.state=GhostLabModel.selectFeed(lab.state,'helltrack','synth:'+p.synth);
  lab.changed();render();renderBank();showRanges();
 });
 const slot=21; // C6
 const click=id=>page.locator('#'+id).click();
 const lever=page.locator('#printLoop');
 async function pull(distance){
  const r=await lever.boundingBox(),x=r.x+r.width/2,y=r.y+.23*r.height;
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x,y+r.height*distance,{steps:14});await page.mouse.up();
 }
 await pull(.26);
 await page.waitForTimeout(400);
 assert(!await page.locator('#printDesk').isVisible());
 assert.equal(await lever.evaluate(e=>e.style.backgroundPosition),'0% 0%');
 async function print(accessible=false){
  if(accessible)await lever.press('Enter');else await pull(.56);
  await page.locator('#printSlot').selectOption(String(slot));
  await click('printGo');
 }
 await print();await page.waitForFunction(()=>capture?.print&&capture.start>0);
 await click('printCancel');
 assert(await page.evaluate(r=>!playing&&!capture&&!loopKit[r]&&pattern[30][0].length===4,slot));
 await print(true);
 await page.waitForFunction(()=>!$('printDesk').open);
 await page.evaluate(async()=>{await loopQueue});
 assert(await page.evaluate(async r=>{
  const s=loopKit[r],p=currentPattern(),file=JSON.parse(await projectBlob().text());
  const restored=await readLoops(file.loops);
  return restored[r].origin.patch.selectedId===p.id&&s.beats===4&&
    Math.abs(s.buffer.duration-240/bpm)<.001&&M.loopFull(p,r)&&
    !M.count(p.grid)&&!M.count(p.hits)&&!lab.engine.units.has('helltrack');
 },slot));
 await page.evaluate(()=>{sourceMode='pattern';$('play').click()});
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
 console.log('Print cancellation, rendering, DSP release, playback, source recovery, project save and Undo passed.');
}finally{await browser.close()}
