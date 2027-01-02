/* THE BOOMBOX: holds one clip, plays it through four knobs, and moves while it does.
   HauntedBoombox(host) is called once by the haunted pair. It has five parts: the sound, the moving picture,
   the waveform window, the cassette shelf, and the keys. */
window.HauntedBoombox=host=>{
  const {lean,at,say,put,on,calm,frame,isOpen,askHelper,helperUrl,quiet,watch}=host,$=id=>document.getElementById(id);
  const face=at('[data-face=box]'),art=face.querySelector('img'),tape=at('.tape'),canvas=at('.window'),label=at('.label');
  const studio=()=>window.HauntedStudio;
  const EMPTY='No tape in yet. Send a clip from the television, load a sound, or pick a cassette from the shelf.';
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  let clip=null,sound=null,sel={a:0,b:1},past=[],busy=false;

  /* ---------- the knobs ---------- */
  const NEUTRAL={speed:1,bass:0,treble:0,worn:0},db=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v))+' dB';
  const KNOBS=[
    {key:'speed',name:'Speed',word:'Speed',min:.5,max:1.5,step:.01,show:v=>Math.round(v*100)+'%',hint:'Speed: slower is also lower, like real tape'},
    {key:'bass',name:'Bass',word:'Bass',min:-12,max:12,step:1,show:db,hint:'Bass: the low end'},
    {key:'treble',name:'Treble',word:'Treble',min:-12,max:12,step:1,show:db,hint:'Treble: the bright end'},
    {key:'worn',name:'Worn tape',word:'Worn',min:0,max:1,step:.01,show:v=>Math.round(v*100)+'%',hint:'Worn tape: wobble, hiss and a duller top'}];
  let knobs={...NEUTRAL};
  const neutral=()=>KNOBS.every(k=>Math.abs(knobs[k.key]-NEUTRAL[k.key])<1e-6);

  /* ---------- the sound ---------- */
  // One tape machine: the same wiring plays live and prints a finished file, so they always match.
  const LAG=.012;
  function machine(c,out){
    const input=c.createGain(),dry=c.createGain(),wet=c.createGain(),grit=c.createWaveShaper(),delay=c.createDelay(.1),bass=c.createBiquadFilter(),treble=c.createBiquadFilter(),dull=c.createBiquadFilter(),level=c.createGain();
    grit.curve=Float32Array.from({length:1025},(_,i)=>Math.tanh((i/512-1)*2.2)/Math.tanh(2.2));delay.delayTime.value=LAG;
    bass.type='lowshelf';bass.frequency.value=180;treble.type='highshelf';treble.frequency.value=3800;dull.type='lowpass';dull.Q.value=.4;
    input.connect(dry).connect(delay);input.connect(grit).connect(wet).connect(delay);delay.connect(dull).connect(bass).connect(treble).connect(level).connect(out);
    const sway=[[.55,.0024],[6.3,.00016]].map(([hz,deep])=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz;g.gain.value=0;o.connect(g).connect(delay.delayTime);o.start();return[g,deep];});
    const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),n=noise.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1;
    const hiss=c.createBufferSource(),air=c.createBiquadFilter(),breath=c.createGain();hiss.buffer=noise;hiss.loop=true;air.type='highpass';air.frequency.value=2600;breath.gain.value=0;hiss.connect(air).connect(breath).connect(level);hiss.start();
    const set=(k,rolling,now=false)=>{
      const go=(p,v)=>now?p.value=v:p.setTargetAtTime(v,c.currentTime,.02),w=k.worn;
      go(dry.gain,1-w*.7);go(wet.gain,w*.7);for(const [g,deep] of sway)go(g.gain,w*deep);
      go(dull.frequency,w?Math.min(c.sampleRate/2,18000*Math.pow(.2,w)):c.sampleRate/2);go(bass.gain,k.bass);go(treble.gain,k.treble);
      go(level.gain,Math.pow(10,-(Math.max(0,k.bass)+Math.max(0,k.treble))*.3/20));go(breath.gain,rolling?w*w*.02:0);
    };
    return {input,level,set};
  }
  const decoder=()=>sound=sound||new AudioContext({sampleRate:44100});
  let deck=null,voice=null,looping=false,raf=0,token=0;
  async function power(){
    await studio().ready();const c=studio().ctx;if(deck?.c===c)return deck;
    const out=c.createGain(),m=machine(c,out),split=c.createChannelSplitter(2);out.connect(studio().out);out.connect(split);
    const ears=[0,1].map(i=>{const a=c.createAnalyser();a.fftSize=1024;split.connect(a,i);return{a,data:new Float32Array(1024)};});
    return deck={c,out,m,ears};
  }
  const long=()=>clip.buffer.duration,whole=()=>sel.a<=0&&sel.b>=1;
  function heard(){                                            // where the tape is now, in seconds of the recording
    if(!voice)return 0;let p=voice.from+Math.max(0,deck.c.currentTime-voice.t0)*voice.rate;
    if(voice.loop){const a=sel.a*long(),n=Math.max(.005,sel.b*long()-a);if(p>=a+n)p=a+(p-a)%n;}return p;
  }
  const anchor=()=>{if(voice){voice.from=heard();voice.t0=deck.c.currentTime;}};
  const lit=v=>lean.querySelectorAll('.do-play').forEach(k=>{k.classList.toggle('on',v);k.setAttribute('aria-pressed',String(v));if(k.classList.contains('toggle'))k.textContent=v?'Stop':'Play';});
  function silence(){
    token++;const v=voice;voice=null;clearInterval(ghosts.timer);window.GhostVeil?.hush();
    if(v){try{v.gain.gain.setTargetAtTime(0,deck.c.currentTime,.004);v.node.stop(deck.c.currentTime+.03);}catch{}deck.m.set(knobs,false);}
    lit(false);drawWave();wave.draw();wake();
  }
  async function play(loop=false){
    if(!clip)return say(EMPTY);
    silence();quiet();const mine=token;try{await power();}catch(e){return say(e.message);}if(mine!==token||!clip)return;
    if(clip.kind==='song'&&studio().playing)$('stop').click();
    const c=deck.c,node=c.createBufferSource(),gain=c.createGain(),a=sel.a*long(),b=sel.b*long();
    node.buffer=clip.buffer;node.playbackRate.value=knobs.speed;node.connect(gain).connect(deck.m.input);deck.m.set(knobs,true);
    const v=voice={node,gain,loop,from:a,t0:c.currentTime+.02,rate:knobs.speed};
    if(loop){node.loop=true;node.loopStart=a;node.loopEnd=b;node.start(v.t0,a);}else node.start(v.t0,a,b-a);
    node.onended=()=>{node.disconnect();gain.disconnect();if(voice===v)silence();};
    lit(true);ghosts.start();wake();
  }
  const toggle=()=>voice?silence():play(!!wave.open&&looping);
  function edges(){                                            // the handles moved
    if(voice?.loop){const a=sel.a*long(),b=sel.b*long(),p=heard();voice.node.loopStart=a;voice.node.loopEnd=b;voice.from=p<a||p>b?a:p;voice.t0=deck.c.currentTime;}
    else if(voice)silence();
  }
  function rebuilt(from,first,last,work){                      // a new recording made from part of this one
    const b=new AudioBuffer({numberOfChannels:from.numberOfChannels,length:last-first,sampleRate:from.sampleRate});
    for(let c=0;c<from.numberOfChannels;c++){const v=from.getChannelData(c).slice(first,last);work(v);b.copyToChannel(v,c);}return b;
  }
  function part(){                                             // what is between the handles. 3 ms ramps stop clicks at a cut
    const n=clip.buffer.length,a=Math.floor(sel.a*n),b=Math.min(n,Math.max(a+2,Math.ceil(sel.b*n))),soft=Math.min(132,(b-a)>>2);
    return rebuilt(clip.buffer,a,b,v=>{for(let i=0;i<soft;i++){if(a>0)v[i]*=i/soft;if(b<n)v[v.length-1-i]*=i/soft;}});
  }
  async function print(){                                      // the same part, played through the knobs
    const cut=part();if(neutral())return cut;
    const sr=cut.sampleRate,lag=Math.round(LAG*sr),n=Math.max(2,Math.round(cut.length/knobs.speed)),c=new OfflineAudioContext(2,n+lag,sr),m=machine(c,c.destination),s=c.createBufferSource();
    s.buffer=cut;s.playbackRate.value=knobs.speed;s.connect(m.input);m.set(knobs,true,true);s.start();
    const done=await c.startRendering();let top=0;for(let ch=0;ch<2;ch++)for(const x of done.getChannelData(ch))top=Math.max(top,Math.abs(x));
    const g=top>.989?.989/top:1,soft=Math.min(132,n>>2);
    return rebuilt(done,lag,lag+n,v=>{for(let i=0;i<v.length;i++)v[i]*=g;for(let i=0;i<soft;i++)v[v.length-1-i]*=i/soft;});
  }
  function wav(b){
    const ch=b.numberOfChannels,n=b.length,out=new DataView(new ArrayBuffer(44+n*ch*2)),word=(o,t)=>[...t].forEach((c,i)=>out.setUint8(o+i,c.charCodeAt(0)));
    word(0,'RIFF');out.setUint32(4,36+n*ch*2,true);word(8,'WAVEfmt ');out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,ch,true);out.setUint32(24,b.sampleRate,true);
    out.setUint32(28,b.sampleRate*ch*2,true);out.setUint16(32,ch*2,true);out.setUint16(34,16,true);word(36,'data');out.setUint32(40,n*ch*2,true);
    const data=Array.from({length:ch},(_,c)=>b.getChannelData(c));for(let i=0,o=44;i<n;i++)for(let c=0;c<ch;c++,o+=2)out.setInt16(o,Math.round(Math.max(-1,Math.min(1,data[c][i]))*32767),true);
    return new Uint8Array(out.buffer);
  }
  // Copies whatever flows through `from` into numbered pieces. Also used to tape the television.
  const REEL=`registerProcessor('haunt-tape',class extends AudioWorkletProcessor{
    constructor(){super();this.n=0;this.l=new Float32Array(4096);this.r=new Float32Array(4096);}
    process([i]){const l=i[0],r=i[1]||l;if(l){this.l.set(l,this.n);this.r.set(r,this.n);}else{this.l.fill(0,this.n,this.n+128);this.r.fill(0,this.n,this.n+128);}
      this.n+=128;if(this.n===4096){this.port.postMessage({end:currentFrame+128,l:this.l.slice(),r:this.r.slice()});this.n=0;}return true;}});`;
  const taught=new WeakSet();
  async function reel(c,from){
    if(!taught.has(c)){const u=URL.createObjectURL(new Blob([REEL],{type:'text/javascript'}));await c.audioWorklet.addModule(u);URL.revokeObjectURL(u);taught.add(c);}
    const node=new AudioWorkletNode(c,'haunt-tape',{channelCount:2,channelCountMode:'explicit'}),mute=c.createGain(),chunks=[];
    mute.gain.value=0;from.connect(node).connect(mute).connect(c.destination);node.port.onmessage=e=>chunks.push(e.data);
    return {chunks,stop(){node.port.onmessage=null;try{from.disconnect(node);}catch{}node.disconnect();mute.disconnect();}};
  }
  function splice(chunks,first,last,rate){
    const out=new AudioBuffer({numberOfChannels:2,length:last-first,sampleRate:rate});let peak=0;
    ['l','r'].forEach((k,c)=>{const v=out.getChannelData(c);chunks.forEach(h=>{const at=h.end-4096-first;for(let j=Math.max(0,-at);j<4096&&at+j<v.length;j++){v[at+j]=h[k][j];const m=Math.abs(h[k][j]);if(m>peak)peak=m;}});});
    return {buffer:out,peak};
  }

  /* ---------- hits: where the sound jumps. The handles catch on them and the ghosts dance to them ---------- */
  function findHits(buffer){
    const sr=buffer.sampleRate,hop=Math.round(sr*.005),n=Math.floor(buffer.length/hop),ch=[...Array(buffer.numberOfChannels).keys()].map(c=>buffer.getChannelData(c));
    const kl=1-Math.exp(-2*Math.PI*160/sr),kh=1-Math.exp(-2*Math.PI*5000/sr);let l=0,h=0,slow=0,last=-99,top=0;
    const all=new Float32Array(n),low=new Float32Array(n),high=new Float32Array(n);
    for(let i=0;i<n;i++){let e=0,el=0,eh=0;for(let j=i*hop;j<(i+1)*hop;j++){let x=0;for(const c of ch)x+=c[j];x/=ch.length;l+=(x-l)*kl;h+=(x-h)*kh;e+=x*x;el+=l*l;eh+=(x-h)*(x-h);}
      all[i]=Math.sqrt(e/hop);low[i]=Math.sqrt(el/hop);high[i]=Math.sqrt(eh/hop);if(all[i]>top)top=all[i];}
    const hits=[];for(let i=0;i<n;i++){
      const ahead=Math.max(all[i],all[i+1]||0);if(ahead>top*.09&&ahead>slow*1.7&&i-last>18){
        const l=Math.max(low[i],low[i+1]||0),h=Math.max(high[i],high[i+1]||0);
        const from=i*hop,to=Math.min(buffer.length,from+hop*3);let peak=0,at=from;for(let j=from;j<to;j++)for(const c of ch)peak=Math.max(peak,Math.abs(c[j]));
        while(at<to&&!ch.some(c=>Math.abs(c[at])>peak*.2))at++;   // the exact start, less a millisecond
        hits.push({t:Math.max(0,at/sr-.001),r:l>ahead*.55?0:h>ahead*.5?2:1,v:Math.round(50+77*Math.min(1,ahead/top))});last=i;}
      slow+=(all[i]-slow)*(all[i]>slow?.35:.06);}
    return hits;
  }
  const hits=()=>clip.hits||(clip.hits=findHits(clip.buffer));
  // A song tape remembers every note and drum it was made from, so the holograms can dance to it again.
  const ghosts={timer:0,next:0,last:0,list:[],
    start(){
      clearInterval(this.timer);this.list=clip.events?.length?clip.events:hits().map(h=>['h',h.t,h.r,h.v]);
      this.seek(sel.a*long());this.timer=setInterval(()=>this.tick(),60);this.tick();},
    seek(p){this.last=p;this.next=this.list.findIndex(e=>e[1]>=p-.001);if(this.next<0)this.next=this.list.length;},
    tick(){
      if(!voice)return;const p=heard(),c=deck.c,end=sel.b*long();if(p<this.last-.02)this.seek(p);this.last=p;
      for(;this.next<this.list.length;this.next++){const e=this.list[this.next];if(e[1]>=end||e[1]>p+.2*voice.rate)break;
        const t=Math.max(c.currentTime,c.currentTime+(e[1]-p)/voice.rate);
        if(e[0]==='n')window.GhostVeil?.note(e[2],t,e[3]/voice.rate,e[4]);else{window.GhostVeil?.hit(e[2],e[3],t);window.SolidStudio?.hit?.(e[2],e[3],t);}}
    }};

  /* ---------- the moving picture. Places are in the picture's own 1900 by 1458 dots ---------- */
  const life=el('canvas','life');life.setAttribute('aria-hidden','true');art.after(life);const ink=life.getContext('2d');
  const CONES=[385.5,1514.5],METERS=[511,1389],HUBS=[876.7,1022.7],CAPS=[[218.5,-78],[330,-67],[1569.6,66],[1680,79]],KEY=i=>697.5+i*85.1;
  const level=[0,0],pressed=new Map();let thump=0,turned=0,then=0,drop=0,pace=0;
  const turn=k=>{const {key,min,max}=KNOBS[k];return((knobs[key]-min)/(max-min)-.5)*270;};
  function round(x,y,r,draw){ink.save();ink.beginPath();ink.arc(x,y,r,0,7);ink.clip();ink.translate(x,y);draw();ink.restore();}
  const lay=(x,y)=>ink.drawImage(art,-x,-y,1900,1458);
  function paint(ms=performance.now()){
    raf=0;const dt=Math.min(.1,(ms-then)/1000||0);then=ms;
    const rolling=!!voice&&deck.c.currentTime>=voice.t0;let low=0;
    for(let i=0;i<2;i++){let goal=0;if(voice){const e=deck.ears[i];e.a.getFloatTimeDomainData(e.data);let v=0,y=0;for(const x of e.data){v+=x*x;y+=(x-y)*.03;low=Math.max(low,Math.abs(y));}goal=Math.max(0,Math.min(1,(20*Math.log10(Math.sqrt(v/1024)+1e-6)+46)/40));}
      level[i]+=(goal-level[i])*(1-Math.exp(-dt*(goal>level[i]?22:7)));}
    thump+=(Math.min(1,low*3.4)-thump)*(1-Math.exp(-dt*30));pace+=((rolling?voice.rate:0)-pace)*(1-Math.exp(-dt*9));turned+=pace*dt*2.6;
    const w=life.width,h=life.height;if(!w||!art.complete)return;
    ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,w,h);ink.setTransform(w/1900,0,0,h/1458,0,0);
    const still=calm.matches;
    if(!still&&(thump>.004||level[0]+level[1]>.01))for(const [i,x] of CONES.entries()){
      round(x,1094,222,()=>{const s=1+thump*.06;ink.scale(s,s);lay(x,1094);});
      const glow=ink.createRadialGradient(x,1094,120,x,1094,300),k=Math.min(1,level[i]*.4+thump*.35);glow.addColorStop(0,'#3ff5d400');glow.addColorStop(.42,`rgba(80,255,222,${.42*k})`);glow.addColorStop(1,'#3ff5d400');
      ink.globalCompositeOperation='lighter';ink.fillStyle=glow;ink.fillRect(x-300,794,600,600);ink.globalCompositeOperation='source-over';}
    METERS.forEach((x,i)=>{                                    // a fresh dial over the painted one, so its needle can move
      ink.save();ink.beginPath();ink.roundRect(x-82,662,165,89,3);ink.clip();const g=ink.createLinearGradient(0,662,0,751);g.addColorStop(0,'#f0d3b3');g.addColorStop(1,level[i]>.02?'#ffdfae':'#efd6ba');ink.fillStyle=g;ink.fillRect(x-82,662,165,89);
      const say=(a,r)=>[x+Math.sin(a)*r,756-Math.cos(a)*r];ink.strokeStyle='#53300f';ink.lineWidth=1.8;ink.beginPath();ink.arc(x,756,81,-Math.PI/2-.78,-Math.PI/2+.42);ink.stroke();ink.strokeStyle='#c23d12';ink.lineWidth=3.6;ink.beginPath();ink.arc(x,756,81,-Math.PI/2+.42,-Math.PI/2+.78);ink.stroke();
      for(let j=0;j<9;j++){const a=-.78+j*.195;ink.strokeStyle=j>5?'#ae2a0a':'#53300f';ink.lineWidth=1.8;ink.beginPath();ink.moveTo(...say(a,75));ink.lineTo(...say(a,87));ink.stroke();}
      const a=-.8+level[i]*1.6;ink.strokeStyle='#2a1809';ink.lineWidth=3;ink.beginPath();ink.moveTo(...say(a,8));ink.lineTo(...say(a,79));ink.stroke();ink.restore();});
    KNOBS.forEach((k,i)=>{const [x,from]=CAPS[i];round(x,706.6,26,()=>{ink.rotate((turn(i)-from)*Math.PI/180);lay(x,706.6);
      ink.rotate(from*Math.PI/180);ink.strokeStyle='#1c0d02';ink.lineWidth=7;ink.beginPath();ink.moveTo(0,-8);ink.lineTo(0,-25);ink.stroke();ink.strokeStyle='#fff3d6';ink.lineWidth=3.4;ink.beginPath();ink.moveTo(0,-9);ink.lineTo(0,-24);ink.stroke();});});
    // the cassette: it drops in from above, and its reels turn while it plays
    let lift=0;if(drop){const s=(ms-drop)/1000;if(s>=.62||still)drop=0;else lift=s<.3?-290*(1-Math.pow(s/.3,2)):-16*Math.abs(Math.sin((s-.3)*9.8))*Math.exp(-(s-.3)*9);}
    label.style.visibility=drop?'hidden':'';
    ink.save();ink.beginPath();ink.roundRect(716,860,468,278,22);ink.clip();
    if(lift||drop){ink.fillStyle='#0c0806';ink.fillRect(712,856,476,286);}ink.translate(0,lift);
    if(lift||drop){ink.drawImage(art,748*art.naturalWidth/1900,881*art.naturalHeight/1458,406*art.naturalWidth/1900,234*art.naturalHeight/1458,748,881,406,234);ink.fillStyle='#bb9c78';ink.fillRect(776,908,346,34);}
    if(clip){const share=voice?Math.max(0,Math.min(1,heard()/long())):sel.a;
      ink.save();ink.beginPath();ink.roundRect(830,947,241,82,24);ink.clip();
      HUBS.forEach((x,i)=>{const r=19+23*Math.sqrt(i?share:1-share);ink.fillStyle='#4a2616';ink.beginPath();ink.arc(x,988,r,0,7);ink.fill();ink.strokeStyle='#7a4529';ink.lineWidth=1.2;for(let q=23;q<r;q+=5){ink.beginPath();ink.arc(x,988,q,0,7);ink.stroke();}
        ink.strokeStyle='#d79a6a55';ink.lineWidth=2.5;for(const o of [0,Math.PI]){ink.beginPath();ink.arc(x,988,Math.max(19,r-3),turned+o,turned+o+.7);ink.stroke();}
        ink.restore();ink.save();ink.beginPath();ink.roundRect(830,947,241,82,24);ink.clip();
        round(x,988,18.5,()=>{ink.rotate(turned);lay(x,988);});});ink.restore();}
    ink.restore();
    // keys go down while held, and Play stays down while the tape runs
    for(let i=0;i<6;i++)if(pressed.get(i)||i===0&&voice){const x=KEY(i);ink.fillStyle='#120a06';ink.fillRect(x-1,1228,80,94);ink.save();ink.beginPath();ink.roundRect(x,1238,78,84,8);ink.clip();ink.drawImage(art,0,8,1900,1458);ink.fillStyle='#0004';ink.fillRect(x,1230,78,94);ink.restore();}
    if(voice){drawWave(heard()/long());wave.draw();}
    if(isOpen()&&(voice||drop||level[0]+level[1]>.004||pace>.004))raf=requestAnimationFrame(paint);
  }
  function wake(){if(!raf&&isOpen()){then=performance.now();raf=requestAnimationFrame(paint);}}
  art.decode?.().then(wake,()=>{});
  async function clunk(){                                      // the sound of a cassette seating
    if(!calm.matches){drop=performance.now();wake();}
    try{await power();const c=deck.c;for(const [t,hz,g] of [[.29,190,.5],[.34,900,.2],[.42,140,.22]]){const n=c.createBuffer(1,c.sampleRate*.09,c.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.014));
      const s=c.createBufferSource(),f=c.createBiquadFilter(),v=c.createGain();s.buffer=n;f.type='bandpass';f.frequency.value=hz;f.Q.value=1.4;v.gain.value=g;s.connect(f).connect(v).connect(studio().out);s.start(c.currentTime+t);}}catch{}
  }

  /* ---------- the clip ---------- */
  async function insert(bytes,name){fit(await decoder().decodeAudioData(bytes),name);}
  function fit(buffer,name,more={}){
    silence();past=[];clip={name,buffer,...more};label.textContent=name.length>17?name.slice(0,16).trim()+'…':name;
    label.hidden=canvas.hidden=tape.hidden=false;choosing(false);opener(null);sel={a:0,b:1,...more.sel};knobs={...NEUTRAL,...more.knobs};showKnobs();refresh();clunk();
  }
  async function loadFile(f){
    if(!f)return;if(f.size>2e8)return say('That file is very large. Choose one under 200 MB.');
    const name=f.name.replace(/\.[^.]+$/,'').slice(0,80)||'Sound';
    try{await insert(await f.arrayBuffer(),name);say(`On tape: ${name}, ${clock(long())} long. Click the boombox’s window to edit it.`);host.toTape();}
    catch{say('That file isn’t a sound this browser can read. Try a WAV, MP3 or M4A.');}
  }
  const clock=t=>t<60?t.toFixed(1)+' seconds':Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  function refresh(){lean.querySelectorAll('.do-undo').forEach(b=>b.disabled=!past.length);if(isOpen())frame();else drawWave();wave.reset();wake();}
  function change(buffer,events){
    past.push({buffer:clip.buffer,sel:{...sel},events:clip.events,hits:clip.hits});if(past.length>12)past.shift();
    Object.assign(clip,{buffer,events,hits:null,bars:0,sums:null});sel={a:0,b:1};refresh();
  }
  function drawWave(head){
    if(!clip||!canvas.clientWidth)return;const pen=canvas.getContext('2d');
    const d=devicePixelRatio||1,w=canvas.width=Math.round(canvas.clientWidth*d),h=canvas.height=Math.round(canvas.clientHeight*d),mid=h/2,step=Math.max(3,Math.round(3*d)),n=clip.buffer.length;
    const bars=Math.floor(w*.93/step);
    if(clip.bars!==bars){clip.bars=bars;clip.peaks=Array.from({length:bars},(_,i)=>{let p=0;const a=Math.floor(i*n/bars),b=Math.max(a+1,Math.floor((i+1)*n/bars)),hop=Math.max(1,Math.floor((b-a)/700));
      for(let c=0;c<clip.buffer.numberOfChannels;c++){const v=clip.buffer.getChannelData(c);for(let j=a;j<b;j+=hop)p=Math.max(p,Math.abs(v[j]||0));}return p;});}
    const top=Math.max(.05,...clip.peaks),x0=(w-bars*step)/2;pen.fillStyle='#020908';pen.fillRect(0,0,w,h);
    clip.peaks.forEach((p,i)=>{const at=(i+.5)/bars,kept=at>=sel.a&&at<=sel.b,played=head!=null&&kept&&at<=head,y=Math.max(d,p/top*mid*.82);
      pen.fillStyle=played?'#fff1cf':kept?'#55eed4':'#1d4b43';pen.shadowBlur=kept?5*d:0;pen.shadowColor=played?'#ff9a3c':'#14d9b6';pen.fillRect(x0+i*step,mid-y,Math.max(1,step*.6),y*2);});
    pen.shadowBlur=0;
  }
  function trim(){
    if(!clip)return say(EMPTY);if(whole())return say('Move the orange handles first. Trim then removes everything outside them.');
    silence();const a=sel.a*long(),b=sel.b*long(),cut=part(),ev=clip.events?.filter(e=>e[1]>=a&&e[1]<b).map(e=>[e[0],e[1]-a,...e.slice(2)]);
    change(cut,ev);say(`Trimmed to ${long().toFixed(2)} seconds. Undo brings the rest back.`);
  }
  function normalize(){
    if(!clip)return say(EMPTY);
    let p=0;for(let c=0;c<clip.buffer.numberOfChannels;c++)for(const v of clip.buffer.getChannelData(c))if(Math.abs(v)>p)p=Math.abs(v);
    if(p<1e-5)return say('This clip is silent, so there is nothing to raise.');
    const g=.989/p,by=20*Math.log10(g);if(Math.abs(by)<.1)return say('This clip is already as loud as it can go without distorting.');
    silence();const keep={...sel},ev=clip.events;change(rebuilt(clip.buffer,0,clip.buffer.length,v=>{for(let i=0;i<v.length;i++)v[i]*=g;}),ev);sel=keep;refresh();
    say(`Normalized: ${by>0?'raised':'lowered'} ${Math.abs(by).toFixed(1)} dB, so the loudest moment sits just under the limit.`);
  }
  function undo(){const p=past.pop();if(!p)return;silence();Object.assign(clip,{buffer:p.buffer,events:p.events,hits:p.hits,bars:0,sums:null});sel=p.sel;refresh();say('Undone.');}

  /* ---------- the waveform window ---------- */
  const wave=(()=>{
    const box=at('.wave-window'),big=box.querySelector('.big'),map=box.querySelector('.map'),grips=['a','b'].map(k=>box.querySelector('.grip.'+k)),read=box.querySelector('.reading'),snap=box.querySelector('.do-snap');
    let v0=0,v1=1,drag=null,magnet=true;
    const need=()=>.012/long(),X=x=>(x-v0)/(v1-v0),inv=e=>{const r=big.getBoundingClientRect();return v0+(e.clientX-r.left)/r.width*(v1-v0);},cap=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
    // The loudest and quietest point of every 256 samples, worked out once, so zooming stays quick
    function sums(){
      if(clip.sums)return clip.sums;const n=Math.ceil(clip.buffer.length/256),lo=new Float32Array(n),hi=new Float32Array(n);
      for(let c=0;c<clip.buffer.numberOfChannels;c++){const v=clip.buffer.getChannelData(c);for(let i=0;i<v.length;i++){const k=i>>8,x=v[i];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}}
      let top=.05;for(let i=0;i<n;i++)top=Math.max(top,hi[i],-lo[i]);return clip.sums={lo,hi,top};
    }
    function trace(cv,a,b,edge){
      const d=devicePixelRatio||1,w=cv.width=Math.round(cv.clientWidth*d),h=cv.height=Math.round(cv.clientHeight*d),g=cv.getContext('2d'),s=sums(),n=clip.buffer.length,mid=h/2,per=(b-a)*n/w,data=[...Array(clip.buffer.numberOfChannels).keys()].map(c=>clip.buffer.getChannelData(c));
      g.fillStyle='#020908';g.fillRect(0,0,w,h);const head=voice?heard()/long():-1;
      g.fillStyle='#123a34';g.fillRect((sel.a-a)/(b-a)*w,0,(sel.b-sel.a)/(b-a)*w,h);
      if(edge&&(b-a)*long()<24){g.fillStyle='#8ff5e038';for(const t of hits()){const x=(t.t/long()-a)/(b-a)*w;if(x>=0&&x<=w)g.fillRect(x,0,Math.max(1,d),h);}}
      for(let x=0;x<w;x++){
        const i0=Math.floor((a+(b-a)*x/w)*n),i1=Math.min(n,Math.max(i0+1,Math.ceil((a+(b-a)*(x+1)/w)*n)));let lo=0,hi=0;
        if(per>512)for(let k=i0>>8;k<=(i1-1)>>8;k++){if(s.lo[k]<lo)lo=s.lo[k];if(s.hi[k]>hi)hi=s.hi[k];}
        else for(const v of data)for(let i=i0;i<=i1&&i<n;i++){const y=v[i];if(y<lo)lo=y;if(y>hi)hi=y;}
        const p=a+(b-a)*(x+.5)/w,kept=p>=sel.a&&p<=sel.b;g.fillStyle=kept?head>=0&&p<=head?'#fff1cf':'#55eed4':'#2a6b60';
        const y0=mid-hi/s.top*mid*.9,y1=mid-lo/s.top*mid*.9;g.fillRect(x,y0-d*.5,1,Math.max(d,y1-y0+d));
      }
      if(head>=0){g.fillStyle='#fff1cf';g.fillRect((head-a)/(b-a)*w-d,0,2*d,h);}
      if(!edge){g.strokeStyle='#ff9a4a';g.lineWidth=2*d;g.strokeRect(v0*w+d,d,Math.max(4*d,(v1-v0)*w-2*d),h-2*d);}
    }
    const stamp=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
    function draw(){
      if(!box.open||!clip)return;trace(big,v0,v1,true);trace(map,0,1,false);
      grips.forEach((g,i)=>{const p=i?sel.b:sel.a,x=X(p);g.hidden=x<-.001||x>1.001;g.style.left=x*100+'%';g.setAttribute('aria-valuenow',(p*long()).toFixed(2));g.setAttribute('aria-valuetext',stamp(p*long()));});
      const n=(sel.b-sel.a)*long(),bpm=studio()?.bpm||120,beats=n/knobs.speed*bpm/60;
      read.replaceChildren(...[['Start',stamp(sel.a*long())],['End',stamp(sel.b*long())],['Length',n.toFixed(2)+' s'],[`At ${bpm} BPM`,beats.toFixed(beats<100?2:0)+' beats']].map(([a,b])=>{const s=el('span','',a+' ');s.append(el('b','',b));return s;}));
    }
    const look=(a,b)=>{const w=cap(b-a,Math.min(1,Math.max(.02/long(),1e-5)),1),c=(a+b)/2;v0=cap(c-w/2,0,1-w);v1=v0+w;draw();};
    const zoom=(k,c=(v0+v1)/2)=>{const w=(v1-v0)*k,share=(c-v0)/(v1-v0);look(c-w*share,c-w*share+w);};
    function catchHit(x){                                      // a handle near a hit clicks onto it
      if(!magnet)return x;const near=9/big.clientWidth*(v1-v0);let best=x,far=near;for(const h of hits()){const p=h.t/long(),d=Math.abs(p-x);if(d<far){far=d;best=p;}}return best;
    }
    function move(k,x){if(k==='a')sel.a=cap(x,0,sel.b-need());else sel.b=cap(x,sel.a+need(),1);edges();draw();drawWave();}
    grips.forEach((g,i)=>{const k=i?'b':'a';
      g.onpointerdown=e=>{if(e.button)return;e.preventDefault();e.stopPropagation();g.focus({preventScroll:true});g.setPointerCapture(e.pointerId);drag={k,off:inv(e)-sel[k]};};
      g.onpointermove=e=>{if(drag?.k===k)move(k,catchHit(inv(e)-drag.off));};g.onpointerup=g.onpointercancel=()=>drag=null;
      g.onkeydown=e=>{const s=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;if(!s)return;e.preventDefault();move(k,sel[k]+s*(e.shiftKey?10:1)*(v1-v0)/400);};});
    // dragging across empty waveform chooses a new part
    big.onpointerdown=e=>{if(e.button)return;e.preventDefault();big.setPointerCapture(e.pointerId);drag={k:'new',x:cap(inv(e)),px:e.clientX};};
    big.onpointermove=e=>{if(drag?.k!=='new'||!drag.on&&Math.abs(e.clientX-drag.px)<5)return;drag.on=true;const p=[catchHit(drag.x),catchHit(cap(inv(e)))].sort((x,y)=>x-y);if(p[1]-p[0]<need())return;sel={a:p[0],b:p[1]};edges();draw();drawWave();};
    big.onpointerup=big.onpointercancel=()=>drag=null;
    big.addEventListener('wheel',e=>{e.preventDefault();if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){const s=e.deltaX/big.clientWidth*(v1-v0);look(v0+s,v1+s);}else zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.006),cap(inv(e)));},{passive:false});
    const slide=e=>{const r=map.getBoundingClientRect(),c=(e.clientX-r.left)/r.width,w=v1-v0;look(c-w/2,c+w/2);};
    map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);slide(e);};map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))slide(e);};
    const press=(q,f)=>box.querySelector(q).onclick=f;
    press('.zoom-in',()=>zoom(.5));press('.zoom-out',()=>zoom(2));press('.zoom-all',()=>look(0,1));press('.zoom-sel',()=>{const m=(sel.b-sel.a)*.06;look(sel.a-m,sel.b+m);});
    press('.do-loop',e=>{looping=!looping;e.currentTarget.setAttribute('aria-pressed',looping);if(voice)play(looping);});
    snap.onclick=()=>{magnet=!magnet;snap.setAttribute('aria-pressed',magnet);};
    press('.wave-done',()=>box.close());box.addEventListener('close',()=>{if(voice?.loop)silence();drawWave();canvas.focus({preventScroll:true});});
    box.addEventListener('keydown',e=>{if(e.code!=='Space')return;e.preventDefault();if(!e.repeat)toggle();});box.addEventListener('keyup',e=>{if(e.code==='Space')e.preventDefault();});
    new ResizeObserver(draw).observe(big);
    return {draw,close:()=>box.close(),get open(){return box.open;},reset(){v0=0;v1=1;draw();},
      show(){if(!clip)return say(EMPTY);looping=true;box.querySelector('.do-loop').setAttribute('aria-pressed','true');box.querySelector('h2').textContent=clip.name;v0=0;v1=1;box.showModal();draw();say('Drag the orange handles to choose the part you want. Space plays it.');}};
  })();

  /* ---------- turning the knobs, on the boombox and in the waveform window ---------- */
  const caps=[],sliders=[];
  function showKnobs(){KNOBS.forEach((k,i)=>{const v=knobs[k.key],t=k.show(v);caps[i].setAttribute('aria-valuenow',v);caps[i].setAttribute('aria-valuetext',t);sliders[i].s.value=v;sliders[i].out.textContent=t;});wake();}
  function setKnob(i,v){
    const k=KNOBS[i];v=Math.max(k.min,Math.min(k.max,v));if(Math.abs(v-NEUTRAL[k.key])<(k.max-k.min)*.012)v=NEUTRAL[k.key];
    anchor();knobs[k.key]=Math.round(v/k.step)*k.step;if(voice){voice.rate=knobs.speed;voice.node.playbackRate.setValueAtTime(knobs.speed,deck.c.currentTime);deck.m.set(knobs,true);}showKnobs();wave.draw();
  }
  KNOBS.forEach((k,i)=>{
    const c=el('button','cap');c.type='button';Object.entries({role:'slider','aria-label':k.name,'aria-valuemin':k.min,'aria-valuemax':k.max}).forEach(a=>c.setAttribute(...a));put(c,[(CAPS[i][0]-52)/1900,(706.6-52)/1458,(CAPS[i][0]+52)/1900,(706.6+52)/1458]);face.append(c);caps.push(c);
    let from=null;const shout=()=>graffiti(k.word+' '+k.show(knobs[k.key]),i,true);
    c.onpointerdown=e=>{if(e.button)return;e.preventDefault();c.focus({preventScroll:true});c.setPointerCapture(e.pointerId);from={y:e.clientY,x:e.clientX,v:knobs[k.key]};shout();};
    c.onpointermove=e=>{if(!from)return;setKnob(i,from.v+((from.y-e.clientY)+(e.clientX-from.x))/170*(k.max-k.min));shout();};
    c.onpointerup=c.onpointercancel=e=>{from=null;if(e.pointerType==='touch')graffiti();};c.ondblclick=()=>{setKnob(i,NEUTRAL[k.key]);shout();};
    c.addEventListener('wheel',e=>{e.preventDefault();setKnob(i,knobs[k.key]-Math.sign(e.deltaY)*Math.max(k.step,(k.max-k.min)/50));shout();},{passive:false});
    c.onkeydown=e=>{const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();setKnob(i,knobs[k.key]+s*Math.max(k.step,(k.max-k.min)/50));shout();};
    const row=el('label','slide'),s=el('input'),out=el('output');Object.assign(s,{type:'range',min:k.min,max:k.max,step:k.step});s.setAttribute('aria-label',k.name);s.title=k.hint;s.oninput=()=>setKnob(i,+s.value);s.ondblclick=()=>setKnob(i,NEUTRAL[k.key]);
    row.append(el('span','',k.name),out,s);at('.sound-row').append(row);sliders.push({s,out});
  });
  at('.knobs-flat').onclick=()=>{KNOBS.forEach((k,i)=>setKnob(i,NEUTRAL[k.key]));say('All four knobs are back to normal.');};

  /* ---------- graffiti: pointing at a key sprays its name on the wall ---------- */
  const wall=at('.graffiti'),PAINT=[['#ffd23c','#ff5a1f'],['#ff7d9c','#e0123f'],['#f7ff5c','#5fd400'],['#7fe9ff','#1d6bff'],['#6dffd8','#00a58c'],['#ffa0f5','#8b2bff']];
  let sprayed='';
  function graffiti(word='',i=0,still=false){
    if(!word){sprayed='';wall.classList.remove('up');return;}
    const [hi,lo]=PAINT[i%6],same=sprayed.split(' ')[0]===word.split(' ')[0];if(word===sprayed)return;sprayed=word;
    wall.style.setProperty('--hi',hi);wall.style.setProperty('--lo',lo);wall.querySelectorAll('b').forEach(b=>b.textContent=word);wall.classList.add('up');wall.classList.toggle('long',word.length>7);
    if(!(still&&same)){wall.classList.remove('spray');void wall.offsetWidth;if(!calm.matches)wall.classList.add('spray');}
  }

  /* ---------- sending the clip on ---------- */
  const bare=()=>clip.name.slice(0,120);
  async function job(work){if(!clip)return say(EMPTY);if(busy)return;busy=true;try{await work();}catch(e){say(e.message);}finally{busy=false;}}
  const save=()=>job(async()=>{
    const bytes=wav(await print()),name=clip.name.replace(/ edit( \d+)?$/,'')+(whole()&&neutral()&&!past.length?'':' edit');
    if(await askHelper()){
      const text=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(new Blob([bytes]));});
      const a=await fetch(helperUrl+'/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,wav:text})}),d=await a.json();
      if(!a.ok)throw new Error(d.error||'That could not be saved.');say(`Saved as “${d.file}” in your samples folder.`);
    }else{
      const u=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'})),l=document.createElement('a');l.href=u;l.download=name.replace(/[/\\:*?"<>|]/g,'-')+'.wav';l.click();setTimeout(()=>URL.revokeObjectURL(u),9000);say('Saved to your downloads.');
    }
  });
  const length=()=>(sel.b-sel.a)*long()/knobs.speed;
  let goal=null;function opener(to){goal=to;const b=at('.do-open');b.hidden=!to;if(to)b.textContent=to==='loops'?'Open Loops':'Open Drums';if(isOpen())frame();}
  const loopable=()=>length()>60?(say('A loop can be up to 60 seconds long. Click the window and move the handles in first.'),false):length()<.1?(say('That part is too short to loop.'),false):true;
  const tempoName=()=>bare()+(clip.bpm?' '+Math.round(clip.bpm*knobs.speed)+'bpm':'')+'.wav';
  // The Tape Deck opens by itself, because stretching is worked by hand there.
  const toDeck=()=>job(async()=>{
    if(!loopable())return;silence();say('Threading it onto the Tape Deck…');
    const d=await window.HauntedTape.take(tempoName(),wav(await print()));say(`“${clip.name}” is on the Tape Deck.`);if(wave.open)wave.close();host.leave();$('nav').querySelector('[data-target=tape]').click();
    studio().say(`“${clip.name}” is on the Tape Deck, matched to ${studio().bpm} BPM. Press Play tape.`+(d.replaced?' Undo brings the last tape back.':''));
  });
  const toLoops=()=>job(async()=>{
    if(!loopable())return;silence();say('Sending it to Loops…');
    const d=await window.HauntedLoops.take(tempoName(),wav(await print()));
    opener('loops');say(`In Loops, at ${d.row}: ${d.long}, matched to ${d.bpm} BPM. It plays in every bar of “${d.pattern}”.`);
  });
  function choosing(v){
    at('.pick').hidden=!v;at('.tools').hidden=v;
    if(v)at('.drums').replaceChildren(...window.HauntedDrums.names().map((n,i)=>{const b=el('button','',n);b.type='button';b.onclick=()=>toDrum(i,n);return b;}));
    if(isOpen())frame();
  }
  function toDrums(){
    if(!clip)return say(EMPTY);if(length()>30)return say('That’s long for a drum. Click the window and choose 30 seconds or less.');
    silence();choosing(true);say('Choose which drum should play this clip. It replaces that drum’s sound, and Undo at the top brings the old one back.');
    at('.drums button').focus({preventScroll:true});host.toTape();
  }
  const toDrum=(i,n)=>job(async()=>{await window.HauntedDrums.load(i,bare()+'.wav',wav(await print()));choosing(false);opener('drums');say(`${n} now plays your clip. Press Open Drums to use it in a beat.`);});

  /* ---------- the shelf of cassettes. They stay in this browser, apart from any project ---------- */
  const shelf=(()=>{
    const box=at('.tape-shelf'),rack=box.querySelector('.rack'),roll=box.querySelector('.roll'),note=box.querySelector('.roll-note');let taping=null;
    const wait=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
    const db=()=>db.job||(db.job=new Promise((ok,no)=>{const r=indexedDB.open('haunted-cassettes',1);r.onupgradeneeded=()=>{r.result.createObjectStore('cards',{keyPath:'id'});r.result.createObjectStore('tapes');};r.onsuccess=()=>ok(r.result);r.onerror=()=>{db.job=null;no(new Error('This browser won’t let the studio keep cassettes. A private window can cause that.'));};}));
    const cards=async()=>(await wait((await db()).transaction('cards').objectStore('cards').getAll())).sort((a,b)=>b.made-a.made);
    async function store(card,body){
      const t=(await db()).transaction(['cards','tapes'],'readwrite');t.objectStore('cards').put(card);if(body)t.objectStore('tapes').put(body,card.id);
      await new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>no(new Error(t.error?.name==='QuotaExceededError'?'The shelf is full. Erase a cassette to make room.':'That cassette could not be kept.'));});navigator.storage?.persist?.().catch(()=>{});
    }
    const drop=async id=>{const t=(await db()).transaction(['cards','tapes'],'readwrite');t.objectStore('cards').delete(id);t.objectStore('tapes').delete(id);await new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error);});};
    const sign=()=>JSON.stringify([sel,knobs,past.length]);
    async function keep(){
      await job(async()=>{
        if(clip.kept===sign())return say(`“${clip.name}” is already on the shelf.`);
        const id=crypto.randomUUID(),kind=clip.kind||(long()>75?'song':'clip');
        await store({id,name:clip.name,kind,seconds:long(),made:Date.now(),sel:{...sel},knobs:{...knobs},bpm:clip.bpm},{wav:wav(clip.buffer),events:clip.events||null});
        clip.kept=sign();say(`“${clip.name}” is on the shelf, handles and knobs included.`);
      });
    }
    async function pop(card){
      if(taping)return;
      try{const t=await wait((await db()).transaction('tapes').objectStore('tapes').get(card.id));if(!t)throw new Error('That cassette is empty.');
        const b=await decoder().decodeAudioData(t.wav.slice().buffer);box.close();fit(b,card.name,{kind:card.kind,events:t.events,sel:card.sel,knobs:card.knobs,bpm:card.bpm});clip.kept=sign();
        say(card.kind==='song'?`“${card.name}” is in. Press Watch the ghosts to play it in the studio.`:`“${card.name}” is in. Press Play.`);host.toTape();
      }catch(e){say(e.message);}
    }
    function cassette(card){
      const li=el('li','',null),b=el('button','cassette '+card.kind),row=el('div','under'),name=el('input');b.type='button';b.setAttribute('aria-label','Put in '+card.name);
      const paper=el('span','paper');paper.append(el('b','',card.name),el('i'));b.append(paper);b.onclick=()=>pop(card);
      name.value=card.name;name.maxLength=60;name.setAttribute('aria-label','Name of this cassette');name.onchange=async()=>{const n=name.value.trim();if(!n){name.value=card.name;return;}card.name=n;b.setAttribute('aria-label','Put in '+n);paper.firstChild.textContent=n;try{await store(card);}catch(e){say(e.message);}};
      const gone=el('button','','Erase');gone.type='button';let sure=0;gone.onclick=async()=>{if(!sure){gone.textContent='Really erase?';sure=setTimeout(()=>{sure=0;gone.textContent='Erase';},3000);return;}clearTimeout(sure);try{await drop(card.id);if(clip)clip.kept=null;await show();}catch(e){say('That cassette could not be erased.');}};
      row.append(name,el('span','',(card.kind==='song'?'Song, ':'Clip, ')+Math.floor(Math.round(card.seconds)/60)+':'+String(Math.round(card.seconds)%60).padStart(2,'0')),gone);li.append(b,row);return li;
    }
    async function show(){
      let list=[];try{list=await cards();}catch(e){say(e.message);}rack.replaceChildren(...list.map(cassette));box.querySelector('.bare').hidden=!!list.length;ready();
    }
    function ready(){const s=studio().song;roll.disabled=!s;roll.textContent=taping?'Stop recording':'Record my song';if(!taping)note.textContent=s?`Plays your song once from the top and puts it on a cassette. It takes ${clock(s.seconds)}.`:'Place some patterns in Song first. Then record it here.';}
    const progress=$('mixProgress'),meter=$('mixMeter');
    $('exportMix').onclick=()=>{
      if(!studio().song){status('Place patterns in Song before exporting a mix.');return;}
      if(capture||deckBusy||taping||starting){status('Finish the current recording or playback setup first.');return;}
      stopLoop();stopHearing();
      meter.removeAttribute('value');$('mixTime').textContent='Preparing…';
      progress.showModal();record(true);
    };
    function cancelMix(){if(taping)taping.stop=true;}
    $('mixCancel').onclick=cancelMix;
    progress.oncancel=e=>{e.preventDefault();cancelMix();};
    async function record(exportMix=false){
      if(taping){taping.stop=true;return;}
      const me=taping={stop:false},veil=window.GhostVeil,was=veil&&{note:veil.note,hit:veil.hit},events=[];let back=null,line=null;
      try{
        silence();quiet();ready();note.textContent='Getting ready…';await studio().ready();const c=studio().ctx;
        if(!exportMix&&veil){veil.note=(m,t,g,v)=>{events.push(['n',t,m,g,v]);was.note(m,t,g,v);};veil.hit=(r,v,t)=>{events.push(['h',t,r,v]);was.hit(r,v,t);};}
        line=await reel(c,studio().mix);
        if(me.stop)throw new Error('Recording cancelled.');
        const run=await studio().rollSong();back=run.back;const tail=2.5,end=run.time+run.seconds+tail;
        while(c.currentTime<end){
          await new Promise(r=>setTimeout(r,80));if(me.stop)throw new Error('Recording stopped. Nothing was kept.');
          if(!studio().playing&&c.currentTime<run.time+run.seconds-.15)throw new Error('The song was stopped before the end, so nothing was kept.');
          if(exportMix){
            meter.max=run.seconds+tail;meter.value=Math.max(0,c.currentTime-run.time);
            $('mixTime').textContent=me.stop?'Cancelling…':clock(meter.value)+' / '+clock(meter.max);
          }else note.textContent=`Recording… ${clock(Math.max(0,Math.min(run.seconds,c.currentTime-run.time)))} of ${clock(run.seconds)}.`;
        }
        await new Promise(r=>setTimeout(r,200));if(me.stop)throw new Error("Recording cancelled.");line.stop();const {buffer,peak}=splice(line.chunks,Math.round(run.time*c.sampleRate),Math.round(end*c.sampleRate),c.sampleRate);
        if(peak<2e-4)throw new Error('The song came out silent. Check that nothing is muted.');
        if(exportMix){
          const name=projectFile.name.replace(/\.json$/i,'')+' - mix.wav';
          download(new Blob([wav(buffer)],{type:'audio/wav'}),name);
          status('Download requested for '+name+'.');return;
        }
        const n=(await cards()).filter(k=>k.kind==='song').length+1,list=events.map(e=>[e[0],+(e[1]-run.time).toFixed(4),...e.slice(2)]).filter(e=>e[1]>-.01).sort((a,b)=>a[1]-b[1]);
        await store({id:crypto.randomUUID(),name:'Song '+n,kind:'song',seconds:buffer.duration,made:Date.now(),bpm:studio().bpm},{wav:wav(buffer),events:list});
        say('Your song is on a cassette. Click its name to rename it, or the cassette to put it in.');
      }catch(e){if(exportMix)status(me.stop?'Export cancelled.':e.message);else say(e.message);if(studio().playing)$('stop').click();}
      finally{line?.stop();if(veil)Object.assign(veil,was);back?.();taping=null;if(exportMix)progress.close();else await show();}
    }
    roll.onclick=()=>record();box.querySelector('.shelf-done').onclick=()=>box.close();
    box.addEventListener('cancel',e=>{if(taping)e.preventDefault();});box.addEventListener('close',()=>{if(taping)taping.stop=true;});
    return {keep,async show(){silence();box.showModal();say('Click a cassette to put it in the boombox.');await show();}};
  })();

  /* ---------- the keys ---------- */
  put(canvas,on(0,3.22,1.315,.315));put(label,on(0,2.31,.78,.105));
  const KEYS=['.key-play','.key-stop','.key-edit','.key-loop','.key-drum','.key-keep'],WORDS=['Play','Stop','Cut it','Loop it','Drum it','Keep it'];
  KEYS.forEach((s,i)=>{
    const k=at(s);put(k,[KEY(i)/1900,1232/1458,(KEY(i)+78)/1900,1320/1458]);
    const down=v=>{if(v)pressed.set(i,true);else if(pressed.delete(i)===false)return;k.classList.toggle('down',v);wake();if(!raf)paint();};
    k.addEventListener('pointerdown',e=>{down(true);if(e.pointerType==='touch'){graffiti(WORDS[i],i);setTimeout(graffiti,1100);}else if(!i)setTimeout(()=>{if(sprayed===WORDS[0])graffiti();},700);});for(const t of ['pointerup','pointercancel','pointerleave'])k.addEventListener(t,()=>down(false));
  });
  // pointing at any part sprays its name and says what it does
  const point=[...KEYS.map((s,i)=>[at(s),WORDS[i],i,()=>at(s).dataset.hint]),[canvas,'Cut it',2,()=>'Click the window to open it large and edit the sound'],...KNOBS.map((k,i)=>[caps[i],()=>k.word+' '+k.show(knobs[k.key]),i,()=>k.hint+'. Drag to turn it.'])];
  let kept=null;for(const [e,word,i,hint] of point){
    const show=()=>{graffiti(typeof word==='function'?word():word,i);if(kept==null)kept=host.spoken();say(hint());},gone=()=>{if(e.matches(':focus-visible'))return;graffiti();if(kept!=null&&host.spoken()===hint())say(kept);kept=null;};
    e.addEventListener('pointerenter',v=>{if(v.pointerType!=='touch')show();});e.addEventListener('pointerleave',v=>{if(v.pointerType!=='touch')gone();});
    e.addEventListener('focus',()=>{if(e.matches(':focus-visible'))show();});e.addEventListener('blur',()=>{graffiti();kept=null;});
  }
  const press=(q,f)=>lean.querySelectorAll(q).forEach(b=>b.addEventListener('click',f));
  press('.do-play',e=>e.currentTarget.classList.contains('toggle')?toggle():play());press('.key-stop',silence);
  press('.do-edit',wave.show);canvas.onclick=wave.show;canvas.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();wave.show();}};
  press('.do-trim',trim);press('.do-loud',normalize);press('.do-undo',undo);press('.do-save',save);press('.do-deck',toDeck);press('.do-loop-it',toLoops);press('.do-drum',toDrums);press('.do-keep',shelf.keep);press('.do-shelf',shelf.show);
  press('.pick-no',()=>{choosing(false);say('Nothing was changed.');});
  press('.do-open',()=>{const to=goal;host.leave();$('nav').querySelector('[data-target=keys]').click();$(to==='loops'?'loopPanelKey':'drumPanelKey').click();});
  press('.do-watch',async()=>{if(!clip)return say(EMPTY);if(!voice)await play();if(voice){watch();studio().say(`“${clip.name}” is playing on the boombox. The square Stop key ends it.`);}});
  const file=at('.sound-file');press('.do-load',()=>{file.value='';file.click();});file.onchange=()=>loadFile(file.files[0]);
  $('stop').addEventListener('click',()=>{if(voice)silence();});                                         // Stop stops everything
  $('play').addEventListener('click',()=>{if(voice&&clip.kind==='song')silence();},true);               // two songs at once is a mess
  showKnobs();
  return {insert,fit,loadFile,silence,reel,splice,context:decoder,wake,drawWave,get clip(){return clip;},get sel(){return sel;},get knobs(){return knobs;},get playing(){return !!voice;},print,hits,setKnob,
    resize(){const d=Math.min(2,devicePixelRatio||1),w=Math.round(face.offsetWidth*d),h=Math.round(face.offsetHeight*d);if(life.width!==w||life.height!==h){life.width=w;life.height=h;}drawWave();wake();wave.draw();}};
};
