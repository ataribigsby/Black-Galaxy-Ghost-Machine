'use strict';
// Shared by AudioWorklet, the compatibility processor, and offline DSP tests.
class GhostDSP {
  constructor(type,sampleRate){
    this.type=type;this.sr=sampleRate;this.params={};this.smooth={};
    this.size=Math.ceil(sampleRate*2);this.ring=[new Float32Array(this.size),new Float32Array(this.size)];
    this.capture=[new Float32Array(Math.ceil(sampleRate*.25)),new Float32Array(Math.ceil(sampleRate*.25))];
    this.reset();
  }
  reset(){this.write=0;this.recorded=0;this.phase=1;this.held=[0,0];this.clock=0;this.cycle=0;this.sliceLength=1;this.repeatCount=2;this.reverse=false;this.engaged=false;this.low=[0,0];this.dc=[0,0];for(const r of this.ring)r.fill(0);for(const c of this.capture)c.fill(0);}
  set(params){this.params={...params};if(!Object.keys(this.smooth).length)this.smooth={...params};}
  process(input,output){
    const count=output[0]?.length||0,p=this.params,s=this.smooth,keys=Object.keys(p);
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
