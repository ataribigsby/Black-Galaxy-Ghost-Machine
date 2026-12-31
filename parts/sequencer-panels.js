'use strict';
// THE PANEL SWITCH: Synth, Drums and Loops share one glass.
function refreshSwitch(){
  const active=loopPanel?'loops':drumPanel?'drums':'synth',muted=mixer[active.replace(/s$/,'')+'Mute'];
  // Loading or undoing a project can switch panels while the studio bar is tucked away.
  if((active!=='synth'||screenMode!=='pattern'||synthOpen)&&$('studio').classList.contains('superView'))$('superView').click();
  $('duplicatePattern').hidden=$('deletePattern').hidden=loopPanel;
  $('clearLoopSlot').hidden=!loopPanel;
  $('muteActive').setAttribute('aria-pressed',String(muted));
  $('muteActive').setAttribute('aria-label','Mute '+active);
  $('muteActive').title=(muted?'Unmute ':'Mute ')+active;
  $('synthPanelKey').classList.toggle('muted',mixer.synthMute);
  $('drumPanelKey').classList.toggle('muted',mixer.drumMute);$('loopPanelKey').classList.toggle('muted',mixer.loopMute);
  $('synthPanelKey').setAttribute('aria-pressed',String(active==='synth'));$('loopPanelKey').setAttribute('aria-pressed',String(loopPanel));
  $('drumPanelKey').setAttribute('aria-pressed',String(drumPanel));
  $('studio').dataset.instrument=active;$('loopFace').hidden=$('loopPlate').hidden=!loopPanel;$('barCount').parentElement.firstChild.textContent=loopPanel?'Pattern length':'Loop';
  $('synthFace').hidden=$('synthSound').hidden=$('octaveRocker').hidden=active!=='synth';
  $('kitFiles').hidden=$('drumFace').hidden=$('sampler').hidden=$('kitDisplay').hidden=!drumPanel;
  const choir=inst.type==='seance',bass=inst.type==='undertow',strings=inst.type==='rumple',orbit=inst.type==='orbit',fun=inst.type==='fun';
  const memory=inst.type==='memory';
  $('memoryPanel').hidden=!synthOpen||!memory;
  if(memory&&synthOpen)MemoryMachine.refresh();
  $('synthTools').hidden=!synthOpen;$('moreSound').hidden=!synthOpen||choir||bass||strings||orbit||fun||memory;$('funPanel').hidden=!synthOpen||!fun;if(synthOpen&&fun)requestAnimationFrame(lightFun);$('orbitPanel').hidden=!synthOpen||!orbit;$('rumplePanel').hidden=!synthOpen||!strings;if(synthOpen&&strings)requestAnimationFrame(spin);$('undertowPanel').hidden=!synthOpen||!bass;if(synthOpen&&bass)requestAnimationFrame(swim);$('seancePanel').hidden=!synthOpen||!choir;$('seanceMainControls').hidden=!choir;
  $('more').setAttribute('aria-expanded',String(synthOpen));$('moreHint').textContent=synthOpen?'Close':'Open';
  $('studio').classList.toggle('inst-open',synthOpen);$('instTitle').hidden=!synthOpen;
  seatCabinet();
  $('leaveLabel').textContent=screenMode==='song'?'Song':'Grid';
}
$('muteActive').onclick=()=>{
  const key=loopPanel?'loopMute':drumPanel?'drumMute':'synthMute';
  remember();mixer[key]=!mixer[key];mixDrums();refreshSwitch();persist();
};
let cabinetReady=false;
function seatCabinet(){if(cabinetReady)Cabinet.place();}
function flipPanel(next){                                    // 'synth', 'drums' or 'loops'
  const order=['synth','drums','loops'],now=loopPanel?'loops':drumPanel?'drums':'synth';if(next===now)return;
  endPaint();endBeat();finishFader();
  synthOpen=false;drumPanel=next==='drums';loopPanel=next==='loops';updateMode();refreshSampler();showRanges();
  if(!reduced.matches){
    const turn=order.indexOf(next)>order.indexOf(now)?1:-1;
    for(const el of [$({synth:'synthFace',drums:'drumFace',loops:'loopFace'}[next]),$({synth:'synthSound',drums:'sampler',loops:'loopPlate'}[next])]){
      el.animate([
        {transform:'perspective(900px) rotateX('+(turn*30)+'deg) translateY('+(-turn*6)+'%)',filter:'brightness(.32)',opacity:.12},
        {transform:'perspective(900px) rotateX('+(-turn*2)+'deg)',filter:'brightness(1.1)',opacity:1,offset:.72},
        {transform:'perspective(900px) rotateX(0deg)',filter:'brightness(1)',opacity:1}
      ],{duration:290,easing:'cubic-bezier(.21,.67,.22,1)'});
    }
  }
  persist();
}
$('synthPanelKey').onclick=()=>flipPanel('synth');$('drumPanelKey').onclick=()=>flipPanel('drums');
