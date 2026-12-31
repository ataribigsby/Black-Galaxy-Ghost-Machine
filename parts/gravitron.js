'use strict';
// Both editions use this instrument. Studio supplies its own master bus and project storage.
function createGravitron(container,host={}){
const root=container.attachShadow({mode:'open'});
root.innerHTML=`<style>
*{box-sizing:border-box}
:host{margin:0;min-height:100svh;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;background:radial-gradient(ellipse at 50% 30%,#392243,#100d19 68%,#08080c);color:#fff3dc;font:600 13px Unbounded,sans-serif;padding:10px 0 22px}
main{width:min(1100px,96vw);background:linear-gradient(110deg,#433850,#2a253a 48%,#211e30);border-radius:22px;box-shadow:0 0 0 2px #040309,0 8px 0 3px #17121f,0 12px 0 3px #05040a,0 30px 60px #000c,inset 0 2px 2px #ae92bb,inset 0 -3px 4px #100a16;padding:13px;position:relative}
main:after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.075;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' width='180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23fff' filter='url(%23n)' d='M0 0h180v180H0z'/%3E%3C/svg%3E")}
header{position:relative;border-radius:12px 12px 3px 3px;overflow:hidden;box-shadow:0 1px #fce2ff55,0 -2px #0f0b17;background:#14102c}
canvas{display:block;width:100%}
header svg{position:absolute;inset:0;width:100%;height:100%}
section{margin:14px 5px 0;display:grid;grid-template-columns:1fr 1.54fr 1.6fr 1.15fr;align-items:center;gap:16px;background:#171421;border-radius:7px;padding:13px 18px;box-shadow:0 1px 1px #fff3,inset 0 3px 6px #070611}
button,select{cursor:pointer;font:inherit;color:inherit;touch-action:manipulation}
button,select,.switch{border:1px solid #080610;border-radius:6px;background:linear-gradient(#554963,#332b42);box-shadow:inset 0 1px #ffffff45,0 3px 0 #08060e,0 4px 5px #0008;height:44px;text-shadow:0 1px #000}
button:active{transform:translateY(2px)}
button:hover,select:hover{filter:brightness(1.18)}
#power{color:#341128;background:linear-gradient(#ffb58c,#ff7652);font-weight:850;letter-spacing:.08em;text-shadow:0 1px #ffffff52;box-shadow:inset 0 2px #ffebbd,0 3px #853333,0 5px 5px #000}
.on #power{background:linear-gradient(#ff8dba,#ff4277);box-shadow:0 0 15px #fa457880,inset 0 2px #ffcfde,0 3px #851439}
select{width:100%;padding:0 10px;font-size:12px}
option{background:#211a30}
.screen{display:flex;align-items:center;justify-content:space-around;gap:5px;height:49px;background:#090b16;box-shadow:inset 0 2px 4px black,0 1px #fff3;border-radius:5px;color:#7cfff0;font: bold 16px monospace;text-shadow:0 0 9px #34eacc85;padding:0 9px;white-space:nowrap}
#trace{width:40%;height:36px}
.switch{display:flex;align-items:center;justify-content:center;gap:9px;font-size:11px}
.switch i{background:#1b1722;width:10px;height:10px;border-radius:100%;box-shadow:0 1px #fff4,inset 0 2px 4px #000}
.switch[aria-pressed=true] i{background:#93ffec;box-shadow:0 0 9px #49ffdb}
article{display:grid;grid-template-columns:repeat(3,1fr);padding:20px 0 10px}
.group{--ink:#ffae72;padding:0 5%;display:grid;grid-template-columns:1fr 1fr;row-gap:13px}
.group+.group{border-left:1px solid #171223;box-shadow:-1px 0 #ffffff1c}
.group:nth-child(2){--ink:#ff7db3}.group:nth-child(3){--ink:#75e5e5}
h2{margin:0;grid-column:span 2;display:flex;align-items:center;gap:12px;font-size:11px;letter-spacing:.22em;color:var(--ink);justify-content:center}
h2:before,h2:after{content:"";flex:1;height:3px;border-block:1px solid;opacity:.65}
.dial{text-align:center;display:grid;justify-items:center;gap:3px;user-select:none;position:relative}
.dial b{font-size:12px;letter-spacing:.045em}
.dial small{color:var(--ink);font:600 13px monospace;letter-spacing:.04em}
.wheel{position:relative;width:clamp(82px,min(10vw,12vh),119px);aspect-ratio:1;margin-bottom:-8px;touch-action:none;cursor:ns-resize;border-radius:50%}
.wheel:before,.wheel:after{content:"";position:absolute;inset:0;border-radius:50%;mask:radial-gradient(circle,transparent 57%,#000 58%,#000 67%,transparent 68%);background:repeating-conic-gradient(from -136deg,#e7ddeb99 0deg 1.5deg,transparent 2deg 9deg);clip-path:polygon(0 0,100% 0,100% 100%,50% 50%,0 100%)}
.wheel:after{background:conic-gradient(from -135deg,var(--ink) var(--arc),transparent 0);mask:radial-gradient(circle,transparent 55%,black 56% 59%,transparent 60%)}
.knob{position:absolute;inset:13%;border:2px solid #100c18;border-radius:50%;background:repeating-conic-gradient(#13111b 0 3deg,#40394c 4deg 6deg);box-shadow:0 5px 7px #0009,0 2px 2px #000,inset 0 2px 2px #fff5}
.knob:before{content:"";position:absolute;inset:7%;border-radius:50%;background:radial-gradient(ellipse at 40% 0%,#554f63,#272332 73%);box-shadow:inset 0 2px 2px #fff6,inset 0 -2px 2px #090911,0 1px 2px #000}
.knob i{position:absolute;inset:0;transform:rotate(calc(var(--arc) - 135deg))}
.knob i:before{content:"";position:absolute;left:47%;width:6%;height:35%;top:4%;background:var(--ink);border-radius:2px;box-shadow:0 0 5px var(--ink)}
input{position:absolute;pointer-events:none;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:inherit;touch-action:none}
.wheel:focus-within{outline:1px dashed var(--ink)}
footer{display:flex;gap:12px;align-items:center;justify-content:space-between;font:12px monospace;color:#d8cde5;margin:8px 10px 0;padding-top:10px;border-top:1px solid #ffffff24}
footer button{font:inherit;height:28px;padding:0 12px}
footer b{font:800 10px Unbounded;letter-spacing:.15em;white-space:nowrap}
@media(max-width:830px){section{grid-template-columns:1fr 1.4fr;gap:10px;padding:10px}.group{padding:0 2%}.dial b{font-size:11px}.screen{height:44px}footer b{display:none}}
@media(max-width:610px){main{padding:7px}article{grid-template-columns:1fr;gap:18px}.group{grid-template-columns:repeat(4,1fr);row-gap:8px;padding:0}.group+.group{border:0;box-shadow:none}h2{grid-column:span 4}.wheel{width:20vw}.dial b{font-size:10px}.dial small{font-size:11px}section{position:sticky;top:0;z-index:3;margin:6px 0 0;grid-template-columns:1fr 1.2fr;gap:8px}#trace{display:none}.screen{font-size:14px}select{font-size:11px;min-width:0}footer{font-size:11px}}
.step{width:40px;height:40px;flex-shrink:0;border:none;background:none;box-shadow:none;color:#7cfff0;font-size:22px}
.screen{padding:0;gap:0}#trace{width:25%}
details{font:14px/1.5 sans-serif;margin:12px;color:#ede6f9}summary{cursor:pointer;font-weight:bold}details p{margin:.5em 0}
@media(max-width:980px){#trace{display:none}.screen{font-size:14px}}
@media(max-width:610px){
:host{display:block;padding:2px 0 18px}main{width:100%;padding:6px}
header canvas{height:20vw;object-fit:fill}
section{grid-template-columns:1fr 1.24fr;gap:9px;padding:8px 4px}
.screen{grid-column:2;grid-row:2;font-size:13px}.step{width:36px}
.switch{grid-column:1;grid-row:2;font-size:10px;gap:5px}
footer{display:grid;grid-template-columns:1fr auto;margin:6px}footer button{height:42px}
#hint{min-height:3.5em;line-height:1.35}
article{padding-top:14px;gap:14px}
.dial b{font-size:clamp(8px,2.55vw,11px)}
.wheel{width:21vw}h2{font-size:10px}
}
@media(max-width:360px){.step{width:29px}.screen{font-size:12px}.switch{font-size:9px}select{padding:0 3px}}
</style>
<main>
<header>
<canvas id="ride" width="2200" height="440"></canvas>
<svg viewBox="0 0 1100 220" role="img" aria-label="The Gravitron — Orbital Drone Synthesizer">
<defs><linearGradient id="chrome" x2="0" y2="1" y1="0"><stop stop-color="#fff"/><stop offset=".37" stop-color="#86eaff"/><stop offset=".48" stop-color="#7573df"/><stop offset=".5" stop-color="#4d146c"/><stop offset=".55" stop-color="#ff5790"/><stop offset=".83" stop-color="#ffbf68"/><stop offset="1" stop-color="#fffbcc"/></linearGradient>
<text id="logo" x="49" y="142" font-size="79" font-weight="900" textLength="603" lengthAdjust="spacingAndGlyphs">GRAVITRON</text></defs>
<g transform="rotate(-4 320 110) skewX(-12)" stroke-linejoin="round">
<text x="63" y="67" fill="#ffe6ae" font-size="21" font-weight="900" letter-spacing="6">THE</text>
<path d="M145 55H638L145 66Z" fill="#ff6586"/>
<use href="#logo" y="10" fill="#170c30" stroke="#170c30" stroke-width="10"/>
<use href="#logo" y="7" fill="#f44485" stroke="#f44485" stroke-width="6"/>
<use href="#logo" stroke="#241135" stroke-width="9"/>
<use href="#logo" stroke="#fff4df" stroke-width="3.5"/>
<use href="#logo" fill="url(#chrome)"/>
<text x="61" y="181" fill="#fff0cf" font-size="14" letter-spacing="5.3" font-weight="800">ORBITAL DRONE SYNTHESIZER</text>
</g></svg></header>
<section>
<button id="power" aria-pressed="false">▶ START</button>
<select aria-label="Sound preset" id="presets"></select>
<div class="screen"><button class="step" id="down" aria-label="Tune down">−</button><canvas id="trace" width="240" height="80"></canvas><output id="pitch"></output><button class="step" id="up" aria-label="Tune up">+</button></div>
<button id="quant" class="switch" aria-pressed="true" title="Snap Tune to the nearest semitone. Switch off for continuous Hz."><i></i>Chromatic</button>
</section>
<article></article>
<footer><b>STUDIO 79</b><span id="hint" aria-live="polite">Drag knobs up or down · Tap − or + to tune · Double-tap a knob to reset</span><button id="reset">Reset</button></footer>
<details><summary>How to ride</summary></details></main>
`;


  const $=id=>root.getElementById(id);
  const patches={
  'Midway Glow':[33,44,38,26,44,22,18,38,13,26,36,42],
  'Zero Gravity':[45,18,56,40,60,29,8,65,9,42,68,38],
  'Steel Centrifuge':[29,92,67,35,38,64,57,63,72,14,23,32],
  'After Closing':[36,26,16,19,28,37,9,49,28,35,74,44],
  'Flying Saucer':[50,70,77,21,53,61,38,89,35,41,50,31],
  'Last Ride':[26,79,33,60,22,55,28,72,54,31,45,39]};
  const labels=['Tune','Shape','Harmonics','Detune','Cutoff','Resonance','Spin','Orbit','Drive','Echo','Space','Level'];
  const tips=['Set the root from A0 to A4. Switch Chromatic off to glide freely.','Blend smooth sine waves into bright saws and hollow squares.','Bring in a sub octave, a fifth and an upper octave.','Spread twin voices apart for slow beating and chorus.','Open the low-pass filter to let brighter harmonics through.','Emphasize frequencies at the filter edge.','Set the speed of the lights, stereo rotation and filter sweep.','Set the depth of stereo motion and filter movement.','Push the oscillators into soft saturation.','Blend in repeating tape-like echoes.','Send the drone into a wide stereo reverb.','Set the output volume.'];
  let restoring=true,vals,quantized=true,playing=false,ctx,engine;
  const freq=()=>440*2**(((quantized?Math.round(vals[0]):vals[0])-69)/12);
  const cutoff=()=>65*230**(vals[4]/100),speed=()=>vals[6]===0?0:.025*160**(vals[6]/100);
  const inputs=[],home=$('hint').textContent;
  let group;
  labels.forEach((label,i)=>{
   if(i%4===0){group=document.createElement('div');group.className='group';group.innerHTML='<h2>'+['OSCILLATOR','ROTATION','OUTPUT'][i/4]+'</h2>';root.querySelector('article').append(group)}
   const el=document.createElement('div');el.className='dial';
   el.innerHTML='<div class="wheel"><span class="knob"><i></i></span><input type="range" aria-label="'+label+'" min="'+(i?0:21)+'" max="'+(i?100:69)+'" step="1"></div><b>'+label+'</b><small></small>';
   group.append(el);const input=el.querySelector('input');inputs.push(input);
   const set=v=>{input.value=v;vals[i]=+input.value;refresh()};
   input.oninput=()=>set(input.value);
   const wheel=input.parentElement;
   let moved=false;
   wheel.onpointerdown=e=>{
     if(e.button!==0)return;e.preventDefault();input.focus({preventScroll:true});wheel.setPointerCapture(e.pointerId);moved=false;
     let last=e.clientY,raw=vals[i];
     wheel.onpointermove=m=>{
      if(Math.abs(m.clientY-e.clientY)>4)moved=true;
      raw=Math.max(+input.min,Math.min(+input.max,raw+(last-m.clientY)*(i?100:48)/(m.shiftKey?1500:195)));last=m.clientY;
      set(raw);
     };
   };
   wheel.onlostpointercapture=()=>wheel.onpointermove=null;
   let tap=0;
   wheel.addEventListener('pointerup',e=>{
    if(moved){tap=0;return}
    if(e.pointerType!=='touch')return;
    if(tap&&e.timeStamp-tap<330)wheel.ondblclick();
    tap=e.timeStamp;
   });
   wheel.ondblclick=()=>!moved&&set(patches[$('presets').value][i]);
   el.onmouseenter=input.onfocus=()=>$('hint').textContent=label+' • '+tips[i];
   el.onmouseleave=input.onblur=()=>$('hint').textContent=home;
  });
  function refresh(){
   const n=Math.round(vals[0]),note=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);
   $('pitch').textContent=(quantized?note+' ':'')+freq().toFixed(2)+' Hz';
   $('quant').setAttribute('aria-pressed',quantized);
   inputs.forEach((el,i)=>{
    el.step=!i&&!quantized?.01:1;el.value=vals[i];
    const wheel=el.parentElement;wheel.style.setProperty('--arc',270*(vals[i]-el.min)/(el.max-el.min)+'deg');
    const value=i===0?(quantized?note:freq().toFixed(2)+' Hz'):i===4?Math.round(cutoff())+' Hz':i===6?speed().toFixed(2)+' Hz':i===3?(vals[i]*.24).toFixed(1)+' ¢':vals[i]+'%';
    wheel.parentElement.lastChild.textContent=value;el.setAttribute('aria-valuetext',value);
   });
   if(engine)update();
   if(!restoring)host.changed?.();
  }
  for(const title in patches)$('presets').add(new Option(title,title));
  function reset(){vals=patches[$('presets').value].slice();refresh()}
  $('presets').onchange=$('reset').onclick=reset;
  $('quant').onclick=()=>{quantized=!quantized;if(quantized)vals[0]=Math.round(vals[0]);refresh()};
  reset();restoring=false;
  for(const dir of [-1,1])$(dir<0?'down':'up').onclick=()=>{
   const field=inputs[0];field.value=vals[0]+dir*(quantized?1:.1);field.oninput();
  };
  const guide=root.querySelector('details');
  for(const [i,tip] of ['Tap Start to hold a drone. Try a preset, then slide up or down on a knob. Tap Stop to silence it. The − and + buttons move by one semitone, or one tenth of a semitone when Chromatic is off.',...tips].entries()){
   const p=document.createElement('p');p.textContent=(i?labels[i-1]+' — ':'')+tip;guide.append(p);
  }
  function build(c,destination){
   const gain=v=>{const g=c.createGain();g.gain.value=v;return g};
   const drive=gain(1),shaper=c.createWaveShaper(),filter=c.createBiquadFilter(),pan=c.createStereoPanner(),mix=gain(1),out=gain(0),scope=c.createAnalyser();
   shaper.curve=Float32Array.from({length:4097},(_,i)=>Math.tanh((i-2048)/1250));shaper.oversample='2x';
   const voices=[];
   for(const [ratio,side] of [[1,-1],[1,1],[.5,0],[1.5,1],[2,-1]]){
    for(const type of ['sine','sawtooth','square']){
     const osc=c.createOscillator(),level=gain(0);
     osc.type=type;osc.connect(level).connect(drive);osc.start();
     voices.push({osc,level,ratio,side,type});
    }
   }
   const lfo=c.createOscillator(),sweep=gain(0),width=gain(0);
   lfo.connect(sweep).connect(filter.detune);lfo.connect(width).connect(pan.pan);lfo.start();
   drive.connect(shaper).connect(filter).connect(pan).connect(mix);
   const echo=c.createDelay(),feedback=gain(.46),wet=gain(0),dark=c.createBiquadFilter();
   dark.frequency.value=2400;echo.delayTime.value=.371;
   pan.connect(echo).connect(dark).connect(feedback).connect(echo);dark.connect(wet).connect(mix);
   const reverb=c.createConvolver(),space=gain(0),ir=c.createBuffer(2,Math.floor(c.sampleRate*3.6),c.sampleRate);
   for(let k=0;k<2;k++){const a=ir.getChannelData(k);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**3}
   reverb.buffer=ir;pan.connect(reverb).connect(space).connect(mix);
   const comp=c.createDynamicsCompressor();comp.threshold.value=-13;comp.ratio.value=8;comp.knee.value=10;comp.attack.value=.004;
   mix.connect(comp).connect(out).connect(scope).connect(destination);scope.fftSize=2048;
   return {voices,drive,filter,lfo,sweep,width,wet,space,out,scope};
  }
  function update(){
   const e=engine,v=vals.map(x=>x/100),f=freq(),shape=v[1]*2;
   const set=(p,x,time=.025)=>p.setTargetAtTime(x,ctx.currentTime,time);
   for(const {osc,level,ratio,side,type} of e.voices){
    const weight=type==='sine'?Math.max(0,1-shape):type==='square'?Math.max(0,shape-1):1-Math.abs(1-shape);
    set(osc.frequency,f*ratio);set(osc.detune,side*v[3]*24);
    const harmonics=ratio===1?.29:ratio===.5?.4*v[2]:ratio===1.5?.36*v[2]**2:.28*v[2]**3;
    set(level.gain,weight*harmonics);
   }
   set(e.drive.gain,.6+v[8]**2*7);set(e.filter.frequency,cutoff());set(e.filter.Q,-3+v[5]*21);
   set(e.lfo.frequency,speed());set(e.sweep.gain,v[6]?v[7]*1750:0);set(e.width.gain,v[6]?v[7]*.94:0);
   set(e.wet.gain,v[9]*.7);set(e.space.gain,v[10]*1.7);
   set(e.out.gain,playing?v[11]*.82:0,playing?.085:.018);
  }
  let generation=0,cleanup;
  function state(){
   $('power').textContent=playing?'■ STOP':'▶ START';$('power').setAttribute('aria-pressed',playing);
   $('power').closest('main').classList.toggle('on',playing);host.active?.(playing);wake();
  }
  function stopDrone(){
   generation++;playing=false;state();if(!engine)return;update();
   clearTimeout(cleanup);cleanup=setTimeout(()=>{
    if(playing||!engine)return;
    for(const v of engine.voices)v.osc.stop();
    engine.lfo.stop();engine.scope.disconnect();engine=null;
   },220);
  }
  $('power').onclick=async()=>{
   if(playing)return stopDrone();
   const token=++generation;playing=true;state();clearTimeout(cleanup);
   try{
    let dest;
    if(host.audio){const bus=await host.audio();ctx=bus.ctx;dest=bus.dest}
    else{ctx??=new AudioContext();await ctx.resume();dest=ctx.destination}
    if(token!==generation)return;
    engine??=build(ctx,dest);update();
   }catch(err){stopDrone();$('hint').textContent='Audio unavailable. '+err.message}
  };
  window.addEventListener('pagehide',stopDrone);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stopDrone()});
  // Painted midway, with the rotor drawn in local coordinates.
  const art=$('ride').getContext('2d'),screen=$('trace').getContext('2d'),wave=new Float32Array(2048);
  let phase=0,lastTime=0;
  function paint(){
   const a=art;a.setTransform(2,0,0,2,0,0);
   function grad(y,h,...colors){const g=a.createLinearGradient(0,y,0,y+h);colors.forEach((x,i)=>g.addColorStop(i/(colors.length-1),x));return g}
   function line(points,color,w=1,fill=false){a.beginPath();for(let i=0;i<points.length;i+=2)a.lineTo(points[i],points[i+1]);if(fill){a.fillStyle=color;a.fill()}else{a.strokeStyle=color;a.lineWidth=w;a.stroke()}}
   function oval(x,y,w,h,col){a.beginPath();a.ellipse(x,y,w,h,0,0,Math.PI*2);a.fillStyle=col;a.fill()}
   a.fillStyle=grad(0,220,'#100d2d','#382064','#b52b79','#ff6859','#ffbc62');a.fillRect(0,0,1100,220);
   let seed=98;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
   for(let i=0;i<240;i++){
    const x=rnd()*1100,y=rnd()*153,r=rnd()**4*1.5+.35;
    oval(x,y,r,r,'#fff6dc');
    if(r>1.68){line([x-6,y,x+6,y],'#ffcbef',.8);line([x,y-7,x,y+7],'#ffcbef',.8)}
   }
   a.save();a.beginPath();a.arc(910,141,123,0,Math.PI*2);a.clip();a.fillStyle=grad(18,170,'#fff3a5','#ff8643','#fd307c');
   for(let i=0;i<22;i++)a.fillRect(770,18+i*10,270,10-i*.38);
   a.restore();
   for(let i=0;i<2;i++){
    const ridge=[0,220];for(let x=0;x<1140;x+=22)ridge.push(x,178+i*20-rnd()*38);
    line([...ridge,1100,220],i?'#110f27':'#50225d',1,true);
   }
   const shade=a.createLinearGradient(0,0,720,0);shade.addColorStop(0,'#14102a99');shade.addColorStop(.79,'#1c0f39de');shade.addColorStop(1,'#27104200');
   a.fillStyle=shade;a.fillRect(0,0,720,220);
   for(let i=0;i<110;i++)oval(590+rnd()*520,193+rnd()*28,rnd()*1.7+.4,1.3,i%2?'#ffb766':'#fe589e');
   a.save();a.translate(862,115);a.rotate(-.115);
   const dark='#170f32',gold='#ffdb84',cyan='#8fffee',pink='#ff599e';
   line([-89,68,-133,105,122,105,76,65],dark,1,true);
   for(let j=0;j<8;j++)line([-66-j*4,76+j*4,48+j*4,76+j*4],j%2?pink:'#84376d',2);
   oval(0,43,147,45,dark);oval(0,49,131,32,'#8d2b64');oval(0,47,123,30,dark);
   oval(0,-57,72,28,dark);oval(0,-57,65,23,grad(-83,40,cyan,'#6972cf',dark));
   for(let x=-52;x<60;x+=13)line([x,-59,x*.68,-79+Math.abs(x)*.15],dark,4);
   oval(0,-49,105,20,dark);oval(0,-50,97,15,pink);oval(0,-52,94,13,dark);
   function rim(y,w,h,t){return [Math.sin(t)*w,y+Math.cos(t)*h]}
   function band(y,w,h,Y,W,H,cols,count){
    for(let j=0;j<count;j++){
     const t=(j/count-.5)*Math.PI,u=t+Math.PI/count;
     const p=[...rim(y,w,h,t),...rim(y,w,h,u),...rim(Y,W,H,u),...rim(Y,W,H,t)];
     line(p,cols[j%cols.length],1,true);line([...p,p[0],p[1]],dark,1.8);
    }
   }
   band(-50,99,15,-5,203,31,['#ac467d','#f26b79','#693779','#fd995e','#ad467e','#614080'],36);
   band(-4,203,31,28,203,31,[dark,'#331844'],42);
   band(28,203,31,53,144,26,['#662661','#292150','#ae3d71','#362055'],36);
   for(const [y,w,h,col] of [[-50,100,15,gold],[-7,202,31,cyan],[1,203,31,pink],[26,203,31,gold],[32,195,30,pink],[54,142,26,cyan]]){
    const p=[];for(let j=-60;j<=60;j++)p.push(...rim(y,w,h,j*Math.PI/120));line(p,dark,6);line(p,col,2.5);
   }
   for(let i=-40;i<=40;i++){
    const t=i*Math.PI/81,lit=((i+90+Math.floor(phase*26))%9)<4;
    for(const [y,w,h,r] of [[13,201,31,5.4],[-43,109,17,2.3],[44,165,27,2.1]]){
     const [x,z]=rim(y,w,h,t),c=lit?(y===13?'#fff8c1':cyan):'#ff438c';
     oval(x,z,r*Math.cos(t),r,c);if(lit&&r>5)oval(x,z,9*Math.cos(t),9,'#ffea9036');
    }
   }
   a.restore();
  }
  let raf;
  function wake(){cancelAnimationFrame(raf);lastTime=0;raf=requestAnimationFrame(frame)}
  function frame(t){
   if(host.visible&&!host.visible())return;
   if(t-lastTime>32||!lastTime){
    phase+=Math.min(t-lastTime,80)*speed()/1000;lastTime=t;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches||!playing)paint();
    screen.clearRect(0,0,240,80);screen.strokeStyle='#84ffdf';screen.lineWidth=3;screen.beginPath();
    if(engine&&playing)engine.scope.getFloatTimeDomainData(wave);else wave.fill(0);
    for(let i=0;i<240;i++)screen.lineTo(i,40+wave[i*6]*110);
    screen.stroke();
   }
   if(playing)raf=requestAnimationFrame(frame);
  }

  paint();wake();
  return {
   wake,stop:stopDrone,
   snapshot:()=>({preset:$('presets').value,quantized,values:vals.slice()}),
   restore(saved){
    const valid=Object.hasOwn(patches,saved?.preset)&&Array.isArray(saved.values)&&saved.values.length===12&&saved.values.every(Number.isFinite);
    restoring=true;
    $('presets').value=valid?saved.preset:Object.keys(patches)[0];
    quantized=!valid||saved.quantized!==false;
    vals=valid?saved.values.map((v,i)=>i?Math.max(0,Math.min(100,Math.round(v))):Math.max(21,Math.min(69,quantized?Math.round(v):v))):patches[$('presets').value].slice();
    refresh();restoring=false;
   }
  };
}
