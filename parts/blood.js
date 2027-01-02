'use strict';
window.BloodMachine=(()=>{
 const desk=$('bloodDesk'),face=$('bloodPanel');
 const home={compress:4,tape:3,output:0,slow:true,protect:true,match:true,power:false,chow:false};
 const knobs=[['compress','COMPRESSION',300,0,10],['tape','TAPE',600,0,10],['output','OUTPUT',900,-12,12]];
 const switches=[['slow','TAPE SPEED',270,'15','30'],['protect','BASS PROTECT',490],['match','MATCH',710],['power','POWER',930]];
 function read(){
  const p={...home},saved=mixer.blood;
  if(saved)for(const [k,v] of Object.entries(home)){
    const x=saved[k];
    if(typeof v==='boolean'){if(typeof x==='boolean')p[k]=x;}
    else if(Number.isFinite(x))p[k]=k==='output'?Math.max(-12,Math.min(12,x)):Math.max(0,Math.min(10,x));
  }
  return p;
 }
 const text=(x,y,label,c='')=>'<text x="'+x+'" y="'+y+'" class="'+c+'">'+label+'</text>';
 function mark(x,y,r,a){
  const rad=a*Math.PI/180;return [x+r*Math.sin(rad),y-r*Math.cos(rad)];
 }
 function scale(x,y,start,arc,r,n,labels,inside){
  let art='';
  for(let i=0;i<=n;i++){
   const angle=start+i*arc/n,major=i%(n/(labels.length-1))===0;
   const [u,v]=mark(x,y,r,angle),[X,Y]=mark(x,y,r+(major?10:5),angle);
   const red=inside&&i>=n*.8;
   art+='<path d="M'+u+' '+v+'L'+X+' '+Y+'" stroke="'+(red?'#942010':'#2e2119')+'" stroke-width="'+(major?2:1)+'"/>';
   if(major){const [a,b]=mark(x,y,r+22,angle);art+=text(a,b+4,labels[i*(labels.length-1)/n],red?'micro red':'micro');}
  }
  return art;
 }
 function meter(x,gr){
  return '<rect x="'+(x-141)+'" y="61" width="282" height="131" fill="url(#bmLight)"/>'+
    scale(x,208,-53,106,115,36,gr?[12,9,6,4,2,1,0]:['−30','−20','−12','−6','−3','0','+3'],!gr)+
    text(x,155,gr?'GAIN REDUCTION':'OUTPUT')+text(x,175,gr?'dB':'VU  •  0 = −18 dBFS','micro')+
    '<g clip-path="url(#bmWindow)"><path class="needle" id="bm'+(gr?'GR':'VU')+'" d="M'+x+' 208v-131"/></g>';
 }
 face.innerHTML='<svg viewBox="0 0 1200 600" aria-hidden="true"><defs><radialGradient id="bmLight"><stop stop-color="#fff7cd"/><stop offset=".8" stop-color="#ffda87"/><stop offset="1" stop-color="#dc903c"/></radialGradient><clipPath id="bmWindow"><rect x="140" y="60" width="284" height="132"/><rect x="776" y="60" width="284" height="132"/></clipPath></defs>'+
  meter(282,true)+meter(918,false)+text(600,48,'DIPLOMAT RECORDING INDUSTRIES','micro')+
  text(600,94,'THE BLOOD','bloodTitle')+text(600,131,'MACHINE','bloodTitle')+
  text(600,157,'MODEL  76')+text(600,224,'SATURATION','micro')+
  text(600,255,'AUTOMATIC STEREO MAGNETIC COMPRESSOR')+
  '<path d="M92 250H362M838 250H1108M168 485H1032" stroke="#715e48" stroke-width="1.5"/>'+
  knobs.map(([k,name,x])=>scale(x,378,-132,264,82,k==='output'?24:30,k==='output'?['−12','−6','0','+6','+12']:[0,2,4,6,8,10],false)+text(x,474,name)+'<text id="bm-'+k+'" class="read" x="'+x+'" y="389"></text>').join('')+
  switches.map(([k,name,x,on='ON',off='OFF'])=>text(x,501,name)+text(x+54,528,on,'micro')+text(x+54,558,off,'micro')).join('')+
  text(135,542,'76-0148','serial')+text(600,589,'CALIFORNIA   •   U.S.A.','micro')+
  '<circle id="bmRuby" cx="600" cy="191" r="8" fill="#ff3613" style="filter:drop-shadow(0 0 9px red)"/><circle id="bmPower" cx="1075" cy="538" r="8" fill="#ff4020" style="filter:drop-shadow(0 0 8px red)"/></svg>';
 const help={compress:'Automatic threshold, attack and recovery • 0 turns compression off',tape:'Magnetic drive • 0 is clean, 10 pushes into overdrive',output:'Output trim after level matching',slow:'15 IPS adds body • 30 IPS keeps a flatter response',protect:'Reduce bass sensitivity in the detector',match:'Estimate the level correction before Output',power:'Engage the master processor'};
 const keys={};
 const tip=document.createElement('div');
 tip.id='bloodTip';tip.hidden=true;tip.setAttribute('role','status');
 tip.innerHTML='<strong></strong><span></span><small></small>';face.append(tip);
 let timer;
 function describe(k,name,x,held){
  const p=read(),v=p[k];
  let note;
  if(k==='compress'){
   note=!v?'Compression is off. Listen to the full attack of each hit.':
    v<3?'Light control. Loud hits should settle a little while drums keep their snap.':
    v<6?'Listen for vocals and drums sitting closer together as loud peaks ease back.':
    v<8?'Quieter details come forward relative to the hits. Listen for a softer snare attack.':
    'Strong squeeze. Listen for the mix swelling back between drum hits.';
  }else if(k==='tape'){
   name+=' · '+(p.chow?'CHOW':'ORIGINAL');
   note=!v?'Clean signal. Tape speed and drive have no effect.':
    (v<3?'Subtle color. Listen for a softer edge on cymbals.':
     v<6?'Peaks round off. Listen for more body in the snare and vocals.':
     v<8?'Loud hits should thicken and start to break up.':
     'Heavy saturation. Listen for grit on bass notes and flattened drum hits.')+
     (p.slow?' 15 IPS adds low end.':' 30 IPS keeps the top brighter.');
  }else{
   note=!v?'No extra gain. Compare the level with Power on and off.':
    v<0?'Turn down the processed mix to leave more headroom. The compression stays the same.':
    'Raise the level after processing. Listen for the limiter softening peaks as you push it.';
  }
  clearTimeout(timer);
  tip.style.left=x/12+'%';
  tip.firstChild.textContent=name+'   '+(k==='output'&&v>0?'+':'')+v.toFixed(1)+(k==='output'?' dB':'');
  tip.children[1].textContent=note;
  tip.lastChild.textContent=[!p.power?'Power off':'',lab.state.bypass?'Lab bypass on':''].filter(Boolean).join(' · ');
  tip.hidden=false;
  if(!held)linger();
 }
 function linger(){clearTimeout(timer);timer=setTimeout(()=>tip.hidden=true,1900);}
 for(const chow of [true,false]){
  const b=$(chow?'bmChow':'bmOriginal');
  b.onclick=()=>{if(read().chow!==chow){remember();tip.hidden=true;change('chow',chow);}};
 }

 function change(k,value){
  mixer.blood={...read(),[k]:value};sync();persist();
 }
 for(const [k,name,x,min,max] of knobs){
  const el=keys[k]=document.createElement('div');el.className='knob';el.tabIndex=0;el.setAttribute("aria-describedby","bloodTip");
  el.style.left=x/12+'%';el.setAttribute('role','slider');el.setAttribute('aria-label',name);
  el.setAttribute('aria-valuemin',min);el.setAttribute('aria-valuemax',max);
  const set=v=>{change(k,Math.min(max,Math.max(min,Math.round(v*10)/10)));describe(k,name,x,!!grip);};
  let grip;
  el.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return;
   remember();el.setPointerCapture(e.pointerId);grip={id:e.pointerId,v:read()[k],y:e.clientY};describe(k,name,x,true);
  };
  el.onpointermove=e=>{if(grip?.id===e.pointerId)set(grip.v+(grip.y-e.clientY)*(max-min)/(e.shiftKey?900:180));};
  el.onlostpointercapture=()=>{grip=null;linger();};
  el.ondblclick=()=>{remember();set(home[k]);};
  el.onkeydown=e=>{
   const d={ArrowDown:-1,ArrowLeft:-1,ArrowUp:1,ArrowRight:1,Home:-1000,End:1000}[e.key];
   if(d){e.preventDefault();if(!e.repeat)remember();set(read()[k]+d*(e.shiftKey?.1:.5));}
  };
  face.append(el);
 }
 for(const [k,name,x] of switches){
  const b=keys[k]=document.createElement('button');b.type='button';b.title=help[k];b.style.left=x/12+'%';
  b.setAttribute('aria-label',name);b.onclick=()=>{remember();change(k,!read()[k]);};face.append(b);
 }
 function sync(){
  const p=read();
  lab.engine?.setBlood(p);
  const failed=p.power&&lab.engine?.bloodFailed,active=p.power&&!failed&&!lab.state.bypass;
  document.body.classList.toggle('bloodOn',active);
  for(const [k,,x,min,max] of knobs){
   keys[k].style.setProperty('--angle',((p[k]-min)/(max-min)*264-132)+'deg');
   keys[k].setAttribute('aria-valuenow',p[k]);
   $('bm-'+k).textContent=p[k].toFixed(1)+(k==='output'?' dB':'');
  }
  for(const [k] of switches)keys[k].setAttribute('aria-pressed',String(p[k]));
  $('bmOriginal').setAttribute('aria-pressed',String(!p.chow));
  $('bmChow').setAttribute('aria-pressed',String(p.chow));
  $('bmPower').style.opacity=+active;
  $('bloodNote').textContent=lab.state.bypass?'Lab Bypass is on. Turn it off in Effects Lab to hear the compressor.':
   failed?'Processor unavailable • Clean audio playing. Toggle Power to retry.':
   !active?'Power off • Flip Power to engage the master compressor.':
   (p.slow?'15':'30')+' IPS  ·  '+(p.match?'Level matching on':'Manual level')+'  ·  Drag vertically to adjust';
 }
 let frame,gr=0,vu=0,light=0;
 function paint(){
  const display=lab.engine?.blood?.display;
  const data=document.body.classList.contains('bloodOn')&&display&&performance.now()-display.at<200?display.data:null;
  const follow=(a,b)=>a+(b-a)*(b>a?.42:.12);
  gr=follow(gr,data?.gr||0);vu=follow(vu,data?.rms||0);light=follow(light,Math.min(1,Math.sqrt(data?.glow||0)*4));
  const pos=(v,points)=>{
   for(let i=1;i<points.length;i++)if(v<=points[i])return Math.max(0,(i-1+(v-points[i-1])/(points[i]-points[i-1]))/(points.length-1));
   return 1;
  };
  $('bmGR').setAttribute('transform','rotate('+(53-106*pos(gr,[0,1,2,4,6,9,12]))+' 282 208)');
  $('bmVU').setAttribute('transform','rotate('+(-53+106*pos(20*Math.log10(vu+1e-9)+18,[-30,-20,-12,-6,-3,0,3]))+' 918 208)');
  $('bmRuby').style.opacity=light;
  $('bloodPlay').textContent=playing?'Stop':'Play';
  frame=requestAnimationFrame(paint);
 }
 document.addEventListener('click',e=>{
  if(!e.target.closest('.bloodKey'))return;
  sync();desk.showModal();paint();
 });
 desk.onclose=()=>{cancelAnimationFrame(frame);clearTimeout(timer);tip.hidden=true;};
 $('bloodDone').onclick=()=>desk.close();
 $('bloodPlay').onclick=()=>$('play').click();
 desk.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('play').click();}};
 return {sync};
})();
