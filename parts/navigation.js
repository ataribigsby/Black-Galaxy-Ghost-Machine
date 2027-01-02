'use strict';
// MOVING AROUND: Studio, Sequencer, Effects Lab, Mixer and Tape Deck.
let retreat=null;
function go(next,returning=false){
  if(retreat){
    if(next==='home')return;
    retreat.cancel();retreat=null;document.body.classList.remove('backstep');
  }
  if(next==='home'&&view!==next&&!returning&&!reduced.matches&&$('screen').animate){
    document.body.classList.add('backstep');
    const origin=document.body.style.getPropertyValue('--focus');
    const motion=retreat=$('screen').animate([
      {opacity:1,transform:'scale(1)',transformOrigin:origin},
      {opacity:0,transform:'scale(.74)',transformOrigin:origin}
    ],{duration:160,easing:'cubic-bezier(.40,0,.78,.56)',fill:'forwards'});
    motion.onfinish=()=>{
      if(motion!==retreat)return;
      retreat=null;motion.cancel();document.body.classList.remove('backstep');go('home',true);
    };
    return;
  }
  if(next===view)return;
  endPaint();
  if(document.body.classList.contains('songSuper'))setSongSuper(false);
  if($('studio').classList.contains('superView'))$('superView').click();
  const prior=view;
  document.body.classList.toggle('lean',prior==='home'||next==='home');
  view=next;roomMechanics.restore();
  document.body.dataset.view=next;
  $('work').hidden=next==='home';$('studio').hidden=next!=='keys';$('labPanel').hidden=next!=='lab';$('tape').hidden=next!=='tape';$('mixerPanel').hidden=next!=='mixer';
  $('nav').querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',b.dataset.target===view?'page':'false'));
  window.scrollTo(0,0);$('status').classList.remove('show');
  if(next!=='home')document.body.style.setProperty('--focus',({tape:'14% 56%',keys:'51% 70%',mixer:'51% 88%',lab:'88% 56%'})[next]);
  mode=next==='lab'?'lab':screenMode;
  if(view==='tape'){refreshSources();updateReelUI();drawTape();}
  updateMode();if(view==='keys'&&screenMode==='song')renderSong();
syncConsole();
  if(next==='mixer')refreshMixer();else if(prior==='mixer')leaveMixer();
  if(next==='lab'){lab.render();requestAnimationFrame(()=>lab.draw());}
  if(document.activeElement!==document.body&&document.activeElement?.offsetParent===null)(next==='home'?document.querySelector('#stations [data-target='+prior+'],.meters [data-target='+prior+']'):$('nav').querySelector('[aria-current=page]')).focus({preventScroll:true});
}

$('help').onclick=()=>$('manual').showModal();

document.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>go(b.dataset.target));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&$('studio').classList.contains('superView')&&!document.querySelector('dialog[open]')){
    $('superView').click();$('superView').focus();return;
  }
  if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&!e.target.closest('input,select')){
    if(!e.defaultPrevented&&document.body.classList.contains('songSuper')){
      if(rowMove)finishRowMove(false);else setSongSuper(false);
      return;
    }
    if(view==='keys'&&Arkadia.isOpen){Arkadia.show(false);return;}
    if(view==='keys'&&synthOpen){toggleSynth(false);return;}
    if(lab.pending)$('labCancel').click();else if(!e.defaultPrevented)go('home');
  }
});
