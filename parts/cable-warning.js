'use strict';
// CABLE WARNING: something is playing, but its cables never reach the Speakers.
function cutOff(){
  const L=window.GhostLabModel,{bypass,connections}=lab.state;
  if(!playing||bypass)return [];
  const heard=sourceMode==='song'?patterns.filter(p=>song.some(b=>b.id===p.id)):[currentPattern()];
  const lost=new Set();
  for(const p of heard){
    if(!silent('synth:'+p.synth)&&M.count(p.grid))lost.add('synth:'+p.synth);
    if(!silent('drums')&&M.count(p.hits))lost.add('drums');
    if(!silent('loops')&&loopKit.some((s,r)=>s&&M.count([p.loops[r]])))lost.add('loops');
  }
  return [...lost].filter(id=>!L.route(connections,id));
}
const lostNames=lost=>window.GhostLabModel.listed(lost.map(id=>id==='drums'?'the drums':id==='loops'?'the loops':window.GhostLabModel.label(id)));
function warnCables(){
  const lost=cutOff();$('cableWarn').hidden=!lost.length;
  if(lost.length){
    const L=window.GhostLabModel,all=lost.every(id=>L.reaches(lab.state.connections,id,'master')),many=lost.length>1||!lost[0].startsWith('synth:');
    let text=all?'Master isn’t connected to the speakers.':lostNames(lost)+(many?' aren’t':' isn’t')+' connected to the speakers.';
    text=text[0].toUpperCase()+text.slice(1);
    if($('cableWarnText').textContent!==text)$('cableWarnText').textContent=text;
  }
}
// Finish the player's own chains: run one cable from wherever each signal stops, on towards the Speakers.
$('cableFix').onclick=()=>{
  const L=window.GhostLabModel,lost=cutOff();let next=lab.state;
  try{for(const id of lost)next=L.finish(next,id);}catch(e){status(e.message);return;}
  if(next===lab.state)return;
  const names=lostNames(lost);
  remember();lab.state=next;lab.pending=null;lab.changed();$('play').focus({preventScroll:true});
  status(names[0].toUpperCase()+names.slice(1)+' connected to the speakers.');
};
$('patchBoard').addEventListener('rackchange',()=>warnCables());
