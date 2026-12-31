'use strict';
// THE SONG / PATTERN SWITCH beside Play. It alone decides what Play plays: `sourceMode`. The Pattern and Song
// tabs only decide what the Sequencer shows: `screenMode`. So a pattern can be written while the whole song plays.
function showPlays(){
  for(const [id,name] of [['hearSong','song'],['hearPattern','pattern']])$(id).setAttribute('aria-pressed',String(sourceMode===name));
  $('labSource').value=sourceMode;
}
function choosePlays(next){
  if(next===sourceMode)return;
  if(capture){showPlays();status('Finish recording before changing what plays.');return;}
  const resume=playing||starting;if(resume)stop();
  sourceMode=next;showPlays();persist();
  status(next==='pattern'?'Play now plays only the open pattern, “'+currentPattern().name+'”.':
    song.length?'Play now plays the whole song, from the marker at bar '+(songCue+1)+'.'+
      (screenMode==='pattern'&&!song.some(b=>b.id===selectedId)?' “'+currentPattern().name+'” is not in the song yet, so you won’t hear it there.':''):'Play now plays the song. Place a pattern in it first.');
  if(resume)restart();
}
// Start again once an earlier start, if one was still loading, has let go.
async function restart(){
  const token=startToken;
  while(starting){await new Promise(done=>setTimeout(done,20));if(token!==startToken)return;}
  start();
}
$('hearSong').onclick=()=>choosePlays('song');
$('hearPattern').onclick=()=>choosePlays('pattern');
$('labSource').addEventListener('change',()=>choosePlays($('labSource').value));

// Which step of the open pattern is sounding? In a song, the one its own block has reached. -1 means none.
function patternStep(){
  if(!playing||displayedStep<0)return -1;
  if(sourceMode==='pattern')return displayedStep;
  const p=currentPattern(),b=blockAt(p.id,displayedBar);
  return b?((displayedBar-b.at)%p.bars)*COLS+displayedStep:-1;
}
