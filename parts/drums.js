'use strict';
// THE DRUM MACHINE: playing hits.
function endHit(v,t){
  if(v.endsAt<=t)return;
  v.endsAt=t;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(0,t,.003);
  try{v.node.stop(t+.019);}catch{}
}
function stopHits(r){
  if(ctx)for(const v of drumVoices)if(r===undefined||v.row===r)endHit(v,ctx.currentTime);
}
function triggerHit(r,velocity,time){
  const sample=kit[r];if(!sample)return;
  window.HellTrack.clock({t:time,note:true},'drums',r);
  const hat=r>=2&&r<=4;
  for(const v of drumVoices){
    if(v.time>time)continue;
    if(v.row===r||(hat&&v.row>=2&&v.row<=4))endHit(v,time);
  }
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  node.buffer=sample.buffer;node.playbackRate.value=Math.pow(2,mixer.slots[r].tune/12);
  gain.gain.value=velocity/127;node.connect(gain).connect(channels[r].gain);
  const voice={node,gain,row:r,time,endsAt:Infinity};drumVoices.add(voice);
  node.onended=()=>{node.disconnect();gain.disconnect();drumVoices.delete(voice);};
  node.start(time);
  if(!silent('drums')){window.GhostVeil?.hit(r,velocity,time);window.SolidStudio?.hit(r,velocity,time);}
}
async function previewHit(r,velocity=mixer.velocity){
  if(!kit[r]){status('Choose '+M.drumNames[r]+' on the left to load a sound.');return;}
  if(silent('drums')){status(silent('drums'));return;}
  try{await ensureAudio();triggerHit(r,velocity,ctx.currentTime+.01);flashHit(r);}
  catch(e){status(e.message);}
}
