'use strict';
// THE ARPEGGIATOR (Arkadia Retrocade's rules and timing). Turns the notes held in a pattern into a run.
// Each pattern keeps its own setting in pattern.arp: {on, hold, game, wave, climb}. `climb` is the run built by
// hand in Phantom Climb; in Starfall the run comes from the preset named by `wave` instead.
// No pictures in here: the cabinet is arkadia.js.
const ARP_TOP=108;                                 // the highest note a run may reach, C8
// Speeds are measured in 24ths of a beat, so one grid step is 6.
const ARP_SPEEDS=[['1/8',12],['1/8 triplet',8],['1/16',6],['1/16 triplet',4],['1/32',3]];
const ARP_LENGTHS=[['Short',.35],['Medium',.7],['Long',1]];
const ARP_ROUTES={
  up:['Up',n=>arpRange(n)],
  zigup:['Skip up',n=>arpSkip(n)],
  updown:['Up, then down',n=>arpRange(n).concat(arpRange(n).slice(1,-1).reverse())],
  zigdown:['Skip down',n=>arpSkip(n).map(i=>n-1-i)],
  down:['Down',n=>arpRange(n).reverse()],
  home:['Home and away',n=>n<2?[0]:arpRange(n).slice(1).flatMap(i=>[0,i])],
  downup:['Down, then up',n=>arpRange(n).reverse().concat(arpRange(n).slice(1,-1))],
  random:['Random',null]
};
const arpRange=n=>Array.from({length:n},(_,i)=>i);
const arpSkip=n=>n<3?arpRange(n):arpRange(n-2).flatMap(i=>[i,i+2]).concat(n-2);
// Every note the run can land on, low to high, over the chosen octaves.
const arpLadder=(notes,octaves)=>[...new Set(arpRange(octaves).flatMap(o=>notes.map(m=>m+12*o)))].filter(m=>m<=ARP_TOP).sort((a,b)=>a-b);
// Triplets fit 12 tiles to a bar, so the last four rest.
const arpTiles=s=>[1,3].includes(s.speed)?12:16;
// One bit per boundary, so splitting a hold restores the tiles underneath it.
const arpJoined=(s,i)=>i>=0&&i+1<arpTiles(s)&&!!(s.joins&(1<<i));
function arpWidth(s,i){
  let end=i;while(arpJoined(s,end))end++;
  return end-i+1;
}
// One tick of the run. memory.at counts the notes played since the chord began.
function arpTick(s,ladder,tick,memory,random=Math.random){
  const tile=tick%arpTiles(s);
  if(arpJoined(s,tile-1))return {tile,kind:'hold'};
  const width=arpWidth(s,tile),kind=width>1&&s.tiles[tile]!=='^'?'x':s.tiles[tile];
  if(kind==='.'||!ladder.length)return {tile,kind:'.'};
  let i;
  if(s.route==='random'){
    do i=Math.floor(random()*ladder.length);while(ladder.length>1&&i===memory.last);
  }else{const path=ARP_ROUTES[s.route][1](ladder.length);i=path[memory.at%path.length];}
  memory.at++;memory.last=i;
  return {tile,kind,i,width,midi:Math.min(ARP_TOP,ladder[i])+(kind==='^'&&ladder[i]+12<=ARP_TOP?12:0),strikes:kind==='2'?2:1};
}
// Each wave: name, route, speed, octaves, length, then 16 tiles (x play, . gap, ^ spring, 2 double).
const ARP_FLEETS=[
  ['Moths','Steady',[
    ['Porch Light','up',2,2,1,'xxxxxxxxxxxxxxxx'],['Dust Trail','updown',2,2,1,'xxxxxxxxxxxxxxxx'],['Attic Window','down',2,2,1,'xxxxxxxxxxxxxxxx'],
    ['Wingbeat','home',2,2,0,'xxxxxxxxxxxxxxxx'],['Lampshade','zigup',2,2,1,'xxxxxxxxxxxxxxxx'],['Night Garden','downup',0,2,2,'xxxxxxxxxxxxxxxx']]],
  ['Tapes','Choppy',[
    ['Splice','up',2,2,0,'x..x..x.x..x..x.'],['Skipping Reel','updown',2,2,0,'xx.xx.xx.xx.x^x.'],['Auto Reverse','downup',2,1,0,'x.xx.xx.x.xx.^x.'],
    ['Loose Spool','random',2,2,0,'x.x2x.x.x.x2x.^.'],['Side B','home',2,1,0,'x.x.xx.xx.x.xx2.'],['Tape Hiss','zigdown',2,2,0,'.x.x.xx..x.x.x^.']]],
  ['Eyes','Slow',[
    ['Long Stare','up',0,2,2,'x...x...x...x...'],['Slow Blink','updown',0,1,2,'x.x.x.x.x.x.x.x.'],['Sleepwalk','down',0,2,2,'x..x..x.x..x..x.'],
    ['Lullaby','updown',1,1,2,'x.xx.xx.xx.xxxxx'],['Peephole','random',0,3,1,'x..x....x..x..^.'],['Half Awake','home',0,1,1,'xxx.xxx.xxx.xx^.']]],
  ['Saucers','Frantic',[
    ['Hyperdrive','up',4,3,0,'xxxxxxxxxxxxxxxx'],['Meteor Rain','down',4,3,0,'xxxxxxxxxxxxxxxx'],['Tilt','random',4,3,0,'xxxx.xxxxx.xxxx.'],
    ['Extra Life','up',2,3,0,'xx^xxx^xxx^xx^2^'],['Power Surge','updown',2,2,0,'x2x2x2x2x2x2xx22'],['Whirlpool','zigup',3,3,0,'xxxxxxxxxxxxxxxx']]]
];
const ARP_WAVES=ARP_FLEETS.flatMap(([, ,list],fleet)=>list.map(([name,route,speed,octaves,length,tiles])=>({name,fleet,route,speed,octaves,length,tiles})));
const ARP_HOME={on:false,hold:true,game:'climb',wave:'Porch Light',climb:{route:'updown',speed:2,octaves:2,length:1,tiles:'xx^x.xx^x.xxx.2^'}};
const arpOf=p=>p.arp||ARP_HOME;
const arpRun=a=>a.game==='shoot'?ARP_WAVES.find(w=>w.name===a.wave)||ARP_WAVES[0]:a.climb;
// Read a saved setting. Projects from before there was one have none, and anything unreadable goes back to the start.
function readArp(raw){
  if(!raw||typeof raw!=='object')return undefined;
  const c=raw.climb&&typeof raw.climb==='object'?raw.climb:{},home=ARP_HOME.climb,whole=(v,a,b,other)=>Number.isInteger(v)&&v>=a&&v<=b?v:other;
  return {on:raw.on===true,hold:raw.hold!==false,game:raw.game==='shoot'?'shoot':'climb',wave:ARP_WAVES.some(w=>w.name===raw.wave)?raw.wave:ARP_HOME.wave,
    climb:{route:Object.hasOwn(ARP_ROUTES,c.route)?c.route:home.route,speed:whole(c.speed,0,ARP_SPEEDS.length-1,home.speed),octaves:whole(c.octaves,1,4,home.octaves),
      length:whole(c.length,0,ARP_LENGTHS.length-1,home.length),joins:whole(c.joins,0,0x7fff,0),tiles:/^[x.^2]{16}$/.test(c.tiles)?c.tiles:home.tiles}};
}
// The chord at one step of a pattern: {from: the step it began on, keys: Map of note to velocity}. With hold on,
// short notes keep ringing for the run until the next ones start.
function arpChord(p,at,hold){
  let from=-1;
  for(const row of p.grid)for(const c in row)if(+c<=at&&+c>from)from=+c;
  const keys=new Map();if(from<0)return {from,keys};
  p.grid.forEach((row,r)=>{const start=M.ownerAt(row,hold?from:at);if(start>=0)keys.set(M.pitch(r,M.HIGH),row[start].velocity);});
  return {from,keys};
}
// The notes one grid step sets off. `count` is how many steps this pattern has played, `step` is where that falls
// inside it, and `memory` carries the ghost's place from step to step. Times come back in steps: `at` from the start
// of this step and `long` until the next tile. Triplets ignore swing, so each pair of steps is planned at once.
function arpStep(p,count,step,swing,memory){
  const a=arpOf(p),run=arpRun(a),size=ARP_SPEEDS[run.speed][1],triplet=size%3!==0,out=[];
  if(triplet&&step%2)return out;
  const stretch=triplet?1:step%2?1-swing:1+swing;
  for(let x=0;x<(triplet?12:6);x++){
    const pulse=count*6+x;if(pulse%size)continue;
    const chord=arpChord(p,step+Math.floor(x/6),a.hold),began=(count-step)+chord.from;
    if(memory.began!==began){memory.began=began;memory.at=0;memory.last=-1;}
    const ladder=arpLadder([...chord.keys.keys()],run.octaves),e=arpTick(run,ladder,pulse/size,memory);
    // The next tile is a whole number of steps away, or part of one. Swing makes odd and even steps differ.
    let long=size===12?2:size/6*stretch;
    // Keep a clock event on each lamp, but schedule one continuous voice.
    // Subdivisions within a swung sixteenth share its stretch.
    for(let j=1;j<e.width;j++){
      const odd=(step+Math.floor((x+j*size)/6))%2;
      long+=size===12?2:size/6*(triplet?1:odd?1-swing:1+swing);
    }
    if(e.midi!==undefined){let k=ladder[e.i];while(!chord.keys.has(k))k-=12;e.velocity=chord.keys.get(k);}
    out.push({...e,ladder,at:x/6*stretch,long});
  }
  return out;
}
const arpMemories=new Map();let arpShown=[];         // arpShown is what the cabinet's screen draws
function forgetArps(){arpMemories.clear();arpShown=[];}
// Called by the clock for every pattern with its coin in.
function playArp(p,count,step,time,sixteenth,swing,ride){
  if(!arpMemories.has(p.id))arpMemories.set(p.id,{});
  const who=instruments.find(i=>i.id===p.synth)||inst,length=ARP_LENGTHS[arpRun(arpOf(p)).length][1];
  for(const e of arpStep(p,count,step,swing,arpMemories.get(p.id))){
    const t=time+e.at*sixteenth,long=e.long*sixteenth;
    if(e.midi!==undefined)for(let k=0;k<e.strikes;k++)
      note(M.pitch(0,M.HIGH)-e.midi,t+k*long/2,e.width>1?long:long/e.strikes*length*.95,M.HIGH,Math.max(1,Math.round(e.velocity*(k?.8:1))),who,ride);
    if(p.id===selectedId){arpShown.push({...e,t,long});if(arpShown.length>60)arpShown.shift();}
  }
}
// Write the run into a copy of the grid as ordinary notes. Notes there start on whole steps, so only 1/8 and 1/16 fit.
const arpPrints=p=>[0,2].includes(arpRun(arpOf(p)).speed);
function printArp(p){
  const grid=emptyGrid(),run=arpRun(arpOf(p)),memory={},length=ARP_LENGTHS[run.length][1],top=M.pitch(0,M.HIGH),span=M.span(p);
  for(let step=0;step<span;step++)for(const e of arpStep(p,step,step,0,memory)){
    if(e.midi===undefined)continue;
    let midi=e.midi;while(midi>top)midi-=12;       // the grid stops at C7
    const duration=e.width>1?e.long:Math.max(.25,Math.round(e.long*length*4)/4);
    // Grid notes are limited to 16 steps. A long eighth-note tie may need two.
    for(let offset=0;offset<duration&&step+offset<span;offset+=COLS){
      grid[top-midi][step+offset]={length:Math.min(COLS,span-step-offset,duration-offset),velocity:e.velocity};
    }
  }
  p.grid.forEach((row,r)=>{for(const c in row)if(+c>=span)grid[r][c]={...row[c]};});   // notes past the loop are kept
  return grid;
}
