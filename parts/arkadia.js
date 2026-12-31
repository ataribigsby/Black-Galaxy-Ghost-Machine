'use strict';
// ARKADIA RETROCADE: the arpeggiator's cabinet. Its screen, its controls and its tips. The rules and the
// timing are in arpeggiator.js; the cabinet's Blender source is in arkadia/.
const Arkadia=(()=>{
  const face=$('arkFace'),panel=$('arkadiaPanel');let isOpen=false,hits=0,counted=0,litTile=-2;
  const seated=()=>isOpen&&view==='keys'&&screenMode==='pattern'&&!drumPanel&&!loopPanel&&!synthOpen;
  // Change the open pattern's setting. Every change can be undone.
  function change(edit){remember();const p=currentPattern();p.arp=readArp(M.clone(arpOf(p)));edit(p.arp);persist();}
  const build=edit=>change(a=>edit(a.climb));

  // THE SCREEN. Small pixel drawings, all our own. Each letter is a colour.
  const INK={w:'#fff6e4',s:'#c9bfe8',d:'#8d7fc0',k:'#160e24',o:'#ff8a3c',r:'#d9442c',g:'#ffc65a',t:'#4fd6c4',p:'#f49ac1',b:'#7a4526',m:'#a9693f',c:'#fff0cf'};
  const GHOST=['....oooooo......','...owwwwwwo.....','..owwwwwwwwo....','..owwwwwwwso....','.rrwkkwwkkwrr...','.rrwkkwwkkwrr...','.rrwwwwwwwsrr...','..wwwwkkwwws....','..wwwwkkwwws....','.wwwwwwwwwsww...','ww.wwwwwwws.ww..','...wwwwwwws.....','...wwwwwwwss....','....wwwwwwsss...','.....swwwssssd..','.......sss..sdd.'];
  const FOES=[
   [['w.....d.....w','.ww..kkk..ww.','gwwwgbmbgwwwg','gwrwwbmbwwrwg','.gwwwbmbwwwg.','..gggbmbggg..','.gww.bmb.wwg.','..g...b...g..'],['.............','...d.kkk.d...','..gwgbmbgwg..','.gwrwbmbwrwg.','..gwwbmbwwg..','...ggbmbgg...','...g.bmb.g...','......b......']],
   [['.ttttttttttt.','.tccccccccct.','.tcrrrrrrrct.','.tckwkckwkct.','.tckkkckkkct.','.tccccccccct.','.ttddddddttt.','..t...t...t..'],['.ttttttttttt.','.tccccccccct.','.tcrrrrrrrct.','.tcwkkckkwct.','.tckkkckkkct.','.tccccccccct.','.ttddddddttt.','.t...t...t...']],
   [['....wwwww....','..wwwwwwwww..','.wwwtttttwww.','.wwttkkkttww.','.wwttkwkttww.','..wwtttttww..','...p.p.p.p...','..p..p.p..p..'],['....ppppp....','..ppppppppp..','.wwwtttttwww.','.wwttkkkttww.','.wwttkwkttww.','..wwtttttww..','...p.p.p.p...','...p.p.p.p...']],
   [['.....ggg.....','....gcccg....','....gcccg....','..ooooooooo..','oogooogooogoo','.rrrrrrrrrrr.','...rrrrrrr...','.....t.t.....'],['.....ggg.....','....gcccg....','....gcccg....','..ooooooooo..','ogooogooogooo','.rrrrrrrrrrr.','...rrrrrrr...','....t...t....']]];
  const SHIP=['......c......','......c......','.....ccc.....','.....crc.....','..o..ccc..o..','..o.ccccc.o..','.ooccctcccoo.','ooccctttcccoo','oo.ccccccc.oo','....g...g....'];
  const COL='0:3E5149453E 1:00427F4000 2:4261514946 3:2141454B31 4:1814127F10 5:2745454539 6:3C4A494930 7:0171090503 8:3649494936 9:064949291E A:7E1111117E B:7F49494936 C:3E41414122 D:7F4141221C E:7F49494941 F:7F09090901 G:3E4149497A H:7F0808087F I:00417F4100 J:2040413F01 K:7F08142241 L:7F40404040 M:7F020C027F N:7F0408107F O:3E4141413E P:7F09090906 Q:3E4151215E R:7F09192946 S:4649494931 T:01017F0101 U:3F4040403F V:1F2040201F W:3F4038403F X:6314081463 Y:0708700807 Z:6151494543 ♯:147F147F14'.split(' ').reduce((o,s)=>(o[s[0]]=s.slice(2).match(/../g).map(h=>parseInt(h,16)),o),{});
  const cv=$('arkGlass'),g=cv.getContext('2d');
  function sprite(rows){const c=document.createElement('canvas');c.width=Math.max(...rows.map(r=>r.length));c.height=rows.length;const x=c.getContext('2d');rows.forEach((r,y)=>[...r].forEach((ch,i)=>{if(INK[ch]){x.fillStyle=INK[ch];x.fillRect(i,y,1,1);}}));return c;}
  const ghost=sprite(GHOST),foes=FOES.map(f=>f.map(sprite)),ship=sprite(SHIP);
  function text(s,x,y,color,align=0,size=1){s=String(s).toUpperCase();x=Math.round(x-(s.length*6-1)*size*align);g.fillStyle=color;for(const ch of s){(COL[ch]||[]).forEach((bits,i)=>{for(let j=0;j<7;j++)if(bits>>j&1)g.fillRect(x+i*size,y+j*size,size,size);});x+=6*size;}}
  const rnd=n=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);};
  // The night behind both games, drawn once.
  const night=document.createElement('canvas');night.width=320;night.height=180;{
    const n=night.getContext('2d');['#0b0820','#100a2a','#170d33','#21103a','#2e143f','#421b41','#5c253f'].forEach((c,i)=>{n.fillStyle=c;n.fillRect(0,i*26,320,26);});
    for(let y=26;y<180;y+=26)for(let x=0;x<320;x+=2){n.fillStyle=n.fillStyle;const c=['#0b0820','#100a2a','#170d33','#21103a','#2e143f','#421b41'][y/26-1];if(c){n.fillStyle=c;n.fillRect(x,y+1,1,1);n.fillRect(x+1,y,1,1);n.fillRect(x+(y%4?0:1),y+4,1,1);}}
  }
  const stars=Array.from({length:70},(_,i)=>[rnd(i)*320,rnd(i+99)*150,rnd(i+7)]);
  const climbAt=(i,n)=>{const gap=Math.min(30,108/Math.max(1,n-1)),lane=n<9?[92,160,228,160]:[72,132,192,248,192,132];return {x:lane[i%lane.length],y:158-i*gap,gap};};
  const foeAt=(i,n,t)=>{const gap=Math.min(36,276/Math.max(1,n));return {x:160+(i-(n-1)/2)*gap+(reduced.matches?0:Math.round(Math.sin(t*1.6)*4)),y:(n>7?[44,66,88][i%3]:[54,84][i%2])+(reduced.matches?0:Math.round(Math.sin(t*3+i)*1.5))};};
  function around(now){                                  // the last note heard, and the next one
    let prev=null,next=null;for(const e of arpShown){if(e.midi===undefined)continue;if(e.t<=now)prev=e;else{next=e;break;}}
    return {prev,next};
  }
  function spotOf(e,t){
    const n=e.ladder.length;
    if(arpOf(currentPattern()).game==='climb'){const s=climbAt(e.i,n);if(e.kind==='^'){const j=e.ladder.indexOf(e.midi);if(j>=0)return climbAt(j,n);return {...s,y:22,cloud:true};}return s;}
    if(e.kind==='^')return {x:foeAt(e.i,n,t).x,y:24,cloud:true};return foeAt(e.i,n,t);
  }
  function burst(x,y,age,color){if(age>.28)return;g.fillStyle=color;for(let k=0;k<10;k++){const a=k*.628+.3,d=4+age*70;g.fillRect(Math.round(x+Math.cos(a)*d),Math.round(y+Math.sin(a)*d),age<.12?2:1,age<.12?2:1);}}
  let shipX=160;
  function draw(now,wall){
    const p=currentPattern(),a=arpOf(p),run=arpRun(a),climb=a.game==='climb';
    g.drawImage(night,0,0);
    for(const [x,y,v] of stars){const drift=!climb&&!reduced.matches?(y+wall*(6+v*22))%150:y;g.fillStyle=v>.8?'#fff6e4':v>.45?'#8d7fc0':'#4c3f7a';g.fillRect(x|0,drift|0,v>.93?2:1,1);}
    // While stopped, show the first chord of the bar on the grid, or else the first chord there is.
    const heard=patternStep(),at=heard>=0?heard:arpChord(p,p.page*COLS+COLS-1,true).from,chord=arpChord(p,at>=0?at:M.STEPS,playing?a.hold:true);
    const {prev,next}=around(now),live=playing&&a.on&&prev&&now-prev.t<Math.max(2.5,prev.long),held=[...chord.keys.keys()],ladder=live?prev.ladder:arpLadder(held,run.octaves),n=ladder.length,low=new Set(held);
    if(climb)drawClimb();else drawShoot();
    g.fillStyle='#0b0820';g.fillRect(0,0,320,12);
    const beat=Math.floor(wall*2)%2;
    text('Bar '+(Math.max(0,Math.floor(Math.max(0,at)/COLS))+1),5,3,'#ffc65a');text(climb?ARP_ROUTES[run.route][0].replace(',',''):run.name,160,3,'#fff6e4',.5);text(String(hits*10).padStart(6,'0'),315,3,'#4fd6c4',1);
    const sign=(words,color)=>{const w=words.length*12+12;g.fillStyle='#0b0820e6';g.fillRect(160-w/2,146,w,24);text(words,160,151,color,.5,2);};
    if(!M.count(p.grid))sign('No notes yet','#ff9a7a');
    else if(beat||reduced.matches){if(!a.on)sign('Insert coin','#ffc65a');else if(!playing)sign('Press play','#4fd6c4');}

    function drawClimb(){
      // the tower
      for(let y=12;y<180;y+=8){const o=(y/4|0)%2*6;g.fillStyle='#26163f';g.fillRect(118,y,84,8);g.fillStyle='#170d2b';g.fillRect(118,y+7,84,1);for(let x=118+o;x<202;x+=12)g.fillRect(x,y,1,7);}
      g.fillStyle='#3b2459';g.fillRect(114,12,4,168);g.fillRect(202,12,4,168);
      for(let i=0;i<4;i++){const y=30+i*36,x=150;g.fillStyle='#0b0820';g.fillRect(x,y,20,16);g.fillStyle=rnd(i+Math.floor(wall/3))>.5?'#ffb04a':'#5c2f3a';g.fillRect(x+2,y+2,7,12);g.fillRect(x+11,y+2,7,12);}
      g.fillStyle='#4b2a17';g.fillRect(0,176,320,4);
      const lit=live&&prev.kind!=='^'?prev.i:live?ladder.indexOf(prev.midi):-1,fresh=live&&now-prev.t<.16;
      ladder.forEach((m,i)=>{
        const p=climbAt(i,n),on=i===lit&&(fresh||now-prev.t<prev.long),yours=low.has(m),all=playing&&!a.on&&yours,y=Math.round(p.y);
        g.fillStyle='#0b0820';g.fillRect(p.x-23,y,46,6);
        g.fillStyle=on||all?'#fff6e4':yours?'#ffb04a':'#b0567f';g.fillRect(p.x-22,y,44,3);
        g.fillStyle=on||all?'#ffc65a':yours?'#b5612a':'#6c3260';g.fillRect(p.x-22,y+3,44,2);
        const side=p.x<160?-1:1;text(noteNames[m%12],p.x+side*27,Math.max(14,y-2),on||all?'#fff6e4':yours?'#ffc65a':'#d58ab0',side<0?1:0);
      });
      let x=30,y=176,squash=0,flip=false;
      if(live){
        const s=spotOf(prev,wall),age=now-prev.t;x=s.x;y=s.y;
        if(s.cloud){g.fillStyle='#4fd6c4';g.fillRect(x-14,y+16,28,3);g.fillStyle='#c8fff6';g.fillRect(x-10,y+14,20,2);y+=16;}
        if(age<.07)squash=1;
        if(prev.strikes===2&&age>prev.long*.3&&age<prev.long*.5)y-=4;
        burst(x,y-3,age,prev.kind==='^'?'#7ff0df':prev.kind==='2'?'#ff9a7a':'#ffe39a');
        if(next){
          const hop=Math.min(.12,(next.t-prev.t)*.7),k=(now-(next.t-hop))/hop;
          if(k>0){const b=spotOf(next,wall),by=b.cloud?b.y+16:b.y;flip=b.x<s.x;x=s.x+(b.x-s.x)*k;y=y+(by-y)*k-Math.sin(k*Math.PI)*(12+Math.abs(b.x-s.x)*.06);squash=-1;}
          else if(next.t-prev.t>.3&&!reduced.matches)y-=Math.abs(Math.sin(wall*5))*2;
        }
      }else y-=reduced.matches?2:2+Math.sin(wall*2)*2;
      g.save();g.translate(Math.round(x),Math.round(y));if(flip)g.scale(-1,1);
      const w=squash>0?34:squash<0?28:32,h=squash>0?28:squash<0?35:32;g.drawImage(ghost,-w/2|0,-h,w,h);g.restore();
    }
    function drawShoot(){
      g.fillStyle='#1b1230';for(let x=0;x<320;x+=8){const h=6+rnd(x)*14;g.fillRect(x,180-h,8,h);}g.fillStyle='#4b2a17';g.fillRect(0,176,320,4);
      const frame=Math.floor(wall*(playing?bpm/60:1))%2,fleet=foes[run.fleet??0],spring=live&&prev.kind==='^',lit=live&&!spring?prev.i:-1,age=live?now-prev.t:9,z=n<9?2:1;
      ladder.forEach((m,i)=>{
        const p=foeAt(i,n,wall),all=playing&&!a.on&&low.has(m);
        if(i===lit&&age<.13)burst(p.x,p.y,age+.03,'#ffe39a');
        else g.drawImage(fleet[frame],Math.round(p.x-6.5*z),Math.round(p.y-4*z)-(all?3:0),13*z,8*z);
        if(n<13)text(noteNames[m%12],p.x,p.y+4+4*z,low.has(m)?'#ffc65a':'#d58ab0',.5);
      });
      if(spring&&age<.35){const p=spotOf(prev,wall);if(age<.12)burst(p.x,p.y,age+.03,'#7ff0df');else text('Bonus',p.x,p.y-3,'#7ff0df',.5);}
      if(next){
        const b=spotOf(next,wall),gap=next.t-(prev?.t??next.t-1),lead=Math.min(.1,gap*.45),k=(now-(next.t-lead))/lead;
        shipX+=(b.x-shipX)*(gap<.1?.6:.38);
        if(next.kind==='^'&&next.t-now<.14)g.drawImage(foes[3][frame],Math.round(b.x-13),b.y-8,26,16);
        if(k>0){const y=148+(b.y-148)*k;g.fillStyle='#fff6e4';g.fillRect(Math.round(b.x)-1,Math.round(y),2,9);g.fillStyle='#ff8a3c';g.fillRect(Math.round(b.x)-1,Math.round(y)+9,2,4);}
      }else if(!live)shipX+=(160-shipX)*.05;
      g.drawImage(ship,Math.round(shipX-13),156,26,20);
    }
  }
  function frame(){
    if(!seated())return;
    const now=ctx?ctx.currentTime:0,on=arpOf(currentPattern()).on;draw(now,performance.now()/1000);
    let tile=-1;if(playing&&on)for(const e of arpShown)if(e.t<=now){tile=e.tile;if(e.t>counted){counted=e.t;if(e.midi!==undefined)hits+=e.strikes;}}
    if(tile!==litTile){litTile=tile;[...$('arkFloor').children].forEach((b,i)=>b.classList.toggle('now',i===tile));}
    requestAnimationFrame(frame);
  }

  // THE CONTROLS
  const key=(box,words,click,tip,cls='arkPad')=>{const b=document.createElement('button');b.type='button';b.textContent=words;b.className=cls;b.onclick=click;b.dataset.tip=tip;box.append(b);return b;};
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on)),KIND={x:'play','.':'gap','^':'spring','2':'double'},CYCLE='x.^2';
  const RING=['up','zigup','updown','zigdown','down','home','downup','random'],waveAt=()=>ARP_WAVES.findIndex(w=>w.name===arpOf(currentPattern()).wave);
  const pick=i=>change(a=>{a.wave=ARP_WAVES[(i+ARP_WAVES.length)%ARP_WAVES.length].name;});
  const setGame=game=>{if(arpOf(currentPattern()).game!==game)change(a=>{a.game=game;});};
  const games=[['climb','Phantom Climb'],['shoot','Starfall']].map(([id,words])=>{const b=key($('arkGames'),words,()=>setGame(id),id);b.dataset.game=id;return b;});
  const ways=RING.map((r,i)=>{
    const b=key($('arkStick'),'',()=>arpOf(currentPattern()).game==='climb'?build(c=>{c.route=r;}):pick(waveAt()+(i===2?1:-1)),'way','arkWay');b.style.setProperty('--turn',i*45+'deg');return b;});
  const speeds=ARP_SPEEDS.map(([words],i)=>{const b=key($('arkSpeed'),words.replace(' triplet',' T'),()=>build(c=>{c.speed=i;}),'speed');b.setAttribute('aria-label',words);return b;});
  const octaves=[1,2,3,4].map(n=>key($('arkOctaves'),n,()=>build(c=>{c.octaves=n;}),'octaves'));
  const lengths=ARP_LENGTHS.map(([words],i)=>key($('arkLength'),words,()=>build(c=>{c.length=i;}),'length'));
  const holds=[true,false].map(on=>key($('arkHold'),on?'On':'Off',()=>{if(arpOf(currentPattern()).hold!==on)change(a=>{a.hold=on;});},'hold'));
  const floor=$('arkFloor'),joinHint=$('arkJoinHint');
  const hint='Drag across steps to join them. Tap a joined step to split.';
  let joining=null,ignoreClick=false;
  function tapTile(i,event){
    if(ignoreClick&&event.detail){ignoreClick=false;return;}
    build(c=>{
      const boundary=arpJoined(c,i-1)?i-1:arpJoined(c,i)?i:-1;
      if(boundary>=0){c.joins&=~(1<<boundary);return;}
      const t=[...c.tiles];t[i]=CYCLE[(CYCLE.indexOf(t[i])+1)%4];c.tiles=t.join('');
    });
  }
  const tiles=Array.from({length:16},(_,i)=>key(floor,'',e=>tapTile(i,e),'tile','arkTile'));
  function paintTiles(run){
    tiles.forEach((b,i)=>{
      const left=arpJoined(run,i-1),right=arpJoined(run,i);
      b.dataset.k=run.tiles[i];b.classList.toggle('off',i>=arpTiles(run));
      b.classList.toggle('joinLeft',left);b.classList.toggle('joinRight',right);
      const word=left?'held note':right?(run.tiles[i]==='^'?'spring, ':'')+arpWidth(run,i)+' steps':KIND[run.tiles[i]];
      b.setAttribute('aria-label','Step '+(i+1)+', '+word+(left||right?', tap to split':''));
      b.setAttribute('aria-describedby','arkJoinHint');
    });
  }
  function joinMask(a,b){
    const first=Math.min(a,b),last=Math.max(a,b);
    return ((1<<(last-first))-1)<<first;
  }
  function joinSteps(a,b){
    build(c=>{c.joins|=joinMask(a,b);});
  }
  floor.addEventListener('pointerdown',e=>{
    const i=tiles.indexOf(e.target.closest('.arkTile'));
    if(i<0||!e.isPrimary||e.button!==0)return;
    ignoreClick=false;
    const p=currentPattern(),run=arpOf(p).climb;
    if(i>=arpTiles(run))return;
    joining={from:i,to:i,pointer:e.pointerId,pattern:p,run};
    tiles[i].setPointerCapture(e.pointerId);
  });
  floor.addEventListener('pointermove',e=>{
    const d=joining;if(!d||d.pointer!==e.pointerId)return;
    const i=tiles.indexOf(document.elementFromPoint(e.clientX,e.clientY)?.closest('.arkTile'));
    if(i<0||i===d.to||i>=arpTiles(d.run))return;
    ignoreClick=true;d.to=i;hideTip();
    const preview={...d.run,joins:d.run.joins|joinMask(d.from,i)};
    paintTiles(preview);
    let first=i;while(arpJoined(preview,first-1))first--;
    joinHint.textContent=i===d.from?hint:'Hold for '+arpWidth(preview,first)+' steps · release to join';
  });
  function endJoin(e){
    const d=joining;if(!d||e.pointerId!==d.pointer)return;
    joining=null;joinHint.textContent=hint;
    const r=floor.getBoundingClientRect();
    if(e.type==='pointerup'&&d.to!==d.from&&d.pattern===currentPattern()&&seated()&&
       e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
      joinSteps(d.from,d.to);
    }else paintTiles(arpOf(currentPattern()).climb);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])floor.addEventListener(type,endJoin);
  floor.addEventListener('keydown',e=>{
    const i=tiles.indexOf(e.target),j=i+(e.key==='ArrowRight'?1:-1);
    if(!e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key)||i<0||j<0||Math.max(i,j)>=arpTiles(arpOf(currentPattern()).climb))return;
    e.preventDefault();e.stopPropagation();joinSteps(i,j);tiles[j].focus({preventScroll:true});
  });
  // Ready-made floors for the step sequencer. Each replaces all 16 tiles and lets go of any joined steps.
  const FLOORS=[['Clear','................'],['Every 4th step','x...x...x...x...'],['Every other step','x.x.x.x.x.x.x.x.'],['Every step','xxxxxxxxxxxxxxxx']];
  const onFloor=(run,tiles)=>run.tiles===tiles&&!run.joins;
  const floors=FLOORS.map(([words,tiles])=>key($('arkPresets'),words,()=>{if(!onFloor(arpOf(currentPattern()).climb,tiles))build(c=>{c.tiles=tiles;c.joins=0;});},'floor'));
  const fleets=ARP_FLEETS.map(([words],f)=>key($('arkFleets'),words,()=>{if(ARP_WAVES[waveAt()].fleet!==f)pick(f*6);},'fleet'));
  const waves=Array.from({length:6},(_,i)=>key($('arkWaves'),'',()=>pick(ARP_WAVES[waveAt()].fleet*6+i),'wave'));
  $('arkCoin').onclick=()=>{change(a=>{a.on=!a.on;});if(playing)hushHeld();};
  $('arkFire').onclick=()=>{let i;do i=Math.floor(Math.random()*ARP_WAVES.length);while(i===waveAt());pick(i);};
  $('arkEdit').onclick=()=>change(a=>{const {route,speed,octaves,length,tiles}=arpRun(a);a.climb={route,speed,octaves,length,tiles};a.game='climb';});
  // Long chord notes already sounding give way as soon as the coin drops.
  function hushHeld(){for(const v of voices)if(v.rig.inst===inst&&v.time+v.gate>ctx.currentTime+.05)releaseVoice(v);}
  $('arkPrint').onclick=()=>{
    const p=currentPattern(),a=arpOf(p);if(!M.count(p.grid)){status('Draw a chord in the grid first.');return;}
    if(!arpPrints(p)){status('Only 1/8 and 1/16 can be printed, because grid notes start on whole steps.');return;}
    remember();p.arp=readArp(M.clone(a));p.arp.on=false;pattern=p.grid=printArp(p);chosen=null;show(false);render(false);persist();
    status('The run is in the grid as notes. Undo brings back the chord.');
  };
  // Four bars to play with, for a pattern that has no notes.
  $('arkChords').onclick=()=>{
    const p=currentPattern();if(M.count(p.grid))return;remember();p.bars=Math.max(4,p.bars);
    [[50,57,60,65],[53,58,62,69],[53,57,60,64],[48,55,60,64]].forEach((c,bar)=>c.forEach(m=>{p.grid[M.pitch(0,M.HIGH)-m][bar*COLS]={length:COLS,velocity:95};}));
    chosen=null;render(false);persist();status('Four chords are in the grid. Put the coin in and press Play.');
  };
  function show(open){
    if(open===isOpen)return;endPaint();finishFader();isOpen=open;refresh();
    if(open){litTile=-2;requestAnimationFrame(frame);}else hideTip();
    if(!reduced.matches)$('screen').animate([{transform:open?'scale(.9)':'scale(1.05)',opacity:.4},{transform:'none',opacity:1}],{duration:300,easing:'cubic-bezier(.2,.8,.3,1)'});
    $(open?'arkLeave':'arkOpen').focus({preventScroll:true});
  }
  $('arkOpen').onclick=()=>show(true);$('arkLeave').onclick=()=>show(false);
  function refresh(){
    if(isOpen&&!seated())isOpen=false;
    const p=currentPattern();if(!p)return;const a=arpOf(p),run=arpRun(a),climb=a.game==='climb',at=waveAt();
    $('arkOpen').hidden=synthOpen||screenMode==='song';$('arkOpen').classList.toggle('on',a.on);$('arkOpen').lastElementChild.textContent=a.on?(climb?'On':run.name):'Off';
    panel.hidden=$('arkTools').hidden=!isOpen;$('studio').classList.toggle('arcade-open',isOpen);
    if(!isOpen){hideTip();return;}
    $('arkFor').textContent=p.name+' · '+inst.name;$('arkChords').hidden=M.count(p.grid)>0;$('arkPrint').hidden=!M.count(p.grid);$('arkPrint').classList.toggle('resting',!arpPrints(p));
    face.dataset.game=a.game;games.forEach(b=>press(b,b.dataset.game===a.game));press($('arkCoin'),a.on);$('arkCoin').textContent=a.on?'Coin in':'Insert coin';
    ways.forEach((b,i)=>{b.hidden=!climb&&i%4!==2;press(b,climb&&RING[i]===run.route);b.setAttribute('aria-label',climb?ARP_ROUTES[RING[i]][0]:i===2?'Next preset':'Previous preset');});
    $('arkStick').style.setProperty('--frame',climb?RING.indexOf(run.route)+1:0);$('arkRoute').textContent=climb?ARP_ROUTES[run.route][0]:(at+1)+' of '+ARP_WAVES.length;
    speeds.forEach((b,i)=>press(b,i===run.speed));octaves.forEach((b,i)=>press(b,i+1===run.octaves));lengths.forEach((b,i)=>press(b,i===run.length));holds.forEach((b,i)=>press(b,a.hold===!i));
    joinHint.hidden=$('arkPresets').hidden=!climb;paintTiles(run);floors.forEach((b,i)=>press(b,climb&&onFloor(run,FLOORS[i][1])));
    fleets.forEach((b,i)=>press(b,i===ARP_WAVES[at].fleet));waves.forEach((b,i)=>{const w=ARP_WAVES[ARP_WAVES[at].fleet*6+i];b.textContent=w.name;press(b,w.name===a.wave);});
    if(tipOn&&tipFor)fillTip();
  }

  // THE TIPS. With Tips on, pointing at a control explains it. The controls keep working underneath.
  const TIPS={
    glass:()=>arpOf(currentPattern()).game==='climb'?['The tower','Each platform is a note of your chord, low at the bottom and high at the top. Every landing is a note you hear. Gold platforms are the notes you drew. Pink ones are copies in higher octaves.']:
      ['The invaders','Each invader is a note of your chord, low on the left and high on the right. Every hit is a note you hear. A bonus ship at the top is a jump up an octave.'],
    climb:()=>['Phantom Climb','Build your own run. You choose the ghost’s route, the speed and the rhythm.'],
    shoot:()=>['Starfall','The quick way: 24 ready-made runs. Pick one you like, then fine-tune it in Phantom Climb if you want.'],
    coin:()=>['Coin slot','Turns the arpeggiator on and off for this pattern. With the coin out, you hear the chord exactly as you drew it. Try it both ways while the music plays.'],
    way:b=>arpOf(currentPattern()).game==='climb'?[b.getAttribute('aria-label'),{up:'Lowest note to highest, then starts again. The classic.',zigup:'Climbs two, drops back one. Busier than a straight climb.',updown:'Climbs to the top and walks back down. Smooth, good under a melody.',zigdown:'Falls two, climbs back one.',down:'Highest note to lowest. Feels like it is winding down.',
      home:'Returns to the lowest note between every other note. Gives you a bass line and a melody at once.',downup:'Starts at the top, falls, and climbs back.',random:'Never the same twice. Try it with fewer octaves so it stays musical.'}[RING[ways.indexOf(b)]]]:['Joystick','Steps through all 24 presets, one at a time.'],
    octaves:()=>['Octaves','How far the run climbs. 1 stays on the notes you drew. Each step up repeats them an octave higher. For a bass, stay on 1 or 2.'],
    hold:()=>['Hold chord','On: a chord keeps running until your next notes begin, so short notes work too. Off: the run stops as soon as the notes you drew end, so you can leave silences.'],
    speed:()=>['Speed','1/8 is relaxed, 1/16 is the classic, 1/32 is a blur. T means triplets: three notes in the space of two, for a rolling feel. Slow sounds need a slow speed, or a shorter Attack or Swell.'],
    length:()=>['Note length','Short is plucky and leaves space. Long runs each note into the next. If the run sounds muddy, go shorter.'],
    tile:b=>b.matches('.joinLeft,.joinRight')?['Joined steps','One note holds across the connected steps. Tap a step to split the group.']:({x:['Play tile','The ghost lands and you hear a note. Click to make it a gap.'],'.':['Gap','A rest. The ghost waits, and carries on from the same place. Gaps are what turn a stream of notes into a rhythm. Click to make it a spring.'],
      '^':['Spring','Throws this one note up an octave. One or two in a row of 16 are plenty. Click to make it a double.'],'2':['Double','Plays the note twice, quickly, like a drum roll. It works well on the last tile before the row repeats. Click to make it a plain tile.']}[b.dataset.k]).map((t,i)=>i&&b.classList.contains('off')?'Triplets use only the first 12 tiles, so this one is resting.':t),
    floor:b=>[b.textContent,['Empties the floor, a blank canvas. Tap the tiles to draw your own rhythm.','One hit on steps 1, 5, 9 and 13: on the beat.','One hit on every other step.','One hit on every step, a steady stream.'][floors.indexOf(b)]+' It replaces the tiles you had, and Undo brings them back.'],
    fleet:b=>[b.textContent+': '+ARP_FLEETS[fleets.indexOf(b)][1].toLowerCase(),['Even runs that never stop. The safest place to start.','Rhythms full of gaps, good over a straight drum beat.','Long, roomy notes for ballads, strings and the choir.','Fast and wild. Best with short, bright sounds.'][fleets.indexOf(b)]],
    wave:b=>{const w=ARP_WAVES.find(w=>w.name===b.textContent);return [w.name,ARP_ROUTES[w.route][0]+', speed '+ARP_SPEEDS[w.speed][0]+', over '+w.octaves+(w.octaves>1?' octaves':' octave')+', '+ARP_LENGTHS[w.length][0].toLowerCase()+' notes. Click it while the music plays to hear it.'];},
    fire:()=>['Fire','Loads a surprise preset. Keep firing while the music plays until something grabs you. Undo steps back one.'],
    edit:()=>['Open in Phantom Climb','Copies this preset into the tower, where you can change every part of it. It replaces the run you had there.'],
    print:()=>['Print to grid',arpPrints(currentPattern())?'Writes the run into the grid as ordinary notes, so you can change them one by one, and takes the coin out. Undo brings your chord back. A double prints as one note.':'Prints only at 1/8 and 1/16, because grid notes start on whole steps. This run still plays live.'],
    chords:()=>['Starter chords','This pattern has no notes, so there is nothing to climb. This adds four bars of chords for you to try.'],
    leave:()=>['Back to the grid','Your setting stays with this pattern. To change the chords, draw long notes stacked on top of each other in the grid.'],
    tips:()=>['Tips','Click to turn these boxes off.']
  };
  for(const [id,tip] of [['arkTube','glass'],['arkCoin','coin'],['arkFire','fire'],['arkEdit','edit'],['arkPrint','print'],['arkChords','chords'],['arkLeave','leave'],['arkTips','tips']])$(id).dataset.tip=tip;
  for(const l of face.querySelectorAll('.arkLabel'))l.dataset.tip=l.dataset.row;
  let tipOn=false,tipFor=null;try{tipOn=localStorage.getItem('arkadia-tips')==='on';}catch{}
  const box=$('arkTip');
  function hideTip(){tipFor=null;box.hidden=true;}
  function fillTip(){const [title,words]=TIPS[tipFor.dataset.tip](tipFor);box.firstElementChild.textContent=title;box.lastElementChild.textContent=words;}
  function showTip(el){
    if(!tipOn||!isOpen||!el){hideTip();return;}
    tipFor=el;fillTip();box.hidden=false;
    // Beside the control: above it if there is room, or else below, and always inside the window.
    const at=el.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight,inside=el.id==='arkTube',up=at.top-h-12;
    const y=inside?at.top+18:up>=8?up:at.bottom+12,x=Math.max(10,Math.min(innerWidth-w-10,at.left+at.width/2-w/2));
    box.style.left=x+'px';box.style.top=y+'px';box.style.setProperty('--tail',Math.max(18,Math.min(w-18,at.left+at.width/2-x))+'px');box.dataset.side=inside?'none':up>=8?'above':'below';
  }
  const setTips=on=>{tipOn=on;press($('arkTips'),on);try{localStorage.setItem('arkadia-tips',on?'on':'off');}catch{}};setTips(tipOn);
  $('arkTips').onclick=()=>{setTips(!tipOn);showTip($('arkTips'));if(tipOn)status('Tips are on. Point at any control, or tap it, to see what it does.');};
  for(const root of [panel,$('arkTools')]){
    root.addEventListener('pointerover',e=>{const el=e.target.closest('[data-tip]');if(el!==tipFor)showTip(el);});
    root.addEventListener('pointerleave',hideTip);
    root.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))showTip(e.target.closest('[data-tip]'));});
    root.addEventListener('focusout',hideTip);
  }
  addEventListener('scroll',hideTip,{passive:true});
  return {refresh,show,get isOpen(){return isOpen;}};
})();
