'use strict';
// BLANK PROJECT: puts an empty project in place of the open one. Undo brings the old one back.
// One empty pattern, one studio synth on its starting sound, the factory kit and straight cables.
// It leaves the main volume where it is, so the next note is no louder than the last.
function blankProject(){
  const id='synth-1',sound={...defaults,volume:settings.volume};
  return {version:7,mixer:M.mixerDefaults(),noteDefaults:M.makeNote(),
    patterns:[{id:crypto.randomUUID(),name:'Pattern 1',grid:emptyGrid(),hits:M.emptyHits(),loops:M.emptyLoops(),octave:3,page:0,bars:1,synth:id}],
    song:[],mode:'pattern',sourceMode:'pattern',loop:true,bpm:120,wave:'triangle',settings:sound,
    instruments:[{id,type:'studio',name:'Synth 1',finish:0,wave:'triangle',settings:{...sound}}],lab:window.GhostLabModel.defaults([id])};
}
function startBlank(){
  const p=blankProject();p.selectedId=p.patterns[0].id;
  remember();stopLoop();
  if(kit.some((s,i)=>!isStock(s,i))){kit=factory.slice();storeKit();}
  if(loopKit.some(Boolean)){loopKit=Array(M.LOOPS).fill(null);storeLoops();}
  kitRef=null;songCue=0;applyPatch(p);refreshSampler();if(reel)setReel(null);
  status('Blank project ready. Undo brings your work back.');
}
$('blank').onclick=()=>{
  if(kitBusy||loopBusy){status('Wait for samples to load.');return;}
  if(capture||deckBusy){status('Finish recording first.');return;}
  $('blankDialog').showModal();
};
$('blankCancel').onclick=()=>$('blankDialog').close();
$('blankCommit').onclick=()=>{$('blankDialog').close();startBlank();};
