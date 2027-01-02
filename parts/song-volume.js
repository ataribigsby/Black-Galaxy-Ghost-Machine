'use strict';
// SONG VOLUME: a volume line for each block in the Song. First how the sound follows it, then the window that draws it.
// A line lives in block.vol as [[step, level], …], counted from the block's first step. Level 1 is the normal volume.
// The rules for reading a line are readVol, volLine and volAt in project-format.js.

// THE SOUND. A pattern with a line anywhere in the song is "ridden": it gets a fader of its own, one steady signal
// that its drum hits and its own copy of its instrument are turned up and down by. Its own copy, because two patterns
// may share an instrument while only one of them fades. Loops are shared by every pattern, so each loop row has a
// fader instead, and where two patterns play the same loop at once, the louder line wins.
const songFaders=new Map(),loopRides=[];
const riddenIds=()=>sourceMode==='song'?new Set(song.filter(b=>b.vol).map(b=>b.id)):new Set();
const twinKey=(synth,id)=>synth+'\n'+id;
// The instrument whose screen should show: the open pattern's own copy while the song plays it.
const shownRig=id=>playing&&rigs.get(twinKey(id,selectedId))||rigs.get(id);
function songFader(id){
  let f=songFaders.get(id);
  if(!f){const source=ctx.createConstantSource();source.start();f={source,param:source.offset,last:null};songFaders.set(id,f);}
  return f;
}
// A gain that follows a pattern's fader. Its own value is 0, because the fader is added to it.
function riddenGain(id){const g=ctx.createGain();g.gain.value=0;songFader(id).source.connect(g.gain);return g;}
const rideLevel=id=>id===undefined?1:songFaders.get(id)?.last??1;
// Follow a line through one step of the clock. A sudden change is eased over a moment too short to hear, so it can't click.
function rideLine(f,time,duration,level,corners){
  const from=level(0);
  if(f.last===null)f.param.setValueAtTime(from,time);
  else if(Math.abs(from-f.last)>1e-4){f.param.setValueAtTime(f.last,time);f.param.linearRampToValueAtTime(from,time+(from>f.last?.0015:.005));}
  else f.param.setValueAtTime(from,time);
  let to=from;
  for(const x of [...corners.filter(x=>x>0&&x<1).sort((a,b)=>a-b),1]){
    const next=level(x);if(next!==to||x<1)f.param.linearRampToValueAtTime(next,time+Math.max(.006,x*duration));to=next;
  }
  f.last=to;
}
// Called by the clock before it plays each step of a song.
function rideSong(bar,s,time,duration){
  const ridden=riddenIds();if(!ridden.size&&!loopRides.some(f=>f.last!==null))return;
  const now=song.filter(b=>bar>=b.at&&bar<b.at+b.bars),spot=b=>(bar-b.at)*COLS+s;
  const read=b=>x=>M.volAt(b.vol,spot(b)+x),corners=b=>(b.vol||[]).map(p=>p[0]-spot(b));
  for(const b of now)if(ridden.has(b.id))rideLine(songFader(b.id),time,duration,read(b),corners(b));
  for(let r=0;r<M.LOOPS;r++){
    const on=now.filter(b=>{const p=patterns.find(p=>p.id===b.id);return p&&M.loopBeatOn(p.loops[r],(bar-b.at)%p.bars*4+Math.floor(s/4));});if(!on.length)continue;
    const loud=on.every(b=>b.vol)?x=>Math.max(...on.map(b=>read(b)(x))):x=>Math.max(1,...on.map(b=>read(b)(x)));
    rideLine(loopRides[r],time,duration,loud,on.flatMap(corners));
  }
}
function endRides(){
  if(!ctx)return;const t=ctx.currentTime;
  for(const f of songFaders.values()){f.param.cancelScheduledValues(t);f.last=null;}
  // A loop heard on its own, or in a pattern, plays at its normal level.
  for(const f of loopRides)if(f.last!==null){f.param.cancelScheduledValues(t);f.param.setTargetAtTime(1,t+.03,.003);f.last=null;}
}

// THE WINDOW. Opens from the pulse key in the corner of a block.
const SongVolume=(()=>{
  const NS='http://www.w3.org/2000/svg',MAX=M.VOL_MAX,GAP=M.VOL_GAP;
  const pulse='<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M1 9h4.5l2-3.5 2.5 8L13.500 1.500l2.800 10L18 9h5"/></svg>';
  const el=(tag,name,text)=>{const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;if(tag==='button')e.type='button';return e;};
  const root=el('div');root.id='volumeWindow';root.hidden=true;
  root.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="volumeTitle">
    <header><div><h2 id="volumeTitle"></h2><p></p></div><button type="button" class="vol-play"></button><button type="button" class="vol-flat">Reset to 100%</button><button type="button" class="vol-close">Done</button></header>
    <div class="vol-body"><div class="vol-scale" aria-hidden="true"></div><div class="vol-bars" aria-hidden="true"></div>
      <div class="vol-stage"><div class="vol-ink"></div><svg preserveAspectRatio="none" aria-hidden="true"><path class="over"/><path class="line"/><path class="hot"/></svg><i class="vol-head" hidden></i><div class="vol-points"></div><output hidden></output></div></div>
    <p class="vol-hint">Click to add a point. Drag a point anywhere, or drag the line between two points up and down. Double-click a point to remove it.</p></section>`;
  document.body.append(root);
  const q=s=>root.querySelector(s),stage=q('.vol-stage'),points=q('.vol-points'),tag=q('output'),card=q('section');
  let open=null,g=null,tapped={i:-1,t:0},origin=null;
  for(const v of [1.5,1,.5,0]){const s=el('span','',Math.round(v*100)+'%');s.style.top=(1-v/MAX)*100+'%';q('.vol-scale').append(s);}
  const block=()=>open&&song.find(b=>b.id===open.id&&b.at===open.at);
  const length=b=>b.bars*COLS,percent=v=>Math.round(v*100)+'%';
  const line=b=>M.volLine(b.vol,length(b)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const place=at=>'bar '+(open.at+Math.floor(at/COLS)+1)+', beat '+(Math.floor(at%COLS/4)+1);
  const trace=(pts)=>'M'+pts.map(([x,v])=>x+' '+(MAX-v)).join('L');
  const over=(pts,len)=>trace(pts)+`L${len} 0L0 0Z`;

  // On the song itself: the key in the corner, and the line in small once there is one.
  function dress(node,b,name){
    if(b.vol){
      const svg=document.createElementNS(NS,'svg'),len=length(b),pts=line(b);svg.setAttribute('viewBox',`0 0 ${len} ${MAX}`);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','arr-line');
      for(const [k,d] of [['over',over(pts,len)],['line',trace(pts)]]){const p=document.createElementNS(NS,'path');p.setAttribute('class',k);p.setAttribute('d',d);svg.append(p);}
      node.append(svg);
    }
    const key=el('button','arr-vol'+(b.vol?' on':''));key.innerHTML=pulse;key.tabIndex=-1;
    key.title='Volume line';key.setAttribute('aria-label','Volume line for '+name+' at bar '+(b.at+1));key.setAttribute('aria-haspopup','dialog');node.append(key);
  }
  function change(b){                                       // before the first change of each gesture
    if(!g||!g.changed){remember();if(g)g.changed=true;}
    return block()||b;
  }
  function save(){
    const row=[...$('arrRows').children].find(r=>r.dataset.id===open.id);if(row)paintLane(row);
    if(playing)syncRigs();
    persist();draw();
  }
  function draw(){
    const b=block();if(!b)return;
    const len=length(b),pts=line(b),svg=q('svg');svg.setAttribute('viewBox',`0 0 ${len} ${MAX}`);
    q('.over').setAttribute('d',over(pts,len));q('.line').setAttribute('d',trace(pts));
    q('.vol-flat').disabled=!b.vol;
    while(points.children.length>pts.length)points.lastChild.remove();
    while(points.children.length<pts.length)points.append(el('button','vol-point'));
    pts.forEach(([at,v],i)=>{const p=points.children[i],end=!i||i===pts.length-1;p.style.left=at/len*100+'%';p.style.top=(1-v/MAX)*100+'%';p.classList.toggle('end',end);
      p.setAttribute('aria-label','Volume '+percent(v)+' at '+(i===pts.length-1?'the end':place(at))+'. Arrow keys move it'+(end?'.':', Delete removes it.'));});
  }
  function show(at,v){tag.hidden=false;tag.textContent=percent(v);const b=block();tag.style.left=clamp(at/length(b)*100,3,97)+'%';tag.style.top=(1-v/MAX)*100+'%';tag.classList.toggle('below',v>MAX*.86);}
  function heat(i){const b=block(),pts=b&&line(b);q('.hot').setAttribute('d',i>=0&&pts?.[i+1]?trace(pts.slice(i,i+2)):'');}
  function where(e){
    const r=stage.getBoundingClientRect(),b=block();
    return {x:clamp((e.clientX-r.left)/r.width,0,1)*length(b),v:clamp(1-(e.clientY-r.top)/r.height,0,1)*MAX,tall:r.height};
  }
  const sectionAt=(pts,x)=>{let i=pts.length-2;while(i>0&&pts[i][0]>x)i--;return i;};
  const tidy=v=>Math.abs(v-1)<.025?1:Math.round(v*100)/100;  // easy to land on exactly 100%

  stage.addEventListener('pointerdown',e=>{
    const b=block();if(!b||e.button!==0||!e.isPrimary||g)return;
    e.preventDefault();
    const node=e.target.closest('.vol-point'),at=where(e),pts=line(b),i=node?[...points.children].indexOf(node):sectionAt(pts,at.x);
    g={pid:e.pointerId,point:!!node,i,pts,at,x:e.clientX,y:e.clientY,changed:false,moved:false};
    if(node)node.focus({preventScroll:true});else{heat(i);stage.classList.add('lift');}
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    const b=block();if(!b)return;
    if(!g){if(e.pointerType==='mouse')heat(e.target.closest('.vol-point')?-1:sectionAt(line(b),where(e).x));return;}
    if(g.pid!==e.pointerId)return;
    if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return;
    g.moved=true;
    const now=where(e),pts=g.pts.map(p=>[...p]),i=g.i,last=pts.length-1;
    if(g.point){
      const v=tidy(clamp(g.pts[i][1]+now.v-g.at.v,0,MAX));let x=pts[i][0];
      if(i&&i<last){const step=e.shiftKey?GAP:1;x=clamp(Math.round((x+now.x-g.at.x)/step)*step,pts[i-1][0]+GAP,pts[i+1][0]-GAP);}
      pts[i]=[x,v];show(x,v);
    }else{
      const [,a]=pts[i],[,c]=pts[i+1];let d=clamp(now.v-g.at.v,-Math.min(a,c),MAX-Math.max(a,c));
      d=tidy(a+d)-a;pts[i][1]=clamp(a+d,0,MAX);pts[i+1][1]=clamp(c+d,0,MAX);show(now.x,M.volAt(pts,now.x));
    }
    change(b).vol=pts;draw();heat(g.point?-1:i);
  });
  function drop(e){
    if(!g||g.pid!==e.pointerId)return;
    const was=g,b=block();tag.hidden=true;stage.classList.remove('lift');heat(-1);
    if(b&&e.type==='pointerup'&&!was.moved){
      if(was.point){
        if(tapped.i===was.i&&e.timeStamp-tapped.t<450){cut(was.i);tapped={i:-1,t:0};}else tapped={i:was.i,t:e.timeStamp};
      }else add(was.at);
    }
    g=null;if(was.changed&&b)save();
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,drop);
  stage.addEventListener('pointerleave',()=>{if(!g)heat(-1);});
  // A click on the line leaves the sound as it was. A click away from it puts the point where you clicked.
  function add({x,v,tall}){
    let b=block();const pts=line(b);if(pts.length>=M.VOL_POINTS){status('That is as many points as one block can hold.');return;}
    x=Math.round(x);const on=M.volAt(pts,x);
    if(pts.some(p=>Math.abs(p[0]-x)<GAP))return;
    v=Math.abs(v-on)/MAX*tall<16?Math.round(on*1000)/1000:tidy(v);
    b=change(b);pts.push([x,v]);pts.sort((a,b)=>a[0]-b[0]);b.vol=pts;tapped={i:-1,t:0};
  }
  function cut(i){let b=block();const pts=line(b);if(!i||i>=pts.length-1)return;b=change(b);pts.splice(i,1);b.vol=M.readVol(pts);}
  points.addEventListener('keydown',e=>{
    const i=[...points.children].indexOf(e.target),d={ArrowUp:[0,.01],ArrowDown:[0,-.01],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(i<0||g||!d&&e.key!=='Delete'&&e.key!=='Backspace')return;
    e.preventDefault();let b=block();const pts=line(b),last=pts.length-1;
    if(d){
      const many=e.shiftKey&&d[1]?10:1;
      const v=Math.round(clamp(pts[i][1]+d[1]*many,0,MAX)*100)/100,x=i&&i<last?clamp(pts[i][0]+d[0],pts[i-1][0]+GAP,pts[i+1][0]-GAP):pts[i][0];
      if(v===pts[i][1]&&x===pts[i][0])return;
      if(!e.repeat)b=change(b);pts[i]=[x,v];b.vol=pts;
    }else{cut(i);points.children[Math.max(0,i-1)].focus();}
    save();
  });
  q('.vol-flat').onclick=()=>{const b=change(block());delete b.vol;save();points.firstChild.focus({preventScroll:true});};
  q('.vol-close').onclick=()=>close();
  q('.vol-play').onclick=()=>{
    if(playing||starting){$('play').click();return;}
    songCue=open.at;markCue();$('play').click();
  };
  root.addEventListener('pointerdown',e=>{if(e.target===root)close();});
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.key==='Tab'){
      const all=[...root.querySelectorAll('button:enabled')],end=e.shiftKey?all[0]:all.at(-1);
      if(document.activeElement===end){e.preventDefault();(e.shiftKey?all.at(-1):all[0]).focus();}
    }
  });
  function playKey(){const on=playing||starting;q('.vol-play').textContent=on?'Stop':'Play from here';q('.vol-play').classList.toggle('on',on);}
  // Bars across the top, thinned out when the block is long.
  function rule(b){
    const p=patterns.find(p=>p.id===b.id),row=[...$('arrRows').children].find(r=>r.dataset.id===b.id),room=stage.clientWidth/b.bars;
    let skip=1;while(room*skip<34)skip*=2;
    q('.vol-bars').replaceChildren(...Array.from({length:Math.ceil(b.bars/skip)},(_,i)=>{const s=el('span','',b.at+i*skip+1);s.style.left=i*skip/b.bars*100+'%';return s;}));
    for(const k of ['--tone','--ink'])card.style.setProperty(k,row.style.getPropertyValue(k));
    card.style.setProperty('--tile',p.bars/b.bars*100+'%');card.style.setProperty('--bar',100*skip/b.bars+'%');card.style.setProperty('--beat',room>=88?25/b.bars+'%':'100%');
    $('volumeTitle').textContent=p.name;q('header p').textContent=(b.bars>1?'Bars '+(b.at+1)+' to '+(b.at+b.bars):'Bar '+(b.at+1))+' · Volume';
  }
  function show_(id,at){
    const b=song.find(b=>b.id===id&&b.at===at);if(!b||arrDrag)return;
    open={id,at};origin=$('arrRows').querySelector(`[data-id="${CSS.escape(id)}"] .arr-block[data-at="${at}"]`);
    const from=origin?.getBoundingClientRect();
    root.hidden=false;rule(b);draw();playKey();q('.vol-head').hidden=true;
    if(from&&!reduced.matches){
      const to=card.getBoundingClientRect();
      card.animate([{transform:`translate(${from.x+from.width/2-to.x-to.width/2}px,${from.y+from.height/2-to.y-to.height/2}px) scale(${from.width/to.width},${from.height/to.height})`,opacity:.5},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.3,1)'});
      root.animate([{backgroundColor:'#0000'},{}],{duration:260});
    }
    points.firstChild.focus({preventScroll:true});
  }
  function close(){
    if(!open)return;
    const {id}=open,b=block(),pending=g?.changed;g=null;tag.hidden=true;stage.classList.remove('lift');if(b&&pending)save();
    open=null;root.hidden=true;
    [...$('arrRows').children].find(r=>r.dataset.id===id)?.lastElementChild.focus({preventScroll:true});
  }
  // The song was drawn again: after Undo, a new length, another project. Stay on the same block, or leave.
  function sync(){if(!open||g)return;const b=block();if(b){rule(b);draw();}else close();}
  function head(bar,s){
    if(!open)return;const b=block(),mark=q('.vol-head'),x=(bar-b?.at)*COLS+s;
    mark.hidden=!(x>=0&&x<length(b));if(!mark.hidden)mark.style.left=x/length(b)*100+'%';playKey();
  }
  function rest(){if(!open)return;q('.vol-head').hidden=true;playKey();}
  addEventListener('resize',sync);
  $('arrRows').addEventListener('click',e=>{const key=e.target.closest('.arr-vol');if(key)show_(key.closest('.arr-row').dataset.id,+key.parentElement.dataset.at);});
  return {dress,open:show_,close,sync,head,rest};
})();
