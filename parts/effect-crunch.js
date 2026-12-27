'use strict';
// GAGGINTOSH, the bitcrusher: its entry in the rack, the card, and the 1984 computer that opens from it.
// The sound is in effect-crunch-dsp.js. Pictures are Blender renders (crunch/build.py), pieces named media/crunch-*.
window.GhostModules.register({type:'crunch',name:'Gaggintosh',tag:'Damage from a 1984 computer',color:'#d9cba6',screen:'crunch',card:['crush','flavor'],maker:'Ghost Computer  •  128K',
  params:[['crush','Crush',0,1,.01,.45,'%','How damaged the sound is'],['flavor','Flavor',0,1,.01,.5,'%','Fuzzy to the left, robotic to the right'],
    ['corrupt','Corrupt',0,1,.01,0,'%'],['beat','Beat',0,1,.01,0,'%'],['every','Every',0,4,1,2,''],['kind','Disk',0,6,1,0,'']],
  create:(audio,params)=>audio.dsp('crunch',params)});

(()=>{
  const L=window.GhostLabModel,TYPE='crunch';
  // In the order of the `kind` number. A project saves the number, so only ever add to the end.
  const DISKS=[null,
    ['Bad Bit','One switch in every number is backward','#2f4f7f'],['Dust','Switches flip at random','#8f2f2a'],['Overflow','Too loud flips to the other side','#c9762a'],
    ['One Bit','Only up or down, nothing between','#3c6b46'],['Shaky Clock','The measuring clock trembles','#5b3f78'],['Scramble','Tiny pieces play backward','#2c2b2e']];
  const BEATS=['Bar','1/2','1/4','1/8','1/16'];                         // the `every` number
  const PRESETS=[['Clean',{crush:0}],['Pocket Console',{crush:.5,flavor:.6}],['Arcade Floor',{crush:.7,flavor:.12}],['Broken Cartridge',{crush:.3,flavor:.35,kind:1,corrupt:.55}],
    ['Radio Ghost',{crush:.18,flavor:.8,kind:4,corrupt:.7}],['Heartbeat',{crush:.4,flavor:.7,beat:.85,every:2}],['Haunted Printer',{crush:.35,flavor:.85,kind:6,corrupt:.5,beat:.6,every:4}]];
  const START={crush:0,flavor:.5,corrupt:0,beat:0,every:2,kind:0};
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const key=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};

  // THE SCREEN: a ghost damaged with the same arithmetic as the sound, then drawn with black and white dots only.
  const SW=318,SH=226,PH=150,PY=22;
  const BAYER=(()=>{let m=[[0]];for(let n=1;n<8;n*=2){const r=[];for(let y=0;y<2*n;y++){r.push([]);for(let x=0;x<2*n;x++)r[y][x]=4*m[y%n][x%n]+[[0,2],[3,1]][y/n|0][x/n|0];}m=r;}return m.map(r=>r.map(v=>(v+.5)/64));})();
  const ghost=Float32Array.from(atob(window.CRUNCH_GHOST),c=>c.charCodeAt(0)/255);
  // What the knobs amount to when nothing is playing: asked of the sound code itself.
  let ruler=null;
  function resting(p){
    ruler||=new window.GhostCrunchDSP(48000);
    const [s,r]=ruler.path(p.crush,p.flavor),name=ruler.kinds[p.kind];
    return {steps:p.crush>.001?s:0,rate:p.crush>.001?r:0,crush:p.crush,corrupt:p.kind&&p.corrupt?ruler.look(ruler.T.corrupt[name],p.corrupt):0};
  }
  function makeScreen(canvas){
    canvas.width=SW;canvas.height=SH;const g=canvas.getContext('2d'),img=g.createImageData(SW,SH);for(let i=3;i<img.data.length;i+=4)img.data[i]=255;
    let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
    const dot=(x,y,v)=>{if(x<0||y<0||x>=SW||y>=SH)return;const i=4*((y|0)*SW+(x|0));img.data[i]=v?238:11;img.data[i+1]=v?243:12;img.data[i+2]=v?248:13;};
    const A=new Float32Array(320),B=new Float32Array(320);
    // q: what the sound is doing right now; kind: the disk; heard: the live wave, or null.
    return (q,kind,heard)=>{
      const block=q.rate?Math.max(1,Math.min(20,(20000/q.rate)**.95)):1,steps=q.steps||512,a=q.corrupt||0,tick=still.matches?1:(performance.now()/90|0);seed=1+tick%997;
      const shift=[];if(kind===5&&a)for(let y=0;y<PH;y++)shift[y]=Math.round((rnd()-.5)*30*a);
      const strip=Math.round(6+34*a);
      for(let y=0;y<PH;y++){let acc=.5;for(let x=0;x<SW;x++){
        let u=Math.floor(Math.floor(x/block)*block+block/2),w=Math.floor(Math.floor(y/block)*block+block/2);
        if(shift.length)u+=shift[w<PH?w:PH-1];
        if(kind===6&&a){const b=Math.floor(u/strip);if((b+(w/18|0))%2||a>.6)u=b*strip+strip-1-u%strip;}
        u=Math.max(0,Math.min(SW-1,u));w=Math.min(PH-1,w);let v=ghost[w*SW+u]*2-1;
        if(a){
          if(kind===3){v*=1+4*a;v-=2*Math.floor((v+1)/2);}
          else if(kind===1){const code=Math.round(v*127)+128,b=Math.min(6,Math.round(2.6+3.6*a));v=((Math.max(1,Math.min(255,code))^(1<<b))-128)/127;}
          else if(kind===2){if(rnd()<.004+.22*a)v=-v;}
          else if(kind===4){const st=.06+.3*a;acc+=v>acc?st:-st;v=acc;}
        }
        v=Math.round(v*steps)/steps;dot(x,y+PY,(v+1)/2>BAYER[y&7][x&7]);
      }}
      for(let y=0;y<PY;y++)for(let x=0;x<SW;x++)dot(x,y,0);
      const top=PY+PH,h=SH-25-top,mid=top+h/2;for(let y=top;y<SH;y++)for(let x=0;x<SW;x++)dot(x,y,y!==top&&y!==top+1);
      let a1=heard?.x,b1=heard?.y;
      if(!a1){                                                          // quiet: a made-up wave, so the knobs still show
        const st=q.steps||512,hop=q.rate?Math.max(1,Math.round(44100/q.rate/2)):1;
        for(let i=0;i<320;i++)A[i]=.6*Math.sin(i*.0592)+.25*Math.sin(i*.118+1);
        for(let i=0;i<320;i++)B[i]=Math.round(A[i-i%hop]*st)/st;a1=A;b1=B;
      }
      let pk=.05;for(let i=0;i<320;i++)pk=Math.max(pk,Math.abs(a1[i]),Math.abs(b1[i]));const gain=(h/2-3)/pk;
      for(let x=0;x<SW;x+=3)dot(x,Math.round(mid-a1[x]*gain),0);
      let p=null;for(let x=0;x<SW;x++){const y=Math.round(mid-b1[x]*gain);for(let j=Math.min(y,p??y);j<=Math.max(y,p??y)+1;j++)dot(x,j,0);p=y;}
      g.putImageData(img,0,0);
    };
  }
  const fresh=(display,now)=>display?.data&&now-display.at<160?display.data:null;

  // THE CARD in the rack: a small live screen and two of the knobs.
  function card(lab,id,box){
    const body=el('div','crunch-body'),open=key('crunch-open','',null),view=el('canvas'),cue=el('span','','Open');
    open.setAttribute('aria-label',`Open ${L.label(id)}`);open.append(view,cue);body.append(open);const draw=makeScreen(view);
    box.addEventListener('click',e=>{if(!e.target.closest('.plug-pair,.module-remove,.control'))lab.crunch.open(id);});
    let last=-1e9,seen='';
    return {box,always:true,
      mount(controls){body.append(controls);box.append(body);},
      paint(p,display,now=performance.now(),force=false){
        if(!lab.crunch||!lab.crunch.root.hidden||!view.clientWidth)return;
        const heard=fresh(display,now),words=JSON.stringify(p);
        if(!force&&(now-last<(heard||words!==seen?90:700)))return;last=now;seen=words;
        draw(heard||resting(p),p.kind,heard);
      }};
  }

  // THE PANEL: the computer, its two control boxes and the shelf of disks, on a 2000 by 1280 sheet.
  class CrunchPanel{
    constructor(lab){
      this.lab=lab;this.id=null;this.preset='';this.said='';this.saidAt=-1e9;this.last=1;this.holding=false;
      this.root=el('section');this.root.id='crunchPanel';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','Gaggintosh');
      this.fitter=el('div','crunch-fitter');const s=this.sheet=el('div','crunch-sheet');this.fitter.append(s);this.root.append(this.fitter);document.body.append(this.root);
      const at=(n,x,y)=>{n.style.left=x+'px';n.style.top=y+'px';s.append(n);return n;};
      for(const [t,x,y,cls]of [['Crush',300,268,'big'],['Flavor',146,742,'mid'],['Corrupt',1700,272,'big'],['Beat',1546,660,'mid'],['clean',142,642,'end'],['wrecked',458,642,'end'],['fuzzy',140,898,'end'],['robotic',464,898,'end']])at(el('div','crunch-word '+cls,t),x,y);
      this.which=at(el('div','crunch-word end'),1700,578);
      // the screen
      const glass=at(el('div','crunch-glass'),682,118);const view=el('canvas');this.draw_=makeScreen(view);
      const menu=el('div','crunch-menu');this.openKey=key('','Presets',e=>{e.stopPropagation();this.menu(this.list.hidden);});this.openKey.setAttribute('aria-expanded','false');
      this.name=el('span');this.list=el('div','crunch-list');this.list.hidden=true;
      for(const [n,p]of PRESETS)this.list.append(key('',n,()=>{this.menu(false);this.edit(m=>Object.assign(m,START,p));this.preset=n;this.saidAt=-1e9;this.sync();}));
      menu.append(this.openKey,this.name,this.list);this.say=el('div','crunch-say');glass.append(view,menu,this.say,el('div','crunch-shine'));
      this.slot=at(key('crunch-slot','',()=>this.eject()),1004,747);this.slot.title='Eject the disk';this.slot.setAttribute('aria-label','Eject the disk');
      this.knobs={};
      for(const [k,name,x,y,r,w,travel]of [['crush','Crush',300,480,150,15,240],['flavor','Flavor',300,850,74,10,170],['corrupt','Corrupt',1700,440,96,11,190],['beat','Beat',1700,756,66,9,170]]){
        const n=at(el('div','crunch-knob'),x-r,y-r);n.style.width=n.style.height=2*r+'px';n.style.setProperty('--w',w+'px');n.append(el('b'));n.tabIndex=0;n.title='Double-click to reset';
        n.setAttribute('role','slider');n.setAttribute('aria-label',name);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);this.knobs[k]=n;this.grip(n,k,travel);
      }
      this.orbit=at(el('div','crunch-now'),300,480);
      this.beats=BEATS.map((name,i)=>{const b=at(key('crunch-key',name,()=>this.edit(p=>{if(p.every===i&&p.beat>0)p.beat=0;else{p.every=i;if(!p.beat)p.beat=.7;}})),1481+i*88,875);b.setAttribute('aria-label','Beat every '+name);return b;});
      this.disks=DISKS.slice(1).map(([name,tip],i)=>{
        const b=at(key('crunch-disk','',()=>this.disk(i+1)),399+i*240.5-97,1063);b.style.setProperty('--i',i);b.title=name+': '+tip;const t=el('span');t.append(...name.split(' ').flatMap((w,j)=>j?[el('br'),w]:[w]));b.append(t);return b;});
      for(const [t,x]of [['Disks of damage',22],['Click the slot to eject',1742]])at(el('div','crunch-wood',t),x,1112);
      // on the wall above the two boxes: which sounds are plugged in, and the comparing key
      this.plugs=at(el('div','crunch-plugs'),50,40);this.plugs.append(el('span','','Plug in'));
      for(const t of lab.keys){const b=key('','',()=>{lab.plugIn(this.id,t);this.sync();});b.dataset.bus=t;this.plugs.append(b);}
      this.clean=at(key('crunch-clean','Hold for clean',null),1520,100);this.clean.title='Hold to hear the sound without Gaggintosh';
      const c=this.clean;c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);this.hold(true);};c.onpointerup=c.onlostpointercapture=c.onblur=()=>this.hold(false);
      c.onkeydown=e=>{if(e.key==='Enter'&&!e.repeat){e.preventDefault();this.hold(true);}};c.onkeyup=()=>this.hold(false);
      this.shut=key('crunch-close','×',()=>this.close());this.shut.setAttribute('aria-label','Close Gaggintosh');this.root.append(this.shut);
      this.root.addEventListener('pointerdown',e=>{if(e.target===this.root)this.close();if(!e.target.closest('.crunch-menu'))this.menu(false);});
      document.addEventListener('keydown',e=>{
        if(e.key!=='Escape'||this.root.hidden||document.querySelector('dialog[open]'))return;e.preventDefault();e.stopImmediatePropagation();
        if(this.list.hidden)this.close();else this.menu(false);
      },true);
      window.addEventListener('resize',()=>{if(!this.root.hidden)this.fit();});
    }
    module(){return this.id&&L.find(this.lab.state,this.id);}
    // Change the settings. With `keep`, the change belongs to a turn that Undo already knows about.
    edit(change,keep=false){
      const m=this.module();if(!m)return;if(!keep)this.lab.onBeforeChange();change(m.params);this.preset='';
      this.lab.engine?.update(m.id,m.params);this.lab.onChange();this.lab.syncCard(m.id);this.sync();
    }
    // Turning Corrupt up with an empty drive brings the last disk, so the knob is never dead.
    set(p,k,v){p[k]=Math.round(Math.max(0,Math.min(1,v))*100)/100;if(k==='corrupt'&&p[k]>0&&!p.kind){p.kind=this.last;this.fly(p.kind,true);}if(k==='flavor'&&!p.crush)this.tell('Turn up Crush to hear Flavor');}
    grip(n,k,travel){
      let h=null;
      n.onpointerdown=e=>{if(e.button)return;e.preventDefault();n.focus({preventScroll:true});n.setPointerCapture(e.pointerId);h={x:e.clientX,y:e.clientY,v:this.module().params[k],moved:false};};
      n.onpointermove=e=>{if(!h)return;const d=e.clientX-h.x+h.y-e.clientY;h.x=e.clientX;h.y=e.clientY;if(!d)return;if(!h.moved){h.moved=true;this.lab.onBeforeChange();}h.v=Math.max(0,Math.min(1,h.v+d/(e.shiftKey?travel*5:travel)));this.edit(p=>this.set(p,k,h.v),true);};
      n.onpointerup=n.onlostpointercapture=()=>{h=null;};
      n.ondblclick=()=>this.edit(p=>this.set(p,k,L.types[TYPE].params.find(q=>q[0]===k)[5]));
      n.addEventListener('keydown',e=>{const d={ArrowUp:.02,ArrowRight:.02,ArrowDown:-.02,ArrowLeft:-.02,PageUp:.1,PageDown:-.1,Home:-1,End:1}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();this.edit(p=>this.set(p,k,p[k]+d));});
    }
    tell(words){this.said=words;this.saidAt=performance.now();}
    disk(kind){
      const p=this.module()?.params;if(!p)return;if(p.kind===kind){this.eject();return;}
      this.edit(m=>{m.kind=kind;if(!m.corrupt)m.corrupt=.45;});this.last=kind;this.fly(kind,true);this.tell(DISKS[kind][1]);
    }
    eject(){const p=this.module()?.params;if(!p?.kind)return;const old=p.kind;this.edit(m=>{m.kind=0;m.corrupt=0;});this.fly(old,false);}
    // A disk goes up into the drive, or comes back to its place on the shelf.
    fly(kind,into){
      const b=this.disks[kind-1],dx=1155-(parseFloat(b.style.left)+97.5),dy=772-parseFloat(b.style.top),q=`translate(${dx}px,${dy}px) scale(1.55,`;
      for(const a of b.getAnimations())a.cancel();
      b.classList.add('flying');
      b.animate([{transform:'none'},{transform:q+'1.2)',offset:.6},{transform:q+'.02)'}],{duration:still.matches?1:520,easing:'ease-in-out',direction:into?'normal':'reverse'}).onfinish=()=>{b.classList.remove('flying');this.drive();};
    }
    // Which disk is in the slot, and the gap it left on the shelf.
    drive(){
      const kind=this.module()?.params.kind||0;
      this.disks.forEach((b,i)=>{b.classList.toggle('gone',i+1===kind);b.setAttribute('aria-pressed',String(i+1===kind));});
      this.slot.hidden=!kind;if(kind)this.slot.style.background=DISKS[kind][2];
    }
    menu(open){this.list.hidden=!open;this.openKey.setAttribute('aria-expanded',String(open));}
    hold(on){const m=this.module();if(!m||on===this.holding)return;this.holding=on;this.clean.setAttribute('aria-pressed',String(on));this.lab.engine?.update(m.id,{...m.params,hold:on?1:0});}
    open(id){
      this.id=id;this.preset='';this.saidAt=-1e9;const p=this.module().params;if(p.kind)this.last=p.kind;
      for(const b of this.disks){for(const a of b.getAnimations())a.cancel();b.classList.remove('flying');}
      this.root.hidden=false;document.body.classList.add('crunching');this.menu(false);this.fit();this.sync();this.knobs.crush.focus({preventScroll:true});this.run();
    }
    close(){if(this.root.hidden)return;this.hold(false);this.root.hidden=true;document.body.classList.remove('crunching');this.lab.rack.querySelector(`[data-module="${this.id}"] .crunch-open`)?.focus({preventScroll:true});this.id=null;}
    // It covers everything but the transport, so Play stays in reach.
    fit(){
      const deck=document.querySelector('.deck')?.getBoundingClientRect(),low=deck&&deck.top>innerHeight*.4?innerHeight-Math.min(deck.top,innerHeight):0;this.root.style.bottom=low+'px';
      const u=Math.max(Math.min((this.root.clientWidth-20)/2000,(this.root.clientHeight-16)/1280),.3);
      this.fitter.style.width=2000*u+'px';this.fitter.style.height=1280*u+'px';this.sheet.style.transform=`scale(${u})`;
      const w=this.root.clientWidth,h=this.root.clientHeight;this.shut.style.left=Math.min(w-24,w/2+1000*u-4)+'px';this.shut.style.top=Math.max(24,h/2-640*u+24)+'px';
    }
    sync(){
      if(this.root.hidden)return;const m=this.module();if(!m){this.close();return;}const p=m.params;
      for(const [k,n]of Object.entries(this.knobs)){n.firstChild.style.transform=`rotate(${-135+270*p[k]}deg)`;n.setAttribute('aria-valuenow',Math.round(p[k]*100));}
      this.beats.forEach((b,i)=>b.setAttribute('aria-pressed',String(p.beat>0&&p.every===i)));
      this.which.textContent=p.kind?DISKS[p.kind][0]:'pick a disk';this.name.textContent=this.preset;
      if(!this.disks.some(b=>b.classList.contains('flying')))this.drive();
      for(const b of this.plugs.querySelectorAll('button'))this.lab.dressKey(b,b.dataset.bus,this.id);
    }
    words(q,p){
      if(this.holding)return 'Clean, for comparing';if(performance.now()-this.saidAt<2600)return this.said;
      if(!L.sources(this.lab.state.connections).some(s=>L.reaches(this.lab.state.connections,s,this.id)))return 'Plug a sound in, top left';
      if(this.lab.state.bypass)return 'The Lab is on Bypass';
      if(!q.steps&&!q.corrupt)return 'Clean. Turn up Crush';if(!q.steps)return DISKS[p.kind]?.[0]+' only';
      return `${Math.max(3,Math.round(2*q.steps)+1)} steps, measured ${(Math.round(q.rate/100)*100).toLocaleString('en-US')}× a second`;
    }
    run(){
      if(this.root.hidden)return;requestAnimationFrame(()=>this.run());const now=performance.now();if(document.getElementById('labPanel').hidden){this.close();return;}if(now-(this.drawn||0)<60)return;this.drawn=now;
      const m=this.module();if(!m)return;const p=m.params,heard=this.holding?null:fresh(this.lab.engine?.units.get(this.id)?.display,now),q=this.holding?{steps:0,rate:0,crush:0,corrupt:0}:heard||resting(p);
      this.draw_(q,p.kind,heard);const words=this.words(q,p);if(this.say.textContent!==words)this.say.textContent=words;
      // With Beat up, an orange light circles the Crush knob to show where the pulse has it.
      const a=(-225+270*q.crush)*Math.PI/180;this.orbit.style.transform=`translate(${177*Math.cos(a)}px,${177*Math.sin(a)}px)`;this.orbit.style.opacity=p.beat>0&&heard?1:0;
    }
  }

  // The clock tells the sound where the beats fall, so Beat lands on them. transport.js calls this on each beat.
  function sync(lab,time,step){lab.engine?.clock({t:time,pos:step/4,bpm});}
  window.GhostCrunch={card,Panel:CrunchPanel,sync};
})();
