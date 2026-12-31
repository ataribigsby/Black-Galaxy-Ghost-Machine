/* SOLID ROOM: joins the solid room (look-around/room.js) to the music. */
window.SolidStudio=(()=>{'use strict';
  const FOLDER='look-around/',$=id=>document.getElementById(id),scene=$('scene'),photo=$('wideGear').parentNode;
  const upright=matchMedia(document.querySelector('.photo source').media),calm=matchMedia('(prefers-reduced-motion:reduce)');
  const saved=n=>{try{return localStorage.getItem('lid-'+n)}catch{return null}},clamp=v=>Math.max(0,Math.min(1,v));
  let studio=null,room=null,view=null,R=null,canvas=null,loading=false,dead=false,hits=[];
  let pace=0,spun=0,last=0,low=0,level=0,shownNotes='',nextLook=0,lamps=0,waved='',needles=[],quality=1,slow=0,frames=0,skip=0;
  // A temporary fallback never changes the user's Look around preference.
  let resting=false,probe=null;
  function headroom(){
    if(!studio.playing||!on||!room||upright.matches){
      probe=null;
      if(resting){resting=false;arrange();}
      return;
    }
    if(resting||document.hidden)return;
    const now=performance.now(),audio=studio.ctx?.currentTime;
    if(!Number.isFinite(audio))return;
    if(!probe||now-probe.last>1500){probe={start:now,last:now,audio,frames:0,stalls:0,bad:0};return;}
    const gap=now-probe.last;
    probe.last=now;probe.frames++;
    if(gap>85)probe.stalls++;
    const ms=now-probe.start;
    if(ms<600&&gap<170)return;
    // Two slow windows, or one stall close to the scheduler's lookahead.
    const lag=ms-(audio-probe.audio)*1000;
    const bad=probe.stalls>=2||ms/probe.frames>45||lag>65;
    if(gap>=170||lag>145||bad&&probe.bad){
      resting=true;probe=null;arrange();return;
    }
    probe={start:now,last:now,audio,frames:0,stalls:0,bad};
  }
  let on=saved('room')!=='off';
  const save=(n,v)=>{try{localStorage.setItem('lid-'+n,v)}catch{}},showing=()=>!!room&&on&&!resting&&!upright.matches;

  async function open(){
    if(loading||dead||!on||upright.matches)return;loading=true;panel.tell();
    try{
      if(!window.SolidRoom)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=FOLDER+'room.js';s.onload=ok;s.onerror=()=>no(new Error('room.js did not load'));document.head.append(s);});
      R=window.SolidRoom;canvas=document.createElement('canvas');canvas.id='solidRoom';canvas.setAttribute('aria-hidden','true');
      canvas.addEventListener('webglcontextlost',()=>close(new Error('The graphics chip let go of the picture')));
      const made=await R.open(canvas,FOLDER+'art/');if(dead)return;
      view=R.look({range:()=>+saved('range')||20,sign:()=>saved('sign')==='-1'?-1:1,home:+saved('home')||109,lid:'/lid',active:()=>document.body.dataset.view==='home',changed:m=>{if(m==='tilt')$('tiltKey')?.remove();panel.tell();}});
      if(view.asks){const b=document.createElement('button');b.type='button';b.id='tiltKey';b.textContent='Tilt to look around';b.onclick=()=>{view.allow();b.remove();};scene.append(b);}
      $('wideGear').before(canvas);room=made; // under the holograms
      room.faces['boombox-3d.wave'].paint((g,w,h)=>R.wave(g,w,h));last=0;
      paint(true);arrange();
    }catch(e){close(e);}
  }
  // Without the 3D room the painting simply stays.
  function close(e){dead=true;room=null;canvas?.remove();$('tiltKey')?.remove();arrange();console.warn('Solid room is off, showing the painting:',e);}

  /* ---------- the page leans along ----------
     Name plates, the button over the TV and boombox, and the holograms all belong to the room, so they move with it. */
  const W=1672,H=941,G=705.75,PIVOT=3.3,PAIR=3.74,PLATES={tape:[226,560,2.95],keys:[861,560,3.3],lab:[1471,560,3.05]}; // where each plate points, in the painting, and how far away
  let eye=[1,0,1,0],zoom=1,veil=null,placed='';
  const spot=(u,v,z)=>[(u-W/2)/G*z,(H/2-v)/G*z,z];
  const turned=([x,y,z])=>{z-=PIVOT;[y,z]=[eye[0]*y-eye[1]*z,eye[1]*y+eye[0]*z];[x,z]=[eye[2]*x-eye[3]*z,eye[3]*x+eye[2]*z];return[x,y,z+PIVOT];};
  const seen=p=>{const q=turned(p);return[W/2+G*zoom*q[0]/q[2],H/2-G*zoom*q[1]/q[2]];};
  function follow([up,side],lean){
    const w=photo.offsetWidth,h=photo.offsetHeight,key=[up.toFixed(3),side.toFixed(3),w,h].join();if(key===placed)return;placed=key;
    const A=up*Math.PI/180,O=side*Math.PI/180;eye=[Math.cos(A),Math.sin(A),Math.cos(O),Math.sin(O)];zoom=lean;
    for(const k in PLATES){const [u,v,z]=PLATES[k],s=seen(spot(u,v,z)),b=scene.querySelector(`#stations [data-target=${k}] .badge`),give=Math.max(0,(b.parentNode.offsetWidth-b.offsetWidth)/2-8);
      b.style.translate=`${Math.max(-give,Math.min(give,(s[0]-u)/W*w)).toFixed(1)}px ${((s[1]-v)/H*h).toFixed(1)}px`;}
    // the button's layer is a sheet standing where the TV and boombox stand
    const o=turned(spot(0,0,PAIR)),x=turned(spot(W,0,PAIR)),y=turned(spot(0,H,PAIR)),less=(a,b)=>a.map((v,i)=>v-b[i]),col=(e,f)=>[w*(.5*e[2]+G/W*zoom*e[0]),h*(.5*e[2]-G/H*zoom*e[1]),0,e[2]].map(v=>+(v/f).toFixed(8));
    const layer=$('hauntHits');if(layer){layer.style.transformOrigin='0 0';layer.style.transform=`matrix3d(${[...col(less(x,o),w),...col(less(y,o),h),0,0,1,0,...col(o,1)].join()})`;}
    // the holograms have a camera of their own: the same lean, in their units
    const far=PIVOT/15,c=1500/G*far,out=p=>[p[0]/c*zoom,p[1]/c*zoom,15-p[2]/far],m=out(turned([0,0,PIVOT])),v=p=>[...less(out(turned(p)),m),0];
    veil=new Float32Array([...v([c,0,PIVOT]),...v([0,c,PIVOT]),...v([0,0,PIVOT-far]),...m,1]);
  }
  function arrange(){
    scene.classList.toggle('solid-on',!!room&&on&&!resting);placed='';last=0;
    if(!showing()){veil=null;scene.querySelectorAll('#stations .badge').forEach(b=>b.style.translate='');if($('hauntHits'))$('hauntHits').style.transform='';}
    panel.tell();
  }

  /* ---------- the Look around panel ---------- */
  const panel=(()=>{
    const key=document.createElement('button'),plate=document.createElement('section');
    key.type='button';key.id='roomKey';key.title='Look around';key.setAttribute('aria-label','Look around');key.setAttribute('aria-expanded','false');key.setAttribute('aria-controls','roomPlate');
    key.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M12 3 20 7.500V16.500L12 21 4 16.500V7.500ZM4 7.500 12 12 20 7.500M12 12V21"/></svg>';
    plate.id='roomPlate';plate.hidden=true;plate.setAttribute('aria-label','Look around');
    plate.innerHTML=`<div class="roomText"><strong>Look around</strong><p id="roomSay" role="status"></p></div><label>Movement<input id="roomRange" type="range" min="4" max="30" step="1"></label>
      <div class="roomKeys"><button type="button" id="roomCentre">Centre here</button><button type="button" id="roomFlip">Reverse</button><button type="button" id="roomOn" role="switch"></button><button type="button" id="roomClose" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;
    scene.append(plate);$('help').after(key);
    const el=q=>plate.querySelector(q);
    function tell(){
      const mode=view?.mode,text=resting?'3D paused for smooth playback. It returns when playback stops.':!on?'The studio is the flat painting.':upright.matches?'Turn your phone sideways to step into the 3D room.':dead?'The 3D room could not open here, so you are seeing the painting.':!room?'Opening the 3D room…':
        mode==='lid'?`Open or close your laptop’s lid a little. It is at ${view.lid}° now.`:mode==='tilt'?'Tilt your phone to look around.':$('tiltKey')?'Press Tilt to look around, near the top.':calm.matches?'Your computer is set to reduce motion, so the room stays still.':'Move the mouse to look around.';
      if(el('#roomSay').textContent!==text)el('#roomSay').textContent=text;
      el('#roomOn').textContent=on?'On':'Off';el('#roomOn').setAttribute('aria-checked',on);el('#roomFlip').hidden=!showing();el('#roomCentre').hidden=!(showing()&&(mode==='lid'||mode==='tilt'));
    }
    const toggle=v=>{plate.hidden=!v;key.setAttribute('aria-expanded',v);if(v){if($('veilPlate')&&!$('veilPlate').hidden)$('veilClose').click();tell();}};
    key.onclick=()=>toggle(plate.hidden);el('#roomClose').onclick=()=>{toggle(false);key.focus({preventScroll:true});};
    el('#roomOn').onclick=()=>{on=!on;save('room',on?'on':'off');arrange();if(on)open();};
    el('#roomRange').value=+saved('range')||20;el('#roomRange').oninput=e=>save('range',e.target.value);
    el('#roomCentre').onclick=()=>{view.centre();if(view.mode==='lid')save('home',view.home);};
    el('#roomFlip').onclick=()=>save('sign',saved('sign')==='-1'?1:-1);
    plate.addEventListener('keydown',e=>{if(e.key==='Escape')el('#roomClose').click();e.stopPropagation();});
    addEventListener('click',e=>{if(e.target.closest?.('#veilKey'))toggle(false);});
    return {tell};
  })();

  // Which effects have sound running through them all the way to the speakers.
  function pluggedIn(){
    const s=studio.lab?.state,L=studio.model;if(!s||!L||s.bypass)return 0;
    return s.modules.filter(m=>{try{return L.live(s.connections,m.id);}catch{return false;}}).length;
  }
  function screen(){
    const {steps,step,notes,hits}=studio.score(),key=JSON.stringify([steps,step,notes,hits]);if(key===shownNotes)return;shownNotes=key;
    let top=Infinity,bottom=-Infinity;for(const [,r]of notes){top=Math.min(top,r);bottom=Math.max(bottom,r);}
    const span=Math.max(8,bottom-top),mid=(top+bottom)/2;
    room.faces['sequencer-3d.screen'].paint((g,w,h)=>R.score(g,w,h,{steps,step,
      notes:notes.map(([c,r,n])=>[c,.5+(mid-r)/span,n,step>=c&&step<c+n]),hits:hits.map(([c,r,rows])=>[c,1-r/Math.max(1,rows-1),c===step])}));
  }
  const DIALS=[['sequencer-3d.left',0],['sequencer-3d.right',1],['tape-deck-3d.left',0],['tape-deck-3d.right',1],['rack-3d.both',2]];
  function paint(all=false){
    const t=performance.now(),dt=last?Math.min(.1,(t-last)/1000):0;last=t;
    const {ctx,meters}=studio,now=ctx?ctx.currentTime-(ctx.outputLatency||0):0,still=calm.matches,running=studio.playing||studio.running;
    const at=view.step(dt,still||document.body.classList.contains('haunt-open'));
    pace+=((running&&!still?1.64:0)-pace)*(1-Math.exp(-dt*2.6));spun+=pace*dt;
    const l=meters[0]?.pos||0,r=meters[1]?.pos||0,loud=Math.max(l,r);level+=(loud-level)*(1-Math.exp(-dt*14));
    // The big cones also lean out with the bass in whatever is playing, so a bass line or a tape moves them too.
    let bass=0;if(loud>.01&&meters[0]){const d=meters[0].data;let y=0;for(let i=0;i<d.length;i++){y+=(d[i]-y)*.03;bass=Math.max(bass,Math.abs(y));}}
    low+=(Math.min(1,bass*4)-low)*(1-Math.exp(-dt*22));
    let push=0,flick=0;hits=hits.filter(h=>now-h.t<1.5);
    for(const h of hits){const s=now-h.t;if(s<0)continue;
      const kick=h.r===0?1:h.r===1?.4:h.r>=2&&h.r<=4?0:.55,snap=h.r===0?.25:h.r===1?.7:h.r<=4?1:.5;
      push+=R.jump(s,.13,21)*h.v*kick;flick+=R.jump(s,.03,60)*h.v*snap;}
    if(still){push=flick=0;low=0;}push=Math.max(-.8,Math.min(1.25,push+low*.5));flick=Math.max(-1,Math.min(1.2,flick));
    // Nothing moving? Then draw less often and let the computer rest.
    if(!all&&!running&&view.moved<.004&&loud<.002&&pace<.01&&++skip%4)return;
    if(all||t>nextLook){nextLook=t+240;lamps=pluggedIn();screen();}else if(studio.playing)screen();
    [l,r,loud].forEach((v,i)=>{v=Math.round(v*100)/100;if(v===needles[i])return;needles[i]=v;for(const [n,c]of DIALS)if(c===i)room.faces[n].paint((g,w,h)=>R.dial(g,w,h,v));});
    const sound=loud>.012&&!still;if(sound||waved!=='rest'){waved=sound?'live':'rest';room.faces['boombox-3d.wave'].paint((g,w,h)=>R.wave(g,w,h,sound?meters[0].data:null));}
    const step=studio.step,beat=studio.playing&&step>=0?(step%4===0?1:.35):.3,over=$('hauntHit')?.matches(':hover,:focus-visible');
    const box=[canvas.clientWidth,canvas.clientHeight],size=Math.min(2,devicePixelRatio||1)*quality,lean=1+.1*Math.min(1,Math.hypot(...at)/12);
    room.draw({up:at[0],side:at[1],w:Math.max(1,Math.round(box[0]*size)),h:Math.max(1,Math.round(box[1]*size)),k:room.fit.map(x=>x*lean),turn:spun,hubs:-spun*1.4,low:push,high:flick,boom:push,
      lamp:(of,i)=>of==='record'?(studio.recording?(Math.sin(t/160)>0?1.2:.7):.08):of==='step'?beat:i<lamps?.85+level*.75:.16,
      tube:still?.95:.9+.1*Math.sin(t/470)*Math.sin(t/143)+level*.3,pair:!document.body.classList.contains('haunt-open'),lift:over?1.28:1});follow(at,lean);
    // Too slow for this machine? Use a slightly smaller picture. Longer gaps mean a hidden tab, not a slow machine.
    if(dt>0&&dt<.1&&running){frames++;if(dt>.034)slow++;if(frames>=90){if(slow>45&&quality>.5)quality*=.8;frames=slow=0;}}
  }
  return {
    attach(s){studio=s;const go=()=>setTimeout(open,60);document.readyState==='complete'?go():addEventListener('load',go);upright.addEventListener('change',()=>{arrange();open();});},
    hit(r,velocity,t){if(room&&hits.length<200)hits.push({r,v:velocity/127*1.1,t});},
    get on(){return showing();},
    get lean(){return veil;},                                  // for the holograms' camera
    slip(mask){if(!veil)return null;const p=mask===1?[858,250,5.9]:[770,583,3.25],s=seen(spot(...p));return[p[0]-s[0],p[1]-s[1]];}, // how far the window, or the screen, has moved
    tick(){const b=document.body;
      if(!studio.playing||b.dataset.view==='home')headroom();else probe=null;
      if(!showing()||document.hidden)return;if(b.dataset.view!=='home'&&!b.classList.contains('backstep')){last=0;return;}
      try{paint();}catch(e){close(e);}},
  };
})();
