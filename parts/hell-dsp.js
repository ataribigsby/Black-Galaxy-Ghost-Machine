'use strict';
// Runs unchanged in the audio worklet, legacy audio callback and offline tests.
// Positions are fractions of a lap. Both riders read the same clock and process in order.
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
    // Two four-stage all-pass networks in quadrature, plus a one-sample delay.
    this.poles=[.402192116,.856171089,.97229095,.99528848,.6923878,.936065432,.988229522,.998748845].map(x=>x*x);
    this.lanes=Array.from({length:2},()=>({
      tape:[new Float32Array(rate*4),new Float32Array(rate*4)],
      slice:[new Float32Array(rate*2),new Float32Array(rate*2)],
      stereo:Array.from({length:2},()=>({
        filter:new Float64Array(8),phase:new Float64Array(17),
        comb:new Float32Array(Math.ceil(.035*rate)),held:0
      })),
      index:0,grain:0,age:0,id:null
    }));
    this.events=[];this.now=0;this.tempo=120;this.fit=1;this.wet=0;this.reset();
  }
  set({course}){
    // Parameter edits arrive as fresh objects. Keep the current filter and
    // recorded stutter slice when the underlying obstacle has not moved.
    for(const l of this.lanes){
      const old=l.id;
      if(old&&this.p?.bars===course.bars){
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
    this.events.length=0;this.beat=0;this.zero=0;this.start=this.now;this.running=false;
    for(const z of this.cross)z.fill(0);
    for(const l of this.lanes){
      l.index=l.age=l.grain=0;l.id=null;
      l.tape[0].fill(0);l.tape[1].fill(0);
    }
  }
  clock(e){
    if(e.stop){this.reset();return}
    if(e.note&&!this.p.restart)return;
    this.events.push(e);this.events.sort((a,b)=>a.t-b.t||Number(!!a.note)-Number(!!b.note));
  }
  time(t){return this.beat+(t-this.start)*(this.speed||this.tempo/60)}
  locate(t){
    while(this.events.length&&this.events[0].t<=t){
      const e=this.events.shift();
      if(e.note){this.zero=this.time(e.t);continue}
      this.start=e.t;this.beat=e.pos;this.tempo=e.bpm;this.fit=e.bars||1;
      this.speed=e.rate||e.bpm/60;
      if(e.first)this.zero=this.beat;
      this.running=true;
    }
    this.length=(this.p.bars||this.fit)*4;
    const laps=(this.time(t)-(this.p.restart?this.zero:0))/this.length;
    this.pos=laps-Math.floor(laps);
  }
  report(){return {pos:this.pos||0,bars:this.length/4||1}}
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
    const depth=this.protection*strength;
    this.left=this.protect(this.cross[0],x,this.left,depth);
    this.right=this.protect(this.cross[1],y,this.right,depth);
  }
  rhythm(o){return o&&(o.kind==='gap'||o.kind==='wash'||o.kind==='triple')}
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
  begin(l,o,period){
    l.id=o;l.age=l.grain=l.phase=l.level=l.reduction=l.hold=0;
    l.period=Math.max(24,Math.round(period));
    l.stride=Math.ceil(l.period/l.slice[0].length);
    for(const s of l.stereo){s.filter.fill(0);s.phase.fill(0);s.held=0}
  }
  run(l,o,x,y){
    const N=l.tape[0].length,i=l.index,L=l.stereo[0],R=l.stereo[1];
    l.tape[0][i]=x;l.tape[1][i]=y;l.index=(i+1)%N;
    if(!o){
      l.id=null;this.strength=0;
      this.left=x;this.right=y;return;
    }
    const t=(this.pos-o.at)/o.width,n=o.count,f=t*n-Math.floor(t*n),wave=.5-.5*Math.cos(f*6.283185);
    const span=this.length*60/this.tempo*o.width,rate=this.sr;
    if(l.id!==o||t<l.last)this.begin(l,o,rate*span/n);
    l.last=t;
    const h=o.height,bite=o.bite,kind=o.kind,d=o.rad||this.p.rad[kind];
    const edge=Math.min(1,t*span*240,(1-t)*span*240);
    let a=x,b=y,amt=edge*h,gate=1;
    const peak=Math.max(Math.abs(x),Math.abs(y));
    l.level+=(peak-l.level)*(peak>l.level?this.attack:this.release);
    if(kind==='rollers'){
      // Soft low band, hot mids, bright edge. The filter follows each hill.
      const g=this.coeff(86*Math.pow(d.cutoff/86,wave)),q=1.25-d.peak*.0106;
      const bass=1+.075*d.bass,mid=1+d.mid*(.12+.36*bite),high=1+d.high*(.05+.18*bite);
      for(let ch=0;ch<2;ch++){
        const z=l.stereo[ch].filter,v=ch?y:x;
        z[2]+=this.bass*(v-z[2]);z[3]+=this.treble*(v-z[3]);
        const split=Math.tanh(z[2]*bass)/bass+.40*Math.tanh((z[3]-z[2])*mid)+.24*Math.tanh((v-z[3])*high);
        const w=this.filter(z,0,split,g,q,0)*(.28+.72*wave);
        if(ch)b=w;else a=w;
      }
      // Stereo-linked compression keeps the resonant peak under control.
      const excess=Math.max(0,Math.max(Math.abs(a),Math.abs(b))/.22-1);
      l.reduction+=(excess-l.reduction)*(excess>l.reduction?this.attack:this.release);
      const gain=(1+d.comp*.004)/(1+d.comp*.009*l.reduction);
      a=.82*Math.tanh(a*gain/.82);b=.82*Math.tanh(b*gain/.82);
    }else if(kind==='whoops'){
      const g=this.coeff(160*Math.pow(d.sweep/160,wave)),q=1.1-.01*d.peak;
      const fold=1+d.fold*(.12+.32*bite),drive=1+d.drive*.11;
      l.phase=(l.phase+d.carrier/rate)%1;
      const ring=1+(Math.sin(6.283185*l.phase)-1)*d.ring*.01;
      for(let ch=0;ch<2;ch++){
        const v=ch?y:x,folded=Math.sin(v*fold);
        const band=this.filter(l.stereo[ch].filter,0,folded,g,q,1);
        const w=.44*Math.tanh((band+.095*folded)*ring*drive);
        if(ch)b=w;else a=w;
      }
    }else if(kind==='pipe'){
      const u=this.vowels[d.from],v=this.vowels[d.to],scale=100/d.throat;
      const g1=this.coeff((u[0]+(v[0]-u[0])*wave)*scale),g2=this.coeff((u[1]+(v[1]-u[1])*wave)*scale);
      const g3=this.coeff((u[2]+(v[2]-u[2])*wave)*scale),q=.32-.24*bite;
      // A band-limited buzz follows the input envelope. No free-running output.
      l.phase=(l.phase+d.pitch/rate)%1;
      const angle=l.phase*6.283185;
      const buzz=(Math.sin(angle)+.5*Math.sin(2*angle)+.33*Math.sin(3*angle))*Math.min(.5,l.level)*d.buzz*.012;
      for(let ch=0;ch<2;ch++){
        const z=l.stereo[ch].filter,raw=ch?y:x;
        const driven=Math.tanh((raw+buzz)*(1+d.drive*.42));
        const voiced=this.filter(z,0,driven,g1,q,1)+.88*this.filter(z,2,driven,g2,q*.72,1)
                     +.50*this.filter(z,4,driven,g3,q*.6,1);
        const w=.54*Math.tanh(2.4*voiced+.08*driven);
        if(ch)b=w;else a=w;
      }
    }else if(kind==='table'){
      const ramp=Math.min(1,f*4,(1-f)*4);
      const g=this.coeff(130*Math.pow(d.center/130,ramp)),q=1.5-d.peak*.014;
      const boost=(Math.pow(10,d.gain/20)-1)*(.5+bite)/(1+d.duck*.12*l.level);
      a=.82*Math.tanh((x+boost*this.filter(L.filter,0,x,g,q,1))/.82);
      b=.82*Math.tanh((y+boost*this.filter(R.filter,0,y,g,q,1))/.82);
    }else if(kind==='wash'){
      const width=Math.min(1,d.width*.01*(1.48-bite)),slope=span*1000/(n*d.edge);
      gate=Math.max(0,Math.min(1,f*slope,(width-f)*slope));
      l.phase=(l.phase+d.carrier/rate)%1;
      const ring=1+d.ring*.01*(Math.cos(l.phase*6.283185)-1);
      a*=ring;b*=ring;
    }else if(kind==='gap'){
      amt=h*Math.min(1,t*span*1000/d.down,(1-t)*span*1000/d.up);
      gate=0;
    }else if(kind==='triple'){
      // Only reverse completed slices. The capture itself is always forward.
      const j=l.age%l.period,k=Math.floor(j/l.stride),rep=Math.floor(l.age/l.period);
      if(!rep&&j%l.stride===0){l.slice[0][k]=x;l.slice[1][k]=y}
      const reverse=rep&&(d.direction===1||d.direction===2&&rep%2);
      const read=reverse?Math.floor((l.period-1-j)/l.stride):k;
      const fade=Math.max(0,Math.min(1,Math.min(j,l.period*d.gate*.01-j)*1000/(d.edge*rate)));
      a=l.slice[0][read]*fade;b=l.slice[1][read]*fade;
    }else if(kind==='gravel'){
      const drive=Math.pow(10,d.clip/20)*(.35+1.35*bite),steps=(1<<(d.bits-1))-1;
      if(l.hold<=0){
        const clip=.4;
        L.held=Math.round(Math.min(1,Math.max(-1,x*drive))*steps)*clip/steps;
        R.held=Math.round(Math.min(1,Math.max(-1,y*drive))*steps)*clip/steps;
        l.hold+=Math.max(1,rate/d.rate);
      }
      l.hold--;a=L.held;b=R.held;
    }else if(kind==='berm'){
      const pan=Math.sin(f*6.283185)*d.width*.01,length=d.delay*.001*rate,travel=d.sweep*.01*wave;
      a=this.comb(L,l.age,x,length*(1+travel),d.feedback*.01)*Math.sqrt(1-pan);
      b=this.comb(R,l.age,y,length*(1+d.sweep*.01-travel),d.feedback*.01)*Math.sqrt(1+pan);
    }else if(kind==='launch'||kind==='drop'){
      const bend=(kind==='drop'?-1:1)*h*f,ratio=Math.pow(2,bend*d.range*(.5+bite)/12);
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
    // Follow the input level so saturation doesn't bring up every quiet tail.
    if(kind==='whoops'||kind==='pipe'||kind==='rollers'){
      const gain=1-(kind==='rollers' ? .038 : .073)/(.08+l.level);
      a*=gain;b*=gain;
    }
    amt*=this.envelope(o.env||this.p.env,t);
    // Ease the crossover in at section boundaries and out at zero depth.
    this.strength=this.rhythm(o)?0:Math.min(edge,amt*10);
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
      this.run(this.lanes[0],A,x,y);
      const strength=this.strength,mix=Math.min(1,this.wet*10);
      if(this.rhythm(B)){
        // The last gate or stutter must cut or capture the clean sub too.
        this.rejoin(x,y,strength);
        this.run(this.lanes[1],B,this.left,this.right);
        this.mix(x,y);
      }else{
        // A gate on the first lane also shapes the clean reference for B.
        const originalL=this.rhythm(A)?x+(this.left-x)*this.wet:x;
        const originalR=this.rhythm(A)?y+(this.right-y)*this.wet:y;
        this.run(this.lanes[1],B,this.left,this.right);
        this.mix(x,y);
        this.rejoin(originalL,originalR,Math.max(strength,this.strength)*mix);
      }
      const active=Math.max(strength,this.strength)*mix;
      out[j]=this.limit(this.left,active);
      if(right)right[j]=this.limit(this.right,active);
    }
  }
}
window.HellDSP=HellDSP;
