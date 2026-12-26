'use strict';
// FLUX CAPACITOR AND PROTON DRIVE, two effects: their entries in the rack, then their faces.
// Their sound is in effects-dsp.js, which they share with the bitcrusher, lo-fi and glitch.
window.GhostModules.register({type:'flux',name:'Flux Capacitor',tag:'Three-head time delay',color:'#9bdbff',maker:'Hill Valley  /  FC–88',
  params:[
    ['time','Time',60,720,1,264,'ms','Delay of the center head'],
    ['spacing','Spacing',.1,.75,.01,.5,'%','Move the outer echoes away from the center head'],
    ['charge','Charge',0,.88,.01,.48,'%','Feed the echoes back through the three heads'],
    ['width','Width',0,1,.01,.86,'%','Spread the early and late echoes left and right'],
    ['mix','Mix',0,1,.01,.41,'%','Balance the original signal and time echoes'],
    ['jump','88 MPH',0,1,1,1,'switch','Time jump. Reverse the late echo and double the speed of the early echo']
  ],
  create:(audio,params)=>audio.dsp('flux',params)});
window.GhostModules.register({type:'proton',name:'Proton Drive',tag:'Twin-beam distortion',color:'#ff8062',maker:'Particle Works  /  PX–84',
  params:[
    ['power','Power',0,32,.5,14,'dB','Drive the saturator and wavefolder harder'],
    ['focus','Focus',160,4800,10,960,'Hz','Set the center frequency where the beams meet'],
    ['speed','Cyclotron',.1,12,.1,1.8,'Hz','Set how many times the beams sweep past each other per second'],
    ['arc','Arc',0,1,.01,.62,'%','Widen the opposing filter sweeps and stereo movement. Zero holds both beams still'],
    ['mix','Mix',0,1,.01,.56,'%','Balance the original signal and the beam distortion'],
    ['cross','Cross streams',0,1,1,0,'switch','Multiply the two distorted beams together for a rougher metallic growl']
  ],
  create:(audio,params)=>audio.dsp('proton',params)});

// Individually numbered SVG parts let several copies live in the same rack.
function instrumentGlass(id,flux){
  const screw=(x,y)=>`<g transform="translate(${x} ${y})">
      <circle r="3.4" fill="#090909" stroke="#ffffff36"/><circle r="2.6" fill="url(#@brass)"/>
      <path d="M-1.6 1.5L1.6-1.5" stroke="#271101" stroke-width=".95"/></g>`;
  const rim=`
      <defs>
        <linearGradient id="@brass" x2=".72" y2="1"><stop stop-color="#553728"/><stop offset=".34" stop-color="#ffc981"/><stop offset=".55" stop-color="#97704a"/><stop offset=".75" stop-color="#54331d"/><stop offset="1" stop-color="#dea75e"/></linearGradient>
        <linearGradient id="@metal" x2=".32" y2="1"><stop stop-color="#aaa9a0"/><stop offset=".3" stop-color="#454745"/><stop offset=".43" stop-color="#25252a"/><stop offset=".73" stop-color="#111116"/><stop offset="1" stop-color="#797973"/></linearGradient>
        <radialGradient id="@back"><stop stop-color="${flux?'#293e43':'#262329'}"/><stop offset=".8" stop-color="#13191d"/><stop offset="1" stop-color="#070a0d"/></radialGradient>
        <radialGradient id="@ruby" cx=".36" cy=".26" r=".78"><stop stop-color="#ffb88f"/><stop offset=".32" stop-color="#ff4821"/><stop offset=".66" stop-color="#db1906"/><stop offset="1" stop-color="#681014"/></radialGradient>
        <pattern id="@vent" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0H6" stroke="#878882" stroke-width=".9"/><path d="M0 3H6" stroke="#000" stroke-width="3"/></pattern>
        <pattern id="@stripe" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="5.5" height="11" fill="#edb848"/></pattern>
        <radialGradient id="@aura"><stop stop-color="#d4ffff"/><stop offset=".25" stop-color="#7beaff" stop-opacity=".8"/><stop offset="1" stop-color="#36a4ff" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="170" height="150" rx="6" fill="url(#@back)"/>`;
  const arms=[-53,180,53].map((angle,i)=>`
      <g transform="translate(85 71) rotate(${angle})">
        <rect x="-12" y="-64" width="24" height="33" rx="4" fill="#070608" stroke="#5f554b"/>
        <rect x="-9" y="-62" width="18" height="29" rx="3" fill="url(#@brass)"/>
        <rect x="-6" y="-56" width="12" height="23" fill="#60351e" stroke="#ffc37a"/>
        <path d="M-6 -53H6M-6-50H6M-6-47H6M-6-44H6M-6-41H6M-6-38H6" stroke="#e79851" stroke-width="1.6"/>
        <rect x="-6.4" y="-36" width="12.8" height="36" rx="6" fill="#0c151c" stroke="#71868f"/>
        <path d="M-4-34V-5" stroke="#d6e8eb" opacity=".7"/>
        <path d="M0 -35V-3" stroke="#568198" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 4"/>
        <path d="M0 -35V-3" class="fluxPulse" stroke="#e7ffff" stroke-width="5.2" stroke-dasharray="2.5 4.5" stroke-linecap="round"/>
        <circle cy="-61" r="7" fill="url(#@metal)" stroke="#12171a"/><circle cy="-61" r="3.5" fill="url(#@brass)"/>
      </g>`).join('');
  const circuit=`
      <path d="M37 34 Q17 19 19 57 V94 Q14 123 85 132 M133 34Q157 11 152 69 T144 120 Q140 132 95 132" stroke="#140903" stroke-width="8" fill="none"/>
      <path d="M37 34 Q17 19 19 57 V94 Q14 123 85 132 M133 34Q157 11 152 69 T144 120 Q140 132 95 132" stroke="#c04829" stroke-width="5" fill="none"/>
      <path d="M37 33 Q17 18 18 56 V93 Q14 122 85 131 M133 33Q157 10 151 68 T143 119 Q139 131 95 131" stroke="#ffb189" stroke-width="1" fill="none"/>
      <path d="M38 35Q85-10 132 35 M37 36Q31 100 81 126 M133 36Q134 120 85 133" stroke="#caa14c" stroke-width="3" fill="none"/>
      <path d="M60 20H111M60 24H111" stroke="#303b40" stroke-width="2"/>
      ${arms}
      <circle cx="85" cy="71" r="29" class="fluxCore" fill="url(#@aura)"/>
      <circle cx="85" cy="71" r="5.3" fill="#c7eeff" stroke="#54c9ff"/>
      <path d="M7 68H31M139 68H161M6 75H30M138 75H160" stroke="url(#@metal)" stroke-width="4"/>
      <rect x="26" y="133" width="35" height="7" fill="url(#@vent)"/><rect x="109" y="133" width="35" height="7" fill="url(#@vent)"/>`;
  const pack=`
      <rect x="8" y="12" width="33" height="83" rx="4" fill="#0a0f11" stroke="#3e474f"/>
      ${Array.from({length:10},(_,i)=>`<rect x="14" y="${85-i*7.45}" width="21" height="4.6" rx=".8" class="beamCell" fill="#54dcff"/>`).join('')}
      <path d="M43 76C47 99 136 104 140 78V35" fill="none" stroke="#631a0c" stroke-width="6"/>
      <path d="M43 76C47 99 136 104 140 78V35" fill="none" stroke="#ef6744" stroke-width="2"/>
      <rect x="132" y="15" width="29" height="81" rx="4" fill="#292c2f" stroke="#535556"/>
      <rect x="136" y="18" width="21" height="54" fill="url(#@vent)"/>
      <rect x="130" y="77" width="31" height="13" fill="#111"/><rect x="130" y="77" width="31" height="13" fill="url(#@stripe)"/>
      <circle cx="87" cy="52" r="44" fill="url(#@metal)" stroke="#040609" stroke-width="2"/>
      <circle cx="87" cy="52" r="40" fill="#101214" stroke="#45484b" stroke-width="2"/>
      <circle cx="87" cy="52" r="37" fill="none" stroke="#38393b" stroke-width="4" stroke-dasharray="2 5"/>
      ${[0,90,180,270].map(a=>`<g transform="rotate(${a} 87 52)"><circle cx="87" cy="26" r="11" fill="#09090a" stroke="url(#@metal)" stroke-width="2"/>
        <circle cx="87" cy="26" r="8.2" fill="#541817"/>
        <circle class="cyclotronLens" cx="87" cy="26" r="8.2" fill="url(#@ruby)"/></g>`).join('')}
      <circle cx="87" cy="52" r="15.5" fill="url(#@metal)"/><circle cx="87" cy="52" r="12.5" fill="#141315"/>
      <circle cx="87" cy="52" r="9" fill="url(#@vent)"/>
      <rect x="8" y="102" width="154" height="38" rx="4" fill="#07070d" stroke="#464344" stroke-width="1.5"/>
      <path d="M11 121H159" stroke="#625361" stroke-dasharray="1 4"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path class="stream orange" stroke="#ff872f" stroke-width="2.6"/>
        <path class="stream blue" stroke="#87d5ff" stroke-width="1.8"/>
        <path class="stream core" stroke="#fff1bd" stroke-width=".9"/>
      </g>`;
  return ('<svg class="fxGlass" viewBox="0 0 170 150" aria-hidden="true">'+rim+(flux?circuit:pack)+
    screw(6,6)+screw(164,6)+screw(6,144)+screw(164,144)+'</svg>').replaceAll('@','lab-'+id+'-');
}
function frontPanel(id,card,type){
  const flux=type==='flux',box=document.createElement('div'),glass=document.createElement('div');
  box.className='fxPanel';glass.className='fxWindow';glass.innerHTML=instrumentGlass(id,flux);
  box.append(glass);card.append(box);
  const parts=selector=>[...glass.querySelectorAll(selector)];
  const lamps=parts(flux?'.fluxPulse':'.cyclotronLens'),meter=parts('.beamCell');
  const core=glass.querySelector('.fluxCore'),streams=parts('.stream');
  const tau=Math.PI*2;
  let last=0,wasLit=false;
  function paint(p,display,now=0,force=false){
    const fresh=display?.data&&now-display.at<145&&now>=display.at;
    const live=fresh&&card.classList.contains('wired')&&!fxReduced.matches;
    if(!force&&(!live&&!wasLit||now-last<27))return;
    last=now;wasLit=live;
    const [a,b,c,x,phase]=live?display.data:[0,0,0,0,.09];
    const strength=Math.min(1,Math.sqrt(x*3.8));
    if(flux){
      const signals=[a,b,c],base=p.jump ? .43 : .23;
      for(let i=0;i<3;i++){
        const power=Math.min(1,Math.sqrt(signals[i]*5));
        lamps[i].style.opacity=base+(1-base)*power;
        lamps[i].setAttribute('stroke-dashoffset',live?String((i===2&&p.jump?1:-1)*7*phase):'0');
      }
      core.style.opacity=Math.min(1,.23+.18*p.charge+.42*strength+.8*Math.max(a,b,c));
      return;
    }
    const energy=Math.min(1,Math.max(a,b,c)*1.25);
    lamps.forEach((lamp,i)=>{
      const shine=Math.pow(.5+.5*Math.cos(tau*(phase-i/4)),4);
      lamp.style.opacity=live ? .21+.76*shine : .28+.45*shine;
    });
    meter.forEach((light,i)=>light.style.opacity=i<Math.round(strength*10) ? .98 : .19);
    // Follow the opposing filter sweeps. At zero Arc only the rotor and level lamps move.
    const angle=2.8*p.arc*Math.sin(tau*phase);
    for(let j=0;j<2;j++){
      const sign=j?-1:1;
      let path='';
      for(let n=0;n<=48;n++){
        const t=n/48;
        const travel=tau*t*(1.25+p.focus/3100)+angle;
        const split=p.cross?8*Math.cos(t*tau*1.5-angle):5.7;
        const shake=(Math.sin(17.2*n+angle*3+j)*.52+Math.sin(7.65*n+angle*2)*.48)*energy*p.arc*(1+p.power*.09);
        const y=121+sign*split+(1.7+3.6*p.arc)*Math.sin(travel+sign*1.7)+shake;
        path+=(n?' L':'M')+(13+t*144)+' '+y.toFixed(2);
      }
      streams[j].setAttribute('d',path);
      streams[j].style.opacity=.61+.39*energy;
      if(!j)streams[2].setAttribute('d',path);
    }
  }
  return {id,box,paint};
}
