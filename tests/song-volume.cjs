// Volume lines on song blocks: reading, trimming, saving, growing patterns, and which pattern a strike follows.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const env={window:{GhostLabModel:{}}};vm.createContext(env);
vm.runInContext(fs.readFileSync(__dirname+'/../parts/project-format.js','utf8'),env);
const M=env.window.GhostMachineModel,same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
assert.equal(M.volAt(undefined,5),1);
const line=[[0,1],[16,0],[32,1.5]];
assert.equal(M.volAt(line,8),.5);assert.equal(M.volAt(line,24),.75);assert.equal(M.volAt(line,99),1.5);
same(M.volLine(undefined,32),[[0,1],[32,1]]);same(M.volLine(line,24),[[0,1],[16,0],[24,.75]]);same(M.volLine(line,48),[[0,1],[16,0],[32,1.5],[48,1.5]]);
for(const bad of [null,'x',[],[[0,2]],[[5,1],[2,1]],[[0,NaN]],[[0,1],[16,1]]])assert.equal(M.readVol(bad),undefined);
const make=(id,bars)=>({id,bars,synth:'s',grid:M.emptyGrid(),hits:M.emptyHits(),loops:M.emptyLoops()}),a=make('a',1),b=make('b',1);
same(M.readSong([{id:'a',at:0,bars:2,of:1,vol:line},{id:'b',at:0,bars:1,of:1,vol:'junk'}],[a,b]),[{id:'a',at:0,bars:2,of:1,vol:line},{id:'b',at:0,bars:1,of:1}]);
// A pattern that grows keeps a drawn block where it is.
same(M.fitSong([{id:'a',at:0,bars:1,of:1,vol:line},{id:'a',at:1,bars:1,of:1}],[{...a,bars:2}]),[{id:'a',at:0,bars:1,of:2,vol:line},{id:'a',at:1,bars:2,of:2}]);
a.grid[10][0]={length:1,velocity:100};b.grid[10][0]={length:1,velocity:90};a.hits[0][0]=120;b.hits[0][0]=60;
const plain=M.songStep([{id:'a',at:0,bars:1,of:1},{id:'b',at:0,bars:1,of:1}],[a,b],0,0);
assert.equal(plain.notes.size,1);assert.equal(plain.hits.get(0),120);assert.equal(plain.rides.size,0);
const faded=M.songStep([{id:'a',at:0,bars:1,of:1,vol:[[0,.25],[16,.25]]},{id:'b',at:0,bars:1,of:1}],[a,b],0,0);
same([...faded.notes.values()].map(n=>n.ride??null),['a',null]);assert.equal(faded.hits.get(0),60);assert.equal(faded.rides.size,0);
console.log('Volume lines: reading, trimming, saving, growing patterns and strikes passed');
