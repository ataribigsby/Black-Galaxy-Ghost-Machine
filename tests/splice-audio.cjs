'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
class AudioBuffer{
 constructor(opts){
  Object.assign(this,opts);this.data=Array.from({length:this.numberOfChannels},()=>new Float32Array(this.length));
 }
 getChannelData(i){return this.data[i]}
}
const A=vm.runInNewContext(fs.readFileSync(require.resolve('../parts/splice-audio.js'),'utf8')+'\nSpliceAudio',{AudioBuffer});
const source=new AudioBuffer({numberOfChannels:1,length:8000,sampleRate:8000});
const reel=source.data[0],render=(clips,echoes=[])=>A.render(source,{clips,echoes},4).data[0];
for(let i=0;i<reel.length;i++)reel[i]=(i-4000)/8000;
const whole=A.fresh(8000),clips=[whole];
A.split(clips,2000);A.split(clips,4000);
assert.deepEqual(render(clips),reel);
clips[1].rev=true;
assert.deepEqual(render(clips).slice(2000,4000),reel.slice(2000,4000).reverse());
const cut=A.windowOf(clips[1],100,1350);
assert.deepEqual(render([cut]).slice(2100,3350),render(clips).slice(2100,3350));
assert.deepEqual(A.windowOf(cut,-100,1900),clips[1]);
const staged=clips.splice(1,1)[0];
assert(render(clips).slice(2000,4000).every(v=>v===0));
const put=A.put(clips,{...staged,at:5000});
assert.deepEqual(render(put).slice(5000,7000),reel.slice(2000,4000).reverse());
assert.deepEqual(render(put).slice(7000),reel.slice(7000));
reel.fill(.5);
const faded=render([{...whole,gain:.5,fi:100,fo:100}]);
assert.equal(faded[0],0);assert.equal(faded[7999],0);assert.equal(faded[50],.125);assert.equal(faded[200],.25);
reel.fill(-.5,4000);
const halves=[A.windowOf(whole,0,4000),{...A.windowOf(whole,4000,8000),rev:true,blend:true}];
const blended=render(halves);
assert(Math.abs(blended[4000]-blended[3999])<.02);
reel.fill(0);reel[7100]=.5;
const echoed=render([whole],[{a:7000,b:7200,v:1,w:0}]);
assert(Math.abs(echoed[100]-.18)<.0001);assert(Math.abs(echoed[1100]-.18*.53)<.0001);
assert.equal(echoed[7100],.5);
console.log('Splice audio passed');
