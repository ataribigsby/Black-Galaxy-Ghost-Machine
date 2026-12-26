'use strict';
// THE STUDIO ROOM: the painting's VU needles, reels, lamps and screens.
const needles=Array.from(document.querySelectorAll('.vu'),(box,i)=>{
  let face='<svg viewBox="0 0 180 98" aria-hidden="true" font-family="Arial,sans-serif" fill="#341e10" stroke="none"><path d="M27 56A86 86 0 0 1 153 56" stroke="#4c2a13" fill="none" stroke-width="1.6"/><path d="M117 33A86 86 0 0 1 153 56" stroke="#c23d12" fill="none" stroke-width="4"/>';
  for(let j=0;j<=36;j++){
    let ang=(j-18)*2.62, major=j%4===0, red=j>=25;
    face+='<g transform="rotate('+ang+' 90 115)"><path d="M90 24v'+(major?8:4)+'" stroke="'+(red?'#ae2a0a':'#45240d')+'" stroke-width="'+(major?1.6:1)+'"/>'+(major?'<text x="90" y="20" text-anchor="middle" font-size="9" font-weight="bold" fill="'+(red?'#aa2909':'#301d0d')+'">'+['−20','10','7','5','3','2','0','1','2','3'][j/4]+'</text>':'')+'</g>';
  }
  box.innerHTML=face+'<text text-anchor="middle" x="90" y="57" font-size="17" font-weight="bold">VU</text><text text-anchor="middle" x="90" y="73" font-weight="bold" letter-spacing="1" font-size="10">'+(i?'RIGHT':'LEFT')+'</text><path d="M66 98Q90 78 114 98" fill="#4b311d"/><path class="needle" d="M90 20 91.8 115H88.2Z" fill="#281e18"/></svg>';
  return box.querySelector('.needle');
});
function initMeters(){
  const split=ctx.createChannelSplitter(2);master.connect(split);
  meters=needles.map((needle,i)=>{
    const a=ctx.createAnalyser();a.fftSize=1024;a.smoothingTimeConstant=.36;split.connect(a,i);
    return {a,data:new Float32Array(a.fftSize),needle,pos:0};
  });
}
function meterTick(){
  if(!meters.length||performance.now()<nextRefresh)return;
  nextRefresh=performance.now()+(reduced.matches?180:32);
  for(const m of meters){
    m.a.getFloatTimeDomainData(m.data);
    let v=0;for(const n of m.data)v+=n*n;
    const target=Math.max(0,Math.min(1,(20*Math.log10(Math.sqrt(v/m.data.length)+.000001)+50)/38));
    m.pos+=(target-m.pos)*(target>m.pos?.6:.18);
    const d=Math.round(m.pos*930)/10-46;
    if(d!==m.angle){m.needle.style.transform='rotate('+d+'deg)';m.angle=d;}
  }
}
// Positions use the original artwork's coordinate system. Each moving
// component has its own small surface so the room never needs repainting.
const roomMechanics=(()=>{
  const layer=$('wideGear'), portrait=matchMedia(document.querySelector('.photo source').media);
  const horizontal={
    w:1672,h:941,
    reels:[[142,339,103,114,2,1],[347,347,85.5,103,23,-1]],
    meters:[[156.5,578,82,42,-4,-1,0],[261,572,75,41,-4,0,1],
            [1002,504.5,82,37,0,4,0],[1106,504.5,82,37,0,6,1],[1379,333,71,34,-2,0,2]],
    bulbs:[[1598,256,7,0],[1598,285.5,5,1],[1355,412.5,5,2],[1355,450,5,1],
           [1375,497,5,2],[1591,498,5,0],[1011.5,647,6,3]],
    lamp:[425,545,170,150],record:[100,676,5],
    glass:[585,509,370,148,34,8,1,0]
  };
  const upright={
    w:1122,h:1402,
    reels:[[113,880,86,96,2,1],[269.5,885,71,89,25,-1]],
    meters:[[120,1089,66,37,-3,-1,0],[203,1083,63,33,-3,1,1],
            [642,1063,65,31,0,4,0],[726,1063,66,31,0,5,1],[879,879,59,29,-1,0,2]],
    bulbs:[[1063,813.5,6,0],[1063,840,4,1],[859,949,4,2],[859.5,982,4.5,1],
           [878,1026,4,2],[1058,1025,5,0],[650,1192,5,3]],
    lamp:[330,950,150,115],record:[85,1176,5],
    glass:[308,1066,299,136,31,6,2,0]
  };
  let cfg,rotors,gauges,bulbs,lamp,pilot,screen;
  const channels=[0,0,0,0],tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
  let lastTick=-1,turn=0,tail=0,lastLight=-1,lastTime=-1,refresh=true;
  const fft=new Float32Array(512);
  function mount(tag,x,y,w,h){
    const el=document.createElement(tag);
    el.style.cssText='left:'+100*x/cfg.w+'%;top:'+100*y/cfg.h+'%;width:'+100*w/cfg.w+'%;height:'+100*h/cfg.h+'%';
    layer.append(el);return el;
  }
  function panel(x,y,w,h,scale=2){
    const el=mount('canvas',x,y,w,h);
    el.width=Math.round(w*scale);el.height=Math.round(h*scale);
    const g=el.getContext('2d');g.scale(el.width/w,el.height/h);return g;
  }
  function circle(p,x,y,r){p.beginPath();p.arc(x,y,r,0,tau);}
  function gradient(g,stops){
    stops.forEach(([k,c])=>g.addColorStop(k,c));return g;
  }
  // Build a fixed radial brush finish under warm side lighting. Only the
  // cut-outs move, leaving the specular highlights in the light's direction.
  function alloy(flip){
    const el=document.createElement('canvas');el.width=el.height=448;
    const p=el.getContext('2d');p.translate(224,224);p.scale(2*flip,2);
    const grad=p.createConicGradient?p.createConicGradient(0,0,0):p.createLinearGradient(-110,0,110,0);
    p.fillStyle=gradient(grad,[[0,'#f7b264'],[.034,'#b3754d'],[.13,'#845741'],[.18,'#d6a281'],[.201,'#bc8e72'],[.26,'#875f4b'],[.365,'#92694f'],[.49,'#74503c'],[.58,'#70503d'],[.644,'#d5aa8b'],[.663,'#f4ceb0'],[.691,'#a37b63'],[.75,'#916e58'],[.839,'#805d4a'],[.936,'#785341'],[.975,'#ad7348'],[1,'#f7b264']]);
    circle(p,0,0,111);p.fill();
    let seed=1909;
    for(let r=32;r<111;r+=.44){
      seed=seed*16807%2147483647;
      p.lineWidth=.4;p.strokeStyle=seed%2?'#ffdbb414':'#240f071c';
      circle(p,0,0,r);p.stroke();
    }
    return el;
  }
  function rotor(x,y,rx,ry,phase,flip){
    const g=panel(x-rx,y-ry,rx*2,ry*2,1.65);
    g.translate(rx,ry);g.scale(rx/110,ry/110);
    const metal=alloy(flip);
    const tape=gradient(g.createRadialGradient(6,0,37,0,0,110),[[0,'#18100b'],[.61,'#100905'],[.94,'#070403'],[1,'#29150a']]);
    const slot=new Path2D('M-29 -84 Q-32 -91 -23 -93 Q2 -99 25 -91 Q31 -89 29 -82 L16 -45 Q14 -39 8 -40 Q0 -42 -8 -40 Q-14 -39 -16 -46 Z');
    let prev=-20;
    return angle=>{
      if(Math.abs(prev-angle)<.002)return;
      prev=angle;
      g.save();
      // Keep the original spindle, screws, edge bevel and shadow exposed.
      g.beginPath();g.arc(0,0,110,0,tau);g.arc(3,0,35,0,tau,true);g.clip('evenodd');
      g.drawImage(metal,-112,-112,224,224);
      g.rotate(phase*tau/360+angle);
      for(let i=0;i<3;i++){
        g.rotate(tau/3);
        g.fillStyle=tape;g.fill(slot);g.lineWidth=1.25;g.strokeStyle='#e0ae83';g.stroke(slot);
        g.save();g.clip(slot);
        for(let r=44;r<96;r+=2.3){circle(g,0,0,r);g.lineWidth=.56;g.strokeStyle='#c8895126';g.stroke();}
        g.lineWidth=5;g.strokeStyle='#070402ca';g.stroke(slot);g.restore();
      }
      g.restore();
    };
  }
  function gauge(x,y,w,h,rise,skew,ch){
    const g=panel(x-4,y-8,w+16,h+17,3);
    g.translate(4,8);g.transform(w/100,rise/100,skew/50,h/50,0,0);
    g.beginPath();g.rect(0,0,100,50);g.clip();
    const light=gradient(g.createRadialGradient(57,44,2,48,43,57),[[0,'#ffde91'],[.7,'#ffc064'],[1,'#c06a28']]);
    const rim=gradient(g.createLinearGradient(0,0,0,50),[[0,'#3d1805ae'],[.17,'#702b000d'],[.87,'#ac500200'],[1,'#42230730']]);
    let prev=-1;
    return (l,r)=>{
      const value=Math.round(100*(ch===0?l:ch===1?r:Math.max(l,r)))/100;
      if(prev===value)return;prev=value;
      g.fillStyle=light;g.fillRect(0,0,100,50);g.fillStyle=rim;g.fillRect(0,0,100,50);
      g.fillStyle='rgba(255,241,162,'+(.23*value)+')';g.fillRect(0,0,100,50);
      g.save();g.translate(50,54);
      for(let i=0;i<=28;i++){
        g.save();g.rotate((i-14)*.061);
        g.strokeStyle=i<20?'#603011':'#bc3316';g.lineWidth=i%4?.55:1.35;
        g.beginPath();g.moveTo(0,-38);g.lineTo(0,i%4?-41:-45);g.stroke();
        if(i%4===0){g.fillStyle=g.strokeStyle;g.font='bold 4px Arial';g.textAlign='center';g.fillText(['20','10','7','5','3','0','1','3'][i/4],0,-46);}
        g.restore();
      }
      g.beginPath();g.arc(0,0,38,-2.43,-1.20);g.strokeStyle='#663414';g.lineWidth=.85;g.stroke();
      g.beginPath();g.arc(0,0,38,-1.2,-.711);g.strokeStyle='#c6350c';g.lineWidth=2.4;g.stroke();
      g.fillStyle='#6a3215';g.font='bold 6px Arial';g.textAlign='center';g.fillText('VU',0,-19);
      g.rotate(-.86+value*1.72);
      g.beginPath();g.moveTo(-1.25,0);g.lineTo(-.5,-45);g.lineTo(.5,-45);g.lineTo(1.25,0);g.closePath();
      g.fillStyle='#411f0e';g.fill();g.restore();
      g.fillStyle='#39200e';circle(g,50,56,9);g.fill();
    };
  }
  function glow(x,y,rx,ry,kind){
    const light=mount('i',x-rx,y-ry,2*rx,2*ry);light.className=kind;
    let prev=-1;
    return v=>{
      const opacity=Math.round(clamp(v)*48)/48;
      if(prev===opacity)return;
      prev=opacity;light.style.opacity=opacity;
    };
  }
  function scope(x,y,w,h,tl,tr,br,bl){
    const g=panel(x,y,w,h,1.5);
    const shade=gradient(g.createRadialGradient(w*.47,h*.5,8,w*.5,h*.5,w*.54),[[0,'#08241f'],[.68,'#081511'],[1,'#090b08']]);
    g.beginPath();g.moveTo(tl+8,0);g.lineTo(w-tr-8,0);g.quadraticCurveTo(w-tr,0,w-tr,8);g.lineTo(w-br,h-10);g.quadraticCurveTo(w-br,h,w-br-9,h);g.lineTo(bl+10,h);g.quadraticCurveTo(bl,h,bl,h-10);g.lineTo(tl,8);g.quadraticCurveTo(tl,0,tl+8,0);g.closePath();g.clip();
    let lit=false;
    return (samples,v,active)=>{
      if(!active){
        if(lit){g.clearRect(0,0,w,h);lit=false;}
        return;
      }
      g.globalAlpha=lit?.45:1;g.fillStyle=shade;g.fillRect(0,0,w,h);lit=true;
      g.globalAlpha=1;
      const xa=tl+14,xb=w-tr-15,span=xb-xa;
      // Lock the sweep to a rising zero crossing and preserve a little phosphor decay.
      let k=0;for(let i=1;i<360;i++)if(samples[i-1]<0&&samples[i]>=0){k=i;break;}
      g.beginPath();
      for(let i=0;i<=320;i++){
        const dy=Math.tanh(samples[k+2*i]*9)*h*.326;
        g.lineTo(xa+span*i/320,h*.46-dy);
      }
      g.lineJoin='round';g.lineWidth=2.3;g.strokeStyle='#7bffef';g.shadowColor='#1cfbde';g.shadowBlur=8;g.stroke();
      g.fillStyle='#4ffbea';g.shadowBlur=5;
      for(let i=0;i<16;i++){
        g.globalAlpha=i===displayedStep%COLS?1:.22+v*.35;
        g.fillRect(xa+i*span/16,h*.858,span/16-5,i===displayedStep%COLS?5:2.2);
      }
      g.globalAlpha=1;g.shadowBlur=0;
    };
  }
  function setup(){
    cfg=portrait.matches?upright:horizontal;
    layer.replaceChildren();
    rotors=cfg.reels.map(v=>rotor(...v));
    gauges=cfg.meters.map(v=>gauge(...v));
    bulbs=cfg.bulbs.map(([x,y,r,band])=>({set:glow(x,y,r*5.7,r*5.7,'bulb'),band}));
    lamp=glow(...cfg.lamp,'lamp');
    const [x,y,r]=cfg.record;pilot=glow(x,y,5*r,5*r,'pilot');
    screen=scope(...cfg.glass);
    rotors.forEach(draw=>draw(turn));gauges.forEach(draw=>draw(0,0));
    refresh=true;
  }
  setup();portrait.addEventListener('change',setup);
  reduced.addEventListener('change',()=>{refresh=true;});
  function tick(){
    if(!ctx||!meters.length)return;
    const now=ctx.currentTime;
    if(now-lastTick<(reduced.matches?.15:.03)&&(!refresh||view!=='home'))return;
    lastTick=now;
    const origin=capture?.start?capture.start/ctx.sampleRate:loopNode?loopStarted:Infinity;
    const moving=now>=origin&&(!capture?.end||frame(now)<capture.end);
    if(moving&&!reduced.matches){
      if(lastTime>=0)turn=(turn+Math.max(0,Math.min(.1,now-Math.max(lastTime,origin)))*1.64*(capture?1:loopRun.speed))%tau;
      if(view==='tape')$('tape').style.setProperty('--rotation',turn+'rad');
    }
    lastTime=now;
    if(window.SolidStudio?.on||(view!=='home'&&!document.body.classList.contains('backstep'))){refresh=true;return;}
    if(refresh||moving)for(const draw of rotors)draw(turn);
    pilot(capture?(moving?1:.4):0);
    const [a,b]=meters;
    const level=Math.max(a.pos,b.pos);
    if(!refresh&&level<.001&&lastLight===0)return;
    lastLight=level<.001?0:level;refresh=false;
    for(const draw of gauges)draw(a.pos,b.pos);
    const lit=level>.012;
    screen(a.data,level,!reduced.matches&&lit);
    if(lit&&!reduced.matches){
      a.a.getFloatFrequencyData(fft);
      let lows=0,mids=0,highs=0;
      for(let i=1;i<fft.length;i++){
        const hz=i*ctx.sampleRate/1024;
        const energy=clamp((fft[i]+77)/54);
        if(hz<270)lows=Math.max(lows,energy);else if(hz<1400)mids=Math.max(mids,energy);else highs=Math.max(highs,energy);
      }
      let peak=0;for(const v of a.data)peak=Math.max(peak,Math.abs(v));
      const pulse=clamp(peak*6);
      const power=[lows,mids,highs,pulse];
      for(let i=0;i<4;i++){
        const target=clamp(.25*level+power[i]**2*.84+pulse*.22);
        channels[i]+=(target-channels[i])*(target>channels[i]?.82:.31);
      }
      tail+=(level-tail)*.23;
      lamp(.30*tail+.14*channels[0]);
    }else{
      channels.fill(0);tail=0;lamp(0);
    }
    for(const b of bulbs)b.set(channels[b.band]);
  }
  return {tick,restore(){refresh=true;if(!reduced.matches)$('tape').style.setProperty('--rotation',turn+'rad');}};
})();
