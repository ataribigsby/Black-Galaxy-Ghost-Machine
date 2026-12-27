'use strict';
// THE BITCRUSHER'S SOUND. One instance handles both channels, sample by sample.
//   crush   0..1  how damaged. 0 is an untouched copy. The tables spread the audible change evenly over the turn.
//   flavor  0..1  0 = fewer loudness steps (fuzzy), 1 = fewer measurements a second (robotic)
//   kind    0 none, or the floppy disk in the drive (see `kinds`);  corrupt 0..1 how much of it
//   beat    0..1  how far the crush swings with the tempo;  every = which of `spans`, the beats between hits
//   hold    1 while Hold for clean is down
class GhostCrunchDSP{
  // Where each knob sits along its own turn, measured by crunch/cal.py. Run that again after changing the sound.
  tables(){return /*TABLES*/{"crush":[[0.0,0.0159,0.2223,0.5313,0.6047,0.6541,0.6927,0.7257,0.7569,0.781,0.8048,0.8259,0.8451,0.8639,0.882,0.8991,0.916,0.9327,0.9542,0.9772,1.0],[0.0,0.0135,0.0249,0.0652,0.2386,0.3242,0.4596,0.5472,0.6062,0.6495,0.6903,0.7279,0.7631,0.7943,0.8237,0.8499,0.8758,0.9016,0.9271,0.9611,1.0],[0.0,0.0118,0.0208,0.0307,0.0891,0.1384,0.2,0.2734,0.3303,0.3797,0.432,0.4926,0.5446,0.5851,0.6322,0.6886,0.738,0.7912,0.852,0.9076,1.0],[0.0,0.0098,0.0164,0.0239,0.0314,0.0687,0.1188,0.15,0.2065,0.2524,0.2953,0.3331,0.3738,0.4259,0.4764,0.515,0.5673,0.6558,0.7424,0.893,1.0],[0.0,0.0099,0.0166,0.0244,0.0321,0.0768,0.108,0.139,0.1828,0.2398,0.2704,0.3069,0.3437,0.3904,0.4352,0.4748,0.5267,0.6011,0.7617,0.8908,1.0]],"corrupt":{"bit":[0.0,0.0041,0.0091,0.0156,0.0626,0.1078,0.1474,0.1856,0.3205,0.3522,0.3797,0.4068,0.4335,0.5692,0.6028,0.6266,0.6506,0.6758,0.8192,0.8975,1.0],"dust":[0.0,0.2774,0.4239,0.5151,0.5684,0.6154,0.6598,0.7011,0.7405,0.7683,0.7879,0.8073,0.8262,0.8447,0.863,0.8825,0.9046,0.9266,0.9501,0.9752,1.0],"wrap":[0.0,0.0027,0.0049,0.0101,0.0192,0.0589,0.0915,0.116,0.1368,0.1558,0.1767,0.1982,0.2197,0.2438,0.2709,0.3028,0.3372,0.383,0.4741,0.5813,1.0],"one":[0.0,0.0019,0.0035,0.0049,0.007,0.0104,0.0136,0.0169,0.0437,0.08,0.1222,0.1653,0.2063,0.2568,0.3233,0.3968,0.4578,0.5492,0.6655,0.7546,1.0],"clock":[0.0,0.0016,0.0028,0.004,0.0051,0.2179,0.2672,0.3065,0.3446,0.3823,0.418,0.4522,0.4856,0.52,0.5609,0.6057,0.6428,0.6972,0.7809,0.8848,1.0],"scramble":[0.0,0.05,0.1,0.15,0.2,0.25,0.3,0.35,0.4,0.45,0.5,0.55,0.6,0.65,0.7,0.75,0.8,0.85,0.9,0.95,1.0]}}/*END*/;}
  constructor(sampleRate,raw){
    this.sr=sampleRate;this.raw=!!raw;this.T=this.tables();this.at=null;this.now=0;
    this.kinds=['','bit','dust','wrap','one','clock','scramble'];this.spans=[4,2,1,.5,.25];                  // raw: skip the tables (only for measuring them)
    this.p={crush:0,flavor:.5,kind:0,corrupt:0,beat:0,every:2,hold:0};this.bpm=96;this.s=null;
    this.size=Math.ceil(sampleRate*.2);this.reset();
  }
  reset(){
    this.write=0;this.pos=this.pos||0;this.phase=1;this.slow=1;this.seed=1979;this.wander=0;this.wander2=0;this.block=0;this.blockLen=1;this.frames=0;this.now=0;this.t=0;
    this.info={steps:0,rate:0,crush:0,corrupt:0};this.quiet=0;this.held=0;
    this.scopeIn=new Float32Array(1600);this.scopeOut=new Float32Array(1600);this.scopeAt=0;this.since=0;this.peak=0;
    this.ch=[0,1].map(()=>({ring:new Float32Array(this.size),env:0,held:0,acc:0,lp1:0,lp2:0,dc:0,wi:0,wo:0,ei:1e-7,eo:1e-7,gain:1}));
  }
  random(){let n=this.seed;n^=n<<13;n^=n>>>17;n^=n<<5;this.seed=n|0;return (n>>>0)/4294967296;}
  // The studio's clock: the tempo, and when playing, which beat falls at which moment.
  clock(at){if(at.bpm)this.bpm=at.bpm;if('t' in at)this.at=at;}
  meter(){
    if(this.since<this.sr/30)return null;this.since=0;
    const loud=this.peak>.001;this.peak=0;if(!loud)return null;
    const n=1600,x=this.scopeIn,y=this.scopeOut,first=this.scopeAt;           // start the picture where the wave climbs through zero
    let s=0;for(let i=1;i<n-640;i++)if(x[(first+i-1)%n]<=0&&x[(first+i)%n]>0){s=i;break;}
    const a=new Float32Array(320),b=new Float32Array(320);for(let i=0;i<320;i++){a[i]=x[(first+s+2*i)%n];b[i]=y[(first+s+2*i)%n];}
    return {...this.info,x:a,y:b};
  }
  set(p){Object.assign(this.p,p);if(!this.s)this.s={crush:this.p.crush,flavor:this.p.flavor,corrupt:this.p.corrupt,beat:this.p.beat};}
  look(row,x){const at=Math.max(0,Math.min(1,x))*(row.length-1),i=Math.min(row.length-2,at|0);return row[i]+(row[i+1]-row[i])*(at-i);}
  path(knob,flavor){                                    // knob position -> loudness steps each side of silence, and measurements a second
    let t=knob;
    if(!this.raw){const rows=this.T.crush,f=flavor*(rows.length-1),i=Math.min(rows.length-2,f|0);t=this.look(rows[i],knob)*(1-f+i)+this.look(rows[i+1],knob)*(f-i);}
    const bits=Math.min(1,2-2*flavor),time=Math.min(1,2*flavor),floor=flavor>.5?1200-1200*(flavor-.5):1200;
    return [2**(9-9*t*bits),20000*(floor/20000)**(t*time)];
  }
  bad(v,bit){const code=Math.max(-127,Math.min(127,Math.round(v*127)))+128;return ((code^(1<<bit))-128)/127;}
  process(input,output){
    const count=output[0]?.length||0,sr=this.sr,p=this.p,s=this.s,size=this.size,kind=this.kinds[p.kind]||'bit',every=this.spans[p.every]||1;if(!s)return;
    if(this.at){this.bpm=this.at.bpm;this.pos=this.at.pos+(this.now-this.at.t)*this.bpm/60;}
    // Nothing plugged in for a while: rest, but keep time.
    if(input[0]?.length)this.quiet=0;else if((this.quiet+=count)>sr*.3){for(const c of output)c.fill(0);this.pos+=count*this.bpm/60/sr;this.info={steps:0,rate:0,crush:0,corrupt:0};return;}
    const amount=p.kind?p.corrupt:0;
    const glide=1-Math.exp(-1/(.012*sr)),up=1-Math.exp(-1/(.002*sr)),down=1-Math.exp(-1/(.12*sr)),slow=1-Math.exp(-1/(.2*sr)),pole=hz=>1-Math.exp(-2*Math.PI*Math.min(hz,sr*.45)/sr);
    const dcK=pole(18),wK=pole(1800),wanderK=pole(70);
    let steps=512,rate=20000,a=0,lp=1,eff=0;
    for(let i=0;i<count;i++){
      s.crush+=(p.crush-s.crush)*glide;s.flavor+=(p.flavor-s.flavor)*glide;s.corrupt+=(amount-s.corrupt)*glide;this.held+=((p.hold?1:0)-this.held)*glide;s.beat+=(p.beat-s.beat)*glide;
      if(!(i&15)){
        // The beat hits, then lets go. It pulls the crush both above and below the knob, so it works wherever the knob is.
        const turns=this.pos/every,along=turns-Math.floor(turns),hit=along<.02?along/.02:(1-(along-.02)/.98)**1.6;
        const swing=(v,top)=>{const lo=v*(1-s.beat),hi=v+(top-v)*s.beat*.75;return lo+(hi-lo)*hit;};
        eff=s.beat>.001?swing(s.crush,1):s.crush;const cor=s.beat>.001&&s.corrupt>.001?swing(s.corrupt,Math.min(1,s.corrupt*1.3)):s.corrupt;
        [steps,rate]=this.path(eff,s.flavor);a=cor<.002?0:this.raw?cor:this.look(this.T.corrupt[kind],cor);
        lp=pole(18000-9500*Math.min(1,eff*1.2));
      }
      const wetness=Math.min(1,Math.max(eff/.03,a>0?(kind==='scramble'?a/.12:a/.01):0));
      this.wander+=wanderK*((this.random()-.5)-this.wander);this.wander2+=wanderK*(this.wander-this.wander2);
      this.phase+=Math.min(1,(eff>.001?rate:sr)/sr);const take=this.phase>=1;if(take)this.phase%=1;
      this.slow+=.1**a;const tick=this.slow>=1;if(tick)this.slow%=1;      // the one-bit clock, which slows down
      if(kind==='scramble'&&a>0&&this.block>=this.blockLen){this.block=0;this.blockLen=Math.max(24,Math.round(sr*.0012*(50**a)));}
      const shake=kind==='clock'&&a>0?Math.min(size-4,Math.max(0,sr*(.012*Math.min(1,a*4)+this.wander2*a*a*.9))):0;
      for(let c=0;c<output.length;c++){
        const v=this.ch[c],x=input[c]?.[i]??input[0]?.[i]??0;let d=x;
        v.ring[this.write]=x;
        if(shake){let at=this.write-shake;if(at<0)at+=size;const n=at|0,f=at-n;d=v.ring[n%size]*(1-f)+v.ring[(n+1)%size]*f;}
        else if(kind==='scramble'&&a>0){                // small blocks of the last moment, each played backward
          let at=this.write-2*this.block-1;if(at<0)at+=size;const edge=Math.min(this.block,this.blockLen-1-this.block)/Math.min(40,this.blockLen/6);
          d=v.ring[(at+size)%size]*Math.min(1,edge);
        }
        const loud=Math.abs(d);v.env+=(loud>v.env?up:down)*(loud-v.env);
        if(take||(tick&&kind==='one'&&a>0)){
          // Quiet sounds get finer steps, plus a little noise before rounding: they crumble into grain, not silence.
          const scale=Math.max(.0004,v.env)**.8,quiet=v.env/(v.env+.0015);let y=d/scale;
          if(a>0){
            if(kind==='bit'){const at=2.2+4*a,k=Math.min(5,at|0),f=Math.min(1,at-k);y=this.bad(y,k)*(1-f)+this.bad(y,k+1)*f;}
            else if(kind==='dust'){if(this.random()<.0008+.12*a*a)y=this.bad(y,(this.random()*(3+3.9*a))|0)*1.15;}
            else if(kind==='wrap'){y*=1+9*a*a+a;y-=2*Math.floor((y+1)/2);}
            else if(kind==='one'){const stride=.1+.3*a;if(tick){v.acc+=y>v.acc?stride:-stride;v.acc*=.995;}y=v.acc;}
          }
          if(eff>.001)y=Math.round(y*steps+(this.random()-.5)*(1-Math.min(1,Math.abs(y))))/steps;
          v.held=y*scale*quiet;
        }
        v.dc+=dcK*(v.held-v.dc);let w=v.held-v.dc;
        v.lp1+=lp*(w-v.lp1);v.lp2+=lp*(v.lp1-v.lp2);w=v.lp2;
        // Match loudness, counting harsh highs as louder, the way ears do.
        v.wi+=wK*(d-v.wi);v.wo+=wK*(w-v.wo);const li=d+1.2*(d-v.wi),lo=w+1.2*(w-v.wo);
        v.ei+=slow*(li*li-v.ei);v.eo+=slow*(lo*lo-v.eo);
        if(!(i&15))v.gain=Math.max(.15,Math.min(2,Math.sqrt((v.ei+1e-8)/(v.eo+1e-8))));
        const y=x+(w*v.gain-x)*wetness*(1-this.held);output[c][i]=y;
        if(!c){const loud=Math.abs(x);if(loud>this.peak)this.peak=loud;if(!(i&1)){this.scopeIn[this.scopeAt]=x;this.scopeOut[this.scopeAt]=y;this.scopeAt=(this.scopeAt+1)%1600;}}
      }
      if(++this.write===size)this.write=0;this.block++;this.pos+=this.bpm/60/sr;
    }
    this.since+=count;this.info={steps:eff>.001?steps:0,rate:eff>.001?rate:0,crush:eff,corrupt:a};
  }
}
if(typeof module!=='undefined'&&module.exports)module.exports=GhostCrunchDSP;else window.GhostCrunchDSP=GhostCrunchDSP;
