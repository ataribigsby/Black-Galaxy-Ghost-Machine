'use strict';
// SPECTRAL EQ, THE SOUND: a tone curve for any one sound. Its panel in the Effects Lab is eq-panel.js.
// It needs no cables. Each sound has a fixed place where its curve can sit (eqPlace), just after its level and before
// its pan, so everything later (the Lab's effects, the recorder) hears it. A place costs nothing until its
// curve is bent: then it gets one small browser filter for each band in use, and gives them back when it is flat.
// Names are the Mixer's: 'synth:<id>', 'drums', 'drum:<row>', 'loops', 'loop:<row>'.
// A curve is {on, bands: six of [Hz, dB, width]} and is replaced on every edit, never changed in place. A loop keeps
// its curve in loopKit, so it goes when the loop does. All the others are in mixer.eq. No curve means flat.
const EQ_LOW=20,EQ_HIGH=20000,EQ_RANGE=15;
const EQ_BANDS=[{name:'Low cut',type:'highpass',cut:true,home:EQ_LOW},{name:'Bass',type:'lowshelf',home:120},{name:'Low mids',type:'peaking',home:400},
  {name:'High mids',type:'peaking',home:2500},{name:'Treble',type:'highshelf',home:8000},{name:'High cut',type:'lowpass',cut:true,home:EQ_HIGH}];
const eqFlat=()=>({on:true,bands:EQ_BANDS.map(b=>[b.home,0,1])});
const eqUsed=(i,[f,g])=>i===0?f>EQ_LOW:i===5?f<EQ_HIGH:g!==0;
const eqBent=eq=>!!eq&&eq.bands.some((b,i)=>eqUsed(i,b));
// From a saved project. Anything damaged is left flat rather than refusing the whole project.
function readEq(raw){
  const within=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  if(!raw||!Array.isArray(raw.bands)||raw.bands.length!==6||!raw.bands.every(b=>Array.isArray(b)&&within(b[0],EQ_LOW,EQ_HIGH)&&within(b[1],-EQ_RANGE,EQ_RANGE)&&within(b[2],.3,8)))return undefined;
  const eq={on:raw.on!==false,bands:raw.bands.map(b=>b.slice(0,3))};return eqBent(eq)?eq:undefined;
}
function readEqs(raw,synths){
  const out={};
  for(const id of [...synths.map(i=>'synth:'+i.id),'drums','loops',...M.drumNames.map((_,r)=>'drum:'+r)]){const eq=raw&&Object.hasOwn(raw,id)&&readEq(raw[id]);if(eq)out[id]=eq;}
  return out;
}
const eqOf=id=>id.startsWith('loop:')?loopKit[+id.slice(5)]?.eq:mixer.eq&&Object.hasOwn(mixer.eq,id)?mixer.eq[id]:undefined;
function setEq(id,eq){
  if(id.startsWith('loop:')){const r=+id.slice(5);if(!loopKit[r])return;loopKit=loopKit.slice();loopKit[r]={...loopKit[r],eq};}
  else{mixer.eq={...mixer.eq,[id]:eq};if(!eq)delete mixer.eq[id];}
  eqSync();persist();
}

const eqPlaces=new Set();
function eqPlace(id,from,to){
  const place={id,from,to,filters:new Map(),shown:undefined,timer:0};
  from.connect(to);eqPlaces.add(place);eqFollow(place,true);return place;
}
function eqRemove(place){clearTimeout(place.timer);eqPlaces.delete(place);place.from.disconnect();for(const f of place.filters.values())f.disconnect();}
// Where each band rests when it does nothing at all, so it can come and go without a click.
const eqRest=(i,b)=>i===0?[0,0,1]:i===5?[ctx.sampleRate/2,0,1]:[b[0],0,b[2]];
// A new filter waits a hundredth of a second first, so that it already holds the sound when it starts to move.
function eqTurn(filter,i,[f,g,q],now,wait=0){
  const t=ctx.currentTime+wait;
  for(const [param,v] of [[filter.frequency,Math.min(f,ctx.sampleRate/2)],[filter.gain,g],[filter.Q,EQ_BANDS[i].cut?-3.0103:q]]){   // for the two cuts, the browser counts Q in dB
    param.cancelScheduledValues(t);if(now)param.setValueAtTime(v,t);else param.setTargetAtTime(v,t,.015);
  }
}
function eqWire(place){
  place.from.disconnect();for(const f of place.filters.values())f.disconnect();
  let end=place.from;for(const f of place.filters.values())end=end.connect(f);end.connect(place.to);
}
function eqFollow(place,now=false){
  const eq=lab.state.bypass?undefined:eqOf(place.id),curve=eq?.on?eq:undefined;
  if(place.shown===curve)return;
  place.shown=curve;clearTimeout(place.timer);
  const wanted=i=>!!curve&&eqUsed(i,curve.bands[i]),fresh=new Set();let spare=false;
  EQ_BANDS.forEach((band,i)=>{
    if(!wanted(i)||place.filters.has(i))return;
    const f=ctx.createBiquadFilter();f.type=band.type;
    eqTurn(f,i,eqRest(i,curve.bands[i]),true);place.filters.set(i,f);fresh.add(i);
  });
  if(fresh.size)eqWire(place);
  for(const [i,f] of place.filters){
    if(wanted(i)){f.last=curve.bands[i];eqTurn(f,i,f.last,now,fresh.has(i)&&!now?.01:0);}else{eqTurn(f,i,eqRest(i,f.last),now);spare=true;}
  }
  // Once everything has settled, take out the filters no longer used and hold the rest still: a filter that is not moving costs a fifth less.
  if(!now)place.timer=setTimeout(()=>{
    for(const [i,f] of [...place.filters])if(wanted(i))eqTurn(f,i,f.last,true);else{f.disconnect();place.filters.delete(i);}
    if(spare)eqWire(place);
  },300);
}
// Make the sound match every curve. Places whose curve is the same as before are passed over.
function eqSync(){if(ctx)for(const place of eqPlaces)eqFollow(place);}

// How many dB a curve adds at one frequency: the same sums the browser's filters use, so the drawing is the sound.
function eqGain(eq,hz,rate=ctx?.sampleRate||48000){
  let db=0;const w=2*Math.PI*hz/rate,c=Math.cos(w),c2=Math.cos(2*w),s=Math.sin(w),s2=Math.sin(2*w);
  eq.bands.forEach((band,i)=>{
    if(!eqUsed(i,band))return;
    const [f,g,q]=band,w0=2*Math.PI*Math.min(f,rate/2)/rate,k=Math.cos(w0),A=10**(g/40),type=EQ_BANDS[i].type;
    const al=Math.sin(w0)/2*(type==='peaking'?1/q:Math.SQRT2),r=2*Math.sqrt(A)*al;let b,a;
    if(type==='highpass'){b=[(1+k)/2,-1-k,(1+k)/2];a=[1+al,-2*k,1-al];}
    else if(type==='lowpass'){b=[(1-k)/2,1-k,(1-k)/2];a=[1+al,-2*k,1-al];}
    else if(type==='peaking'){b=[1+al*A,-2*k,1-al*A];a=[1+al/A,-2*k,1-al/A];}
    else{const z=type==='lowshelf'?1:-1;
      b=[A*(A+1-z*(A-1)*k+r),z*2*A*(A-1-z*(A+1)*k),A*(A+1-z*(A-1)*k-r)];a=[A+1+z*(A-1)*k+r,-z*2*(A-1+z*(A+1)*k),A+1+z*(A-1)*k-r];}
    const power=([x,y,z])=>(x+y*c+z*c2)**2+(y*s+z*s2)**2;
    db+=10*Math.log10(Math.max(1e-12,power(b))/Math.max(1e-12,power(a)));
  });
  return db;
}
