'use strict';
// SPECTRAL EQ, THE PANEL: one screen in the Effects Lab that shows the curve of whichever sound is chosen.
const EqPanel=(()=>{
  const el=(tag,name,text)=>{const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;if(tag==='button')e.type='button';return e;};
  const START=[['Cut the rumble',{0:[90,0,1]}],['Warmer',{1:[160,3.5,1],4:[7000,-2.5,1]}],['Brighter',{4:[6000,4.5,1]}],['Less muddy',{2:[300,-5,1.1]}],
    ['Stand out more',{0:[80,0,1],3:[3000,4,.9]}],['More punch',{1:[90,4,1],2:[380,-4,1.1],3:[4000,3,1]}],['Soft and dark',{5:[4500,0,1]}],['Old telephone',{0:[500,0,1],3:[1500,6,1],5:[3200,0,1]}]];
  const KINDS={synth:'Instruments',loop:'Loops',drum:'Drums'},ZONES=[['Rumble',20,55],['Bass',55,200],['Mud',200,500],['Body',500,2000],['Presence',2000,6000],['Air',6000,20000]];
  const root=el('section');root.id='eqPanel';root.setAttribute('aria-label','Spectral EQ');
  root.innerHTML=`<header><div class="eq-title"><span>Umbra Audio / EQ–6</span><h3>Spectral EQ</h3><small>Shape the tone of any one sound. No cables needed.</small></div>
    <label class="eq-pick"><span>Category</span><select id="eqKind"></select></label><label class="eq-pick wide"><span>Sound</span><select id="eqSound"></select></label></header>
    <div class="eq-body"><div class="eq-screen"><canvas aria-hidden="true"></canvas><div class="eq-zones" aria-hidden="true"></div><div class="eq-ticks" aria-hidden="true"></div><div class="eq-dots"></div></div>
    <div class="eq-side"><div class="eq-keys"><button type="button" id="eqOn"><i></i><span></span></button><button type="button" id="eqFlat">Flat</button></div>
      <select id="eqStart" aria-label="Starting points"></select>
      <p id="eqBand" role="status"></p><div class="lab-sliders"></div></div></div>
    <div class="eq-used" hidden><span>In use</span><div></div></div>`;
  $('labModules').before(root);
  const q=s=>root.querySelector(s),kindPick=$('eqKind'),soundPick=$('eqSound'),start=$('eqStart'),canvas=q('canvas'),g=canvas.getContext('2d'),stage=q('.eq-dots');
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),SPAN=Math.log(EQ_HIGH/EQ_LOW),toX=f=>Math.log(f/EQ_LOW)/SPAN,toHz=x=>EQ_LOW*Math.exp(clamp(x,0,1)*SPAN);
  const TOP=EQ_RANGE+3,toY=db=>.5-db/TOP/2,hertz=f=>f>=1000?(f/1000).toFixed(f>=9950?0:1)+' kHz':Math.round(f)+' Hz';
  const round=f=>f<100?Math.round(f):Number(f.toPrecision(3));
  let id='',band=2,signature='',drag=null,held=false,listening=null,nextLook=0;
  for(const [k,name] of Object.entries(KINDS))kindPick.add(new Option(name,k));
  start.add(new Option('Starting points…',''));START.forEach(([name],i)=>start.add(new Option(name,i)));
  for(const [name,a,b] of ZONES){const s=el('span','',name);s.style.left=toX(a)*100+'%';s.style.width=(toX(b)-toX(a))*100+'%';q('.eq-zones').append(s);}
  for(const f of [50,100,200,500,1000,2000,5000,10000]){const s=el('span','',f>=1000?f/1000+'k':f);s.style.left=toX(f)*100+'%';q('.eq-ticks').append(s);}
  const dots=EQ_BANDS.map((b,i)=>{const d=el('button','eq-dot');d.dataset.band=i;stage.append(d);return d;});

  // WHICH SOUND. The Mixer's own list, with every drum and loop showing.
  const kindOf=c=>c.id.startsWith('synth:')?'synth':c.id.startsWith('drum')?'drum':'loop';
  const every=()=>mixChannels({has:()=>true});
  const nameOf=c=>c.id==='drums'?'All drums':c.id==='loops'?'All loops':c.id.startsWith('loop:')?loopPlace(+c.id.slice(5))+'  '+c.name:c.name;
  function choose(next){endListen();id=next;const eq=eqOf(id);if(eq&&!eqUsed(band,eq.bands[band]))band=Math.max(0,eq.bands.findIndex((b,i)=>eqUsed(i,b)));refresh(true);}
  function refresh(force){
    if(view!=='lab'&&!force)return;
    const all=every();if(!all.some(c=>c.id===id)){endListen();id='synth:'+inst.id;}
    const kind=kindOf({id}),bent=new Set(all.filter(c=>eqBent(eqOf(c.id))).map(c=>c.id));
    const now=JSON.stringify([id,all.map(c=>[c.id,c.name]),[...bent]]);
    if(now!==signature){
      signature=now;kindPick.value=kind;
      soundPick.replaceChildren(...all.filter(c=>kindOf(c)===kind).map(c=>new Option(nameOf(c)+(bent.has(c.id)?'  (EQ)':''),c.id)));soundPick.value=id;
      q('.eq-used').hidden=!bent.size;
      q('.eq-used div').replaceChildren(...all.filter(c=>bent.has(c.id)).map(c=>{const b=el('button','',nameOf(c));b.setAttribute('aria-pressed',String(c.id===id));b.onclick=()=>choose(c.id);return b;}));
    }
    for(const [i,b] of [...q('.eq-used div').children].entries())b.classList.toggle('off',!eqOf(all.filter(c=>bent.has(c.id))[i].id).on);
    draw();
  }
  kindPick.onchange=()=>{const list=every().filter(c=>kindOf(c)===kindPick.value);choose((kindPick.value==='synth'&&list.find(c=>c.id==='synth:'+inst.id)||list[0]).id);};
  soundPick.onchange=()=>choose(soundPick.value);

  // CHANGING IT
  // A dot moved while the whole curve is still flat makes no difference to the sound, so its place is only kept here.
  let draft=null;const curve=()=>eqOf(id)||(draft?.id===id?draft.eq:eqFlat());
  function change(edit){const eq=curve(),next={on:eq.on,bands:eq.bands.map(b=>[...b])};edit(next);draft={id,eq:next};setEq(id,eqBent(next)?next:undefined);refresh();}
  function setBand(i,f,db,w){change(eq=>{const b=eq.bands[i],cut=EQ_BANDS[i].cut;if(f!==undefined)b[0]=clamp(round(f),EQ_LOW,EQ_HIGH);if(db!==undefined&&!cut)b[1]=clamp(Math.round(db*2)/2,-EQ_RANGE,EQ_RANGE);if(w!==undefined)b[2]=clamp(Math.round(w*100)/100,.3,8);});}
  function home(i){change(eq=>{eq.bands[i]=[EQ_BANDS[i].home,0,1];});}
  $('eqOn').onclick=()=>{if(!eqBent(eqOf(id)))return;remember();change(eq=>{eq.on=!eq.on;});};
  $('eqFlat').onclick=()=>{if(!eqOf(id))return;remember();draft=null;setEq(id,undefined);refresh();status(label()+' is flat again. Undo brings the curve back.');};
  start.onchange=()=>{const [name,set]=START[+start.value];start.value='';remember();const eq=eqFlat();for(const i in set)eq.bands[i]=[...set[i]];band=+Object.keys(set)[0];setEq(id,eq);refresh();status(name+': '+label()+'. Drag the dots to adjust it.');};
  const label=()=>{const c=every().find(c=>c.id===id);return c?nameOf(c).replace(/\s+/g,' '):'';};

  // THE SCREEN: drag a dot sideways for where, up and down for how much.
  stage.addEventListener('pointerdown',e=>{
    const dot=e.target.closest('.eq-dot');if(!dot||e.button!==0||!e.isPrimary||drag)return;
    e.preventDefault();dot.focus({preventScroll:true});band=+dot.dataset.band;const b=curve().bands[band];
    drag={pid:e.pointerId,x:e.clientX,y:e.clientY,f:b[0],g:b[1],moved:false};stage.setPointerCapture(e.pointerId);draw();
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.pid!==e.pointerId)return;
    if(!drag.moved){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return;drag.moved=true;remember();}
    const r=stage.getBoundingClientRect(),fine=e.shiftKey?.2:1;
    let db=drag.g-(e.clientY-drag.y)/r.height*TOP*2*fine;if(Math.abs(db)<.6)db=0;
    setBand(band,toHz(toX(drag.f)+(e.clientX-drag.x)/r.width*fine),db);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,e=>{if(drag?.pid===e.pointerId)drag=null;});
  stage.addEventListener('dblclick',e=>{const dot=e.target.closest('.eq-dot')||dots[band];if(!eqOf(id))return;remember();home(+dot.dataset.band);});
  stage.addEventListener('wheel',e=>{
    const dot=e.target.closest('.eq-dot');if(!dot||EQ_BANDS[+dot.dataset.band].type!=='peaking')return;
    e.preventDefault();band=+dot.dataset.band;if(!held){remember();held=true;}clearTimeout(stage.wheelRest);stage.wheelRest=setTimeout(()=>{held=false;},500);
    setBand(band,undefined,undefined,curve().bands[band][2]*Math.exp(e.deltaY*.003));
  },{passive:false});
  stage.addEventListener('focusin',e=>{const dot=e.target.closest('.eq-dot');if(dot){band=+dot.dataset.band;draw();}});
  stage.addEventListener('keydown',e=>{
    const dot=e.target.closest('.eq-dot'),d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(!dot||!d&&e.key!=='Delete'&&e.key!=='Backspace')return;
    e.preventDefault();e.stopPropagation();if(!e.repeat)remember();
    if(!d){home(band);return;}const b=curve().bands[band];setBand(band,b[0]*2**(d[0]/(e.shiftKey?24:6)),b[1]+d[1]*(e.shiftKey?.5:1));
  });

  // THE KNOBS turn whichever dot was touched last.
  const knobs=[['Frequency',0,1,.001,()=>toX(curve().bands[band][0]),v=>setBand(band,toHz(v)),()=>hertz(curve().bands[band][0])],
    ['Boost or cut',-EQ_RANGE,EQ_RANGE,.5,()=>curve().bands[band][1],v=>setBand(band,undefined,v),()=>{const v=curve().bands[band][1];return (v>0?'+':'')+v+' dB';}],
    ['Width',0,1,.01,()=>1-Math.log(curve().bands[band][2]/.3)/Math.log(8/.3),v=>setBand(band,undefined,undefined,.3*(8/.3)**(1-v)),()=>{const w=curve().bands[band][2];return w<.7?'Wide':w<1.8?'Medium':w<4?'Narrow':'Very narrow';}]].map(([name,min,max,step,get,set,say])=>{
    const wrap=el('label','control'),input=el('input'),out=el('output');Object.assign(input,{type:'range',min,max,step,value:get()});input.setAttribute('aria-label','EQ '+name.toLowerCase());
    wrap.append(el('span','',name),out,input);q('.lab-sliders').append(wrap);
    input.addEventListener('pointerdown',()=>remember());input.addEventListener('keydown',e=>{if(!e.repeat&&/^(Arrow|Page|Home|End)/.test(e.key))remember();});
    input.addEventListener('input',()=>{if(!input.disabled)set(+input.value);});
    return {wrap,input,out,get,say};
  });
  bindDials(root);
  knobs.forEach((k,n)=>{k.input.ondblclick=()=>{remember();const b=EQ_BANDS[band];n===0?setBand(band,b.home):n===1?setBand(band,undefined,0):setBand(band,undefined,undefined,1);};});

  // DRAWING
  let spectrum=null;
  function draw(){
    const eq=curve(),bent=eqBent(eqOf(id)),on=eq.on&&!lab.state.bypass,def=EQ_BANDS[band];
    dots.forEach((d,i)=>{
      const [f,db]=eq.bands[i],used=eqUsed(i,eq.bands[i]),b=EQ_BANDS[i];d.style.left=toX(f)*100+'%';d.style.top=toY(b.cut?0:db)*100+'%';
      d.classList.toggle('used',used);d.classList.toggle('chosen',i===band);d.classList.toggle('cut',!!b.cut);d.title=b.cut?b.name+': drag '+(i?'left':'right'):b.name+': drag up or down';
      d.setAttribute('aria-label',b.name+', '+(b.cut?used?hertz(f):'off':hertz(f)+', '+db+' dB')+'. Arrow keys move it, Delete resets it.');
    });
    const power=$('eqOn');power.disabled=!bent;power.setAttribute('aria-pressed',String(bent&&on));power.lastElementChild.textContent=!bent?'EQ is flat':lab.state.bypass?'Lab bypassed':eq.on?'EQ on':'EQ off';$('eqFlat').disabled=!bent;
    const b=eq.bands[band];q('#eqBand').textContent=def.name+': '+(def.cut?eqUsed(band,b)?'removes everything '+(band?'above ':'below ')+hertz(b[0]):'off. Drag its dot '+(band?'left':'right'):
      band===1?'everything below about '+hertz(b[0]):band===4?'everything above about '+hertz(b[0]):'the area around '+hertz(b[0]));
    knobs.forEach((k,n)=>{const off=n===1&&!!def.cut||n===2&&def.type!=='peaking';k.input.disabled=off;k.wrap.classList.toggle('resting',off);k.out.value=off?'–':k.say();if(document.activeElement!==k.input||!k.input.matches(':active'))k.input.value=k.get();});
    syncDials(root);root.classList.toggle('muted',!on);paint();
  }
  function paint(){
    const r=canvas.parentElement.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(!w)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    g.clearRect(0,0,w,h);g.lineWidth=dpr;
    for(const f of [50,100,200,500,1000,2000,5000,10000]){g.fillStyle='#bfe8df1c';g.fillRect(Math.round(toX(f)*w),0,dpr,h);}
    for(const db of [-12,-6,0,6,12]){g.fillStyle=db?'#bfe8df14':'#bfe8df55';g.fillRect(0,Math.round(toY(db)*h),w,dpr);}
    if(spectrum){                                           // the sound itself, as a pale ghost behind the curve
      g.beginPath();g.moveTo(0,h);for(let i=0;i<spectrum.length;i++)g.lineTo(i/(spectrum.length-1)*w,h*(1-spectrum[i]*.92));g.lineTo(w,h);
      const fill=g.createLinearGradient(0,0,0,h);fill.addColorStop(0,'#b9fff099');fill.addColorStop(1,'#4fb8a51f');g.fillStyle=fill;g.fill();
    }
    const eq=curve(),off=!eq.on||lab.state.bypass,line=[];for(let x=0;x<=200;x++)line.push([x/200*w,toY(clamp(eqGain(eq,toHz(x/200)),-TOP*1.2,TOP*1.2))*h]);
    g.beginPath();line.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.lineTo(w,toY(0)*h);g.lineTo(0,toY(0)*h);g.fillStyle=off?'#8a8f8c22':'#ff9d4a38';g.fill();
    g.beginPath();line.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.lineWidth=3*dpr;g.strokeStyle=off?'#8b938f':'#ffb060';g.shadowColor='#ff8a37';g.shadowBlur=off?0:9*dpr;g.stroke();g.shadowBlur=0;
  }
  // Listen to the chosen sound only while its screen is in view. One listener, whatever the number of sounds.
  function endListen(){if(listening){listening.place.to.disconnect(listening.a);listening=null;spectrum=null;}}
  function tick(){
    const shown=view==='lab'&&playing&&!document.hidden;
    if(!shown||!ctx){if(listening){endListen();if(view==='lab')paint();}return;}
    const now=performance.now();if(now<nextLook)return;nextLook=now+(reduced.matches?200:40);
    if(!listening){
      const place=[...eqPlaces].find(p=>p.id===id);if(!place)return;
      const a=ctx.createAnalyser();a.fftSize=4096;a.smoothingTimeConstant=.78;place.to.connect(a);listening={place,a,data:new Float32Array(a.frequencyBinCount)};
    }
    const {a,data}=listening;a.getFloatFrequencyData(data);
    // Lifted 4 dB an octave, so that a balanced sound looks level across the screen.
    spectrum=Array.from({length:120},(_,i)=>{const lo=toHz((i-.5)/119)*a.fftSize/ctx.sampleRate,hi=toHz((i+.5)/119)*a.fftSize/ctx.sampleRate;let v=-200;
      if(hi-lo<1){const m=(lo+hi)/2,k=Math.floor(m),t=m-k;v=data[k]*(1-t)+(data[k+1]??-200)*t;}else for(let k=Math.ceil(lo);k<=hi&&k<data.length;k++)v=Math.max(v,data[k]);
      return clamp((Math.max(v,-200)+4*Math.log2(toHz(i/119)/1000)+92)/80,0,1);});
    paint();
  }
  new ResizeObserver(()=>paint()).observe(canvas.parentElement);
  return {refresh,tick,choose};
})();
