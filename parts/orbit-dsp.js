'use strict';
// SOULTRON, THE SOUND. One self-contained function, so the same code runs in the audio thread and in tests.
// Up to eight notes, each with its own two engines, filter, envelopes and small imperfections.
function makeOrbit(sampleRate){
  const OS=2,FS=sampleRate*OS,TAU=Math.PI*2,VOICES=8,CREW=5,TICK=16;
  const clamp=(x,a,b)=>x<a?a:x>b?b:x;
  let seed=1979;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  // A cheap, smooth stand-in for tanh.
  const soft=x=>{if(x>3)return 1;if(x<-3)return -1;const q=x*x;return x*(27+q)/(27+9*q);};
  const VOWELS=[[730,1090,2440],[400,1900,2550],[300,870,2240],[530,1840,2480],[570,840,2410]];

  // One wave whose jumps are rounded off, so high notes don't whistle. Runs one sample late.
  class Wave{
    constructor(){this.p=rnd();this.old=0;this.fix=0;}
    at(type,p,w){return type===0?2*p-1:type===1?(p<w?1:-1):type===2?1-4*Math.abs(p-.5):Math.sin(TAU*p);}
    jump(h,d){this.fix+=h*d*d*.5;this.now-=h*(1-d)*(1-d)*.5;}   // d: how long ago the jump was, 0 to 1 samples
    // sync: -1 for none, else how long ago the other engine started over
    step(type,inc,w,sync){
      let p=this.p,n=p+inc;this.now=0;
      if(sync>=0){
        const before=p+inc*(1-sync);let b=before;
        if(b>=1){b-=1;this.edges(type,1,(b+inc*sync)/inc);}
        else if(type===1&&p<w&&b>=w)this.jump(-2,clamp((b-w)/inc+sync,0,1));
        const after=0;this.jump(this.at(type,after,w)-this.at(type,b,w),sync);
        n=inc*sync;if(type===1&&n>=w)this.jump(-2,clamp((n-w)/inc,0,1));
      }else{
        if(type===1&&p<w&&n>=w)this.jump(-2,clamp((n-w)/inc,0,1));
        if(n>=1){n-=1;if(n>=1)n%=1;this.edges(type,0,clamp(n/inc,0,1));if(type===1&&n>=w)this.jump(-2,clamp((n-w)/inc,0,1));}
      }
      this.p=n;const v=this.at(type,n,w),out=this.old+this.fix;
      this.old=v+this.now;this.fix=0;return out;
    }
    edges(type,_,d){d=clamp(d,0,1);if(type===0)this.jump(-2,d);else if(type===1)this.jump(2,d);}
  }
  // jump() writes to the sample before (fix) and the sample now. fix must reach `out`, so edges run before it is read.

  class Voice{
    constructor(i){
      this.i=i;this.a=Array.from({length:CREW},()=>new Wave);this.b=Array.from({length:CREW},()=>new Wave);
      this.subP=0;this.on=false;this.gate=false;this.amp=0;this.stage=3;this.fe=0;this.fs=3;this.age=0;this.pitch=60;this.target=60;this.vel=.8;
      this.z=new Float64Array(8);this.zf=new Float64Array(12);this.born=0;
      // How this voice was "soldered": the same every time, so it has its own personality.
      this.qPitch=rnd()*2-1;this.qTone=rnd()*2-1;this.qTime=rnd()*2-1;this.dr=rnd()*TAU;this.drs=.13+rnd()*.35;
      this.lit=1;this.crack=0;this.sL=0;this.sR=0;
    }
    start(m,vel,time,legato,glide,from){
      this.target=m;if(!glide||from==null)this.pitch=m;else if(!legato)this.pitch=from;
      this.vel=vel;this.gate=true;this.note=m;this.len=time.gate;
      if(!legato){
        this.stage=0;this.fs=0;this.age=0;this.vow=(this.vow|0)+1;this.fresh=!this.on;
        if(!this.on){this.z.fill(0);this.zf.fill(0);this.amp=0;this.fe=0;}
        this.strike=.06+rnd()*.1;this.flick=0;this.dip=.3+rnd()*.5;this.on=true;
      }
    }
    stop(){this.gate=false;this.stage=3;this.fs=3;}
  }

  return class Orbit{
    constructor(){
      this.v=Array.from({length:VOICES},(_,i)=>new Voice(i));this.events=[];this.held=[];this.t=0;this.last=null;this.lfo=0;this.sh=0;this.shNext=0;
      this.p=null;this.cut=null;this.level=0;this.bpm=112;this.count=0;
      this.h={x:new Float64Array(64),i:0};this.fir=this.halfband();
      this.ring=[new Float64Array(64),new Float64Array(64)];this.ri=0;
      this.chL=new Float32Array(4096);this.chR=new Float32Array(4096);this.ci=0;this.cp=0;this.hz=[0,0,0,0];this.dc=[0,0,0,0];
    }
    halfband(){const n=31,f=[];let s=0;for(let i=0;i<n;i++){const x=i-15,w=.42+.5*Math.cos(Math.PI*x/16)+.08*Math.cos(2*Math.PI*x/16),y=(x?Math.sin(Math.PI*x*.46)/(Math.PI*x):.46)*w;f.push(y);s+=y;}return f.map(y=>y/s);}
    set(p){
      // Mono uses a held-note stack, chords use independent release times.
      // Retire voices from the previous allocator without discarding scheduled notes.
      if(this.p&&Boolean(this.p.play)!==Boolean(p.play)){
        this.held=[];this.last=null;
        for(const v of this.v)if(v.on){v.stop();v.cutoff=true;}
      }
      // Tuning and stereo position only change when a control moves.
      const crew=clamp(Math.round(p.crew),1,CREW),spread=p.spread;
      this.unison=Array.from({length:crew},(_,c)=>{
        const o=crew>1?c/(crew-1)*2-1:0;
        return {det:1+o*spread*spread*.028+(c&1?.0004:0)*(crew>1),
          second:crew>1?1+o*spread*spread*.031:1,pan:o*Math.min(1,spread*2.2)*.8};
      });
      this.p=p;
    }
    // time and gate in seconds on the audio clock
    note(midi,time,gate,vel,id){const e={midi,time,gate,vel,id,off:time+gate};let i=this.events.length;while(i&&this.events[i-1].time>time)i--;this.events.splice(i,0,e);}
    // Cut one note short, whether it is sounding or still waiting its turn.
    cancel(id){
      this.events=this.events.filter(e=>e.id!==id);const held=this.held.length;this.held=this.held.filter(e=>e.id!==id);
      for(const v of this.v)if(v.on&&v.id===id){
        if(held&&this.held.length&&v===this.v[0])this.resumeHeld(v);
        else{v.stop();v.cutoff=true;}
      }
    }
    resumeHeld(v){
      const e=this.held[this.held.length-1];
      v.id=e.id;v.target=v.note=this.last=e.midi;v.vel=e.vel/127;
      if(!this.p.glide)v.pitch=e.midi;
    }
    hush(){this.events=[];this.held=[];for(const v of this.v)v.stop(),v.cutoff=true;}
    release(){for(const v of this.v)if(v.gate)v.stop();this.events=[];this.held=[];}
    begin(e){
      const p=this.p,mode=p.play|0,vel=e.vel/127;this.count++;
      if(mode===0){
        let v=this.v.find(v=>!v.on)||[...this.v].sort((a,b)=>(a.gate-b.gate)||(a.born-b.born))[0];
        v.start(e.midi,vel,e,false,p.glide,this.last);v.id=e.id;v.born=this.count;v.off=e.off;v.cutoff=false;
      }else{
        const v=this.v[0],busy=this.held.length>0&&v.on&&v.gate;
        for(const o of this.v)if(o!==v&&o.gate)o.stop();
        v.start(e.midi,vel,e,mode===2&&busy,(mode===2&&!busy)?0:p.glide,v.on?v.pitch:this.last);v.off=1e9;v.id=e.id;v.born=this.count;v.cutoff=false;
        this.held.push(e);
      }
      this.last=e.midi;
    }
    ends(now){
      if((this.p.play|0)===0){for(const v of this.v)if(v.gate&&now>=v.off)v.stop();}
      else if(this.held.length){
        const top=this.held[this.held.length-1],n=this.held.length;this.held=this.held.filter(e=>now<e.off);
        if(this.held.length!==n){const v=this.v[0],nt=this.held[this.held.length-1];if(!nt)v.stop();else if(nt!==top)this.resumeHeld(v);}
      }
    }
    // Fill left and right, starting at `time` seconds.
    run(L,R,time){
      const N=L.length,p=this.p;if(!p){L.fill(0);R.fill(0);return;}
      for(let i=0;i<N;i+=TICK){
        const now=time+i/sampleRate,n=Math.min(TICK,N-i);
        this.ends(now);
        while(this.events.length&&this.events[0].time<now+n/sampleRate*.5)this.begin(this.events.shift());
        this.chunk(L,R,i,n,now);
      }
      this.after(L,R,p);
    }
    chunk(L,R,at,n,now){
      const p=this.p,dt=n/sampleRate,M=n*OS;
      if(!this.mixL)this.mixL=new Float64Array(TICK*OS),this.mixR=new Float64Array(TICK*OS);
      const mL=this.mixL,mR=this.mixR;mL.fill(0);mR.fill(0);
      // the slow wave behind vibrato, wah and shimmer
      const hz=p.lock?this.bpm/60*[.25,.5,1,1.5,2,3,4,8][clamp(Math.round(p.rate*7),0,7)]:.08*Math.pow(250,p.rate);
      this.lfo+=hz*dt;if(this.lfo>=1){this.lfo%=1;this.sh=rnd()*2-1;}
      const q=this.lfo,wave=[Math.sin(TAU*q),1-4*Math.abs(q-.5),q<.5?1:-1,1-2*q,this.sh][p.lfo|0];
      const crew=this.unison.length,wa=p.wave1|0,wb=p.wave2|0,kind=p.kind|0,amt=p.kind?p.spark:0;
      // Keep the control clock running, but skip oversampling when no note or FIR tail remains.
      const sounding=this.busy;
      if(!sounding&&!this.tailFrames){L.fill(0,at,at+n);R.fill(0,at,at+n);return;}
      this.tailFrames=sounding?64:Math.max(0,this.tailFrames-M);
      for(const v of this.v){
        if(!v.on)continue;
        v.age+=dt;const s=v.age;
        const mod=wave*(p.fade>.01?clamp(s/(p.fade*3),0,1)**1.5:1);
        // glide: a steady time for any distance
        if(v.pitch!==v.target){if(p.glide<=0)v.pitch=v.target;else{v.pitch+=(v.target-v.pitch)*(1-Math.exp(-dt/(p.glide*.3)));if(Math.abs(v.pitch-v.target)<.003)v.pitch=v.target;}}
        v.dr+=v.drs*TAU*dt;const wander=Math.sin(v.dr)*.6+Math.sin(v.dr*2.7+1)*.4;
        let m=v.pitch+12*p.octave+mod*p.toPitch*p.toPitch*12+p.age*(.13*v.qPitch+.09*wander)+(v.bend||0);
        let climb=0,sync=p.tow>0,mix=p.mix,ampMul=1,thin=0;
        // CLIMB: a spark walking up two rods. Engine 2 is towed upward for as long as the note lasts.
        if(kind===2){const u=clamp(s/Math.max(.12,Math.min(v.len||1,2.2)),0,1);climb=(3+31*Math.pow(u,1.35)*(.6+.5*v.vel))*amt;sync=true;mix=mix+(.72-mix)*amt;}
        // FLICKER: a tired tube that has to catch before it lights.
        if(kind===1){
          const caught=s>v.strike*(.3+amt)&&!(s>v.dip+.25&&s<v.dip+.25+.05*amt&&((s*70)|0)%2);
          if(!caught){v.flick-=dt;if(v.flick<0){v.want=v.want?0:1;v.flick=v.want?.008+rnd()*.018:.012+rnd()*.022;}thin=1;}
          const want=caught?1:(v.want?.8:.04);v.lit+=(want-v.lit)*(1-Math.exp(-dt/.0016));ampMul=1-amt+amt*v.lit;m-=caught?0:.5*amt;
        }else v.lit=1;
        const f=440*Math.pow(2,(m-69)/12)/FS,f2=f*Math.pow(2,(p.tune+p.fine*p.fine*Math.sign(p.fine)*.5+climb)/12);
        const width=clamp(p.width+mod*p.toWidth*.45,.04,.96);
        // envelopes, one step per tick, smoothed across it
        const tq=1+.35*p.age*v.qTime,env=(val,st,A,D,S,R)=>{
          if(st===0){val+=(1.25-val)*(1-Math.exp(-dt/(Math.max(.001,A)*.62*tq)));if(val>=1)return [1,1];return [val,0];}
          if(st===1)return [S+(val-S)*Math.exp(-dt/(D*.3*tq)),1];
          return [val*Math.exp(-dt/(R*.22*tq)),3];};
        const a0=v.amp;let r=env(v.amp,v.stage,p.attack,p.decay,p.sustain,v.cutoff?.02:p.release);v.amp=r[0];v.stage=r[1];
        r=env(v.fe,v.fs,p.fAttack,p.fDecay,p.fSustain,p.fRelease);v.fe=r[0];v.fs=r[1];
        if(v.stage===3&&v.amp<.0002){v.on=false;v.amp=0;v.gain=0;continue;}
        // how open the filter is, in semitones
        const touch=p.touch*(v.vel-.75)*48;
        const semis=p.tone*110+16+p.kick*v.fe*(72)+(p.follow*(v.pitch+12*p.octave-60))+mod*p.toTone*36+touch+p.age*4*v.qTone+p.age*1.5*wander;
        const fc=clamp(440*Math.pow(2,(semis-69)/12),25,sampleRate*.44),g1=Math.tan(Math.PI*fc/FS),g0=v.g||g1;v.g=g1;
        const type=p.filter|0,k=2-1.93*Math.pow(p.reso,.7),drive=1+p.grit*p.grit*14,post=1/(1+p.grit*1.9),bodyFix=1+p.reso*1.1;
        const loud=v.vel*(1-.0)*1,ga=a0*loud*ampMul,gb=v.amp*loud*ampMul;const gP=v.gain??ga;v.gain=gb;
        const nz=p.noise*p.noise*.9,sub=p.sub*.8,la=Math.cos(mix*Math.PI/2),lb=Math.sin(mix*Math.PI/2),norm=.5/Math.sqrt(crew);
        const z=v.z,zf=v.zf,hum=kind===1?amt*.62:0,glassA=kind===1?amt*.5:0,line=kind===3?amt:0;
        const fmt=(kind===3||kind===1)?this.formants(v,kind,s):null;
        for(let j=0;j<M;j++){
          const u=j/M,gg=g0+(g1-g0)*u,ampj=gP+(gb-gP)*u;let l=0,rr=0;
          for(let c=0;c<crew;c++){
            const {det,pan,second}=this.unison[c];
            const A=v.a[c],was=A.p,ia=f*det,ya=A.step(wa,ia,width,-1),wrapped=A.p<was;
            const yb=lb>.001||sync?v.b[c].step(wb,Math.min(.45,f2*second),width,sync&&wrapped?clamp(A.p/ia,0,1):-1):0;
            const y=(ya*la+yb*lb)*norm;l+=y*(1-pan);rr+=y*(1+pan);
          }
          v.subP+=f*.5;if(v.subP>=1)v.subP-=1;const sb=(Math.sin(TAU*v.subP)*1.15)*sub*.55;
          const w=nz?(rnd()*2-1)*nz:0;l+=sb+w;rr+=sb+w;
          if(hum){const mains=.38+.92*Math.abs(Math.sin(Math.PI*120*(now+j/FS)));const h=1-hum+hum*mains;l*=h;rr*=h;}
          for(let ch=0;ch<2;ch++){
            let x=(ch?rr:l),b=ch*4;x=soft(x*drive)*(drive>1?1.0:1)*post*1.5;
            // state variable filter; the second pass makes the steep one
            let h=1/(1+gg*(gg+k)),v3=x-z[b+1],v1=h*(z[b]+gg*v3),v2=z[b+1]+gg*v1;z[b]=soft((2*v1-z[b])*.33)*3.0303;z[b+1]=2*v2-z[b+1];
            let y=type<2?v2:type===2?v1*(.6+k*.5):x-k*v1-v2;
            if(type===0){const k2=1.6;h=1/(1+gg*(gg+k2));v3=y-z[b+3];v1=h*(z[b+2]+gg*v3);v2=z[b+3]+gg*v1;z[b+2]=2*v1-z[b+2];z[b+3]=2*v2-z[b+3];y=v2;}
            y*=bodyFix;
            if(fmt){let sum=0;for(let q=0;q<3;q++){const F=fmt[q],zz=ch*6+q*2;const hh=F.h,w3=y-zf[zz+1],w1=hh*(zf[zz]+F.g*w3),w2=zf[zz+1]+F.g*w1;zf[zz]=2*w1-zf[zz];zf[zz+1]=2*w2-zf[zz+1];sum+=w1*F.k*F.a;}
              y=line?y*(1-.88*line)+sum*line*2.1:y*(1-.25*glassA)+sum*glassA*1.6;}
            if(thin)y*=.8;
            if(ch)rr=y;else l=y;
          }
          if(kind===2&&amt){if(rnd()<(12+190*clamp(s/(v.len||1),0,1)**2)*amt/FS&&v.gate)v.crack=(rnd()*2-1)*1.1;v.crack*=.93;const c=v.crack-(v.cOld||0);v.cOld=v.crack;l+=c*.7;rr+=c*.7;}
          else if(line){if(rnd()<9*line/FS)v.crack=(rnd()*2-1)*.7;v.crack*=.9;l+=v.crack;rr+=v.crack;}
          mL[j]+=l*ampj;mR[j]+=rr*ampj;
        }
      }
      // back down to the ordinary rate
      const F=this.fir,[hL,hR]=this.ring;let ri=this.ri;
      for(let j=0;j<n;j++){
        for(let o=0;o<OS;o++){ri=(ri+1)&63;hL[ri]=mL[j*OS+o];hR[ri]=mR[j*OS+o];}
        let a=0,b=0;for(let q=0;q<31;q++){const w=F[q];a+=w*hL[(ri-q)&63];b+=w*hR[(ri-q)&63];}
        L[at+j]=a;R[at+j]=b;
      }
      this.ri=ri;
    }
    formants(v,kind,s){
      const A=VOWELS[(v.vow|0)%5],B=VOWELS[((v.vow|0)+2)%5],u=clamp(s/Math.max(.18,(v.len||.5)*.7),0,1),out=v.fm||(v.fm=[{},{},{}]);
      for(let q=0;q<3;q++){const hz=kind===3?A[q]+(B[q]-A[q])*u:[1850,3300,5200][q],Q=kind===3?7:9,g=Math.tan(Math.PI*hz/FS),k=1/Q;Object.assign(out[q],{g,k,h:1/(1+g*(g+k)),a:kind===3?[1.5,1.25,.9][q]:[1,.8,.5][q]});}
      return out;
    }
    after(L,R,p){
      // low cut, then the twin chorus, then a soft ceiling
      const fc=20*Math.pow(60,p.lowcut),a=1-Math.exp(-TAU*fc/sampleRate),z=this.hz,ch=p.chorus,cl=this.chL,cr=this.chR;
      const lv=p.level*p.level*1.3;
      for(let i=0;i<L.length;i++){
        let l=L[i],r=R[i];
        for(let q=0;q<2;q++){z[q]+=(l-z[q])*a;l-=z[q];z[q+2]+=(r-z[q+2])*a;r-=z[q+2];}
        this.ci=(this.ci+1)&4095;const mid=(l+r)*.5;cl[this.ci]=l*.6+mid*.4;cr[this.ci]=r*.6+mid*.4;
        if(ch>0){
          this.cp+=.55/sampleRate;if(this.cp>=1)this.cp-=1;const tri=1-4*Math.abs(this.cp-.5),dep=.0019,base=.0042;
          const rd=(buf,d)=>{const x=this.ci-d*sampleRate,k=Math.floor(x),f=x-k;return buf[k&4095]*(1-f)+buf[(k+1)&4095]*f;};
          const wl=rd(cl,base+dep*tri),wr=rd(cr,base-dep*tri),w=ch*.78,d=1-ch*.3;l=l*d+wl*w;r=r*d+wr*w;
        }
        this.level+=(lv-this.level)*.002;l*=this.level;r*=this.level;
        L[i]=Math.abs(l)>.6?Math.sign(l)*(.6+.39*soft((Math.abs(l)-.6)/.39)):l;R[i]=Math.abs(r)>.6?Math.sign(r)*(.6+.39*soft((Math.abs(r)-.6)/.39)):r;
      }
    }
    get busy(){return this.v.some(v=>v.on);}
  };
}
