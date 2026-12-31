'use strict';
// Runs unchanged in the audio worklet, legacy audio callback and offline tests.
// Positions are fractions of a lap. Both riders read the same clock and process in order.
class HellDSP {
  constructor(rate){
    this.sr=rate;
    this.lanes=Array.from({length:2},()=>({
      tape:[new Float32Array(rate*2),new Float32Array(rate*2)],
      slice:[new Float32Array(rate*2),new Float32Array(rate*2)],
      cut:[0,0],band:[0,0],index:0,grain:0,age:0,id:null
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
    for(const l of this.lanes){
      l.index=l.age=l.grain=0;l.id=null;l.band.fill(0);l.cut.fill(0);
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
  shift(buf,i,g){
    const n=buf.length,f=g<.5?g+.5:g-.5,d=.046*this.sr;
    const u=(i+n-g*d)%n,v=(i+n-f*d)%n,j=u|0,k=v|0;
    const a=buf[j]+(buf[(j+1)%n]-buf[j])*(u-j),b=buf[k]+(buf[(k+1)%n]-buf[k])*(v-k);
    return b+(a-b)*(.5-.5*Math.cos(6.283185*g));
  }
  run(l,o,x,y){
    const N=l.tape[0].length,i=l.index;
    l.tape[0][i]=x;l.tape[1][i]=y;l.index=(i+1)%N;
    if(!o){l.id=null;this.left=x;this.right=y;return}
    const t=(this.pos-o.at)/o.width,n=o.count,f=t*n-Math.floor(t*n),wave=.5-.5*Math.cos(f*6.283185);
    const span=this.length*60/this.tempo*o.width,rate=this.sr;
    if(l.id!==o||t<l.last){
      l.id=o;l.age=0;l.grain=0;l.band.fill(0);l.cut[0]=x;l.cut[1]=y;
      l.period=Math.max(24,Math.round(rate*span/n));
      l.stride=Math.ceil(l.period/N);
    }
    l.last=t;
    const h=o.height,edge=Math.min(1,t*span*240,(1-t)*span*240),kind=o.kind;
    let a=x,b=y,amt=edge*h;
    if(kind==='rollers'||kind==='whoops'||kind==='table'||kind==='pipe'){
      const env=kind==='table'?Math.min(1,f*4,(1-f)*4):wave;
      const vowel=kind==='pipe',rough=kind==='whoops';
      const hz=vowel?260+1680*env:Math.min(9000,(rough?105:72)*Math.pow(67,env));
      const g=Math.tan(Math.PI*Math.min(.41,hz/rate)),q=1.28-o.bite*1.14;
      for(let ch=0;ch<2;ch++){
        const source=ch?y:x;
        const v=Math.tanh(source*(1+o.bite*(rough?7:3)));
        const band=(l.band[ch]+g*(v-l.cut[ch]))/(1+g*(g+q));
        const low=l.cut[ch]+g*band;
        l.band[ch]=2*band-l.band[ch];l.cut[ch]=2*low-l.cut[ch];
        const filtered=(vowel?band*1.3+low*.25:low*(.16+.84*env)) / (1+o.bite*1.65);
        if(ch)b=filtered;else a=filtered;
      }
    }else if(kind==='wash'){
      const gain=Math.max(0,Math.min(1,f*32,(.86-.55*o.bite-f)*32));
      a*=gain;b*=gain;
    }else if(kind==='gap'){a=b=0}
    else if(kind==='triple'){
      // Keep the first slice even after the rolling pitch/echo buffer wraps.
      const j=l.age%l.period,k=Math.floor(j/l.stride);
      if(l.age<l.period&&j%l.stride===0){l.slice[0][k]=x;l.slice[1][k]=y}
      const fade=Math.min(1,j/(.002*rate),(l.period-j)/(.002*rate));
      a=l.slice[0][k]*fade;b=l.slice[1][k]*fade;
    }else if(kind==='gravel'){
      const gain=3+25*o.bite,steps=128>>Math.round(o.bite*5);
      a=Math.round(Math.tanh(x*gain)*steps)/steps*.46;
      b=Math.round(Math.tanh(y*gain)*steps)/steps*.46;
    }else if(kind==='berm'){
      const pan=Math.sin(f*6.283185);
      a*=Math.sqrt(1-pan);b*=Math.sqrt(1+pan);
    }else if(kind==='launch'||kind==='drop'){
      const ratio=Math.pow(2,(kind==='drop'?-1:1)*h*f*(.5+o.bite));
      l.grain=(l.grain+1+(1-ratio)/(.046*rate))%1;
      a=this.shift(l.tape[0],i,l.grain);b=this.shift(l.tape[1],i,l.grain);amt=edge*Math.min(1,h*20);
    }else if(kind==='echo'){
      const j=(i+N-Math.min(N-1,Math.round(rate*60/this.tempo*.375)))%N;
      a+=l.tape[1][j]*.62;b+=l.tape[0][j]*.62;
      l.tape[0][i]=x+l.tape[1][j]*o.bite*.74;l.tape[1][i]=y+l.tape[0][j]*o.bite*.74;
    }
    amt*=this.envelope(o.env||this.p.env,t);
    l.age++;this.left=x+(a-x)*amt;this.right=y+(b-y)*amt;
  }
  process(inputs,outputs){
    const [out,right]=outputs;if(!out)return;
    const left=inputs[0],r=inputs[1]||left,p=this.p;
    let A,B;
    for(let j=0;j<out.length;j++){
      const x=left?left[j]:0,y=r?r[j]:0;
      this.locate(this.now+j/this.sr);
      if(!(j%8)||this.pos<this.prev){
        A=B=null;
        for(const o of p.blocks)if(this.pos>=o.at&&this.pos<o.at+o.width){if(o.lane)B=o;else A=o}
      }
      this.prev=this.pos;
      this.run(this.lanes[0],A&&this.pos<A.at+A.width?A:null,x,y);
      this.run(this.lanes[1],B&&this.pos<B.at+B.width?B:null,this.left,this.right);
      this.wet+=((p.enabled?p.mix:0)-this.wet)*.006;
      out[j]=x+(this.left-x)*this.wet;
      if(right)right[j]=y+(this.right-y)*this.wet;
    }
  }
}
window.HellDSP=HellDSP;
