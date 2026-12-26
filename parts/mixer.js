'use strict';
// THE MIXER: the paths from drums, synths and loops to the Effects Lab.
// Each instrument plays into a strip of its own, which is where its cables in the Lab begin. A strip stays
// when its instrument is unplugged, because it costs nothing and Undo may bring the instrument back.
const strips=new Map();
function strip(id){
  let s=strips.get(id);
  if(!s){s=ctx.createGain();s.gain.value=mixer.synthMute?0:1;s.connect(synthBus);strips.set(id,s);}
  return s;
}
// The sound of one of the Lab's channels, before any effects.
const channelSound=id=>id==='drums'?drumBus:id==='loops'?loopBus:strip(id.slice(6));
function initBuses(){
  synthBus=ctx.createGain();drumBus=ctx.createGain();drumInput=ctx.createGain();dryMix=ctx.createGain();
  rackIn=ctx.createGain();synthBus.connect(dryMix);drumInput.connect(drumBus).connect(dryMix);
  for(const name of M.drumNames){
    const gain=ctx.createGain(),pan=ctx.createStereoPanner();
    gain.connect(pan).connect(drumInput);channels.push({gain,pan});
  }
  initLoops();
  mixDrums(true);
}
function mixDrums(now=false){
  if(!drumBus)return;
  const set=(param,value)=>{
    const t=ctx.currentTime;param.cancelScheduledValues(t);
    if(now)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.006);
  };
  syncRigs();for(const s of strips.values())set(s.gain,mixer.synthMute?0:1);
  for(const rig of rigs.values())set(rig.level.gain,rig.inst.settings.synthLevel??1);set(drumBus.gain,mixer.drumMute?0:mixer.drumLevel);
  channels.forEach(({gain,pan},i)=>{set(gain.gain,mixer.slots[i].level);set(pan.pan,mixer.slots[i].pan);});
  mixLoops(set);
}
