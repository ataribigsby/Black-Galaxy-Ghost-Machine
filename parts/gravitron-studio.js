'use strict';
const gravitron=(()=>{
 const panel=$('gravityPanel'),key=$('gravityKey'),drawer=$('drawerScene'),pedal=$('drawerPedal'),rack=$('gravityRack'),back=$('gravityBack');
 const resetView=makeDrawerView(panel,drawer,pedal);
 let pending;
 const synth=createGravitron(rack,{
  visible:()=>panel.open&&!rack.hidden,
  audio:async()=>{await ensureAudio();return {ctx,dest:lab.engine.master}},
  active:on=>{
   key.classList.toggle('running',on);
   key.title=on?'Gravitron is running. Open the junk drawer or use Stop all.':'Open the junk drawer';
  },
  changed:()=>{clearTimeout(pending);pending=setTimeout(persist,180)}
 });
 const tape=$('drawerTape'),deck=$('memoryRack');
 function showPedal(open,memory=false){
  const previous=deck.hidden?pedal:tape;
  resetView();
  drawer.hidden=open||memory;rack.hidden=!open;deck.hidden=!memory;
  panel.classList.toggle('instrument',open||memory);
  back.textContent=open||memory?'← Junk Drawer':'← Studio';
  $('junkTitle').textContent=open?'Gravitron':memory?'Memory Machine':'Junk Drawer';
  panel.setAttribute('aria-label',$('junkTitle').textContent);
  panel.scrollTop=0;
  if(memory){MemoryMachine.inspect();$('mmPower').focus({preventScroll:true})}
  else if(open){synth.wake();rack.shadowRoot.getElementById('power').focus({preventScroll:true})}
  else if(panel.open)previous.focus({preventScroll:true});
 }
 key.onclick=()=>{
  if(view!=='home'||panel.open)return;
  showPedal(false);panel.showModal();
 };
 pedal.onclick=()=>{if(view==='home'&&panel.open)showPedal(true)};
 tape.onclick=()=>showPedal(false,true);
 back.onclick=()=>rack.hidden&&deck.hidden?panel.close():showPedal(false);
 $('drawerExit').onclick=()=>panel.close();
 panel.oncancel=e=>{if(!rack.hidden||!deck.hidden){e.preventDefault();showPedal(false)}};
 panel.onclick=e=>{if(e.target===panel)panel.close()};
 panel.onclose=()=>{clearTimeout(pending);persist()};
 $('stop').addEventListener('click',synth.stop);
 return synth;
})();
