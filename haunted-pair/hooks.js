  // Doors the television and boombox use to reach the studio. Source: haunted-pair/hooks.js
  window.HauntedDrums={names:()=>M.drumNames.map((_,i)=>displayDrum(i)),async load(r,name,bytes){
    if(kitBusy)throw new Error('The drum machine is busy loading. Try again in a moment.');
    kitBusy=true;refreshSampler();
    try{const sample=await decodeSlot(name,bytes);remember();stopHits(r);kit=kit.slice();kit[r]=sample;storeKit();persist();}
    finally{kitBusy=false;selectDrum(r);}
  }};
  window.HauntedLoops={async take(name,bytes){
    if(loopBusy)throw new Error('Loops is busy loading. Try again in a moment.');
    const row=loopKit.findIndex(s=>!s);if(row<0)throw new Error('All 8 loops are full. Unload one in Loops first.');
    await takeLoops([new File([bytes],name)],row);const s=loopKit[row];
    if(!s)throw new Error('Loops could not use that part. Try a slightly longer one.');
    return {row:row+1,long:beatText(s.beats),bpm,pattern:currentPattern().name};
  }};
  // The Tape Deck's own loader finds the tempo, turns to "Stretch a loop" and matches the song. Undo brings the old tape back.
  window.HauntedTape={async take(name,bytes){
    if(capture||deckBusy)throw new Error('The Tape Deck is busy. Try again when it has stopped.');
    const was=reel;await loadTape(new File([bytes],name));
    if(!reel||reel===was)throw new Error('The Tape Deck could not use that part. Try a slightly longer one.');
    return {replaced:!!was};
  }};
  window.HauntedStudio={ready:()=>ensureAudio(),say:status,
    get ctx(){return ctx;},get out(){return master;},get mix(){return lab.engine.analyser;},get bpm(){return bpm;},get playing(){return playing;},
    get song(){const bars=M.songLength(song);return bars?{bars,seconds:bars*COLS*60/bpm/4}:null;},
    async rollSong(){                                          // plays the song once from the top, then back() puts things as they were
      stop();const was=[sourceMode,songCue,loop];if(sourceMode!=='song')switchMode('song');songCue=0;loop=false;
      const back=()=>{stop();[,songCue,loop]=was;if(was[0]!=='song')switchMode(was[0]);else{updateMode();renderSong();}persist();};
      await start();if(!playing||!queue.length){back();throw new Error('The song could not start.');}
      return {time:queue[0].time,seconds:M.songLength(song)*COLS*60/bpm/4,back};
    }};
