'use strict';
/* TAPE STRETCH: hears how fast a loop is, and makes it exactly as long as it should be. */
// Kept as a recipe, because the background worker needs its own copy: it must not use anything outside itself.
const makeStretch=()=>{
  const guess=(seconds,bpm)=>{const want=Math.log2(seconds*bpm/60);return [1,2,4,8,16,32,64].reduce((a,b)=>Math.abs(Math.log2(b)-want)<Math.abs(Math.log2(a)-want)?b:a);};
  const mod=(x,n)=>(x%n+n)%n;
  // Pitch follows speed: read the tape faster or slower.
  function resample(x,m){
    const n=x.length,y=new Float32Array(m);
    for(let i=0;i<m;i++){
      const t=i*n/m,j=Math.floor(t),f=t-j,a=x[mod(j-1,n)],b=x[j%n],c=x[(j+1)%n],d=x[(j+2)%n];
      y[i]=b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
    }
    return y;
  }
  // Where drum hits (or any sharp attacks) begin, in samples.
  function attacks(x,rate){
    const hop=Math.round(rate*.005),n=Math.floor(x.length/hop),e=new Float32Array(n),found=[];let top=0;
    for(let k=0;k<n;k++){for(let i=k*hop+1;i<(k+1)*hop;i++){const d=x[i]-x[i-1];e[k]+=d*d;}top=Math.max(top,e[k]);}
    for(let k=1;k<n;k++){
      let past=0,c=0;for(let j=Math.max(0,k-8);j<k;j++){past+=e[j];c++;}
      if(e[k]<4*past/c+top*.004||e[k]<e[k-1]*2)continue;
      const end=Math.min(x.length,(k+2)*hop);let peak=0,at=k*hop;
      for(let i=at;i<end;i++)peak=Math.max(peak,Math.abs(x[i]));
      for(at=Math.max(0,at-hop);at<end&&Math.abs(x[at])<peak*.3;)at++;
      at=Math.max(0,at-Math.round(rate*.0015));
      if(!found.length||at-found.at(-1)>rate*.06)found.push(at);
    }
    return found;
  }
  // Work out a loop's own tempo by listening for how often its hits repeat. A length of whole bars is
  // likelier than any other, and beats is 0 when the file does not end on a beat.
  function hear(x,rate){
    const seconds=x.length/rate,hop=Math.round(rate/200),fps=rate/hop,n=Math.floor(x.length/hop);
    if(seconds<.4||attacks(x,rate).length<2)return null;
    const lift=new Float32Array(n);
    let slow=0;const low=new Float32Array(n),high=new Float32Array(n),k=Math.min(1,2*Math.PI*160/rate);
    for(let i=0;i<n*hop;i++){slow+=k*(x[i]-slow);const j=Math.floor(i/hop),h=i?x[i]-x[i-1]:0;low[j]+=slow*slow;high[j]+=h*h;}
    for(const band of [low,high]){
      let top=1e-12;for(const v of band)top=Math.max(top,v);
      for(let j=0;j<n;j++){const a=Math.log1p(300*band[j]/top),b=Math.log1p(300*(j>1?Math.max(band[j-1],band[j-2]):band[(j-1+n)%n])/top);lift[j]+=Math.max(0,a-b);}
    }
    let mean=0;for(const v of lift)mean+=v/n;
    let power=1e-9;for(let j=0;j<n;j++){lift[j]-=mean;power+=lift[j]*lift[j];}
    // soften so a hit a few ms early or late still counts
    const soft=new Float32Array(n);for(let j=0;j<n;j++)soft[j]=.25*lift[(j+n-1)%n]+.5*lift[j]+.25*lift[(j+1)%n];
    const memo=new Map();
    // How alike the loop is to itself, moved along by l. Wrapped round for a true loop, or not for a file with a tail.
    const alike=(l,wrap)=>{
      const key=wrap?l%n:-l-1;if(memo.has(key))return memo.get(key);
      let s=0;const end=wrap?n:n-l;for(let j=0;j<end;j++)s+=lift[j]*soft[(j+l)%n];
      s/=power*end/n;memo.set(key,s);return s;
    };
    const again=(time,wrap)=>{const l=time*fps,f=Math.floor(l),t=l-f;return l>=n*(wrap?1.001:.8)?null:alike(f,wrap)*(1-t)+alike(f+1,wrap)*t;};
    const score=(bpm,wrap)=>{
      const beat=60/bpm;let s=0,w=0;
      for(const [m,g] of [[.25,.35],[.5,.7],[1,1],[2,1],[4,1]]){const v=again(beat*m,wrap);if(v===null)continue;s+=g*v;w+=g;}
      return w?{raw:s/w,v:s/w-.18*Math.log2(bpm/112)**2}:{raw:0,v:-9};
    };
    let best=null;const offer=(bpm,beats,bonus)=>{const {raw,v}=score(bpm,!!beats);if(!best||v+bonus*Math.min(1,Math.max(0,raw)/.15)>best.score)best={bpm,beats,raw,score:v+bonus*Math.min(1,Math.max(0,raw)/.15)};};
    for(let b=1;b<=256;b++){
      const bpm=b*60/seconds;if(bpm<55||bpm>200)continue;
      const bars=b/4;offer(bpm,b,Number.isInteger(Math.log2(b))?.12:Number.isInteger(bars)?.09:-.05);
    }
    for(let bpm=60;bpm<190;bpm*=1.004)offer(bpm,0,-.08);
    if(!best.beats)for(let c=best.bpm,k=-6;k<=6;k++)offer(c*(1+k*.0006),0,-.08);
    return best.raw>.04?best:null;
  }
  // Keep pitch: overlap short slices, nudging each one until its wave lines up with the one before.
  // Every hit is pinned: it is copied across untouched and lands exactly where the new tempo puts it.
  // Only the sound between hits is stretched, and everything wraps round, so the loop has no seam.
  // Move only the closest attack near each interior grid line. Interpolate the
  // remaining attacks between those anchors so offbeats retain their groove.
  function timing(hits,n,m,sr,steps,strength){
    const anchors=[{from:0,to:0}],spacing=n/steps,margin=Math.min(spacing*.28,sr*.09);
    const lead=Math.round(sr*.0015); // attacks() includes a little sound before the transient
    for(const from of hits){
      const line=Math.round((from+lead)/spacing);
      if(line<=0||line>=steps)continue;
      const error=line*spacing-from-lead;
      if(Math.abs(error)>margin)continue;
      if(anchors.at(-1).line===line){
        if(Math.abs(error)>=Math.abs(anchors.at(-1).error))continue;
        anchors.pop();
      }
      anchors.push({from,to:Math.round((from+strength*error)*m/n),line,error});
    }
    if(anchors.length===1)return null;
    anchors.push({from:n,to:m});
    let j=1;
    return from=>{
      while(anchors[j].from<from)j++;
      const a=anchors[j-1],b=anchors[j];
      return Math.round(a.to+(from-a.from)*(b.to-a.to)/(b.from-a.from));
    };
  }
  function stretchHits(channels,m,sr,steps=0,strength=.75){
    const n=channels[0].length;if(m===n&&!steps)return channels.map(c=>c.slice());
    const half=Math.max(32,Math.min(Math.floor(sr*.023),n>>2,m>>2)),size=2*half,seek=Math.min(Math.floor(sr*.012),n>>2);
    const mono=new Float32Array(n);for(const c of channels)for(let i=0;i<n;i++)mono[i]+=c[i]/channels.length;
    const hits=attacks(mono,sr),warp=steps&&timing(hits,n,m,sr,steps,strength);
    if(!warp&&m===n)return channels.map(c=>c.slice());
    const win=new Float32Array(size);for(let i=0;i<size;i++)win[i]=.5-.5*Math.cos(2*Math.PI*(i+.5)/size);
    const pins=[{from:0,to:0}];
    for(const from of hits){const to=warp?warp(from):Math.round(from*m/n);if(Math.min(to-pins.at(-1).to,from-pins.at(-1).from)>size&&m-to>size&&n-from>size)pins.push({from,to});}
    pins.push({from:n,to:m});
    const out=channels.map(()=>new Float32Array(m)),weight=new Float32Array(m);
    const lay=(from,to)=>{for(let i=0;i<size;i++){const o=mod(to-half+i,m),j=mod(from-half+i,n);weight[o]+=win[i];for(let ch=0;ch<out.length;ch++)out[ch][o]+=win[i]*channels[ch][j];}};
    for(let p=0;p<pins.length-1;p++){
      const a=pins[p],b=pins[p+1],gap=b.to-a.to,hops=Math.max(1,Math.round(gap/half));let last=a.from,lastTo=a.to;lay(a.from,a.to);
      for(let k=1;k<hops;k++){
        const to=a.to+Math.round(k*gap/hops),next=last+to-lastTo,ideal=Math.round(a.from+(to-a.to)*(b.from-a.from)/gap);
        // Never reach into the next hit early, or back into the one just played.
        const hi=b.from-half+Math.round(sr*.001),lo=Math.min(hi,a.from+(k===1?0:half)),close=k===hops-1,ahead=b.from-(b.to-to);
        let from=Math.max(lo,Math.min(hi,ideal)),top=-Infinity;
        const score=f=>{
          let dot=0,power=1e-9;
          for(let i=-half;i<0;i+=4){const v=mono[mod(f+i,n)];dot+=v*mono[mod(next+i,n)];power+=v*v;}
          if(close)for(let i=0;i<half;i+=4){const v=mono[mod(f+i,n)];dot+=v*mono[mod(ahead+i,n)];power+=v*v;}
          return dot/Math.sqrt(power);
        };
        const mid=from;
        if(k===1&&next<=hi)from=next;
        else{
          for(let f=Math.max(lo,mid-seek),end=Math.min(hi,mid+seek);f<=end;f+=4){const v=score(f);if(v>top){top=v;from=f;}}
          for(let f=Math.max(lo,from-3),end=Math.min(hi,from+3);f<=end;f++){const v=score(f);if(v>top){top=v;from=f;}}
        }
        lay(from,to);last=from;lastTo=to;
      }
    }
    for(const c of out)for(let i=0;i<m;i++)if(weight[i]>1e-6)c[i]/=weight[i];
    return out;
  }
  // For the loop deck: one cut, turned round if asked, retuned, and made exactly `frames` long.
  function fit(parts,{frames,mode,tune=0,reverse=false,rate,steps=0,strength}){
    if(reverse)for(const c of parts)c.reverse();
    let out;
    if(mode==='pitch'){
      out=parts.map(c=>resample(c,frames));
      if(steps)out=stretchHits(out,frames,rate,steps,strength);
    }
    else{const n=Math.max(64,Math.round(parts[0].length/2**(tune/12)));out=stretchHits(tune?parts.map(c=>resample(c,n)):parts,frames,rate,steps,strength);}
    // A cut can land mid-wave, and the end jumping to the start would click on every repeat. Bend the last
    // few milliseconds to arrive exactly where the loop begins. The start keeps its attack, untouched.
    const tail=Math.min(Math.round(rate*.006),frames>>2);
    for(const c of out){
      const jump=c[0]-c[frames-1];
      for(let i=0;i<tail;i++)c[frames-1-i]+=jump*(.5+.5*Math.cos(Math.PI*(i+1)/(tail+1)));
    }
    return out;
  }
  return {guess,hear,resample,stretchHits,fit};
};
window.GhostStretch=makeStretch();
