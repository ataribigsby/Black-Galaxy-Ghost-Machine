'use strict';
// Runs unchanged in the audio worklet, legacy audio callback and offline tests.
// Positions are fractions of the course. Both riders read the same clock and process in order.
// Dirt is measured against the level of the sound coming in, so a quiet bass gets as filthy as a loud one.
class HellDSP {
  constructor(rate){
    this.sr=rate;
    this.split=Math.tan(Math.PI*110/rate);
    this.cross=[new Float64Array(8),new Float64Array(8)];
    this.bass=1-Math.exp(-6.283185*170/rate);
    this.treble=1-Math.exp(-6.283185*1900/rate);
    this.attack=1-Math.exp(-1/(rate*.003));
    this.release=1-Math.exp(-1/(rate*.085));
    this.glide=1-Math.exp(-1/(rate*.008));
    // Formants in Hz for OO, OH, AH, EH, EE.
    this.vowels=[[310,800,2250],[460,920,2460],[800,1210,2650],[560,1810,2580],[285,2280,3040]];
    this.taps=[.25,.375,.5,.75,1,2];
    // Chop rhythms: which of eight pulses sound. The last one is dealt at random, but always the same way.
    this.chops=['11111111','01010101','10111011','10010010','11011010'].map(x=>[...x].map(Number));
    this.halves=[2,3,4,6,8];
    this.ease=1-Math.exp(-1/(rate*.0025));
    this.fall=1-Math.exp(-1/(rate*.16));
    // Two four-stage all-pass networks in quadrature, plus a one-sample delay.
    this.poles=[.402192116,.856171089,.97229095,.99528848,.6923878,.936065432,.988229522,.998748845].map(x=>x*x);
    this.lanes=Array.from({length:2},()=>({
      tape:[new Float32Array(rate*4),new Float32Array(rate*4)],
      slice:[new Float32Array(rate*2),new Float32Array(rate*2)],
      stereo:Array.from({length:2},()=>({
        filter:new Float64Array(8),phase:new Float64Array(17),
        comb:new Float32Array(Math.ceil(.035*rate)),held:0
      })),
      index:0,grain:0,age:0,wave:0,loud:0,id:null
    }));
    this.events=[];this.now=0;this.tempo=120;this.fit=1;this.wet=0;this.reset();
  }
  set({course}){
    // Parameter edits arrive as fresh objects. Keep the current filter and
    // recorded stutter slice when the underlying obstacle has not moved.
    for(const l of this.lanes){
      const old=l.id;
      if(old&&this.p?.bars===course.bars&&this.p.span===course.span){
        const same=course.blocks.find(o=>o.lane===old.lane&&o.kind===old.kind&&o.at===old.at&&o.width===old.width&&o.count===old.count);
        if(same)l.id=same;
      }
    }
    this.p=course;
    if(this.protection===undefined)this.protection=+course.protect;
  }
  envelope(e,t){
    if(!e)return 1;
    const x=t*100,s=e.sustain*.01;
    if(x<e.attack)return x/e.attack;
    if(x<e.attack+e.decay)return 1+(s-1)*(x-e.attack)/e.decay;
    if(x>100-e.release)return s*(100-x)/e.release;
    return s;
  }
  reset(){
    this.events.length=0;this.beat=this.local=0;this.zero=0;this.start=this.now;this.running=false;
    for(const z of this.cross)z.fill(0);
    for(const l of this.lanes){
      l.index=l.age=l.grain=l.loud=0;l.id=null;
      l.tape[0].fill(0);l.tape[1].fill(0);
    }
  }
  clock(e){
    if(e.stop){this.reset();return}
    if(e.note&&!this.p.restart)return;
    this.events.push(e);this.events.sort((a,b)=>a.t-b.t||Number(!!a.note)-Number(!!b.note));
  }
  since(t){return (t-this.start)*(this.speed||this.tempo/60)}
  time(t){return this.beat+this.since(t)}
  // Two clocks. One counts from the start of the song. The other counts from the start of the
  // pattern that is playing, so a course that follows the pattern always starts where it does.
  locate(t){
    while(this.events.length&&this.events[0].t<=t){
      const e=this.events.shift();
      if(e.note){this.zero=this.time(e.t);continue}
      // When a song goes round, notes that restarted the course go round with it.
      const jump=e.pos-this.time(e.t);
      if(this.running&&Math.abs(jump)>.5)this.zero+=jump;
      this.start=e.t;this.beat=e.pos;this.local=e.at??e.pos;this.tempo=e.bpm;this.fit=e.bars||1;
      this.speed=e.rate||e.bpm/60;
      if(e.first)this.zero=this.beat;
      this.running=true;
    }
    const p=this.p,lap=(p.bars||this.fit)*4;
    // A course shorter than its pattern plays once and then leaves the sound alone.
    this.length=(p.bars||p.span||this.fit)*4;
    const at=p.restart?this.time(t)-this.zero:p.bars?this.time(t):this.local+this.since(t);
    this.pos=(at-Math.floor(at/lap)*lap)/this.length;
  }
  report(){return {pos:Math.min(1,this.pos||0),bars:this.length/4||1}}
  // Two overlapping delay heads give a pitch bend on recorded sounds as well as synths.
  shift(buf,i,g,d){
    const n=buf.length,f=g<.5?g+.5:g-.5;
    const u=(i+n-g*d)%n,v=(i+n-f*d)%n,j=u|0,k=v|0;
    const a=buf[j]+(buf[(j+1)%n]-buf[j])*(u-j),b=buf[k]+(buf[(k+1)%n]-buf[k])*(v-k);
    return b+(a-b)*(.5-.5*Math.cos(6.283185*g));
  }
  // Trapezoidal state-variable sections. Keep the state arrays local to a rider
  // and a channel, including the parallel vocal resonators.
  filter(z,j,x,g,q,mode){
    const band=(z[j]+g*(x-z[j+1]))/(1+g*(g+q)),low=z[j+1]+g*band;
    z[j]=2*band-z[j];z[j+1]=2*low-z[j+1];
    return mode===0?low:mode===1?band*q:x-low-q*band;
  }
  coeff(hz){return Math.tan(Math.PI*Math.min(.42,hz/this.sr))}
  // One stereo Linkwitz–Riley crossover shared by both riders. Splitting
  // after depth and mix avoids summing phase-shifted bass with direct bass.
  protect(z,dry,wet,depth){
    const g=this.split,q=Math.SQRT2;
    const low=this.filter(z,2,this.filter(z,0,dry,g,q,0),g,q,0);
    const high=this.filter(z,6,this.filter(z,4,wet,g,q,2),g,q,2);
    return wet+depth*(low+high-wet);
  }
  rejoin(x,y,strength){
    x*=this.sub;y*=this.sub;
    const depth=this.protection*strength;
    this.left=this.protect(this.cross[0],x,this.left,depth);
    this.right=this.protect(this.cross[1],y,this.right,depth);
  }
  rhythm(o){return !!o&&['gap','wash','triple','launch','drop','wipe','skid'].includes(o.kind)}
  mix(x,y){
    if(this.wet===1)return;
    this.left=x+(this.left-x)*this.wet;
    this.right=y+(this.right-y)*this.wet;
  }
  limit(v,depth){
    // Leave headroom for the parallel bass path on hot, stacked effects.
    const excess=Math.abs(v)-.8;
    return excess>0?v-Math.sign(v)*depth*excess*(1-1/(1+5*excess)):v;
  }
  // Shift each partial by a constant Hz offset, separate from the tape bend.
  sideband(z,x,odd,cos,sin){
    let real=x,imag=x;
    for(let j=0;j<4;j++){
      const i=2*j+odd,k=i+8;
      const a=real*this.poles[j]+z[i],b=imag*this.poles[j+4]+z[k];
      z[i]=a*this.poles[j]-real;z[k]=b*this.poles[j+4]-imag;
      real=a;imag=b;
    }
    const out=real*cos-z[16]*sin;z[16]=imag;
    return out;
  }
  comb(s,age,x,delay,feedback){
    const buf=s.comb,n=buf.length,i=age%n,d=i+n-delay,j=Math.floor(d);
    const tone=age>delay?buf[j%n]+(buf[(j+1)%n]-buf[j%n])*(d-j):0;
    buf[i]=Math.tanh(x+tone*feedback);
    return x*.72+tone*.68;
  }
  // How far through its repeats a section is. Speed up squeezes the later ones together.
  turns(t,n,rush){return rush?n*Math.pow(t,Math.pow(2,rush*.012)):t*n}
  hill(shape,f){return shape===1?f:shape===2?1-f:shape===3?(1-f)*(1-f)*(1-f):shape===4?+(f<.5):.5-.5*Math.cos(6.283185*f)}
  dice(n){const v=Math.sin(n*127.1+3.7)*43758.5453;return v-Math.floor(v)}
  read(buf,i,delay){
    const n=buf.length,d=(i+n-Math.max(0,Math.min(n-2,delay)))%n,j=d|0;
    return buf[j]+(buf[(j+1)%n]-buf[j])*(d-j);
  }
  begin(l,o,period){
    l.id=o;l.age=l.grain=l.phase=l.level=l.hold=l.slotAt=l.wave=0;l.slot=-1;
    l.period=Math.max(24,Math.round(period));
    l.stride=Math.ceil(l.period/l.slice[0].length);
    for(const s of l.stereo){s.filter.fill(0);s.phase.fill(0);s.held=0}
  }
  run(l,o,x,y){
    const N=l.tape[0].length,i=l.index,L=l.stereo[0],R=l.stereo[1];
    l.tape[0][i]=x;l.tape[1][i]=y;l.index=(i+1)%N;
    const peak=Math.max(Math.abs(x),Math.abs(y));
    l.loud+=(peak-l.loud)*(peak>l.loud?this.attack:this.fall);
    this.lean=1;
    if(!o){
      l.id=null;this.strength=0;
      this.left=x;this.right=y;return;
    }
        const t=Math.min(1,(this.pos-o.at)/o.width),n=o.count;
    const h=o.height,bite=o.bite,kind=o.kind,d=o.rad||this.p.rad[kind];
    const turn=Math.min(n-1e-9,this.turns(t,n,d.rush||0)),slot=Math.floor(turn),f=turn-slot;
    const span=this.length*60/this.tempo*o.width,rate=this.sr;
    if(l.id!==o||t<l.last)this.begin(l,o,rate*span/n);
    l.last=t;
    // Random choices hang on the step in the bar, so a longer track deals the same ones.
    const spotInBar=Math.round(o.at*this.length*4)%16;
    if(slot!==l.slot){l.slot=slot;l.slotAt=l.age;l.slotTape=i}
    const edge=Math.min(1,t*span*240,(1-t)*span*240);
    // Even a low obstacle should be heard, so depth rises quickly at first.
    let a=x,b=y,amt=edge*h*(2-h),gate=1;
    const push=.5/(l.loud+.004),back=l.loud*2;
    l.level+=(peak-l.level)*(peak>l.level?this.attack:this.release);
    if(kind==='rollers'){
      // Dirt first, then two low-pass filters in a row that open and slam shut. The volume and the sub pump along.
      const v=l.wave+=(this.hill(d.shape,f)-l.wave)*this.ease;
      const hz=d.floor*Math.pow(Math.max(1,d.cutoff/d.floor),v),g=this.coeff(hz),q=1.25-d.peak*.0109;
      const drive=1+d.drive*(.06+.12*bite),voice=d.voice*.016;
      const g2=this.coeff(330+820*v),g3=this.coeff(2500-1300*v),pump=1-d.dip*.01*(1-v);
      this.lean=1-d.dip*.009*(1-v);
      for(let ch=0;ch<2;ch++){
        const z=l.stereo[ch].filter,u=(ch?y:x)*push,hot=Math.tanh(u*drive)+.3*Math.sin(u*drive*1.7);
        let w=this.filter(z,2,this.filter(z,0,hot,g,q,0),g,1.1,0);
        if(voice)w+=voice*(.35+.65*v)*(this.filter(z,4,hot,g2,.16,1)+.7*this.filter(z,6,hot,g3,.14,1));
        w=1.1*Math.tanh(1.5*w)*pump*back;
        if(ch)b=w;else a=w;
      }
    }else if(kind==='whoops'){
      // The fold deepens as the mouth opens, and three resonances move through it, one of them against the others.
      const v=l.wave+=(this.hill(d.shape,f)-l.wave)*this.ease;
      const fold=1+d.fold*(.05+.11*bite)*(.35+.65*v),q=.62-d.peak*.0054,drive=1.4+d.drive*.075;
      const g1=this.coeff(170*Math.pow(d.sweep*.28/170,v)),g2=this.coeff(430*Math.pow(d.sweep/430,v)),g3=this.coeff(d.sweep*(1.7-.9*v));
      l.phase=(l.phase+d.carrier/rate)%1;
      const ring=1+(Math.sin(6.283185*l.phase)-1)*d.ring*.01,pump=.62+.38*v;
      this.lean=.5+.5*v;
      for(let ch=0;ch<2;ch++){
        const z=l.stereo[ch].filter,u=(ch?y:x)*push,raw=Math.sin(u*fold)+.35*Math.sin(u*fold*2.03);
        const mouth=1.15*this.filter(z,0,raw,g1,q,1)+this.filter(z,2,raw,g2,q*.8,1)+.5*this.filter(z,4,raw,g3,q,1)+.12*raw;
        const w=.95*Math.tanh(mouth*ring*drive)*pump*back;
        if(ch)b=w;else a=w;
      }
    }else if(kind==='pipe'){
      const wave=l.wave+=(this.hill(d.shape,f)-l.wave)*this.ease;
      const u=this.vowels[d.from],v=this.vowels[d.to],scale=100/d.throat;
      const g1=this.coeff((u[0]+(v[0]-u[0])*wave)*scale),g2=this.coeff((u[1]+(v[1]-u[1])*wave)*scale);
      const g3=this.coeff((u[2]+(v[2]-u[2])*wave)*scale),q=.26-.2*bite;
      // A band-limited buzz that is only as loud as the sound coming in.
      l.phase=(l.phase+d.pitch/rate)%1;
      const angle=l.phase*6.283185;
      const buzz=(Math.sin(angle)+.5*Math.sin(2*angle)+.33*Math.sin(3*angle))*d.buzz*.012;
      for(let ch=0;ch<2;ch++){
        const z=l.stereo[ch].filter,raw=(ch?y:x)*push+buzz,driven=Math.tanh(raw*(1+d.drive*.12))+.25*Math.sin(raw*d.drive*.07);
        const voiced=this.filter(z,0,driven,g1,q,1)+.95*this.filter(z,2,driven,g2,q*.72,1)
                     +.55*this.filter(z,4,driven,g3,q*.6,1);
        const w=.66*Math.tanh(2.6*voiced+.05*driven)*back;
        if(ch)b=w;else a=w;
      }
    }else if(kind==='table'){
      const ramp=Math.min(1,f*4,(1-f)*4);
      const g=this.coeff(130*Math.pow(d.center/130,ramp)),q=1.5-d.peak*.014;
      const boost=(Math.pow(10,d.gain/20)-1)*(.5+bite)/(1+d.duck*.12*l.level);
      a=.82*Math.tanh((x+boost*this.filter(L.filter,0,x,g,q,1))/.82);
      b=.82*Math.tanh((y+boost*this.filter(R.filter,0,y,g,q,1))/.82);
    }else if(kind==='wash'){
      const on=d.beat<5?this.chops[d.beat][slot%8]:+(slot===0||this.dice(slot+spotInBar*4+9)>.42);
      // Sample counts keep the cut sharp whatever the tempo.
      const into=(l.age-l.slotAt)*1000/rate,p=Math.pow(2,-(d.rush||0)*.012);
      const width=d.width*10*span*(d.rush?Math.pow((slot+1)/n,p)-Math.pow(slot/n,p):1/n);
      gate=on?Math.max(0,Math.min(1,into/d.edge,d.width>99?1:(width-into)/d.edge)):0;
      if(d.pitch){
        const step=[0,1,0,-1,1,0,-1,1][slot%8]*d.pitch,size=.04*rate;
        l.grain=(l.grain+1+(1-Math.pow(2,step/12))/size)%1;
        a=this.shift(l.tape[0],i,l.grain,size);b=this.shift(l.tape[1],i,l.grain,size);
      }
      if(d.drive){
        const drive=1+d.drive*(.04+.1*bite),m=Math.min(1,d.drive*.02);
        a+=(.8*Math.tanh(a*push*drive)*back-a)*m;b+=(.8*Math.tanh(b*push*drive)*back-b)*m;
      }
    }else if(kind==='gap'){
      amt=h*Math.min(1,t*span*1000/d.down,(1-t)*span*1000/d.up);
      gate=0;
    }else if(kind==='triple'){
      // The first pass records and is heard as it comes. Only the repeats are turned around, bent or crushed.
      const j=l.age-l.slotAt;
      if(j===0){
        const p=Math.pow(2,-(d.rush||0)*.012),at=k=>d.rush?Math.pow(k/n,p):k/n;
        l.turn=Math.max(24,Math.round((at(slot+1)-at(slot))*span*rate));
        if(!slot){l.grab=0;l.period=l.turn;l.stride=Math.ceil(l.period/l.slice[0].length)}
      }
      const k=Math.floor(j/l.stride);
      if(!slot){l.grab=Math.max(l.grab,l.loud);if(j%l.stride===0&&k<l.slice[0].length){l.slice[0][k]=x;l.slice[1][k]=y}}
      else{
        const reverse=d.direction===1||d.direction===2&&slot%2===1;
        const ratio=Math.pow(2,Math.max(-24,Math.min(24,d.pitch*slot))/12);
        const spot=(j*ratio)%l.period,read=Math.min(l.slice[0].length-1,Math.floor((reverse?l.period-1-spot:spot)/l.stride));
        const seam=ratio===1&&l.turn<=l.period?1:Math.min(1,Math.min(spot,l.period-spot)/(ratio*.0015*rate));
        const level=Math.pow(1-d.fade*.007,slot)*seam;
        a=l.slice[0][read];b=l.slice[1][read];
        if(d.dirt){
          const m=d.dirt*.01*slot/Math.max(1,n-1),drive=(1+14*m)*.5/(l.grab+.004),out=1.5*l.grab;
          a+=(out*Math.tanh(a*drive)-a)*m;b+=(out*Math.tanh(b*drive)-b)*m;
        }
        a*=level;b*=level;
      }
      const fade=Math.max(0,Math.min(1,Math.min(j,l.turn*d.gate*.01-j)*1000/(d.edge*rate)));
      // A held note has no edges of its own, so punch gives every repeat one.
      const punch=1+d.punch*.01*(1.7*Math.exp(-4*j/l.turn)-1);
      a*=fade*punch;b*=fade*punch;
    }else if(kind==='wipe'){
      // Each slice draws a card: repeat, reverse, half speed, pitch jump, silence, or nothing. Same dice, same crash.
      const j=l.age-l.slotAt,size=Math.max(24,Math.round(span*rate/n)),seed=d.seed*17+slot*3.1+o.lane*50+spotInBar;
      const go=this.dice(seed)*100<d.chaos,card=this.dice(seed+.37)*100,bend=Math.pow(2,(this.dice(seed+.71)<.5?-1:1)*d.jump/12);
      if(go){
        let delay=0,seam=1;
        if(card<d.cuts)gate=0;
        else if(card<d.cuts+(100-d.cuts)*d.reverse*.01){delay=2*j;seam=Math.min(1,j/(.002*rate))}
        else{
          const kindOf=this.dice(seed+.13),part=Math.max(24,size/this.halves[d.size<5?d.size:Math.floor(this.dice(seed+.53)*5)]);
          if(kindOf<.62){
            const rep=Math.floor(j/part),q=j-rep*part,spot=rep?(q*(rep%2?bend:1))%part:q;
            delay=j-spot;seam=Math.min(1,Math.min(q,Math.max(0,part*.86-q))/(.0015*rate))*(.35+1.1*Math.exp(-3*q/part));
          }else if(kindOf<.8){delay=j*.5;seam=Math.min(1,j/(.002*rate))}
          else{const spot=(j*bend)%size;delay=j+size-spot;seam=Math.min(1,Math.min(spot,size-spot)/(.002*rate))}
        }
        a=this.read(l.tape[0],i,delay)*seam;b=this.read(l.tape[1],i,delay)*seam;
        if(d.dirt){
          const drive=1+d.dirt*(.05+.12*bite),m=Math.min(1,d.dirt*.02);
          a+=(.8*Math.tanh(a*push*drive)*back-a)*m;b+=(.8*Math.tanh(b*push*drive)*back-b)*m;
        }
        const end=Math.min(1,Math.max(0,size-j)/(.002*rate));a*=end;b*=end;
      }
    }else if(kind==='skid'){
      // A hand on the reel. Speed falls to nothing, and the pitch goes with it.
      const j=l.age-l.slotAt,size=Math.max(24,Math.round(span*rate/n)),c=.4+d.grip*.026;
      const stop=size*d.stop*.01*(d.end?.5:1),u=Math.min(1,j/stop);
      let played=stop/(c+1)*(1-Math.pow(1-u,c+1)),speed=Math.pow(1-u,c);
      if(d.end&&j>size*.5){
        const v=Math.min(1,(j-size*.5)/(size*.5));
        speed=v*v;played+=size*.5*v*v*v/3;
      }
      gate=Math.min(1,speed*9)*Math.min(1,j/(.002*rate)+(slot?0:1));
      a=this.read(l.tape[0],i,j-played);b=this.read(l.tape[1],i,j-played);
    }else if(kind==='gravel'){
      const drive=Math.pow(10,d.clip/20)*(.5+1.1*bite)*push,steps=(1<<(d.bits-1))-1;
      if(l.hold<=0){
        const clip=.4*back;
        L.held=Math.round(Math.min(1,Math.max(-1,x*drive))*steps)*clip/steps;
        R.held=Math.round(Math.min(1,Math.max(-1,y*drive))*steps)*clip/steps;
        l.hold+=Math.max(1,rate/d.rate);
      }
      l.hold--;a=L.held;b=R.held;
    }else if(kind==='berm'){
      const wave=.5-.5*Math.cos(f*6.283185),pan=Math.sin(f*6.283185)*d.width*.01,length=d.delay*.001*rate,travel=d.sweep*.01*wave;
      a=this.comb(L,l.age,x,length*(1+travel),d.feedback*.01)*Math.sqrt(1-pan);
      b=this.comb(R,l.age,y,length*(1+d.sweep*.01-travel),d.feedback*.01)*Math.sqrt(1+pan);
    }else if(kind==='launch'||kind==='drop'){
      const part=Math.min(d.steps-1,Math.floor(f*d.steps));
      // Glide, stairs, a zigzag that climbs, a wobble, or a pitch thrown at random on every step.
      const curve=d.move===0?f:d.move===1?part/Math.max(1,d.steps-1):d.move===2?(part%2?1:.5*part/d.steps):d.move===3?.5-.5*Math.cos(6.283185*f*d.steps):this.dice(part+slot*16+spotInBar+.5)*2-1;
      const bend=(kind==='drop'?-1:1)*h*curve,ratio=Math.pow(2,bend*d.range/12);
      const size=d.window*.001*rate;
      l.grain=(l.grain+1+(1-ratio)/size)%1;
      a=this.shift(l.tape[0],i,l.grain,size);b=this.shift(l.tape[1],i,l.grain,size);
      l.phase=(l.phase+1+bend*d.shift/rate)%1;
      const cos=Math.cos(6.283185*l.phase),sin=Math.sin(6.283185*l.phase),mix=d.shift?d.metal*.01:0;
      a+=(this.sideband(L.phase,a,l.age&1,cos,sin)-a)*mix;
      b+=(this.sideband(R.phase,b,l.age&1,cos,sin)-b)*mix;
      amt=edge*Math.min(1,h*20);
    }else if(kind==='echo'){
      const j=(i+N-Math.min(N-1,Math.round(rate*60/this.tempo*this.taps[d.time])))%N;
      const g=1-Math.exp(-6.283185*d.tone/rate),drive=1+d.drive*.08;
      L.filter[0]+=g*(l.tape[1][j]-L.filter[0]);R.filter[0]+=g*(l.tape[0][j]-R.filter[0]);
      const left=Math.tanh(L.filter[0]*drive)/drive,right=Math.tanh(R.filter[0]*drive)/drive;
      a+=left*d.level*.01;b+=right*d.level*.01;
      l.tape[0][i]=x+left*bite*.91;l.tape[1][i]=y+right*bite*.91;
    }
    amt*=this.envelope(o.env||this.p.env,t);
    // Ease the crossover in at section boundaries and out at zero depth.
    this.strength=this.rhythm(o)?0:Math.min(edge,amt*10);
    this.lean=1+(this.lean-1)*amt;
    l.age++;this.left=x*(1-amt)+a*gate*amt;this.right=y*(1-amt)+b*gate*amt;
  }
  process(inputs,outputs){
    const [out,right]=outputs;if(!out)return;
    const left=inputs[0],r=inputs[1]||left,p=this.p,wet=p.enabled?p.mix:0;
    let A,B;
    for(let j=0;j<out.length;j++){
      const x=left?left[j]:0,y=r?r[j]:0;
      this.locate(this.now+j/this.sr);
      if(!(j%8)||this.pos<this.prev){
        A=B=null;
        for(const o of p.blocks)if(this.pos>=o.at&&this.pos<o.at+o.width){if(o.lane)B=o;else A=o}
      }
      this.prev=this.pos;
      this.protection+=(+p.protect-this.protection)*this.glide;
      this.wet+=(wet-this.wet)*.006;
      if(Math.abs(wet-this.wet)<1e-7)this.wet=wet;
      if(A&&this.pos>=A.at+A.width)A=null;
      if(B&&this.pos>=B.at+B.width)B=null;
      this.run(this.lanes[0],A,x,y);const lean=this.lean;
      const strength=this.strength,mix=Math.min(1,this.wet*10);
      if(this.rhythm(B)){
        // The last gate or stutter must cut or capture the clean sub too.
        this.sub=lean;this.rejoin(x,y,strength);
        this.run(this.lanes[1],B,this.left,this.right);
        this.mix(x,y);
      }else{
        // A gate on the first lane also shapes the clean reference for B.
        const originalL=this.rhythm(A)?x+(this.left-x)*this.wet:x;
        const originalR=this.rhythm(A)?y+(this.right-y)*this.wet:y;
        this.run(this.lanes[1],B,this.left,this.right);
        this.mix(x,y);this.sub=1+(lean*this.lean-1)*this.wet;
        this.rejoin(originalL,originalR,Math.max(strength,this.strength)*mix);
      }
      const active=Math.max(strength,this.strength)*mix;
      out[j]=this.limit(this.left,active);
      if(right)right[j]=this.limit(this.right,active);
    }
  }
}
window.HellDSP=HellDSP;
