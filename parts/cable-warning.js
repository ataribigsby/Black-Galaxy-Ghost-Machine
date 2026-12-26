'use strict';
// CABLE WARNING: something is playing, but its cables never reach the Speakers.
function cutOff(){
  const L=window.GhostLabModel,{bypass,connections}=lab.state;
  if(!playing||bypass)return [];
  const heard=sourceMode==='song'?patterns.filter(p=>song.some(b=>b.id===p.id)):[currentPattern()];
  return [['source',!mixer.synthMute&&heard.some(p=>M.count(p.grid))],
    ['drums',!mixer.drumMute&&heard.some(p=>M.count(p.hits))],
    // Loops share a path with the drums or the synth, so the same cable carries them.
    [mixer.loopPath,!mixer.loopMute&&mixer.loopPath!=='output'&&heard.some(p=>loopKit.some((s,r)=>s&&M.count([p.loops[r]])))]
    ].filter(([id,on],i,all)=>on&&all.findIndex(o=>o[1]&&o[0]===id)===i&&!L.route(connections,id)).map(([id])=>id);
}
function warnCables(){
  const lost=cutOff();$('cableWarn').hidden=!lost.length;
  if(lost.length){
    const text=lost.length>1?'The synth and drums aren’t connected to the speakers.':lost[0]==='source'?'The synth isn’t connected to the speakers.':'The drums aren’t connected to the speakers.';
    if($('cableWarnText').textContent!==text)$('cableWarnText').textContent=text;
  }
}
// Finish the player's own chain: run one cable from wherever the signal stops to the Speakers.
$('cableFix').onclick=()=>{
  const L=window.GhostLabModel,lost=cutOff();let next=lab.state;
  try{
    for(const id of lost){
      if(L.route(next.connections,id))continue;
      let end=id;for(let e;(e=next.connections.find(c=>c.from===end));)end=e.to;
      next=L.connect(next,end,'output');
    }
  }catch(e){status(e.message);return;}
  if(next===lab.state)return;
  remember();lab.state=next;lab.pending=null;lab.changed();$('play').focus({preventScroll:true});
  status(lost.length>1?'Synth and drums connected to the speakers.':L.label(lost[0])+' connected to the speakers.');
};
$('patchBoard').addEventListener('rackchange',()=>warnCables());
