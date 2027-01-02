'use strict';
// TRANSPORT: starting the sound, the clock that plays every step, Play, Stop and the tempo.
async function ensureAudio() {
  if(!ctx){
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)throw new Error('This browser does not support Web Audio. Try a current browser.');
    // 'playback' keeps more sound ready in advance, so a busy moment on the computer doesn't become a crackle.
    // Notes answer a click about a twentieth of a second later in exchange.
    ctx=new AudioContext({latencyHint:'playback'});master=ctx.createGain();
    const length=Math.floor(ctx.sampleRate*2.2),impulse=roomSound=ctx.createBuffer(2,length,ctx.sampleRate);
    for(let channel=0;channel<2;channel++){const data=impulse.getChannelData(channel);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,3);}
    initBuses();master.connect(ctx.destination);audioReady=Promise.all([lab.attach(ctx,channelSound,master).then(()=>initMeters()),loadOrbit(ctx),loadFun(ctx)]);updateAudio(true);
  }
  if(ctx.state!=='running')await ctx.resume();
  await audioReady;
  if(ctx.state!=='running')throw new Error('Audio is paused by the browser. Press play again to enable sound.');
}

// Notes longer than a bar are watched while they sound. Shorten one, remove it, or open another pattern,
// and it stops, instead of ringing on for up to eight bars.
let longNotes=[];
function watchLong(voice,step,length){if(voice)longNotes.push({voice,step,length});}
function trimLong(){
  longNotes=longNotes.filter(n=>{
    const v=n.voice,t=ctx.currentTime,off=v.time+v.gate;
    if(v.stopping||t>=off)return false;
    const steps=n.length(),end=steps?v.time+M.gate(steps,n.step,bpm,settings.swing):0;
    if(end<off-.05&&t>=end){releaseVoice(v);return false;}
    return true;
  });
}

let passSteps=COLS,rideStep=0;
function schedule(){
  if(!playing||scheduleDone)return;
  if(nextTime<ctx.currentTime-.1){nextTime=ctx.currentTime+.02;queue=[];}
  // Give song playback more margin for a busy animation frame. Keep the shorter
  // scheduling window for live edits and tape synchronization.
  const horizon=sourceMode==='song'&&!capture ? .18 : .1;
  if(longNotes.length)trimLong();
  while(nextTime<ctx.currentTime+horizon){
    if(capture?.stopAll&&capture.end&&frame(nextTime)>=capture.end)return;
    const inSong=sourceMode==='song',source=currentPattern();
    if(inSong&&!song.length){stop();return;}
    if(inSong&&songBar>=M.songLength(song)){songBar=0;step=0;}
    // During a synchronized take, finish the pass at the boundary it started with.
    if(step===0||!capture?.sync)passSteps=inSong?COLS:M.span(source);
    if(step>=passSteps)step=0;
    const sixteenth=60/bpm/4,duration=sixteenth*(step%2===0?1+settings.swing:1-settings.swing);
    window.HellTrack?.clock({t:nextTime,first:rideStep===0,pos:(inSong?songBar*COLS+step:rideStep)/4,at:step/4,song:inSong?{bar:songBar,step}:undefined,bpm,rate:.25/duration,bars:source.bars});rideStep++;
    if(inSong){
      rideSong(songBar,step,nextTime,duration);
      const now=M.songStep(song,patterns,songBar,step);
      for(const [slot,key] of now.notes){
        if(key.run)continue;
        const voice=note(key.r,nextTime,M.gate(key.length,step,bpm,settings.swing),M.HIGH,key.velocity,instruments.find(i=>i.id===key.synth)||inst,key.ride),bar=songBar,at=step;
        if(key.length>COLS)watchLong(voice,at,()=>sourceMode==='song'&&M.songStep(song,patterns,bar,at).notes.get(slot)?.length||0);
      }
      for(const b of song){
        const p=songBar>=b.at&&songBar<b.at+b.bars&&patterns.find(p=>p.id===b.id);if(!p||!arpOf(p).on)continue;
        const played=(songBar-b.at)*COLS+step;playArp(p,played,played%M.span(p),nextTime,sixteenth,settings.swing,song.some(x=>x.vol&&x.id===p.id)?p.id:undefined);
      }
      for(let r=M.drumNames.length-1;r>=0;r--)if(now.hits.has(r))triggerHit(r,now.hits.get(r),nextTime,now.rides.get(r));
      if(step%2===0)scheduleLoops(M.songLoops(song,patterns,songBar,Math.floor(step/4)),step,nextTime);
    }
    if(!inSong&&!capture?.print)scheduleLoops(M.loopRuns(source,Math.floor(step/COLS),loopBars,Math.floor(step%COLS/4)),step%COLS,nextTime);
    const runs=!inSong&&arpOf(source).on;            // Arkadia Retrocade plays these notes instead
    if(runs)playArp(source,loopBars*COLS+step,step,nextTime,sixteenth,settings.swing);
    for(let r=0;!inSong&&!runs&&r<M.HEIGHT;r++){
      const key=source.grid[r][step];
      if(!key)continue;
      const voice=note(r,nextTime,M.gate(Math.min(key.length,passSteps-step),step,bpm,settings.swing),M.HIGH,key.velocity),id=selectedId,at=step;
      if(key.length>COLS)watchLong(voice,at,()=>sourceMode==='pattern'&&selectedId===id&&!arpOf(currentPattern()).on&&Math.max(0,Math.min(pattern[r][at]?.length||0,M.span(currentPattern())-at)));
    }
    for(let r=source.hits.length-1;!inSong&&r>=0;r--){
      const velocity=source.hits[r][step];if(velocity)triggerHit(r,velocity,nextTime);
    }
    if(step===0)notifyStart(nextTime);
    if(step%4===0)window.GhostCrunch.sync(lab,nextTime,step);
    queue.push({step,bar:songBar,time:nextTime});nextTime+=duration;
    if(step===passSteps-1){notifyEnd(nextTime);loopBars+=passSteps/COLS;}
    const cursor=M.advance(step,songBar,sourceMode,M.songLength(song),loop,passSteps);
    step=cursor.step;songBar=cursor.bar;
    if(cursor.done){
      if(capture?.sync&&capture.start){capture.end=frame(nextTime);capture.stopping=true;}
      endLoops(nextTime);scheduleDone=true;queue.push({done:true,time:nextTime});break;
    }
  }
}
function updateClock(){
  $('clock').textContent=stepNumber(Math.max(1,displayedStep+1))+' / '+(sourceMode==='song'?COLS:M.span(currentPattern()));
}
function paintPlayhead(){
  const now=patternStep(),local=now<0?-1:now-gridFirst();
  for(const cell of $('grid').querySelectorAll('.playhead'))cell.classList.remove('playhead');
  stepLabels.forEach((label,i)=>label.classList.toggle('current',i===local));
  if(local>=0&&local<gridCols){
    for(let i=0;i<gridRows;i++)cells[i*gridCols+local].classList.add('playhead');
  }
  barButtons.forEach((b,i)=>b.classList.toggle('running',i===Math.floor(now/COLS)));
  lightNotes();showHitColumn();showLoopColumn();
}
function showStep(s){
  if(s===displayedStep)return;
  displayedStep=s;
  lamps.forEach((lamp,i)=>lamp.classList.toggle('on',i===s%COLS));
  updateClock();
  if(screenMode==='pattern'||s<0){
    followBar();paintPlayhead();
    const now=patternStep();if(now>=0&&drumPanel)currentPattern().hits.forEach((row,i)=>{if(row[now])flashHit(i);});
  }
}
// One picture's worth of movement. A second screen calls this while the studio's own window is covered.
function oneFrame(){
  if(playing&&ctx){
    let latest=null;while(queue.length&&queue[0].time<=ctx.currentTime)latest=queue.shift();
    if(latest?.done){stop();status('Song finished. Press play to hear it again.');}
    else if(latest){if(sourceMode==='song')showSongPosition(latest.bar,latest.step);showStep(latest.step);}
  }
  lab.tick();meterTick();window.StudioAudioDebug?.tick();mixerTick();EqPanel.tick();tapeTick();loopTick();traceEnvelope();Cabinet.draw();roomMechanics.tick();window.SolidStudio?.tick();
}
function animate(){oneFrame();requestAnimationFrame(animate);}
async function start({valid,onStart}={}){
  if(playing||starting)return;
  if(sourceMode==='song'&&!song.length){status('Place a pattern in the song before pressing Play.');return;}
  hushPreview();starting=true;const token=++startToken;$('play').disabled=true;
  try {await Promise.all([ensureAudio(),kitRestore,loopRestore]);if(!capture?.print)await fitForPlay();if(token!==startToken||(valid&&!valid()))return;
    stopHearing();rideStep=0;loopBars=0;syncPattern();song=M.fitSong(song,patterns);playing=true;step=0;songBar=sourceMode==='song'&&songCue<M.songLength(song)?songCue:0;scheduleDone=false;queue=[];
    syncRigs();
    nextTime=ctx.currentTime+(sourceMode==='song'&&!capture ? .1 : .05);
    // The first schedule pass advances nextTime. Share beat one before that happens.
    onStart?.(nextTime);
    schedule();timer=setInterval(schedule,25);
    $('play').setAttribute('aria-pressed','true');syncConsole();
    if(!capture?.print)fitRest(token);if(reel?.match&&loopNode)playLoop();
  }catch(e){status(e.message);}finally{starting=false;$('play').disabled=false;}
}
function stop(){
  window.HellTrack?.clock({stop:true});
  if(capture && !capture.end)finishCapture(true);
  if(playing)Crate.stopTogether();
  forgetArps();stopHits();endRides();pendingHear=null;loopHeard=-1;if(ctx)endLoops();markHeard();previewToken++;previewVoice=null;
  window.GhostVeil?.hush();
  ++startToken;playing=false;clearInterval(timer);queue=[];scheduleDone=false;showStep(-1);displayedBar=-1;syncConsole();
  restSong();
  if(ctx)for(const voice of voices)releaseVoice(voice);
  longNotes=[];
  $('play').setAttribute('aria-pressed','false');
}

$('play').addEventListener('click',()=>{if(playing){if(capture?.sync){capture.stopAll=true;finishCapture();}else stop();}else start();});
$('stop').onclick=()=>{
  stopLoop();
  if(capture?.sync&&capture.start&&!capture.stopping){capture.stopAll=true;finishCapture();if(capture)return;}
  finishCapture(true);stop();
};
$('rewind').onclick=()=>{const resume=playing;songCue=0;markCue();stop();if(resume)start();else if(loopNode)playLoop();status('Back to the start.');};

$('faster').onclick=()=>{remember();$('tempo').value=bpm+1;commitTempo();};
$('slower').onclick=()=>{remember();$('tempo').value=bpm-1;commitTempo();};

// Space is always Play and Stop, whatever was clicked last. It only types a space in a text box.
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
  if(e.code!=='Space'||e.target.id==='printLoop'||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||
     e.target.closest?.('textarea,input:not([type=range],[type=checkbox],[type=number],[type=file]),[contenteditable=true]'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(type==='keydown'&&!e.repeat)$('play').click();
},true);
// A second screen in view counts as being watched.
function pauseHidden(){if(document.hidden&&!window.SecondScreens?.watching()&&(playing||loopNode||capture||loopHeard>=0)){finishCapture(true);stop();stopLoop();status('Playback paused while the page is hidden. Press play to resume.');}}
document.addEventListener('visibilitychange',pauseHidden);
$('tempo').addEventListener('focus',remember);$('tempo').addEventListener('input',()=>{const n=Number($('tempo').value);if(Number.isFinite(n)&&n>=30&&n<=300){bpm=Math.round(n);updateAudio();persist();}});
function commitTempo(){const n=Number($('tempo').value);bpm=$('tempo').value!==''&&Number.isFinite(n)?Math.max(30,Math.min(300,Math.round(n))):bpm;$('tempo').value=bpm;updateAudio();persist();}
$('tempo').addEventListener('change',commitTempo);$('tempo').addEventListener('blur',commitTempo);
