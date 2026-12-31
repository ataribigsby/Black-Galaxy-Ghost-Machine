// Pages of loops: where each one is counted in the song, and older patterns with a single page of eight.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const root={GhostLabModel:{normalize:x=>x,defaults:()=>({})}};
vm.runInNewContext(fs.readFileSync(require.resolve('../parts/project-format.js'),'utf8').replace(/typeof module/g,'typeof nothing'),{window:root,globalThis:root,structuredClone,console});
const M=root.GhostMachineModel;
assert.equal(M.LOOPS,64);assert.equal(M.emptyLoops().length,64);
const make=(id,bars,lit)=>{const loops=M.emptyLoops();for(const [r,...at] of lit)for(const b of at)loops[r][b]=1;return {id,name:id,bars,loops};};
const a=make('a',2,[[0,0,1],[9,1]]),b=make('b',1,[[63,0],[0,0]]);
const song=[{id:'a',at:0,bars:4,of:2},{id:'b',at:4,bars:2,of:1}];
const at=(r,bar)=>M.songLoops(song,[a,b],bar)[r];
assert.deepEqual([0,1,2,3,4,5].map(n=>at(0,n)),[0,1,2,3,4,5]);        // rolls on from one pattern into the next
assert.deepEqual([0,1,2,3,4,5].map(n=>at(9,n)),[-1,0,-1,0,-1,-1]);
assert.deepEqual([3,4,5].map(n=>at(63,n)),[-1,0,1]);
assert.equal(M.loopRuns(a,0,2)[0],2);assert.equal(M.loopRuns(a,1,2)[9],0);assert.equal(M.loopRuns(a,0,0)[63],-1);
console.log('Loop pages in patterns and songs passed');
