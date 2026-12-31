'use strict';
// A silent tap copies the user's existing signal and stamps it with the
// AudioContext frame number. Scheduled note times and cuts share this clock.
let capture=null,reel=null,loopNode=null,loopStarted=0,tapReady=null;
// THE TAPE DECK (RT-7). One reel, worked from two sides: record the studio, or stretch a loop.
// reel.a and reel.b are the cut, in seconds. reel.beat is how long one beat of the tape itself lasts,
// so the deck always knows the tape's own tempo. Speed comes from that tempo and never from the length
// of the pattern: a long loop stays long, and trimming never changes the speed.
//   match  follow the song's tempo;  speed  the hand-set speed, used when match is off
//   hold   keep the pitch;           from   how the tempo was found
//   cut    the splice switch is on "Cut";   other   the edges {a,b} its other position goes back to
let deckSide='record',tapeOut='direct',deckBusy=false,lastPaint=-1,loopTicket=0,tapeQueue=Promise.resolve();
let loopRun={speed:1},loopBpm=0,fitTimer=0,deckShown='',sentLoop=null;
const fading=new Set(),bakes=new Map(),wrap=(x,n)=>(x%n+n)%n;
const reelNotes=r=>({a:r.a,b:r.b,beat:r.beat,match:r.match,hold:r.hold,speed:r.speed,name:r.name,from:r.from,cut:!!r.cut,other:r.other||null,fit:r.match?r.hold?'keep':'pitch':r.hold?'':'pitch'});
const bareName=name=>name.replace(/\.[a-z0-9]{2,5}$/i,'');
// How many beats the cut holds. A hair off a whole number is a whole number.
function tapeBeats(r=reel){const n=(r.b-r.a)/r.beat,near=Math.round(n);return near>=1&&Math.abs(n-near)<.06?near:n;}
const tapeSpeed=(r=reel)=>r.match?(r.b-r.a)/(tapeBeats(r)*60/bpm):r.speed;
// The cut at another speed, rebuilt in the background worker the loops use.
function bakeTape(r,speed){
  const frames=Math.max(64,Math.round((r.b-r.a)/speed*r.buffer.sampleRate)),key=[r.key,r.a,r.b,r.hold,frames].join();
  if(!bakes.has(key)){
    const work=buildFit({buffer:r.buffer,a:r.a,b:r.b,fit:r.hold?'keep':'pitch',tune:0},bpm,frames);
    work.catch(()=>bakes.delete(key));bakes.set(key,work);while(bakes.size>5)bakes.delete(bakes.keys().next().value);
  }
  return bakes.get(key);
}
// Every change to the tape's speed or cut goes through here.
function setDeck(change,how='swap',quiet=false){
  if(!reel||capture||deckBusy)return;
  if(!quiet)remember();
  const was=reel;reel={...reel,...change};persist();updateReelUI();drawTape();
  clearTimeout(fitTimer);if(!loopNode)return;
  if(quiet&&!was.hold&&!reel.hold&&!reel.match&&loopRun.plain){ // a hand on the knob: the tape speeds up or slows down as it runs
    const t=ctx.currentTime,speed=tapeSpeed();Object.assign(loopRun,{pos:tapeAt(t),at:Math.max(t,loopRun.at),speed});
    loopNode.playbackRate.setTargetAtTime(speed,t,.05);
  }else if(quiet)fitTimer=setTimeout(()=>{if(loopNode)playLoop(how);},140);
  else playLoop(how);
}
async function loadTape(file){
  if(!file||capture||deckBusy)return;
  deckBusy=true;updateReelUI();let message;
  try{
    if(file.size>60000000)throw new Error('Choose a file under 60 MB.');
    const s=await decodeLoop(file.name.slice(0,200),new Uint8Array(await file.arrayBuffer())),{beats,b,from}=readBeats(s.bytes,s.name,s.buffer,256);
    const buffer=new AudioBuffer({numberOfChannels:2,length:s.buffer.length,sampleRate:s.buffer.sampleRate});
    for(let ch=0;ch<2;ch++)buffer.copyToChannel(s.buffer.getChannelData(Math.min(ch,s.buffer.numberOfChannels-1)),ch);
    remember();stopLoop();deckSide='stretch';
    setReel({buffer,a:0,b,beat:b/beats,match:true,hold:reel?.hold??true,speed:1,name:s.name,from});
    message='Loaded '+beatText(beats)+' at '+tempoText(60/reel.beat)+' BPM and matched to '+bpm+'.';
  }catch(e){message=e.message;}
  finally{deckBusy=false;updateReelUI();status(message);}
}
$('loadLoop').onclick=()=>{$('loopFile').value='';$('loopFile').click();};
$('loopFile').onchange=()=>loadTape($('loopFile').files[0]);
for(const type of ['dragover','dragleave','drop'])$('tape').addEventListener(type,e=>{
  if(!e.dataTransfer?.types.includes('Files'))return;
  e.preventDefault();$('tape').classList.toggle('dropping',type==='dragover');
  if(type==='drop')loadTape(e.dataTransfer.files[0]);
});
const frame=t=>Math.round(t*ctx.sampleRate);
async function makeTap(){
  if(ctx.audioWorklet && !tapReady){
    const code=`class Recorder extends AudioWorkletProcessor {
        constructor(){ super();this.live=true;this.n=0;this.port.onmessage=()=>this.live=false; }
        process(inputs){
          if(!this.live)return false;
          let src=inputs[0], length=src[0]?.length||128;
          if(!this.n){this.start=currentFrame;this.l=new Float32Array(2048);this.r=new Float32Array(2048);}
          if(src.length){this.l.set(src[0],this.n);this.r.set(src[1]||src[0],this.n);}
          this.n+=length;
          if(this.n>=2048){this.port.postMessage([this.start,this.l,this.r],[this.l.buffer,this.r.buffer]);this.n=0;}
          return true;
        }
      }registerProcessor("studio-reel",Recorder);`;
    const file=location.protocol==='file:';
    const url=file?'data:text/javascript;charset=utf-8,'+encodeURIComponent(code):URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    tapReady=ctx.audioWorklet.addModule(url).then(()=>true,()=>false).finally(()=>{if(!file)URL.revokeObjectURL(url)});
  }
  if(await tapReady)return new AudioWorkletNode(ctx,'studio-reel',{channelCount:2,channelCountMode:'explicit',outputChannelCount:[1]});
  return ctx.createScriptProcessor(2048,2,1);
}
const tempoText=n=>Math.abs(n-Math.round(n))<.06?String(Math.round(n)):n.toFixed(1);
function refreshSources(){
  const input=$('takeFrom'),old=input.value||'mix';
  const groups=[['The studio',[['mix','Everything you hear'],['source','Everything, no effects'],['synth','Synth, no effects'],['drums','Drums, no effects'],['loops','Loops, no effects']]],
    ['After one effect',lab.state.modules.map(m=>[m.id,window.GhostLabModel.label(m.id)])]];
  input.replaceChildren(...groups.filter(([,rows])=>rows.length).map(([label,rows])=>{const g=document.createElement('optgroup');g.label=label;g.append(...rows.map(([id,text])=>new Option(text,id)));return g;}));
  input.value=Array.from(input.options).some(o=>o.value===old)?old:'mix';markSource();
}
function radio(buttons,on){for(const b of buttons){const lit=on(b);b.setAttribute('aria-checked',String(lit));b.tabIndex=lit?0:-1;}if(![...buttons].some(b=>b.tabIndex===0))buttons[0].tabIndex=0;}
const markSource=()=>radio($('sourceKeys').children,b=>b.dataset.source===$('takeFrom').value);
const outKeys=[...$('tape').querySelectorAll('[data-out]')];
function takeName(){
  const from={mix:'',source:'',synth:' synth',drums:' drums',loops:' loops'}[$('takeFrom').value]??' '+$('takeFrom').selectedOptions[0].text;
  return (sourceMode==='song'?'Song':currentPattern().name)+from+' take';
}
// HOW A LOOP SITS WITH THE OPEN PATTERN. The loop is never squeezed to fit. This only says how the
// two lengths compare, and offers to change one of them.
function fitPlan(){
  const beats=tapeBeats(),bars=currentPattern().bars,want=bars*4,name='“'+currentPattern().name+'”',piece=reel.cut?'cut':'loop';
  if(!Number.isInteger(beats)){
    const cut=Math.max(1,Math.min(Math.round(beats),Math.floor((reel.buffer.duration-reel.a)/reel.beat+.06)));
    return {text:'This piece is '+beats.toFixed(1)+' beats long, so it won’t repeat in time.',cut,loose:true};
  }
  const long=beatText(beats);
  if(sourceMode==='song')return {text:long+' long. The song keeps playing underneath it.'};
  if(beats===want)return {text:'The '+piece+' and '+name+' are both '+long+' long.',good:true};
  let grow=0;
  if(beats%want===0){
    if(beats%4===0)for(let n=bars+1;n<=M.PAGES;n++)if(n%bars===0&&beats/4%n===0)grow=n;
    return {text:name+' plays '+beats/want+' times per '+piece+'.',grow,cut:want};
  }
  if(want%beats===0)return {text:'The '+piece+' is '+long+', so it plays '+want/beats+' times in '+name+'.',good:true};
  if(beats%4===0)for(let n=M.PAGES;n>bars;n--)if(n%bars===0&&n%(beats/4)===0)grow=n;
  let cut=beats>want?want:beats-1;while(want%cut)cut--;
  return {text:'The '+piece+' is '+long+' and '+name+' is '+barText(bars)+', so they drift apart.',grow,cut};
}
// Make the open pattern longer and repeat what is in it, so the music carries on to the new end.
function growPattern(bars){
  const p=currentPattern(),old=p.bars,edge=old*COLS,end=bars*COLS;if(bars<=old)return;
  remember();syncPattern();
  const spare=![...p.grid,...p.hits].some(row=>Object.keys(row).some(c=>+c>=edge));
  if(spare){
    for(const row of p.grid)for(const c of Object.keys(row).map(Number)){
      row[c].length=Math.min(row[c].length,edge-c);          // a held note already stopped where the pattern turned round
      for(let to=c+edge;to<end;to+=edge)row[to]={...row[c]};
    }
    for(const row of p.hits)for(const c of Object.keys(row).map(Number))for(let to=c+edge;to<end;to+=edge)row[to]=row[c];
  }
  for(const row of p.loops)if(!Object.keys(row).some(b=>+b>=old))for(let bar=old;bar<bars;bar++)if(row[bar%old])row[bar]=1;
  p.bars=bars;render(false);renderHits();showRanges();if(loopPanel)refreshLoops();persist();updateReelUI();
  if(loopNode)playLoop();
  status('“'+p.name+'” is now '+barText(bars)+'. '+(spare?'Its notes repeat to fill them.':'The notes already in those bars are kept.'));
}
$('fitGrow').onclick=()=>growPattern(+$('fitGrow').dataset.bars);
$('fitCut').onclick=()=>{
  const size=+$('fitCut').dataset.beats*reel.beat,b=Math.min(reel.buffer.duration,reel.a+size);
  setDeck({b},'top');
};
// THE SPLICE SWITCH. Cutting tape with a razor never threw the rest away: the piece hung by the machine
// until it was taped back. The recording here stays whole too, and the switch swaps between two sets of
// edges. Each position remembers its own, so moving the handles on one leaves the other alone.
const beatsIn=(a,b)=>tapeBeats({a,b,beat:reel.beat});
// Where the razor would cut: the last cut if it still fits the pattern, or else the length the plan suggests.
function razor(plan){
  const {a,b,beat,other,buffer}=reel;if(reel.cut)return {a,b};
  if(other&&(!plan.cut||currentPattern().bars*4%beatsIn(other.a,other.b)===0))return other;
  // With nothing to fit, as in a song or when the lengths already agree, the razor is still there:
  // it cuts to the open pattern's length, or else in half, on a bar line where there is one.
  const beats=beatsIn(a,b),want=currentPattern().bars*4,half=beats>=8?Math.floor(beats/8)*4:Math.floor(beats/2);
  const size=plan.cut||(beats>want?want:half),end=Math.min(buffer.duration,a+size*beat);
  return size&&end<b-.001?{a,b:end}:null;
}
function splice(cut){
  if(!reel||capture||deckBusy||!!reel.cut===cut)return;
  const {a,b}=reel,to=cut?razor(fitPlan()):reel.other;if(!to)return;
  setDeck({a:to.a,b:to.b,cut,other:{a,b}},'top');showSplice(cut);
}
$('spliceFull').onclick=()=>splice(false);$('spliceCut').onclick=()=>splice(true);
// The blade comes down and the loose piece drops away, or the piece rises and is taped back in.
function showSplice(cut){
  if(reduced.matches||view!=='tape')return;
  const began=performance.now(),take=reel.key,blade=$('blade'),edge=cut?reel.b:reel.other.b,down=$('track').clientHeight;
  if(cut){
    blade.style.left=edge/reel.buffer.duration*100+'%';blade.removeAttribute('hidden');
    blade.animate([{transform:'translate(14px,-40px) rotate(18deg)',opacity:0},{transform:'translate(9px,-14px) rotate(18deg)',opacity:1,offset:.25},{transform:`translate(-9px,${down-30}px) rotate(18deg)`,opacity:1,offset:.8},{transform:`translate(-11px,${down-20}px) rotate(18deg)`,opacity:0}],{duration:460,easing:'ease-in-out'}).onfinish=()=>blade.setAttribute('hidden','');
  }
  const run=drawTape.run={};
  const step=now=>{
    if(drawTape.run!==run)return;
    const x=Math.max(0,Math.min(1,(now-began-(cut?300:0))/260)),ease=x*x*(3-2*x);
    drawTape.part=cut?ease:1-ease;if(x===1||reel?.key!==take)drawTape.part=drawTape.run=null;
    drawTape();if(drawTape.run)requestAnimationFrame(step);
  };
  step(began);
}
function updateReelUI(){
  const armed=capture&&(!capture.start||frame(ctx.currentTime)<capture.start),finishing=!!capture?.stopping,busy=!!capture||deckBusy,none=!reel||busy;
  const root=$('tape');root.dataset.side=deckSide;
  for(const [id,side] of [['sideRecord','record'],['sideStretch','stretch']]){const b=$(id),on=side===deckSide;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;b.disabled=busy;if(on)$('tapeBody').setAttribute('aria-labelledby',id);}
  for(const el of root.querySelectorAll('[data-for]'))el.hidden=el.dataset.for!==deckSide;
  // The lit number is the step to do next.
  const now=capture?2:reel?4:deckSide==='record'?2:1;
  for(const el of root.querySelectorAll('[data-step]')){el.classList.toggle('now',+el.dataset.step===now);el.classList.toggle('later',!reel&&(+el.dataset.step>2||deckSide==='stretch'&&+el.dataset.step===2));}
  for(const el of [$('takeFrom'),$('sync'),...$('sourceKeys').children,$('loadLoop')])el.disabled=busy;
  for(const el of [$('audition'),$('trimIn'),$('trimOut'),$('snap'),$('wav'),$('erase'),$('toLoops'),$('deckSpeed'),$('deckMatch'),$('deckHold'),$('deckVary'),$('ownTempo'),$('tempoHalf'),$('tempoDouble'),$('spliceFull'),$('spliceCut')])el.disabled=none;
  $('record').disabled=deckBusy||finishing;$('record').setAttribute('aria-pressed',String(!!capture));
  $('record').lastChild.textContent=!capture?'Record':armed?'Cancel':finishing?'Finishing':'Stop recording';
  $('endTape').disabled=(!capture&&!loopNode)||finishing;
  $('audition').setAttribute('aria-pressed',String(!!loopNode));$('audition').lastChild.textContent=loopNode?'Playing':'Play tape';
  $('display').classList.toggle('recording',!!capture);
  $('trimArea').hidden=!reel||!!capture;$('head').hidden=!loopNode;
  $('tapeHint').textContent=!capture?$('sync').value==='bar'?'Starts the sequencer, waits for the first beat, and ends in time when you stop.':'Starts and stops the moment you press. Up to 60 seconds.':
    armed?'Waiting for the first beat…':finishing?'Finishing the pattern, so the loop ends in time.':capture.sync?'Recording. Stop whenever you like: it runs to the end of the pattern.':'Recording. Stop cuts right here.';
  if(capture){
    $('program').textContent=armed?'Armed':finishing?'Finishing':'Recording';
    $('title').textContent=armed?'Next downbeat':finishing?'Finishing pass…':capture.sync?'Pass '+Math.max(1,capture.pass):'Free capture';
  }else{
    syncConsole();
    if(!loopNode)$('counter').textContent=(reel?reel.b-reel.a:0).toFixed(2).padStart(5,'0');
    if(reel){
      const d=reel.buffer.duration;
      for(const id of ['trimIn','trimOut']){$(id).max=d;$(id).step=1/reel.buffer.sampleRate;}
      $('trimIn').value=reel.a;$('trimOut').value=reel.b;
      for(const [id,at] of [['trimIn',reel.a],['trimOut',reel.b]])$(id).setAttribute('aria-valuetext',at.toFixed(2)+' seconds');
      $('trimArea').style.left=reel.a/d*100+'%';$('trimArea').style.right=(1-reel.b/d)*100+'%';
    }
  }
  updateSpeedUI();
}
// The speed, the loop's own tempo, and how it sits with the pattern. Runs again when the tempo or pattern changes.
function updateSpeedUI(){
  const p=currentPattern();deckShown=[bpm,p.id,p.bars,p.name,sourceMode].join();
  const r=reel,own=r?60/r.beat:0,speed=r?tapeSpeed():1,semi=12*Math.log2(speed),loaded=r&&r.from!=='take';
  $('reelName').textContent=r?bareName(r.name):'';$('reelName').title=r?.name||'';
  $('loadLoop').classList.toggle('primary',!r);$('loadLoop').lastChild.textContent=loaded?'Load another':'Load a loop';
  $('tempoRow').hidden=!r;
  $('loopLength').textContent=r?beatWords(tapeBeats())+' at '+tempoText(own)+' BPM':'Or drop a sound file here';
  $('loopFrom').textContent=!r?'The deck works out its tempo and length.':{take:'Recorded here, so the tempo is exact.',file:'Tempo read from inside the file.',name:'Tempo read from the file’s name.',ear:'Worked out by listening. Change it if it’s wrong.',length:'No beat to hear, so this is a guess from its length.',you:'Tempo set by you.'}[r.from];
  if(document.activeElement!==$('ownTempo'))$('ownTempo').value=r?tempoText(own):'';
  $('tempoHalf').disabled=$('tempoHalf').disabled||own<40;$('tempoDouble').disabled=$('tempoDouble').disabled||own>200;
  $('deckSpeed').value=Math.max(-1,Math.min(1,Math.log2(speed)));$('deckSpeedValue').value=(speed*100).toFixed(Math.abs(speed*100-Math.round(speed*100))<.05?0:1)+'%';
  $('deckMatch').setAttribute('aria-pressed',String(!!r?.match));
  radio([$('deckHold'),$('deckVary')],b=>(b.id==='deckHold')===(r?.hold??true));
  const pitch=r&&!r.hold&&Math.abs(semi)>=.05?', pitch '+(semi>0?'up ':'down ')+Math.abs(semi).toFixed(1)+' semitones':'';
  $('speedNote').textContent=!r?'':r.match?(Math.abs(speed-1)<.0005?'Already at the song’s '+bpm+' BPM':tempoText(own)+' → '+bpm+' BPM')+pitch:Math.abs(speed-1)<.0005?'Running at its own '+tempoText(own)+' BPM. The song is '+bpm+'.':'Set by hand: '+tempoText(own*speed)+' BPM'+pitch+'. The song is '+bpm+'.';
  const plan=r&&!capture?fitPlan():null;
  $('tapeLength').textContent=capture?'':!r?deckSide==='record'?'Your recording appears here.':'Your loop appears here.':deckSide==='record'&&!plan.loose?beatWords(tapeBeats())+' long'+(Math.abs(speed-1)<.0005?'.':', playing at '+Math.round(speed*100)+'% speed.'):plan.text;
  $('tapeLength').classList.toggle('good',!!plan?.good);
  const grow=deckSide==='stretch'&&plan?.grow||0,mayCut=deckSide==='stretch'||plan?.loose,spare=plan?razor(plan):null,cut=mayCut&&(!spare||r.cut&&!grow)&&plan?.cut||0;
  $('fitGrow').hidden=!grow;$('fitGrow').dataset.bars=grow;$('fitGrow').textContent='Make pattern '+barText(grow);
  $('fitCut').hidden=!cut;$('fitCut').dataset.beats=cut;$('fitCut').textContent='Trim loop to '+beatText(cut);
  $('splice').hidden=!spare;
  if(spare){
    const full=r.cut?r.other:r;
    $('spliceFull').lastChild.textContent='Full '+beatWords(beatsIn(full.a,full.b));$('spliceCut').lastChild.textContent=(r.cut||r.other===spare?'Cut ':'Cut to ')+beatWords(beatsIn(spare.a,spare.b));
    radio([$('spliceFull'),$('spliceCut')],b=>(b.id==='spliceCut')===!!r.cut);
  }
  radio(outKeys,b=>b.dataset.out===tapeOut);
  $('outNote').firstChild.textContent={direct:'Straight to the speakers, to play along with.',rack:'Through '+playedSynths()[0].name+'’s cables in the Effects Lab.',drums:'Through the drums’ cables in the Effects Lab.'}[tapeOut];
  $('openLab').hidden=tapeOut==='direct';
  const sent=sentTo();$('toLoops').lastChild.textContent=sent<0?'Send to Loops':'Open in Loops';$('toLoops').classList.toggle('primary',!!r);
  syncDials($('tape'));
}
const beatWords=n=>Number.isInteger(n)?beatText(n):n.toFixed(1)+' beats';
function drawTape(){
  const canvas=$('waveform'),p=canvas.getContext('2d');
  if(canvas.clientWidth){const w=canvas.clientWidth*2,h=canvas.clientHeight*2;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
  const {width:w,height:h}=canvas;
  p.clearRect(0,0,w,h);p.fillStyle='#6fe7d22e';p.fillRect(0,h/2,w,2);
  if(capture||!reel)return;
  const {a,b,beat}=reel,d=reel.buffer.duration,x=t=>t/d*w;
  if(drawTape.key!==reel.buffer||drawTape.wide!==w){
    drawTape.key=reel.buffer;drawTape.wide=w;const data=reel.buffer.getChannelData(0),n=data.length,ink=drawTape.ink=new Float32Array(Math.floor(w/3));let top=.01;
    for(let i=0;i<ink.length;i++){for(let j=Math.floor(i*n/ink.length),end=(i+1)*n/ink.length;j<end;j++)ink[i]=Math.max(ink[i],Math.abs(data[j]));top=Math.max(top,ink[i]);}
    for(let i=0;i<ink.length;i++)ink[i]/=top;
  }
  // On "Cut" the loose pieces hang a little lower. "part" runs from 0, joined, to 1, apart.
  const {cut,other}=reel,part=drawTape.part??(cut?1:0),from=cut?reel:other,to=cut?other:reel,slant=h*.17;
  const loose=t=>!!other&&(t<from.a&&t>=to.a||t>=from.b&&t<to.b);
  drawTape.ink.forEach((v,i)=>{const t=(i+.5)*3/w*d,y=Math.max(1,v*h*.4),off=loose(t);p.globalAlpha=off?1-.68*part:t>=a&&t<b?1:.25;p.fillStyle='#8ff9da';p.fillRect(i*3,h/2-y+10+(off?part*h*.09:0),2.3,y*2);});
  p.globalAlpha=1;
  // Beats and numbered bars, counted from the start of the cut.
  const size=w/(canvas.clientWidth||w),count=Math.min(1024,Math.ceil((b-a)/beat-.06)),bars=count/4,every=bars>32?8:bars>16?4:bars>8?2:1;
  p.font='600 '+15*size+'px "Helvetica Neue",Arial,sans-serif';p.textBaseline='top';
  for(let i=0;i<count;i++){
    const at=x(a+i*beat);if(i%4&&bars>16)continue;
    p.fillStyle=i%4?'#c9fff02e':'#c9fff080';if(i)p.fillRect(at-1,0,i%4?1.5:2.5,h);
    if(i%4===0&&i/4%every===0){p.fillStyle='#d9fff3';p.fillText(i/4+1,at+(i?6:22)*size,2*size);}
  }
  // Every join is cut on a slant, as tape was, and spliced with a strip of pale tape.
  if(other)for(const t of [from.a,from.b]){
    if(t<=to.a+.001||t>=to.b-.001)continue;
    const slope=(x0,wide)=>{p.beginPath();p.moveTo(x0+slant-wide,0);p.lineTo(x0+slant+wide,0);p.lineTo(x0-slant+wide,h);p.lineTo(x0-slant-wide,h);p.closePath();p.fill();};
    p.fillStyle='#fff1cf';p.globalAlpha=.26*(1-part);slope(x(t),9*size);p.globalAlpha=.85*(1-part);slope(x(t),.7*size);
    p.globalAlpha=part;p.fillStyle='#0a1512';slope(x(t),4*size);
    p.globalAlpha=1;
  }
}
function notifyStart(t){
  if(!capture?.sync||capture.start||capture.end)return;
  capture.start=frame(t);capture.pass=1;
}
function notifyEnd(t){

  if(!capture?.sync||!capture.start||frame(t)<=capture.start)return;
  capture.edge=frame(t);
  if(capture.stopping||capture.edge-capture.start>=ctx.sampleRate*60){
    capture.stopping=true;capture.end=capture.edge;
  }
}
async function recordTake(print=null){
  if(capture){finishCapture();return;}
  if(deckBusy)return;
  const sync=!!print||$('sync').value==='bar';
  if(sync&&sourceMode==='song'&&!song.length){status('Place a pattern in the song, or choose Right away.');return;}
  // The previous take is kept for Undo until the next edit.
  deckBusy=true;updateReelUI();
  try{
    await ensureAudio();
    const tap=await makeTap(),id=$('takeFrom').value;
    const source=print?lab.engine.master:id==='mix'?lab.engine.analyser:id==='source'?dryMix:id==='synth'?synthBus:id==='drums'||id==='loops'?channelSound(id):lab.engine.units.get(id)?.output;
    if(!source)throw new Error('Choose an available recording source.');
    stopLoop();
    const take=capture={tap,source,id,sync,print,stopping:!!print,stopAll:!!print,name:takeName(),pass:0,start:sync?0:Math.max(1,frame(ctx.currentTime)),end:0,edge:0,blocks:[]};
    const push=(at,l,r)=>{
      if(take!==capture||!take.start||at+l.length<=take.start)return;
      take.blocks.push([at,l,r]);
      if(!take.end&&at+l.length-take.start>=ctx.sampleRate*(sync?125:60)){
        take.end=take.start+ctx.sampleRate*(sync?125:60);
      }
      if(take.end&&at+l.length>=take.end)commitTake(take);
    };
    if(tap.port)tap.port.onmessage=e=>push(...e.data);
    else tap.onaudioprocess=e=>push(frame(ctx.currentTime)-e.inputBuffer.length,e.inputBuffer.getChannelData(0).slice(),e.inputBuffer.getChannelData(1).slice());
    source.connect(tap);tap.connect(ctx.destination);
    if(sync){
      if(playing){
        const first=queue.find(q=>q.step===0&&q.time>ctx.currentTime);
        if(first)notifyStart(first.time);
        else if(scheduleDone){stop();status('Start a new pass to record this song.');}
      }else{await start();if(!playing)cancelTake();}
    }
    drawTape();
  }catch(e){if(capture)cancelTake();else print?.fail(e.message);status(e.message);}
  finally{deckBusy=false;updateReelUI();}
}
function clearTap(take){
  if(take.tap.port){take.tap.port.onmessage=null;take.tap.port.postMessage('done');}
  else take.tap.onaudioprocess=null;
  try{take.source.disconnect(take.tap);}catch{}
  take.tap.disconnect();capture=null;
}
function cancelTake(){
  if(!capture)return;
  const job=capture.print;
  clearTap(capture);updateReelUI();drawTape();status('Take cancelled.');
  job?.fail('Print cancelled.');
}
function finishCapture(immediate=false){
  const c=capture;if(!c||c.end)return;
  if(!c.start||frame(ctx.currentTime)<c.start){cancelTake();return;}
  c.stopping=true;
  if(!c.sync||immediate)c.end=frame(ctx.currentTime);
  else if(c.edge>frame(ctx.currentTime))c.end=c.edge;
  updateReelUI();
}
function commitTake(c){
  clearTap(c);
  const size=c.end-c.start;
  if(size>=Math.floor(ctx.sampleRate*.015)){
    const buffer=ctx.createBuffer(2,size,ctx.sampleRate);
    for(const [at,l,r] of c.blocks){
      const start=Math.max(0,c.start-at),end=Math.min(l.length,c.end-at);
      if(end<=start)continue;
      buffer.copyToChannel(l.subarray(start,end),0,Math.max(0,at-c.start));
      buffer.copyToChannel(r.subarray(start,end),1,Math.max(0,at-c.start));
    }
    if(c.print){stop();updateReelUI();c.print.done(buffer);return;}
    remember();setReel({buffer,a:0,b:buffer.duration,beat:60/bpm,match:c.sync,hold:true,speed:1,name:c.name,from:'take'});status('Take ready. Press Play tape to hear it.');
  }else{updateReelUI();drawTape();status('Take too short. Previous reel kept.');}
  if(c.stopAll)stop();
  c.print?.fail('The print ended early.');
}

const tapePath=()=>tapeOut==='rack'?rackIn:tapeOut==='drums'?drumInput:master;
// Where the tape is in its cut at a moment, in seconds from the start of the cut.
const tapeAt=t=>wrap(loopRun.pos+Math.max(0,t-loopRun.at)*loopRun.speed,loopRun.len);
function stopLoop(){
  loopTicket++;clearTimeout(fitTimer);
  if(loopNode){try{loopNode.stop();}catch{}loopNode=null;}
  for(const run of fading)try{run.node.stop();}catch{}
  updateReelUI();
}
// The start of the next bar the sequencer has not played yet, and how far into the music it is, in beats.
function nextBar(){
  const inSong=sourceMode==='song',steps=inSong?COLS:M.span(currentPattern()),pass=steps/4;
  const q=queue.find(q=>q.step%COLS===0&&q.time>ctx.currentTime+.01);
  if(q)return {time:q.time,beats:(inSong?q.bar*4:0)+q.step/4,pass};
  let s=step<steps?step:0,time=nextTime;for(;s%COLS;s++)time+=60/bpm/4*(s%2===0?1+settings.swing:1-settings.swing);
  return {time,beats:inSong?(songBar+s/COLS)*4:s%steps/4,pass};
}
// how: 'top'   from the start of the cut
//      'beat'  carry on from the same bar, at the song's new tempo
//      'swap'  change over at once, without losing the place
// While the sequencer runs, a matched tape comes in on the next bar, lined up with the pattern.
async function playLoop(how='top'){
  if(!reel||capture)return;
  const ticket=++loopTicket,r=reel;
  try{
    await ensureAudio();
    const tempo=bpm,speed=tapeSpeed(r),len=r.b-r.a,plain=!r.hold||Math.abs(speed-1)<.0005,buffer=plain?r.buffer:await bakeTape(r,speed);
    if(ticket!==loopTicket||!reel||capture)return;
    const old=loopNode&&loopRun,share=t=>tapeAt(t)/old.len,wait=playing&&!scheduleDone&&(r.match||$('sync').value==='bar');
    let at=ctx.currentTime+.02,pos=0;
    if(old&&(how==='swap'&&old.at<=at||how==='beat'&&!wait))pos=share(at)*len;
    else if(wait){
      const bar=nextBar(),beats=tapeBeats(r);at=bar.time;
      if(r.match){let n=bar.beats;if(old&&how!=='top')n+=Math.round((share(at)*beats-n)/bar.pass)*bar.pass;pos=wrap(n,beats)/beats*len;}
    }
    if(len-pos<1e-6)pos=0;
    const node=ctx.createBufferSource(),gain=ctx.createGain(),run={node,gain,at,pos,speed,len,plain};
    node.buffer=buffer;node.loop=true;
    if(plain){node.playbackRate.value=speed;node.loopStart=r.a;node.loopEnd=r.b;}
    if(pos>.001){gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(1,at+.004);}
    node.connect(gain).connect(tapePath());node.onended=()=>{node.disconnect();gain.disconnect();fading.delete(run);};
    node.start(at,plain?r.a+pos:pos/speed);
    // What was playing keeps sounding until the new one takes over.
    if(old)fading.add(old);
    for(const o of fading){o.gain.gain.cancelScheduledValues(at);o.gain.gain.setTargetAtTime(0,at,.003);try{o.node.stop(at+.03);}catch{}}
    loopNode=node;loopRun=run;loopStarted=at;loopBpm=tempo;updateReelUI();
  }catch(e){status(e.message);}
}
function tapeTick(){
  const p=currentPattern();
  if(view==='tape'&&deckShown!==[bpm,p.id,p.bars,p.name,sourceMode].join())updateSpeedUI();
  if(loopNode&&reel?.match&&loopBpm!==bpm){loopBpm=bpm;clearTimeout(fitTimer);fitTimer=setTimeout(()=>{if(loopNode)playLoop('beat');},250);}
  if(!ctx||(!capture&&!loopNode)||performance.now()-lastPaint<36)return;
  lastPaint=performance.now();
  const c=capture, now=frame(ctx.currentTime);
  let t=0;
  if(c){
    const active=c.start&&now>=c.start;
    if(active){
      t=(now-c.start)/ctx.sampleRate;
      if(c.edge&&now>=c.edge&&!c.end){c.pass++;c.edge=0;}
      if(!c.active||c.lastPass!==c.pass||c.finishing!==c.stopping){c.active=true;c.lastPass=c.pass;c.finishing=c.stopping;updateReelUI();}
    }
  }else if(loopNode&&reel){
    t=tapeAt(ctx.currentTime);
    $('head').style.left=100*t/loopRun.len+'%';
  }
  $('counter').textContent=t.toFixed(2).padStart(5,'0');

  if(view==='tape'&&c?.active&&c.blocks.length){
    const canvas=$('waveform'),p=canvas.getContext('2d'),{width:w,height:h}=canvas,latest=c.blocks[c.blocks.length-1][1];
    p.clearRect(0,0,w,h);p.beginPath();
    for(let i=0;i<w;i++)p.lineTo(i,h/2-latest[i]*h*.7);
    p.strokeStyle='#9af8db';p.lineWidth=2.5;p.stroke();
  }
}
// Move one edge of the cut. With Snap on it jumps by the tape's own beats, measured from the other edge.
function trim(which,delta){
  if(!reel)return;
  const {buffer,beat,a,b}=reel,d=buffer.duration,start=which==='a',fixed=start?b:a,min=Math.min(.02,d);
  let at=delta?(start?a:b)+delta:+$(start?'trimIn':'trimOut').value;
  const most=Math.floor((start?fixed:d-fixed)/beat+.06);
  if($('snap').checked&&most>=1)at=fixed+(start?-1:1)*beat*Math.max(1,Math.min(most,Math.round(Math.abs(at-fixed)/beat)));
  reel={...reel,[which]:start?Math.min(b-min,Math.max(0,at)):Math.max(a+min,Math.min(d,at))};
  updateReelUI();drawTape();
}
for(const [id,key] of [['trimIn','a'],['trimOut','b']]){
  const range=$(id);range.onpointerdown=remember;
  range.oninput=()=>trim(key);
  range.onchange=()=>{updateReelUI();if(loopNode)playLoop();persist();};
  range.onkeydown=e=>{
    if(!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(e.key))return;
    e.preventDefault();remember();
    trim(key,(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)*($('snap').checked?reel.beat:.01));
    range.onchange();
  };
}
// SEND TO LOOPS. The cut goes into the first empty row of the page on show, or the next page with room, whole file and all, so it can still be
// trimmed there. A hand-set speed, or a cut that ends between beats, is printed first, with silence
// up to the next beat, so nothing is ever sped up to fit.
const sendKey=()=>reel&&[reel.key,reel.a,reel.b,reel.beat,reel.match,reel.hold,reel.speed].join();
const sentTo=()=>sentLoop&&sentLoop.key===sendKey()?loopKit.findIndex(s=>s?.key===sentLoop.slot):-1;
async function tapeToLoops(){
  if(!reel||capture||deckBusy)return;
  const there=sentTo();
  if(there>=0){if(screenMode==='song')switchMode('pattern');activeLoop=there;go('keys');flipPanel('loops');refreshLoops();return;}
  if(loopBusy){status('Finishing the current load.');return;}
  const row=freeLoop(loopPage()*M.LOOP_ROWS);if(row<0){status(loopsFull);return;}
  const r=reel,key=sendKey(),speed=tapeSpeed(r);deckBusy=loopBusy=true;updateReelUI();
  let {buffer,a,b}=r,beats=tapeBeats(r),note;
  try{
    if(!Number.isInteger(beats)||!r.match&&Math.abs(r.speed-1)>=.0005){
      const done=await bakeTape(r,speed),sr=done.sampleRate,beat=60/bpm;
      beats=Math.max(1,Math.ceil(done.duration/beat-.06));
      buffer=new AudioBuffer({numberOfChannels:2,length:Math.round(beats*beat*sr),sampleRate:sr});
      for(let ch=0;ch<2;ch++)buffer.copyToChannel(done.getChannelData(ch).subarray(0,buffer.length),ch);
      a=0;b=buffer.duration;
    }
    if(beats>M.LOOP_BEATS)throw new Error('Loops hold up to '+barText(M.LOOP_BEATS/4)+'. Trim this one first.');
    const slot={name:bareName(r.name)+'.wav',bytes:waveFile(buffer),buffer,key:crypto.randomUUID(),a,b,beats,fit:r.hold?'keep':'pitch',tune:0,reverse:false,level:.8,pan:0};
    stopLoop();const kit=loopKit.slice();kit[row]=slot;loopBusy=false;seatLoops(kit,[row]);sentLoop={key,slot:slot.key};
    note='In Loops, at '+loopPlace(row)+'. It plays in every bar of “'+currentPattern().name+'”.';
  }catch(e){note=e.message;}
  finally{deckBusy=loopBusy=false;refreshLoops();updateReelUI();status(note);}
}
$('toLoops').onclick=tapeToLoops;
function setSide(side){
  if(side===deckSide||capture||deckBusy)return;
  deckSide=side;persist();updateReelUI();
  if(!reduced.matches)for(const el of $('tape').querySelectorAll('[data-for="'+side+'"]'))el.animate([{opacity:.1,transform:'translateY(-7px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
}
$('sideRecord').onclick=()=>setSide('record');$('sideStretch').onclick=()=>setSide('stretch');
// Arrow keys move between the choices in a group, as they do in any set of radio buttons.
for(const group of $('tape').querySelectorAll('[role=radiogroup],[role=tablist]'))group.addEventListener('keydown',e=>{
  const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key],keys=[...group.querySelectorAll('button')],i=keys.indexOf(e.target);
  if(!step||i<0)return;e.preventDefault();const next=keys[(i+step+keys.length)%keys.length];next.click();next.focus();
});
for(const b of $('sourceKeys').children)b.onclick=()=>{$('takeFrom').value=b.dataset.source;markSource();};
$('takeFrom').onchange=markSource;
for(const b of outKeys)b.onclick=()=>{
  tapeOut=b.dataset.out;if(loopNode){loopRun.gain.disconnect();loopRun.gain.connect(tapePath());}
  persist();updateReelUI();
};
$('openLab').onclick=()=>{lab.show(tapeOut==='drums'?'drums':'synth:'+playedSynths()[0].id);go('lab');};
$('deckMatch').onclick=()=>setDeck(reel.match?{match:false,speed:Math.max(.5,Math.min(2,tapeSpeed()))}:{match:true},playing?'beat':'swap');
$('deckHold').onclick=()=>{if(!reel.hold)setDeck({hold:true});};$('deckVary').onclick=()=>{if(reel.hold)setDeck({hold:false});};
for(const type of ['pointerdown','keydown','dblclick'])$('deckSpeed').addEventListener(type,()=>{if(!$('deckSpeed').disabled)remember();});
$('deckSpeed').oninput=()=>{const v=+$('deckSpeed').value;setDeck({match:false,speed:2**(Math.abs(v)<.02?0:v)},'swap',true);};
function setOwnTempo(tempo){
  if(!reel||!Number.isFinite(tempo)||tempo<20||tempo>400||Math.abs(60/tempo-reel.beat)<1e-6){updateSpeedUI();return;}
  setDeck({beat:60/tempo,from:'you'},'top');
}
$('ownTempo').onchange=()=>{const n=+$('ownTempo').value;$('ownTempo').blur();setOwnTempo(n);};
$('ownTempo').onkeydown=e=>{if(e.key==='Enter')$('ownTempo').blur();};
$('tempoHalf').onclick=()=>setOwnTempo(30/reel.beat);$('tempoDouble').onclick=()=>setOwnTempo(120/reel.beat);
addEventListener('resize',()=>{if(view==='tape'&&!capture)drawTape();});
$('sync').onchange=updateReelUI;
$('snap').onchange=()=>{if(reel&&$('snap').checked){remember();trim('b');persist();if(loopNode)playLoop();}};
$('record').onclick=()=>recordTake();
$('endTape').onclick=()=>capture?finishCapture():stopLoop();
$('audition').onclick=()=>loopNode?stopLoop():playLoop();
$('erase').onclick=()=>{if(reel){remember();stopLoop();setReel(null);status('Tape erased. Undo brings it back.');}};
$('patchBoard').addEventListener('rackchange',()=>{
  if(capture&&!['source','mix','synth','drums','loops'].includes(capture.id)&&!lab.state.modules.some(m=>m.id===capture.id))finishCapture(true);
  refreshSources();
});
