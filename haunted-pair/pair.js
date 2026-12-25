/* HAUNTED PAIR: the TV and boombox stand in the room and come forward together.
   The TV plays YouTube and marks a clip. The boombox receives it and shows its waveform. */
(()=>{
  const PLACES=/*PLACES*/{};
  // The sampler program serves this page on Fabian's Mac. Everywhere else, and with ?friend on the end, the TV is taped live.
  const HELPER=location.origin==='http://127.0.0.1:5810'&&!new URLSearchParams(location.search).has('friend')?'':null;
  const $=id=>document.getElementById(id),body=document.body;
  const photo=$('wideGear').parentNode,scene=$('scene'),pair=$('hauntPair'),lean=$('leanIn'),at=s=>lean.querySelector(s);
  const tall=matchMedia(document.querySelector('.photo source').media),calm=matchMedia('(prefers-reduced-motion:reduce)');
  const hits=document.createElement('div');hits.id='hauntHits';
  hits.innerHTML='<button type="button" id="hauntHit" aria-label="Television and boombox"></button>';scene.append(hits);
  const hit=$('hauntHit'),stand=at('.stand'),shelf=at('.shelf'),tape=at('.tape');
  // how each close-up picture is framed, in the units it was modelled in
  const FACE={tv:{w:6.9,low:-.1,high:9.3,body:6.2,turn:22},box:{w:8.6,low:-.1,high:6.5,body:8,turn:-22}};
  const face={tv:at('[data-face=tv]'),box:at('[data-face=box]')};
  let open=false,moving=[],finish=null;
  const spots=()=>tall.matches?PLACES.tall:PLACES.wide;
  const bounds=q=>{const x=q.map(p=>p[0]),y=q.map(p=>p[1]);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
  const put=(el,b)=>{el.style.left=b[0]*100+'%';el.style.top=b[1]*100+'%';el.style.width=(b[2]-b[0])*100+'%';el.style.height=(b[3]-b[1])*100+'%';};
  const on=(k,x,z,hw,hh)=>{const f=FACE[k],h=f.high-f.low;return[(x-hw)/f.w+.5,(f.high-z-hh)/h,(x+hw)/f.w+.5,(f.high-z+hh)/h];};

  /* ---------- standing in the room ---------- */
  function place(){
    const s=spots();put(pair,s.box);
    const t=bounds(s.spots.tube),b=s.box,w=b[2]-b[0],h=b[3]-b[1];
    put(pair.querySelector('.haunt-tube'),[(t[0]-b[0])/w,(t[1]-b[1])/h,(t[2]-b[0])/w,(t[3]-b[1])/h]);
    let x=0,y=0;for(let e=photo;e&&e!==scene;e=e.offsetParent){x+=e.offsetLeft;y+=e.offsetTop;}
    Object.assign(hits.style,{left:x+'px',top:y+'px',width:photo.offsetWidth+'px',height:photo.offsetHeight+'px'});
    put(hit,bounds([...s.spots.tv,...s.spots.box]));
    if(open)frame();
  }

  /* ---------- up close ---------- */
  function frame(){
    const head=document.querySelector('.top').getBoundingClientRect().bottom,floor=Math.min(innerHeight,Math.max(document.querySelector('.deck').getBoundingClientRect().top,innerHeight*.5));
    const W=stand.clientWidth||innerWidth,stack=innerWidth<=1000||innerWidth<innerHeight,back=at('.haunt-back');
    stand.classList.toggle('stack',stack);
    const home=stack?lean:at('.controls');if(back.parentNode!==home)home.prepend(back);
    const set=(k,u,cx,base)=>{const f=FACE[k];Object.assign(face[k].style,{width:f.w*u+'px',height:(f.high-f.low)*u+'px',left:cx-f.w*u/2+'px',top:base-f.high*u+'px'});};
    if(stack){
      back.style.top=head+4+'px';Object.assign(stand.style,{top:head+58+'px',height:floor-head-58+'px'});
      const inner=stand.clientWidth,a=Math.min(inner*.97/6.4,78),b=Math.min(inner*.97/8.2,62);
      const tv=a*5.9;set('tv',a,inner/2,tv);
      Object.assign(shelf.style,{left:'10px',width:inner-20+'px',top:tv+10+'px'});
      const low=tv+20+shelf.offsetHeight+b*5.1;set('box',b,inner/2,low);
      Object.assign(tape.style,{left:'10px',width:inner-20+'px',top:low+8+'px'});
    }else{
      Object.assign(stand.style,{top:'0px',height:floor+'px'});
      const wide=Math.min(1320,W*.94);Object.assign(shelf.style,{width:wide+'px',left:(W-wide)/2+'px'});
      const low=tape.hidden?0:tape.offsetHeight+6;Object.assign(tape.style,{width:wide+'px',left:(W-wide)/2+'px',top:floor-tape.offsetHeight-10+'px'});
      const top=floor-shelf.offsetHeight-10-low;shelf.style.top=top+'px';
      const ceiling=Math.max(head*.62,48),u=Math.min((top-ceiling)/5.35,W*.965/14.75),left=(W-14.55*u)/2;
      set('tv',u,left+3.1*u,top);set('box',u,left+(6.2+.35+4)*u,top);
    }
    const u=face.box.offsetWidth/FACE.box.w;at('.label').style.fontSize=.135*u+'px';drawWave();
  }
  const REST='translate(0px,0px) scale(1) perspective(1500px) rotateY(0deg)';
  function roomPose(k){                                        // the piece's place in the room, as a transform of its close-up
    const f=FACE[k],el=face[k],b=bounds(spots().spots[k]),r=hits.getBoundingClientRect(),s=stand.getBoundingClientRect(),u=el.offsetWidth/f.w;
    const size=(b[2]-b[0])*r.width/(f.body*Math.cos(22*Math.PI/180)*u),cx=r.left+(b[0]+b[2])/2*r.width,foot=r.top+b[3]*r.height;
    const ox=s.left+el.offsetLeft+el.offsetWidth/2,oy=s.top-stand.scrollTop+el.offsetTop+el.offsetHeight*.72,below=el.offsetHeight*.28+f.low*u;
    return `translate(${cx-ox}px,${foot-below*size-oy}px) scale(${size}) perspective(1500px) rotateY(${f.turn}deg)`;
  }
  function show(){
    finish?.();if(open||body.dataset.view!=='home')return;
    open=true;lean.hidden=false;stand.scrollTop=0;frame();
    const b=bounds([...spots().spots.tv,...spots().spots.box]);body.style.setProperty('--haunt',`${(b[0]+b[2])*50}% ${(b[1]+b[3])*50}%`);
    const from={tv:roomPose('tv'),box:roomPose('box')};body.classList.add('haunt-open');
    if(!calm.matches){
      moving=['tv','box'].map(k=>face[k].animate([{transform:from[k]},{transform:REST}],{duration:640,easing:'cubic-bezier(.22,.74,.22,1)'}));
      [shelf,tape].forEach(e=>e.animate([{opacity:0,transform:'translateY(24px)'},{opacity:0,transform:'translateY(24px)',offset:.45},{opacity:1,transform:'none'}],{duration:700,easing:'ease-out'}));
    }
    at('.haunt-back').focus({preventScroll:true});askHelper();
  }
  function hide(now=false){
    if(!open)return;
    if(finish){if(now===true)finish();return;}
    try{player?.pauseVideo?.();}catch{}clearInterval(watch);if(taping)taping.stop=true;hush();silence();
    moving.forEach(m=>m.cancel());moving=[];
    const done=()=>{lean.hidden=true;open=false;body.classList.remove('haunt-open');if(body.dataset.view==='home')hit.focus({preventScroll:true});};
    if(now===true||calm.matches)return done();
    const out=['tv','box'].map(k=>face[k].animate([{transform:REST},{transform:roomPose(k)}],{duration:340,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'}));
    const fade=[shelf,tape].map(e=>e.animate([{opacity:1},{opacity:0}],{duration:150,fill:'forwards'})),late=setTimeout(()=>finish?.(),450);
    finish=()=>{finish=null;clearTimeout(late);done();[...out,...fade].forEach(m=>m.cancel());};out[1].onfinish=()=>finish?.();
  }

  /* ---------- the television ---------- */
  const link=at('.link'),start=at('.start'),end=at('.end'),say=t=>{spoken=t;lean.querySelectorAll('.say').forEach(e=>e.textContent=t);};
  let spoken='';const FIRST='Paste a YouTube link, then press Watch.';
  let player=null,ready=false,shown=null,watch=0,helper=null,busy=false;
  const videoId=t=>(t.match(/^\s*(?:https?:\/\/)?(?:[\w-]+\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/)||[])[1]||null;
  const clock=t=>{const d=Math.round(t*10);return Math.floor(d/600)+':'+((d%600)/10).toFixed(1).padStart(4,'0');};
  const seconds=t=>/^\s*\d+(:\d{1,2}){0,2}(\.\d+)?\s*$/.test(t)?t.trim().split(':').reduce((a,p)=>a*60+Number(p),0):NaN;
  // YouTube's player code is fetched only when the first video is asked for
  const youtube=()=>window.YT?.Player?Promise.resolve():youtube.job||(youtube.job=new Promise((ok,no)=>{
    const before=window.onYouTubeIframeAPIReady,s=document.createElement('script');
    window.onYouTubeIframeAPIReady=()=>{before?.();ok();};s.src='https://www.youtube.com/iframe_api';
    s.onerror=()=>{youtube.job=null;s.remove();no(new Error('Could not reach YouTube. Check your internet connection.'));};document.head.append(s);
  }));
  async function tune(){
    const id=videoId(link.value);
    if(!id)return say('That doesn’t look like a YouTube video link. Copy it from the address bar and try again.');
    if(id===shown)return player?.playVideo?.();
    say('Tuning in…');clearInterval(watch);
    try{await youtube();}catch(e){return say(e.message);}
    if(shown)start.value=end.value='';
    shown=id;at('.screen').hidden=false;
    const hint=()=>say('Play to where your clip begins and press Set start. Do the same with Set end.');
    if(player){if(ready){player.loadVideoById(id);hint();}return;}
    player=new YT.Player(at('.screen').firstElementChild,{width:'100%',height:'100%',videoId:id,playerVars:{playsinline:1,rel:0,autoplay:1},events:{
      onReady:()=>{ready=true;if(player.getVideoData?.().video_id!==shown)player.loadVideoById(shown);hint();},
      onError:()=>say('This video’s owner doesn’t allow it to play outside YouTube. You can still type the start and end times.')}});
  }
  function mark(box,name){
    if(!ready)return say('Choose a video first.');
    box.value=clock(player.getCurrentTime());
    const a=seconds(start.value),b=seconds(end.value);
    if(b>a)say(`Your clip is ${(b-a).toFixed(1)} seconds long. Hear it, or send it to the boombox.`);
    else if(end.value&&start.value)say('The end needs to come after the start.');
    else say(name==='start'?'Start is set. Play on, then press Set end.':'End is set. Now set the start.');
  }
  function range(){
    const a=seconds(start.value),b=seconds(end.value);
    if(!(b>a)){say('Set a start and an end first, like 1:12 and 1:16.5. The end comes after the start.');return null;}
    return[a,b];
  }
  function hear(){
    const r=range();if(!r)return;if(!ready)return say('Choose a video first.');
    silence();clearInterval(watch);player.seekTo(r[0],true);player.playVideo();const began=performance.now();
    watch=setInterval(()=>{const t=player.getCurrentTime();if(t>=r[1]&&performance.now()-began>400){player.pauseVideo();clearInterval(watch);}},50);
  }
  async function askHelper(){
    if(HELPER===null)return helper=false;
    try{helper=(await fetch(HELPER+'/list',{signal:AbortSignal.timeout(2500)})).ok;}catch{helper=false;}
    return helper;
  }
  async function send(){
    if(taping){taping.stop=true;return;}
    if(busy)return;
    if(!videoId(link.value))return say(FIRST);
    const r=range();if(!r)return;
    busy=true;at('.send').disabled=true;
    try{
      if(!await askHelper()){await tapeLive(r);return;}
      try{player?.pauseVideo?.();}catch{}
      say('Recording to tape… a new video can take a minute.');
      const title=(shown===videoId(link.value)&&player?.getVideoData?.().title)||'';
      const a=await fetch(HELPER+'/clip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:'https://www.youtube.com/watch?v='+videoId(link.value),start:String(r[0]),end:String(r[1]),name:title})});
      const d=await a.json();if(!a.ok)throw new Error(d.error||'The sampler could not record that.');
      const f=await fetch(HELPER+'/samples/'+encodeURIComponent(d.file));if(!f.ok)throw new Error('The clip was saved but could not be loaded.');
      await insert(await f.arrayBuffer(),d.file.replace(/\.wav$/i,'').trim());
      say(`On tape: ${clip.name}, ${clip.buffer.duration.toFixed(1)} seconds. Drag across the boombox’s window to choose a part.`);
      toTape();
    }catch(e){say(e.message==='Failed to fetch'?'Lost touch with the sampler. Is its Terminal window still open?':e.message);}
    finally{busy=false;at('.send').disabled=false;}
  }

  const toTape=()=>{if(stand.classList.contains('stack'))tape.scrollIntoView({behavior:calm.matches?'auto':'smooth',block:'end'});};

  /* ---------- taping the TV live, for anyone without the sampler ----------
     The browser shares this tab's own sound with the page, after asking. Nothing leaves the computer. */
  let shared=null,taping=null;
  const hush=()=>{shared?.getTracks().forEach(t=>t.stop());shared=null;};
  async function listen(){
    if(shared?.getAudioTracks().some(t=>t.readyState==='live'))return;
    if(!navigator.mediaDevices?.getDisplayMedia||/Mobi|Android|iPhone|iPad/.test(navigator.userAgent))throw new Error('This browser can’t tape the television. Use Chrome or Edge on a computer, or press Load a sound.');
    say('Your browser will ask to share this tab. Allow it, and keep tab audio switched on.');
    let s;
    try{s=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:1},audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},preferCurrentTab:true,selfBrowserSurface:'include',systemAudio:'exclude'});}
    catch(e){throw new Error(e.name==='NotAllowedError'?'Taping was not allowed. Press Send to boombox to be asked again.':'This browser can’t tape the television. Use Chrome or Edge on a computer, or press Load a sound.');}
    if(!s.getAudioTracks().length){s.getTracks().forEach(t=>t.stop());throw new Error('The picture was shared without its sound. Try again: choose this tab and switch on tab audio.');}
    shared=s;s.getTracks().forEach(t=>t.addEventListener('ended',()=>{if(shared===s){if(taping)taping.stop=true;hush();}}));
  }
  const REEL=`registerProcessor('haunt-tape',class extends AudioWorkletProcessor{
    constructor(){super();this.n=0;this.l=new Float32Array(4096);this.r=new Float32Array(4096);}
    process([i]){const l=i[0],r=i[1]||l;if(l){this.l.set(l,this.n);this.r.set(r,this.n);}else{this.l.fill(0,this.n,this.n+128);this.r.fill(0,this.n,this.n+128);}
      this.n+=128;if(this.n===4096){this.port.postMessage({end:currentFrame+128,l:this.l.slice(),r:this.r.slice()});this.n=0;}return true;}});`;
  async function tapeLive([a,b]){
    if(!ready||shown!==videoId(link.value))throw new Error('Press Watch first, so the video is on the screen.');
    if(b-a>120)throw new Error('Live taping runs in real time, so keep clips under two minutes.');
    await listen();
    sound=sound||new AudioContext({sampleRate:44100});await sound.resume();
    if(!listen.ready){const u=URL.createObjectURL(new Blob([REEL],{type:'text/javascript'}));await sound.audioWorklet.addModule(u);URL.revokeObjectURL(u);listen.ready=true;}
    const job=taping={stop:false},key=at('.send');key.textContent='Stop taping';key.disabled=false;
    silence();clearInterval(watch);$('stop').click();             // anything else playing would end up on the tape
    const from=sound.createMediaStreamSource(new MediaStream(shared.getAudioTracks())),reel=new AudioWorkletNode(sound,'haunt-tape',{channelCount:2,channelCountMode:'explicit'}),mute=sound.createGain();
    mute.gain.value=0;from.connect(reel).connect(mute).connect(sound.destination);
    const chunks=[],pairs=[],lead=Math.max(0,a-1);let stalled=false;reel.port.onmessage=e=>chunks.push(e.data);
    try{
      if(player.isMuted?.())player.unMute();if(player.getVolume?.()<5)player.setVolume(60);
      player.pauseVideo();player.seekTo(lead,true);await new Promise(r=>setTimeout(r,250));player.playVideo();
      const began=performance.now();
      while(!job.stop){
        await new Promise(r=>setTimeout(r,40));const t=player.getCurrentTime(),state=player.getPlayerState();
        if(state===1&&t>lead+.12&&t<b+3){pairs.push(sound.currentTime-t);say(t<a?'Rolling…':`Taping… ${Math.min(b-a,t-a).toFixed(1)} of ${(b-a).toFixed(1)} seconds.`);}
        else if(pairs.length&&state!==1&&state!==0)stalled=true;
        if(t>=b+.45||(state===0&&pairs.length))break;
        if(!pairs.length&&performance.now()-began>45000)throw new Error('The video didn’t start. If an advert is playing, let it finish and try again.');
      }
      if(job.stop)throw new Error('Taping stopped.');
      await new Promise(r=>setTimeout(r,250));
    }finally{
      try{player.pauseVideo();}catch{}reel.port.onmessage=null;from.disconnect();reel.disconnect();mute.disconnect();
      if(taping===job)taping=null;key.textContent='Send to boombox';
    }
    pairs.sort((x,y)=>x-y);const q=p=>pairs[Math.floor((pairs.length-1)*p)];
    if(stalled||q(.95)-q(.05)>.5)throw new Error('The video paused to load while taping. Try again now that it has loaded.');
    // line the tape up with the video's clock, keeping a little extra at each end
    const rate=sound.sampleRate,f0=chunks[0].end-4096,total=chunks.length*4096,spare=.2,first=Math.max(0,Math.round((q(.5)+a-spare)*rate)-f0),last=Math.min(total,Math.round((q(.5)+b+spare)*rate)-f0);
    if(last-first<200)throw new Error('Nothing reached the tape. Try again.');
    const out=sound.createBuffer(2,last-first,rate);let peak=0;
    ['l','r'].forEach((k,c)=>{const v=out.getChannelData(c);chunks.forEach((h,i)=>{const at=i*4096-first;for(let j=Math.max(0,-at);j<4096&&at+j<v.length;j++){v[at+j]=h[k][j];const m=Math.abs(h[k][j]);if(m>peak)peak=m;}});});
    if(peak<2e-4){hush();throw new Error('The tape came out silent. Try again: share this tab, with tab audio on, and check the video isn’t muted.');}
    const title=(player.getVideoData?.().title||'TV clip').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,60)||'TV clip';
    fit(out,title);say(`On tape: ${title}, ${out.duration.toFixed(1)} seconds. There is a little extra at each end for you to trim.`);toTape();
  }

  /* ---------- the boombox ---------- */
  const canvas=at('.window'),pen=canvas.getContext('2d'),playKeys=lean.querySelectorAll('.do-play');
  let clip=null,sound=null,voice=null,raf=0,sel={a:0,b:1},grip=null,past=[];
  const whole=()=>sel.a<=0&&sel.b>=1,secs=x=>(x*clip.buffer.duration).toFixed(2);
  async function insert(bytes,name){
    sound=sound||new AudioContext({sampleRate:44100});fit(await sound.decodeAudioData(bytes),name);
  }
  function fit(buffer,name){
    silence();past=[];clip={name,buffer};at('.label').textContent=name.length>17?name.slice(0,16).trim()+'…':name;
    at('.label').hidden=canvas.hidden=tape.hidden=false;choosing(false);sel={a:0,b:1};refresh();
  }
  async function loadFile(f){
    if(!f)return;if(f.size>2e8)return say('That file is very large. Choose one under 200 MB.');
    const name=f.name.replace(/\.[^.]+$/,'').slice(0,80)||'Sound';
    try{await insert(await f.arrayBuffer(),name);say(`On tape: ${name}, ${clip.buffer.duration.toFixed(1)} seconds. Drag across the boombox’s window to choose a part.`);toTape();}
    catch{say('That file isn’t a sound this browser can read. Try a WAV, MP3 or M4A.');}
  }
  function refresh(){at('.do-undo').disabled=!past.length;if(open)frame();else drawWave();}
  function change(buffer){past.push({buffer:clip.buffer,sel:{...sel}});if(past.length>12)past.shift();clip.buffer=buffer;clip.bars=0;sel={a:0,b:1};refresh();}
  function drawWave(head){
    if(!clip||!canvas.clientWidth)return;
    const d=devicePixelRatio||1,w=canvas.width=Math.round(canvas.clientWidth*d),h=canvas.height=Math.round(canvas.clientHeight*d),mid=h/2,step=Math.max(3,Math.round(3*d)),n=clip.buffer.length;
    const bars=Math.floor(w*.93/step);
    if(clip.bars!==bars){clip.bars=bars;clip.peaks=Array.from({length:bars},(_,i)=>{let p=0;const a=Math.floor(i*n/bars),b=Math.max(a+1,Math.floor((i+1)*n/bars)),hop=Math.max(1,Math.floor((b-a)/700));
      for(let c=0;c<clip.buffer.numberOfChannels;c++){const v=clip.buffer.getChannelData(c);for(let j=a;j<b;j+=hop)p=Math.max(p,Math.abs(v[j]||0));}return p;});}
    const top=Math.max(.05,...clip.peaks),x0=(w-bars*step)/2,span=bars*step,part=!whole();pen.fillStyle='#020908';pen.fillRect(0,0,w,h);
    if(part){pen.fillStyle='#1b6d5f5c';pen.fillRect(x0+sel.a*span,0,(sel.b-sel.a)*span,h);}
    clip.peaks.forEach((p,i)=>{const at=(i+.5)/bars,kept=at>=sel.a&&at<=sel.b,played=head!=null&&kept&&at<=head,y=Math.max(d,p/top*mid*.82);
      pen.fillStyle=played?'#fff1cf':kept?'#55eed4':'#2a6b60';pen.shadowBlur=kept?5*d:0;pen.shadowColor=played?'#ff9a3c':'#14d9b6';pen.fillRect(x0+i*step,mid-y,Math.max(1,step*.6),y*2);});
    pen.shadowBlur=0;
    if(part){pen.fillStyle='#fff1cf';for(const e of [sel.a,sel.b])pen.fillRect(x0+e*span-d,0,2*d,h);}
  }
  const tell=()=>say(whole()?`The whole clip is selected, ${secs(1)} seconds.`:`Selected ${secs(sel.b-sel.a)} seconds. Play to hear it, or Trim to keep only this part.`);
  const where=e=>{const r=canvas.getBoundingClientRect(),m=r.width*.035;return Math.min(1,Math.max(0,(e.clientX-r.left-m)/(r.width-2*m)));};
  canvas.onpointerdown=e=>{
    if(!clip||e.button)return;e.preventDefault();silence();canvas.setPointerCapture(e.pointerId);
    const x=where(e),near=(e.pointerType==='touch'?16:8)/canvas.clientWidth,was={...sel};
    if(!whole()&&Math.abs(x-sel.a)<near)grip={fix:sel.b};else if(!whole()&&Math.abs(x-sel.b)<near)grip={fix:sel.a};else grip={fix:x,from:x};
    grip.was=was;
  };
  canvas.onpointermove=e=>{if(!grip)return;const x=where(e);if(grip.from!=null&&Math.abs(x-grip.from)<.012)return;grip.from=null;sel={a:Math.min(x,grip.fix),b:Math.max(x,grip.fix)};drawWave();tell();};
  const letGo=()=>{if(!grip)return;const tapped=grip.from!=null;grip=null;if(tapped||(sel.b-sel.a)*clip.buffer.duration<.01)sel={a:0,b:1};refresh();tell();};
  canvas.onpointerup=canvas.onpointercancel=letGo;
  canvas.onkeydown=e=>{                                         // arrows move the end, Shift and arrows the start
    if(!clip||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;e.preventDefault();silence();
    const by=(e.key==='ArrowLeft'?-1:1)*.01;if(e.shiftKey)sel.a=Math.min(sel.b-.01,Math.max(0,sel.a+by));else sel.b=Math.max(sel.a+.01,Math.min(1,sel.b+by));refresh();tell();
  };
  function silence(){
    cancelAnimationFrame(raf);const v=voice;voice=null;try{v?.stop();}catch{}
    playKeys.forEach(k=>{k.classList.remove('on');k.setAttribute('aria-pressed','false');});drawWave();
  }
  const EMPTY='No tape in yet. Mark a clip on the television and send it over.';
  function playClip(){
    if(!clip)return say(EMPTY);
    silence();clearInterval(watch);try{player?.pauseVideo?.();}catch{}sound.resume();
    const v=voice=sound.createBufferSource(),long=clip.buffer.duration,from=sel.a*long;v.buffer=clip.buffer;v.connect(sound.destination);const t0=sound.currentTime;v.start(0,from,(sel.b-sel.a)*long);
    v.onended=()=>{if(voice===v)silence();};playKeys.forEach(k=>{k.classList.add('on');k.setAttribute('aria-pressed','true');});
    const tick=()=>{drawWave((from+sound.currentTime-t0)/long);raf=requestAnimationFrame(tick);};tick();
  }
  function rebuilt(first,last,work){                            // a new recording made from part of this one
    const from=clip.buffer,b=sound.createBuffer(from.numberOfChannels,last-first,from.sampleRate);
    for(let c=0;c<from.numberOfChannels;c++){const v=from.getChannelData(c).slice(first,last);work(v);b.copyToChannel(v,c);}return b;
  }
  function trim(){
    if(!clip)return say(EMPTY);
    if(whole())return say('Drag across the boombox’s window first to choose the part to keep.');
    silence();const n=clip.buffer.length,a=Math.floor(sel.a*n),b=Math.max(a+2,Math.ceil(sel.b*n)),soft=Math.min(132,(b-a)>>2);   // 3 ms ramps stop clicks at a cut
    change(rebuilt(a,b,v=>{for(let i=0;i<soft;i++){if(a>0)v[i]*=i/soft;if(b<n)v[v.length-1-i]*=i/soft;}}));
    say(`Trimmed to ${secs(1)} seconds.`);
  }
  function normalize(){
    if(!clip)return say(EMPTY);
    let p=0;for(let c=0;c<clip.buffer.numberOfChannels;c++)for(const v of clip.buffer.getChannelData(c))if(Math.abs(v)>p)p=Math.abs(v);
    if(p<1e-5)return say('This clip is silent, so there is nothing to raise.');
    const g=.989/p,db=20*Math.log10(g);if(Math.abs(db)<.1)return say('This clip is already as loud as it can go without distorting.');
    silence();const keep={...sel};change(rebuilt(0,clip.buffer.length,v=>{for(let i=0;i<v.length;i++)v[i]*=g;}));sel=keep;refresh();
    say(`Normalized: ${db>0?'raised':'lowered'} ${Math.abs(db).toFixed(1)} dB, so the loudest moment sits just under the limit.`);
  }
  function undo(){const p=past.pop();if(!p)return;silence();clip.buffer=p.buffer;clip.bars=0;sel=p.sel;refresh();say('Undone.');}
  function wav(){
    const b=clip.buffer,ch=b.numberOfChannels,n=b.length,out=new DataView(new ArrayBuffer(44+n*ch*2)),word=(o,t)=>[...t].forEach((c,i)=>out.setUint8(o+i,c.charCodeAt(0)));
    word(0,'RIFF');out.setUint32(4,36+n*ch*2,true);word(8,'WAVEfmt ');out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,ch,true);out.setUint32(24,b.sampleRate,true);
    out.setUint32(28,b.sampleRate*ch*2,true);out.setUint16(32,ch*2,true);out.setUint16(34,16,true);word(36,'data');out.setUint32(40,n*ch*2,true);
    const data=Array.from({length:ch},(_,c)=>b.getChannelData(c));for(let i=0,o=44;i<n;i++)for(let c=0;c<ch;c++,o+=2)out.setInt16(o,Math.round(Math.max(-1,Math.min(1,data[c][i]))*32767),true);
    return new Uint8Array(out.buffer);
  }
  async function save(){
    if(!clip)return say(EMPTY);if(busy)return;busy=true;
    try{
      const bytes=wav(),name=clip.name.replace(/ edit( \d+)?$/,'')+' edit';
      if(await askHelper()){
        const text=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(new Blob([bytes]));});
        const a=await fetch(HELPER+'/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,wav:text})}),d=await a.json();
        if(!a.ok)throw new Error(d.error||'That could not be saved.');say(`Saved as “${d.file}” in your samples folder.`);
      }else{
        const u=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'})),l=document.createElement('a');l.href=u;l.download=name+'.wav';l.click();setTimeout(()=>URL.revokeObjectURL(u),9000);say('Saved to your downloads.');
      }
    }catch(e){say(e.message);}finally{busy=false;}
  }
  // choosing which drum gets the clip
  function choosing(v){
    at('.pick').hidden=!v;at('.tools').hidden=v;
    if(v)at('.drums').replaceChildren(...window.HauntedDrums.names().map((n,i)=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=()=>load(i,n);return b;}));
    if(open)frame();
  }
  function toDrums(){
    if(!clip)return say(EMPTY);
    if(clip.buffer.duration>30)return say('That’s long for a drum. Trim it to 30 seconds or less first.');
    silence();choosing(true);say('Choose which drum should play this clip. It replaces that drum’s sound, and Undo at the top brings the old one back.');
    at('.drums button').focus({preventScroll:true});if(stand.classList.contains('stack'))tape.scrollIntoView({block:'end'});
  }
  async function load(i,n){
    try{await window.HauntedDrums.load(i,clip.name.slice(0,120)+'.wav',wav());choosing(false);say(`${n} now plays your clip. Press Open drums to use it in a beat.`);at('.do-open').hidden=false;frame();}
    catch(e){say(e.message);}
  }

  /* ---------- connections ---------- */
  put(at('.face-on .haunt-tube'),on('tv',-.82,2.95,1.83,1.52));put(at('.screen'),on('tv',-.82,2.95,1.79,1.48));
  put(canvas,on('box',0,3.22,1.315,.315));put(at('.label'),on('box',0,2.31,.78,.105));
  ['.key-play','.key-stop','.key-trim','.key-loud','.key-save','.key-drum'].forEach((s,i)=>put(at(s),on('box',-.96+i*.384,.73,.165,.19)));
  hit.onclick=show;at('.haunt-back').onclick=()=>hide();
  at('.controls').onsubmit=e=>{e.preventDefault();tune();};
  link.addEventListener('paste',()=>setTimeout(()=>{if(videoId(link.value))tune();}));
  at('.set-start').onclick=()=>mark(start,'start');at('.set-end').onclick=()=>mark(end,'end');at('.hear').onclick=hear;at('.send').onclick=send;
  const press=(q,f)=>lean.querySelectorAll(q).forEach(b=>b.onclick=f);
  press('.do-play',e=>e.currentTarget.classList.contains('toggle')&&voice?silence():playClip());press('.key-stop',silence);
  const file=at('.sound-file');press('.do-load',()=>{file.value='';file.click();});file.onchange=()=>loadFile(file.files[0]);
  // a sound file can be dropped anywhere while the pair is up close
  addEventListener('dragover',e=>{if(open&&e.dataTransfer?.types.includes('Files'))e.preventDefault();});
  addEventListener('drop',e=>{if(open&&e.dataTransfer?.files.length){e.preventDefault();loadFile(e.dataTransfer.files[0]);}});
  press('.do-trim',trim);press('.do-loud',normalize);press('.do-save',save);press('.do-drum',toDrums);press('.do-undo',undo);
  press('.pick-no',()=>{choosing(false);tell();});press('.do-open',()=>{hide(true);$('nav').querySelector('[data-target=keys]').click();$('drumPanelKey').click();});
  // pointing at a small key says what it does
  lean.querySelectorAll('.keycap').forEach(k=>{let kept=null;k.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;kept=spoken;say(k.title);});
    k.addEventListener('pointerleave',()=>{if(kept!=null&&spoken===k.title)say(kept);kept=null;});});
  document.querySelector('.brand').addEventListener('click',()=>hide());
  lean.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation();});   // typing here never plays the sequencer
  addEventListener('keydown',e=>{if(e.key==='Escape'&&open&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopPropagation();hide();}},true);
  new MutationObserver(()=>{if(body.dataset.view!=='home')hide(true);else place();}).observe(body,{attributes:true,attributeFilter:['data-view']});
  new ResizeObserver(place).observe(photo);addEventListener('resize',place);tall.addEventListener('change',place);
  say(FIRST);place();
  window.HauntedPair={show,hide,get open(){return open;},get clip(){return clip;},get player(){return player;},insert};
})();
