'use strict';
// Read-only meter branches. Keep aggregate numbers for twelve seconds, never audio.
(()=>{
  const taps=new WeakMap(),history=[];
  let fault='';
  const db=x=>x>0?Math.round(200*Math.log10(x))/10:null;
  function stereo(node){
    if(!taps.has(node)){
      const split=ctx.createChannelSplitter(2);
      node.connect(split);
      taps.set(node,[0,1].map(i=>{
        const a=ctx.createAnalyser();a.fftSize=2048;split.connect(a,i);
        return {a,data:new Float32Array(a.fftSize)};
      }));
    }
    return taps.get(node);
  }
  function measure(row,id,node){
    if(!node)return;
    const pair=row.levels[id]??=[{peak:0,power:0,n:0,over:0},{peak:0,power:0,n:0,over:0}];
    stereo(node).forEach(({a,data},i)=>{
      a.getFloatTimeDomainData(data);
      const m=pair[i];let peak=0,power=0;
      for(let k=0;k<data.length;k++){
        const x=data[k];peak=Math.max(peak,Math.abs(x));power+=x*x;
      }
      m.peak=Math.max(m.peak,peak);m.power+=power;m.n+=data.length;
      if(peak>=1)m.over++;
    });
  }
  function sample(){
    const engine=lab.engine;
    if(!ctx||ctx.state!=='running'||!engine?.ready||fault)return;
    const now=performance.now();
    let row=history.at(-1);
    if(!row||now-row.at>=1000){
      row={at:now,audioTime:ctx.currentTime,levels:{},reads:0,reduction:0,slots:new Set()};
      history.push(row);if(history.length>12)history.shift();
    }
    row.reads++;
    row.reduction=Math.min(row.reduction,engine.limiter.reduction);
    measure(row,'output',master);
    measure(row,'beforeLimiter',engine.gate);
    measure(row,'afterLimiter',engine.limiter);
    for(const [id,s] of strips)measure(row,'strip:'+id,s.pan);
    loopVoices.forEach((v,i)=>{
      if(v){row.slots.add(i+1);measure(row,'loop:'+(i+1),loopChannels[i].pan);}
    });
    for(const [id,unit] of engine.units)measure(row,'effect:'+id,unit.output);
  }
  // Reuse the animation clock. Never let a meter failure stop the transport.
  let next=0;
  function tick(){
    const now=performance.now();
    if(now<next)return;
    next=now+32;
    try{sample();}catch(e){fault=e.message;}
  }
  window.StudioAudioDebug={tick};
  function readings(){
    const now=performance.now();
    return history.filter(r=>now-r.at<12000).map(r=>({
      ageMs:Math.round(now-r.at),audioTime:r.audioTime,reads:r.reads,activeLoopSlots:[...r.slots],
      strongestLimiterReductionDb:Math.round(r.reduction*10)/10,
      levels:Object.fromEntries(Object.entries(r.levels).map(([id,pair])=>[id,pair.map(m=>({
        peakDbfs:db(m.peak),rmsDbfs:db(Math.sqrt(m.power/m.n)),windowsAtFullScale:m.over
      }))]))
    }));
  }
  function summary(rows){
    if(!rows.length)return 'No recent audio readings. Play the problem section, then export while you hear it.';
    const peak=Math.max(...rows.flatMap(r=>r.levels.output?.map(m=>m.peakDbfs??-Infinity)??[]));
    const reduction=Math.min(...rows.map(r=>r.strongestLimiterReductionDb));
    const over=rows.some(r=>r.levels.output?.some(m=>m.windowsAtFullScale));
    return 'Output peak '+(Number.isFinite(peak)?peak+' dBFS':'silent')+' · Limiter reduction '+Math.abs(reduction)+' dB. '+
      (over?'Output reached full scale.':'No full-scale output detected in sampled windows.');
  }
  const format=b=>b&&({seconds:b.duration,sampleRate:b.sampleRate,channels:b.numberOfChannels});
  function report(){
    const rows=readings(),engine=lab.engine,c=engine?.limiter;
    return {
      report:'Studio 79 audio diagnostics',version:1,created:new Date().toISOString(),
      summary:summary(rows),meterError:fault||null,
      measurement:'Recent one-second groups of sampled Web Audio windows, left then right. Null dBFS means silence. Windows can overlap or miss transients. Internal signals can exceed full scale without clipping. The VU needles follow smoothed RMS, reaching the stop around -12 dBFS.',
      audio:{state:ctx?.state??'not started',sampleRate:ctx?.sampleRate,currentTime:ctx?.currentTime,
        baseLatency:ctx?.baseLatency,outputLatency:ctx?.outputLatency,worklet:engine?.worklet,
        masterGain:master?.gain.value,limiter:c&&{threshold:c.threshold.value,knee:c.knee.value,
          ratio:c.ratio.value,attack:c.attack.value,release:c.release.value,reduction:c.reduction}},
      transport:{view,playing,starting,sourceMode,mode,bpm,loop,selectedId,displayedBar,displayedStep,
        songCue,loopBars,voices:voices.size,activeLoop:activeLoop+1,auditionSlot:loopHeard<0?null:loopHeard+1},
      mixer,channels:channelIds().map(id=>({id,silencedBy:silent(id)||null,gate:strips.get(id)?.gate.gain.value,
        pan:strips.get(id)?.pan.pan.value})),
      settings,instruments,effects:lab.getState(),
      patterns:patterns.map(p=>({...p,grid:p.id===selectedId?pattern:p.grid})),song,
      loops:loopKit.map((s,i)=>{
        if(!s)return null;
        const v=loopVoices[i];
        return {...loopNotes(s),slot:i+1,source:format(s.buffer),active:!!v,rendered:format(v?.buffer),
          playbackRate:v?.rate,origin:v?.origin,gain:loopChannels[i]?.gain.gain.value};
      }),
      drums:kit.map((s,i)=>s&&({slot:i+1,name:s.name,source:format(s.buffer)})),
      tape:{playing:!!loopNode,recording:!!capture,route:tapeOut,take:reel&&reelNotes(reel),speed:reel&&tapeSpeed(reel)},
      preview:Crate.diagnostics(),recent:rows
    };
  }
  const panel=$('audioDebug'),message=$('debugReading'),button=$('debugExport');
  panel.ontoggle=()=>{if(panel.open)message.textContent=summary(readings());};
  button.onclick=async()=>{
    button.disabled=true;
    try{
      const data=report(),name='Studio-79-debug-'+data.created.slice(0,19).replace(/:/g,'-')+'.json';
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
      const saved=await saveStudioFile(name,'json',()=>blob,'Audio report');
      message.textContent=(saved?$('status').textContent:'Export canceled.')+' '+data.summary;
    }catch(e){message.textContent='Could not export diagnostics. '+e.message;}
    finally{button.disabled=false;}
  };
})();
