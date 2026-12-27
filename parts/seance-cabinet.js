'use strict';
// THE SÉANCE CABINET, a choir of ghosts. No recordings: each singer is a buzz, like the one vocal
// folds make, plus breath noise. Five narrow filters stand in for the mouth. A vowel is only
// where those five peaks sit, so moving them turns "ooh" into "aah" into "eee".
const VOWELS=[  // [frequency, loudness in dB, width] for each of the five peaks
  [[350,0,85],[760,-9,95],[2650,-27,200],[3500,-31,240],[4900,-38,300]],
  [[800,0,120],[1200,-3,130],[2850,-17,220],[3700,-21,260],[4950,-32,320]],
  [[300,0,85],[2200,-4,150],[2950,-8,220],[3800,-14,260],[4950,-24,320]]];
const SINGERS=[[0,0,5.1,.13],[-.55,-9,4.7,.19],[.55,8,5.5,.11],[-.95,13,5.9,.23],[.95,-14,4.5,.17],[.2,5,6.2,.29]]; // [left/right, cents off, vibrato Hz, wander Hz]
const MASS=1.9;
let buzz,wind;
function buildSeance(inst,out){
  if(!buzz){
    const n=80,re=new Float32Array(n),im=new Float32Array(n);
    for(let k=1;k<n;k++){const level=Math.pow(k,-1.03),turn=k*k*.37;re[k]=level*Math.sin(turn);im[k]=level*Math.cos(turn);}
    buzz=ctx.createPeriodicWave(re,im);
    wind=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=wind.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
  }
  const parts=[],keep=n=>(parts.push(n),n),gain=v=>{const g=keep(ctx.createGain());g.gain.value=v;return g;};
  const turning=hz=>{const o=keep(ctx.createOscillator());o.frequency.value=hz;o.start();return o;};
  const input=gain(1),body=gain(MASS),mouth=turning(.21),mouthDepth=gain(0);mouth.connect(mouthDepth);
  const peaks=VOWELS[0].map(()=>{const f=keep(ctx.createBiquadFilter()),g=gain(0);f.type='bandpass';input.connect(f).connect(g).connect(body);return {f,g};});
  mouthDepth.connect(peaks[0].f.detune);mouthDepth.connect(peaks[1].f.detune);
  // A little of the chest, so high notes above the first peak keep their body.
  const chest=keep(ctx.createBiquadFilter()),chestLevel=gain(.16);chest.type='lowpass';chest.frequency.value=700;chest.Q.value=.4;input.connect(chest).connect(chestLevel).connect(body);
  const singers=SINGERS.map(([,,fast,slow])=>{
    const mod=gain(1),shake=gain(0),roam=gain(0);
    turning(fast).connect(shake).connect(mod);turning(slow).connect(roam).connect(mod);return {mod,shake,roam};
  });
  const join=keep(ctx.createDynamicsCompressor());join.threshold.value=-16;join.knee.value=12;join.ratio.value=8;join.attack.value=.006;join.release.value=.25;
  const echo=keep(ctx.createDelay(2)),feedback=gain(.34),echoWet=gain(0),reverb=keep(ctx.createConvolver()),reverbWet=gain(0),level=gain(inst.settings.synthLevel??1);
  reverb.buffer=roomSound;body.connect(join);body.connect(echo);echo.connect(feedback).connect(echo);echo.connect(echoWet).connect(join);
  body.connect(reverb);echoWet.connect(reverb);reverb.connect(reverbWet).connect(join);join.connect(level).connect(out);
  return {parts,input,peaks,mouthDepth,singers,echo,echoWet,reverbWet,join,level};
}
function updateSeance(rig,immediate){
  const t=ctx.currentTime,{settings:s}=rig.inst;
  const set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.05);};
  const at=s.mouth*2,from=Math.min(1,Math.floor(at)),mix=at-from,size=Math.pow(2,s.throat*.42);
  rig.peaks.forEach(({f,g},i)=>{
    const [fa,la,wa]=VOWELS[from][i],[fb,lb,wb]=VOWELS[from+1][i],hz=fa*Math.pow(fb/fa,mix);
    set(f.frequency,Math.min(hz*size,ctx.sampleRate*.45));set(f.Q,hz/(wa+(wb-wa)*mix));set(g.gain,Math.pow(10,(la+(lb-la)*mix)/20));
  });
  set(rig.mouthDepth.gain,s.drift*170);
  for(const x of rig.singers){set(x.shake.gain,s.drift*s.drift*46+s.drift*7);set(x.roam.gain,s.drift*26);}
  set(rig.echoWet.gain,s.delay);set(rig.reverbWet.gain,s.reverb*1.25);set(rig.echo.delayTime,60/bpm*.75);
}
function playSeance(rig,midi,time,gate,velocity){
  const {settings:s}=rig.inst,amp=ctx.createGain(),peak=.2*(velocity/100),up=Math.min(gate,s.swell),off=time+gate,end=off+s.fade;
  const top=peak*Math.sqrt(up/s.swell);   // a short tap on a slow swell gets only part of the way
  amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(top,time+up);amp.gain.setValueAtTime(top,off);
  amp.gain.exponentialRampToValueAtTime(.0001,end);
  const voice={hz:440*Math.pow(2,(midi-69)/12),time,end:end+.02,gate,attack:s.swell,decay:.01,release:s.fade,amp,rig,layers:{}};
  amp.connect(rig.input);voices.add(voice);followSeance(voice,true);return voice;
}
function followSeance(voice,initial=false){
  if(voice.stopping||voice.end<=ctx.currentTime)return;
  const {inst:{settings:s},singers}=voice.rig,at=initial?voice.time:Math.max(voice.time,ctx.currentTime);
  const sing=Math.cos(s.breath*Math.PI/2),sigh=Math.sin(s.breath*Math.PI/2);
  const layer=(id,make,level)=>{
    let part=voice.layers[id];
    if(!part){
      if(!level)return;
      part=voice.layers[id]=make();const {osc,mix}=part;mix.gain.value=0;
      osc.onended=()=>{
        part.loose();osc.disconnect();mix.disconnect();delete voice.layers[id];
        if(!Object.keys(voice.layers).length){voice.amp.disconnect();voices.delete(voice);}
      };
      osc.stop(voice.end);
    }
    const g=part.mix.gain;g.cancelScheduledValues(at);
    if(initial)g.setValueAtTime(level,at);else g.setTargetAtTime(level,at,.06);
  };
  SINGERS.forEach(([side,cents],i)=>layer('s'+i,()=>{
    const osc=ctx.createOscillator(),mix=ctx.createGain(),pan=ctx.createStereoPanner(),{mod}=singers[i];
    const tune=cents*(.35+s.drift),late=i?Math.random()*.05:0,start=at+late;
    osc.setPeriodicWave(buzz);osc.frequency.value=voice.hz;pan.pan.value=s.crowd===1?0:side*.85;
    // Singers slide up into a note instead of landing on it exactly.
    osc.detune.setValueAtTime(tune-(initial?18+60*s.drift*Math.random():0),start);osc.detune.linearRampToValueAtTime(tune,start+.09);
    mod.connect(osc.detune);osc.connect(mix).connect(pan).connect(voice.amp);osc.start(start);
    return {osc,mix,loose(){mod.disconnect(osc.detune);pan.disconnect();}};
  },i<s.crowd?sing/Math.sqrt(s.crowd):0));
  layer('breath',()=>{
    const osc=ctx.createBufferSource(),mix=ctx.createGain();osc.buffer=wind;osc.loop=true;
    osc.connect(mix).connect(voice.amp);osc.start(at,Math.random()*2.5);return {osc,mix,loose(){}};
  },sigh*1.5);
}
function disposeSeance(rig){
  for(const v of voices)if(v.rig===rig)releaseVoice(v);
  rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{for(const n of rig.parts){if(n instanceof OscillatorNode)n.stop();n.disconnect();}},150);
}

// The Séance Cabinet's own knobs. It also uses Echo, Space and the mix from the list above.

const seanceKnobs=[
  ['mouth','Mouth',0,1,.005,.18,'seanceMain',v=>v<.12?'Ooh':v<.38?'Ooh – Aah':v<.62?'Aah':v<.88?'Aah – Eee':'Eee','The shape of the singers’ mouths'],
  ['breath','Breath',0,1,.01,.22,'seanceMain',percent,'From singing to whispering'],
  ['crowd','Crowd',1,6,1,4,'seanceMain',v=>v===1?'1 voice':v+' voices','How many ghosts sing each note'],
  ['throat','Throat',-1,1,.01,0,'seance',v=>Math.abs(v)<.04?'Natural':v<0?'Giant '+Math.round(-v*100)+'%':'Child '+Math.round(v*100)+'%','The size of the singers, without changing the note'],
  ['drift','Drift',0,1,.01,.35,'seance',percent,'How far the voices waver and wander apart'],
  ['swell','Swell',.01,3,.01,.1,'seance',v=>v.toFixed(2)+' s','How slowly each note appears'],
  ['fade','Fade',.05,5,.01,1.6,'seance',v=>v.toFixed(2)+' s','How long each note takes to vanish'],
];

const seanceDefaults={...defaults,...Object.fromEntries(seanceKnobs.map(d=>[d[0],d[5]])),delay:.06,reverb:.5};
const seanceSounds=[
  ['First Contact','triangle',{}],
  ['Empty Chapel','triangle',{mouth:.02,breath:.12,crowd:6,drift:.3,swell:.9,fade:3.2,reverb:.72,delay:0}],
  ['Open Mouths','triangle',{mouth:.5,breath:.1,crowd:6,drift:.42,swell:.12,fade:1.3,reverb:.45}],
  ['Whisper Room','triangle',{mouth:.62,breath:.94,crowd:3,drift:.5,swell:.06,fade:.7,delay:.3,reverb:.4}],
  ['Lone Widow','triangle',{mouth:.4,breath:.2,crowd:1,drift:.72,swell:.1,fade:.9,delay:.2,reverb:.55}],
  ['The Giants','triangle',{mouth:.32,breath:.16,crowd:5,throat:-.85,drift:.3,swell:.3,fade:2,reverb:.55}],
  ['Lost Children','triangle',{mouth:.9,breath:.3,crowd:4,throat:.8,drift:.55,swell:.2,fade:1.5,delay:.28,reverb:.6}],
  ['Table Knock','triangle',{mouth:.5,breath:.35,crowd:3,drift:.15,swell:.01,fade:.28,delay:.24,reverb:.3}]
];

const SHADES=[['#3b2417','#bff3dc'],['#1f2f2b','#ffcf9a'],['#40202a','#ffd3dc'],['#2b2a3a','#c4d8ff'],['#4a3a1c','#fff0b0'],['#232323','#e9e4d6'],['#1e3340','#a8ecff'],['#33402a','#dcf5a4']];

const cabinet=i=>'<img class="machine cabinet-pic" alt="" src="'+window.SEANCE_ART.img.thumb+'" style="border-color:'+finishOf(i)[1]+'">';

// THE SÉANCE CABINET'S FACE. The pictures are Blender renders (see seance-cabinet/), all drawn on one
// 2000 x 974 sheet so they line up: smoke at the back, up to six singers, curtains and candles, then
// the frame. Each singer has five mouths, and the knobs and notes decide how to blend them.
const Cabinet=(()=>{
  const art=window.SEANCE_ART,at=art.at,[wx,wy,wr,wb]=at.win,ww=wr-wx,wh=wb-wy,W=2000,H=974,CROP=[1300,776];
  const make=(tag,cls,parent)=>{const e=document.createElement(tag);if(cls)e.className=cls;parent?.append(e);return e;};
  const root=make('section','',document.body);root.id='seanceCabinet';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','The Séance Cabinet');
  const face=make('div','sc-face',root),stage=make('div','sc-stage'),glass=make('canvas','',stage),frame=make('img','',stage);frame.alt='';
  glass.setAttribute('role','img');glass.setAttribute('aria-label','Veiled ghosts singing behind glass');
  const eyes=at.eyes.map(([x,y])=>{const e=make('i','sc-eye',stage);e.style.left=x/W*100+'%';e.style.top=y/H*100+'%';return e;});
  const name=make('div','sc-name',face),sounds=make('div','sc-sounds',face),mix=make('div','sc-mix',face),shut=make('button','sc-shut',face);
  shut.type='button';shut.textContent='×';shut.title='Close';shut.setAttribute('aria-label','Close the Séance Cabinet');shut.onclick=()=>toggleSynth(false);
  const spots={mouth:[1451,468,64],breath:[1631,468,64],crowd:[1811,468,64],delay:[1521,655,56],reverb:[1742,655,56],throat:[248,869,56],drift:[528,869,56],swell:[808,869,56],fade:[1088,869,56]};
  const pics={};let loaded=false,seated=null,u=1;
  function load(){
    if(loaded)return;loaded=true;frame.src=art.img.frame;root.style.setProperty('--sc-cap','url('+new URL(art.img.cap,document.baseURI).href+')');
    for(const [k,v] of Object.entries(art.img))if(!['frame','cap','thumb'].includes(k)){const im=pics[k]=new Image();im.src=v;}
  }
  // The knobs are the studio's own. They move into the cabinet while it is open and go back after.
  const moved=[];
  function lend(el,to,fit){const mark=document.createComment('');el.before(mark);to.append(el);moved.push([el,mark]);fit?.(el);}
  function giveBack(){while(moved.length){const [el,mark]=moved.pop();mark.replaceWith(el);el.classList.remove('sc-knob','low');el.style.cssText=el.style.getPropertyValue('--angle')?'--angle:'+el.style.getPropertyValue('--angle'):'';}}
  function room(){
    const top=Math.max(0,document.querySelector('.top').getBoundingClientRect().bottom),deck=document.querySelector('.deck').getBoundingClientRect(),low=deck.top>innerHeight*.4?innerHeight-Math.min(deck.top,innerHeight):0;
    return {top,low,u:Math.min((innerWidth-20)/W,(innerHeight-top-low-10)/H)};
  }
  function place(){
    const open=synthOpen&&!drumPanel&&inst.type==='seance'&&view==='keys',space=open&&room(),want=!open?null:space.u>=.5?'full':'window';
    if(open)load();
    if(want!==seated){
      const held=document.activeElement;giveBack();seated=want;root.hidden=want!=='full';$('work').inert=want==='full';
      if(want==='full'){
        face.prepend(stage);
        for(const [id,[x,y,q]] of Object.entries(spots))lend($(id).closest('.control'),face,el=>{el.classList.add('sc-knob');if(y>800)el.classList.add('low');el.style.setProperty('--x',x);el.style.setProperty('--y',y);el.style.setProperty('--q',q);});
        lend($('instName'),name);lend($('instMenu'),name);lend($('patchWindow'),sounds);lend($('mixControls'),mix);lend($('auditionSynth'),face);
        (held&&held!==document.body&&held.isConnected&&root.contains(held)?held:shut).focus({preventScroll:true});
      }else if(want==='window')$('seanceGlass').append(stage);
    }
    if(want==='full'){u=space.u;Object.assign(root.style,{top:space.top+'px',bottom:space.low+'px'});face.style.setProperty('--u',u+'px');}
    if(want==='window')requestAnimationFrame(()=>{u=$('seanceGlass').clientWidth/CROP[0];stage.style.setProperty('--u',u+'px');});
  }
  // ---- the moving picture
  const presence=[0,0,0,0,0,0],voicebox=[0,0,0,0,0,0],still=[0,0,0,0,0,0],g=glass.getContext('2d');let last=0,flick=[],fog=null,wasReady=false;
  const bodies=at.s.map(()=>document.createElement('canvas'));
  const ready=()=>loaded&&Object.values(pics).every(p=>p.complete&&p.naturalWidth);
  function mist(){
    if(fog)return fog;fog=document.createElement('canvas');fog.width=640;fog.height=360;const f=fog.getContext('2d');
    for(let i=0;i<150;i++){
      const y=360*Math.pow(Math.random(),.6),q=40+Math.random()*95,x=Math.random()*640,m=f.createRadialGradient(x,y,0,x,y,q),a=.05+.13*y/360;m.addColorStop(0,'rgba(196,232,222,'+a+')');m.addColorStop(1,'rgba(196,232,222,0)');f.fillStyle=m;
      for(const d of[-640,0,640]){f.save();f.translate(d,0);f.fillRect(x-q,y-q,q*2,q*2);f.restore();}
    }
    return fog;
  }
  // How loudly singer i is singing now: the loudest note, each singer a breath behind the last.
  function loudness(i,t){
    let v=0;
    for(const n of voices)if(n.rig.inst===inst&&!n.stopping){const d=t-i*.035-n.time;if(d<0||t>=n.end)continue;v=Math.max(v,d<n.gate?Math.min(1,d/Math.max(.05,n.attack)+.05):Math.pow(Math.max(0,1-(d-n.gate)/n.release),1.7));}
    return v;
  }
  function body(i,open){
    const full=pics['s'+i],{full:F,face:C}=at.s[i],c=bodies[i],x=C[0]-F[0],y=C[1]-F[1],w=pics['s'+i+'_aah'].naturalWidth,h=pics['s'+i+'_aah'].naturalHeight;
    if(c.width!==full.naturalWidth){c.width=full.naturalWidth;c.height=full.naturalHeight;}
    const b=c.getContext('2d'),m=settings.mouth*2,aah=(m<1?m:2-m)*open,mix={ooh:m<1?(1-m)*open:0,eee:m>1?(m-1)*open:0,half:0,aah:0,rest:1-open};
    if(open<.5){mix.half=aah*2;mix.rest-=aah;}else{mix.half=aah*2*(1/open-1);mix.aah=aah-mix.half;}
    const sum=Object.values(mix).reduce((a,v)=>a+Math.max(0,v),0);
    b.globalCompositeOperation='copy';b.globalAlpha=1;b.drawImage(full,0,0);b.globalCompositeOperation='source-over';b.clearRect(x,y,w,h);b.globalCompositeOperation='lighter';
    for(const [k,v] of Object.entries(mix)){if(v<.004)continue;b.globalAlpha=v/sum;if(k==='rest')b.drawImage(full,x,y,w,h,x,y,w,h);else b.drawImage(pics['s'+i+'_'+k],x,y);}
    return c;
  }
  function draw(){
    if(!seated||performance.now()-last<(reduced.matches?150:33))return;
    if(!ready())return;last=performance.now();
    const dpr=Math.min(2,devicePixelRatio||1),k=Math.min(1.25,u*dpr),w=Math.round(ww*k),h=Math.round(wh*k);if(!w||!h)return;
    if(glass.width!==w||glass.height!==h){glass.width=w;glass.height=h;}
    const now=reduced.matches?0:last/1000,s=settings,t=ctx&&!silent('synth:'+inst.id)?ctx.currentTime:-1;let choir=0;
    g.setTransform(k,0,0,k,-wx*k,-wy*k);g.globalCompositeOperation='source-over';g.globalAlpha=1;
    const drift=Math.sin(now*.13)*16;g.drawImage(pics.back,wx-24+drift,wy-14+Math.cos(now*.1)*7,ww+48,wh+28);
    for(let i=5;i>=0;i--){
      const sing=t<0?0:loudness(i,t);voicebox[i]+=(sing-voicebox[i])*(sing>voicebox[i]?.55:.22);if(i<s.crowd)choir=Math.max(choir,voicebox[i]);
      presence[i]+=((i<s.crowd?1:0)-presence[i])*(reduced.matches?1:.07);const here=presence[i];if(here<.01)continue;
      still[i]+=.02+.03*voicebox[i];const quiver=reduced.matches?1:1-.12*s.drift*(.5+.5*Math.sin(still[i]*9+i*2)),open=Math.min(1,Math.pow(voicebox[i],.7)*quiver);
      const {full:F,face:C}=at.s[i],cx=(C[0]+C[2])/2,size=Math.pow(2,-s.throat*.24),sway=(1.2+4*s.drift);
      g.save();g.globalAlpha=here*(i>2?.86:1)*(1-.30*s.breath);
      g.translate(cx+Math.sin(now*(.42+i*.07)+i*1.7)*sway,wb+(1-here)*34+Math.cos(now*(.33+i*.05)+i)*sway*.5-4*open);g.rotate(Math.sin(now*(.29+i*.04)+i*2.3)*.0035*sway);g.scale(size,size);
      g.drawImage(body(i,open),F[0]-cx,F[1]-wb);
      if(s.breath>.08&&open>.03){                                             // breath leaving the mouth
        const my=C[1]+(C[3]-C[1])*.70-wb,q=(C[2]-C[0])*(.55+.7*open),p=g.createRadialGradient(0,my,2,0,my+q*.25,q);
        p.addColorStop(0,'rgba(205,240,230,'+.50*s.breath*open+')');p.addColorStop(1,'rgba(205,240,230,0)');g.globalAlpha=here;g.fillStyle=p;g.fillRect(-q,my-q,q*2,q*2.4);
      }
      g.restore();
    }
    g.globalAlpha=1;g.drawImage(pics.fore,wx,wy);
    g.globalCompositeOperation='lighter';
    at.flames.forEach(([x,y],i)=>{
      flick[i]=(flick[i]??.6)+((.42+Math.random()*.4+choir*.45)-(flick[i]??.6))*(reduced.matches?0:.22);const q=95+75*flick[i],l=g.createRadialGradient(x,y,1,x,y,q);
      l.addColorStop(0,'rgba(255,176,84,'+.40*flick[i]+')');l.addColorStop(.35,'rgba(255,120,36,'+.13*flick[i]+')');l.addColorStop(1,'rgba(255,90,20,0)');g.fillStyle=l;g.fillRect(x-q,y-q,q*2,q*2);
    });
    g.globalCompositeOperation='source-over';
    if(s.breath>.02){const f=mist(),x=((now*9)%ww);g.globalAlpha=Math.min(1,s.breath*(.62+.38*choir));g.drawImage(f,wx-x,wy,ww,wh);g.drawImage(f,wx-x+ww,wy,ww,wh);}
    for(const e of eyes)e.style.opacity=(.12+.88*choir).toFixed(3);
    if(!wasReady){wasReady=true;stage.classList.add('ready');}
  }
  addEventListener('resize',place);addEventListener('scroll',()=>{if(seated==='full')place();},{passive:true});
  return {place,draw,thumb:art.img.thumb,get seated(){return seated;}};
})();
