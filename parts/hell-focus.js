'use strict';
// Optional slot focus. Retain the normal dry bus for the mixer and recorder.
// Split one row into its own branch before the Lab, then rejoin after Hell Track.
window.HellFocus=(()=>{
 const taps=new Set();
 function refresh(tap,immediate=false){
  const {bus,level,pan}=tap,t=ctx.currentTime;
  const set=(param,v)=>{
   param.cancelScheduledValues(t);
   if(immediate)param.setValueAtTime(v,t);else param.setTargetAtTime(v,t,.006);
  };
  set(level.gain,(bus==='loops'?mixer.loopLevel:mixer.drumLevel)*stripGain(bus));
  set(pan.pan,deskOf(bus).pan);
 }
 function available(edges,id){
  const inputs=edges.filter(e=>e.to===id);
  if(inputs.length!==1||!['loops','drums'].includes(inputs[0].from))return '';
  return inputs[0].from;
 }
 function connect(engine,state,edges){
  for(const t of engine.focusTaps||[]){t.row.disconnect(t.level);t.level.disconnect();t.pan.disconnect();t.invert.disconnect();eqRemove(t.eq);taps.delete(t)}
  engine.focusTaps=[];
  const routes=new Map();
  for(const m of state.modules){
   if(m.type!=='helltrack')continue;
   const unit=engine.units.get(m.id);if(!unit)continue;
   unit.focus=null;
   const bus=available(edges,m.id),focus=m.params.course.focus;
   if(!bus||!focus?.startsWith(bus+':'))continue;
   const r=Number(focus.split(':')[1]),row=(bus==='drums'?channels:loopChannels)[r]?.pan;
   if(!row)continue;
   const c=engine.ctx,level=c.createGain(),pan=c.createStereoPanner(),invert=c.createGain();
   const tap={row,level,pan,bus,invert};
   refresh(tap,true);row.connect(level);
   tap.eq=eqPlace(bus,level,pan);   // the same curve as the full channel, or the two would no longer cancel
   pan.connect(invert);invert.gain.value=-1;
   // Remaining rows = full channel minus the solo row. Both paths have identical gain and pan.
   routes.set(m.id,{source:pan,rest:[engine.source(bus),invert]});
   unit.focus=focus;taps.add(tap);engine.focusTaps.push(tap);
  }
  return routes;
 }
 return {available,connect,sync(){for(const tap of taps)refresh(tap)}};
})();
