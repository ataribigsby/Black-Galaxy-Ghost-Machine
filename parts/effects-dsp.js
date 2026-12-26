'use strict';
// Shared by AudioWorklet, the compatibility processor, and offline DSP tests.
class GhostDSP {
  constructor(type,sampleRate){
    this.type=type;this.sr=sampleRate;this.params={};this.smooth={};
    this.instrument=type==='flux'||type==='proton';
    this.size=type==='proton'?1:Math.ceil(sampleRate*2);this.ring=[new Float32Array(this.size),new Float32Array(this.size)];
    this.capture=[new Float32Array(this.instrument?1:Math.ceil(sampleRate*.25)),new Float32Array(this.instrument?1:Math.ceil(sampleRate*.25))];
    this.reset();
  }
  reset(){this.write=0;this.recorded=0;this.phase=1;this.held=[0,0];this.clock=0;this.cycle=0;this.sliceLength=1;this.repeatCount=2;this.reverse=false;this.engaged=false;this.low=[0,0];this.dc=[0,0];for(const r of this.ring)r.fill(0);for(const c of this.capture)c.fill(0);
    if(this.instrument){this.initEffect();this.smooth={...this.params};}
  }
  set(params){this.params={...params};if(!Object.keys(this.smooth).length)this.smooth={...params};}
  // Both processors run here in the worklet and in the older browser path.
  // Display values are peaks from the actual heads / beams, never audio samples.
  initEffect(){
    this.tail=false;this.silent=0;this.motion=0;this.peaks=new Float32Array(4);this.frames=0;
    this.integrators=new Float64Array(8);this.prevA=[0,0];this.prevB=[0,0];
    this.damping=1-Math.exp(-2*Math.PI*5700/this.sr);
    this.blockDC=1-Math.exp(-2*Math.PI*25/this.sr);
    this.glide=1-Math.exp(-1/(.014*this.sr));
  }
  meter(){
    if(!this.peaks||this.frames<this.sr/32)return null;
    this.frames=0;
    const [a,b,c,input]=this.peaks;
    this.peaks.fill(0);
    if(!(a+b+c+input>.00001))return null;
    return [a,b,c,input,this.motion];
  }
  tap(buffer,frames){
    let pos=this.write-frames;
    if(pos<0)pos+=this.size;
    if(pos>=this.size)pos=0; // A nearly integral delay can round to the buffer end.
    const index=pos|0,frac=pos-index;
    return buffer[index]+frac*(buffer[index+1===this.size?0:index+1]-buffer[index]);
  }
  flux(input,output,count){
    const s=this.smooth,p=this.params,k=this.glide,levels=this.peaks;
    for(let i=0;i<count;i++){
      s.time+=(p.time-s.time)*k;s.spacing+=(p.spacing-s.spacing)*k;
      s.charge+=(p.charge-s.charge)*k;s.width+=(p.width-s.width)*k;
      s.jump+=(p.jump-s.jump)*k;s.mix+=(p.mix-s.mix)*k;
      const mid=s.time*this.sr*.001,near=mid*(1-s.spacing),far=mid*(1+s.spacing);
      // Two overlapping Hann windows. The moving read points run at 2x
      // and -1x respectively. Even the earliest grain stays behind the writer.
      const span=Math.min(.09*this.sr,mid*.3),q=this.motion,q2=q<.5?q+.5:q-.5;
      const w=.5-.5*Math.cos(2*Math.PI*q),jump=s.jump;
      for(let c=0;c<output.length;c++){
        const x=input[c]?.[i]??input[0]?.[i]??0,buf=this.ring[c];
        let early=0,late=0;
        if(jump<.999999){
          early=(1-jump)*this.tap(buf,near);late=(1-jump)*this.tap(buf,far);
        }
        if(jump>.000001){
          early+=jump*(w*this.tap(buf,near-(q-.5)*span)+(1-w)*this.tap(buf,near-(q2-.5)*span));
          late+=jump*(w*this.tap(buf,far+(q-.5)*2*span)+(1-w)*this.tap(buf,far+(q2-.5)*2*span));
        }
        const center=this.tap(buf,mid),side=output.length===1?0:(c?-1:1)*s.width;
        const wet=.3*((1+side)*early+(1-side)*late)+.4*center;
        this.low[c]+=this.damping*(wet-this.low[c]);
        buf[this.write]=x+s.charge*Math.tanh(this.low[c]);
        output[c][i]=x+(wet-x)*s.mix;
        levels[0]=Math.max(levels[0],Math.abs(early));levels[1]=Math.max(levels[1],Math.abs(center));
        levels[2]=Math.max(levels[2],Math.abs(late));levels[3]=Math.max(levels[3],Math.abs(x));
      }
      this.motion+=1/span;if(this.motion>=1)this.motion-=1;
      if(++this.write===this.size)this.write=0;
    }
    this.frames+=count;
  }
  // Topology-preserving state variable bandpass. Each channel has two
  // independent filters, so mono input gets width without collapsing stereo.
  beam(x,index,g){
    const a=this.integrators,z1=a[index],z2=a[index+1];
    const v1=(z1+g*(x-z2))/(1+g*(g+.72)),v2=z2+g*v1;
    a[index]=2*v1-z1;a[index+1]=2*v2-z2;
    return .72*v1;
  }
  proton(input,output,count){
    const s=this.smooth,p=this.params,k=this.glide,levels=this.peaks;
    const coeff=Math.PI/this.sr,limit=this.sr*.4;
    let power,ga,gb,pan;
    for(let i=0;i<count;i++){
      s.power+=(p.power-s.power)*k;s.focus+=(p.focus-s.focus)*k;s.speed+=(p.speed-s.speed)*k;
      s.arc+=(p.arc-s.arc)*k;s.mix+=(p.mix-s.mix)*k;s.cross+=(p.cross-s.cross)*k;
      // Opposing sweeps orbit Focus. Calculate coefficients at control rate.
      if(!(i&3)){
        const bend=Math.sin(2*Math.PI*this.motion)*s.arc,ratio=2**(bend*2);
        ga=Math.tan(coeff*Math.min(limit,s.focus*.89*ratio));
        gb=Math.tan(coeff*Math.min(limit,s.focus*1.12/ratio));
        power=10**(s.power*.05);pan=.31*bend;
      }
      for(let c=0;c<output.length;c++){
        const x=input[c]?.[i]??input[0]?.[i]??0;
        const v=(.52*x+1.65*this.beam(x,c*4,ga))*power;
        const z=(.38*x+1.9*this.beam(x,c*4+2,gb))*power*.76;
        // Warm saturation against sine folding, sampled at the midpoint too.
        const a=.5*(Math.tanh(v)+Math.tanh((v+this.prevA[c])*.5));
        const b=.5*(Math.sin(3.4*Math.tanh(z))+Math.sin(3.4*Math.tanh((z+this.prevB[c])*.5)));
        this.prevA[c]=v;this.prevB[c]=z;
        const side=output.length===1?0:c?-pan:pan;
        const parallel=(.6+side)*a+(.4-side)*b;
        const crossed=Math.tanh(.78*parallel+2.15*a*b);
        const wet=.36*(parallel+s.cross*(crossed-parallel));
        // Reject the DC component introduced by multiplying the two beams.
        this.dc[c]+=this.blockDC*(wet-this.dc[c]);
        this.low[c]+=this.damping*(wet-this.dc[c]-this.low[c]);
        output[c][i]=x+(this.low[c]-x)*s.mix;
        levels[0]=Math.max(levels[0],Math.abs(a));levels[1]=Math.max(levels[1],Math.abs(b));
        levels[2]=Math.max(levels[2],Math.abs(this.low[c]));levels[3]=Math.max(levels[3],Math.abs(x));
      }
      this.motion+=s.speed/this.sr;if(this.motion>=1)this.motion-=1;
    }
    this.frames+=count;
  }
  process(input,output){
    const count=output[0]?.length||0,p=this.params,s=this.smooth;
    if(this.instrument){
      if(!input[0]?.length&&!this.tail){for(const channel of output)channel.fill(0);return;}
      if(input[0]?.length)this.tail=true;
      if(this.type==='flux')this.flux(input,output,count);else this.proton(input,output,count);
      if(!input[0]?.length){
        this.silent=(this.silent||0)+count;
        if(this.silent>this.sr*(this.type==='flux'?12:1)){this.tail=false;this.silent=0;this.reset();}
      }else this.silent=0;
      return;
    }
    const keys=Object.keys(p);
    for(let i=0;i<count;i++){
      for(const key of keys){if((key==='bits'||key==='repeats'||key==='reverse'))s[key]=p[key];else s[key]+=(p[key]-s[key])*.002;}
      const left=input[0]?.[i]||0,right=input[1]?.[i]??left;
      if(this.type==='crusher'){
        this.phase+=Math.min(1,s.rate/this.sr);const take=this.phase>=1;if(take)this.phase%=1;
        const levels=2**(s.bits-1);
        for(let c=0;c<output.length;c++){const x=c?right:left;if(take)this.held[c]=Math.round(Math.max(-1,Math.min(1,x))*levels)/levels;output[c][i]=x*(1-s.mix)+this.held[c]*s.mix;}
      }else if(this.type==='lofi'){
        this.ring[0][this.write]=left;this.ring[1][this.write]=right;
        const delay=this.sr*(.012+s.wow*(.003*Math.sin(this.clock*2*Math.PI*.6/this.sr)+.0006*Math.sin(this.clock*2*Math.PI*5.7/this.sr)));
        const position=(this.write-delay+this.size)%this.size,base=Math.floor(position),frac=position-base;
        const a=1-Math.exp(-2*Math.PI*Math.min(s.band,this.sr*.45)/this.sr),hp=1-Math.exp(-2*Math.PI*180/this.sr);
        for(let c=0;c<output.length;c++){
          const x=c?right:left,r=this.ring[c],sample=r[base]*(1-frac)+r[(base+1)%this.size]*frac;
          this.low[c]+=a*(sample-this.low[c]);this.dc[c]+=hp*(this.low[c]-this.dc[c]);
          const worn=Math.tanh((this.low[c]-this.dc[c])*(1+s.wear*5))/(1+s.wear*1.8);
          const flutter=1-s.wear*.12*(1+Math.sin(this.clock*2*Math.PI*11/this.sr));
          output[c][i]=x*(1-s.mix)+worn*flutter*s.mix;
        }
      }else if(this.type==='glitch'){
        if(this.cycle<=0){
          this.sliceLength=Math.max(1,Math.min(this.capture[0].length,Math.round(s.slice/1000*this.sr)));this.repeatCount=p.repeats;this.reverse=!!p.reverse;
          this.engaged=this.recorded>=this.sliceLength&&Math.random()<s.chance;
          if(this.engaged)for(let c=0;c<2;c++)for(let j=0;j<this.sliceLength;j++)this.capture[c][j]=this.ring[c][(this.write-this.sliceLength+j+this.size)%this.size];
          this.cycle=this.sliceLength*this.repeatCount;
        }
        const offset=(this.sliceLength*this.repeatCount-this.cycle)%this.sliceLength;
        const edge=Math.min(48,Math.floor(this.sliceLength/8)),window=edge?Math.min(1,offset/edge,(this.sliceLength-1-offset)/edge):1;
        for(let c=0;c<output.length;c++){const x=c?right:left,wet=this.engaged?this.capture[c][this.reverse?this.sliceLength-1-offset:offset]*window:x;output[c][i]=x*(1-s.mix)+wet*s.mix;}
        this.ring[0][this.write]=left;this.ring[1][this.write]=right;this.cycle--;
      }
      this.write=(this.write+1)%this.size;this.recorded=Math.min(this.size,this.recorded+1);this.clock++;
    }
  }
}
if(typeof module!=='undefined'&&module.exports)module.exports=GhostDSP;else window.GhostDSP=GhostDSP;
