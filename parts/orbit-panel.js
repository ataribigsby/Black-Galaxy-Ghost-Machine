'use strict';
// SOULTRON, THE DASHBOARD: knobs, the TV, the washing machine window and the Christmas lights.
const orbBanks=[
  ['Main',['tone','reso','attack','decay','sustain','release','delay','reverb']],
  ['Oscillators',['wave1','wave2','mix','tune','fine','tow','width','noise']],
  ['Filter',['filter','kick','fAttack','fDecay','fSustain','fRelease','grit','lowcut']],
  ['Motion',['lfo','lock','rate','fade','toPitch','toTone','toWidth','chorus']],
  ['Playing',['play','glide','octave','sub','touch','follow','crew','spread']]
];
const orbSpots={};
Object.assign(orbSpots,{kind:{x:1585,y:160,skin:'jar',w:184},spark:{x:1585,y:398,skin:'jar',w:184},age:{x:1275,y:150,skin:'radio',w:150},level:{x:1275,y:346,skin:'radio',w:150}});
const ORB_LOOK=[['#7dffc4','#28b083'],['#ff8fc8','#c2478a'],['#9fd4ff','#4478e0'],['#ffc861','#c4842a']];   // one for each Character
// host: the element to fill. o.get() gives the settings, o.set(id,value) changes one, o.sound() gives {wave:Float32Array,level,hits:[]}, o.bpm()
function OrbitPanel(host,o){
  const el=(t,c,p=host)=>{const e=document.createElement(t);if(c)e.className=c;p.append(e);return e;},U=v=>'calc('+v+' * var(--u))';
  const art=el('img','orb-art');art.alt='';art.src=o.art;
  const view=el('canvas','orb-view'),tv=el('canvas','orb-tv');view.width=view.height=400;tv.width=520;tv.height=424;
  view.setAttribute('role','img');view.setAttribute('aria-label','A washing machine window. The backyard drops away while you play');tv.setAttribute('role','img');tv.setAttribute('aria-label','Television showing the sound');
  const knobs={},calm=matchMedia('(prefers-reduced-motion: reduce)');let touched=null,touchedAt=-9e9;
  const rack=el('div','orb-rack',host.parentElement);
  const tip=el('div','orb-tip',host.parentElement);tip.hidden=true;tip.setAttribute('role','tooltip');
  const def=Object.fromEntries(orbKnobs.map(k=>[k[0],k]));
  const shown=id=>{const v=o.get()[id];return def[id][6](v,o.get());};
  const place=(id,b)=>{
    const help=()=>{
      if(!o.tips())return;
      tip.textContent=def[id][7];tip.hidden=false;
      const rect=b.getBoundingClientRect(),panel=host.parentElement.getBoundingClientRect();
      tip.style.left=Math.max(0,Math.min(panel.width-tip.offsetWidth,rect.left-panel.left+(rect.width-tip.offsetWidth)/2))+'px';
      tip.style.top=(rect.top>tip.offsetHeight+12?rect.top-panel.top-tip.offsetHeight-8:rect.bottom-panel.top+8)+'px';
    };
    b.onpointerenter=b.onfocus=help;b.onpointerleave=b.onblur=()=>tip.hidden=true;
  };
  const turn=(id,v)=>{const [,,a,b,s]=def[id];v=Math.min(b,Math.max(a,a+Math.round((v-a)/s)*s));v=+v.toFixed(4);touched=id;touchedAt=performance.now();if(v!==o.get()[id]){o.set(id,v);}};
  const grab=(id,b,tall)=>{
    // long times get more room at the short end
    const [,,lo,hi]=def[id],curve=/ttack|ecay|elease/.test(id)?3:1,to=v=>Math.pow((v-lo)/(hi-lo),1/curve),from=p=>lo+(hi-lo)*Math.pow(Math.min(1,Math.max(0,p)),curve);b.to=to;
    let start=null;
    b.onpointerdown=e=>{if(e.button!==0)return;b.setPointerCapture(e.pointerId);b.focus({preventScroll:true});start={y:e.clientY,x:e.clientX,p:to(o.get()[id])};o.before?.();touched=id;touchedAt=performance.now();e.preventDefault();};
    b.onpointermove=e=>{if(!start)return;const d=(start.y-e.clientY)+(tall?0:(e.clientX-start.x)*.6);turn(id,from(start.p+d/(tall||(e.shiftKey?900:190))));};
    b.onpointerup=e=>{
      if(start&&lo===0&&hi===1&&def[id][4]===1&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<4)turn(id,1-o.get()[id]);
      start=null;
    };
    b.onlostpointercapture=b.onpointercancel=()=>start=null;
    b.ondblclick=()=>turn(id,o.home(id));
    b.addEventListener('wheel',e=>{e.preventDefault();const s=def[id][4],big=(hi-lo)/s<13;b.w=(b.w||0)-e.deltaY;const n=big?Math.trunc(b.w/60):b.w/4;if(big&&!n)return;b.w=0;turn(id,big?o.get()[id]+Math.sign(n)*s:from(to(o.get()[id])+n/220));},{passive:false});
    b.onkeydown=e=>{if(lo===0&&hi===1&&def[id][4]===1&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();turn(id,1-o.get()[id]);return;}const s=def[id][4],few=(hi-lo)/s<50,k={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];if(k){const v=o.get()[id],dir=Math.sign(k);
      const delta=few?dir*s:dir*Math.max(s,Math.abs(from(to(v)+k*.01)-v));turn(id,v+delta);e.preventDefault();e.stopPropagation();}else if(e.key==='Home'||e.key==='End'){turn(id,e.key==='Home'?lo:hi);e.preventDefault();}};
    b.setAttribute('role','slider');b.setAttribute('aria-label',def[id][1]);b.setAttribute('aria-valuemin',lo);b.setAttribute('aria-valuemax',hi);
  };
  for(const [id,s] of Object.entries(orbSpots)){
    const b=el('button','orb-knob '+s.skin);b.type='button';b.style.left=U(s.x);b.style.top=U(s.y);b.i=el('i','',b);
    const l=el('div','orb-label');l.style.left=U(s.x);l.style.top=U(s.y+94);l.style.width=U(s.w||172);const n=el('b','',l);n.textContent=def[id][1];b.v=el('span','',l);
    grab(id,b);place(id,b);knobs[id]=b;
  }
  // The main strip stays connected while one of four tool drawers is open.
  const main=el('div','orb-strip main',rack),pulls=el('div','orb-pulls',rack);
  const drawers=[];
  function openDrawer(next){
    tip.hidden=true;
    for(const {key,strip} of drawers){
      strip.hidden=key!==next;
      key.setAttribute('aria-expanded',String(!strip.hidden));
    }
    if(next)requestAnimationFrame(()=>{
      const bottom=rack.getBoundingClientRect().bottom;
      const edge=Math.min(innerHeight,document.querySelector('.deck.cabinet')?.getBoundingClientRect().top??innerHeight)-12;
      if(bottom>edge)window.scrollBy({top:bottom-edge,behavior:calm.matches?'instant':'smooth'});
    });
  }
  for(const [i,[label,ids]] of orbBanks.entries()){
    const strip=i?el('div','orb-strip drawer',rack):main;
    strip.setAttribute('role','group');strip.setAttribute('aria-label',label);
    if(i){
      const key=el('button','orb-pull',pulls);
      key.type='button';key.textContent=label;key.setAttribute('aria-label',label);strip.id='orbDrawer'+i;
      key.setAttribute('aria-controls',strip.id);
      key.onclick=()=>openDrawer(strip.hidden?key:null);
      drawers.push({key,strip});
    }
    for(const id of ids){
      const slot=el('div','orb-slot',strip);
      const b=el('button','orb-dial',slot);b.type='button';b.i=el('i','',b);
      const l=el('div','orb-tag',slot);el('b','',l).textContent=def[id][1];b.v=el('span','',l);
      grab(id,b);place(id,b);knobs[id]=b;
    }
  }
  openDrawer(null);
  rack.addEventListener('keydown',e=>{
    const active=drawers.find(d=>!d.strip.hidden);
    if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();openDrawer(null);active.key.focus({preventScroll:true});}
  });
  const lever=el('button','orb-lever');lever.type='button';const li=el('img','',lever);li.src=o.lever;li.alt='';grab('thrust',lever,1);place('thrust',lever);
  // measure the throw of the lever in screen dots, so it stays under the finger
  {const down=lever.onpointerdown;lever.onpointerdown=e=>{down(e);const px=host.clientWidth/2000*330;let y=e.clientY,p=o.get().thrust;lever.onpointermove=m=>turn('thrust',p+(y-m.clientY)/px);};lever.onpointerup=lever.onpointercancel=()=>lever.onpointermove=null;}
  const ll=el('div','orb-label small');ll.style.left=U(1912);ll.style.top=U(520);ll.style.width=U(116);el('b','',ll).textContent='Thrust';
  const plan=el('button','orb-plan');plan.type='button';plan.title='What the lever does. Click to change it';plan.onclick=()=>{o.before?.();o.set('plan',((o.get().plan|0)+1)%orbPlans.length);};
  const bulbs=o.bulbs.map(([x,y,c])=>{const b=el('i','orb-bulb');b.style.left=U(x);b.style.top=U(y);b.style.setProperty('--c','#'+c);b.lit=0;return b;});
  function refresh(){
    const s=o.get(),h=orbHeard(s);
    for(const id in knobs){const b=knobs[id],p=b.to(s[id]),v=shown(id);b.i.style.transform='rotate('+(-135+270*p)+'deg)';b.v.textContent=v;b.setAttribute('aria-valuenow',s[id]);b.setAttribute('aria-valuetext',v);
      b.classList.toggle('pushed',Math.abs(h[id]-s[id])>1e-6);b.style.setProperty('--heard',(-135+270*b.to(h[id]))+'deg');}
    lever.style.top=U(452-s.thrust*330);lever.setAttribute('aria-valuenow',s.thrust);lever.setAttribute('aria-valuetext',shown('thrust')+', '+orbPlans[s.plan|0][0]);plan.textContent='Lever: '+orbPlans[s.plan|0][0];
    const idle=(id,off)=>knobs[id].classList.toggle('idle',off);idle('spark',!s.kind);idle('width',h.wave1!==1&&h.wave2!==1);idle('toWidth',h.wave1!==1&&h.wave2!==1);idle('spread',Math.round(h.crew)<2);idle('fade',!(h.toPitch||h.toTone||h.toWidth));
  }
  // ---- the two live pictures
  let seed=42;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const stars=[...Array(150)].map(()=>({x:R()*400,y:R()*400,z:.25+R()*.75,t:R()*9})),houses=[...Array(9)].map((_,i)=>({x:i*62-60+R()*16,w:46+R()*14,h:26+R()*16,lit:R()<.6,lit2:R()<.5})),town=[...Array(130)].map(()=>[R()*400,R(),R()]);
  let alt=0,drift=0,glow=0,last=0,spin=0,fly=0;const pulses=[];
  const lanes=[...Array(17)].map((_,i)=>{const pts=[];let x=(i-8)*1.0;for(let z=0;z<24;z++){pts.push(x);if(R()<.28)x+=(R()<.5?-1:1)*.5;}return {pts,pad:[...Array(24)].map(()=>R()<.2)};});
  const chips=[...Array(12)].map(()=>[Math.floor(R()*14)-7,R()*24,.35+R()*.5]);
  function drawView(now,dt,snd,live){
    const g=view.getContext('2d'),s=o.get();alt+=((live?1:0)-alt)*(1-Math.exp(-dt/(live?3.6-2*s.thrust:2.2)));if(!live&&alt<.002)alt=0;
    const speed=alt*(18+120*s.thrust+160*snd.level);drift+=speed*dt;glow+=(Math.min(1,snd.level*2.6)-glow)*Math.min(1,dt*10);
    const sky=g.createLinearGradient(0,0,0,400),m=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join();
    sky.addColorStop(0,'rgb('+m([9,16,46],[2,3,14],alt)+')');sky.addColorStop(.62,'rgb('+m([38,44,92],[7,9,34],alt)+')');sky.addColorStop(.86,'rgb('+m([176,92,78],[18,20,62],alt)+')');sky.addColorStop(1,'rgb('+m([240,150,84],[36,34,92],alt)+')');g.fillStyle=sky;g.fillRect(0,0,400,400);
    for(const q of stars){const y=(q.y+drift*q.z)%400,a=(.25+.75*alt)*(.55+.45*Math.sin(now/600+q.t))*q.z,len=1+speed*q.z*.05;if(alt<.3&&y>260)continue;g.fillStyle='rgba(226,236,255,'+a+')';g.fillRect((q.x+drift*q.z*.12)%400,y-len,1.2+q.z*1.2,1.2+q.z+len);}
    // the moon stays put, getting a little closer
    const mr=30+26*alt,mx=286-20*alt,my=106+30*alt,mg=g.createRadialGradient(mx,my,mr*.5,mx,my,mr*3);mg.addColorStop(0,'rgba(255,244,210,.34)');mg.addColorStop(1,'rgba(255,244,210,0)');g.fillStyle=mg;g.fillRect(0,0,400,400);
    g.fillStyle='#f3ead0';g.beginPath();g.arc(mx,my,mr,0,7);g.fill();g.fillStyle='rgba(150,140,125,.35)';for(const [a,b,c] of [[-.3,-.2,.24],[.3,.1,.17],[-.05,.42,.2],[.36,-.42,.12],[-.55,.25,.1]]){g.beginPath();g.arc(mx+a*mr,my+b*mr,c*mr,0,7);g.fill();}
    // the street, falling away; then the town below, laid out like a circuit
    if(alt>.12){const f=Math.min(1,(alt-.12)*2.2),hz=300+70*alt;g.globalAlpha=f;const cg=g.createLinearGradient(0,hz-14,0,400);cg.addColorStop(0,'rgba(90,150,255,.0)');cg.addColorStop(.2,'#0a1230');cg.addColorStop(1,'#060a1c');g.fillStyle=cg;g.beginPath();g.moveTo(0,hz+16);g.quadraticCurveTo(200,hz-18,400,hz+16);g.lineTo(400,400);g.lineTo(0,400);g.fill();
      for(const [x,d,c] of town){const y=hz+6+d*d*(400-hz),q=(x-200)*(1+d*1.2)+200;g.fillStyle=c<.6?'rgba(255,205,120,'+(.35+.6*d)+')':c<.85?'rgba(120,255,200,'+(.3+.5*d)+')':'rgba(255,120,110,.7)';g.fillRect(q,y,1.4+d*1.8,1.2+d);}g.globalAlpha=1;}
    const fall=Math.pow(alt,1.4)*620;if(fall<330){
      g.save();g.translate(200,330+fall);g.scale(1+alt*.0,1);g.translate(-200,-330);
      g.fillStyle='#171b3c';g.beginPath();g.moveTo(0,300);for(let x=0;x<=400;x+=20)g.lineTo(x,286+10*Math.sin(x/47)+6*Math.sin(x/19));g.lineTo(400,760);g.lineTo(0,760);g.fill();
      for(const h of houses){const y=318;g.fillStyle='#0c0e22';g.fillRect(h.x,y-h.h,h.w,h.h+20);g.beginPath();g.moveTo(h.x-5,y-h.h);g.lineTo(h.x+h.w/2,y-h.h-18);g.lineTo(h.x+h.w+5,y-h.h);g.fill();g.fillStyle=h.lit?'#ffc76a':'#1b1f3c';g.fillRect(h.x+9,y-h.h+9,9,9);g.fillStyle=h.lit2?'#8fd0ff':'#1b1f3c';g.fillRect(h.x+h.w-19,y-h.h+9,9,9);}
      g.fillStyle='#070812';g.fillRect(0,334,400,440);for(let x=0;x<400;x+=17){g.beginPath();g.moveTo(x,346);g.lineTo(x,325);g.lineTo(x+7,318);g.lineTo(x+14,325);g.lineTo(x+14,346);g.fill();}
      g.strokeStyle='#070812';g.lineWidth=9;g.beginPath();g.moveTo(58,350);g.quadraticCurveTo(66,270,54,214);g.stroke();g.lineWidth=4;g.beginPath();g.moveTo(60,262);g.quadraticCurveTo(100,240,128,244);g.stroke();for(const [x,y,r] of [[40,204,34],[78,196,30],[56,170,30],[20,180,22],[102,216,20]]){g.beginPath();g.arc(x,y,r,0,7);g.fill();}
      g.lineWidth=1.6;const sw=Math.sin(now/900)*5;g.beginPath();g.moveTo(108,246);g.lineTo(106+sw,306);g.moveTo(120,245);g.lineTo(118+sw,306);g.stroke();g.fillRect(101+sw,305,22,4);g.restore();
    }
    // the bubble that carries it all
    const col=ORB_LOOK[s.kind|0][0],e=.12+.75*glow;g.globalCompositeOperation='screen';const bg=g.createRadialGradient(200,200,120,200,200,200);bg.addColorStop(0,'rgba(0,0,0,0)');bg.addColorStop(.75,col+'18');bg.addColorStop(1,col+(Math.round(60+150*e*alt).toString(16).padStart(2,'0')));g.fillStyle=bg;g.fillRect(0,0,400,400);
    g.strokeStyle=col;g.lineWidth=1.3;for(let i=0;i<5;i++){g.globalAlpha=alt*e*.34;g.beginPath();g.ellipse(200,200,196,196*Math.abs(Math.sin(now/2600+i*.63)),i*.5,0,7);g.stroke();}
    g.globalAlpha=1;g.fillStyle='rgba(255,255,255,.075)';g.beginPath();g.ellipse(120,96,96,42,-.62,0,7);g.fill();g.globalCompositeOperation='source-over';
  }
  function drawTv(now,dt,snd){
    const g=tv.getContext('2d'),s=orbHeard(o.get()),[c,dim]=ORB_LOOK[s.kind|0],W=520,H=424;
    g.globalAlpha=1;g.fillStyle='#04080c';g.fillRect(0,0,W,H);g.lineJoin='round';const fk=s.kind===1&&snd.level>.02?.75+.25*Math.random():1;
    const showing=now-touchedAt<1900&&touched;
    // the dream: flying over a circuit board
    const hor=236;fly+=dt*(.7+snd.level*7+s.thrust*3);const off=fly%1,base=Math.floor(fly);
    const pt=(x,z)=>{const k=1/(z*.36+.34);return [W/2+x*k*62,hor+k*62];};
    g.globalAlpha=showing?.3:1;
    for(const L of lanes){g.beginPath();for(let i=0;i<15;i++){const z=Math.max(0,i-off),[x,y]=pt(L.pts[(base+i)%24]+(i===0?(L.pts[(base+1)%24]-L.pts[base%24])*off:0),z);i?g.lineTo(x,y):g.moveTo(x,y);}g.strokeStyle=dim;g.lineWidth=1.6;g.stroke();
      for(let i=1;i<13;i++)if(L.pad[(base+i)%24]){const z=i-off,[x,y]=pt(L.pts[(base+i)%24],z),k=1/(z*.36+.34);g.strokeStyle=c;g.lineWidth=1.3;g.globalAlpha*=1;g.beginPath();g.ellipse(x,y,5*k,2.2*k,0,0,7);g.stroke();}}
    for(const [x,z0,w] of chips){const z=((z0-fly)%24+24)%24;if(z>13||z<.1)continue;const a=pt(x-w,z),b=pt(x+w,z),k=1/(z*.36+.34),h=26*k*w;g.fillStyle='#07131a';g.strokeStyle=c;g.lineWidth=1.4;g.beginPath();g.rect(a[0],a[1]-h,b[0]-a[0],h);g.fill();g.stroke();}
    for(const h of snd.hits.splice(0)){pulses.push({x:((h.midi-60)/3),z:0,v:h.vel/127});const b=bulbs[((h.midi*5)%bulbs.length+bulbs.length)%bulbs.length],b2=bulbs[((h.midi*5+13)%bulbs.length+bulbs.length)%bulbs.length];b.lit=b2.lit=1;}
    for(let i=pulses.length;i--;){const p=pulses[i];p.z+=dt*9;if(p.z>13){pulses.splice(i,1);continue;}const [x,y]=pt(Math.max(-8,Math.min(8,p.x)),p.z),k=1/(p.z*.36+.34);const gr=g.createRadialGradient(x,y,0,x,y,22*k);gr.addColorStop(0,'#fff');gr.addColorStop(.2,c);gr.addColorStop(1,c+'00');g.fillStyle=gr;g.fillRect(x-22*k,y-22*k,44*k,44*k);}
    // the bubble, with the sound wrapped round its middle
    if(!showing){
      spin+=dt*(.35+snd.level*1.6);const r=92+34*Math.min(1,snd.level*2.2),cx=W/2,cy=152;g.globalAlpha=fk;g.fillStyle='rgba(4,8,12,.72)';g.beginPath();g.arc(cx,cy,r,0,7);g.fill();g.strokeStyle=dim;g.lineWidth=1.6;
      for(let i=0;i<7;i++){const a=spin+i*Math.PI/7;g.beginPath();g.ellipse(cx,cy,Math.abs(Math.cos(a))*r,r,0,0,7);g.stroke();}for(let i=-3;i<=3;i++){if(!i)continue;const q=i/4,w=Math.sqrt(1-q*q)*r;g.beginPath();g.ellipse(cx,cy+q*r*.97,w,w*.16,0,0,7);g.stroke();}
      g.strokeStyle=c;g.lineWidth=2;g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();g.shadowColor=c;g.shadowBlur=14;g.lineWidth=3.6;g.strokeStyle='#f2fffa';g.beginPath();const w=snd.wave;let st=0;for(let i=1;i<900;i++)if(w[i-1]<0&&w[i]>=0){st=i;break;}
      for(let i=0;i<=120;i++){const u=i/60-1,edge=Math.sqrt(Math.max(0,1-u*u)),x=cx+u*r,y=cy+edge*r*.16-(w[st+i*5]||0)*r*1.5*edge;i?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();g.shadowBlur=0;
    }else{
      g.globalAlpha=1;g.strokeStyle=c;g.shadowColor=c;g.shadowBlur=12;g.lineWidth=4;g.beginPath();const X=i=>46+i*428,id=touched;
      if(/^(wave|tune|fine|octave|width|tow|mix|sub|noise)/.test(id)){const wv=(t,p)=>{p-=Math.floor(p);return t===0?2*p-1:t===1?(p<s.width?1:-1):t===2?1-4*Math.abs(p-.5):Math.sin(p*6.283);},ra=Math.cos(s.mix*1.571),rb=Math.sin(s.mix*1.571),t2=Math.pow(2,s.tune/12);for(let i=0;i<=428;i++){const p=i/428*3,v=(wv(s.wave1|0,p)*ra+wv(s.wave2|0,s.tow?(p%1)*t2:p*t2+.1)*rb+Math.sin(p*3.1416)*s.sub*.8+(Math.random()-.5)*s.noise*s.noise*2)*.62;g[i?'lineTo':'moveTo'](46+i,176-v*74);}}
      else if(/^(filter|tone|reso|grit|kick|touch|follow|lowcut)/.test(id)){const fc=440*Math.pow(2,(s.tone*110+16-69)/12),k=2-1.93*Math.pow(s.reso,.7),lc=20*Math.pow(60,s.lowcut);for(let i=0;i<=428;i++){const f=20*Math.pow(1000,i/428),w=f/fc,d=Math.hypot(1-w*w,k*w),q=s.filter|0;let m=q===0?1/d/Math.hypot(1-w*w,1.6*w):q===1?1/d:q===2?w*(.6+k*.5)/d:w*w/d;m*=Math.pow(f*f/(f*f+lc*lc),1);g[i?'lineTo':'moveTo'](46+i,Math.max(60,Math.min(262,140-20*Math.log10(m+1e-5)*2.6)));}}
      else if(/ttack|ecay|ustain|elease/.test(id)){const f=id[0]==='f',A=f?s.fAttack:s.attack,D=f?s.fDecay:s.decay,S=f?s.fSustain:s.sustain,Q=f?s.fRelease:s.release,w=v=>.06+Math.sqrt(v),sc=1/(w(A)+w(D)+.7+w(Q));let x=0;const y=v=>250-v*160;g.moveTo(X(0),y(0));x+=w(A)*sc;g.lineTo(X(x),y(1));const x2=x+w(D)*sc;g.quadraticCurveTo(X(x+(x2-x)*.25),y(S),X(x2),y(S));x=x2+.7*sc;g.lineTo(X(x),y(S));g.quadraticCurveTo(X(x+(1-x)*.25),y(0),X(1),y(0));}
      else if(/^(lfo|rate|lock|to|fade)/.test(id)){for(let i=0;i<=428;i++){const q=i/428*4%1,n=Math.floor(i/428*4),v=[Math.sin(q*6.283),1-4*Math.abs(q-.5),q<.5?1:-1,1-2*q,[.4,-.8,.9,-.2,.1][n]][s.lfo|0]*(s.fade>.02?Math.min(1,i/428/s.fade):1);g[i?'lineTo':'moveTo'](46+i,176-v*70);}}
      else {const p=knobs[id]?.to(o.get()[id])??o.get().thrust;g.arc(260,190,86,Math.PI*.75,Math.PI*(.75+1.5*p)+.001);}
      g.stroke();g.shadowBlur=0;g.fillStyle='#f4fff9';g.textAlign='center';g.font='600 31px Inter,system-ui,sans-serif';g.fillText(def[id][1],260,336);g.fillStyle=c;g.font='700 40px Inter,system-ui,sans-serif';g.fillText(id==='thrust'?shown(id)+' '+orbPlans[o.get().plan|0][0]:shown(id),260,386);
    }
    g.globalAlpha=.12;g.fillStyle='#000';for(let y=0;y<H;y+=4)g.fillRect(0,y,W,1.6);g.globalAlpha=1;
    const vg=g.createRadialGradient(W/2,H/2,150,W/2,H/2,340);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.62)');g.fillStyle=vg;g.fillRect(0,0,W,H);g.fillStyle='rgba(255,255,255,.045)';g.beginPath();g.ellipse(150,60,190,54,-.2,0,7);g.fill();
  }
  function frame(now){
    if(!host.isConnected)return;const dt=Math.min(.05,(now-last)/1000||0);last=now;
    if(host.offsetParent!==null){const snd=o.sound(),still=calm.matches;drawTv(now,still?0:dt,snd);drawView(still?0:now,still?0:dt,snd,o.live());bulbs.forEach((b,i)=>{b.lit=Math.max(0,b.lit-dt*2.2);b.style.opacity=.16+.84*b.lit;});}
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);refresh();
  return {refresh,look:id=>{touched=id;touchedAt=performance.now();},fly:v=>{alt=v;},hideTip:()=>tip.hidden=true};
}
