/* SOLID ROOM: joins the solid room (look-around/room.js) to the music. Source: solid-room/studio.js */
window.SolidStudio=(()=>{'use strict';
  const FOLDER='look-around/',$=id=>document.getElementById(id),scene=$('scene'),photo=$('wideGear').parentNode;
  const upright=matchMedia(document.querySelector('.photo source').media),calm=matchMedia('(prefers-reduced-motion:reduce)');
  const saved=n=>{try{return localStorage.getItem('lid-'+n)}catch{return null}},clamp=v=>Math.max(0,Math.min(1,v));
  let studio=null,room=null,view=null,R=null,canvas=null,loading=false,dead=false,hits=[];
  let pace=0,spun=0,last=0,low=0,level=0,shownNotes='',nextLook=0,lamps=0,waved='',needles=[],quality=1,slow=0,frames=0,skip=0;
  const showing=()=>!!room&&!upright.matches;

  async function open(){
    if(loading||dead||upright.matches)return;loading=true;
    try{
      if(!window.SolidRoom)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=FOLDER+'room.js';s.onload=ok;s.onerror=()=>no(new Error('room.js did not load'));document.head.append(s);});
      R=window.SolidRoom;canvas=document.createElement('canvas');canvas.id='solidRoom';canvas.setAttribute('aria-hidden','true');
      canvas.addEventListener('webglcontextlost',()=>close(new Error('The graphics chip let go of the picture')));
      const made=await R.open(canvas,FOLDER+'art/');if(dead)return;
      view=R.look({range:()=>+saved('range')||20,sign:()=>saved('sign')==='-1'?-1:1,home:+saved('home')||109,lid:'/lid',active:()=>document.body.dataset.view==='home',changed:m=>{if(m==='tilt')$('tiltKey')?.remove();}});
      if(view.asks){const b=document.createElement('button');b.type='button';b.id='tiltKey';b.textContent='Tilt to look around';b.onclick=()=>{view.allow();b.remove();};scene.append(b);}
      $('wideGear').before(canvas);room=made; // under the holograms
      room.faces['boombox-3d.wave'].paint((g,w,h)=>R.wave(g,w,h));last=0;
      paint(true);scene.classList.add('solid-on');
    }catch(e){close(e);}
  }
  // Without the 3D room the painting simply stays.
  function close(e){dead=true;room=null;canvas?.remove();$('tiltKey')?.remove();scene.classList.remove('solid-on');console.warn('Solid room is off, showing the painting:',e);}

  // Which effects have sound running through them all the way to the speakers.
  function pluggedIn(){
    const s=studio.lab?.state,L=studio.model;if(!s||!L||s.bypass)return 0;
    return s.modules.filter(m=>{try{return(L.reaches(s.connections,'source',m.id)||L.reaches(s.connections,'drums',m.id))&&L.route(s.connections,m.id);}catch{return false;}}).length;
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
      tube:still?.95:.9+.1*Math.sin(t/470)*Math.sin(t/143)+level*.3,pair:!document.body.classList.contains('haunt-open'),lift:over?1.28:1});
    // Too slow for this machine? Use a slightly smaller picture. Longer gaps mean a hidden tab, not a slow machine.
    if(dt>0&&dt<.1&&running){frames++;if(dt>.034)slow++;if(frames>=90){if(slow>45&&quality>.5)quality*=.8;frames=slow=0;}}
  }
  return {
    attach(s){studio=s;const go=()=>setTimeout(open,60);document.readyState==='complete'?go():addEventListener('load',go);upright.addEventListener('change',()=>open());},
    hit(r,velocity,t){if(room&&hits.length<200)hits.push({r,v:velocity/127*1.1,t});},
    get on(){return showing();},
    tick(){if(!showing()||document.hidden)return;const b=document.body;if(b.dataset.view!=='home'&&!b.classList.contains('backstep')){last=0;return;}
      try{paint();}catch(e){close(e);}},
  };
})();
