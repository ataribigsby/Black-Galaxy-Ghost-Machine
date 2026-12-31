/* HAUNTED PAIR: the TV and boombox stand in the room and come forward together.
   The TV plays YouTube and marks a clip. The boombox, in boombox.js, receives it. */
(()=>{
  const PLACES={"wide": {"box": [0.32924641148325356, 0.08767268862911792, 0.7532894736842105, 0.5074388947927737], "spots": {"tv": [[0.35549, 0.24026], [0.52051, 0.25104], [0.52051, 0.49892], [0.35549, 0.50224]], "tube": [[0.37045, 0.27217], [0.46984, 0.27766], [0.46984, 0.42913], [0.37045, 0.42875]], "box": [[0.52461, 0.26939], [0.74265, 0.25672], [0.74265, 0.50534], [0.52461, 0.50088]], "wave": [[0.59341, 0.32524], [0.66492, 0.3225], [0.66492, 0.35392], [0.59341, 0.35593]], "left": [[0.53418, 0.37496], [0.58643, 0.3738], [0.58643, 0.47276], [0.53418, 0.4722]], "right": [[0.67116, 0.37191], [0.7284, 0.37064], [0.7284, 0.47428], [0.67116, 0.47366]]}}, "tall": {"box": [0.26871657754010697, 0.5238944365192582, 0.7540106951871658, 0.7417974322396577], "spots": {"tv": [[0.2981, 0.60371], [0.48844, 0.60926], [0.48844, 0.73669], [0.2981, 0.73839]], "tube": [[0.31508, 0.62012], [0.42972, 0.62294], [0.42972, 0.70081], [0.31508, 0.70061]], "box": [[0.4934, 0.61869], [0.73971, 0.61218], [0.73971, 0.73999], [0.4934, 0.7377]], "wave": [[0.571, 0.6474], [0.65177, 0.64599], [0.65177, 0.66215], [0.571, 0.66318]], "left": [[0.50403, 0.67296], [0.56305, 0.67236], [0.56305, 0.72324], [0.50403, 0.72295]], "right": [[0.65876, 0.6714], [0.72342, 0.67074], [0.72342, 0.72402], [0.65876, 0.72371]]}}, "tvface": {"box": [0.0, 0.0, 1.0, 1.0], "spots": {"tv": [[0.05072, 0.4468], [0.94928, 0.4468], [0.94928, 0.98948], [0.05072, 0.98948]], "tube": [[0.11466, 0.51388], [0.64687, 0.51388], [0.64687, 0.83844], [0.11466, 0.83844]]}}, "boxface": {"box": [0.0, 0.0, 1.0, 1.0], "spots": {"box": [[0.03488, 0.26513], [0.96512, 0.26513], [0.96512, 0.99247], [0.03488, 0.99247]], "wave": [[0.34745, 0.44992], [0.65255, 0.44992], [0.65255, 0.54401], [0.34745, 0.54401]], "left": [[0.08629, 0.59871], [0.31937, 0.59871], [0.31937, 0.90245], [0.08629, 0.90245]], "right": [[0.68063, 0.59871], [0.91371, 0.59871], [0.91371, 0.90245], [0.68063, 0.90245]]}}};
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
    const u=face.box.offsetWidth/FACE.box.w;at('.label').style.fontSize=.135*u+'px';face.box.style.setProperty('--u',u+'px');box.resize();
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
  function hide(now=false,playOn=false){                      // playOn: the tape keeps playing out in the room
    if(!open)return;
    if(finish){if(now===true)finish();return;}
    try{player?.pauseVideo?.();}catch{}clearInterval(watch);if(taping)taping.stop=true;hush();if(!playOn)silence();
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
  // Follow the selected interval, not elapsed wall time during seeking or buffering.
  function tapeLight(progress){
    const p=Math.max(0,Math.min(1,progress));
    const stops=[[255,233,74],[56,255,142],[255,38,32]];
    const i=p<.5?0:1,t=p*2-i;
    const rgb=stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*t));
    face.box.style.setProperty('--tape-light','rgb('+rgb.join(',')+')');
    face.box.classList.add('recording');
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
      // The optional local helper reports stages instead of a running playhead.
      tapeLight(0);
      say('Recording to tape… a new video can take a minute.');
      const title=(shown===videoId(link.value)&&player?.getVideoData?.().title)||'';
      const a=await fetch(HELPER+'/clip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:'https://www.youtube.com/watch?v='+videoId(link.value),start:String(r[0]),end:String(r[1]),name:title})});
      const d=await a.json();if(!a.ok)throw new Error(d.error||'The sampler could not record that.');
      tapeLight(.5);
      const f=await fetch(HELPER+'/samples/'+encodeURIComponent(d.file));if(!f.ok)throw new Error('The clip was saved but could not be loaded.');
      const bytes=await f.arrayBuffer();tapeLight(1);
      await box.insert(bytes,d.file.replace(/\.wav$/i,'').trim());
      say(`On tape: ${box.clip.name}, ${box.clip.buffer.duration.toFixed(1)} seconds. Click the boombox’s window to edit it.`);
      toTape();
    }catch(e){say(e.message==='Failed to fetch'?'Lost touch with the sampler. Is its Terminal window still open?':e.message);}
    finally{face.box.classList.remove('recording');busy=false;at('.send').disabled=false;}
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
  async function tapeLive([a,b]){
    if(!ready||shown!==videoId(link.value))throw new Error('Press Watch first, so the video is on the screen.');
    if(b-a>120)throw new Error('Live taping runs in real time, so keep clips under two minutes.');
    await listen();
    const sound=box.context();await sound.resume();
    const job=taping={stop:false},key=at('.send');key.textContent='Stop taping';key.disabled=false;
    silence();clearInterval(watch);$('stop').click();             // anything else playing would end up on the tape
    const from=sound.createMediaStreamSource(new MediaStream(shared.getAudioTracks())),tapeReel=await box.reel(sound,from),chunks=tapeReel.chunks,pairs=[],lead=Math.max(0,a-1);let stalled=false;
    try{
      tapeLight(0);
      if(player.isMuted?.())player.unMute();if(player.getVolume?.()<5)player.setVolume(60);
      player.pauseVideo();player.seekTo(lead,true);await new Promise(r=>setTimeout(r,250));player.playVideo();
      const began=performance.now();
      while(!job.stop){
        await new Promise(r=>setTimeout(r,40));const t=player.getCurrentTime(),state=player.getPlayerState();
        if(state===1&&t>lead+.12&&t<b+3){
          pairs.push(sound.currentTime-t);
          tapeLight((t-a)/(b-a));
          say(t<a?'Rolling…':`Taping… ${Math.min(b-a,t-a).toFixed(1)} of ${(b-a).toFixed(1)} seconds.`);
        }
        else if(pairs.length&&state!==1&&state!==0)stalled=true;
        if(t>=b+.45||(state===0&&pairs.length))break;
        if(!pairs.length&&performance.now()-began>45000)throw new Error('The video didn’t start. If an advert is playing, let it finish and try again.');
      }
      if(job.stop)throw new Error('Taping stopped.');
      tapeLight(1);
      await new Promise(r=>setTimeout(r,250));
    }finally{
      try{player.pauseVideo();}catch{}tapeReel.stop();from.disconnect();
      if(taping===job)taping=null;key.textContent='Send to boombox';
    }
    pairs.sort((x,y)=>x-y);const q=p=>pairs[Math.floor((pairs.length-1)*p)];
    if(stalled||q(.95)-q(.05)>.5)throw new Error('The video paused to load while taping. Try again now that it has loaded.');
    // splice reads absolute AudioContext frames, even after a previous take.
    if(!chunks.length||!pairs.length)throw new Error('Nothing reached the tape. Try again.');
    const rate=sound.sampleRate,offset=q(.5),spare=.2;
    const first=Math.max(chunks[0].end-chunks[0].l.length,Math.round((offset+a-spare)*rate));
    const last=Math.min(chunks.at(-1).end,Math.round((offset+b+spare)*rate));
    if(last-first<200)throw new Error('Nothing reached the tape. Try again.');
    const {buffer:out,peak}=box.splice(chunks,first,last,rate);
    if(peak<2e-4){hush();throw new Error('The tape came out silent. Try again: share this tab, with tab audio on, and check the video isn’t muted.');}
    const title=(player.getVideoData?.().title||'TV clip').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,60)||'TV clip';
    box.fit(out,title);say(`On tape: ${title}, ${out.duration.toFixed(1)} seconds. There is a little extra at each end for you to trim.`);toTape();
  }

  /* ---------- the boombox: its own part, in boombox.js ---------- */
  const box=window.HauntedBoombox({lean,at,say,put,on:(...a)=>on('box',...a),calm,frame,toTape,askHelper,helperUrl:HELPER||'',isOpen:()=>open,spoken:()=>spoken,
    quiet(){clearInterval(watch);try{player?.pauseVideo?.();}catch{}},watch:()=>hide(false,true),leave:()=>hide(true)});
  const silence=box.silence;

  /* ---------- connections ---------- */
  put(at('.face-on .haunt-tube'),on('tv',-.82,2.95,1.83,1.52));put(at('.screen'),on('tv',-.82,2.95,1.79,1.48));
  
  hit.onclick=show;at('.haunt-back').onclick=()=>hide();
  at('.controls').onsubmit=e=>{e.preventDefault();tune();};
  link.addEventListener('paste',()=>setTimeout(()=>{if(videoId(link.value))tune();}));
  at('.set-start').onclick=()=>mark(start,'start');at('.set-end').onclick=()=>mark(end,'end');at('.hear').onclick=hear;at('.send').onclick=send;
  // a sound file can be dropped anywhere while the pair is up close
  addEventListener('dragover',e=>{if(open&&e.dataTransfer?.types.includes('Files'))e.preventDefault();});
  addEventListener('drop',e=>{if(open&&e.dataTransfer?.files.length){e.preventDefault();box.loadFile(e.dataTransfer.files[0]);}});
  document.querySelector('.brand').addEventListener('click',()=>hide());
  lean.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation();});   // typing here never plays the sequencer
  addEventListener('keydown',e=>{if(e.key==='Escape'&&open&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopPropagation();hide();}},true);
  new MutationObserver(()=>{if(body.dataset.view!=='home')hide(true);else place();}).observe(body,{attributes:true,attributeFilter:['data-view']});
  new ResizeObserver(place).observe(photo);addEventListener('resize',place);tall.addEventListener('change',place);
  say(FIRST);place();
  window.HauntedPair={show,hide,get open(){return open;},get clip(){return box.clip;},get player(){return player;},insert:box.insert,box};
})();
