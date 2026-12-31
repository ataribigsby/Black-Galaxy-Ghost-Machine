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
 function showPedal(open){
  resetView();
  drawer.hidden=open;rack.hidden=!open;
  panel.classList.toggle('instrument',open);
  back.textContent=open?'← Junk Drawer':'← Studio';
  $('drawerTitle').textContent=open?'Gravitron':'Junk Drawer';
  panel.setAttribute('aria-label',$('drawerTitle').textContent);
  panel.scrollTop=0;
  if(open){synth.wake();rack.shadowRoot.getElementById('power').focus({preventScroll:true})}
  else if(panel.open)pedal.focus({preventScroll:true});
 }
 key.onclick=()=>{
  if(view!=='home'||panel.open)return;
  showPedal(false);panel.showModal();
 };
 pedal.onclick=()=>{if(view==='home'&&panel.open)showPedal(true)};
 back.onclick=()=>rack.hidden?panel.close():showPedal(false);
 $('drawerExit').onclick=()=>panel.close();
 panel.oncancel=e=>{if(!rack.hidden){e.preventDefault();showPedal(false)}};
 panel.onclick=e=>{if(e.target===panel)panel.close()};
 panel.onclose=()=>{clearTimeout(pending);persist()};
 $('stop').addEventListener('click',synth.stop);
 return synth;
})();
