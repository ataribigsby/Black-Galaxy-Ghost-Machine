'use strict';
const gravitron=(()=>{
 const panel=$('gravityPanel'),key=$('gravityKey');
 let pending;
 const synth=createGravitron($('gravityRack'),{
  visible:()=>panel.open,
  audio:async()=>{await ensureAudio();return {ctx,dest:lab.engine.master}},
  active:on=>{
   key.classList.toggle('running',on);
   key.title=on?'Gravitron is running. Open controls or use Stop all.':'Gravitron drone synthesizer';
  },
  changed:()=>{clearTimeout(pending);pending=setTimeout(persist,180)}
 });
 key.onclick=()=>{panel.showModal();synth.wake()};
 $('gravityBack').onclick=()=>panel.close();
 panel.onclose=()=>{clearTimeout(pending);persist()};
 $('stop').addEventListener('click',synth.stop);
 return synth;
})();
