'use strict';
// THE SAMPLE CRATE: looks through a folder of sounds on this computer, plays any of them, then loads
// the one you like into Loops, Drums or the Tape Deck. The page reads the files where they are:
// nothing is uploaded or moved. Chrome and Edge can remember the folder (showDirectoryPicker, kept
// in the browser's database as 'crate'). Safari and Firefox cannot, so there it is picked again after
// each reload. A preview goes straight to the speakers, past the effects and the Mixer.
const Crate=(()=>{
  const box=$('crate'),list=$('crateList'),sheet=$('crateSheet'),sound=/\.(wav|wave|aif|aiff|aifc|mp3|m4a|aac|flac|ogg|opus|caf)$/i;
  const ROW=46,MOST=30000,BIGGEST=60000000,order=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'}).compare;
  const remembers=typeof window.showDirectoryPicker==='function';
  let files=[],shown=[],shelf='',folder='',handle=null,scanning=0,looked=false,chosen=null,opened=null,token=0,voice=null,loading=false,ticking=false;
  const tidy=name=>name.replace(/\.[a-z0-9]{2,5}$/i,''),clock=s=>s<10?s.toFixed(1)+' sec':Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const say=text=>{$('crateSay').textContent=text;};

  // THE FOLDER
  function entry(name,dir,get){
    const n=+(name.match(/(\d{2,3}(?:\.\d+)?)[\s_-]*bpm/i)||name.match(/bpm[\s_-]*(\d{2,3}(?:\.\d+)?)/i)||[])[1];
    return {name,dir,get,find:(dir+'/'+name).toLowerCase(),tempo:n>=40&&n<=240?n:0};
  }
  const sorted=found=>found.sort((x,y)=>order(x.dir,y.dir)||order(x.name,y.name));
  function fill(found,name){files=sorted(found);folder=name;shelves();sift();}
  async function scan(from){
    const run=++scanning,found=[],waiting=[[from,'']];let drawn=performance.now(),blocked=0;
    hush();chosen=opened=null;shelf='';handle=from;$('crateFind').value='';fill([],from.name);face();showChosen();
    while(waiting.length&&found.length<MOST){
      const [dir,path]=waiting.shift();
      try{
        for await(const [name,item] of dir.entries()){
          if(run!==scanning)return;
          if(name[0]==='.')continue;
          if(item.kind==='directory')waiting.push([item,path?path+'/'+name:name]);
          else if(sound.test(name)){found.push(entry(name,path,()=>item.getFile()));if(found.length>=MOST)break;}
          if(performance.now()-drawn>400){fill(found.slice(),from.name);say('Looking through '+from.name+'. '+found.length.toLocaleString()+' sounds so far.');drawn=performance.now();}
        }
      }catch{blocked++;}
    }
    if(run!==scanning)return;
    scanning=0;fill(found,from.name);face();tell(blocked);
  }
  function tell(blocked=0){
    say(!files.length?(blocked?'The folder could not be opened. Choose it again.':'No sound files in this folder. Try another one.'):
      files.length.toLocaleString()+' sounds. Click one to hear it.'+(files.length>=MOST?' Only the first '+MOST.toLocaleString()+' are shown.':'')+(blocked?' '+blocked+' folder'+(blocked>1?'s':'')+' could not be opened.':''));
  }
  async function choose(){
    if(!remembers){$('crateFolder').value='';$('crateFolder').click();return;}
    try{
      const picked=await window.showDirectoryPicker({id:'ghost-crate',startIn:'documents',mode:'read'});
      tapeStore(picked,'crate').catch(()=>{});await scan(picked);
    }catch(e){if(e.name!=='AbortError')say('That folder could not be opened. '+e.message);}
  }
  $('crateFolder').onchange=()=>{                           // Safari and Firefox hand over the whole list at once
    const all=[...$('crateFolder').files];if(!all.length)return;
    ++scanning;scanning=0;hush();chosen=opened=null;shelf='';$('crateFind').value='';
    const found=[];
    for(const f of all){
      const path=(f.webkitRelativePath||f.name).split('/');
      if(found.length<MOST&&sound.test(f.name)&&!path.some(p=>p[0]==='.'))found.push(entry(f.name,path.slice(1,-1).join('/'),async()=>f));
    }
    fill(found,(all[0].webkitRelativePath||'').split('/')[0]||'Your folder');face();showChosen();tell();
  };
  async function again(){                                   // the folder from last time, if this browser kept it
    if(looked)return;looked=true;if(!remembers)return;
    try{
      const kept=await tapeStore(undefined,'crate');if(!kept?.queryPermission||files.length||scanning)return;
      handle=kept;folder=kept.name;
      if(await kept.queryPermission({mode:'read'})==='granted')await scan(kept);else face();
    }catch{}
  }
  $('crateAgain').onclick=async()=>{
    try{if(await handle.requestPermission({mode:'read'})==='granted')await scan(handle);else say('The browser was not allowed to open it. Try again, or choose another folder.');}
    catch{say('That folder has moved. Choose it again.');handle=null;face();}
  };
  function face(){
    const empty=!files.length&&!scanning;
    $('crateWelcome').hidden=!empty;$('crateShelves').hidden=$('crateMain').hidden=$('crateFoot').hidden=empty;
    $('crateName').textContent=files.length||scanning?folder:'';$('crateChange').hidden=empty;
    const back=empty&&handle&&remembers;$('crateAgain').hidden=!back;if(back)$('crateAgain').textContent='Open “'+handle.name+'” again';
    $('crateChoose').classList.toggle('main',!back);$('crateChoose').textContent=back?'Choose another folder':'Choose a folder';
    $('crateMemory').textContent=remembers?'Pick a folder inside Documents, such as Loops. Chrome refuses Documents itself. If it asks, “Allow on every visit” makes it remember.':
      'This browser cannot remember a folder, so you choose it again each time the page is loaded. Chrome remembers it. If the browser says “upload”, it only means letting this page read the files.';
  }

  // SHELVES (the folders inside) AND SEARCH
  function shelves(){
    const count=new Map();
    for(const f of files){const p=f.dir?f.dir.split('/'):[];for(let i=1;i<=p.length;i++){const d=p.slice(0,i).join('/');count.set(d,(count.get(d)||0)+1);}}
    if(shelf&&!count.has(shelf))shelf='';
    const key=(d,label,n,deep)=>{
      const b=document.createElement('button'),t=document.createElement('span'),c=document.createElement('small');
      b.type='button';b.dataset.dir=d;b.style.setProperty('--deep',Math.min(4,deep));b.setAttribute('aria-pressed',String(d===shelf));b.title=d||label;
      t.textContent=label;c.textContent=n.toLocaleString();b.append(t,c);return b;
    };
    $('crateShelves').replaceChildren(key('','Everything',files.length,0),
      ...[...count].sort((x,y)=>{const a=x[0].split('/'),b=y[0].split('/');for(let i=0;i<Math.min(a.length,b.length);i++){const o=order(a[i],b[i]);if(o)return o;}return a.length-b.length;})
        .map(([d,n])=>key(d,d.split('/').pop(),n,d.split('/').length-1)));
  }
  $('crateShelves').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;shelf=b.dataset.dir;
    for(const k of $('crateShelves').children)k.setAttribute('aria-pressed',String(k===b));
    list.scrollTop=0;sift();
  };
  function sift(){
    const words=$('crateFind').value.toLowerCase().split(/\s+/).filter(Boolean);
    shown=files.filter(f=>(!shelf||f.dir===shelf||f.dir.startsWith(shelf+'/'))&&words.every(w=>f.find.includes(w)));
    sheet.style.height=shown.length*ROW+'px';$('crateNone').hidden=!!shown.length||!!scanning;
    $('crateCount').textContent=shown.length.toLocaleString()+(shown.length===1?' sound':' sounds');draw();
  }
  $('crateFind').oninput=()=>{list.scrollTop=0;sift();};
  // Only the rows in sight exist, so a folder of thousands scrolls as easily as a small one.
  function draw(){
    const first=Math.max(0,Math.floor(list.scrollTop/ROW)-4),last=Math.min(shown.length,first+Math.ceil((list.clientHeight||600)/ROW)+9),rows=[];
    for(let i=first;i<last;i++){
      const f=shown[i],row=document.createElement('div'),mark=document.createElement('i'),name=document.createElement('b'),dir=document.createElement('span'),beat=document.createElement('em');
      row.className='crateRow';row.id='crateRow'+i;row.dataset.i=i;row.style.top=i*ROW+'px';row.setAttribute('role','option');row.setAttribute('aria-setsize',shown.length);row.setAttribute('aria-posinset',i+1);
      row.setAttribute('aria-selected',String(f===chosen));row.classList.toggle('sounding',f===chosen&&!!voice);
      name.textContent=tidy(f.name);dir.textContent=f.dir.split('/').pop()||'';beat.textContent=f.tempo?f.tempo+' BPM':'';row.title=(f.dir?f.dir+'/':'')+f.name;
      row.append(mark,name,dir,beat);rows.push(row);
    }
    sheet.replaceChildren(...rows);
    const at=shown.indexOf(chosen);if(at>=first&&at<last)list.setAttribute('aria-activedescendant','crateRow'+at);else list.removeAttribute('aria-activedescendant');
  }
  list.onscroll=draw;new ResizeObserver(draw).observe(list);
  list.onclick=e=>{const f=shown[e.target.closest('.crateRow')?.dataset.i];if(f){if(f===chosen&&voice)hush();else hear(f);}};
  function move(by){
    if(!shown.length)return;
    const at=shown.indexOf(chosen),i=at<0?0:Math.max(0,Math.min(shown.length-1,at+by));if(i===at)return;
    if(i*ROW<list.scrollTop)list.scrollTop=i*ROW;else if((i+1)*ROW>list.scrollTop+list.clientHeight)list.scrollTop=(i+1)*ROW-list.clientHeight;
    hear(shown[i]);
  }
  box.addEventListener('keydown',e=>{
    const typing=e.target===$('crateFind'),way={ArrowDown:1,ArrowUp:-1,PageDown:8,PageUp:-8}[e.key];
    if(way&&(typing||e.target===list)){e.preventDefault();list.focus({preventScroll:true});move(way);}
    else if(e.key==='Enter'&&e.target===list){e.preventDefault();if(!e.repeat)load();}
    else if(e.code==='Space'&&!typing&&!e.target.closest('select')){e.preventDefault();if(!e.repeat)toggle();}
  });
  box.addEventListener('keyup',e=>{if(e.code==='Space'&&e.target!==$('crateFind'))e.preventDefault();});

  // LISTENING. The last few sounds stay open, so going back to one is instant.
  const recent=new Map();
  async function open(f){
    if(recent.has(f)){const s=recent.get(f);recent.delete(f);recent.set(f,s);return s;}
    let file;try{file=await f.get();}catch{throw new Error('This file has moved, or the folder was closed. Choose the folder again.');}
    if(file.size>BIGGEST)throw new Error('This file is over 60 MB, too big for the studio.');
    const bytes=new Uint8Array(await file.arrayBuffer()),plain=readAiff(bytes);let s;
    try{s=plain?{name:f.name,bytes,buffer:plain,key:crypto.randomUUID()}:await decodeSlot(f.name,bytes);}
    catch{throw new Error('This browser cannot open '+f.name+'. WAV, AIFF, MP3 and M4A files work best.');}
    const d=s.buffer.duration;s={...s,file,plain:!!plain,fits:new Map()};
    if(d>=.1&&d<=60){const read=readBeats(bytes,f.name,s.buffer);s.loop=read.from!=='length'&&read.beats>1?read:null;}
    recent.set(f,s);while(recent.size>8)recent.delete(recent.keys().next().value);
    return s;
  }
  async function fitted(s){                                 // the same matching that Loops does
    if(!s.fits.has(bpm))s.fits.set(bpm,await buildFit({buffer:s.buffer,a:0,b:s.loop.b,beats:s.loop.beats,fit:'keep',tune:0,reverse:false},bpm));
    return s.fits.get(bpm);
  }
  // Where the song will be at time t, counted in beats.
  function songBeat(t){
    const late=step%2?60/bpm/4*settings.swing:0,bar=sourceMode==='song'?songBar:loopBars;
    return bar*4+step/4+(t-(nextTime-late))*bpm/60;
  }
  function hush(){
    ++token;const v=voice;voice=null;
    if(v){const t=ctx.currentTime;v.gain.gain.cancelScheduledValues(t);v.gain.gain.setTargetAtTime(0,t,.004);try{v.node.stop(t+.04);}catch{}}
    showVoice();
  }
  async function hear(f){
    hush();const run=token;if(f!==chosen){chosen=f;opened=null;say('');}draw();showChosen();
    try{
      await ensureAudio();const s=await open(f);if(run!==token)return;
      opened=s;showChosen();
      const inTime=$('crateMatch').checked&&s.loop&&!isDrum(),buffer=inTime?await fitted(s):s.buffer;if(run!==token||!box.open)return;
      const node=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime+.03;let from=0;
      node.buffer=buffer;node.loop=!!inTime;
      if(inTime&&playing&&!scheduleDone){const n=s.loop.beats;from=((songBeat(t)%n+n)%n)*60/bpm;}
      gain.gain.setValueAtTime(from>.001?0:.8,t);gain.gain.linearRampToValueAtTime(.8,t+.004);
      node.connect(gain).connect(master);node.start(t,from);
      voice={node,gain,t:t-from,length:buffer.duration,span:inTime?s.loop.b:s.buffer.duration,loop:node.loop};
      const mine=voice;node.onended=()=>{node.disconnect();gain.disconnect();if(voice===mine){voice=null;showVoice();}};
      showVoice();
    }catch(e){if(run===token){say(e.message);opened=null;showChosen(e.message);}}
  }
  function toggle(){if(voice)hush();else if(chosen)hear(chosen);else move(1);}
  $('crateHear').onclick=toggle;
  $('crateMatch').onchange=()=>{if(voice)hear(chosen);};
  $('crateSong').onclick=async()=>{
    if(playing){$('play').click();return;}
    if(starting)return;
    await start();if(playing&&voice?.loop)hear(chosen);else if(!playing)say($('status').textContent);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hush();});

  // THE STRIP AT THE BOTTOM
  function showVoice(){
    const on=!!voice;$('crateHear').setAttribute('aria-pressed',String(on));$('crateHear').lastChild.textContent=on?'Stop':'Preview';
    for(const row of sheet.children)row.classList.toggle('sounding',on&&shown[row.dataset.i]===chosen);
    if(on&&!ticking){ticking=true;requestAnimationFrame(tick);}
    $('crateHead').hidden=!on;
  }
  function tick(){
    if(!voice){ticking=false;return;}
    const gone=Math.max(0,ctx.currentTime-voice.t),at=voice.loop?(gone%voice.length)/voice.length:Math.min(1,gone/voice.length);
    $('crateHead').style.left=at*voice.span/opened.buffer.duration*100+'%';requestAnimationFrame(tick);
  }
  function showChosen(wrong){
    const s=opened,f=chosen,g=$('crateWave').getContext('2d'),{width:w,height:h}=$('crateWave');g.clearRect(0,0,w,h);
    $('cratePick').textContent=f?tidy(f.name):'Nothing picked yet';$('cratePick').title=f?.name||'';
    $('crateHear').disabled=!f;
    const long=s&&s.buffer.duration>60,out=place().kind!=='drum'&&(long||s&&s.buffer.duration<.1);$('crateLoad').disabled=!s||out||loading;
    let info=wrong||(f?'Opening…':'Click a sound to hear it. The arrow keys move through the list.');
    if(s){
      const own=s.loop&&s.loop.beats*60/s.loop.b;
      info=clock(s.buffer.duration)+(s.loop?', '+beatText(s.loop.beats)+' at '+(Math.abs(own-Math.round(own))<.06?Math.round(own):own.toFixed(1))+' BPM'+($('crateMatch').checked&&!isDrum()?', played at your '+bpm:''):', no clear beat, so it plays once');
      if(out)info=long?'This one is longer than 60 seconds. Loops and the Tape Deck stop at 60.':'This one is too short for Loops or the Tape Deck. Try it in Drums.';
      const data=s.buffer.getChannelData(0),size=data.length/(w/3),ink=[];let top=.01;
      for(let i=0;i<w/3;i++){let v=0;for(let j=Math.floor(i*size),end=Math.min(data.length,(i+1)*size),hop=Math.max(1,Math.floor(size/60));j<end;j+=hop)v=Math.max(v,Math.abs(data[j]));ink.push(v);top=Math.max(top,v);}
      ink.forEach((v,i)=>{const y=Math.max(1,v/top*h*.44);g.fillStyle=s.loop&&i*3/w*s.buffer.duration>s.loop.b?'#ffc37055':'#ffc370';g.fillRect(i*3,h/2-y,2,y*2);});
    }
    $('crateInfo').textContent=info;
  }

  // LOADING
  const place=()=>{const [kind,n]=$('crateWhere').value.split(':');return {kind,n:+n};},isDrum=()=>place().kind==='drum';
  function places(want){
    const group=(label,options)=>{const g=document.createElement('optgroup');g.label=label;g.append(...options);return g;};
    $('crateWhere').replaceChildren(
      group('Loops',loopKit.map((s,r)=>new Option('Loop '+(r+1)+(s?', in place of '+loopLabel(r):', empty'),'loop:'+r))),
      group('Drums',M.drumNames.map((_,r)=>new Option(displayDrum(r)+(kit[r]?', in place of '+tidy(kit[r].name):', empty'),'drum:'+r))),
      group('Tape Deck',[new Option(reel?'Tape Deck, in place of its tape':'Tape Deck, to stretch it','tape:0')]));
    $('crateWhere').value=want;
  }
  $('crateWhere').onchange=()=>{showChosen();if(voice)hear(chosen);};
  async function load(){
    const s=opened,{kind,n}=place();if(!s||loading||$('crateLoad').disabled)return;
    loading=true;hush();showChosen();let next=$('crateWhere').value;
    try{
      if(kind==='loop'){
        if(loopBusy)throw new Error('Loops is still loading. Try again in a moment.');
        const was=loopKit[n];await takeLoops([s.file],n);if(loopKit[n]===was)throw new Error($('status').textContent);
        const free=loopKit.findIndex(x=>!x);if(free>=0)next='loop:'+free;
        say('Loaded into Loop '+(n+1)+' and matched to '+bpm+' BPM.'+(free>=0?' Next one goes into Loop '+(free+1)+'.':' All 8 loops are full now.'));
      }else if(kind==='drum'){
        let bytes=s.bytes;
        if(s.plain){                                        // Chrome cannot open AIFF by itself, so the kit gets a WAV copy
          const from=s.buffer,two=new AudioBuffer({numberOfChannels:2,length:from.length,sampleRate:from.sampleRate});
          for(let ch=0;ch<2;ch++)two.copyToChannel(from.getChannelData(Math.min(ch,from.numberOfChannels-1)),ch);bytes=waveFile(two);
        }
        await HauntedDrums.load(n,s.name.slice(0,200),bytes);say('Loaded onto '+displayDrum(n)+'.');
      }else{await HauntedTape.take(s.name,s.bytes);say('Loaded onto the Tape Deck. Press Done, then open Tape Deck.');}
    }catch(e){say(e.message);}
    finally{loading=false;places(next);showChosen();}
  }
  $('crateLoad').onclick=load;

  // OPENING AND CLOSING
  function show(want){
    if(capture){status('Finish recording first.');return;}
    stopHearing();places(want);say('');face();showChosen();box.showModal();
    if(files.length){tell();draw();}
    again().then(()=>{if(box.open)(files.length||scanning?list:$('crateAgain').hidden?$('crateChoose'):$('crateAgain')).focus({preventScroll:true});});
  }
  box.addEventListener('close',hush);$('crateDone').onclick=()=>box.close();
  $('crateChoose').onclick=$('crateChange').onclick=choose;
  $('loopBrowse').onclick=()=>show('loop:'+activeLoop);$('drumBrowse').onclick=()=>show('drum:'+activeDrum);$('tapeBrowse').onclick=()=>show('tape:0');
  function songKey(){const label=playing?'Stop my song':'Play my song with it',b=$('crateSong');if(b.lastChild.textContent!==label){b.lastChild.textContent=label;b.setAttribute('aria-pressed',String(playing));}}
  setInterval(()=>{if(box.open)songKey();},150);
  return {show};
})();
