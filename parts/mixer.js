'use strict';
// THE MIXER: the paths from drums, synths and loops to the Effects Lab. Its page is mixer-panel.js.
// Each channel ends in a strip: a gate that Mute and Solo close, then its pan. That is where its cables
// in the Lab begin, so echoes ring on after a mute. The faders sit just before: an instrument's own
// synthLevel, mixer.drumLevel and mixer.loopLevel. A strip stays when its instrument is unplugged,
// because it costs nothing and Undo may bring the instrument back.
const strips=new Map();
const channelIds=()=>[...instruments.map(i=>'synth:'+i.id),'drums','loops'];
// What the mixer adds to a channel: {pan, mute, solo}. Drums and Loops keep the mutes they always had.
const deskOf=id=>mixer.desk?.[id]||{pan:0,mute:false,solo:false};
function setDesk(id,change){mixer.desk={...mixer.desk,[id]:{...deskOf(id),...change}};}
const mutedOf=id=>id==='drums'?mixer.drumMute:id==='loops'?mixer.loopMute:deskOf(id).mute;
const soloing=()=>channelIds().some(id=>deskOf(id).solo);
// Why a channel can't be heard, in words for the message line, or '' when it can.
function silent(id){
  const name=id==='drums'?'Drums are':id==='loops'?'Loops are':'This instrument is',synth=id.startsWith('synth:');
  if(id==='drums'&&mixer.drumMute||id==='loops'&&mixer.loopMute||synth&&mixer.synthMute)return (synth?'Synths are':name)+' muted. Use the lit Mute key to hear them.';
  if(mutedOf(id))return name+' muted in the Mixer.';
  return !deskOf(id).solo&&soloing()?name+' quiet because something else is on Solo in the Mixer.':'';
}
function strip(id){
  let s=strips.get(id);
  if(!s){
    // Always two channels, so that a pan in the middle passes every sound through untouched.
    const gate=ctx.createGain(),pan=ctx.createStereoPanner();gate.channelCount=2;gate.channelCountMode='explicit';
    s={gate,pan};s.gate.gain.value=stripGain(id);pan.pan.value=deskOf(id).pan;
    eqPlace(id,gate,pan);pan.connect(id.startsWith('synth:')?synthBus:dryMix);strips.set(id,s);
  }
  return s;
}
// Panning folds both sides into one speaker, which sounds louder, so it eases down as it turns.
const stripGain=id=>silent(id)?0:(1+Math.sin(Math.abs(deskOf(id).pan)*Math.PI/2))**-.25;
// The sound of one of the Lab's channels, before any effects.
const channelSound=id=>strip(id).pan;
function initBuses(){
  synthBus=ctx.createGain();drumBus=ctx.createGain();drumInput=ctx.createGain();dryMix=ctx.createGain();
  rackIn=ctx.createGain();synthBus.connect(dryMix);drumInput.connect(drumBus).connect(strip('drums').gate);
  for(let r=0;r<M.drumNames.length;r++){
    const gain=ctx.createGain(),pan=ctx.createStereoPanner();
    eqPlace('drum:'+r,gain,pan);pan.connect(drumInput);channels.push({gain,pan});
  }
  initLoops();
  mixDrums(true);
}
function mixDrums(now=false){
  refreshMixer();
  if(!drumBus)return;
  const set=(param,value)=>{
    const t=ctx.currentTime;param.cancelScheduledValues(t);
    if(now)param.setValueAtTime(value,t);else param.setTargetAtTime(value,t,.006);
  };
  syncRigs();for(const [id,s] of strips){set(s.gate.gain,stripGain(id));set(s.pan.pan,deskOf(id).pan);}
  for(const rig of rigs.values())set(rig.level.gain,rig.inst.settings.synthLevel??1);set(drumBus.gain,mixer.drumLevel);
  channels.forEach(({gain,pan},i)=>{set(gain.gain,mixer.slots[i].level);set(pan.pan,mixer.slots[i].pan);});
  mixLoops(set);eqSync();window.HellFocus.sync();
}
