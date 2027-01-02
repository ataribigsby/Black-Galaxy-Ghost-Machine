'use strict';
// All positions are integral sample frames. A clip reads a window of one immutable reel.
// Empty space stays silent so a splice never shifts the downbeats of later bars.
const SpliceAudio=(()=>{
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const end=c=>c.at+c.len;
  const fresh=len=>({at:0,len,src:0,rev:false,gain:1,fi:0,fo:0,blend:false});
  const index=(c,i)=>c.src+(c.rev?c.len-1-i:i);
  // This also unrolls hidden tape for negative left or right > len.
  function windowOf(c,left,right){
    const len=right-left;
    return {...c,at:c.at+left,len,src:c.src+(c.rev?c.len-right:left),
      fi:clamp(c.fi-Math.max(0,left),0,len),fo:clamp(c.fo-Math.max(0,c.len-right),0,len),
      blend:left===0&&c.blend};
  }
  function split(clips,t){
    const i=clips.findIndex(c=>c.at<t&&end(c)>t);
    if(i<0)return;
    const c=clips[i],n=t-c.at;
    clips.splice(i,1,windowOf(c,0,n),windowOf(c,n,c.len));
  }
  function put(clips,c){
    split(clips,c.at);split(clips,end(c));
    return [...clips.filter(x=>x.at<c.at||x.at>=end(c)),c].sort((a,b)=>a.at-b.at);
  }
  function level(c,i){
    return c.gain*Math.min(1,c.fi?i/c.fi:1,c.fo?(c.len-1-i)/c.fo:1);
  }
  function paint(stroke,t){
    const {a,b,v,w}=stroke;
    return v+(w-v)*(t-a)/(b-a);
  }
  function render(source,state,beats){
    const {length:n,sampleRate}=source,{clips,echoes}=state;
    const output=new AudioBuffer({numberOfChannels:2,length:n,sampleRate});
    const delay=Math.max(1,Math.round(n/beats/2));
    let send;
    if(echoes.length){
      send=new Float32Array(n);
      for(const s of echoes)for(let i=s.a;i<s.b;i++)send[i]=paint(s,i);
    }
    let peak=1;
    for(let k=0;k<2;k++){
      const input=source.getChannelData(Math.min(k,source.numberOfChannels-1)),out=output.getChannelData(k);
      for(const c of clips)for(let i=0;i<c.len;i++)out[c.at+i]=input[index(c,i)]*level(c,i);
      // Crossfade the audible sides of a join without changing either clip’s time.
      // Reflect the boundary samples so discarded sound never leaks into the join.
      for(let j=1;j<clips.length;j++){
        const a=clips[j-1],b=clips[j];
        if(!b.blend||end(a)!==b.at)continue;
        const span=Math.min(Math.round(sampleRate*.014),a.len>>1,b.len>>1);
        function sample(c,i){
          const j=i<0?-i-1:i>=c.len?2*c.len-i-1:i;
          return input[index(c,j)]*level(c,j);
        }
        for(let i=-span;i<span;i++){
          const wet=.5+.5*Math.sin(i/span*Math.PI/2);
          out[b.at+i]=sample(a,a.len+i)*(1-wet)+sample(b,i)*wet;
        }
      }
      if(send){
        // Four eighth-note taps. The tail wraps into the next pass of the loop.
        const dry=out.slice();
        for(let i=0;i<n;i++)if(send[i]){
          let x=dry[i]*send[i]*.72;
          for(let tap=1;tap<=4;tap++){out[(i+tap*delay)%n]+=x;x*=.53;}
        }
      }
      for(const value of out)peak=Math.max(peak,Math.abs(value));
    }
    if(peak>1)for(let k=0;k<2;k++){
      const out=output.getChannelData(k);
      for(let i=0;i<n;i++)out[i]/=peak;
    }
    return output;
  }
  // Save one source reel for all the windows. Keep this out of the small localStorage patch.
  function pack(reel,{clips,stage,echoes}){
    return {version:1,wav:encode(waveFile(reel)),duration:reel.duration,...structuredClone({clips,stage,echoes})};
  }
  function restore(slot){
    const s=slot.splices;
    if(!s||slot.a||Math.abs(slot.b-slot.buffer.duration)>.001||slot.reverse||slot.quantize||slot.tune)return;
    // A malformed or newer edit list must never prevent playback of the rendered WAV.
    if(s.version!==1||typeof s.wav!=='string'||s.wav.length>62000000||
       !Number.isFinite(s.duration)||Math.abs(s.duration-slot.buffer.duration)>.001)return;
    try{
      const reel=unpack({wav:s.wav,a:0,b:s.duration,beat:1}).buffer,n=reel.length;
      if(![s.clips,s.stage,s.echoes].every(Array.isArray)||!s.clips.length)return;
      const {clips,stage,echoes}=structuredClone(s);
      for(const c of [...clips,...stage]){
        if(![c.at,c.src,c.len,c.fi,c.fo].every(i=>Number.isInteger(i)&&i>=0&&i<=n)||
           !c.len||end(c)>n||c.src+c.len>n||c.fi>c.len||c.fo>c.len||
           !Number.isFinite(c.gain)||c.gain<0||c.gain>2||typeof c.rev!=='boolean')return;
      }
      if(clips.some((c,i)=>i&&c.at<end(clips[i-1])))return;
      for(const e of echoes){
        if(!Number.isInteger(e.a)||!Number.isInteger(e.b)||e.a<0||e.b>n||e.a>=e.b||
           ![e.v,e.w].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return;
      }
      return {reel,state:{clips,stage,echoes,sel:clips[0],cursor:0,copy:null}};
    }catch{return;}
  }
  return {clamp,end,fresh,index,windowOf,split,put,level,paint,render,pack,restore};
})();
