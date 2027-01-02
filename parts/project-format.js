'use strict';
// Shared project format and arrangement operations; also exercised by Node tests.
((root) => {
  const Lab=typeof module!=='undefined'&&module.exports?require('./lab-model.js'):root.GhostLabModel;
  const ROWS=13, COLS=16, MAX_PATTERNS=64, MAX_BARS=256;
  const LOW=1,HIGH=6,HEIGHT=(HIGH-LOW)*12+ROWS,PAGES=8,STEPS=PAGES*COLS;
  const drumNames=['Kick','Snare','Closed hat','Half hat','Open hat','Crash','Ride','Bell','High tom','Mid tom','Low tom','Aux 1','Aux 2'];
  const emptyHits=()=>drumNames.map(()=>({}));
  // LOOPS. Eight pages of eight, counted straight through: page A is 0 to 7, page B is 8 to 15, and so on.
  // Legacy whole bars stay 1. Partial bars store four beat flags, e.g. "0011".
  const LOOP_ROWS=8,LOOP_PAGES=8,LOOPS=LOOP_ROWS*LOOP_PAGES,LOOP_BEATS=64;
  const emptyLoops=()=>Array.from({length:LOOPS},()=>({}));
  const validLoops=rows=>Array.isArray(rows)&&rows.length===LOOPS&&rows.every(row=>row&&typeof row==='object'&&!Array.isArray(row)&&
    Object.keys(row).every(k=>/^[0-7]$/.test(k)&&(row[k]===1||typeof row[k]==='string'&&/^[01]{4}$/.test(row[k])&&row[k].includes('1'))));
  function loopBeatOn(row,t){
    const v=row?.[Math.floor(t/4)];
    return v===1||v?.[t%4]==='1';
  }
  function setLoopBeat(row,t,on){
    const bar=Math.floor(t/4),v=row[bar],bits=(v===1?'1111':v||'0000').split('');
    bits[t%4]=on?'1':'0';
    const value=bits.join('');
    if(value==='0000')delete row[bar];else row[bar]=value==='1111'?1:value;
  }
  const loopFull=(p,r)=>{for(let i=0;i<p.bars;i++)if(p.loops[r][i]!==1)return false;return true;};
  // Elapsed bars, including partial beats, since the beginning of an uninterrupted run.
  function loopRuns(p,bar,played,beat=0){
    const t=bar*4+beat;
    return p.loops.map((row,r)=>{
      if(!loopBeatOn(row,t))return -1;
      if(loopFull(p,r))return played+t/4;
      let n=0;while(n<t&&loopBeatOn(row,t-n-1))n++;return n/4;
    });
  }
  function songLoops(song,patterns,bar,beat=0){
    const known=new Map(patterns.map(p=>[p.id,p])),t=bar*4+beat;
    return Array.from({length:LOOPS},(_,r)=>{
      const blocks=song.filter(b=>{const row=known.get(b.id)?.loops[r];for(const bar in row)return true;return false;});
      const lit=at=>blocks.some(b=>{
        const p=known.get(b.id),local=at-b.at*4;
        return local>=0&&local<b.bars*4&&loopBeatOn(p.loops[r],local%(p.bars*4));
      });
      if(!lit(t))return -1;
      let n=0;while(n<t&&lit(t-n-1))n++;return n/4;
    });
  }
  const mixerDefaults=()=>({desk:{},loopMute:false,loopLevel:.8,synthMute:false,drumMute:false,drumLevel:.8,velocity:100,
    slots:drumNames.map(()=>({level:.8,tune:0,pan:0}))});
  const hitVelocity=n=>Number.isInteger(n)&&n>=1&&n<=127;
  const validHits=hits=>Array.isArray(hits)&&hits.length===drumNames.length&&hits.every(row=>
    row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).every(key=>
      Number.isInteger(+key)&&+key>=0&&+key<STEPS&&String(+key)===key&&hitVelocity(row[key])));
  function validMixer(m){
    const unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
    return m&&typeof m.synthMute==='boolean'&&typeof m.drumMute==='boolean'&&unit(m.drumLevel)&&
      hitVelocity(m.velocity)&&Array.isArray(m.slots)&&m.slots.length===drumNames.length&&
      m.slots.every(s=>s&&unit(s.level)&&Number.isInteger(s.tune)&&Math.abs(s.tune)<=24&&Number.isFinite(s.pan)&&Math.abs(s.pan)<=1);
  }
  const topRow=octave=>(HIGH-octave)*12;
  // Sparse rows of absolute pitches and step numbers. The two ends of adjacent
  // octaves share the same C, and a sustained note has only one attack.
  const emptyGrid=()=>Array.from({length:HEIGHT},()=>({}));
  const clone=value=>JSON.parse(JSON.stringify(value));
  const makeNote=()=>({length:1,velocity:100});
  // A note can last as long as the longest pattern. It ends where its pitch is struck again.
  function ownerAt(row,c){
    for(let i=c;i>=0;i--)if(row[i])return i+row[i].length>c?i:-1;
    return -1;
  }
  function limitAt(row,c){
    let end=c+1;
    while(end<STEPS&&!row[end])end++;
    return end-c;
  }
  const validNote=key=>!!key&&typeof key==='object'&&!Array.isArray(key)&&
    Number.isFinite(key.length)&&Number.isInteger(key.length*4)&&key.length>=.25&&key.length<=STEPS&&
    Number.isInteger(key.velocity)&&key.velocity>=1&&key.velocity<=127;
  function validGrid(grid,version=6){
    if(version<6){
      return Array.isArray(grid)&&grid.length===ROWS&&grid.every(row=>Array.isArray(row)&&row.length===COLS&&
        row.every((key,c)=>version===4?typeof key==='boolean':
          key===false||(validNote(key)&&key.length<=Math.min(COLS-c,limitAt(row,c)))));
    }
    return Array.isArray(grid)&&grid.length===HEIGHT&&grid.every(row=>
      row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).every(s=>{
        const c=Number(s);
        return Number.isInteger(c)&&c>=0&&c<STEPS&&String(c)===s&&validNote(row[c])&&row[c].length<=limitAt(row,c);
      }));
  }
  function fromWindow(windowGrid,octave){
    const grid=emptyGrid();
    windowGrid.forEach((row,r)=>row.forEach((key,c)=>{
      if(key)grid[topRow(octave)+r][c]=key===true?makeNote():key;
    }));
    return grid;
  }
  function place(grid,r,c,defaults){
    const row=grid[r];
    if(ownerAt(row,c)>=0)return false;
    return row[c]={length:Math.min(defaults.length,limitAt(row,c)),velocity:defaults.velocity};
  }
  function eachNote(grid,fn){
    grid.forEach((row,r)=>{for(const c of Object.keys(row))fn(row[c],r,Number(c));});
  }
  function count(grid){
    return grid.reduce((sum,row)=>sum+Object.keys(row).length,0);
  }
  const span=p=>(p?.bars||1)*COLS;
  function copySynthBar(p){
    const first=p.page*COLS,notes=[];
    eachNote(p.grid,({length,velocity},r,c)=>{
      if(c>=first&&c<first+COLS)notes.push({r,offset:c-first,length,velocity});
    });
    return {page:p.page,notes};
  }
  // Work on new rows so cancel, identical pastes and even a boundary conflict
  // never edit the live pattern or consume the previous Undo.
  function planSynthPaste(p,clip){
    if(!clip)return null;
    const first=p.page*COLS,last=first+COLS;
    const rows=p.grid.map(row=>{
      const out={};
      for(const c of Object.keys(row))if(+c<first||+c>=last)out[c]=row[c];
      return out;
    });
    let bars=p.bars,shortened=0,incoming=0;
    for(const {r,offset,length,velocity} of clip.notes){
      const c=first+offset,row=rows[r],prior=ownerAt(row,c);
      if(prior>=0){
        row[prior]={...row[prior],length:c-prior};
        incoming++;
      }
      const fit=Math.min(length,limitAt(row,c));
      if(fit<length)shortened++;
      row[c]={length:fit,velocity};
      bars=Math.max(bars,Math.ceil((c+fit)/COLS));
    }
    const changed=bars!==p.bars||rows.some((row,r)=>{
      const old=p.grid[r];
      return Object.keys(old).length!==Object.keys(row).length||Object.keys(row).some(c=>
        old[c]?.length!==row[c].length||old[c].velocity!==row[c].velocity);
    });
    return {rows,bars,changed,shortened,incoming};
  }
  function copyDrumBar(p){
    const first=p.page*COLS;
    const rows=p.hits.map(row=>Array.from({length:COLS},(_,i)=>row[first+i]||0));
    return {page:p.page,rows,empty:!rows.some(row=>row.some(Boolean))};
  }
  function pasteDrumBar(p,clip,beforeEdit){
    if(!clip)return false;
    const first=p.page*COLS,extend=!clip.empty&&p.page>=p.bars;
    const changed=clip.rows.some((row,r)=>row.some((v,i)=>v!==(p.hits[r][first+i]||0)));
    if(!changed&&!extend)return false;
    beforeEdit();
    clip.rows.forEach((row,r)=>row.forEach((v,i)=>{
      if(v)p.hits[r][first+i]=v;
      else delete p.hits[r][first+i];
    }));
    if(extend)p.bars=p.page+1;
    return true;
  }
  function barMap(p,instrument){
    const active=Array(PAGES).fill(0);
    if(instrument!=='drums')eachNote(p.grid,(key,r,c)=>{
      for(let page=Math.floor(c/COLS);page<Math.ceil((c+key.length)/COLS);page++)active[page]++;
    });
    if(instrument!=='synth'&&p.hits)eachNote(p.hits,(_,r,c)=>active[Math.floor(c/COLS)]++);
    return active;
  }
  function gate(length,step,bpm,swing){
    // Preserve the original single-step gate. Each pair of swung steps lasts two slots.
    // Interpolate fine edits between adjacent gates so length always increases.
    const slot=60/bpm/4;
    if(length<=1)return length*slot*.85;
    const slots=n=>n-.15+(n>1&&n%2?(step%2?-swing:swing):0);
    const whole=Math.floor(length),start=slots(whole);
    return slot*(start+(length-whole)*(slots(whole+1)-start));
  }
  const pitch=(row,octave)=>(octave+1)*12+(ROWS-1-row);
  const MAX_INSTRUMENTS=8,SHARED=['volume','swing'];   // the settings every instrument has in common
  function normalize(raw,definitions,kinds={}){
    let p=clone(raw);
    if(p?.version===1){
      let grid=p.pattern;
      if(Array.isArray(grid)&&grid.length===12)grid=[Array(COLS).fill(false),...grid];
      p={version:2,patterns:[{id:'legacy',name:'My first pattern',grid,octave:p.octave}],selectedId:'legacy',song:['legacy'],mode:'pattern',loop:true,bpm:p.bpm,wave:p.wave,settings:p.settings};
    }
    if(p?.version===2){p.version=4;p.sourceMode=p.mode==='song'?'song':'pattern';p.lab=Lab.defaults();}
    if(p?.version===3){p.version=4;p.lab=Lab.upgrade(p.lab);}
    const fail=()=>{throw new Error('This is not a valid Black Galaxy Ghost Machine project.');};
    if(!p||![4,5,6,7].includes(p.version)||!Array.isArray(p.patterns)||!p.patterns.length||p.patterns.length>MAX_PATTERNS)fail();
    const ids=new Set();
    for(const pattern of p.patterns){
      if(!pattern||typeof pattern.id!=='string'||!pattern.id||pattern.id.length>100||ids.has(pattern.id)||typeof pattern.name!=='string'||!pattern.name.trim()||pattern.name.length>40||!validGrid(pattern.grid,p.version)||!Number.isInteger(pattern.octave)||pattern.octave<(p.version>=6?LOW:2)||pattern.octave>HIGH)fail();
      if(p.version<6){
        pattern.grid=fromWindow(pattern.grid,pattern.octave);pattern.bars=1;pattern.page=0;
      }
      if(!Number.isInteger(pattern.bars)||pattern.bars<1||pattern.bars>PAGES||
         !Number.isInteger(pattern.page)||pattern.page<0||pattern.page>=PAGES)fail();
      if(p.version<7)pattern.hits=emptyHits();
      if(!validHits(pattern.hits))fail();
      if(pattern.loops===undefined)pattern.loops=emptyLoops();   // projects saved before there were loops
      // Projects saved before there were pages hold one page of eight. It becomes page A.
      if(Array.isArray(pattern.loops)&&pattern.loops.length===LOOP_ROWS)pattern.loops=[...pattern.loops,...emptyLoops().slice(LOOP_ROWS)];
      if(!validLoops(pattern.loops))fail();
      ids.add(pattern.id);pattern.name=pattern.name.trim();
    }
    if(!ids.has(p.selectedId)||!Array.isArray(p.song)||!['pattern','song','lab'].includes(p.mode)||!['pattern','song'].includes(p.sourceMode)||typeof p.loop!=='boolean')fail();
    if(!Number.isInteger(p.bpm)||p.bpm<30||p.bpm>300)fail();
    // One instrument's sound: {wave, settings}. The project's own pair is the sound on show when it was saved.
    const checkSound=p=>{
    if(!['sine','triangle','square','sawtooth'].includes(p.wave))fail();
    if(!p.settings||typeof p.settings!=='object'||Array.isArray(p.settings))fail();
    for(const [id,,min,max,,initial,group]of definitions){
      if(p.settings[id]===undefined&&['layer','motion','mix'].includes(group))p.settings[id]=initial;
      if(!Number.isFinite(p.settings[id])||p.settings[id]<min||p.settings[id]>max)fail();
    }
    const shapes=['sine','triangle','square','sawtooth'];
    for(const [id,initial,allowed] of [['waveB','sawtooth',shapes],['lfoShape','sine',shapes],
        ['filterMode','lowpass',['lowpass','bandpass','highpass']]]){
      if(p.settings[id]===undefined)p.settings[id]=initial;
      if(!allowed.includes(p.settings[id]))fail();
    }
    if(p.settings.interval!==undefined&&!Number.isInteger(p.settings.interval))fail();
    };
    checkSound(p);
    // THE INSTRUMENTS. Projects saved before there were several get one, holding their old sound.
    if(p.instruments===undefined)p.instruments=[{id:'synth-1',type:'studio',name:'Synth 1',finish:0,wave:p.wave,settings:clone(p.settings)}];
    if(!Array.isArray(p.instruments)||!p.instruments.length||p.instruments.length>MAX_INSTRUMENTS)fail();
    const plugs=new Set();
    for(const i of p.instruments){
      if(!i||typeof i.id!=='string'||!i.id||i.id.length>100||plugs.has(i.id)||typeof i.name!=='string'||!i.name.trim()||i.name.length>24||!Number.isInteger(i.finish)||i.finish<0||i.finish>99)fail();
      if(i.type!=='studio'&&!Object.hasOwn(kinds,i.type))throw new Error('This project uses an instrument this version does not have.');
      checkSound(i);
      for(const [id,,min,max,step,initial]of kinds[i.type]||[]){
        if(i.settings[id]===undefined)i.settings[id]=initial;
        if(!Number.isFinite(i.settings[id])||i.settings[id]<min||i.settings[id]>max||step===1&&!Number.isInteger(i.settings[id]))fail();
      }plugs.add(i.id);i.name=i.name.trim();
      for(const k of SHARED)i.settings[k]=p.settings[k];
    }
    for(const pattern of p.patterns)if(!plugs.has(pattern.synth))pattern.synth=p.instruments[0].id;
    p.song=readSong(p.song,p.patterns);if(!p.song)fail();
    for(const row of p.patterns){
      if(row.draft!==true||p.patterns.length>1||p.song.length||count(row.grid)||count(row.hits)||count(row.loops))delete row.draft;
    }
    // Projects saved before the Song / Pattern switch played whatever was on show.
    if(!['pattern','song'].includes(p.screenMode)){if(p.mode!=='lab')p.sourceMode=p.mode;p.screenMode=p.sourceMode;}
    if(p.version<6)p.noteDefaults=makeNote();
    if(!validNote(p.noteDefaults))fail();
    if(p.version<7){
      p.mixer=mixerDefaults();
      if(Array.isArray(p.lab?.connections)&&!p.lab.connections.some(e=>e?.from==='drums'))p.lab.connections.push({from:'drums',to:'output'});
    }
    if(!validMixer(p.mixer))fail();
    if(typeof p.mixer.loopMute!=='boolean')p.mixer.loopMute=false;
    if(!(p.mixer.loopLevel>=0&&p.mixer.loopLevel<=1))p.mixer.loopLevel=.8;
    // What the mixer page adds to each channel. Projects saved before it have everything centered and heard.
    const desk=p.mixer.desk&&typeof p.mixer.desk==='object'?p.mixer.desk:{};p.mixer.desk={};
    for(const id of [...p.instruments.map(i=>'synth:'+i.id),'drums','loops']){
      const d=Object.hasOwn(desk,id)&&desk[id];
      if(d)p.mixer.desk[id]={pan:Number.isFinite(d.pan)?Math.max(-1,Math.min(1,d.pan)):0,mute:d.mute===true,solo:d.solo===true};
    }
    // Loops used to borrow the drums' or the synths' effects. Now they have cables of their own.
    p.lab=Lab.normalize(p.lab,{synths:p.instruments.map(i=>i.id),loops:['source','output'].includes(p.mixer.loopPath)?p.mixer.loopPath:'drums'});delete p.mixer.loopPath;
    p.version=7;
    return p;
  }
  // THE SONG. A list of blocks: {id: which pattern, at: first bar, bars: how long, of: the
  // pattern's own length when the block was last fitted}. Blocks on different rows may overlap.
  const MAX_SONG=2048,MAX_BLOCKS=4096;
  const songLength=song=>song.reduce((n,b)=>Math.max(n,b.at+b.bars),0);
  const songRow=(song,id)=>song.filter(b=>b.id===id).sort((a,b)=>a.at-b.at);
  function readSong(raw,patterns){
    const known=new Map(patterns.map(p=>[p.id,p]));
    if(raw.every(id=>typeof id==='string')){                    // projects saved when a song was one long chain
      if(raw.length>256||raw.some(id=>!known.has(id)))return null;
      let at=0;return raw.map(id=>{const bars=known.get(id).bars,b={id,at,bars,of:bars};at+=bars;return b;});
    }
    if(raw.length>MAX_BLOCKS)return null;
    const whole=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,out=[];
    for(const b of raw){
      if(!b||!known.has(b.id)||!whole(b.at,0,MAX_SONG-1)||!whole(b.bars,1,MAX_SONG)||b.at+b.bars>MAX_SONG||!whole(b.of,1,PAGES))return null;
      const vol=readVol(b.vol);out.push({id:b.id,at:b.at,bars:b.bars,of:b.of,...(vol&&{vol})});
    }
    for(const id of known.keys()){const row=songRow(out,id);for(let i=1;i<row.length;i++)if(row[i].at<row[i-1].at+row[i-1].bars)return null;}
    return out;
  }
  // A block's volume line: [[step, level], ...] from the block's first step, or none for normal volume all through.
  // A line that says nothing is left out, and a damaged one is dropped rather than refusing the whole project.
  const VOL_MAX=1.5,VOL_GAP=.25,VOL_POINTS=256;
  function readVol(raw){
    if(!Array.isArray(raw)||!raw.length||raw.length>VOL_POINTS)return undefined;
    const ok=raw.every((p,i)=>Array.isArray(p)&&Number.isFinite(p[0])&&p[0]>=0&&p[0]<=MAX_SONG*COLS&&Number.isFinite(p[1])&&p[1]>=0&&p[1]<=VOL_MAX&&(!i||p[0]>raw[i-1][0]));
    if(!ok||raw.length<3&&raw.every(p=>p[1]===1))return undefined;
    return raw.map(p=>[p[0],p[1]]);
  }
  function volAt(vol,x){
    if(!vol)return 1;if(x<=vol[0][0])return vol[0][1];
    for(let i=1;i<vol.length;i++)if(x<=vol[i][0]){const [a,v]=vol[i-1],[b,w]=vol[i];return v+(w-v)*(x-a)/(b-a);}
    return vol.at(-1)[1];
  }
  // The line as it shows for a block this many steps long: always with a point at each end. Points past the end
  // stay in the block until the line is next edited, so shortening a block and lengthening it again loses nothing.
  const volLine=(vol,length)=>[[0,volAt(vol,0)],...(vol||[]).filter(p=>p[0]>0&&p[0]<length).map(p=>[...p]),[length,volAt(vol,length)]];
  // Bars free from here to the next block on the same row. 0 means the bar is taken.
  function roomAt(song,id,at,skip){
    let room=MAX_SONG-at;if(at<0)return 0;
    for(const b of song){if(b.id!==id||b===skip)continue;if(at>=b.at&&at<b.at+b.bars)return 0;if(b.at>at)room=Math.min(room,b.at-at);}
    return room;
  }
  // When a pattern grows or shrinks, a run of its whole blocks keeps its place in the song
  // and is laid out again at the new length. Blocks you cut or stretched stay as they are.
  function fitSong(song,patterns){
    if(song.every(b=>patterns.find(p=>p.id===b.id)?.bars===b.of))return song;
    const out=[];
    for(const p of patterns){
      const row=songRow(song,p.id);
      for(let i=0;i<row.length;i++){
        const b=row[i];
        if(b.of===p.bars||b.bars!==b.of||b.vol){out.push({...b,of:p.bars});continue;}
        let end=b.at+b.bars;
        while(row[i+1]&&row[i+1].at===end&&row[i+1].bars===b.of&&row[i+1].of===b.of&&!row[i+1].vol){i++;end+=b.of;}
        const wall=row[i+1]?.at??MAX_SONG;
        for(let at=b.at;at<end;at+=p.bars)out.push({id:p.id,at,bars:Math.min(p.bars,wall-at),of:p.bars});
      }
    }
    return out;
  }
  // Everything that starts on one step of the song. Two patterns striking the same note on the
  // same instrument, or the same drum, make one strike, the stronger of the two. A pattern with a volume line
  // anywhere in the song has its own copy of the instrument, so its notes stay apart and carry its id in ride.
  function songStep(song,patterns,bar,step){
    const notes=new Map(),hits=new Map(),rides=new Map(),loud=new Map(),pos=bar*COLS+step,ridden=new Set(song.filter(b=>b.vol).map(b=>b.id));
    for(const b of song){
      if(bar<b.at||bar>=b.at+b.bars)continue;
      const p=patterns.find(p=>p.id===b.id);if(!p)continue;
      const span=p.bars*COLS,local=(pos-b.at*COLS)%span,left=Math.min(span-local,(b.at+b.bars)*COLS-pos),ride=ridden.has(p.id)?p.id:undefined;
      p.grid.forEach((row,r)=>{const key=row[local];if(!key)return;const run=p.arp?.on===true,slot=p.synth+'\n'+r+(run?'\nrun':'')+(ride===undefined?'':'\n'+ride),old=notes.get(slot);
        notes.set(slot,{r,run,...(ride!==undefined&&{ride}),synth:p.synth,length:Math.max(old?.length||0,Math.min(key.length,left)),velocity:Math.max(old?.velocity||0,key.velocity)});});
      p.hits.forEach((row,r)=>{const heard=(row[local]||0)*volAt(b.vol,pos-b.at*COLS);if(!row[local]||hits.has(r)&&heard<=loud.get(r))return;hits.set(r,row[local]);loud.set(r,heard);if(ride===undefined)rides.delete(r);else rides.set(r,ride);});
    }
    return {notes,hits,rides};
  }
  function advance(step,bar,mode,songLength,loop,steps=COLS){
    if(step<steps-1)return {step:step+1,bar,done:false};
    if(mode==='pattern')return {step:0,bar:0,done:false};
    if(bar+1<songLength)return {step:0,bar:bar+1,done:false};
    return {step:0,bar:0,done:!loop};
  }
  const api={LOOPS,LOOP_ROWS,LOOP_PAGES,LOOP_BEATS,emptyLoops,loopBeatOn,setLoopBeat,loopFull,loopRuns,songLoops,MAX_INSTRUMENTS,SHARED,drumNames,emptyHits,mixerDefaults,validMixer,validHits,ROWS,COLS,MAX_PATTERNS,MAX_BARS,LOW,HIGH,HEIGHT,PAGES,STEPS,topRow,fromWindow,place,eachNote,span,count,barMap,copySynthBar,planSynthPaste,copyDrumBar,pasteDrumBar,emptyGrid,clone,validGrid,makeNote,ownerAt,limitAt,gate,pitch,normalize,MAX_SONG,MAX_BLOCKS,songLength,songRow,readSong,roomAt,fitSong,songStep,advance,VOL_MAX,VOL_GAP,VOL_POINTS,readVol,volAt,volLine};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GhostMachineModel=api;
})(typeof window==='undefined'?globalThis:window);
