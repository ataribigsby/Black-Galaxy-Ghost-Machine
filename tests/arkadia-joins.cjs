'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const M={HIGH:6,pitch:r=>84-r,span:p=>p.bars*16,ownerAt:(row,c)=>row[c]?c:-1};
const grid=()=>Array.from({length:73},()=>({})),calls=[];
const {readArp,playArp,printArp,forgetArps}=Function('M','emptyGrid','note',`
const COLS=16,instruments=[],inst={},selectedId='p';
`+fs.readFileSync(require.resolve('../parts/arpeggiator.js'),'utf8')+
';return {readArp,playArp,printArp,forgetArps}')(M,grid,(...args)=>calls.push(args));
const p={id:'p',bars:2,grid:grid()};
for(const row of [20,24])p.grid[row][0]={length:16,velocity:85};
function play(speed,joins,swing=0,tiles='x'.repeat(16)){
 p.arp=readArp({on:true,climb:{route:'up',speed,joins,length:0,tiles}});
 calls.length=0;forgetArps();
 let time=0;
 for(let i=0;i<32;i++){
   playArp(p,i,i,time,1,swing);
   time+=1+(i%2?-swing:swing);
 }
 return calls;
}
assert.equal(play(2,undefined).length,32);
assert.equal(play(2,0x5555).length,16);
assert.equal(play(2,0x7777).length,8);
assert.equal(play(2,0x7fff).length,2);
assert.equal(calls[0][2],16);
play(2,7|1<<5,0,'x.2^xxxxxxxxxxxx');
assert.deepEqual(calls.slice(0,4).map(c=>c[1]),[0,4,5,7]);
assert.deepEqual(calls.slice(0,4).map(c=>c[0]),[24,20,12,8]);
assert.equal(calls[0][2],4);assert.equal(calls[2][2],2);
assert.equal(printArp(p)[24][0].length,4);
assert.equal(printArp(p)[12][5].length,2);
assert.equal(readArp(JSON.parse(JSON.stringify(p.arp))).climb.joins,39);
assert.equal(readArp({climb:{joins:-1}}).climb.joins,0);
for(const speed of [0,1,2,3,4]){
 play(speed,3,.4);
 assert(Math.abs(calls[0][2]-calls[1][1])<1e-9);
}
play(0,0x7fff);
assert.equal(calls.length,1);assert.equal(calls[0][2],32);
assert.equal(printArp(p)[24][16].length,16);
console.log('Joined steps, mixed durations, arpeggio order, swing, triplets, printing and recall passed.');
