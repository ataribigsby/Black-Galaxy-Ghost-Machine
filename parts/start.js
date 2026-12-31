'use strict';
// START: loaded last. Puts everything on screen and brings back the saved project.
for(const [field,,,,,value] of loopKnobs)$('loop-'+field).dataset.home=value;
bindDials($('studio'));bindDials($('volumeControls'));bindDials($('tape'));
$('screen').addEventListener('animationend',()=>{if(view==='lab')lab.draw();});

labelNotes();render();renderBank();renderSong();plugIn();updateMode();refreshSources();updateReelUI();
let startupKit,firstVisit=false;
const restoreWarning=()=>status('Tape unavailable here. Open a saved project to restore your take.');
try{
  const saved=JSON.parse(localStorage.getItem(STORAGE));
  if(saved){
    drumPanel=saved.drumPanel===true;loopPanel=!drumPanel&&saved.loopPanel===true;loopSaved=saved.loopSlots||null;if(saved.activeLoop>=0&&saved.activeLoop<M.LOOPS)activeLoop=Math.floor(saved.activeLoop);applyPatch(saved,true);startupKit=saved;
    if(['record','stretch'].includes(saved.deck?.side))deckSide=saved.deck.side;
    if(['direct','rack','drums'].includes(saved.deck?.out))tapeOut=saved.deck.out;
    if(saved.reelKey){
      deckBusy=true;updateReelUI();
      tapeStore().then(t=>{
        if(t?.key===saved.reelKey){reel=unpack({...t,...saved.trim});drawTape();}else restoreWarning();
      }).catch(restoreWarning).finally(()=>{deckBusy=false;persist();updateReelUI();});
    }
  }else{applyPatch(DEMO_SONG,true);firstVisit=true;}
}catch{status('Last session unavailable. Open a saved project to restore it.');}
if(typeof startupKit?.kitRef?.name==='string')kitRef=startupKit.kitRef;
kitRestore=restoreKit(startupKit?.kitKeys,startupKit?.kitInitialized===true);
loopRestore=firstVisit?loadDemo(true):restoreLoops(startupKit?.loopSlots);
cabinetReady=true;go('keys');go('home',true);
// The Ghost Veil only reads these. It has no way to change them.
window.SolidStudio?.attach({get ctx(){return ctx;},get meters(){return meters;},get playing(){return playing;},get step(){return displayedStep;},
  get running(){return !!loopNode||!!(capture&&capture.start);},get recording(){return !!capture&&!capture.end;},lab,model:window.GhostLabModel,
  score(){                                                  // the bar on the sequencer's screen: the one playing, or the open page
    const notes=[],hits=[],rows=M.drumNames.length;
    if(sourceMode==='song'){
      const bar=displayedBar>=0?displayedBar:Math.min(songCue||0,Math.max(0,M.songLength(song)-1));
      if(M.songLength(song))for(let c=0;c<COLS;c++){const now=M.songStep(song,patterns,bar,c);for(const k of now.notes.values())notes.push([c,k.r,Math.min(k.length,COLS-c)]);for(const r of now.hits.keys())hits.push([c,r,rows]);}
      return {steps:COLS,step:displayedStep,notes,hits};
    }
    const p=currentPattern(),page=displayedStep>=0?Math.floor(displayedStep/COLS):p.page||0,first=page*COLS;
    M.eachNote(p.grid,(key,r,c)=>{if(c<first+COLS&&c+key.length>first)notes.push([Math.max(0,c-first),r,Math.min(c+key.length,first+COLS)-Math.max(c,first)]);});
    p.hits.forEach((row,r)=>{for(let c=0;c<COLS;c++)if(row[first+c])hits.push([c,r,rows]);});
    return {steps:COLS,step:displayedStep>=0?displayedStep-first:-1,notes,hits};
  }});
window.GhostVeil?.attach({get ctx(){return ctx;},get meters(){return meters;},get settings(){return settings;},get mixer(){return mixer;},
  get playing(){return playing;},get step(){return displayedStep;},get bpm(){return bpm;},get passSteps(){return passSteps;},lab,model:window.GhostLabModel});
requestAnimationFrame(animate);

// Once the room is up, fetch the pictures that wait inside closed panels, so a panel never opens empty.
const waiting=[];
addEventListener('load',()=>{
  for(const src of [...Object.values(window.SEANCE_ART.img),...Object.values(window.RUMPLE_ART),'media/scratch-land.webp','media/scratch-port.webp','media/scratch-light.webp','media/daylight-day.webp','media/daylight-uv.webp','media/daylight-switches.webp']){
    const picture=new Image();picture.src=src;waiting.push(picture);
  }
});

// A shared course link opens the cabinet after the current project is restored.
function visitHellTrack(){
  if(location.hash==='#hell-track'){
    go('lab');
    window.HellEditor.openFirst();
  }else if($('hellTrack').open)$('hellTrack').close();
}
addEventListener('hashchange',visitHellTrack);
$('hellTrack').addEventListener('close',()=>{
  if(location.hash==='#hell-track')history.replaceState(history.state,'',location.pathname+location.search);
});
visitHellTrack();
