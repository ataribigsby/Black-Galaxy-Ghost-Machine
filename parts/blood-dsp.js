'use strict';
// Stereo program compressor followed by an independent, tape-inspired nonlinear stage.
window.BloodDSP=class BloodDSP {
  constructor(sr,table=BloodDSP.compile()){
    this.sr=sr;
    const pole=seconds=>1-Math.exp(-1/(sr*seconds));
    this.detector=pole(.009);this.reference=pole(3.5);
    this.attack=pole(.024);this.fast=pole(.125);this.slow=pole(.85);
    this.glide=pole(.012);this.hp=pole(1/(2*Math.PI*95));
    this.bright=pole(1/(2*Math.PI*4200));
    this.memory=pole(.00014*4);this.average=pole(1.2);this.meterPole=pole(.18);
    this.table=table;
    this.reset();
  }
  // J. Chowdhury, Real-Time Physical Modelling for Analog Tape Machines,
  // DAFx 2019, eqs. 18–19 and §4.1 (CC BY 3.0).
  // https://dafx.de/paper-archive/2019/DAFx2019_paper_3.pdf
  // Independent field-domain implementation. h=H/a, m=M/Ms.
  // Compile the AC cycle on the main thread. Index by the two ends of the
  // field ramp, with finer spacing near silence. Retain magnetic history
  // using the local response to a change in starting magnetization.
  static compile(){
    if(this.table)return this.table;
    const model=Object.create(this.prototype);
    model.initChow();
    const data=new Float32Array(129*129*4),rest=new Float64Array(129);
    const field=i=>Math.sign(i-64)*((Math.abs(i-64)/64)**2*10);
    const s={field:0,m:model.rest};
    for(let i=0;i<=128;i++){
      const start=field(i);
      s.field=start;s.m=model.rest;
      for(let k=0;k<10;k++)model.cycle(s,start);
      const base=rest[i]=s.m;
      for(let j=0;j<=128;j++){
        const target=field(j),a=4*(129*i+j);
        s.field=start;s.m=base;
        const avg=model.cycle(s,target),end=s.m;
        s.field=start;s.m=base+.0001;
        const shifted=model.cycle(s,target);
        data[a]=avg-model.zero;data[a+1]=end-model.rest;
        data[a+2]=(shifted-avg)*10000;data[a+3]=(s.m-end)*10000;
      }
      rest[i]-=model.rest;
    }
    return this.table={data,rest,sensitivity:model.sensitivity};
  }
  magnetic(s,field){
    const next=64+Math.sign(field)*Math.sqrt(Math.abs(field)*409.6);
    const i=Math.min(127,s.index|0),j=Math.min(127,next|0);
    const a=4*(129*i+j),x=s.index-i,y=next-j;
    const {data:t,rest}=this.table;
    const memory=s.m-(rest[i]+x*(rest[i+1]-rest[i]));
    const w=(1-x)*(1-y),u=(1-x)*y,v=x*(1-y),z=x*y;
    const mean=w*t[a]+u*t[a+4]+v*t[a+516]+z*t[a+520];
    const end=w*t[a+1]+u*t[a+5]+v*t[a+517]+z*t[a+521];
    const dm=w*t[a+2]+u*t[a+6]+v*t[a+518]+z*t[a+522];
    const de=w*t[a+3]+u*t[a+7]+v*t[a+519]+z*t[a+523];
    s.index=next;s.m=end+memory*de;
    return mean+memory*dm;
  }
  initChow(){
    this.bias=new Float64Array(16);
    for(let i=0;i<15;i++)this.bias[i]=2.4*Math.sin((i+1)*Math.PI/8);
    // Tabulate the Langevin function and derivative away from the audio loop.
    this.curve=new Float64Array(8194);
    for(let i=0;i<=4096;i++){
      const q=i/256,t=q*q;
      if(q<.04){
        this.curve[2*i]=q*(1/3-t/45+2*t*t/945);
        this.curve[2*i+1]=1/3-t/15+2*t*t/189;
      }else{
        const coth=1/Math.tanh(q);
        this.curve[2*i]=coth-1/q;
        this.curve[2*i+1]=1/t-coth*coth+1;
      }
    }
    // Start on the periodic orbit at silence and calibrate small-signal gain.
    const s={field:0,m:0};
    for(let i=0;i<12;i++)this.zero=this.cycle(s,0);
    this.rest=s.m;
    for(let i=0;i<12;i++)this.sensitivity=(this.cycle(s,.001)-this.zero)*1000;
  }
  slope(h,m,dir){
    const coupling=.0016*350/22,q=h+coupling*m;
    const x=Math.abs(q)*256,i=x|0,j=i*2,t=x-i,L=this.curve;
    const error=(q<0?-1:1)*(L[j]+t*(L[j+2]-L[j]))-m;
    const reversible=.17*(L[j+1]+t*(L[j+3]-L[j+1]));
    const irreversible=dir*error>0?.83*error/(dir*.83*27/22-coupling*error):0;
    return (irreversible+reversible)/(1-coupling*reversible);
  }
  cycle(s,target){
    // One AC bias period per host sample. Integrate along each linear
    // field segment by midpoint RK2, then average out the carrier.
    let h=s.field,m=s.m,total=0;
    const step=(target-h)/16;
    for(let i=0;i<16;i++){
      const end=s.field+(i+1)*step+this.bias[i],dh=end-h,dir=dh<0?-1:1;
      const n=Math.max(1,Math.ceil(Math.abs(dh))),d=dh/n;
      for(let j=0;j<n;j++){
        const mid=m+.5*d*this.slope(h,m,dir);
        m+=d*this.slope(h+.5*d,mid,dir);
        h+=d;
      }
      total+=m;
    }
    s.field=target;s.m=m;
    return total/16;
  }
  chow(x,channel,drive){
    const s=channel.ja;
    s.body+=this.bright*(x-s.body);
    const high=x-s.body,hot=x+.46*high,level=drive*2;
    const field=Math.max(-10,Math.min(10,hot*level));
    const delta=this.magnetic(s,field)/(this.table.sensitivity*level)-hot;
    s.loss+=this.bright*(delta-s.loss);
    this.glow=Math.max(this.glow,Math.abs(delta)*this.tape);
    return x+this.tape*(.685*delta+.315*s.loss+this.speed*(.092*channel.low-.105*high));
  }
  color(x,s,drive){
    if(this.blend===0)return this.oxide(x,s,drive);
    const magnetic=this.chow(x,s,drive);
    if(this.blend===1)return magnetic;
    return magnetic*this.blend+this.oxide(x,s,drive)*(1-this.blend);
  }
  reset(){
    this.side=Array.from({length:2},()=>({low:0,body:0,prev:0,mag:0,loss:0,box1:0,box2:0,box3:0}));
    for(const s of this.side)s.ja={body:0,loss:0,index:64,m:0};
    this.energy=this.reduction=this.hold=this.inPower=this.outPower=this.glow=0;
    this.vu=0;this.base=.012;this.match=1;
  }
  set(p){
    this.params=p;
    if(this.amount===undefined){
      this.blend=Number(!!p.chow);
      this.amount=p.compress/10;this.tape=p.tape/10;this.trim=10**(p.output/20);
      this.speed=+p.slow;this.protect=+p.protect;
    }
    this.target=10**(p.output/20);
  }
  // Complementary emphasis, magnetic lag and a smooth knee. Only the nonlinear
  // difference passes through the four-times interpolator and three box filters.
  oxide(x,s,drive){
    s.body+=this.bright*(x-s.body);
    const high=x-s.body,hot=x+.46*high;
    let delta=0;
    for(let j=1;j<=4;j++){
      const v=s.prev+(hot-s.prev)*j*.25;
      s.mag+=this.memory*(v-s.mag);
      const z=(v+.13*(s.mag-v))*drive;
      const error=z/Math.sqrt(1+z*z)/drive-v;
      const a=.5*(error+s.box1);s.box1=error;
      const b=.5*(a+s.box2);s.box2=a;
      delta+=.5*(b+s.box3);s.box3=b;
    }
    s.prev=hot;delta*=.25;
    s.loss+=this.bright*(delta-s.loss);
    this.glow=Math.max(this.glow,Math.abs(delta)*this.tape);
    return x+this.tape*(.685*delta+.315*s.loss+this.speed*(.092*s.low-.105*high));
  }
  process(input,out){
    const p=this.params,L=input[0],R=input[1]||L,A=out[0],B=out[1];
    const l=this.side[0],r=this.side[1],smooth=this.glide;
    for(let i=0;i<A.length;i++){
      const x=Number.isFinite(L?.[i])?L[i]:0,y=Number.isFinite(R?.[i])?R[i]:0;
      this.amount+=smooth*(p.compress/10-this.amount);
      this.tape+=smooth*(p.tape/10-this.tape);
      this.speed+=smooth*(+p.slow-this.speed);this.protect+=smooth*(+p.protect-this.protect);
      this.trim+=smooth*(this.target-this.trim);
      l.low+=this.hp*(x-l.low);r.low+=this.hp*(y-r.low);
      const a=x-this.protect*.84*l.low,b=y-this.protect*.84*r.low;
      const power=(a*a+b*b)*.5;
      this.energy+=this.detector*(power-this.energy);
      // Bound adaptation and freeze the reference in silence to preserve quiet passages.
      if(this.energy>.00001)this.base+=this.reference*(this.energy-this.base);
      const c=this.amount,crest=Math.min(1,Math.max(a*a,b*b)/(this.energy+1e-6)*.08);
      const ref=Math.max(-30,Math.min(-10,10*Math.log10(this.base+1e-10)));
      const over=10*Math.log10(this.energy+1e-10)-(.72*ref-4.6-12*c);
      const knee=over<-6?0:over>6?over:(over+6)**2/24;
      const want=Math.min(12,knee*c*(.43+.15*Math.min(1,knee/12)));
      this.hold+=(want*.8-this.hold)*(want>this.hold?this.fast:this.slow);
      const dest=Math.max(want,this.hold);
      this.reduction+=(dest-this.reduction)*(dest>this.reduction?this.attack*(1+c*.6-crest*.45):this.fast);
      const gain=c<1e-5?1:10**(-this.reduction/20);
      let u=x*gain,v=y*gain;
      this.blend=p.chow?Math.min(1,this.blend+50/this.sr):Math.max(0,this.blend-50/this.sr);
      if(this.tape>1e-5){
        const drive=.45+this.tape*this.tape*5.5;
        u=this.color(u,l,drive);v=this.color(v,r,drive);
      }else{l.prev=u;r.prev=v;}
      this.inPower+=this.average*((x*x+y*y)*.5-this.inPower);
      this.outPower+=this.average*((u*u+v*v)*.5-this.outPower);
      const balance=p.match&&this.inPower>1e-6?Math.min(2,Math.max(.5,Math.sqrt(this.inPower/(this.outPower+1e-12)))):1;
      this.match+=(balance-this.match)*(p.match?this.fast:smooth);
      const g=this.match*this.trim;
      A[i]=u*g;B[i]=v*g;
      this.vu+=this.meterPole*((A[i]*A[i]+B[i]*B[i])*.5-this.vu);
    }
  }
  report(){
    const data={gr:this.reduction,rms:Math.sqrt(this.vu),glow:this.glow,match:this.match};
    this.glow=0;return data;
  }
};
