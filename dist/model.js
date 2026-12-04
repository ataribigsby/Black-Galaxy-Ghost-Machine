'use strict';
// Shared project format and arrangement operations; also exercised by Node tests.
((root) => {
  const Lab=typeof module!=='undefined'&&module.exports?require('./lab-model.js'):root.GhostLabModel;
  const ROWS=13, COLS=16, MAX_PATTERNS=64, MAX_BARS=256;
  const emptyGrid=()=>Array.from({length:ROWS},()=>Array(COLS).fill(false));
  const clone=value=>JSON.parse(JSON.stringify(value));
  const validGrid=grid=>Array.isArray(grid)&&grid.length===ROWS&&grid.every(row=>Array.isArray(row)&&row.length===COLS&&row.every(v=>typeof v==='boolean'));
  const pitch=(row,octave)=>(octave+1)*12+(ROWS-1-row);
  function normalize(raw,definitions){
    let p=clone(raw);
    if(p?.version===1){
      let grid=p.pattern;
      if(Array.isArray(grid)&&grid.length===12)grid=[Array(COLS).fill(false),...grid];
      p={version:2,patterns:[{id:'legacy',name:'My first pattern',grid,octave:p.octave}],selectedId:'legacy',song:['legacy'],mode:'pattern',loop:true,bpm:p.bpm,wave:p.wave,settings:p.settings};
    }
    if(p?.version===2){p.version=3;p.sourceMode=p.mode==='song'?'song':'pattern';p.lab=Lab.defaults();}
    const fail=()=>{throw new Error('This is not a valid Black Galaxy Ghost Machine project.');};
    if(!p||p.version!==3||!Array.isArray(p.patterns)||!p.patterns.length||p.patterns.length>MAX_PATTERNS)fail();
    const ids=new Set();
    for(const pattern of p.patterns){
      if(!pattern||typeof pattern.id!=='string'||!pattern.id||pattern.id.length>100||ids.has(pattern.id)||typeof pattern.name!=='string'||!pattern.name.trim()||pattern.name.length>40||!validGrid(pattern.grid)||!Number.isInteger(pattern.octave)||pattern.octave<2||pattern.octave>6)fail();
      ids.add(pattern.id);pattern.name=pattern.name.trim();
    }
    if(!ids.has(p.selectedId)||!Array.isArray(p.song)||p.song.length>MAX_BARS||p.song.some(id=>!ids.has(id))||!['pattern','song','lab'].includes(p.mode)||!['pattern','song'].includes(p.sourceMode)||typeof p.loop!=='boolean')fail();
    if(!Number.isInteger(p.bpm)||p.bpm<30||p.bpm>300||!['sine','triangle','square','sawtooth'].includes(p.wave))fail();
    for(const [id,,min,max]of definitions)if(!Number.isFinite(p.settings?.[id])||p.settings[id]<min||p.settings[id]>max)fail();
    if(p.mode!=='lab')p.sourceMode=p.mode;
    p.lab=Lab.normalize(p.lab);
    return p;
  }
  function moveBar(song,from,to){
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=song.length||to>=song.length)return song.slice();
    const copy=song.slice(),[id]=copy.splice(from,1);copy.splice(to,0,id);return copy;
  }
  function advance(step,bar,mode,songLength,loop){
    if(step<COLS-1)return {step:step+1,bar,done:false};
    if(mode==='pattern')return {step:0,bar:0,done:false};
    if(bar+1<songLength)return {step:0,bar:bar+1,done:false};
    return {step:0,bar:0,done:!loop};
  }
  const api={ROWS,COLS,MAX_PATTERNS,MAX_BARS,emptyGrid,clone,validGrid,pitch,normalize,moveBar,advance};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GhostMachineModel=api;
})(typeof window==='undefined'?globalThis:window);
