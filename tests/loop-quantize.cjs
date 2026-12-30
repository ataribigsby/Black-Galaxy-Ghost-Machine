// Synthetic transients only. Check stereo alignment, grid spacing and strength.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../parts/tape-stretch.js'),'utf8');
const dsp=Function('window',src+';return makeStretch()')({});
const rate=16000,frames=rate,offset=480;
for(const mode of ['keep','pitch']){
  for(const steps of [2,4,8]){
    const grid=frames/steps,at=grid+offset;
    const x=new Float32Array(frames);x[at]=1;
    for(const strength of [.25,.5,.75,1]){
      const out=dsp.fit([x,x.map(v=>-v*.5)],{frames,rate,mode,steps,strength});
      assert.equal(out[0].length,frames);
      const peak=out[0].findIndex(v=>v>.5);
      assert.ok(Math.abs(peak-(at-strength*offset))<=1,[mode,steps,strength,peak].join());
      assert.equal(out[1][peak],-.5*out[0][peak]);
    }
    assert.deepEqual(dsp.fit([x],{frames,rate,mode,steps:0})[0],x);
    assert.equal(x[at],1);
  }
}
console.log('All timing grids, strengths, stereo, both pitch modes and Off passed');
