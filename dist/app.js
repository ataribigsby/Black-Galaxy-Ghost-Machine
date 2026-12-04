'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const M=window.GhostMachineModel, {ROWS,COLS,emptyGrid}=M, STORAGE='starlite-patch-v1';
  const noteNames = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const definitions = [
    ['attack','Attack',0.005,1,0.005,0.015,'envelope',v => `${Math.round(v*1000)} ms`],
    ['decay','Decay',0.03,2,0.01,0.32,'envelope',v => `${v.toFixed(2)} s`],
    ['sustain','Sustain',0,1,0.01,0.22,'envelope',v => `${Math.round(v*100)}%`],
    ['release','Release',0.03,3,0.01,0.38,'envelope',v => `${v.toFixed(2)} s`],
    ['cutoff','Cutoff',0,1,0.001,0.73,'tone',v => `${Math.round(cutoffHz(v)).toLocaleString()} Hz`],
    ['resonance','Resonance',0.1,15,0.1,1.8,'tone',v => `${v.toFixed(1)} Q`],
    ['bass','Bass EQ',-12,12,0.5,1,'tone',v => `${v>0?'+':''}${v} dB`],
    ['treble','Treble EQ',-12,12,0.5,-1,'tone',v => `${v>0?'+':''}${v} dB`],
    ['delay','Echo',0,0.65,0.01,0.16,'space',v => `${Math.round(v*100)}%`],
    ['reverb','Reverb',0,0.8,0.01,0.18,'space',v => `${Math.round(v*100)}%`],
    ['swing','Swing',0,0.6,0.01,0,'space',v => `${Math.round(v*100)}%`],
    ['volume','Volume',0,1,0.01,0.55,'space',v => `${Math.round(v*100)}%`],
  ];
  const defaults = Object.fromEntries(definitions.map(d => [d[0],d[5]]));
  let pattern = emptyGrid(), settings = {...defaults}, bpm = 112, octave = 3, wave = 'triangle';
  let patterns=[{id:'first',name:'Night Transmission',grid:pattern,octave}],selectedId='first',song=['first'],mode='pattern',loop=true;
  let sourceMode='pattern',audioReady;
  let songBar=0, displayedBar=-1, scheduleDone=false, startToken=0;
  let undoProject = null, playing = false, starting = false, timer, step = 0, nextTime = 0, queue = [], displayedStep = -1;
  let ctx, input, lowpass, bass, treble, echo, feedback, echoWet, reverbWet, master, compressor;
  const voices = new Set(), cells = [], stepLabels = [];
  const lab=new window.GhostLab({onChange:()=>persist(),onBeforeChange:()=>remember(),status});
  function cutoffHz(v) { return 60 * Math.pow(300,v); }
  function status(message) { $('status').textContent = message; }
  function currentPattern(){return patterns.find(p=>p.id===selectedId);}
  function syncPattern(){const p=currentPattern();p.grid=pattern;p.octave=octave;}
  function snapshot(){syncPattern();return M.clone({version:3,patterns,selectedId,song,mode,sourceMode,loop,settings,bpm,wave,lab:lab.getState()});}
  function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(snapshot()));}catch{status('Browser storage unavailable. Save project to keep your work.');}}
  function validatePatch(p){return M.normalize(p,definitions);}
  function applyPatch(raw){
    const p=validatePatch(raw);stop();
    patterns=p.patterns;selectedId=p.selectedId;song=p.song;mode=p.mode;sourceMode=p.sourceMode;loop=p.loop;lab.setState(p.lab);
    pattern=currentPattern().grid;octave=currentPattern().octave;settings=p.settings;bpm=p.bpm;wave=p.wave;
    $('tempo').value=bpm;$('octave').value=octave;$('wave').value=wave;
    definitions.forEach(([id,,,,,,,format])=>{$(id).value=settings[id];$(`${id}Value`).value=format(settings[id]);});
    labelNotes();render();renderBank();renderSong();updateMode();updateAudio();persist();
  }
  function demoPattern() {
    const p=emptyGrid();
    // C major, A minor, F major, G major, with a rising melody.
    [[0,[0,4,7]],[4,[0,4,9]],[8,[0,5,9]],[12,[2,7,11]]].forEach(([s,notes])=>notes.forEach(n=>p[ROWS-1-n][s]=true));
    [[2,7],[3,9],[6,7],[7,4],[10,9],[11,7],[14,11],[15,7]].forEach(([s,n])=>p[ROWS-1-n][s]=true);
    return p;
  }
  function remember(){undoProject=snapshot();$('undo').disabled=false;}
  function renderCell(r,c) { const b=cells[r*COLS+c];b.classList.toggle('active',pattern[r][c]);b.setAttribute('aria-pressed',String(pattern[r][c])); }
  function render() { for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)renderCell(r,c); countNotes(); }
  function countNotes() { const n=pattern.flat().filter(Boolean).length;$('noteCount').textContent=`${n} NOTES TUNED`; }
  function labelNotes() {
    $('noteLabels').replaceChildren();
    for(let r=0;r<ROWS;r++) {
      const note=noteNames[(ROWS-1-r)%12]+(octave+(r===0?1:0)), label=document.createElement('span');
      label.textContent=note;label.className=note.includes('♯')?'':'natural';$('noteLabels').append(label);
      for(let c=0;c<COLS;c++)cells[r*COLS+c].setAttribute('aria-label',`${note}, step ${c+1}`);
    }
  }
  function renderBank(){
    $('patternSelect').replaceChildren();
    for(const p of patterns){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;$('patternSelect').append(option);}
    $('patternSelect').value=selectedId;$('patternName').value=currentPattern().name;
    $('deletePattern').disabled=patterns.length===1;
    $('newPattern').disabled=$('duplicatePattern').disabled=patterns.length>=M.MAX_PATTERNS;
  }
  function updateMode(){
    const tabs=['pattern','song','lab'],isSong=mode==='song',isLab=mode==='lab',screen=$('screen');
    screen.classList.toggle('song-mode',isSong);screen.classList.toggle('lab-mode',isLab);screen.dataset.mode=mode;
    screen.style.setProperty('--tab-offset',`${tabs.indexOf(mode)*100}%`);
    for(const name of tabs){
      const selected=name===mode,button=$(`${name}Mode`),panel=$(`${name}Panel`);
      button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
      panel.setAttribute('aria-hidden',String(!selected));panel.inert=!selected;
    }
    $('modeCaption').textContent=isLab?'BEND THE SIGNAL':isSong?'ARRANGE YOUR SIGNAL':'PROGRAM YOUR PATTERNS';
    $('modeHelp').textContent=isLab?'Patch the finished mix through effects. Press Play and experiment.':isSong?'Add patterns from the bank. Arrange the cards to write your song.':'Tap a square to tune a note. Drag to paint a melody.';
    $('demo').hidden=mode!=='pattern';$('clear').hidden=isLab;$('clear').textContent=isSong?'CLEAR SONG':'CLEAR';
    $('octave').disabled=mode!=='pattern';$('songLoop').checked=loop;$('labSource').value=sourceMode;
    if(isLab){requestAnimationFrame(()=>lab.draw());setTimeout(()=>lab.draw(),520);}
  }
  function switchMode(next){
    if(mode===next)return;endPaint();syncPattern();
    // Entering the Lab leaves the current transport running for live processing.
    if(next!=='lab'&&sourceMode!==next){stop();sourceMode=next;}
    mode=next;if(mode==='song'&&!playing)renderSong();updateMode();persist();
    status(mode==='lab'?'Lab ready. Patch OUT to IN while your pattern or song plays.':mode==='song'?'Song mode. Add patterns in the order you want to hear them.':'Pattern mode. Choose a pattern or create a new one.');
  }
  function selectPattern(id){
    endPaint();syncPattern();stop();selectedId=id;pattern=currentPattern().grid;octave=currentPattern().octave;
    $('octave').value=octave;labelNotes();render();renderBank();persist();
  }
  function makePattern(copy){
    if(patterns.length>=M.MAX_PATTERNS)return;remember();syncPattern();
    const id=crypto.randomUUID(),name=copy?`${currentPattern().name.slice(0,33)} copy`:`Pattern ${patterns.length+1}`;
    patterns.push({id,name,grid:copy?M.clone(pattern):emptyGrid(),octave});selectPattern(id);
    $('patternName').focus();$('patternName').select();status(copy?'Pattern copied. Give it a name and make it your own.':'New pattern ready. Name it and tune your notes.');
  }
  function mutateSong(action,message){remember();stop();syncPattern();action();renderSong();persist();status(message);}
  function addBar(id){if(song.length>=M.MAX_BARS){status('The song is full: 256 bars.');return;}mutateSong(()=>song.push(id),'Pattern added to the end of your song.');}
  function renderSong(){
    $('songBank').replaceChildren();$('songTimeline').replaceChildren();
    $('bankCount').textContent=`${patterns.length} ${patterns.length===1?'PATTERN':'PATTERNS'}`;
    $('songPosition').textContent=`${song.length} ${song.length===1?'BAR':'BARS'}`;
    for(const p of patterns){
      const button=document.createElement('button');button.className='bank-card';button.setAttribute('aria-label',`Add ${p.name} to song`);button.disabled=song.length>=M.MAX_BARS;
      const name=document.createElement('strong');name.textContent=p.name;
      const detail=document.createElement('small');detail.textContent=`${p.grid.flat().filter(Boolean).length} notes · C${p.octave}–C${p.octave+1}`;
      const plus=document.createElement('span');plus.className='add-mark';plus.textContent='+';plus.setAttribute('aria-hidden','true');
      button.append(name,detail,plus);button.addEventListener('click',()=>addBar(p.id));$('songBank').append(button);
    }
    if(!song.length){const empty=document.createElement('div');empty.className='empty-song';const title=document.createElement('strong');title.textContent='NO SIGNAL. YET.';const hint=document.createElement('span');hint.textContent='Tap a pattern above to add the first bar.';empty.append(title,hint);$('songTimeline').append(empty);return;}
    song.forEach((id,index)=>{
      const p=patterns.find(p=>p.id===id),card=document.createElement('div');card.className='song-bar';card.draggable=true;card.dataset.index=index;card.setAttribute('role','listitem');card.setAttribute('aria-label',`Bar ${index+1}: ${p.name}`);
      const number=document.createElement('span');number.className='bar-number';number.textContent=`BAR ${String(index+1).padStart(2,'0')}`;
      const name=document.createElement('strong');name.textContent=p.name;name.title=p.name;
      const mini=document.createElement('div');mini.className='mini-pattern';mini.setAttribute('aria-hidden','true');
      for(let c=0;c<COLS;c++){const stick=document.createElement('span');stick.style.setProperty('--height',`${p.grid.reduce((n,row)=>n+Number(row[c]),0)/ROWS*100}%`);mini.append(stick);}
      const actions=document.createElement('div');actions.className='bar-actions';
      const action=(text,label,disabled,fn)=>{const b=document.createElement('button');b.textContent=text;b.setAttribute('aria-label',`${label} bar ${index+1}`);b.disabled=disabled;b.addEventListener('click',fn);actions.append(b);};
      action('Earlier','Move earlier',index===0,()=>move(index,index-1));action('Later','Move later',index===song.length-1,()=>move(index,index+1));
      action('Repeat','Repeat',song.length>=M.MAX_BARS,()=>mutateSong(()=>song.splice(index+1,0,id),'Bar repeated.'));
      action('Remove','Remove',false,()=>mutateSong(()=>song.splice(index,1),'Bar removed. Your original pattern is still in the bank.'));
      const progress=document.createElement('div');progress.className='bar-progress';card.append(number,name,mini,actions,progress);
      card.addEventListener('dragstart',e=>{if(e.target.closest('button')){e.preventDefault();return;}e.dataTransfer.setData('text/plain',String(index));e.dataTransfer.effectAllowed='move';draggedBar=index;});
      card.addEventListener('dragover',e=>{if(draggedBar===null)return;e.preventDefault();e.dataTransfer.dropEffect='move';card.classList.add('drag-over');});
      card.addEventListener('dragleave',()=>card.classList.remove('drag-over'));
      card.addEventListener('drop',e=>{e.preventDefault();card.classList.remove('drag-over');if(draggedBar!==null&&draggedBar!==index)move(draggedBar,index);draggedBar=null;});
      card.addEventListener('dragend',()=>{draggedBar=null;document.querySelectorAll('.drag-over').forEach(c=>c.classList.remove('drag-over'));});
      $('songTimeline').append(card);
    });
  }
  let draggedBar=null;
  function move(from,to){mutateSong(()=>song=M.moveBar(song,from,to),'Song order updated.');}
  function showSongPosition(bar,s){
    if(displayedBar!==bar){
      document.querySelectorAll('.song-bar').forEach((card,i)=>{card.classList.toggle('is-playing',i===bar);card.style.setProperty('--progress','0%');});displayedBar=bar;
    }
    const card=$('songTimeline').children[bar];if(card)card.style.setProperty('--progress',`${(s+1)/COLS*100}%`);
    const p=patterns.find(p=>p.id===song[bar]);$('songPosition').textContent=`BAR ${bar+1} / ${song.length} · ${p?.name||''}`;
  }
  $('patternMode').addEventListener('click',()=>switchMode('pattern'));
  $('songMode').addEventListener('click',()=>switchMode('song'));
  $('labMode').addEventListener('click',()=>switchMode('lab'));
  $('labSource').addEventListener('change',()=>{stop();sourceMode=$('labSource').value;persist();status('Playback source changed. Press Play to start.');});
  for(const name of ['pattern','song','lab'])$(`${name}Mode`).addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const tabs=['pattern','song','lab'],index=tabs.indexOf(mode),next=e.key==='Home'?'pattern':e.key==='End'?'lab':tabs[(index+(e.key==='ArrowRight'?1:2))%3];switchMode(next);$(`${next}Mode`).focus();}});
  $('patternSelect').addEventListener('change',()=>selectPattern($('patternSelect').value));
  $('patternName').addEventListener('focus',remember);
  $('patternName').addEventListener('input',()=>{const value=$('patternName').value.trim();if(value){currentPattern().name=value;$('patternSelect').selectedOptions[0].textContent=value;persist();}});
  $('patternName').addEventListener('blur',()=>{$('patternName').value=currentPattern().name;});
  $('newPattern').addEventListener('click',()=>makePattern(false));$('duplicatePattern').addEventListener('click',()=>makePattern(true));
  $('deletePattern').addEventListener('click',()=>{if(patterns.length===1)return;remember();stop();const old=selectedId;patterns=patterns.filter(p=>p.id!==old);song=song.filter(id=>id!==old);selectedId=patterns[0].id;pattern=currentPattern().grid;octave=currentPattern().octave;$('octave').value=octave;labelNotes();render();renderBank();renderSong();persist();status('Pattern and its song placements removed. Undo restores them.');});
  $('songLoop').addEventListener('change',()=>{stop();loop=$('songLoop').checked;persist();status(loop?'Song looping enabled.':'Song will play once, then stop.');});
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++) {
    const b=document.createElement('button');b.type='button';b.className=`cell${c%4===0?' beat':''}${noteNames[(ROWS-1-r)%12].includes('♯')?' sharp':''}`;
    b.dataset.row=r;b.dataset.col=c;b.tabIndex=r===ROWS-1&&c===0?0:-1;b.setAttribute('aria-pressed','false');
    $('grid').append(b);cells.push(b);
  }
  for(let c=0;c<COLS;c++){const label=document.createElement('span');label.textContent=String(c+1).padStart(2,'0');label.className=c%4===0?'beat':'';$('stepLabels').append(label);stepLabels.push(label);}
  for(const [id,label,min,max,increment,value,group,format] of definitions){
    const wrap=document.createElement('label');wrap.className='control';wrap.htmlFor=id;
    const name=document.createElement('span');name.textContent=label;
    const output=document.createElement('output');output.id=`${id}Value`;output.htmlFor=id;output.value=format(value);
    const slider=document.createElement('input');Object.assign(slider,{id,type:'range',min,max,step:increment,value});
    slider.addEventListener('input',()=>{settings[id]=Number(slider.value);output.value=format(settings[id]);updateAudio();persist();});
    wrap.append(name,output,slider);$(`${group}Controls`).append(wrap);
  }
  async function ensureAudio() {
    if(!ctx){
      const AudioContext=window.AudioContext||window.webkitAudioContext;
      if(!AudioContext)throw new Error('This browser does not support Web Audio. Try a current browser.');
      ctx=new AudioContext();input=ctx.createGain();lowpass=ctx.createBiquadFilter();lowpass.type='lowpass';
      bass=ctx.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=250;
      treble=ctx.createBiquadFilter();treble.type='highshelf';treble.frequency.value=2500;
      compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-16;compressor.knee.value=12;compressor.ratio.value=8;compressor.attack.value=0.003;compressor.release.value=0.2;
      master=ctx.createGain();input.connect(lowpass).connect(bass).connect(treble).connect(compressor);
      echo=ctx.createDelay(2);feedback=ctx.createGain();feedback.gain.value=0.28;echoWet=ctx.createGain();
      treble.connect(echo);echo.connect(feedback).connect(echo);echo.connect(echoWet).connect(compressor);
      const reverb=ctx.createConvolver(), length=Math.floor(ctx.sampleRate*2.2), impulse=ctx.createBuffer(2,length,ctx.sampleRate);
      for(let channel=0;channel<2;channel++){const data=impulse.getChannelData(channel);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/length,3);}
      reverb.buffer=impulse;reverbWet=ctx.createGain();treble.connect(reverb).connect(reverbWet).connect(compressor);
      master.connect(ctx.destination);audioReady=lab.attach(ctx,compressor,master);updateAudio(true);
    }
    if(ctx.state!=='running')await ctx.resume();
    await audioReady;
    if(ctx.state!=='running')throw new Error('Audio is paused by the browser. Press play again to enable sound.');
  }
  function updateAudio(immediate=false){
    if(!ctx)return;
    const t=ctx.currentTime;
    const set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,0.025);};
    set(lowpass.frequency,Math.min(cutoffHz(settings.cutoff),ctx.sampleRate*.45));set(lowpass.Q,settings.resonance);
    set(bass.gain,settings.bass);set(treble.gain,settings.treble);set(echoWet.gain,settings.delay);set(reverbWet.gain,settings.reverb);
    set(echo.delayTime,60/bpm*.75);set(master.gain,settings.volume*.7);
  }
  function note(row,time,gate,register=octave){
    // Independent oscillator and ADSR envelope per note allow chords and overlapping tails.
    const midi=M.pitch(row,register), osc=ctx.createOscillator(), amp=ctx.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(440*Math.pow(2,(midi-69)/12),time);
    const peak=.14, attackEnd=time+settings.attack, decayEnd=attackEnd+settings.decay;
    const releaseStart=Math.max(time+gate,attackEnd+.005), end=releaseStart+settings.release;
    const sustain=peak*settings.sustain;
    amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(peak,attackEnd);
    const releaseLevel=releaseStart>=decayEnd?sustain:peak+(sustain-peak)*(releaseStart-attackEnd)/settings.decay;
    amp.gain.linearRampToValueAtTime(releaseLevel,Math.min(decayEnd,releaseStart));
    amp.gain.setValueAtTime(releaseLevel,releaseStart);amp.gain.exponentialRampToValueAtTime(.0001,end);
    osc.connect(amp).connect(input);osc.start(time);osc.stop(end+.02);
    const voice={osc,amp};voices.add(voice);osc.onended=()=>{osc.disconnect();amp.disconnect();voices.delete(voice);};
  }
  function schedule(){
    if(!playing||scheduleDone)return;
    // Recover from a stalled tab without firing a backlog of notes.
    if(nextTime<ctx.currentTime-.1){nextTime=ctx.currentTime+.02;queue=[];}
    while(nextTime<ctx.currentTime+.1){
      const sixteenth=60/bpm/4, duration=sixteenth*(step%2===0?1+settings.swing:1-settings.swing);
      const source=sourceMode==='song'?patterns.find(p=>p.id===song[songBar]):currentPattern();
      if(!source){stop();return;}
      const grid=sourceMode==='song'?source.grid:pattern;
      for(let r=0;r<ROWS;r++)if(grid[r][step])note(r,nextTime,sixteenth*.85,source.octave);
      queue.push({step,bar:songBar,time:nextTime});nextTime+=duration;
      const cursor=M.advance(step,songBar,sourceMode,song.length,loop);step=cursor.step;songBar=cursor.bar;
      if(cursor.done){scheduleDone=true;queue.push({done:true,time:nextTime});break;}
    }
  }
  function showStep(s){
    if(s===displayedStep)return;
    if(displayedStep>=0){for(let r=0;r<ROWS;r++)cells[r*COLS+displayedStep].classList.remove('playhead');stepLabels[displayedStep].classList.remove('current');}
    displayedStep=s;
    if(s>=0){for(let r=0;r<ROWS;r++)cells[r*COLS+s].classList.add('playhead');stepLabels[s].classList.add('current');$('stepReadout').textContent=`${String(s+1).padStart(2,'0')} / 16`;}
  }
  function animate(){
    if(playing&&ctx){
      let latest=null;while(queue.length&&queue[0].time<=ctx.currentTime)latest=queue.shift();
      if(latest?.done){stop();status('Song finished. Press play to hear it again.');}
      else if(latest){showStep(latest.step);if(sourceMode==='song')showSongPosition(latest.bar,latest.step);}
    }
    lab.tick();requestAnimationFrame(animate);
  }
  async function start(){
    if(playing||starting)return;
    if(sourceMode==='song'&&!song.length){status('Add a pattern to the song before pressing play.');return;}
    starting=true;const token=++startToken;$('play').disabled=true;
    try {await ensureAudio();if(token!==startToken)return;syncPattern();playing=true;step=0;songBar=0;scheduleDone=false;queue=[];nextTime=ctx.currentTime+.05;schedule();timer=setInterval(schedule,25);
      $('playText').textContent='STOP';$('playIcon').textContent='■';$('play').setAttribute('aria-label','Stop sequencer');$('powerLamp').classList.add('on');$('powerText').textContent='ON AIR';status(sourceMode==='song'?'On air. Playing your arranged patterns.':'On air. Edit notes and sound controls while the pattern loops.');
    }catch(e){status(e.message);}finally{starting=false;$('play').disabled=false;}
  }
  function stop(){
    ++startToken;playing=false;clearInterval(timer);queue=[];scheduleDone=false;showStep(-1);displayedBar=-1;
    document.querySelectorAll('.song-bar').forEach(card=>{card.classList.remove('is-playing');card.style.setProperty('--progress','0%');});
    $('songPosition').textContent=`${song.length} ${song.length===1?'BAR':'BARS'}`;
    if(ctx){const t=ctx.currentTime;for(const {osc,amp}of voices){amp.gain.cancelScheduledValues(t);amp.gain.setTargetAtTime(0,t,.008);try{osc.stop(t+.04);}catch{}}}
    $('playText').textContent='PLAY';$('playIcon').textContent='▶';$('play').setAttribute('aria-label','Start sequencer');$('powerLamp').classList.remove('on');$('powerText').textContent='STANDBY';$('stepReadout').textContent='01 / 16';
  }
  $('play').addEventListener('click',()=>{if(playing){stop();status('Stopped. Your pattern is ready for another spin.');}else start();});
  let painting=false, paintValue=false, visited=new Set();
  function focusCell(cell){cells.forEach(c=>c.tabIndex=-1);cell.tabIndex=0;cell.focus({preventScroll:true});}
  function paint(cell,audition=false){
    if(!cell?.classList.contains('cell')||visited.has(cell))return;
    visited.add(cell);const r=Number(cell.dataset.row),c=Number(cell.dataset.col);pattern[r][c]=paintValue;renderCell(r,c);countNotes();
    if(audition&&paintValue&&!playing)ensureAudio().then(()=>{if(!playing)note(r,ctx.currentTime+.01,.16);}).catch(e=>status(e.message));
  }
  $('grid').addEventListener('pointerdown',e=>{const cell=e.target.closest('.cell');if(!cell||e.button!==0)return;e.preventDefault();remember();painting=true;visited.clear();paintValue=!pattern[Number(cell.dataset.row)][Number(cell.dataset.col)];focusCell(cell);paint(cell,true);});
  window.addEventListener('pointermove',e=>{if(painting)paint(document.elementFromPoint(e.clientX,e.clientY));});
  function endPaint(){if(painting){painting=false;persist();}}
  window.addEventListener('pointerup',endPaint);window.addEventListener('pointercancel',endPaint);window.addEventListener('blur',endPaint);
  $('grid').addEventListener('click',e=>{if(e.detail!==0)return;const cell=e.target.closest('.cell');if(!cell)return;remember();visited.clear();paintValue=!pattern[Number(cell.dataset.row)][Number(cell.dataset.col)];paint(cell,true);persist();});
  $('grid').addEventListener('keydown',e=>{const cell=e.target.closest('.cell');if(!cell)return;let r=Number(cell.dataset.row),c=Number(cell.dataset.col);const moves={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};if(moves[e.key]){e.preventDefault();r=Math.max(0,Math.min(ROWS-1,r+moves[e.key][0]));c=Math.max(0,Math.min(15,c+moves[e.key][1]));focusCell(cells[r*COLS+c]);}});
  document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('input,select,button,textarea')){e.preventDefault();$('play').click();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){stop();status('Playback paused while the page is hidden. Press play to resume.');}});
  $('tempo').addEventListener('input',()=>{const n=Number($('tempo').value);if(Number.isFinite(n)&&n>=30&&n<=300){bpm=Math.round(n);updateAudio();persist();}});
  function commitTempo(){const n=Number($('tempo').value);bpm=$('tempo').value!==''&&Number.isFinite(n)?Math.max(30,Math.min(300,Math.round(n))):bpm;$('tempo').value=bpm;updateAudio();persist();}
  $('tempo').addEventListener('change',commitTempo);$('tempo').addEventListener('blur',commitTempo);
  $('wave').addEventListener('change',()=>{wave=$('wave').value;persist();});
  $('octave').addEventListener('change',()=>{octave=Number($('octave').value);syncPattern();labelNotes();persist();});
  $('clear').addEventListener('click',()=>{remember();if(mode==='song'){stop();song=[];renderSong();status('Song arrangement cleared. Undo brings it back.');}else{pattern=emptyGrid();render();status('Pattern cleared. Undo brings your notes back.');}persist();});
  $('demo').addEventListener('click',()=>{remember();pattern=demoPattern();render();persist();status('Night Transmission demo tuned in. Press play, then make it yours.');});
  $('undo').addEventListener('click',()=>{if(!undoProject)return;const previous=snapshot();applyPatch(undoProject);undoProject=previous;status('Last edit undone.');});
  $('save').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='black-galaxy-ghost-machine-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Project saved with all patterns, song order, and sound settings.');});
  $('load').addEventListener('click',()=>$('fileInput').click());
  $('fileInput').addEventListener('change',async()=>{const file=$('fileInput').files[0];if(!file)return;try{if(file.size>1000000)throw new Error('This project file is too large.');const p=validatePatch(JSON.parse(await file.text()));remember();applyPatch(p);status('Project loaded. Press play to tune in.');}catch(e){status(`Could not load project: ${e.message}`);}finally{$('fileInput').value='';}});
  pattern=demoPattern();syncPattern();labelNotes();render();renderBank();renderSong();updateMode();
  try{const saved=localStorage.getItem(STORAGE);if(saved){applyPatch(JSON.parse(saved));status('Your project is restored. Press play to tune in.');}}catch{status('Ready with the Night Transmission demo. Press play to begin.');}
  requestAnimationFrame(animate);
})();
