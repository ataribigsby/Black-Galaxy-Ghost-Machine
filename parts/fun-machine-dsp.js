'use strict';
// THE FUN MACHINE, THE SOUND. One self-contained function, so the same code runs in the audio thread and in tests.
// Each key is a struck steel rod (the tine) swinging past a magnetic pickup. A big swing leaves the pickup's
// field, which bends the wave: that is the bark. The rod's own high ring is the bell. No recordings.
// After the keys: organ flutes, then drive, tone, wow-wow, the worn-out parts, tremolo and the rotating speaker.
function makeFun(sampleRate){
  const TAU=Math.PI*2,VOICES=20,TICK=32,DT=1/sampleRate;
  const clamp=(x,a,b)=>x<a?a:x>b?b:x;
  let seed=1974;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},near=()=>rnd()*2-1;
  const fall=s=>Math.exp(-1/(s*sampleRate)),ease=s=>1-fall(s);
  // A sine read from a table, by turns instead of angle. Much lighter work than Math.sin.
  const TABLE=Float64Array.from({length:4098},(_,i)=>Math.sin(TAU*i/4096)),sine=t=>{const x=(t-Math.floor(t))*4096,i=x|0;return TABLE[i]+(TABLE[i+1]-TABLE[i])*(x-i);};
  const CHORDS=[[0],[0,12],[0,4,7],[0,3,7],[0,4,7,10]];
  // tanh through its average over each step, which keeps hard drive from whistling
  const area=x=>{const a=Math.abs(x);return a+Math.log1p(Math.exp(-2*a))-.6931471805599453;};
  class Squash{constructor(){this.x=0;}at(x){const d=x-this.x,y=Math.abs(d)<1e-4?Math.tanh((x+this.x)*.5):(area(x)-area(this.x))/d;this.x=x;return y;}}
  class Pole{constructor(){this.y=0;}low(x,a){return this.y+=(x-this.y)*a;}}
  const cut=hz=>1-Math.exp(-TAU*Math.min(hz,sampleRate*.45)/sampleRate);
  // Every key has aged a little differently, and always the same way.
  const KEYS=Array.from({length:128},()=>({tune:near(),weak:rnd()}));

  class Voice{
    constructor(){this.on=false;this.born=0;}
    start(e,midi,level,p,count){
      Object.assign(this,{on:true,gate:true,cutoff:false,id:e.id,off:e.off,born:count,midi,vel:e.vel/127,level,age:0,strikes:0,
        p1:0,p2:rnd()*.2,p3:0,swing:0,a:0,b:0,bell:0,ping:0,thump:0,organ:0,rel:1,last:null});
      this.hz=440*Math.pow(2,(midi-69)/12);this.strike(p);
    }
    strike(p){
      const v=this.vel,k=clamp(this.midi,0,127);
      this.a=.38;this.b=.62;this.bell=1;this.ping=1;this.thump=1;this.strikes++;
      // High keys have short, stiff tines, so they swing less and bark less.
      this.size=(.12+1.4*Math.pow(p.bark,1.35))*Math.pow(v,1.35)*Math.pow(2,-(k-60)/34);
      this.loud=(.25+.75*Math.pow(v,1.1))*this.level*(1-p.years*KEYS[k].weak*.45);
    }
  }

  return class Fun{
    constructor(){
      this.v=Array.from({length:VOICES},()=>new Voice());this.events=[];this.count=0;this.p=null;this.bpm=112;
      this.mix=new Float64Array(TICK);this.drive=new Squash();this.cones=[new Squash(),new Squash()];
      this.poles=Array.from({length:16},()=>new Pole());
      this.vib=0;this.trem=0;this.horn=0;this.drum=0;this.spin=.8;this.rotorOn=0;this.tremOn=0;
      this.wowT=9;this.wl=0;this.wb=0;this.wowOn=0;this.toneF=0;this.driveOn=0;
      this.load=0;this.sag=0;this.wander=0;this.sputter=1;this.sputterTo=1;
      this.hold=0;this.holdP=1;this.tapeA=0;this.tapeB=0;this.drift=0;this.driftTo=0;this.drop=0;this.dropTo=0;
      this.tape=[new Float32Array(4096),new Float32Array(4096)];this.rot=[new Float32Array(1024),new Float32Array(1024)];this.w=0;
      this.sway=0;this.tapeAt=0;this.hum=0;this.crack=0;this.stir=0;this.quiet=9;
    }
    set(p){this.p=p;}
    // time and gate in seconds on the audio clock
    note(midi,time,gate,vel,id){const e={midi,time,vel,id,off:time+gate};let i=this.events.length;while(i&&this.events[i-1].time>time)i--;this.events.splice(i,0,e);}
    // Cut a note short, whether it is sounding or still waiting its turn.
    cancel(id){this.events=this.events.filter(e=>e.id!==id);for(const v of this.v)if(v.on&&v.id===id){v.gate=false;v.cutoff=true;}}
    // Let a key up in the ordinary way.
    lift(id){for(const e of this.events)if(e.id===id)e.off=Math.min(e.off,e.time+.08);for(const v of this.v)if(v.on&&v.id===id)v.off=0;}
    get busy(){return this.v.some(v=>v.on);}
    begin(e){
      const p=this.p,add=CHORDS[p.chord|0]||CHORDS[0];this.count++;this.wowT=0;
      for(const n of add){
        // A free key, else the one let go longest ago, else the oldest.
        const v=this.v.find(v=>!v.on)||this.v.reduce((a,b)=>a.gate!==b.gate?(a.gate?b:a):a.born<=b.born?a:b);
        v.start(e,e.midi+n,1/Math.pow(add.length,.6),p,this.count);
      }
    }
    // Fill left and right, starting at `time` seconds.
    run(L,R,time){
      if(!this.p){L.fill(0);R.fill(0);return;}
      for(let i=0;i<L.length;i+=TICK){
        const n=Math.min(TICK,L.length-i),now=time+i*DT;
        while(this.events.length&&this.events[0].time<now+n*DT*.5)this.begin(this.events.shift());
        this.quiet=this.busy?0:this.quiet+n*DT;
        if(this.quiet>3){L.fill(0,i,i+n);R.fill(0,i,i+n);continue;}      // nothing sounding, and every tail has died away
        this.keys(n,now);this.cabinet(L,R,i,n);
      }
    }
    keys(n,now){
      const p=this.p,mix=this.mix,dt=n*DT;mix.fill(0);
      this.vib=(this.vib+p.vibRate*dt)%1;
      // A dying battery sags under load, and never quite holds still.
      this.wander+=(near()*1.2-this.wander)*dt*2.2;this.sag+=(this.load*3-this.sag)*Math.min(1,dt*3);
      const droop=p.battery?-p.battery*p.battery*(26+this.wander*70+Math.min(1.3,this.sag)*170):0,wave=Math.sin(TAU*this.vib)*p.vibDepth*55;
      const every=60/this.bpm*[1/2,1/3,1/4,1/6,1/8][p.repRate|0],long=p.sustain?1:0;
      for(const v of this.v){
        if(!v.on)continue;
        if(v.gate&&now>=v.off)v.gate=false;
        v.age+=dt;
        if(p.repeat&&v.gate&&v.age>=v.strikes*every)v.strike(p);
        const k=clamp(v.midi,0,127),late=p.late?clamp((v.age-.35)/.7,0,1):1;
        const slide=p.glide?-100*Math.pow(1-clamp(v.age/.17,0,1),1.6):0;
        const cents=droop+(p.vibrato?wave*late:0)+slide+KEYS[k].tune*(1.2+24*p.years*p.years),hz=v.hz*Math.pow(2,cents/1200);
        const ring=p.ring*Math.pow(2,-(k-60)/26)*(p.repeat?.4:1),fa=fall(ring*.22),fb=fall(ring),fBell=fall(clamp(.16+.5*p.bell,.05,1)*Math.pow(2,-(k-60)/30)),fPing=fall(.028),fThump=fall(.007);
        const release=v.cutoff?.006:long?.8*Math.pow(2,-(k-60)/48):p.damper,fRel=v.gate?1:fall(release),aOrg=ease(v.cutoff?.006:v.gate?.007:long?.7:.03);
        const inc=hz*DT,r2=hz*7.11<sampleRate*.4?7.11:0,r3=hz*20.25<sampleRate*.42?20.25:0;
        const o=.55-.2*p.bark,q=1+o*o,slope=2*o/(q*q),size=v.size,back=v.loud/(slope*Math.pow(Math.max(size,.02),.72)*TAU*inc)*.2;
        const bellA=.02*p.bell*(.35+.65*v.vel)*(1+1.5*p.bell)/Math.pow(Math.max(size,.12),.35),pingA=.0035*p.bell*v.vel,flute=p.flutes*.115*v.level,org=p.flutes>0&&v.gate?1:0;
        const knock=.05*v.vel*v.level*(.4+p.bark),aSwing=ease(.0016+.5*DT/inc*.05);
        for(let i=0;i<n;i++){
          v.p1+=inc;if(v.p1>=2)v.p1-=2;
          v.a*=fa;v.b*=fb;v.rel*=fRel;v.swing+=((v.a+v.b)*v.rel-v.swing)*aSwing;
          let y=v.swing*sine(v.p1);
          if(r2){v.p2+=inc*r2;if(v.p2>=1)v.p2-=1;v.bell*=fBell;y+=bellA*v.bell*v.rel*sine(v.p2);}
          if(r3&&v.ping>.001){v.p3+=inc*r3;if(v.p3>=1)v.p3-=1;v.ping*=fPing;y+=pingA*v.ping*sine(v.p3);}
          y=y*size+o;const field=1/(1+y*y);
          let out=v.last===null?0:(v.last-field)*back;v.last=field;
          if(v.thump>.001){v.thump*=fThump;out+=near()*v.thump*knock;}
          v.organ+=(org-v.organ)*aOrg;
          if(v.organ>1e-5){const t=v.p1;out+=flute*v.organ*(.55*sine(t*.5)+sine(t)+.55*sine(2*t)+.22*sine(3*t));}
          mix[i]+=out;
        }
        if((v.rel<.0008||v.b<.0004)&&v.organ<.0004||v.cutoff&&v.rel<.001)v.on=false;
      }
    }
    cabinet(L,R,at,n){
      const p=this.p,P=this.poles,mix=this.mix,dt=n*DT;
      // ---- slow things, worked out once for each small slice of time
      this.wowT+=dt;
      const wowShape=this.wowT<.09?this.wowT/.09:Math.exp(-(this.wowT-.09)/.22),wf=2*Math.sin(Math.PI*Math.min(.16,330*Math.pow(2,2.9*wowShape)/sampleRate));
      const toneHz=700*Math.pow(24,p.tone),aTone=cut(toneHz),bright=Math.max(0,p.tone-.5)*1.5,aBright=cut(1800);
      const push=1+p.drive*p.drive*22,fixDrive=Math.pow(push,-.62),bias=.16*p.drive,biasOut=Math.tanh(bias);
      const c=p.chip,rate=c?Math.min(1,24000*Math.pow(3600/24000,c)/sampleRate):1,levels=Math.pow(2,8.5-5.6*c),chipMix=Math.min(1,c*12);
      const bat=p.battery,dead=bat*bat*.028;
      if(rnd()<dt*(bat>.35?(bat-.35)*7:0))this.sputterTo=.05+rnd()*.5;else if(rnd()<dt*14)this.sputterTo=1;
      this.trem=(this.trem+p.tremRate*dt)%1;
      const lean=Math.tanh(1.7*Math.sin(TAU*this.trem))/.9354,deep=p.tremDepth;
      this.spin+=((p.fast?6.6:.75)-this.spin)*Math.min(1,dt*1.5);
      const t=p.tape,aLoss=cut(17000*Math.pow(.13,t)),k=p.cone,aThin=cut(20+300*k),aPaper=cut(16000*Math.pow(.17,k)),rip=.42-.24*k,gone=1+9*k*k;
      this.tapeA=(this.tapeA+.62*dt)%1;this.tapeB=(this.tapeB+8.7*dt)%1;
      if(rnd()<dt*2.5)this.driftTo=near();this.drift+=(this.driftTo-this.drift)*Math.min(1,dt*2);
      if(t>.35&&rnd()<dt*(t-.3)*2.6)this.dropTo=.35+rnd()*.6*t;else if(rnd()<dt*11)this.dropTo=0;
      const tapeTo=t*sampleRate*(.0052+.0026*Math.sin(TAU*this.tapeA)+.00011*Math.sin(TAU*this.tapeB)+.0019*this.drift);
      const stirTo=this.busy?1:0,dust=p.dust,poke=dust*dust*34*DT,a10=ease(.01),a40=ease(.04),aLoad=ease(.12),aHorn=cut(800),aStir=ease(.35),aSway=ease(.002);
      for(let i=0;i<n;i++){
        let x=mix[i];
        // drive, in the piano's own little amplifier
        this.driveOn+=((p.drive>0?1:0)-this.driveOn)*a10;
        if(this.driveOn>.0005)x+=((this.drive.at(x*push*1.6+bias)-biasOut)*fixDrive/1.6-x)*this.driveOn;
        // tone: dark on the left, brighter than life on the right
        const lift=x-P[0].low(x,aBright);x=P[1].low(x+lift*bright,aTone);
        // wow-wow: a filter that opens and shuts like a hand over a trumpet
        this.wowOn+=((p.wow?1:0)-this.wowOn)*a10;
        this.wl+=wf*this.wb;const high=x-this.wl-.26*this.wb;this.wb+=wf*high;
        if(this.wowOn>.0005)x+=((this.wb*.85+this.wl*.5)-x)*this.wowOn;
        this.load+=(Math.abs(x)-this.load)*aLoad;
        // battery: small sounds fall into a gap, and the power cuts in and out
        if(bat>0){const g=Math.abs(x);x=g<dead?x*.12:x-Math.sign(x)*dead*.88;this.sputter+=(this.sputterTo-this.sputter)*a10;x*=this.sputter*(1+bat*.25);}
        // chip: fewer snapshots, on a coarser ruler
        if(c>0){this.holdP+=rate;if(this.holdP>=1){this.holdP-=1;this.hold=Math.round(x*levels*1.6)/(levels*1.6);}x+=(this.hold-x)*chipMix;}
        // tremolo swings between left and right
        this.tremOn+=((p.tremolo?deep:0)-this.tremOn)*a40;
        this.sway+=(lean-this.sway)*aSway;const sway=this.sway;
        let l=x*(1-this.tremOn*(.5+.5*sway)*.92),r=x*(1-this.tremOn*(.5-.5*sway)*.92);
        // the rotating speaker: a fast horn for the highs, a slow drum for the lows
        this.w=(this.w+1)&4095;
        this.rotorOn+=((p.rotor?1:0)-this.rotorOn)*a40;
        this.horn+=this.spin*DT;if(this.horn>=1)this.horn-=1;this.drum+=this.spin*.83*DT;if(this.drum>=1)this.drum-=1;
        const wr=this.w&1023;this.rot[0][wr]=l;this.rot[1][wr]=r;
        if(this.rotorOn>.0005){
          const h=this.horn,d=this.drum;
          for(let s=0;s<2;s++){
            const turn=sine(h+s*.302),back=sampleRate*(.0011+.00042*turn),dry=s?r:l;
            const g=back|0,f=back-g,b=this.rot[s],heard=b[(wr-g)&1023]*(1-f)+b[(wr-g-1)&1023]*f;
            const low=P[2+s].low(heard,aHorn),wet=(heard-low)*(1.02+.5*sine(h+s*.366+.095))+low*(1+.24*sine(d+s*.414));
            if(s)r=dry+(wet-dry)*this.rotorOn;else l=dry+(wet-dry)*this.rotorOn;
          }
        }
        // the torn speaker: paper that flaps when it is pushed out
        if(k>0)for(let s=0;s<2;s++){
          const dry=s?r:l;let y=dry-P[4+s].low(dry,aThin);
          y=this.cones[s].at(y*gone*1.5)/(1.5*Math.pow(gone,.68));
          if(y>rip*.4)y-=(y-rip*.4)*1.65*k+near()*k*.16*(y-rip*.4);
          y=P[6+s].low(P[8+s].low(y,aPaper),aPaper);y=dry+(y*1.25-dry)*Math.min(1,k*4);if(s)r=y;else l=y;
        }
        // the worn tape: speed that drifts, dull highs, moments where the coating is gone
        this.tape[0][this.w]=l;this.tape[1][this.w]=r;
        this.tapeAt+=(tapeTo-this.tapeAt)*.0025;
        if(this.tapeAt>.01){
          this.drop+=(this.dropTo*(t>.35)-this.drop)*a40;const g=this.tapeAt|0,f=this.tapeAt-g,thru=1-.8*this.drop;
          for(let s=0;s<2;s++){const b=this.tape[s];let y=b[(this.w-g)&4095]*(1-f)+b[(this.w-g-1)&4095]*f;y=P[10+s].low(y,aLoss);y=P[12+s].low(y,aLoss*thru)*thru;y=y+(Math.tanh(y*2.4)/2.1-y)*t*.7;if(s)r=y;else l=y;}
        }
        // dust: crackle, hum and a little hiss, only while it is being played
        this.stir+=(stirTo-this.stir)*(stirTo?a10:aStir);
        if(dust>0&&this.stir>.0005){
          this.hum+=60*DT;if(this.hum>=1)this.hum-=1;const h=this.hum;
          if(rnd()<poke)this.crack=near()*(.05+.3*Math.pow(rnd(),5));this.crack*=.62;
          const noise=(this.crack*(.4+dust)+dust*dust*(.0042*sine(h)+.0052*sine(2*h)+.0024*sine(6*h)+near()*.0032))*this.stir;l+=noise;r+=noise;
        }
        l*=1.15;r*=1.15;
        L[at+i]=Math.abs(l)>.6?Math.sign(l)*(.6+.36*Math.tanh((Math.abs(l)-.6)/.36)):l;R[at+i]=Math.abs(r)>.6?Math.sign(r)*(.6+.36*Math.tanh((Math.abs(r)-.6)/.36)):r;
      }
    }
  };
}
