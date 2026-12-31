'use strict';
window.HellTrack=(()=>{
 const L=window.GhostLabModel;
 // Obstacle type, number of features per section, riders' manual.
 const inventory={
  rollers:['Rollers',2,'Wub','Drive lows, mids and highs separately, then open a resonant low-pass filter on each hill.'],
  whoops:['Whoops',5,'Growl','Fold the waveform and sweep a narrow band through it. A ringing oscillator adds a robotic growl.'],
  wash:['Washboard',4,'Chop','Slice the sound into pulses with a metallic edge. Bite makes each pulse shorter.'],
  triple:['Triple',3,'Stutter','Capture the first slice and replay it forward, backward or alternating.'],
  table:['Tabletop',1,'Sweep','Lift a moving band of EQ across the flat top. Loud hits make the boost back off.'],
  pipe:['Halfpipe',1,'Vowel','Morph between two vowels. Try OO to EE for a talking bass.'],
  launch:['Launch',1,'Pitch up','Climb in pitch and shift every partial up by the same number of hertz for a mechanical whine.'],
  drop:['Drop',1,'Pitch down','Dive in pitch while a downward frequency shift bends the harmonics out of tune.'],
  gravel:['Gravel',4,'Crunch','Hard-clip peaks, crush the bit depth and lower the sample rate for digital grit.'],
  berm:['Berm',1,'Pan','Pan through two moving comb filters for a hollow stereo swoosh. Try headphones.'],
  echo:['Finish',1,'Echo','Bounce saturated, filtered repeats between speakers in time with the beat.'],
  gap:['Gap',1,'Silence','Cut the sound to leave space. At full height the cut is silent.']
 };
 // RAD fields are [label, minimum, maximum, default, unit or list of choices].
 const vowels=['OO','OH','AH','EH','EE'],bend={
  range:['Pitch range',1,24,12,' st'],shift:['Shift',0,700,145,' Hz'],
  metal:['Shift mix',0,100,65,'%'],window:['Grain',18,95,46,' ms']
 };
 const controls={
  rollers:{
   bass:['Bass drive',0,100,18,'%'],mid:['Mid drive',0,100,68,'%'],high:['High drive',0,100,48,'%'],
   cutoff:['Peak cutoff',300,9500,3700,' Hz'],peak:['Resonance',0,100,63,'%'],comp:['Compression',0,100,57,'%']
  },
  whoops:{
   fold:['Wavefold',0,100,66,'%'],sweep:['Peak cutoff',400,8200,3200,' Hz'],peak:['Resonance',0,100,61,'%'],
   carrier:['Carrier',15,1600,117,' Hz'],ring:['Ring mix',0,100,58,'%'],drive:['Saturation',0,100,48,'%']
  },
  wash:{width:['Pulse width',10,100,58,'%'],edge:['Soft edge',1,30,4,' ms'],carrier:['Carrier',20,1600,196,' Hz'],ring:['Ring mix',0,100,24,'%']},
  triple:{direction:['Replay',0,2,0,['Forward','Reverse','Alternate']],gate:['Slice length',10,100,100,'%'],edge:['Soft edge',1,24,2,' ms']},
  table:{center:['Peak frequency',250,9000,2450,' Hz'],gain:['Boost',0,24,16,' dB'],peak:['Resonance',0,100,65,'%'],duck:['Dynamic cut',0,100,68,'%']},
  pipe:{
   from:['First vowel',0,4,0,vowels],to:['Last vowel',0,4,4,vowels],throat:['Throat size',65,150,100,'%'],
   drive:['Harmonics',0,100,70,'%'],buzz:['Oscillator mix',0,100,16,'%'],pitch:['Oscillator',30,450,92,' Hz']
  },
  launch:bend,drop:{...bend,shift:['Shift',0,700,83,' Hz']},
  gravel:{bits:['Bit depth',2,16,5,' bit'],rate:['Sample rate',600,24000,5400,' Hz'],clip:['Clip drive',0,36,18,' dB']},
  berm:{width:['Pan width',0,100,87,'%'],delay:['Comb delay',1,16,4,' ms'],sweep:['Travel',0,100,64,'%'],feedback:['Feedback',0,90,62,'%']},
  echo:{time:['Delay',0,5,1,['1/16','1/16 dotted','1/8','1/8 dotted','1/4','1/2']],tone:['Tone',250,12000,3100,' Hz'],drive:['Drive',0,100,38,'%'],level:['Echo level',0,100,68,'%']},
  gap:{down:['Fade out',1,120,4,' ms'],up:['Fade in',1,120,4,' ms']}
 };
 function dialSettings(kind,raw){
  const values={};
  for(const [k,[,lo,hi,start]] of Object.entries(controls[kind])){
   const v=raw?.[k];
   values[k]=Number.isFinite(v)?Math.round(Math.max(lo,Math.min(hi,v))):start;
  }
  return values;
 }
 function bank(raw){
  return Object.fromEntries(Object.keys(inventory).map(k=>[k,dialSettings(k,raw?.[k])]));
 }
 const block=(lane,at,width,kind,count=inventory[kind][1],height=.9,bite=.48)=>({lane,at,width,kind,count,height,bite});
 function preset(name,desc,rows){
  const blocks=[];
  rows.forEach((row,lane)=>row.forEach(([at,w,...opts])=>blocks.push(block(lane,at/16,w/16,...opts))));
  return {name,desc,blocks};
 }
 const races=[
  preset('Starting Gate','Two slow wubs, four fast ones, then a stutter and a breath.',[
    [[0,8,'rollers',2],[8,4,'rollers',4],[12,3,'triple'],[15,1,'gap',1,1]],[[4,4,'berm',1,.52],[8,4,'gravel',3,.28,.26]]]),
  preset('Pump Track','Listen to the same filter change speed without changing pitch.',[
    [[0,4,'rollers',1],[4,4,'rollers',2],[8,4,'rollers',3],[12,4,'rollers',4]],[]]),
  preset('Rail Yard','Slice the beat, then race the last snare into a triplet.',[
    [[4,4,'wash',4,.9],[10,2,'triple',3],[12,4,'triple',6]],[[8,2,'gravel',3,.55],[12,4,'berm',2,.65]]]),
  preset('Mouth Off','A talking bass answers a sustained growl.',[
    [[0,5,'pipe',2,1,.8],[5,3,'whoops',3],[8,4,'pipe',1,.95,.86],[12,4,'table']],[[0,12,'gravel',6,.35,.25],[12,4,'wash',4,.87]]]),
  preset('Freefall','A climb, a pause and a long dive into stereo echoes.',[
    [[0,6,'launch',1,.78],[6,2,'gap',1,1],[8,6,'drop'],[14,2,'triple']],[[0,6,'berm',1,.5],[8,8,'echo',1,.7,.65]]]),
  preset('Night Finals','Two lanes of filter sweeps, pitch drops and chopped repeats.',[
    [[0,4,'whoops',3],[4,4,'pipe',2],[8,4,'table'],[12,4,'drop']],[[0,4,'gravel',4,.46],[4,4,'triple',3],[9,3,'wash',5,1],[12,4,'echo']]])
 ];
 // Time values are percentages of an obstacle. Sustain is the held effect depth.
 const flat={attack:0,decay:0,sustain:100,release:0};
 function envelope(raw,edited){
  const e={};
  for(const k of Object.keys(flat))e[k]=Number.isFinite(raw?.[k])?Math.round(Math.min(100,Math.max(0,raw[k]))):flat[k];
  const times=['attack','decay','release'];
  if(e.attack+e.decay+e.release>100){
   const [a,b,c]=times.includes(edited)?[edited,...times.filter(k=>k!==edited)]:times;
   e[b]=Math.round((100-e[a])*e[b]/(e[b]+e[c]));
   e[c]=100-e[a]-e[b];
  }
  return e;
 }
 const first={enabled:true,mix:1,bars:1,restart:false,race:0,blocks:races[0].blocks,focus:null,env:flat,protect:true,rad:bank()};
 function clean(p){
  if(!p)return L.clone(first);
  const clamp=(v,a,b)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):a;
  if(!Array.isArray(p.blocks)||p.blocks.length>256)throw Error('Invalid Hell Track course');
  const blocks=p.blocks.map(o=>{
    if(!o||!Object.hasOwn(inventory,o.kind)||![0,1].includes(o.lane)||!Number.isFinite(o.at)||!Number.isFinite(o.width)||o.width<1/128-1e-8||o.at<0||o.at+o.width>1.000001)throw Error('Invalid Hell Track obstacle');
    const piece=block(o.lane,o.at,o.width,o.kind,Math.round(clamp(o.count,1,16)),clamp(o.height,0,1),clamp(o.bite,0,1));
    if(o.env)piece.env=envelope(o.env);
    if(o.rad)piece.rad=dialSettings(o.kind,o.rad);
    return piece;
  });
  const focus=p.focus;
  return {blocks,env:envelope(p.env),protect:p.protect!==false,rad:bank(p.rad),enabled:p.enabled!==false,mix:clamp(p.mix,0,1),bars:[0,1,2,4,8].includes(p.bars)?p.bars:1,restart:!!p.restart,
   race:Number.isInteger(p.race)&&races[p.race]?p.race:-1,focus:typeof focus==='string'&&/^(drums|loops):[0-9]+$/.test(focus)?focus:null};
 }
 window.GhostModules.register({type:'helltrack',name:'Hell Track',tag:'Two-rider rhythm effects',maker:'BMX  •  HT–86',color:'#ff8247',params:[],
  extra:{course:{start:first,clean}},create:(audio,params)=>audio.dsp('helltrack',params)});
 function clock(event,from,row){
  if(!lab.engine)return;
  for(const [id,unit] of lab.engine.units){
   if(!id.startsWith('helltrack'))continue;
   if(from){
    const state=lab.state,mod=L.find(state,id);
    if(!mod?.params.course.restart)continue;
    if(!L.reaches(state.connections,from,id)&&!(L.reaches(state.connections,'master',id)&&L.reaches(state.connections,from,'master')))continue;
    if(unit.focus&&unit.focus!==from+':'+row)continue;
   }
   unit.clock(event);
  }
 }
 function card(lab,id,card){
  const face=document.createElement('button'),controls=document.createElement('div');
  face.type='button';face.className='htFace';face.setAttribute('aria-label','Open '+L.label(id)+' track builder');
  face.innerHTML='<img src="media/hell-marquee.webp" alt=""><canvas width="840" height="255"></canvas><span>Open course ▸</span>';
  face.onclick=()=>window.HellEditor.open(id);
  controls.className='htRackControls';
  controls.innerHTML='<select aria-label="Hell Track course"></select><button type="button">FX on</button><label>Mix <input type="range" min="0" max="100"><output></output></label>';
  const [select,fx,label]=controls.children,mix=label.querySelector('input'),amount=label.querySelector('output');
  races.forEach((r,i)=>select.add(new Option(r.name,i)));
  select.add(new Option('Custom track',-1));select.lastChild.disabled=true;
  const canvas=face.querySelector('canvas'),params=()=>L.find(lab.state,id).params;
  let lastCourse,lastRace,lastPos,changing=false;
  function paint({course:p},display){
   if(document.getElementById('hellTrack')?.open){lastCourse=null;return}
   if(select.value!==String(p.race))select.value=p.race;
   if(fx.getAttribute('aria-pressed')!==String(p.enabled)){
    fx.setAttribute('aria-pressed',String(p.enabled));fx.textContent=p.enabled?'FX on':'FX off';
   }
   const value=Math.round(p.mix*100);
   if(amount.value!==value+'%'){mix.value=value;amount.value=value+'%'}
   const pos=display&&playing&&!reduced.matches?(display.data?.pos||0):0;
   if(window.drawHellRace&&(lastCourse!==p||lastRace!==p.blocks||lastPos!==pos)){
    window.drawHellRace(canvas,p,pos,p.bars||currentPattern().bars);
    lastCourse=p;lastRace=p.blocks;lastPos=pos;
   }
  }
  function update(){
   lab.engine?.update(id,params());lab.onChange();paint(params());
  }
  select.onchange=()=>{
   lab.onBeforeChange();const p=params().course;
   p.race=+select.value;p.blocks=L.clone(races[p.race].blocks);update();
  };
  fx.onclick=()=>{lab.onBeforeChange();const p=params().course;p.enabled=!p.enabled;update()};
  mix.oninput=()=>{if(!changing)lab.onBeforeChange();changing=true;params().course.mix=+mix.value/100;update()};
  mix.onchange=mix.onblur=()=>{changing=false};
  card.append(face,controls);
  paint(params());
  return {always:true,paint};
 }
 return {inventory,block,races,clean,clock,card,envelope,controls,dialSettings};
})();
