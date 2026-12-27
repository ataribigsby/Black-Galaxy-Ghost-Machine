// Exercise the real lab routing with stub audio nodes. No speakers or local storage required.
'use strict';
const assert=require('node:assert/strict'),read=file=>require('node:fs').readFileSync(__dirname+'/../parts/'+file+'.js','utf8');
const demo=Function(read('demo-song').split('// Decode everything')[0]+';return DEMO_SONG')();
const param={cancelScheduledValues(){},setTargetAtTime(){}};
const audio={createGain:()=>({gain:param,connect(n){return n},disconnect(){}})};
const disposed=[],types={};
for(const m of demo.lab.modules)types[m.type]={create:()=>({
  input:audio.createGain(),output:audio.createGain(),update(p){this.params=p},dispose(){disposed.push(m.id)}
})};
const browser={GhostLabModel:{types,clone:structuredClone,channel:id=>id.startsWith('synth:')||id==='loops'||id==='drums'}};
Function('window',read('effects-engine'))(browser);
const engine=new browser.GhostLabEngine(audio,audio.createGain,null,()=>['drums','loops']);
Object.assign(engine,{ready:true,gate:audio.createGain(),master:audio.createGain(),sink:audio.createGain()});
function expect(ids){
  engine.apply(demo.lab,{immediate:true});
  assert.deepEqual([...engine.units.keys()].sort(),ids.sort());
}
expect(['flux','proton','colony']);
const first=demo.lab.connections;
demo.lab.connections=[...first,{from:'drums',to:'scratch'}];
expect(['flux','proton','colony','scratch']);
demo.lab.connections=first;expect(['flux','proton','colony']);assert.deepEqual(disposed,['scratch']);
demo.lab.bypass=true;expect([]);
demo.lab.bypass=false;expect(['flux','proton','colony']);
assert.equal(engine.edges.length,first.length);
console.log('First Song, tape tap, unplug, bypass and restore passed');
