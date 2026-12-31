'use strict';
// Run with Playwright and Chrome against a local Studio server.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({hasTouch:true,viewport:{width:1280,height:900}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.goto(process.argv[2]||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
    await page.evaluate(async()=>{
      await Promise.all([kitRestore,loopRestore]);
      go('keys');switchMode('pattern');moveView(3,16);
    });
    const grid=page.locator('#gridView');
    await grid.hover({timeout:3000});
    const position=()=>page.evaluate(()=>[gridFirst(),octave]);
    const notes=()=>page.evaluate(()=>JSON.stringify(pattern));
    const initial=await notes();
    const {x,y,width,height}=await grid.boundingBox();
    const wheel=async(dx,dy)=>{
      await page.mouse.wheel(dx,dy);
      await page.waitForTimeout(220);
    };
    await wheel(width/16*2.5,0);assert.deepEqual(await position(),[18,3]);
    await wheel(-width/16*2.5,0);assert.deepEqual(await position(),[16,3]);
    const offsets=()=>page.evaluate(()=>[$('gridView').scrollTop,$('keysView').scrollTop]);
    const [start]=await offsets();
    let previous=0;
    assert.ok(Math.abs(start-height*36/13)<3);
    for(const distance of [7,23,53,119,211,307]){
      await wheel(0,previous-distance);
      previous=distance;
      assert.deepEqual(await offsets(),[start-distance,start-distance]);
    }
    await wheel(0,307);
    assert.deepEqual(await offsets(),[start,start]);
    const client=await page.context().newCDPSession(page);
    const touch=(type,offset)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:
      offset===null?[]:[.4,.6].map((f,id)=>({id,x:x+width*f+offset,y:y+height*.5}))});
    await touch('touchStart',0);
    await touch('touchMove',-width*.15);
    await touch('touchEnd',null);
    assert.deepEqual(await position(),[18,3]);
    assert.equal(await notes(),initial);
    await wheel(0,-57);
    const target=await page.evaluate(([x,y])=>{
      const {row,col}=document.elementFromPoint(x,y).closest('.cell').dataset;
      return [+row,+col];
    },[x+width*.4,y+height*.5]);
    await page.touchscreen.tap(x+width*.4,y+height*.5);
    assert.ok(await page.evaluate(([r,c])=>!!pattern[r][c],target));
    assert.deepEqual(await offsets(),[start-57,start-57]);
    const note=grid.locator('.noteBar.selected');
    const noteY=async()=>{const box=await note.boundingBox();return box.y+box.height/2;};
    const anchor=await noteY();
    await wheel(0,11);
    assert.ok(Math.abs(await noteY()-anchor+11)<1);
    await wheel(0,-11);
    await page.evaluate(()=>$('zoomIn').click());
    assert.ok(Math.abs(await noteY()-anchor)<2);
    assert.notEqual(await notes(),initial);
    await page.evaluate(()=>$('gridView').scrollTo(0,0));
    const before=await grid.evaluate(v=>[v.scrollLeft,v.scrollTop]);
    await wheel(15,12);
    const after=await grid.evaluate(v=>[v.scrollLeft,v.scrollTop]);
    assert.deepEqual(after,[before[0]+15,before[1]+12]);
    assert.equal((await position())[0],18);
    assert.deepEqual(errors,[]);
    console.log('Grid navigation passed');
  }finally{await browser.close();}
})();
