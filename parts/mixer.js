'use strict';
// THE MIXER: the paths from drums, synths and loops to the Effects Lab.
function initBuses(){
  synthBus=ctx.createGain();drumBus=ctx.createGain();drumInput=ctx.createGain();dryMix=ctx.createGain();
  rackIn=ctx.createGain();synthBus.connect(dryMix);drumInput.connect(drumBus).connect(dryMix);
  for(const name of M.drumNames){
    const gain=ctx.createGain(),pan=ctx.createStereoPanner();
    gain.connect(pan).connect(drumInput);channels.push({gain,pan});
  }
  // What each path sends to the Effects Lab: the instrument, plus any loops routed along with it.
  synthOut=ctx.createGain();drumOut=ctx.createGain();synthBus.connect(synthOut);drumBus.connect(drumOut);initLoops(synthOut,drumOut);
  mixDrums(true);
}
function mixDrums(now=false){
  if(!drumBus)return;
  const set=(param,value)=>{
    const t=ctx.currentTime;param.cancelScheduledValues(t);
    if(now)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.006);
  };
  set(synthBus.gain,mixer.synthMute?0:1);syncRigs();for(const rig of rigs.values())set(rig.level.gain,rig.inst.settings.synthLevel??1);set(drumBus.gain,mixer.drumMute?0:mixer.drumLevel);
  channels.forEach(({gain,pan},i)=>{set(gain.gain,mixer.slots[i].level);set(pan.pan,mixer.slots[i].pan);});
  mixLoops(set);
}
