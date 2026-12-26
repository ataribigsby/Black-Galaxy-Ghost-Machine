'use strict';
// RUMPLESTILTSONG, a bowed cello and viola. No recordings. Each string is the zigzag a real string makes
// as the bow catches it and lets go, plus hair noise that comes in one puff per catch. That goes through
// a wooden body, built as a cluster of ringing tones. The strings stay on separate channels until the
// body, so the screen can draw each one. Most knobs act on the rig, so they move notes already sounding.
const STRAWS=[[-.32,-5,5.15],[.3,6,5.6],[.04,-9,4.8]];   // [left/right, cents off, vibrato Hz]
let gut,rosin,shiver,bodies;
function carveBodies(){
  let seed=1812;const chance=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const harmonics=128,re=new Float32Array(harmonics),im=new Float32Array(harmonics);
  // The bow sits about a ninth of the way along, which thins every ninth overtone.
  for(let k=1;k<harmonics;k++)im[k]=Math.pow(Math.abs(Math.sin(Math.PI*k/9.2)),.35)/Math.pow(k,1.02);
  gut=ctx.createPeriodicWave(re,im);
  const rate=ctx.sampleRate;
  rosin=ctx.createBuffer(1,rate*3,rate);{const d=rosin.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=chance()*2-1;}
  // The unsteady hand: a slow random wander, joined end to end so it can loop.
  shiver=ctx.createBuffer(1,rate*4,rate);{
    const d=shiver.getChannelData(0),n=4*22,p=Array.from({length:n},()=>chance()*2-1);
    for(let i=0;i<d.length;i++){const x=i/d.length*n,j=Math.floor(x),f=(1-Math.cos((x-j)*Math.PI))/2;d[i]=p[j%n]*(1-f)+p[(j+1)%n]*f;}
  }
  // [lowest tone, where the bright "bridge" bump sits] for the cello, then the viola
  bodies=[[96,2100],[215,2900]].map(([low,bridge])=>{
    const buffer=ctx.createBuffer(2,Math.floor(rate*.32),rate),tones=64,made=[];
    for(let i=0;i<tones;i++){
      const hz=low*Math.pow(7000/low,(i+(i?chance()*.7-.35:0))/tones);
      const bump=Math.exp(-Math.pow(Math.log2(hz/bridge)/.55,2)),dip=Math.exp(-Math.pow(Math.log2(hz/(bridge*.55))/.35,2));
      const top=hz>bridge*1.5?Math.pow(bridge*1.5/hz,1.7):1;
      made.push([hz,(i<5?1.5:.75)*(.45+chance()*.8)*(1+1.1*bump)*(1-.5*dip)*top*hz/900*(hz<700?700/hz:1),12+chance()*22,chance()<.5?-1:1]);
    }
    for(let c=0;c<2;c++){
      const d=buffer.getChannelData(c);
      for(const [hz,loud,q,sign] of made){
        const w=2*Math.PI*hz/rate,fall=Math.PI*hz/q/rate,a=sign*loud*(1+(chance()-.5)*.7)*fall*1.15;
        for(let i=0;i<d.length;i++){const e=Math.exp(-fall*i);if(e<1e-4)break;d[i]+=a*e*Math.sin(w*i);}
      }
      d[0]+=.06;
    }
    return buffer;
  });
}
function buildRumple(inst,out){
  if(!gut)carveBodies();
  const parts=[],keep=n=>(parts.push(n),n),gain=v=>{const g=keep(ctx.createGain());g.gain.value=v;return g;};
  const looped=(buffer,from,speed=1)=>{const b=keep(ctx.createBufferSource());b.buffer=buffer;b.loop=true;b.playbackRate.value=speed;b.start(0,from);return b;};
  const steady=v=>{const c=keep(ctx.createConstantSource());c.offset.value=v;c.start();return c;};
  const filter=(type,hz,q)=>{const f=keep(ctx.createBiquadFilter());f.type=type;f.frequency.value=hz;f.Q.value=q;return f;};
  const input=gain(1),split=keep(ctx.createChannelSplitter(3)),wood=gain(1),press=steady(0);
  input.channelCount=3;input.channelCountMode='explicit';input.channelInterpretation='discrete';input.connect(split);
  const strings=STRAWS.map(([side,,hz],i)=>{
    const pitch=gain(1),tune=steady(0),shake=gain(0),crunch=gain(0),wander=looped(shiver,i*1.3,.9+i*.13),level=gain(0),flutter=gain(0),pan=keep(ctx.createStereoPanner());
    tune.connect(pitch);wander.connect(shake).connect(pitch);wander.connect(flutter).connect(level.gain);
    const hair=looped(rosin,i*.9,1),low=filter('lowpass',160,.5),band=filter('bandpass',1900+i*260,.45),noise=gain(0);
    hair.connect(low).connect(crunch).connect(pitch);hair.connect(band).connect(noise);
    const rock=keep(ctx.createOscillator()),vibrato=gain(0);rock.frequency.value=hz;rock.connect(vibrato);rock.start();
    const tap=keep(ctx.createAnalyser());tap.fftSize=4096;
    pan.pan.value=side;split.connect(level,i);level.connect(tap);level.connect(pan).connect(wood);
    return {pitch,tune,shake,crunch,level,flutter,noise,vibrato,tap};
  });
  const cello=keep(ctx.createConvolver()),viola=keep(ctx.createConvolver()),celloLevel=gain(1),violaLevel=gain(0),body=gain(1);
  cello.normalize=viola.normalize=false;cello.buffer=bodies[0];viola.buffer=bodies[1];
  wood.connect(cello).connect(celloLevel).connect(body);wood.connect(viola).connect(violaLevel).connect(body);
  const join=keep(ctx.createDynamicsCompressor());join.threshold.value=-14;join.knee.value=14;join.ratio.value=4;join.attack.value=.012;join.release.value=.25;
  const echo=keep(ctx.createDelay(2)),feedback=gain(.32),echoWet=gain(0),reverb=keep(ctx.createConvolver()),reverbWet=gain(0),level=gain(inst.settings.synthLevel??1);
  const scope=keep(ctx.createAnalyser());scope.fftSize=4096;
  reverb.buffer=roomSound;body.connect(join);body.connect(echo);echo.connect(feedback).connect(echo);echo.connect(echoWet).connect(join);
  body.connect(reverb);echoWet.connect(reverb);reverb.connect(reverbWet).connect(join);join.connect(level).connect(out);level.connect(scope);
  return {parts,input,strings,press,celloLevel,violaLevel,echo,echoWet,reverbWet,join,level,scope};
}
function updateRumple(rig,immediate){
  const t=ctx.currentTime,{settings:s}=rig.inst;
  const set=(param,value)=>{param.cancelScheduledValues(t);if(immediate)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.04);};
  rig.strings.forEach((x,i)=>{
    const on=i<s.rsVoices?1/Math.pow(s.rsVoices,.6):0,g=s.rsGrain/2;   // full grain is as rough as still sounds like a cello
    set(x.tune.offset,s['rsOct'+(i+1)]*1200+(s.rsVoices===1?0:STRAWS[i][1]*s.rsTangle*2.4));
    set(x.level.gain,on);set(x.flutter.gain,on*(.05+g*.3));set(x.shake.gain,2+g*9+s.rsTangle*9);set(x.crunch.gain,g*g*260);
    set(x.noise.gain,g*(.35+g*1.2));set(x.vibrato.gain,s.rsVibrato*34);
  });
  set(rig.press.offset,(s.rsPress-1)*1800);
  set(rig.celloLevel.gain,Math.cos(s.rsBody*Math.PI/2));set(rig.violaLevel.gain,Math.sin(s.rsBody*Math.PI/2));
  set(rig.echoWet.gain,s.delay);set(rig.reverbWet.gain,s.reverb*1.1);set(rig.echo.delayTime,60/bpm*.75);
}
function playRumple(rig,midi,time,gate,velocity){
  const {settings:s}=rig.inst,hz=440*Math.pow(2,(midi-69)/12),made=[],own=n=>(made.push(n),n),gain=v=>{const g=own(ctx.createGain());g.gain.value=v;return g;};
  const amp=gain(0),merge=own(ctx.createChannelMerger(3)),tone=own(ctx.createBiquadFilter());
  for(const n of [amp,tone]){n.channelCount=3;n.channelCountMode='explicit';n.channelInterpretation='discrete';}
  // The swell: slow to start, then blooming. A short note on a slow bow gets only part of the way.
  const up=Math.min(gate,s.rsSwell),top=.26*(velocity/100)*Math.pow(up/s.rsSwell,.4),off=time+gate,end=off+s.rsFade,settle=.8;
  amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(top*.3,time+up*.5);amp.gain.linearRampToValueAtTime(top,time+up);
  if(gate>up+.02){amp.gain.setTargetAtTime(top*.82,time+up,settle);amp.gain.setValueAtTime(top*(.82+.18*Math.exp(-(gate-up)/settle)),off);}
  amp.gain.exponentialRampToValueAtTime(.0001,end);
  // A bow that leans in harder is brighter as well as louder, and a lifted bow goes dark first.
  const bright=Math.min(900*Math.pow(hz/130,.55)+1500,ctx.sampleRate*.2);
  tone.type='lowpass';tone.Q.value=-1;tone.frequency.setValueAtTime(bright*.4,time);tone.frequency.linearRampToValueAtTime(bright,time+up);
  tone.frequency.setTargetAtTime(bright*.3,off,s.rsFade*.3);rig.press.connect(tone.detune);
  // the catch at the start of the stroke, and the vibrato arriving late
  const bite=p=>{p.setValueAtTime(3.6,time);p.setTargetAtTime(1,time+.02,.045);p.setTargetAtTime(.15,off,.05);};
  const rock=p=>{const from=time+Math.min(.18,gate*.5);p.setValueAtTime(0,time);p.setValueAtTime(0,from);p.linearRampToValueAtTime(1,from+.45);};
  const voice={hz,time,end:end+.02,gate,attack:s.rsSwell,decay:.01,release:s.rsFade,amp,rig,layers:{}};
  rig.strings.forEach((x,i)=>{
    if(i>=s.rsVoices)return;
    const osc=ctx.createOscillator(),mix=ctx.createGain(),catching=ctx.createGain(),grip=ctx.createGain(),grit=ctx.createGain(),sway=ctx.createGain(),start=time+(i?Math.random()*s.rsTangle*.07:0);
    osc.setPeriodicWave(gut);osc.frequency.value=hz;osc.detune.setValueAtTime(-22-Math.random()*16,start);osc.detune.linearRampToValueAtTime(0,start+.07);
    x.pitch.connect(osc.detune);x.vibrato.connect(sway).connect(osc.detune);rock(sway.gain);
    catching.gain.value=.4;grip.gain.value=.6;
    osc.connect(mix);osc.connect(grip).connect(catching.gain);x.noise.connect(catching).connect(grit).connect(mix);bite(grit.gain);
    mix.connect(merge,0,i);osc.start(start);osc.stop(voice.end);voice.layers['s'+i]={osc,mix};
    osc.onended=()=>{
      x.pitch.disconnect(osc.detune);x.vibrato.disconnect(sway);x.noise.disconnect(catching);
      for(const n of [osc,mix,catching,grip,grit,sway])n.disconnect();delete voice.layers['s'+i];
      if(!Object.keys(voice.layers).length){rig.press.disconnect(tone.detune);for(const n of made)n.disconnect();voices.delete(voice);}
    };
  });
  merge.connect(tone).connect(amp).connect(rig.input);voices.add(voice);return voice;
}
function followRumple(){}
function disposeRumple(rig){
  for(const v of voices)if(v.rig===rig)releaseVoice(v);
  rig.level.gain.setTargetAtTime(0,ctx.currentTime,.01);
  setTimeout(()=>{for(const n of rig.parts){n.stop?.();n.disconnect();}},150);
}
// The screen: each string comes in from the left as straw, showing its own real sound wave. They meet at
// the wheel and leave as one gold thread, which shows the finished sound. Runs only while the panel is open.
window.RUMPLE_ART={night:'media/rumple-night.webp',wheel:'media/rumple-wheel.webp',imp:'media/rumple-imp.webp'};   // made by rumplestiltsong/pack.py
let spinning=false,rumpleArt;const strawWave=new Float32Array(8192);
function spin(){
  if(spinning)return;spinning=true;
  const g=$('rumpleGlass').getContext('2d'),W=1128,H=600,MID=W/2,CY=H/2,calm=matchMedia('(prefers-reduced-motion:reduce)');
  rumpleArt||=Object.fromEntries(Object.entries(window.RUMPLE_ART).map(([k,src])=>{const i=new Image();i.src=src;return [k,i];}));
  const paint=(img,...at)=>{if(img.complete&&img.naturalWidth)g.drawImage(img,...at);};
  const lie=[0,1,2].map(()=>({y:CY,show:0,loud:0,roll:0})),dust=[],lift=new Float32Array(W+1);let gold={loud:0,roll:0},turn=0,travel=0,last=0;
  const STRAW=['#8a6430','#d8b672','#b08a4c','#f3dca6'],GOLD=['#8a5410','#e0a02c','#b87818','#ffdf8a'];
  const mix=k=>{const f=g.createLinearGradient(0,0,W,0);f.addColorStop(0,STRAW[k]);f.addColorStop(.42,STRAW[k]);f.addColorStop(.5,GOLD[k]);f.addColorStop(1,GOLD[k]);return f;};
  const inks=STRAW.map((_,k)=>mix(k));
  // Read a wave so that it holds still, then let it slide slowly to the right.
  const read=(tap,lane,hz,own,dt,from,to,room)=>{
    const rate=ctx?.sampleRate||48000;let sum=0;
    if(tap){tap.fftSize=8192;tap.getFloatTimeDomainData(strawWave);for(let i=4096;i<8192;i+=4)sum+=strawWave[i]*strawWave[i];}
    const rms=Math.sqrt(sum/1024);lane.loud+=(rms-lane.loud)*Math.min(1,dt*(rms>lane.loud?18:7));
    if(rms<.0004)return lift.fill(0,from,to+1);
    const cycle=Math.min(rate/own,1700),step=Math.min(rate/hz*3.4,3300)/(to-from);let start=0,best=-9;
    for(let i=0;i<cycle;i++)if(strawWave[i+1800]>best){best=strawWave[i+1800];start=i+1800;}
    if(!calm.matches)lane.roll=(lane.roll+dt*.55)%1;
    const size=room*Math.min(1,Math.pow(lane.loud*7,.6));
    for(let x=from;x<=to;x++){
      const at=start+(x-from)*step-lane.roll*cycle,i=Math.floor(at),v=strawWave[i]+(strawWave[i+1]-strawWave[i])*(at-i),t=(x-from)/(to-from);
      lift[x]=-Math.max(-1.1,Math.min(1.1,v/Math.max(best,.001)))*size*Math.pow(Math.sin(Math.PI*t),.55);
    }
  };
  const strand=(from,to,line,widths,twist,inkOf)=>{
    g.lineCap=g.lineJoin='round';
    for(const [k,w] of widths){
      g.strokeStyle=inkOf(k);g.lineWidth=w;g.beginPath();
      for(let x=from;x<=to;x+=2){const y=line(x)+Math.sin((x-travel)*.075+k*1.57)*twist;x===from?g.moveTo(x,y):g.lineTo(x,y);}
      g.stroke();
    }
  };
  const draw=now=>{
    if($('rumplePanel').hidden){spinning=false;return;}
    requestAnimationFrame(draw);
    const dt=Math.min(.05,(now-(last||now))/1000);last=now;
    const s=settings,rig=rigs.get(inst.id),t=ctx?.currentTime||0;let hz=1e9;
    for(const v of voices)if(v.rig===rig&&v.time<=t&&v.end>t)hz=Math.min(hz,v.hz);
    if(hz>1e8)hz=gold.hz||130;gold.hz=hz;
    const loud=Math.min(1,gold.loud*5);travel+=dt*(calm.matches?0:14+loud*150);turn+=dt*(calm.matches?0:.12+loud*2.6);
    g.globalAlpha=1;paint(rumpleArt.night,0,0,W,H);
    // The glass is ruled like an oscilloscope's, in fine gold.
    g.lineWidth=1;g.strokeStyle='rgba(255,214,130,.13)';g.beginPath();
    for(let i=1;i<12;i++)if(i!==6){g.moveTo(i*94+.5,0);g.lineTo(i*94+.5,H);}
    for(let i=1;i<6;i++)if(i!==3){g.moveTo(0,i*100+.5);g.lineTo(W,i*100+.5);}
    g.stroke();g.strokeStyle='rgba(255,214,130,.3)';g.beginPath();g.moveTo(MID+.5,0);g.lineTo(MID+.5,H);g.moveTo(0,CY+.5);g.lineTo(W,CY+.5);
    for(let x=18.8;x<W;x+=18.8){g.moveTo(x,CY-5);g.lineTo(x,CY+5);}for(let y=20;y<H;y+=20){g.moveTo(MID-5,y);g.lineTo(MID+5,y);}g.stroke();
    // the wheel on its stand, and the little man who turns it
    g.fillStyle='#160c06';for(const d of [-1,1]){g.beginPath();g.moveTo(MID-7,CY);g.lineTo(MID+7,CY);g.lineTo(MID+d*118+9,548);g.lineTo(MID+d*118-9,548);g.fill();}g.fillRect(MID-150,540,300,14);
    g.save();g.translate(MID,CY);g.rotate(turn);paint(rumpleArt.wheel,-236,-236,472,472);g.restore();
    const nod=calm.matches?0:Math.sin(turn*2)*2.5*Math.min(1,loud*2+.15);
    g.save();g.translate(812,540);g.rotate(nod*.006);paint(rumpleArt.imp,-118,-250+nod*.4,218,260);g.restore();
    const halo=g.createRadialGradient(MID,CY,0,MID,CY,150);halo.addColorStop(0,'rgba(255,205,96,'+(.16+.6*loud)+')');halo.addColorStop(1,'rgba(255,170,50,0)');g.fillStyle=halo;g.fillRect(MID-150,CY-150,300,300);
    // the straw: one, two or three strings, drawing together at the wheel
    const n=s.rsVoices??1;
    lie.forEach((lane,i)=>{
      const want=n===1?CY:n===2?CY+(i===0?-105:105):CY+(i-1)*155,on=i<n?1:0;if(!lane.show)lane.y=want;
      const ease=calm.matches?1:Math.min(1,dt*7);lane.y+=(( on?want:CY)-lane.y)*ease;lane.show+=(on-lane.show)*ease;if(lane.show<.01){lane.show=0;lane.loud=0;return;}
      const own=hz*Math.pow(2,s['rsOct'+(i+1)]??0);read(on?rig?.strings?.[i].tap:null,lane,hz,own,dt,0,MID,n===1?112:n===2?78:62);
      const path=x=>{const u=x/MID;return lane.y+(CY-lane.y)*u*u*(3-2*u)+lift[x];};
      g.globalAlpha=lane.show;strand(0,MID,path,[[0,8.5],[1,4.4],[2,3.2],[3,2]],3.2,k=>inks[k]);
      // stray ends of straw, carried along
      g.lineWidth=1.5;g.strokeStyle='#d8c07c';g.beginPath();
      for(let k=0;k<15;k++){const x=Math.floor((k*37.7+i*13+travel)%(MID-30)),len=9+k*7%11,d=k%2?1:-1,y=path(x);g.moveTo(x,y);g.lineTo(x+len,y+d*(5+k*5%8));}
      g.globalAlpha=lane.show*.8;g.stroke();g.globalAlpha=1;
    });
    // the gold: the whole sound, on one thread
    read(rig?.scope,gold,hz,hz*Math.pow(2,Math.min(...[1,2,3].slice(0,n).map(i=>s['rsOct'+i]??0))),dt,MID,W,122);
    const thread=x=>CY+lift[x];
    g.shadowColor='#ffb02e';g.shadowBlur=16+loud*26;strand(MID,W,thread,[[1,9]],0,()=>'#c98518');g.shadowBlur=0;
    strand(MID,W,thread,[[0,4],[1,4],[2,3],[3,2.2]],3.2,k=>GOLD[k]);
    g.strokeStyle='#fffbe2';g.lineWidth=2.6;g.beginPath();
    for(let k=0;k<9;k++){const x=MID+Math.floor((k*67+travel*1.3)%(W-MID-16));g.moveTo(x,thread(x)-1.5);g.lineTo(x+5,thread(x+5)-1.5);g.lineTo(x+10,thread(x+10)-1.5);}g.stroke();
    // gold dust shaken loose where the change happens
    if(!calm.matches&&dust.length<90&&Math.random()<loud*1.3){const x=Math.random()<.6?MID+Math.random()*30:MID+Math.random()*MID;dust.push({x,y:thread(Math.floor(x)),vx:20+Math.random()*60,vy:-50*Math.random(),age:0,r:1+Math.random()*1.8});}
    for(let i=dust.length;i--;){const d=dust[i];d.age+=dt;d.vy+=95*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;if(d.age>2.2||d.y>545){dust.splice(i,1);continue;}
      g.globalAlpha=Math.min(1,2.2-d.age)*(.55+.45*Math.sin(d.age*22+d.x));g.fillStyle='#ffd873';g.beginPath();g.arc(d.x,d.y,d.r,0,7);g.fill();}
    g.globalAlpha=1;
    [1,2,3].forEach(i=>$('rsOct'+i).closest('.control').classList.toggle('resting',i>n));
  };
  requestAnimationFrame(draw);
}

// Rumplestiltsong's own knobs. It also uses Echo, Space and the mix from the list above.
const straws=v=>v===1?'1 string':v+' strings',strawOctave=v=>v===0?'As drawn':(v>0?'+':'−')+Math.abs(v)+(Math.abs(v)===1?' octave':' octaves');
const rumpleKnobs=[   // the first three sit on the straw bobbins, the rest in a row under the screen
  ['rsOct1','String 1',-2,2,1,0,'rumple',strawOctave,'How far from the drawn note the first string plays'],
  ['rsOct2','String 2',-2,2,1,-1,'rumple',strawOctave,'How far from the drawn note the second string plays'],
  ['rsOct3','String 3',-2,2,1,1,'rumple',strawOctave,'How far from the drawn note the third string plays'],
  ['rsVoices','Voices',1,3,1,1,'rumple',straws,'How many strings are spun into the gold thread'],
  ['rsSwell','Swell',.02,4,.01,.35,'rumple',v=>v.toFixed(2)+' s','From a sharp stroke to a long, slow bow'],
  ['rsGrain','Bow grain',0,1,.01,.8,'rumple',percent,'Rosin and horsehair catching on the string'],
  ['rsPress','Pressure',0,1,.01,1,'rumple',percent,'From a feather-light bow to one leaning in hard'],
  ['rsVibrato','Vibrato',0,1,.01,.4,'rumple',percent,'The left hand rocking on long notes'],
  ['rsBody','Body',0,1,.01,.3,'rumple',v=>v<.12?'Cello':v>.88?'Viola':v<.5?'Mostly cello':v===.5?'Half and half':'Mostly viola','From a big cello body to a smaller viola'],
  ['rsTangle','Tangle',0,1,.01,.25,'rumple',percent,'How far the strings stray from each other in tune and time'],
  ['rsFade','Fade',.05,5,.01,.6,'rumple',v=>v.toFixed(2)+' s','How long the string rings after the bow lifts'],
];

const rumpleDefaults={...defaults,...Object.fromEntries(rumpleKnobs.map(d=>[d[0],d[5]])),delay:0,reverb:.3};
const rumpleSounds=[
  ['Straw into Gold','sawtooth',{}],
  ['The Miller’s Daughter','sawtooth',{rsBody:1,rsOct1:1,rsVibrato:.62,rsGrain:.56,rsSwell:.5,rsFade:.9,reverb:.42}],
  ['Third Night','sawtooth',{rsVoices:3,rsSwell:1.8,rsFade:2.4,rsTangle:.45,rsPress:.84,reverb:.55}],
  ['The King’s Greed','sawtooth',{rsVoices:3,rsOct2:-1,rsOct3:-2,rsPress:1,rsGrain:1,rsSwell:.12,rsBody:0,rsFade:.5}],
  ['Spindle Prick','sawtooth',{rsSwell:.02,rsGrain:1,rsPress:1,rsVibrato:0,rsFade:.18,rsBody:.6,reverb:.22}],
  ['Fireside Dance','sawtooth',{rsVoices:2,rsOct2:0,rsSwell:.05,rsGrain:1,rsPress:1,rsTangle:.6,rsVibrato:.15,rsFade:.25,rsBody:.8}],
  ['Guess My Name','sawtooth',{rsVoices:2,rsOct1:1,rsOct2:2,rsSwell:1.1,rsGrain:1,rsPress:.16,rsTangle:.5,rsVibrato:.2,rsFade:1.6,delay:.22,reverb:.6}]
];

const SPINS=[['#4a2c17','#ffc64a'],['#4d1f1a','#ffb27a'],['#2c3a24','#ffe08a'],['#26344a','#ffd58a'],['#5a4420','#ffe9a6'],['#3a2438','#ffc0a0'],['#23211f','#f1c65b'],['#1f4340','#ffd77a']];

function fish(i){const [metal,light]=finishOf(i);
  return '<svg viewBox="0 0 120 64" aria-hidden="true" class="machine"><rect x="1" y="7" width="118" height="54" rx="4" fill="#77806f"/><path d="M1 44q14 4 12 17H5q-4 0-4-4ZM119 20q-13-2-12-13h8q4 0 4 4Z" fill="#8a4518"/><rect x="11" y="13" width="98" height="42" rx="9" fill="#03140f" stroke="'+metal+'" stroke-width="3"/>'+
    '<path d="M16 34h20l6-13 9 27 9-20 7 6h37" fill="none" stroke="'+light+'" stroke-width="2.500" stroke-linejoin="round"/></svg>';}
function wheelPicture(i){const [metal,light]=finishOf(i);   // a spinning wheel: straw in, gold out
  const spokes=[0,30,60,90,120,150].map(a=>'<path d="M60 14V54" transform="rotate('+a+' 60 34)"/>').join('');
  return '<svg viewBox="0 0 120 64" aria-hidden="true" class="machine"><rect x="1" y="7" width="118" height="54" rx="4" fill="'+metal+'"/><rect x="7" y="12" width="106" height="44" rx="5" fill="#0d0a10"/><circle cx="60" cy="34" r="21" fill="#a8652a"/>'+
    '<g fill="none" stroke="#1d0f07" stroke-width="2">'+spokes+'<circle cx="60" cy="34" r="19.500" stroke-width="3.500"/></g>'+
    '<path d="M8 20Q36 20 60 34M8 34H60M8 48Q36 48 60 34" fill="none" stroke="#e2cc8c" stroke-width="2.200"/><path d="M60 34q6-13 12 0t12 0 12 0 16 0" fill="none" stroke="'+light+'" stroke-width="3.200" stroke-linecap="round"/></svg>';}
