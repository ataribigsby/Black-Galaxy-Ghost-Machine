const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../dist/model.js');
const definitions=[['volume','Volume',0,1]];
const legacy=()=>({version:1,pattern:Array.from({length:12},()=>Array(16).fill(false)),octave:3,bpm:112,wave:'triangle',settings:{volume:.5}});
test('legacy patches gain an empty upper C without shifting the pitch of any note',()=>{
  const raw=legacy();raw.pattern[0][0]=true;raw.pattern[11][15]=true;
  const p=M.normalize(raw,definitions),grid=p.patterns[0].grid;
  assert.equal(grid.length,13);assert.ok(grid[0].every(v=>!v));assert.equal(grid[1][0],true);assert.equal(grid[12][15],true);
  for(let oldRow=0;oldRow<12;oldRow++)assert.equal(M.pitch(oldRow+1,3),48+11-oldRow);
  assert.equal(M.pitch(0,3)-M.pitch(12,3),12);assert.equal(raw.pattern.length,12);
});
test('multi-pattern projects round-trip without shared note arrays',()=>{
  const project=M.normalize(legacy(),definitions);const copied=M.clone(project.patterns[0]);copied.id='second';copied.name='Chorus';copied.grid[0][0]=true;
  project.patterns.push(copied);project.song=['legacy','second','legacy'];project.mode='song';project.sourceMode='song';
  const restored=M.normalize(JSON.parse(JSON.stringify(project)),definitions);
  assert.deepEqual(restored,project);assert.equal(restored.patterns[0].grid[0][0],false);
});
test('song ordering preserves repeated placements and does not mutate the original',()=>{
  const song=['a','b','a','c'];assert.deepEqual(M.moveBar(song,0,3),['b','a','c','a']);assert.deepEqual(song,['a','b','a','c']);
  assert.deepEqual(M.moveBar(song,3,0),['c','a','b','a']);assert.deepEqual(M.moveBar(song,-1,2),song);
});
test('song advances every sixteen steps, loops or finishes at the final bar',()=>{
  let cursor={step:0,bar:0,done:false},seen=[];
  for(let i=0;i<48;i++){seen.push([cursor.step,cursor.bar]);cursor=M.advance(cursor.step,cursor.bar,'song',3,false);}
  assert.equal(seen[15][1],0);assert.deepEqual(seen[16],[0,1]);assert.deepEqual(seen[47],[15,2]);assert.equal(cursor.done,true);
  assert.deepEqual(M.advance(15,2,'song',3,true),{step:0,bar:0,done:false});
  assert.deepEqual(M.advance(15,0,'pattern',3,false),{step:0,bar:0,done:false});
});
test('invalid pattern references, duplicate IDs and malformed notes are rejected',()=>{
  const p=M.normalize(legacy(),definitions);
  for(const mutate of [x=>x.song.push('missing'),x=>x.patterns.push(M.clone(x.patterns[0])),x=>x.patterns[0].grid[0][0]='true',x=>x.settings.volume=4,x=>x.patterns[0].octave=9]){
    const bad=M.clone(p);mutate(bad);assert.throws(()=>M.normalize(bad,definitions));
  }
});
