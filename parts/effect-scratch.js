'use strict';
// SCRATCH YOUR NAME, an effect: its entry in the rack, its sound, then its screen.
window.GhostModules.register({type:'scratch',name:'Scratch Your Name',short:'Scratch',tag:'Draw your own echoes',color:'#f3d3a0',screen:true,card:['mix'],
  params:[['length','Length',.25,8,.05,2,'s'],['grain','Grain',10,400,5,90,'ms'],['colour','Colour',-1,1,.02,0,'octave'],['tail','Tail',0,1,.01,.35,'%'],
    ['low','Low',-12,12,.5,0,'dB'],['mid','Mid',-12,12,.5,0,'dB'],['high','High',-12,12,.5,0,'dB'],['mix','Mix',0,1,.01,.5,'%'],['flow','New line',0,1,1,0,'bool']],
  // The drawing: a list of lines, each a list of [time, loudness] points from 0 to 1.
  extra:{lines:{start:[[[.03,.03],[.92,.95]]],clean(v){
    if(!Array.isArray(v)||v.length>48)throw new Error('Invalid Scratch Your Name drawing.');
    return v.map(line=>{if(!Array.isArray(line)||!line.length||line.length>90)throw new Error('Invalid Scratch Your Name drawing.');
      return line.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw new Error('Invalid Scratch Your Name drawing.');return [p[0],p[1]];});});
  }}},
  create:(audio,params)=>audio.dsp('scratch',params)});

// SCRATCH YOUR NAME: the sound. Every note that arrives sends a "pass" across the drawing.
// Left to right is time, bottom to top is loudness. A line plays a stream of overlapping
// grains (tiny slices of the note); a dot plays exactly one.
// The echo moves slowly through the strong part of the note as the pass crosses the screen.
// flow 0: each new line starts again from the note's first instant.
// flow 1: one long echo runs underneath, and the lines only open and close the door on it.
class GhostScratchDSP {
  constructor(sampleRate){
    this.sr=sampleRate;this.size=Math.ceil(sampleRate*10);
    this.ring=[new Float32Array(this.size),new Float32Array(this.size)];
    this.G=256;this.pos=new Float64Array(this.G);this.rate=new Float32Array(this.G);this.age=new Int32Array(this.G);this.len=new Int32Array(this.G);
    this.gl=new Float32Array(this.G);this.gr=new Float32Array(this.G);
    this.hann=new Float32Array(1025);for(let i=0;i<=1024;i++)this.hann[i]=.5-.5*Math.cos(2*Math.PI*i/1024);
    this.taps=[1553,1933,2473,3109].map(n=>new Float32Array(Math.round(n*sampleRate/48000)));
    this.params={};this.segs=[];this.key=null;this.mix=null;this.reset();
  }
  reset(){
    this.clock=0;this.passes=[];this.count=0;this.fast=0;this.slow=0;this.since=1e9;this.norm=1;this.peak=0;
    for(const r of this.ring)r.fill(0);for(const t of this.taps)t.fill(0);
    this.tapAt=[0,0,0,0];this.damp=[0,0,0,0];this.eq=null;this.eqKey='';this.dcx=[0,0];this.dcy=[0,0];
  }
  // A line that doubles back on itself is cut where it turns, so a loop in a signature
  // becomes two overlapping echoes instead of one confused one.
  static compile(lines){
    const segs=[];
    const add=(pts,origin)=>{
      if(segs.length>=64)return;
      let x0=1,x1=0,top=0;for(const [x,y]of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);top=Math.max(top,y);}
      const pan=[0,-.55,.55,-.28,.28][segs.length%5];
      if(x1-x0<.008){segs.push({dot:true,origin,x0,x1:x0,y:top,pan});return;}
      const p=pts[0][0]<=pts.at(-1)[0]?pts:[...pts].reverse(),env=new Float32Array(129);let j=0;
      for(let i=0;i<=128;i++){
        const x=x0+(x1-x0)*i/128;while(j<p.length-2&&p[j+1][0]<x)j++;
        const a=p[j],b=p[Math.min(j+1,p.length-1)],f=b[0]>a[0]?Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0]))):1;
        env[i]=a[1]+(b[1]-a[1])*f;
      }
      segs.push({dot:false,origin,x0,x1,env,pan});
    };
    for(const line of lines||[]){
      if(!line.length)continue;
      let start=0,dir=0,far=0,origin=1;for(const q of line)origin=Math.min(origin,q[0]);
      for(let i=1;i<line.length;i++){
        const d=line[i][0]-line[far][0];
        if(!dir){if(Math.abs(d)>.008){dir=Math.sign(d);far=i;}}
        else if(d*dir>=0)far=i;
        else if(-d*dir>.008){add(line.slice(start,far+1),origin);start=far;dir=-dir;far=i;}
      }
      add(line.slice(start),origin);
    }
    return segs;
  }
  set(params){
    this.params={...params};if(this.mix===null)this.mix=params.mix;
    const key=JSON.stringify(params.lines);
    if(key!==this.key){
      this.key=key;this.segs=GhostScratchDSP.compile(params.lines);
      // Notes already in flight carry on with the new drawing from where they are.
      for(const p of this.passes)p.next=this.segs.map(s=>{const at=s.x0*this.span();return s.dot&&at<this.clock-p.start?Infinity:at;});
    }
  }
  span(){return this.params.length*this.sr;}
  grain(pass,seg,index,level){
    if(this.count>=this.G)return;
    const p=this.params,g=Math.max(32,Math.round(p.grain/1000*this.sr)),shift=Math.abs(p.colour);
    const lot=seg.dot?(index*.618+.31)%1:Math.random(),rate=lot<shift?(p.colour<0?.5:2):1;
    const have=this.clock-pass.start,span=this.span(),along=Math.max(0,have/span-(p.flow?0:seg.origin));
    let from=pass.onset+along*pass.body+(seg.dot?0:Math.random()*Math.min(have,.025*this.sr));
    if(rate===2)from=Math.min(from,this.clock-g);
    const amp=Math.pow(level,1.7)*(seg.dot?1:1.25),i=this.count++,a=(seg.pan+1)*Math.PI/4;
    this.pos[i]=Math.max(0,from);this.rate[i]=rate;this.age[i]=0;this.len[i]=g;this.gl[i]=amp*Math.cos(a)*1.414;this.gr[i]=amp*Math.sin(a)*1.414;
  }
  tune(){
    const p=this.params,key=p.low+','+p.mid+','+p.high;if(key===this.eqKey)return;this.eqKey=key;
    const make=(type,f,db)=>{
      const A=10**(db/40),w=2*Math.PI*Math.min(f,this.sr*.45)/this.sr,c=Math.cos(w),s=Math.sin(w);let b0,b1,b2,a0,a1,a2;
      if(type==='peak'){const al=s/1.6;b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}
      else{const q=type==='low'?1:-1,al=s/2*Math.SQRT2,r=2*Math.sqrt(A)*al;
        b0=A*((A+1)-q*(A-1)*c+r);b1=q*2*A*((A-1)-q*(A+1)*c);b2=A*((A+1)-q*(A-1)*c-r);
        a0=(A+1)+q*(A-1)*c+r;a1=-q*2*((A-1)+q*(A+1)*c);a2=(A+1)+q*(A-1)*c-r;}
      return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
    };
    const c=[make('low',220,p.low),make('peak',1100,p.mid),make('high',4200,p.high)];
    this.eq=c.map((k,i)=>({k,z:this.eq?this.eq[i].z:[0,0,0,0]}));
  }
  process(input,output){
    const n=output[0]?.length||0;if(!n||this.params.length===undefined)return;
    const p=this.params,sr=this.sr,span=this.span(),L=this.ring[0],R=this.ring[1],size=this.size,segs=this.segs,hann=this.hann;
    this.tune();
    const gap=Math.max(.09*sr,span/16),decay=.3*20**p.tail,step=p.grain/1000*sr/4;
    const back=this.taps.map(t=>10**(-3*t.length/sr/decay)),damp=.55;
    for(let i=0;i<n;i++){
      const left=input[0]?.[i]||0,right=input[1]?.[i]??left,w=this.clock%size;L[w]=left;R[w]=right;
      // Listen for the start of a note.
      const mag=Math.max(Math.abs(left),Math.abs(right));
      this.fast=mag>this.fast?mag:this.fast*(1-1/(.03*sr));this.slow+=(this.fast-this.slow)/(.06*sr);this.since++;
      if(this.since>gap&&this.fast>.004&&(this.fast>this.slow*1.6||!this.passes.length)){
        this.since=0;this.passes.push({start:this.clock,onset:Math.max(0,this.clock-Math.round(.002*sr)),next:segs.map(s=>s.x0*span),body:.06*sr,top:0,open:true});
      }
      // Measure how long the newest note stays strong; that stretch is what the echo travels through.
      const young=this.passes[this.passes.length-1];
      if(young&&young.open){const t=this.clock-young.start;young.top=Math.max(young.top,this.fast);if(t>.6*sr||(t>.06*sr&&this.fast<young.top*.35))young.open=false;else if(t>young.body)young.body=t;}
      if((this.clock&15)===0)for(let k=this.passes.length-1;k>=0;k--){
        const pass=this.passes[k],t=this.clock-pass.start;
        if(t>span){this.passes.splice(k,1);continue;}
        for(let j=0;j<segs.length;j++){
          if(t<pass.next[j])continue;const s=segs[j];
          if(s.dot){pass.next[j]=Infinity;this.grain(pass,s,j,s.y);continue;}
          const f=(t/span-s.x0)/(s.x1-s.x0);if(f>1){pass.next[j]=Infinity;continue;}
          if(f>=0)this.grain(pass,s,j,s.env[Math.round(f*128)]);
          pass.next[j]=Math.max(t,s.x0*span)+step*(.75+Math.random()*.5);
        }
      }
      let a=0,b=0;
      for(let g=this.count-1;g>=0;g--){
        const age=this.age[g],len=this.len[g];
        if(age>=len){const m=--this.count;this.pos[g]=this.pos[m];this.rate[g]=this.rate[m];this.age[g]=this.age[m];this.len[g]=this.len[m];this.gl[g]=this.gl[m];this.gr[g]=this.gr[m];continue;}
        const at=this.pos[g]+age*this.rate[g],whole=Math.floor(at),fr=at-whole,q=whole%size,q2=q+1===size?0:q+1,e=hann[(age/len*1024)|0];
        a+=(L[q]+(L[q2]-L[q])*fr)*e*this.gl[g];b+=(R[q]+(R[q2]-R[q])*fr)*e*this.gr[g];this.age[g]=age+1;
      }
      this.norm+=(1/Math.sqrt(1+.3*Math.max(0,this.passes.length-1))-this.norm)*.0005;a*=this.norm;b*=this.norm;
      // The tail: four short delays feeding each other, a small smoky room.
      if(p.tail>0){
        const y=[0,0,0,0];let sum=0;
        for(let k=0;k<4;k++){this.damp[k]+=(this.taps[k][this.tapAt[k]]*back[k]-this.damp[k])*damp;y[k]=this.damp[k];sum+=y[k];}
        for(let k=0;k<4;k++){const t=this.taps[k];t[this.tapAt[k]]=(k&1?b:a)*.5+y[k]-sum*.5;if(++this.tapAt[k]===t.length)this.tapAt[k]=0;}
        a+=(y[0]+y[2])*p.tail*1.1;b+=(y[1]+y[3])*p.tail*1.1;
      }
      for(const {k,z}of this.eq){
        let v=k[0]*a+z[0];z[0]=k[1]*a-k[3]*v+z[1];z[1]=k[2]*a-k[4]*v;a=v;
        v=k[0]*b+z[2];z[2]=k[1]*b-k[3]*v+z[3];z[3]=k[2]*b-k[4]*v;b=v;
      }
      a=Math.tanh(a);b=Math.tanh(b);this.peak=Math.max(this.peak*.9999,Math.abs(a),Math.abs(b));
      this.mix+=(p.mix-this.mix)*.002;const m=this.mix;
      if(output.length>1){output[0][i]=left*(1-m)+a*m;output[1][i]=right*(1-m)+b*m;}else output[0][i]=(left+right)*.5*(1-m)+(a+b)*.5*m;
      this.clock++;
    }
  }
  report(){const span=this.span();return {heads:this.passes.map(p=>(this.clock-p.start)/span),peak:this.peak};}
}
if(typeof module!=='undefined'&&module.exports)module.exports=GhostScratchDSP;else window.GhostScratchDSP=GhostScratchDSP;

// SCRATCH YOUR NAME: the instrument you open. The hardware is a Blender render; this file adds
// the scratchable screen, turns the knobs, and shows each note crossing the drawing.
(()=>{
  const L=window.GhostLabModel,TYPE='scratch',MAX_LINES=48,MAX_POINTS=90;
  const FACES={
    land:{w:1900,h:960,screen:[92,176,1290,800],keys:[92,834,1198,72],close:[1736,93],knobs:[[1472,218],[1698,218],[1472,406],[1698,406],[1472,594],[1698,594],[1472,782],[1698,782]],r:50},
    port:{w:900,h:1580,screen:[58,196,842,760],keys:[58,796,784,190],close:[812,106],knobs:[[144,1110],[348,1110],[552,1110],[756,1110],[144,1392],[348,1392],[552,1392],[756,1392]],r:66}
  };
  const SHAPES={
    'Swell':[[[.03,.03],[.92,.95]]],
    'Two swells':[[[.03,.03],[.42,.8]],[[.53,.03],[.95,.95]]],
    'Overlap':[[[.02,.03],[.55,.85]],[[.22,.03],[.75,.9]],[[.42,.03],[.96,.95]]],
    'Dots':[.06,.19,.31,.42,.52,.61,.69,.76,.82,.87,.91,.945].map((x,i)=>[[x,.92-i*.066]])
  };
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const image=src=>{const i=new Image();i.src=src;return i;};
  let light;const lit=()=>light||(light=image('media/scratch-light.webp'));
  // Repeatable randomness, so a scratch keeps the same ragged edge every time it is redrawn.
  const seeded=n=>()=>{n=Math.imul(n^n>>>15,2246822519)+0x9E3779B9|0;return ((n^n>>>13)>>>0)/4294967296;};

  // Cut the lines through the lacquer: a mask of ragged strokes, filled with the light beneath.
  function engrave(ctx,lines,w,h,unit){
    const mask=document.createElement('canvas');mask.width=w;mask.height=h;const m=mask.getContext('2d');m.lineCap=m.lineJoin='round';m.strokeStyle=m.fillStyle='#fff';
    lines.forEach((line,n)=>{
      const rnd=seeded(n*7919+line.length*31+Math.round(line[0][0]*1e4)),p=line.map(([x,y])=>[x*w,(1-y)*h]);
      let long=0;for(let i=1;i<p.length;i++)long+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
      if(long<unit*2){
        const [x,y]=p[0];m.beginPath();for(let i=0;i<11;i++){const a=i/11*Math.PI*2,r=unit*(5.5+rnd()*4);m.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}m.fill();
        for(let i=0;i<4;i++){const a=rnd()*6.3,r=unit*(12+rnd()*10);m.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r,unit*1.2,unit*1.2);}return;
      }
      for(let pass=0;pass<4;pass++){
        const ox=(rnd()-.5)*unit*3.4,oy=(rnd()-.5)*unit*3.4;let done=0;m.globalAlpha=pass?.72:1;
        for(let i=1;i<p.length;i++){
          const a=p[i-1],b=p[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(1,Math.ceil(d/(unit*7)));
          for(let s=0;s<steps;s++){
            const u=s/steps,v=(s+1)/steps,t=(done+d*u)/long,taper=Math.min(1,.3+t*8,.2+(1-t)*7);
            m.lineWidth=Math.max(.5,unit*(pass?1.7:5.4)*taper*(.65+rnd()*.7));m.beginPath();
            m.moveTo(a[0]+(b[0]-a[0])*u+ox,a[1]+(b[1]-a[1])*u+oy);m.lineTo(a[0]+(b[0]-a[0])*v+ox+(rnd()-.5)*unit,a[1]+(b[1]-a[1])*v+oy+(rnd()-.5)*unit);m.stroke();
            if(rnd()<.1){const r=unit*(4+rnd()*7),q=rnd()*6.3;m.fillRect(a[0]+(b[0]-a[0])*u+Math.cos(q)*r,a[1]+(b[1]-a[1])*u+Math.sin(q)*r,unit*(.6+rnd()),unit*(.6+rnd()));}
          }
          done+=d;
        }
      }
    });
    m.globalAlpha=1;m.globalCompositeOperation='source-in';
    if(lit().complete&&lit().naturalWidth)m.drawImage(lit(),0,0,w,h);else{m.fillStyle='#ffb45c';m.fillRect(0,0,w,h);}
    ctx.save();ctx.globalAlpha=.75;ctx.filter=`blur(${unit*9}px)`;ctx.drawImage(mask,0,0);ctx.filter=`blur(${unit*2.5}px)`;ctx.drawImage(mask,0,0);ctx.restore();ctx.drawImage(mask,0,0);
  }
  // Drop points that sit on a straight line anyway; keeps project files small.
  function simplify(p,tolerance=.0035){
    if(p.length<3)return p;
    let far=0,at=0;const [a,b]=[p[0],p.at(-1)],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    for(let i=1;i<p.length-1;i++){const d=len?Math.abs(dy*(p[i][0]-a[0])-dx*(p[i][1]-a[1]))/len:Math.hypot(p[i][0]-a[0],p[i][1]-a[1]);if(d>far){far=d;at=i;}}
    return far>tolerance?[...simplify(p.slice(0,at+1),tolerance).slice(0,-1),...simplify(p.slice(at),tolerance)]:[a,b];
  }
  function tidy(p){let t=.0035,out=simplify(p,t);while(out.length>MAX_POINTS)out=simplify(p,t*=1.6);return out;}

  class ScratchPanel {
    constructor(lab){
      this.lab=lab;this.id=null;this.past=[];
      this.root=el('section');this.root.id='scratchPanel';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','Scratch Your Name');
      this.face=el('div','scratch-face');this.root.append(this.face);document.body.append(this.root);
      this.root.addEventListener('pointerdown',e=>{if(e.target===this.root)this.close();});
      document.addEventListener('keydown',e=>{if(e.key==='Escape'&&this.id&&!document.querySelector('dialog[open]')){e.preventDefault();this.close();}});
      window.addEventListener('resize',()=>{if(this.id)this.fit();});
      lit().addEventListener('load',()=>{this.dirty=true;this.thumbs();});
      this.build();
    }
    module(){return this.id&&L.find(this.lab.state,this.id);}
    build(){
      const def=L.types[TYPE],f=this.face;
      this.close_=el('button','scratch-close','×');this.close_.type='button';this.close_.setAttribute('aria-label','Close Scratch Your Name');this.close_.onclick=()=>this.close();
      this.screen=el('div','scratch-screen');this.canvas=el('canvas');this.canvas.tabIndex=0;this.canvas.setAttribute('role','img');
      this.canvas.setAttribute('aria-label','Drawing screen. Left to right is time, bottom to top is loudness. The shape keys below draw for you.');
      this.empty=el('p','scratch-empty','Scratch here');this.loud=el('span','scratch-loud','Loud');this.start=el('span','scratch-start','Note plays');this.end=el('span','scratch-end');
      this.plug=el('div','scratch-plug');this.plug.append(el('span','','Plug in'));
      for(const t of this.lab.keys){const b=el('button','');b.type='button';b.dataset.bus=t;b.onclick=()=>this.lab.plugIn(this.id,t);this.plug.append(b);}
      this.screen.append(this.canvas,this.empty,this.loud,this.start,this.end,this.plug);
      this.keys=el('div','scratch-keys');
      for(const [name,lines]of Object.entries(SHAPES)){const b=el('button','',name);b.type='button';b.onclick=()=>this.replace(L.clone(lines));this.keys.append(b);}
      this.undoKey=el('button','quiet','Undo');this.undoKey.type='button';this.undoKey.setAttribute('aria-label','Undo last scratch');this.undoKey.onclick=()=>{if(this.past.length){this.lab.onBeforeChange();this.write(this.past.pop());}};
      this.wipeKey=el('button','quiet','Wipe');this.wipeKey.type='button';this.wipeKey.onclick=()=>this.replace([]);this.keys.append(this.undoKey,this.wipeKey);
      this.flow=el('div','scratch-flow');this.flow.setAttribute('role','group');this.flow.setAttribute('aria-label','When a new line starts');
      for(const [v,name,tip]of [[0,'Restart','Each new line plays the note again from its beginning'],[1,'One long echo','One echo runs underneath. Gaps silence it, and it carries on']]){
        const b=el('button','',name);b.type='button';b.title=tip;b.dataset.flow=v;b.onclick=()=>{const m=this.module();if(!m||m.params.flow===v)return;this.lab.onBeforeChange();m.params.flow=v;this.lab.engine?.update(this.id,m.params);this.lab.onChange();this.sync();this.lab.status(tip+'.');};this.flow.append(b);
      }
      this.keys.insertBefore(this.flow,this.undoKey);
      f.append(this.close_,this.screen,this.keys);this.knobs=[];
      for(const [key,name,min,max,step,value,unit]of def.params){
        if(key==='flow')continue;
        const wrap=el('label','control scratch-knob'),text=el('span','',name),out=el('output'),s=el('input');Object.assign(s,{type:'range',min,max,step});s.value=value;s.setAttribute('aria-label',name);
        s.addEventListener('pointerdown',()=>this.lab.onBeforeChange());s.addEventListener('keydown',e=>{if(/^(Arrow|Page|Home|End)/.test(e.key))this.lab.onBeforeChange();});
        s.addEventListener('input',()=>{const m=this.module();if(!m)return;m.params[key]=Number(s.value);out.value=this.lab.format(m.params[key],unit);this.lab.engine?.update(this.id,m.params);this.lab.onChange();this.lab.syncCard(this.id);this.labels();});
        wrap.append(text,out,s);f.append(wrap);this.knobs.push({key,unit,s,out,wrap});
      }
      window.bindDials(f);
      const at=e=>{const r=this.canvas.getBoundingClientRect(),c=v=>Math.round(Math.max(0,Math.min(1,v))*1e4)/1e4;return [c((e.clientX-r.left)/r.width),c(1-(e.clientY-r.top)/r.height)];};
      this.canvas.addEventListener('pointerdown',e=>{
        const m=this.module();if(!m||e.button!==0||this.live)return;e.preventDefault();
        if(m.params.lines.length>=MAX_LINES){this.lab.status(`The lacquer holds ${MAX_LINES} scratches. Undo one or wipe it clean.`);return;}
        this.canvas.setPointerCapture(e.pointerId);this.live={id:e.pointerId,pts:[at(e)]};this.dirty=true;
      });
      this.canvas.addEventListener('pointermove',e=>{
        if(this.live?.id!==e.pointerId)return;
        const all=e.getCoalescedEvents?.()||[];for(const p of all.length?all:[e]){const q=at(p),z=this.live.pts.at(-1);if(Math.hypot(q[0]-z[0],q[1]-z[1])>.002)this.live.pts.push(q);}this.dirty=true;
      });
      const finish=e=>{
        if(this.live?.id!==e.pointerId)return;const m=this.module(),pts=this.live.pts;this.live=null;this.dirty=true;if(!m||e.type==='pointercancel')return;
        const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),tap=Math.max(...xs)-Math.min(...xs)<.008&&Math.max(...ys)-Math.min(...ys)<.016;
        this.replace([...m.params.lines,tap?[pts[0]]:tidy(pts)]);
      };
      this.canvas.addEventListener('pointerup',finish);this.canvas.addEventListener('pointercancel',finish);
    }
    replace(lines){const m=this.module();if(!m)return;this.past.push(L.clone(m.params.lines));if(this.past.length>60)this.past.shift();this.lab.onBeforeChange();this.write(lines);}
    write(lines){const m=this.module();m.params.lines=lines;this.lab.engine?.update(this.id,m.params);this.lab.onChange();this.sync();this.thumbs();}
    open(id,from){this.id=id;this.from=from;this.past=[];this.root.hidden=false;document.body.classList.add('scratching');this.fit();this.sync();this.close_.focus({preventScroll:true});this.run();}
    close(){if(!this.id)return;const id=this.id;this.id=null;this.live=null;this.root.hidden=true;document.body.classList.remove('scratching');this.lab.rack.querySelector(`[data-module="${id}"] .scratch-open`)?.focus({preventScroll:true});}
    // Sit between the top bar and the transport, so Play stays in reach.
    fit(){
      const top=Math.max(0,document.querySelector('.top')?.getBoundingClientRect().bottom||0),deck=document.querySelector('.deck')?.getBoundingClientRect(),low=deck&&deck.top>innerHeight*.4?innerHeight-Math.min(deck.top,innerHeight):0;
      Object.assign(this.root.style,{top:top+'px',bottom:low+'px'});
      const w=this.root.clientWidth,h=this.root.clientHeight,kind=w<760?'port':'land',f=FACES[kind],pad=kind==='port'?6:14,u=kind==='port'?(w-pad*2)/f.w:Math.min((w-pad*2)/f.w,Math.max((h-pad*2)/f.h,.46));
      this.u=u;this.face.dataset.kind=kind;const px=v=>v*u+'px',box=(n,[x,y,ww,hh])=>Object.assign(n.style,{left:px(x),top:px(y),width:px(ww),height:px(hh)});
      Object.assign(this.face.style,{width:px(f.w),height:px(f.h)});this.face.style.setProperty('--u',u+'px');
      const [a,b,c,d]=f.screen;box(this.screen,[a,b,c-a,d-b]);box(this.keys,f.keys);Object.assign(this.close_.style,{left:px(f.close[0]),top:px(f.close[1])});
      this.knobs.forEach(({wrap},i)=>{const [x,y]=f.knobs[i];wrap.style.setProperty('--r',px(f.r));Object.assign(wrap.style,{left:px(x),top:px(y)});});
      const dpr=Math.min(2,devicePixelRatio||1);this.canvas.width=Math.round((c-a)*u*dpr);this.canvas.height=Math.round((d-b)*u*dpr);this.dirty=true;
    }
    labels(){const m=this.module();if(m)this.end.textContent=m.params.length.toFixed(1)+' s later';}
    sync(){
      if(!this.id)return;const m=this.module();if(!m){this.close();return;}
      for(const {key,unit,s,out}of this.knobs){s.value=m.params[key];out.value=this.lab.format(m.params[key],unit);}window.syncDials(this.face);
      for(const b of this.flow.children)b.setAttribute('aria-pressed',String(Number(b.dataset.flow)===m.params.flow));
      this.empty.hidden=!!m.params.lines.length||!!this.live;this.undoKey.disabled=!this.past.length;this.wipeKey.disabled=!m.params.lines.length;
      for(const b of this.plug.querySelectorAll('button'))this.lab.dressKey(b,b.dataset.bus,this.id);
      this.plug.hidden=L.sources(this.lab.state.connections).some(t=>L.reaches(this.lab.state.connections,t,this.id));this.labels();this.dirty=true;
    }
    run(){
      if(!this.id)return;requestAnimationFrame(()=>this.run());
      if(document.getElementById('labPanel').hidden){this.close();return;}
      const report=this.lab.engine?.units.get(this.id)?.report?.(),m=this.module();if(!m)return;
      const heads=(report?.heads||[]).filter(h=>h>=0&&h<=1);
      if(this.dirty){
        const w=this.canvas.width,h=this.canvas.height;if(!this.still)this.still=document.createElement('canvas');this.still.width=w;this.still.height=h;
        if(this.live)this.empty.hidden=true;engrave(this.still.getContext('2d'),[...m.params.lines,...(this.live?[this.live.pts]:[])],w,h,w/1198);
      }
      if(!this.dirty&&!heads.length&&!this.moving)return;this.dirty=false;this.moving=heads.length>0;this.paint(heads,m.params.lines);
    }
    paint(heads,lines){
      const g=this.canvas.getContext('2d'),w=this.canvas.width,h=this.canvas.height,u=w/1198;g.clearRect(0,0,w,h);
      g.strokeStyle='#e8d9b81c';g.lineWidth=Math.max(1,u);for(let i=1;i<8;i++){g.beginPath();g.moveTo(w*i/8,h);g.lineTo(w*i/8,h-(i%4?10:20)*u);g.stroke();}
      g.drawImage(this.still,0,0);
      heads.forEach((p,i)=>{
        const x=p*w,fade=Math.min(1,p*20,(1-p)*20)*(heads.length>8?.45:.8),beam=g.createLinearGradient(x-26*u,0,x+3*u,0);
        beam.addColorStop(0,'#aef2dc00');beam.addColorStop(.9,'#aef2dc30');beam.addColorStop(1,'#eafff600');g.globalAlpha=fade;g.fillStyle=beam;g.fillRect(x-26*u,0,29*u,h);g.fillStyle='#eafff69a';g.fillRect(x-u*.7,0,u*1.4,h);
        g.globalAlpha=1;g.globalCompositeOperation='lighter';
        for(const line of lines){
          const spark=(y,size)=>{const Y=(1-y)*h,r=size*u,s=g.createRadialGradient(x,Y,0,x,Y,r);s.addColorStop(0,'#fffbe8');s.addColorStop(.2,'#ffd08acc');s.addColorStop(1,'#ff7a2a00');g.fillStyle=s;g.fillRect(x-r,Y-r,r*2,r*2);};
          if(line.length===1){const d=p-line[0][0];if(d>=0&&d<.03){g.globalAlpha=1-d/.03;spark(line[0][1],46);g.globalAlpha=1;}continue;}
          for(let j=1;j<line.length;j++){const a=line[j-1],b=line[j],lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0]);if(p>=lo&&p<hi)spark(a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0]),30);}
        }
        g.globalCompositeOperation='source-over';
      });
    }
    // The little screen on the rack card shows the same drawing.
    thumb(canvas,lines){const r=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(!r.width)return;canvas.width=r.width*d;canvas.height=r.height*d;engrave(canvas.getContext('2d'),lines,canvas.width,canvas.height,canvas.width/620);}
    thumbs(){for(const m of this.lab.state.modules)if(m.type===TYPE){const c=this.lab.rack.querySelector(`[data-module="${m.id}"] .scratch-open canvas`);if(c)this.thumb(c,m.params.lines);}}
  }
  window.GhostScratchPanel=ScratchPanel;
})();
