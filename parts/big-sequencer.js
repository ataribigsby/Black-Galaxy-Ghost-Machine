'use strict';
// THE BIG SEQUENCER, for a second monitor: every bar and octave of the open pattern on one glass, with velocity,
// drums and loops lined up underneath. It draws the same notes as note-grid.js and edits them by the same rules.
SecondScreens.views.keys={title:'Big Sequencer',build(face,win){
  const doc=win.document,q=s=>face.querySelector(s),KEYS=118;
  face.className='second-face big-seq';
  face.innerHTML='<div class="bs-tools"><select class="bs-pattern" aria-label="Choose a pattern"></select><label>Loop<select class="bs-bars" aria-label="Pattern loop length"></select></label>'+
    '<button type="button" class="bs-lasso" aria-pressed="false" title="Draw a box around notes to change them together">Lasso</button>'+
    '<div class="bs-group" hidden><b></b><button type="button" data-by="12" title="Up an octave">Octave +</button><button type="button" data-by="-12" title="Down an octave">Octave −</button><button type="button" data-by="0">Delete</button></div>'+
    '<span class="bs-gap"></span><div class="bs-show" role="group" aria-label="Show"><button type="button" data-lane="vel">Velocity</button><button type="button" data-lane="drums">Drums</button><button type="button" data-lane="loops">Loops</button></div>'+
    '<button type="button" class="bs-follow" title="Slide along with the music when the pattern is wider than the screen">Follow</button>'+
    '<label class="bs-size">Wide<input type="range" class="bs-wide" min="0" max="1" step=".001"></label><label class="bs-size">Tall<input type="range" class="bs-tall" min="7" max="38" step=".5"></label>'+
    '<button type="button" class="bs-fit" title="Fit the whole loop across the screen">Fit loop</button><button type="button" class="bs-all" title="Show all 8 bars and every octave">Show all</button></div>'+
    '<div class="bs-glass">'+['ruler','notes','vel','drums','loops'].map(n=>'<div class="bs-row" data-row="'+n+'"><canvas class="side"></canvas><canvas class="pane"></canvas></div>').join('')+
    '<div class="bs-down" tabindex="-1"><i></i></div><div class="bs-across" tabindex="-1"><i></i></div><div class="bs-head" hidden></div></div><p class="bs-hint"></p>';
  const across=q('.bs-across'),down=q('.bs-down'),head=q('.bs-head'),rows={};
  for(const el of face.querySelectorAll('.bs-row')){const [side,pane]=el.children;rows[el.dataset.row]={el,side,pane,w:0,h:0};}
  rows.notes.pane.setAttribute('role','img');
  // What the browser remembers of this view.
  const keep={lanes:{vel:true,drums:true,loops:true},follow:true,sw:0,rh:17};
  try{Object.assign(keep,JSON.parse(localStorage.getItem('big-sequencer')));}catch{}
  const store=()=>{try{localStorage.setItem('big-sequencer',JSON.stringify(keep));}catch{}};
  let sw=20,rh=keep.rh,lasso=false,g=null,picked={grid:null,at:new Set()},drawnStep=-2,centered=false,held=null,seenTall=0;
  const p=()=>currentPattern(),W=()=>rows.notes.w,sx=()=>across.scrollLeft,sy=()=>down.scrollTop;
  // Every loop that is loaded or lit, from all pages. When there are more than fit, the wheel moves through them.
  let loopTop=0;const allLoops=()=>loopKit.map((s,r)=>s||Object.keys(p().loops[r]).length?r:-1).filter(r=>r>=0),loopRoom=()=>Math.max(8,Math.floor(win.innerHeight*.24/26));
  const loopsShown=()=>{const all=allLoops(),room=loopRoom();loopTop=Math.max(0,Math.min(all.length-room,loopTop));return all.slice(loopTop,loopTop+room);};
  const laneTall=()=>({vel:keep.lanes.vel?84:0,drums:keep.lanes.drums?M.drumNames.length*drumTall():0,loops:keep.lanes.loops?loopsShown().length*26:0});
  const drumTall=()=>Math.max(14,Math.min(24,Math.floor(win.innerHeight*.3/M.drumNames.length)));

  // THE SELECTION: notes as 'row,step', kept apart from the small grid's lasso.
  const has=(r,c)=>picked.grid===pattern&&picked.at.has(r+','+c);
  const group=()=>picked.grid!==pattern?[]:[...picked.at].map(s=>s.split(',').map(Number)).filter(([r,c])=>pattern[r][c]).map(([r,c])=>({r,c}));
  function pick(notes){picked={grid:pattern,at:new Set(notes.map(n=>n.r+','+n.c))};SecondScreens.changed();}
  const refresh=()=>{redrawNotes();SecondScreens.changed();};
  function done(){redrawNotes();persist();if(sourceMode==='song')renderSong();}
  async function hear(r,c){
    const key=pattern[r]?.[c];if(!key||playing||starting)return;
    hushPreview();const token=previewToken;
    try{await ensureAudio();if(token!==previewToken||playing||starting)return;previewVoice=note(r,ctx.currentTime+.01,M.gate(key.length,c,bpm,settings.swing),M.HIGH,key.velocity);}catch(e){status(e.message);}
  }
  // Slide a group of notes, always from how things stood when the drag began.
  function slide(a,dr,dc){
    a.base||=M.clone(pattern);a.bars??=p().bars;a.dr??=0;a.dc??=0;
    const rs=a.notes.map(n=>n.r),cs=a.notes.map(n=>n.c);
    dr=Math.max(-Math.min(...rs),Math.min(M.HEIGHT-1-Math.max(...rs),dr));dc=Math.max(-Math.min(...cs),Math.min(M.STEPS-1-Math.max(...cs),dc));
    if(dr===a.dr&&dc===a.dc)return false;
    const pitch=dr!==a.dr;beginEdit(a);a.dr=dr;a.dc=dc;putRows(shiftNotes(a.base,a.notes,dr,dc));
    const moved=a.notes.map(n=>({r:n.r+dr,c:n.c+dc}));
    p().bars=a.bars;for(const n of moved)extendFor(n.c,pattern[n.r][n.c]);
    pick(moved);refresh();
    if(pitch&&a.lead)hear(a.lead.r+dr,a.lead.c+dc);
    return true;
  }
  function erase(notes){
    if(!notes.length)return;
    remember();hushPreview();for(const {r,c} of notes)delete pattern[r][c];pick([]);done();
  }
  function shift(dr,dc){const notes=group();if(!notes.length)return;const lead=notes.reduce((a,b)=>b.c<a.c?b:a);if(slide({notes,lead},dr,dc))done();else status('Those notes are already at the edge.');}

  // SIZES
  function measure(){
    const tall=laneTall();
    for(const n of ['vel','drums','loops']){rows[n].el.hidden=!tall[n];rows[n].el.style.height=tall[n]+'px';}
    const dpr=win.devicePixelRatio||1;
    for(const row of Object.values(rows)){
      if(row.el.hidden)continue;
      row.w=row.pane.clientWidth;row.h=row.pane.clientHeight;
      for(const c of [row.side,row.pane]){const w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;}
    }
    const n=rows.notes;if(!n.w)return false;
    const least=n.w/M.STEPS,most=Math.max(least*1.01,n.w/COLS);
    if(!keep.sw)sw=n.w/(COLS*Math.max(4,p().bars));else sw=keep.sw;
    sw=Math.max(least,Math.min(most,sw));rh=Math.max(n.h/M.HEIGHT,keep.rh);
    q('.bs-wide').value=Math.log(sw/least)/Math.log(most/least);q('.bs-tall').value=rh;
    across.firstChild.style.width=M.STEPS*sw+'px';down.firstChild.style.height=M.HEIGHT*rh+'px';
    down.style.top=n.el.offsetTop+'px';down.style.height=n.h+'px';
    // When the window changes height, the same notes stay in the middle.
    if(centered&&seenTall&&seenTall!==n.h)down.scrollTop+=(seenTall-n.h)/2;seenTall=n.h;
    if(!centered){centered=true;let sum=0,k=0;M.eachNote(pattern,(_,r)=>{sum+=r;k++;});down.scrollTop=((k?sum/k:rowStart()+ROWS/2)+.5)*rh-n.h/2;}
    return true;
  }
  function zoom(next,at=W()/2){const s=(sx()+at)/sw;keep.sw=next;store();measure();across.scrollLeft=s*sw-at;SecondScreens.changed();}
  function stretch(next,at=rows.notes.h/2){const r=(sy()+at)/rh;keep.rh=next;store();measure();down.scrollTop=r*rh-at;SecondScreens.changed();}

  // DRAWING
  const glass=(c)=>{const g=c.getContext('2d'),d=win.devicePixelRatio||1;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,c.clientWidth,c.clientHeight);g.textBaseline='middle';return g;};
  const letters=(g,size,weight=600)=>{g.font=weight+' '+size+'px "Helvetica Neue",Arial,sans-serif';};
  function columns(g,w,h,first,last,x){
    const end=M.span(p());
    for(let b=Math.floor(first/4);b*4<last;b++)if(b%2){g.fillStyle='#ffffff08';g.fillRect(x(b*4),0,sw*4,h);}
    for(let c=first;c<=last;c++){
      if(c%4&&sw<9)continue;
      g.fillStyle=c%COLS===0?'#a9d9c98c':c%4===0?'#8fc7b83d':'#8fc7b81a';g.fillRect(Math.round(x(c)),0,c%COLS===0?1.5:1,h);
    }
    if(x(end)<w){g.fillStyle='#060908a6';g.fillRect(x(end),0,w-x(end),h);}
  }
  function drawAll(step){
    const x=c=>c*sw-sx(),w=W(),first=Math.max(0,Math.floor(sx()/sw)),last=Math.min(M.STEPS,Math.ceil((sx()+w)/sw)),end=M.span(p());
    { // bar numbers, and the flag that ends the loop
      const g=glass(rows.ruler.pane),h=rows.ruler.h;columns(g,w,h,first,last,x);
      for(let b=0;b<M.PAGES;b++){
        letters(g,16,700);g.fillStyle=b<p().bars?'#ffd9a0':'#8f8775';g.fillText('Bar '+(b+1),x(b*COLS)+8,h/2);
        if(sw>=30){letters(g,13);g.fillStyle='#b9ad97';for(let c=1;c<COLS;c++)if(sw>=38||c%4===0)g.fillText(b*COLS+c+1,x(b*COLS+c)+(c===1&&sw<70?sw*.5:6),h/2);}
      }
      g.fillStyle='#ff9b42';g.beginPath();g.moveTo(x(end),0);g.lineTo(x(end)-15,0);g.lineTo(x(end)-15,12);g.lineTo(x(end),h);g.fill();
      const s=glass(rows.ruler.side);letters(s,14);s.fillStyle='#c7beac';s.fillText(p().bars===1?'1 bar loop':p().bars+' bar loop',10,h/2);
    }
    { // notes
      const {h}=rows.notes,g=glass(rows.notes.pane),y=r=>r*rh-sy(),top=Math.max(0,Math.floor(sy()/rh)),low=Math.min(M.HEIGHT,Math.ceil((sy()+h)/rh));
      for(let r=top;r<low;r++){
        const name=pitchName(r);
        if(name.includes('♯')){g.fillStyle='#00000047';g.fillRect(0,y(r),w,rh);}
        g.fillStyle=name.startsWith('C')&&!name.includes('♯')?'#a9d9c959':'#8fc7b814';g.fillRect(0,Math.round(y(r+1)),w,1);
      }
      columns(g,w,h,first,last,x);
      const sounding=new Set(),run=arpOf(p()).on;
      M.eachNote(pattern,(key,r,c)=>{
        const lit=step>=c&&step<c+key.length&&!run;if(lit)sounding.add(r);
        if(r<top||r>=low||c>last||c+key.length<first)return;
        const on=has(r,c),f=key.velocity/127,left=x(c)+1,wide=Math.max(3,key.length*sw-2),t=y(r)+1,tall=Math.max(3,rh-2);
        g.globalAlpha=c>=end?.4:1;
        g.fillStyle=lit?'#ffb040':'rgb('+[30+60*f,120+125*f,112+112*f].map(Math.round)+')';
        g.beginPath();g.roundRect(left,t,wide,tall,Math.min(4,tall/3));g.fill();
        g.lineWidth=on?2.5:1;g.strokeStyle=on?'#ff9d3c':lit?'#fff0c4':'#c8fff18f';g.stroke();
        if(wide>14&&tall>8){g.fillStyle='#07292766';g.fillRect(left+wide-6,t+3,2,tall-6);}
        if(wide>40&&tall>13){letters(g,Math.min(14,tall-3),700);g.fillStyle=f>.45||lit?'#062a26':'#d9fff6';g.fillText(pitchName(r),left+6,t+tall/2+.5);}
        g.globalAlpha=1;
      });
      if(lassoBox()){const b=lassoBox();g.fillStyle='#ff9d3c22';g.strokeStyle='#ff9d3c';g.lineWidth=1.5;g.beginPath();g.rect(x(b.x0),y(b.y0),(b.x1-b.x0)*sw,(b.y1-b.y0)*rh);g.fill();g.stroke();}
      const s=glass(rows.notes.side),kw=rows.notes.side.clientWidth;
      for(let r=top;r<low;r++){
        const name=pitchName(r),black=name.includes('♯'),lit=sounding.has(r)||held===r;
        const degree=keyGuide.degree(r);
        s.fillStyle=lit?'#7de9d4':degree?(degree.root?'#ff9442':black?'#ffc261':'#ffdf8c'):black?'#1b1916':'#e4dcc8';s.fillRect(0,y(r),black?kw*.62:kw,rh);
        if(black){s.fillStyle=lit?'#7de9d4':'#e4dcc8';s.fillRect(kw*.62,y(r),kw*.38,rh);}
        s.fillStyle='#0b0d0b70';s.fillRect(black?kw*.62:0,Math.round(black?y(r)+rh/2:y(r+1)),kw,/E|B/.test(name)||black?1:0);
        if(black&&degree&&rh>=13){letters(s,12,700);s.fillStyle='#33291d';s.fillText(degree.name,6,y(r)+rh/2);}
        if(!black&&(name.startsWith('C')||rh>=15)){letters(s,Math.min(15,Math.max(12,rh-2)),name.startsWith('C')?800:500);s.fillStyle='#33291d';s.textAlign='right';s.fillText(name,kw-7,y(r)+rh/2);s.textAlign='left';}
      }
    }
    if(!rows.vel.el.hidden){
      const {h}=rows.vel,g=glass(rows.vel.pane),many=group().length>0;columns(g,w,h,first,last,x);
      M.eachNote(pattern,(key,r,c)=>{
        if(c<first-1||c>last)return;
        const on=has(r,c),y=h-4-(h-14)*key.velocity/127,left=x(c)+Math.min(5,sw*.25);
        g.globalAlpha=many&&!on?.4:1;g.fillStyle=on?'#ff9d3c':'#5edccb';g.fillRect(left-1.5,y,3,h-y);g.beginPath();g.arc(left,y,4.5,0,7);g.fill();g.globalAlpha=1;
      });
      const s=glass(rows.vel.side);letters(s,14);s.fillStyle='#c7beac';s.fillText('Velocity',10,18);letters(s,12);s.fillStyle='#a89f8c';s.fillText('Drag up or down',10,40);
    }
    if(!rows.drums.el.hidden){
      const {h}=rows.drums,g=glass(rows.drums.pane),s=glass(rows.drums.side),n=M.drumNames.length,t=h/n,kw=rows.drums.side.clientWidth;
      for(let i=0;i<n;i++){
        const r=n-1-i;if(i%2){g.fillStyle='#0000002e';g.fillRect(0,i*t,w,t);}
        letters(s,Math.min(14,t-2),r===activeDrum?750:550);
        const lit=step>=0&&p().hits[r][step];
        s.fillStyle=lit?'#ffc36b':!kit[r]?'#8b8271':'#f1e6d0';s.fillText(displayDrum(r),10,(i+.5)*t);
        g.fillStyle='#ffc08a14';g.fillRect(0,Math.round((i+1)*t),w,1);
      }
      columns(g,w,h,first,last,x);
      M.eachNote(p().hits,(v,r,c)=>{
        if(c<first-1||c>last)return;
        const i=n-1-r,tall=(t-3)*(.3+.7*v/127),wide=Math.max(3,Math.min(sw-2,46));
        g.globalAlpha=c>=end?.4:1;g.fillStyle=c===step?'#fff0b8':'rgb(255 '+Math.round(120+60*v/127)+' 74)';
        g.beginPath();g.roundRect(x(c)+1,(i+1)*t-1.5-tall,wide,tall,2.5);g.fill();g.globalAlpha=1;
      });
      s.fillStyle='#0b0a08';s.fillRect(0,0,kw,1.5);g.fillStyle='#0b0a08';g.fillRect(0,0,w,1.5);
    }
    if(!rows.loops.el.hidden){
      const {h}=rows.loops,g=glass(rows.loops.pane),s=glass(rows.loops.side);
      loopsShown().forEach((r,i)=>{
        letters(s,13);s.fillStyle='#7f9cb5';s.fillText(loopPlace(r),8,(i+.5)*26);s.fillStyle='#c5dcf2';const full=loopKit[r]?loopLabel(r):'Empty';let name=full;while(name.length>3&&s.measureText(name).width>rows.loops.side.clientWidth-44)name=name.slice(0,-2);s.fillText(name===full?name:name+'…',32,(i+.5)*26);
        for(let b=0;b<M.PAGES;b++){
          const on=p().loops[r][b],l=x(b*COLS)+2,wide=COLS*sw-4;
          g.globalAlpha=b<p().bars?1:.4;g.fillStyle=on?'#8dc0ea':'#ffffff0d';g.beginPath();g.roundRect(l,i*26+2,wide,22,3);g.fill();
          if(on&&loopKit[r]){const ink=loopInk(loopKit[r]);let run=0;while(run<b&&p().loops[r][b-run-1])run++;g.fillStyle='#0b2030b0';for(let k=0;k<96;k++){const v=Math.max(.5,ink[(run*96+k)%ink.length]*9);g.fillRect(l+3+k*(wide-6)/96,i*26+13-v,Math.max(1,(wide-6)/130),v*2);}}
          g.globalAlpha=1;
        }
      });
      const all=allLoops().length,room=loopsShown().length;
      if(all>room){const wide=rows.loops.side.clientWidth;s.fillStyle='#0008';s.fillRect(wide-5,0,5,h);s.fillStyle='#8dc0ea';s.fillRect(wide-5,h*loopTop/all,5,h*room/all);}
    }
  }
  const lassoBox=()=>g?.kind==='box'&&g.box;
  // Which step of this pattern is sounding? In a song, the one its own block has reached.
  function sounding(){
    if(!playing||displayedStep<0)return -1;
    if(sourceMode==='pattern')return displayedStep;
    const b=song.find(b=>b.id===selectedId&&displayedBar>=b.at&&displayedBar<b.at+b.bars);
    return b?((displayedBar-b.at)%p().bars)*COLS+displayedStep:-1;
  }

  // THE NOTES: click to add or remove, drag to move, drag the end for length.
  const place=(e,row='notes')=>{const box=rows[row].pane.getBoundingClientRect();return {x:(e.clientX-box.left+sx())/sw,y:(e.clientY-box.top+(row==='notes'?sy():0))/(row==='notes'?rh:1),py:e.clientY-box.top};};
  function reach(at){
    const r=Math.max(0,Math.min(M.HEIGHT-1,Math.floor(at.y))),c=Math.max(0,Math.min(M.STEPS-1,Math.floor(at.x)));
    let start=M.ownerAt(pattern[r],c),edge=false;
    if(start>=0)edge=at.x*sw>=(start+pattern[r][start].length)*sw-Math.min(10,pattern[r][start].length*sw*.35);
    else if(c&&(at.x-c)*sw<Math.min(6,sw*.2)){const before=M.ownerAt(pattern[r],c-1);if(before>=0){start=before;edge=true;}}
    return {r,c,start,edge};
  }
  function put(r,c){
    if(M.ownerAt(pattern[r],c)>=0)return;
    beginEdit(g);extendFor(c,M.place(pattern,r,c,noteDefaults));g.last={r,c};refresh();
  }
  const board=rows.notes.pane;
  board.addEventListener('contextmenu',e=>e.preventDefault());
  board.addEventListener('pointerdown',e=>{
    const adding=lasso&&(e.shiftKey||e.ctrlKey||e.metaKey);
    if(!(e.button===0&&(!e.ctrlKey||lasso)||adding&&e.ctrlKey&&e.button===2)||!e.isPrimary||g)return;
    e.preventDefault();endPaint();finishFader();board.setPointerCapture(e.pointerId);
    const at=place(e),{r,c,start,edge}=reach(at);
    g={id:e.pointerId,grid:pattern,from:at,ex:e.clientX,ey:e.clientY,last:null,e,r,c,start};
    if(lasso&&(adding||start<0)){g.kind='box';g.keepPicks=adding?group():[];pick(g.keepPicks);return;}
    if(e.shiftKey&&!lasso){g.kind='erase';wipe(r,c);return;}
    if(start<0){g.kind='paint';pick([]);put(r,c);return;}
    g.kind=e.altKey?'velocity':edge?'length':'move';
    if(!has(r,start))pick([{r,c:start}]);
    g.notes=group();g.lead={r,c:start};g.was=g.notes.map(n=>({...pattern[n.r][n.c]}));g.lead.key={...pattern[r][start]};g.barsWere=p().bars;
  });
  function wipe(r,c){const s=M.ownerAt(pattern[r],c);if(s<0)return;beginEdit(g);delete pattern[r][s];refresh();}
  function drag(e){
    if(g.grid!==pattern){g=null;return;}                       // Undo or another pattern came in between
    g.e=e;
    if(!g.moved&&Math.hypot(e.clientX-g.ex,e.clientY-g.ey)<4)return;
    g.moved=true;const at=place(e);
    if(g.kind==='paint'||g.kind==='erase'){
      const {r,c}={r:Math.floor(at.y),c:Math.floor(at.x)};if(r<0||r>=M.HEIGHT||c<0||c>=M.STEPS)return;
      g.kind==='paint'?put(r,c):wipe(r,c);return;
    }
    if(g.kind==='box'){
      const lim=(v,n)=>Math.max(0,Math.min(n,v)),b=g.box={x0:lim(Math.min(g.from.x,at.x),M.STEPS),x1:lim(Math.max(g.from.x,at.x),M.STEPS),y0:lim(Math.min(g.from.y,at.y),M.HEIGHT),y1:lim(Math.max(g.from.y,at.y),M.HEIGHT)};
      const caught=[...g.keepPicks];M.eachNote(pattern,(key,r,c)=>{if(r+1>b.y0&&r<b.y1&&c<b.x1&&c+key.length>b.x0)caught.push({r,c});});pick(caught);return;
    }
    if(g.kind==='move'){slide(g,Math.round(at.y-g.from.y),Math.round(at.x-g.from.x));return;}
    // Zoomed in far enough, lengths go by quarter steps.
    const grain=sw>=44?.25:1,by=g.kind==='length'?Math.round((at.x-g.from.x)/grain)*grain:Math.round((g.ey-e.clientY)*.7),field=g.kind;
    const next=g.notes.map((n,i)=>field==='velocity'?Math.max(1,Math.min(127,g.was[i].velocity+by)):Math.max(Math.min(g.was[i].length,grain),Math.min(M.limitAt(pattern[n.r],n.c),g.was[i].length+by)));
    if(g.notes.every((n,i)=>pattern[n.r][n.c][field]===next[i]))return;
    beginEdit(g);p().bars=g.barsWere;
    g.notes.forEach((n,i)=>{const key=pattern[n.r][n.c];key[field]=next[i];extendFor(n.c,key);});
    noteDefaults[field]=pattern[g.lead.r][g.lead.c][field];refresh();
  }
  board.addEventListener('pointermove',e=>{
    if(g?.id===e.pointerId){drag(e);return;}
    const {start,edge}=reach(place(e));board.style.cursor=start<0?(lasso?'crosshair':'default'):edge?'ew-resize':e.altKey?'ns-resize':'grab';
  });
  function release(e){
    const was=g;if(!was||was.id!==e.pointerId||!was.kind)return;g=null;SecondScreens.changed();
    if(was.grid!==pattern)return;
    if(e.type==='pointerup'&&!was.moved){
      if(was.kind==='box'){if(was.start>=0){const now=group();pick(has(was.r,was.start)?now.filter(n=>n.r!==was.r||n.c!==was.start):[...now,{r:was.r,c:was.start}]);}return;}
      if(was.notes){if(lasso)hear(was.r,was.start);else erase([{r:was.r,c:was.start}]);return;}
    }
    if(was.changed)done();
    if(was.last)hear(was.last.r,was.last.c);else if(was.kind==='length'||was.kind==='velocity')hear(was.lead.r,was.lead.c);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(type,release);

  // The keyboard beside the notes, and the drum names.
  {
    const side=rows.notes.side,press=async e=>{
      const r=Math.max(0,Math.min(M.HEIGHT-1,Math.floor(place(e).y)));if(r===held)return;held=r;SecondScreens.changed();
      try{await ensureAudio();note(r,ctx.currentTime+.01,.35,M.HIGH,noteDefaults.velocity);}catch(err){status(err.message);}
    };
    side.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();side.setPointerCapture(e.pointerId);press(e);});
    side.addEventListener('pointermove',e=>{if(held!==null)press(e);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])side.addEventListener(type,()=>{held=null;SecondScreens.changed();});
  }
  const drumAt=e=>Math.max(0,Math.min(M.drumNames.length-1,M.drumNames.length-1-Math.floor(place(e,'drums').py/(rows.drums.h/M.drumNames.length))));
  const stepAt=(e,row)=>Math.max(0,Math.min(M.STEPS-1,Math.floor(place(e,row).x)));
  rows.drums.side.onpointerdown=e=>{if(e.button===0){const r=drumAt(e);selectDrum(r);previewHit(r);}};
  // One drag at a time on each lane. `start` answers what a drag does, `move` does it, and `end` saves.
  function lane(name,start,move,end){
    const pane=rows[name].pane;let a=null;
    pane.addEventListener('contextmenu',e=>e.preventDefault());
    pane.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary||a||g)return;e.preventDefault();endPaint();endBeat();pane.setPointerCapture(e.pointerId);a={id:e.pointerId,owner:p(),x:e.clientX,y:e.clientY};start(a,e);});
    pane.addEventListener('pointermove',e=>{if(a?.id===e.pointerId&&a.owner===p())move(a,e);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])pane.addEventListener(type,e=>{const was=a;if(!was)return;a=null;if(was.owner!==p())return;end?.(was,e);if(was.changed){persist();if(sourceMode==='song')renderSong();}});
  }
  const beat=(a,r,c,on)=>{
    if(!!p().hits[r][c]===on)return;
    beginEdit(a);if(on){p().hits[r][c]=mixer.velocity;extendFor(c,{length:1});}else delete p().hits[r][c];
    selectDrum(r);showRanges();SecondScreens.changed();
  };
  lane('drums',(a,e)=>{
    a.r=drumAt(e);a.c=stepAt(e,'drums');a.v=p().hits[a.r][a.c];a.kind=e.shiftKey?'erase':a.v?'held':'paint';
    if(a.kind==='held')selectDrum(a.r);else beat(a,a.r,a.c,a.kind==='paint');
  },(a,e)=>{
    const dx=Math.abs(e.clientX-a.x),dy=Math.abs(e.clientY-a.y);
    if(a.kind==='held'){if(Math.max(dx,dy)<4)return;a.kind=dy>=dx?'force':'erase';if(a.kind==='erase')beat(a,a.r,a.c,false);}
    if(a.kind==='force'){const v=Math.max(1,Math.min(127,Math.round(a.v+a.y-e.clientY)));if(v===p().hits[a.r][a.c])return;beginEdit(a);p().hits[a.r][a.c]=mixer.velocity=v;renderHits();SecondScreens.changed();return;}
    beat(a,drumAt(e),stepAt(e,'drums'),a.kind==='paint');
  },(a,e)=>{
    if(a.kind==='held'&&e.type==='pointerup')beat(a,a.r,a.c,false);
    else if(a.kind!=='erase'&&!playing&&kit[a.r]&&p().hits[a.r][a.c])previewHit(a.r,p().hits[a.r][a.c]);
  });
  // Velocity: drag over the stems. With notes picked, only those change.
  const force=(a,e)=>{
    const c=stepAt(e,'vel'),h=rows.vel.h,v=Math.max(1,Math.min(127,Math.round((h-4-place(e,'vel').py)/(h-14)*127))),some=group().length>0;let hit=false;
    pattern.forEach((row,r)=>{if(!row[c]||some&&!has(r,c)||row[c].velocity===v)return;beginEdit(a);row[c].velocity=v;hit=true;});
    if(hit){noteDefaults.velocity=v;refresh();}
  };
  lane('vel',force,force);
  const square=(a,e,first)=>{
    const r=loopsShown()[Math.floor(place(e,'loops').py/26)],b=Math.floor(stepAt(e,'loops')/COLS);if(r===undefined)return;
    const row=p().loops[r];if(first)a.on=!row[b]||b>=p().bars;
    if(!!row[b]===a.on&&!(a.on&&b>=p().bars)||a.on&&!loopKit[r])return;
    beginEdit(a);if(a.on){row[b]=1;p().bars=Math.max(p().bars,b+1);showRanges();}else delete row[b];
    refreshLoops();SecondScreens.changed();
  };
  lane('loops',(a,e)=>square(a,e,true),(a,e)=>square(a,e,false));
  // The orange flag on the ruler ends the loop.
  const flag=e=>Math.abs(place(e,'ruler').x*sw-M.span(p())*sw+7)<16;
  lane('ruler',(a,e)=>{a.flag=flag(e);},(a,e)=>{
    if(!a.flag)return;const bars=Math.max(1,Math.min(M.PAGES,Math.round(place(e,'ruler').x/COLS)));if(bars===p().bars)return;
    beginEdit(a);p().bars=bars;if(p().page>=bars)lookAt((bars-1)*COLS);render(false);SecondScreens.changed();
  });
  rows.ruler.pane.addEventListener('pointermove',e=>{rows.ruler.pane.style.cursor=flag(e)?'ew-resize':'default';});

  // THE TOOLS
  for(let i=1;i<=M.PAGES;i++)q('.bs-bars').add(new win.Option(barText(i),i));
  q('.bs-pattern').onchange=e=>{centered=false;selectPattern(e.target.value);};
  q('.bs-bars').onchange=e=>{$('barCount').value=e.target.value;$('barCount').onchange();SecondScreens.changed();};
  q('.bs-lasso').onclick=()=>{lasso=!lasso;pick([]);};
  for(const b of face.querySelectorAll('.bs-group button'))b.onclick=()=>+b.dataset.by?shift(-b.dataset.by,0):erase(group());
  for(const b of face.querySelectorAll('.bs-show button'))b.onclick=()=>{keep.lanes[b.dataset.lane]=!keep.lanes[b.dataset.lane];store();SecondScreens.changed();};
  q('.bs-follow').onclick=()=>{keep.follow=!keep.follow;store();SecondScreens.changed();};
  q('.bs-wide').oninput=e=>{const least=W()/M.STEPS,most=W()/COLS;zoom(least*(most/least)**e.target.value);};
  q('.bs-tall').oninput=e=>stretch(+e.target.value);
  q('.bs-fit').onclick=()=>{zoom(W()/M.span(p()),0);across.scrollLeft=0;};
  q('.bs-all').onclick=()=>{keep.rh=0;zoom(W()/M.STEPS,0);};
  for(const el of [across,down])el.addEventListener('scroll',()=>SecondScreens.changed());
  let rolled=0;
  rows.loops.el.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||allLoops().length<=loopRoom())return;
    e.preventDefault();e.stopPropagation();rolled+=e.deltaY*(e.deltaMode===1?18:1);const by=Math.trunc(rolled/26);if(by){rolled-=by*26;loopTop+=by;SecondScreens.changed();}
  },{passive:false});
  // Two fingers slide the glass. A pinch, or the wheel with Control or Command held, zooms where the pointer is.
  q('.bs-glass').addEventListener('wheel',e=>{
    e.preventDefault();const unit=e.deltaMode===1?18:1;
    if(e.ctrlKey||e.metaKey){zoom(sw*Math.exp(-e.deltaY*unit*.006),Math.max(0,e.clientX-rows.notes.pane.getBoundingClientRect().left));return;}
    const side=e.shiftKey&&!e.deltaX;across.scrollLeft+=(side?e.deltaY:e.deltaX)*unit;if(!side)down.scrollTop+=e.deltaY*unit;
  },{passive:false});

  let shape='';
  return {
    key(e){
      if(e.altKey||e.target.closest?.('input'))return;
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='a'){e.preventDefault();const all=[];M.eachNote(pattern,(_,r,c)=>all.push({r,c}));pick(all);return;}
      if(e.metaKey||e.ctrlKey||g)return;
      const by={ArrowUp:[e.shiftKey?-12:-1,0],ArrowDown:[e.shiftKey?12:1,0],ArrowLeft:[0,e.shiftKey?-4:-1],ArrowRight:[0,e.shiftKey?4:1]}[e.key],notes=group();
      if(!notes.length)return;
      if(by){e.preventDefault();shift(...by);}
      else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();erase(notes);}
      else if(e.key==='Escape'){e.preventDefault();pick([]);}
    },
    draw(changed){
      const step=sounding();
      if(g?.moved&&g.e){                                       // a drag past the edge slides the glass along
        const box=board.getBoundingClientRect(),out=(v,a,b)=>v<a?v-a:v>b?v-b:0,dx=out(g.e.clientX,box.left+12,box.right-12),dy=g.kind==='length'?0:out(g.e.clientY,box.top+8,box.bottom-8);
        const l=sx(),t=sy();if(dx)across.scrollLeft+=Math.sign(dx)*Math.min(18,2+Math.abs(dx)/3);if(dy)down.scrollTop+=Math.sign(dy)*Math.min(12,2+Math.abs(dy)/4);
        if(l!==sx()||t!==sy()){drag(g.e);changed=true;}
      }
      if(step!==drawnStep){
        if(step>=0&&keep.follow&&!g){const x=step*sw-sx();if(x<0||x+sw>W()+1)across.scrollLeft=step*sw;}
        drawnStep=step;changed=true;
      }
      if(!changed)return;
      const names=JSON.stringify([patterns.map(x=>[x.id,x.name]),selectedId]);
      if(names!==shape){shape=names;q('.bs-pattern').replaceChildren(...patterns.map(x=>new win.Option(x.name,x.id)));q('.bs-pattern').value=selectedId;}
      q('.bs-bars').value=p().bars;q('.bs-lasso').setAttribute('aria-pressed',String(lasso));q('.bs-follow').setAttribute('aria-pressed',String(keep.follow));
      for(const b of face.querySelectorAll('.bs-show button'))b.setAttribute('aria-pressed',String(keep.lanes[b.dataset.lane]));
      const n=group().length;q('.bs-group').hidden=!n;q('.bs-group b').textContent=n===1?'1 note':n+' notes';
      q('.bs-hint').textContent=arpOf(p()).on?'Arkadia Retrocade is playing these notes as a run.':lasso?'Draw a box around notes, then drag one to move them all, or its end for length. Hold Control to add more.':
        'Click to add or remove. Drag a note to move it, or its end for length. Arrow keys move the last note you dragged. Pinch to zoom.';
      if(!measure())return;
      drawAll(step);
      const x=step*sw-sx();head.hidden=step<0||x<-1||x>W();if(!head.hidden){head.style.transform='translateX('+(KEYS+x)+'px)';head.style.width=Math.max(2,sw)+'px';}
    }
  };
}};
