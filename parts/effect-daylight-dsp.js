'use strict';
// STRANGE DAYLIGHT: the sound. One of these runs for the Master side and another for the Drums side.
// It takes real values (dB, ms, Hz), worked out from the knobs by effect-daylight.js.
// The order: tone, compressor, warmth, width, reverb, Eclipse, then loudness (Master only).
class GhostDaylightDSP {
  constructor(sampleRate){
    const sr=this.sr=sampleRate,F=n=>new Float32Array(Math.ceil(n));
    // Warmth works at twice the sample rate, so it adds no false notes. These are the filters it needs.
    const T=this.T=31,h=this.half=F(T);let sum=0;
    for(let i=0;i<T;i++){const m=i-15,w=.42-.5*Math.cos(2*Math.PI*(i+1)/(T+1))+.08*Math.cos(4*Math.PI*(i+1)/(T+1));h[i]=(m===0?.5:m%2?Math.sin(Math.PI*m/2)/(Math.PI*m):0)*w;sum+=h[i];}
    for(let i=0;i<T;i++)h[i]/=sum;
    this.up=[F(32),F(32)];this.down=[F(64),F(64)];
    this.look=Math.round(.002*sr);this.wait=15+this.look;               // how late everything comes out
    this.dryBuf=[F(256+this.look),F(256+this.look)];this.midBuf=F(.02*sr);this.warmBuf=[F(16),F(16)];
    this.limBuf=[F(this.look),F(this.look)];this.need=F(this.look);this.avg=F(this.look);
    // Two rooms: a clean one for Reverb and a dark one for Eclipse.
    const ms=[31.7,37.1,41.3,43.7,53.1,59.9,67.7,73.3],dark=[47.9,55.3,61.1,71.9,83.7,89.3,97.1,109.7];
    const room=(times,pre)=>({times,lines:times.map(t=>F(t*1.1/1000*sr+64)),at:new Int32Array(8),lp:F(8),y:F(8),len:new Float64Array(8),g:F(8),pre:[F(pre*sr+8),F(pre*sr+8)],
      ap:[4.77,3.59,12.73,9.31,5.11,3.89,11.93,8.83].map(t=>F(t/1000*sr)),apAt:new Int32Array(8),phase:0,scale:0});
    this.room=room(ms,.08);this.dark=room(dark,.16);
    this.pitchBuf=[F(.2*sr),F(.2*sr)];
    this.goal=null;this.p=null;this.before=false;this.reset();
  }
  reset(){
    for(const b of [...this.up,...this.down,...this.dryBuf,this.midBuf,...this.warmBuf,...this.limBuf,...this.pitchBuf])b.fill(0);
    for(const r of [this.room,this.dark]){for(const b of [...r.lines,...r.pre,...r.ap])b.fill(0);r.lp.fill(0);r.y.fill(0);r.at.fill(0);r.apAt.fill(0);r.preAt=0;r.f=new Float64Array(12);}
    this.n=0;this.eq=new Float64Array(12);this.key=new Float64Array(4);this.side=new Float64Array(3);this.sideHp=new Float64Array(2);
    this.fast=0;this.slow=0;this.gr=0;this.pk=1e-4;this.env=0;this.ghostLp=new Float64Array(4);
    this.need.fill(1);this.avg.fill(1);this.avgSum=this.look;this.hold=1;this.limAt=0;this.limLow=1;this.limAge=0;
    this.inE=0;this.outE=0;this.capE=0;this.hold1=1;this.hold2=1;this.match=1;this.ab=0;this.wetE=0;this.quiet=1e9;this.seen={gr:0,ghost:0,peak:0,limit:0};this.lastLim=1;
  }
  set(p){this.before=!!p.before;this.goal=p;if(!this.p){this.p={...p};this.ab=this.before?1:0;}}
  // One set of filter numbers: 'low' and 'high' shelves, a 'peak', or 'hp'/'lp'.
  static filter(type,f,db,q,sr){
    const A=10**(db/40),w=2*Math.PI*Math.min(f,sr*.45)/sr,c=Math.cos(w),s=Math.sin(w),al=s/(2*q);let b0,b1,b2,a0,a1,a2;
    if(type==='peak'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}
    else if(type==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+al;a1=-2*c;a2=1-al;}
    else if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+al;a1=-2*c;a2=1-al;}
    else{const t=type==='low'?1:-1,r=2*Math.sqrt(A)*al;b0=A*((A+1)-t*(A-1)*c+r);b1=t*2*A*((A-1)-t*(A+1)*c);b2=A*((A+1)-t*(A-1)*c-r);a0=(A+1)+t*(A-1)*c+r;a1=-t*2*((A-1)+t*(A+1)*c);a2=(A+1)+t*(A-1)*c-r;}
    return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
  }
  // Knobs glide to where they were turned, a little for every 128 samples.
  glide(n){
    const p=this.p,g=this.goal,k=1-Math.exp(-n/(.03*this.sr)),slow=1-Math.exp(-n/(.25*this.sr));let moved=!this.k;
    for(const name in g){
      if(typeof g[name]!=='number'){p[name]=g[name];continue;}
      const d=g[name]-p[name];if(d===0)continue;moved=true;
      p[name]=Math.abs(d)<1e-5*(1+Math.abs(g[name]))?g[name]:p[name]+d*(name==='size'||name==='pre'?slow:k);
    }
    if(!moved)return;
    const sr=this.sr,F=GhostDaylightDSP.filter,c=v=>Math.exp(-1/(Math.max(.00005,v)*sr));
    this.k={low:F('low',120,p.lows,.7,sr),mid:F('peak',1000,p.mids,.6,sr),high:F('high',7000,p.highs,.7,sr),key:F('hp',Math.max(5,p.guard),0,.707,sr),
      side:F('hp',120,0,.707,sr),lc:F('hp',p.lowcut,0,.707,sr),hc:F('lp',p.hicut,0,.6,sr),at:c(p.attack/1000),re:c(p.auto?.09:p.release/1000),
      make:10**(p.makeup/20),loud:10**(p.loud/20),ghost:F('lp',9000*(350/9000)**p.shade,0,.6,sr)};
    const shape=(r,scale,t60)=>{r.scale=scale;for(let i=0;i<8;i++){r.len[i]=r.times[i]/1000*sr*scale;r.g[i]=10**(-3*r.len[i]/sr/t60);}};
    shape(this.room,.2+.8*p.size,p.decay*1.12);shape(this.dark,1,p.tail);
  }
  // One sample through a room: four smearing filters a side, then eight long delays that all feed each other.
  spin(r,l,rr,damp,wob){
    for(let i=0;i<8;i++){const b=r.ap[i],a=r.apAt[i],d=b[a],x=i<4?l:rr,v=x-d*.62;b[a]=v;const y=d+v*.62;if(i<4)l=y;else rr=y;r.apAt[i]=a+1===b.length?0:a+1;}
    let s=0;const y=r.y,lp=r.lp;r.phase+=wob;if(r.phase>6.283185307)r.phase-=6.283185307;
    const m0=Math.sin(r.phase)*7,m1=Math.cos(r.phase)*7;
    for(let i=0;i<8;i++){
      const b=r.lines[i],n=b.length;let at=r.at[i]-r.len[i]-(i&1?m1:m0)*(i&2?1:-1)-8;while(at<0)at+=n;if(at>=n)at=0;                       // a hair below zero can round up to n, one past the end
      const w=at|0,f=at-w,w2=w+1===n?0:w+1,v=(b[w]+(b[w2]-b[w])*f)*r.g[i];lp[i]+=(v-lp[i])*damp;y[i]=lp[i];s+=lp[i];
    }
    s*=.25;
    for(let i=0;i<8;i++){const b=r.lines[i],a=r.at[i];b[a]=(i&1?rr:l)*.5+y[i]-s+1e-20;r.at[i]=a+1===b.length?0:a+1;}
    this.wl=y[0]-y[2]+y[4]-y[6]+(y[1]-y[5])*.35;this.wr=y[1]-y[3]+y[5]-y[7]+(y[2]-y[4])*.35;
  }
  process(input,output){
    const total=output[0]?.length||0;if(!total||!this.goal)return;
    const L=input[0],R=input[1]||L;let loudest=0;if(L)for(let i=0;i<total;i++){const v=Math.abs(L[i])+Math.abs(R[i]);if(v>loudest)loudest=v;}
    if(loudest>1e-6)this.quiet=0;else this.quiet+=total;
    // Nothing plugged in and every echo gone: rest.
    if(this.quiet>this.sr*.5&&this.wetE<1e-9||this.quiet>this.sr*20){for(const o of output)o.fill(0);this.seen.gr=0;this.gr=this.fast=this.slow=0;return;}
    for(let from=0;from<total;from+=128)this.run(L,R,output[0],output[1]||output[0],from,Math.min(total,from+128));
    // One bad number would circle in the echoes for good and leave silence. Start clean instead.
    if(!Number.isFinite(output[0][total-1]+(output[1]||output[0])[total-1])){for(const o of output)o.fill(0);this.reset();}
  }
  run(inL,inR,outL,outR,from,to){
    this.glide(to-from);
    const p=this.p,k=this.k,sr=this.sr,eq=this.eq,room=this.room,dark=this.dark,look=this.look,T=this.T,h=this.half,z=this.eq,q=this.key;
    const slowUp=Math.exp(-1/(.4*sr)),slowDown=Math.exp(-1/(1.5*sr)),w=p.warmth,drive=1+7*w**1.5,bias=.16*w,tb=Math.tanh(drive*bias),lift=1/(drive*(1-tb*tb)),body=Math.sqrt(.5/Math.max(.05,(Math.tanh(drive*(.5+bias))-tb)*lift)),blend=Math.min(1,w*4);
    const extra=Math.max(0,p.width-1),narrow=Math.min(1,p.width),damp=.62,rmix=p.rev*p.mix,total=Math.max(0,(p.eclipse-.8)/.2)*p.ecl,ghost=p.ecl*Math.min(1,p.eclipse/.8)*(1+total*.6),dryG=1-.78*total;
    const pre=Math.max(1,p.pre/1000*sr),ghostPre=.13*sr,under=10**(-(3+15*p.catch_)/20),pkDown=Math.exp(-1/(4*sr)),envDown=Math.exp(-1/(.06*sr));
    const meet=1-Math.exp(-1/(2*sr)),fade=1/(.015*sr),ceiling=.69,limUp=1-Math.exp(-1/(.12*sr)),knee=p.knee,slope=1-1/p.ratio;
    const F=(c,x,s,i)=>{const y=c[0]*x+s[i];s[i]=c[1]*x-c[3]*y+s[i+1];s[i+1]=c[2]*x-c[4]*y;return y;};
    for(let i=from;i<to;i++){
      let l=inL?inL[i]:0,r=inR?inR[i]:0;const n=this.n++;
      // Keep the untouched sound, as late as the finished one, for Before / After.
      const D=this.dryBuf,dn=D[0].length,da=n%dn;D[0][da]=l;D[1][da]=r;const db=(da+dn-this.wait)%dn,dl=D[0][db],dr=D[1][db];
      // TONE
      l=F(k.high,F(k.mid,F(k.low,l,z,0),z,2),z,4);r=F(k.high,F(k.mid,F(k.low,r,z,6),z,8),z,10);
      // COMPRESSOR. Both sides share one hand on the fader, so the picture never leans.
      const a=Math.abs(F(k.key,l,q,0)),b=Math.abs(F(k.key,r,q,2)),level=8.685889638*Math.log((a>b?a:b)+1e-9),over=level-p.threshold;
      const want=2*over<=-knee?0:2*over<knee?slope*(over+knee/2)**2/(2*knee):slope*over;
      this.fast=want>this.fast?want+(this.fast-want)*k.at:want+(this.fast-want)*k.re;
      if(p.auto){this.slow=want>this.slow?want*.75+(this.slow-want*.75)*slowUp:want*.75+(this.slow-want*.75)*slowDown;if(this.slow<0)this.slow=0;this.gr=Math.max(this.fast,this.slow);}else{this.slow=this.fast*.5;this.gr=this.fast;}
      if(this.gr*p.cmix>this.seen.gr)this.seen.gr=this.gr*p.cmix;
      const g=Math.exp(-this.gr*.1151292546)*k.make*p.cmix+1-p.cmix;l*=g;r*=g;
      // WARMTH: soft, slightly lopsided rounding of the wave, worked out at twice the sample rate.
      const un=n&31,wn=n%15;
      for(let c=0;c<2;c++){
        const x=c?r:l,U=this.up[c],V=this.down[c],B=this.warmBuf[c];U[un]=x;let y=B[wn];B[wn]=x;
        if(w>0){
          let e=0;for(let t=0;t<T;t+=2)e+=h[t]*U[(un-(t>>1))&31];e*=2;                                 // the new points between samples
          const o=U[(un-7)&31];                                                                          // the samples themselves
          const s0=((Math.tanh(drive*(e+bias))-tb)*lift*body-e)*blend,s1=((Math.tanh(drive*(o+bias))-tb)*lift*body-o)*blend,vn=(n*2)&63;
          V[vn]=s0;V[vn+1]=s1;let d=0;for(let t=0;t<T;t+=2)d+=h[t]*V[(vn-t)&63];d+=h[15]*V[(vn-15)&63];const j=c+1;this.side[j]+=(d-this.side[j])*.0007;y+=d-this.side[j];
        }
        if(c)r=y;else l=y;
      }
      // WIDTH: the difference between the sides, more or less of it. The bass stays in the middle.
      let m=(l+r)*.5,s=(l-r)*.5;const mb=this.midBuf,mn=n%mb.length;mb[mn]=m;
      if(extra>0||narrow<1){const back=mb[(mn+mb.length-Math.round(.0093*sr))%mb.length];const hs=F(k.side,s+back*.22,this.sideHp,0);s=s*narrow+hs*extra;}
      l=m+s;r=m-s;
      let ol=l*dryG,or=r*dryG,wet=0;
      // REVERB
      if(rmix>1e-5||room.live>0){
        const P=room.pre,pn=P[0].length,pa=room.preAt;P[0][pa]=l*(rmix>1e-5?1:0);P[1][pa]=r*(rmix>1e-5?1:0);room.preAt=pa+1===pn?0:pa+1;let at=pa-pre;if(at<0)at+=pn;if(at>=pn)at=0;const f=at|0,x=at-f,f2=f+1===pn?0:f+1,f0=room.f;
        let a=F(k.hc,F(k.lc,P[0][f]+(P[0][f2]-P[0][f])*x,f0,0),f0,2),b=F(k.hc,F(k.lc,P[1][f]+(P[1][f2]-P[1][f])*x,f0,4),f0,6);
        this.spin(room,a,b,damp,2*Math.PI*.31/sr);const wl=this.wl*this.trim(p.decay,room.scale),wr=this.wr*this.trim(p.decay,room.scale);
        ol=ol*(1-rmix)+wl*rmix;or=or*(1-rmix)+wr*rmix;wet=Math.abs(this.wl)+Math.abs(this.wr);room.live=rmix>1e-5?sr*4:room.live-1;
      }
      // ECLIPSE: take away a turned-down copy, and what is left is only the part that was too loud.
      if(ghost>1e-5||dark.live>0){
        const top=Math.max(Math.abs(l),Math.abs(r));this.pk=top>this.pk?top:Math.max(.004,this.pk*pkDown);this.env=top>this.env?this.env+(top-this.env)*.08:this.env*envDown;
        const line=this.pk*under,much=this.env>line&&ghost>1e-5?1-line/this.env:0,gl=this.ghostLp;let a=F(k.ghost,l*much,gl,0),b=F(k.ghost,r*much,gl,2);
        const Q=this.pitchBuf,qn=Q[0].length,qa=n%qn;Q[0][qa]=a;Q[1][qa]=b;
        if(p.pitch>.001){   // an octave down: two slow readers take turns, so the joins never show
          const span=.09*sr,t=(n*.5)%span,u=(t+span/2)%span,e=Math.sin(Math.PI*t/span)**2;let la=0,ra=0;
          for(const [d,v]of [[t,e],[u,1-e]]){let at=qa-d-1;if(at<0)at+=qn;if(at>=qn)at=0;const f=at|0,x=at-f,f2=f+1===qn?0:f+1;la+=(Q[0][f]+(Q[0][f2]-Q[0][f])*x)*v;ra+=(Q[1][f]+(Q[1][f2]-Q[1][f])*x)*v;}
          a+=(la*1.25-a)*p.pitch;b+=(ra*1.25-b)*p.pitch;
        }
        const P=dark.pre,pn=P[0].length,pa=dark.preAt;P[0][pa]=a;P[1][pa]=b;dark.preAt=pa+1===pn?0:pa+1;const at=(pa+pn-Math.round(ghostPre))%pn;
        this.spin(dark,P[0][at],P[1][at],.42,2*Math.PI*.17/sr);const v=ghost*1.5*Math.min(1.4,Math.sqrt(2/p.tail));ol+=this.wl*v;or+=this.wr*v;
        const gh=Math.abs(this.wl)*v;if(gh>this.seen.ghost)this.seen.ghost=gh;wet+=Math.abs(this.wl)+Math.abs(this.wr);dark.live=ghost>1e-5?sr*10:dark.live-1;
      }
      this.wetE+=(wet-this.wetE)*.001;
      // Before / After. Both are always worked out, and how loud each one has been over the last few seconds sets what makes them equal.
      const step=this.before?1:0;if(this.ab!==step){this.ab+=step>this.ab?fade:-fade;if(this.ab<0)this.ab=0;if(this.ab>1)this.ab=1;}
      let x=ol*k.loud,y=or*k.loud;const hear=this.ab,done=x*x+y*y,most=p.limit?ceiling:1e3,tall=Math.max(Math.abs(x),Math.abs(y));
      const B2=this.limBuf,at=this.limAt;
      if(hear>0){const dn2=(da+dn-15)%dn;x+=(D[0][dn2]*this.match-x)*hear;y+=(D[1][dn2]*this.match-y)*hear;}
      // LOUDNESS: look 2 ms ahead, so the volume is already down when a peak arrives. Drums only pass through the wait.
      const xl=B2[0][at],xr=B2[1][at];B2[0][at]=x;B2[1][at]=y;let lim=1;
      if(p.limit){
        const top=Math.max(Math.abs(x),Math.abs(y)),need=top>ceiling?ceiling/top:1;
        this.need[at]=need;if(need<=this.limLow){this.limLow=need;this.limAge=0;}else if(++this.limAge>=look){this.limLow=1;let best=0;for(let j=0;j<look;j++){const v=this.need[(at+look-j)%look];if(v<this.limLow){this.limLow=v;best=j;}}this.limAge=best;}
        this.hold=this.limLow<this.hold?this.limLow:this.hold+(this.limLow-this.hold)*limUp;
        this.avgSum+=this.hold-this.avg[at];this.avg[at]=this.hold;lim=Math.min(1,this.avgSum/look);if(lim<this.lastLim||n%4096===0)this.lastLim=lim;
      }
      this.limAt=at+1===look?0:at+1;if(at===0&&p.limit){let sum=0;for(let j=0;j<look;j++)sum+=this.avg[j];this.avgSum=sum;}
      const fl=xl*lim,fr=xr*lim;outL[i]=fl;outR[i]=fr;
      // `hold1` and `hold2` guess what the ceiling will do to each one, so a loud song still compares fairly.
      const e=dl*dl+dr*dr;if(e>1e-7){
        const n1=tall>most?most/tall:1,dt=Math.max(Math.abs(dl),Math.abs(dr))*this.match,n2=dt>most?most/dt:1;this.hold1=Math.min(n1,this.hold1+(n1-this.hold1)*limUp);this.hold2=Math.min(n2,this.hold2+(n2-this.hold2)*limUp);
        this.inE+=(e-this.inE)*meet;this.capE+=(e*this.hold2*this.hold2-this.capE)*meet;this.outE+=(done*this.hold1*this.hold1-this.outE)*meet;
        if(this.capE>1e-9)this.match=Math.max(.05,Math.min(12,2*Math.sqrt(this.outE/this.inE),Math.sqrt(this.outE/this.capE)));
      }
      const pk=Math.max(Math.abs(fl),Math.abs(fr));if(pk>this.seen.peak)this.seen.peak=pk;const cut=1-lim;if(cut>this.seen.limit)this.seen.limit=cut;
    }
  }
  // Longer rooms hold more sound at once, so they are turned down to match.
  trim(decay,scale){return 2.1*Math.sqrt(scale/decay);}
  report(){const r={...this.seen};this.seen.gr=this.seen.ghost=this.seen.peak=this.seen.limit=0;return r;}
}
if(typeof module!=='undefined'&&module.exports)module.exports=GhostDaylightDSP;else window.GhostDaylightDSP=GhostDaylightDSP;
