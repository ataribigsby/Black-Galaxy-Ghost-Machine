'use strict';
window.HellTrack=(()=>{
 const L=window.GhostLabModel;
 // Obstacle on the track, repeats in a new piece, what it does to the sound, and what you hear.
 // The sound comes first everywhere on screen. The obstacle is only how it looks to the riders.
 const inventory={
  rollers:['Rollers',2,'Wub','A dirty filter that opens and slams shut. The volume and the sub pump with it.'],
  whoops:['Whoops',2,'Growl','Folds the sound into a snarl and drags it through a moving throat.'],
  pipe:['Halfpipe',2,'Talk','Makes the sound say vowels. Try OO to EE.'],
  triple:['Triple',4,'Stutter','Grabs the first slice and fires it again. Speed it up, bend it or flip it.'],
  wash:['Washboard',4,'Chop','Cuts the sound into a hard rhythm, with a choice of patterns.'],
  wipe:['Wipeout',2,'Glitch','Throws the sound around: repeats, reverses, pitch jumps and holes. Roll the dice for another crash.'],
  launch:['Launch',1,'Pitch up','Swings the pitch up in a glide, in stairs, in zigzags or at random.'],
  drop:['Drop',1,'Pitch down','Swings the pitch down in a glide, in stairs, in zigzags or at random.'],
  skid:['Skid',1,'Tape stop','A hand on the reel. The sound slows until it stops.'],
  table:['Tabletop',1,'Sweep','Lifts a moving, ringing band of EQ across the sound.'],
  gravel:['Gravel',4,'Crunch','Clips the peaks and wrecks the resolution for digital grit.'],
  berm:['Berm',1,'Swoosh','Swings between the speakers through two hollow, moving echoes. Try headphones.'],
  echo:['Finish',1,'Echo','Bounces dirty repeats between the speakers in time with the beat.'],
  gap:['Gap',1,'Silence','Cuts the sound to leave a hole. At full height the cut is silent.']
 };
 // RAD fields are [label, minimum, maximum, default, unit or list of choices, what it does].
 const vowels=['OO','OH','AH','EH','EE'],shapes=['Smooth','Ramp up','Ramp down','Pluck','On / off'];
 const shape=['Shape',0,4,0,shapes,'How it opens and closes'],rush=['Speed up',-100,100,0,'%','Repeats get faster to the right, slower to the left'];
 const bend=move=>({
  move:['Movement',0,4,move,['Glide','Stairs','Zigzag','Wobble','Glitch'],'The path the pitch takes'],
  range:['How far',1,36,12,' st','12 is one octave'],steps:['Jumps',2,16,4,'','Used by every movement but Glide'],
  window:['Grain',12,95,46,' ms','Short sounds robotic, long sounds smooth'],
  metal:['Metallic',0,100,25,'%','Adds a clang that is out of tune'],shift:['Clang pitch',0,700,145,' Hz','Higher is harsher']
 });
 const controls={
  rollers:{shape,rush,
   cutoff:['Opens to',300,12000,5600,' Hz','How bright the top of each wub is'],floor:['Closes to',40,1200,85,' Hz','How dark the bottom is'],
   peak:['Squelch',0,100,62,'%','Rings at the edge of the filter'],drive:['Dirt',0,100,60,'%','Fuzz before the filter'],
   dip:['Pump',0,100,82,'%','How far the volume drops between wubs'],voice:['Yoi',0,100,25,'%','Adds a talking edge']
  },
  whoops:{shape,rush,
   fold:['Snarl',0,100,72,'%','Folds the wave over on itself'],sweep:['Opens to',400,9000,3800,' Hz','How wide the mouth gets'],
   peak:['Throat',0,100,68,'%','How strongly the growl rings'],drive:['Dirt',0,100,65,'%','Fuzz after the throat'],
   ring:['Robot',0,100,25,'%','Metallic buzz'],carrier:['Robot pitch',15,1600,110,' Hz','Below 30 it flutters']
  },
  pipe:{
   from:['First vowel',0,4,0,vowels,'Where the mouth starts'],to:['Last vowel',0,4,4,vowels,'Where it goes'],shape,rush,
   throat:['Throat size',65,150,100,'%','Big is a monster, small is a cartoon'],drive:['Dirt',0,100,70,'%','More for the mouth to shape'],
   buzz:['Robot',0,100,16,'%','Mixes in a buzzing voice'],pitch:['Robot pitch',30,450,92,' Hz','The note the buzz sings']
  },
  triple:{rush,
   direction:['Replay',0,2,0,['Forward','Reverse','Alternate'],'Which way the repeats run'],
   pitch:['Bend each repeat',-12,12,0,' st','Every repeat climbs or falls by this much more'],
   punch:['Punch',0,100,60,'%','Every repeat hits hard, then drops'],
   gate:['Length',10,100,72,'%','Shorter leaves a hard gap between repeats'],
   fade:['Fade out',0,100,0,'%','Each repeat is quieter'],dirt:['Dirt builds',0,100,0,'%','Each repeat is filthier'],
   edge:['Soft edge',1,24,2,' ms','1 clicks, 24 is round']
  },
  wash:{
   beat:['Rhythm',0,5,0,['Straight','Off beats','Gallop','Tresillo','Broken','Random'],'Which cuts let sound through'],rush,
   width:['Length',10,100,52,'%','How long each chop lasts'],drive:['Dirt',0,100,30,'%','Fuzz on the chops'],
   pitch:['Pitch jump',0,24,0,' st','Throws some chops up and some down'],edge:['Soft edge',1,30,2,' ms','1 clicks, 30 is round']
  },
  wipe:{
   seed:['Dice',1,99,38,'','Every number is a different crash, and always the same one'],
   chaos:['How often',0,100,80,'%','How many slices get hit'],
   size:['Repeat size',0,5,5,['Halves','Thirds','Quarters','Sixths','Eighths','Mixed'],'How finely repeats are cut'],
   jump:['Pitch jump',0,24,12,' st','How far the pitch is thrown'],reverse:['Reverse',0,100,25,'%','How many slices run backward'],
   cuts:['Holes',0,100,14,'%','How many slices go silent'],dirt:['Dirt',0,100,35,'%','Fuzz on the slices that are hit']
  },
  launch:bend(0),drop:bend(0),
  skid:{
   stop:['Stops by',15,100,80,'%','Where in the piece the reel is still'],grip:['Grip',0,100,35,'%','A hard grab, or a slow drag'],
   end:['Then',0,1,0,['Stay stopped','Spin back up'],'What happens after']
  },
  table:{center:['Peak',250,9000,2450,' Hz','Top of the sweep'],gain:['Boost',0,30,20,' dB','How loud the band is'],
   peak:['Ring',0,100,72,'%','Narrow and whistling, or wide'],duck:['Dynamic cut',0,100,45,'%','Backs off on loud hits']},
  gravel:{bits:['Bit depth',2,16,4,' bit','Fewer is rougher'],rate:['Sample rate',600,24000,4600,' Hz','Lower adds a digital whistle'],clip:['Dirt',0,36,18,' dB','How hard it hits the ceiling']},
  berm:{width:['Pan width',0,100,87,'%','How far it swings'],delay:['Hollow',1,16,4,' ms','Longer is deeper'],sweep:['Travel',0,100,64,'%','How far the hollow moves'],feedback:['Ringing',0,90,68,'%','How long it rings']},
  echo:{time:['Delay',0,5,1,['1/16','1/16 dotted','1/8','1/8 dotted','1/4','1/2'],'Time between bounces'],tone:['Tone',250,12000,3100,' Hz','Lower is darker'],drive:['Dirt',0,100,38,'%','Fuzz on each bounce'],level:['Echo level',0,100,78,'%','How loud the repeats are']},
  gap:{down:['Fade out',1,120,3,' ms','1 is a hard stop'],up:['Fade in',1,120,3,' ms','1 is a hard start']}
 };
 // One-tap sounds for each obstacle. Any knob not named goes to its starting place.
 const flavors={
  rollers:{'Deep wub':{cutoff:1500,floor:55,voice:0,drive:45,peak:45},'Filthy':{cutoff:8200,drive:95,peak:74,voice:40},'Yoi yoi':{shape:1,voice:95,cutoff:3400,peak:80},'Pluck':{shape:3,cutoff:9000,dip:90},'Laser rush':{rush:65,cutoff:11000,peak:92}},
  whoops:{'Dinosaur':{sweep:1700,fold:85,peak:55,ring:10},'Chainsaw':{fold:100,drive:100,sweep:6500,ring:35,carrier:55},'Robot':{ring:85,carrier:180,fold:55},'Screech':{sweep:9000,peak:95,fold:90,shape:1},'Yawn':{shape:2,sweep:2600,peak:80}},
  pipe:{'Yeah':{from:4,to:2,drive:85},'Wow':{from:0,to:2,throat:120},'Oi oi':{from:1,to:4,drive:90,shape:1},'Monster':{throat:145,drive:100,buzz:40,pitch:45},'Vocoder':{buzz:95,pitch:110,drive:80}},
  triple:{'Machine gun':{gate:50,punch:85,dirt:40},'Build up':{rush:75,dirt:55},'Falling':{pitch:-3,fade:20},'Climbing':{pitch:3,rush:40},'Back and forth':{direction:2}},
  wash:{'Tight':{width:32,drive:45},'Gallop':{beat:2},'Broken':{beat:4,drive:55},'Pitch chops':{beat:4,pitch:12,drive:40},'Speeding up':{rush:80,width:45}},
  wipe:{'Broken record':{cuts:0,reverse:0,jump:0,chaos:100,size:2},'Arcade':{jump:24,dirt:55,size:4,chaos:90},'Backward':{reverse:90},'Holes':{cuts:55,chaos:100},'Total wipeout':{chaos:100,dirt:90,jump:19,reverse:35}},
  launch:{'Riser':{range:24},'Stairs':{move:1,steps:4,metal:0},'Zigzag':{move:2,steps:8,metal:10},'Siren':{move:3,steps:4,range:7,metal:0},'Glitch swing':{move:4,steps:8,window:24}},
  drop:{'Dive bomb':{range:30,metal:35},'Stairs':{move:1,steps:4,metal:0},'Zigzag':{move:2,steps:8,metal:10},'Seasick':{move:3,steps:3,range:5,metal:0},'Glitch swing':{move:4,steps:8,window:24}},
  skid:{'Hard brake':{stop:35,grip:0},'Long drag':{stop:100,grip:70},'Stop and go':{end:1}},
  gravel:{'Game cartridge':{bits:3,rate:7000},'Dial tone':{bits:6,rate:1500},'Blown speaker':{bits:12,rate:24000,clip:36}}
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
 // The newer courses give single pieces their own knobs, as [step, length, sound, repeats, knobs].
 const line=(name,desc,...rows)=>({name,desc,blocks:rows.flatMap((row,lane)=>row.map(([at,w,kind,n,rad])=>({...block(lane,at/16,w/16,kind,n,1,.6),...(rad&&{rad:dialSettings(kind,rad)})})))});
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
    [[0,4,'whoops',3],[4,4,'pipe',2],[8,4,'table'],[12,4,'drop']],[[0,4,'gravel',4,.46],[4,4,'triple',3],[9,3,'wash',5,1],[12,4,'echo']]]),
  line('Extra Life','Wubs that change speed, a growl, then a stutter that races to the bar line.',[
    [0,3,'rollers',1,{shape:2}],[3,1,'triple',2],[4,2,'rollers',3],[6,2,'whoops',1,{shape:1}],[8,3,'whoops',2],[11,1,'gap',1],[12,4,'triple',7,{rush:60,dirt:50}]],
   [[4,2,'gravel',4],[10,1,'launch',1,{move:2,steps:4}]]),
  line('Growl Derby','A growl and a talking bass take turns, with holes between them.',[
    [0,3,'whoops',1],[3,1,'gap',1],[4,3,'pipe',2,{from:1,to:4,drive:90}],[7,1,'triple',3],[8,2,'whoops',2,{fold:100,sweep:6500,drive:90}],[10,2,'rollers',4,{voice:90}],[12,3,'pipe',1,{from:4,to:2,drive:90}],[15,1,'gap',1]],
   [[2,1,'wash',3],[14,1,'drop',1,{range:24}]]),
  line('Chop Shop','Hard rhythmic cuts with pitch jumps. Good on held notes and chords.',[
    [0,8,'wash',8,{beat:4,drive:45}],[8,4,'wash',4,{beat:2,pitch:12,drive:45}],[12,2,'triple',4],[14,2,'triple',8,{pitch:2}]],
   [[0,8,'rollers',2,{dip:20}],[8,4,'whoops',2]]),
  line('Wipeout Alley','A full crash: glitches, pitch swings and a tape stop.',[
    [0,4,'wipe',4,{seed:38}],[4,2,'rollers',4],[6,2,'drop',1,{move:4,steps:8}],[8,4,'wipe',8,{seed:48,jump:19}],[12,2,'launch',1,{move:2,steps:8,range:19}],[14,2,'skid',1]],
   [[4,2,'gravel',2],[8,4,'whoops',4]])
 ];
 // A course is stored in bars. Lay it out again and again until it fills a longer pattern,
 // as separate pieces, so any one of them can be moved or thrown away.
 function spread(blocks,from,to,repeat=true){
  const out=[];
  for(let k=0;k<(repeat?Math.ceil(to/from-1e-9):1);k++)for(const o of blocks){
   const at=(o.at+k)*from/to,width=Math.min(o.width*from/to,1-at);
   if(at<1-1e-7&&width*to>=1/128&&out.length<256)out.push({...L.clone(o),at,width});
  }
  return out;
 }
 const lay=(race,bars)=>spread(races[race].blocks,1,bars);
 // Older courses went round every bar, whatever the pattern. Give them the pattern's own length,
 // sounding the same, unless the player asked for a repeat. Longer patterns leave new, empty track.
 function fitPattern(p,bars){
  if(p.bars&&p.fixed)return false;
  const from=p.bars||p.span||bars;
  if(!p.bars&&p.span>=bars)return false;
  p.blocks=p.race>=0&&!p.bars&&p.span?lay(p.race,bars):spread(p.blocks,from,Math.max(from,bars),!!p.bars);
  p.span=Math.max(from,bars);p.bars=0;p.fixed=false;
  return true;
 }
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
 const first={enabled:true,mix:1,bars:1,span:0,fixed:false,restart:false,race:6,blocks:races[6].blocks,focus:null,env:flat,protect:true,rad:bank()};
 function clean(p){
  if(!p)return L.clone(first);
  const clamp=(v,a,b)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):a;
  if(!Array.isArray(p.blocks)||p.blocks.length>256)throw Error('Invalid Hell Track course');
  const blocks=p.blocks.map(o=>{
    if(!o||!Object.hasOwn(inventory,o.kind)||![0,1].includes(o.lane)||!Number.isFinite(o.at)||!Number.isFinite(o.width)||o.width<1/2048||o.at<0||o.at+o.width>1.000001)throw Error('Invalid Hell Track obstacle');
    const piece=block(o.lane,o.at,o.width,o.kind,Math.round(clamp(o.count,1,32)),clamp(o.height,0,1),clamp(o.bite,0,1));
    if(o.env)piece.env=envelope(o.env);
    if(o.rad)piece.rad=dialSettings(o.kind,o.rad);
    return piece;
  });
  const focus=p.focus;
  return {blocks,env:envelope(p.env),protect:p.protect!==false,rad:bank(p.rad),enabled:p.enabled!==false,mix:clamp(p.mix,0,1),bars:[0,1,2,4,8].includes(p.bars)?p.bars:1,restart:!!p.restart,
   span:[1,2,3,4,5,6,7,8].includes(p.span)?p.span:0,fixed:!!p.fixed,
   race:Number.isInteger(p.race)&&races[p.race]?p.race:-1,focus:typeof focus==='string'&&/^(drums|loops):[0-9]+$/.test(focus)?focus:null};
 }
 window.GhostModules.register({type:'helltrack',name:'Hell Track',tag:'Two-rider rhythm effects',maker:'BMX  •  HT–86',color:'#ff8247',params:[],
  extra:{course:{start:first,clean}},create:(audio,params)=>audio.dsp('helltrack',params)});
 // In a song, a course that follows the pattern starts with the block that feeds it, not with Play.
 function inSong({bar,step},id){
  const edges=lab.state.connections,feeds=src=>L.reaches(edges,src,id)||(L.reaches(edges,'master',id)&&L.reaches(edges,src,'master'));
  for(const b of song){
   if(bar<b.at||bar>=b.at+b.bars)continue;
   const p=patterns.find(p=>p.id===b.id);
   if(p&&((M.count(p.grid)&&feeds('synth:'+p.synth))||(M.count(p.hits)&&feeds('drums'))||(p.loops.some(r=>Object.keys(r).length)&&feeds('loops'))))
    return {at:(((bar-b.at)*COLS+step)%M.span(p))/4,bars:p.bars};
  }
 }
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
   unit.clock(event.song?{...event,...inSong(event.song,id)}:event);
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
    window.drawHellRace(canvas,p,pos,p.bars||p.span||currentPattern().bars);
    lastCourse=p;lastRace=p.blocks;lastPos=pos;
   }
  }
  function update(){
   lab.engine?.update(id,params());lab.onChange();paint(params());
  }
  select.onchange=()=>{
   lab.onBeforeChange();const p=params().course;
   p.race=+select.value;p.span=currentPattern().bars;p.bars=0;p.fixed=false;p.blocks=lay(p.race,p.span);update();
  };
  fx.onclick=()=>{lab.onBeforeChange();const p=params().course;p.enabled=!p.enabled;update()};
  mix.oninput=()=>{if(!changing)lab.onBeforeChange();changing=true;params().course.mix=+mix.value/100;update()};
  mix.onchange=mix.onblur=()=>{changing=false};
  card.append(face,controls);
  paint(params());
  return {always:true,paint};
 }
 return {inventory,flavors,lay,spread,fitPattern,block,races,clean,clock,card,envelope,controls,dialSettings};
})();
