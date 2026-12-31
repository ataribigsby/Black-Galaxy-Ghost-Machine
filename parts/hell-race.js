'use strict';
// Stadium camera. Distance is measured along the course. Offset is across the lanes.
window.drawHellRace=(()=>{
 const ink='#150f29',sky='#6beaff',hot='#ff447a',sun='#ffe284',ice='#fff8dc',hues=['#ff342e','#ffdb19'];
 const sin=Math.sin,cos=Math.cos,pi=Math.PI;
 let g;
 function poly(c,...pts){
  g.beginPath();for(const pt of pts)g.lineTo(...pt);
  g.closePath();g.fillStyle=c;g.fill();
 }
 function line(c,w,...pts){
  g.beginPath();for(const pt of pts)g.lineTo(...pt);
  g.strokeStyle=c;g.lineWidth=w;g.stroke();
 }
 function circle(c,x,y,r,stroke=0){
  g.beginPath();g.arc(x,y,r,0,pi*2);
  if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.stroke()}else{g.fillStyle=c;g.fill()}
 }
 function print(str,x,y,size,c=ice){g.font='italic 900 '+size+'px Unbounded, sans-serif';g.fillStyle=c;g.fillText(str,x,y)}
 function fill(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function grad(y,h,...colors){const j=g.createLinearGradient(0,y,0,y+h);colors.forEach((c,i)=>j.addColorStop(i/(colors.length-1),c));return j}
 const rnd=n=>Math.abs(Math.sin(n*449.812)*452.12)%1;
 const stadium=document.createElement('canvas');stadium.width=2240;stadium.height=680;
 function backdrop(){
  g=stadium.getContext('2d');g.scale(2,2);
  fill(0,0,1120,340,grad(0,152,'#311658','#a23083','#ff6745','#ffcd65'));
  for(let i=0;i<95;i++)fill(rnd(i)*1120,rnd(100+i)*90,1.5,1.5,'#ffefd7cc');
  circle('#ffdc79',244,105,66);
  for(let y=71;y<159;y+=8)fill(170,y,145,Math.min(6,(y-67)/12),'#fa6160');
  for(let j=0;j<2;j++){
   const a=[[0,185]];
   for(let i=0;i<=32;i++)a.push([i*36,104+j*30-rnd(i+j*33)*36-i*1.6]);
   poly(j?'#371b50':'#77306a',...a,[1140,200]);
  }
  for(let i=0;i<97;i++){
   const x=i*12,h=8+rnd(i)*41,y=150-x*.09-h;
   fill(x,y,14,h+50,'#211836');
   for(let l=0;l<9;l++)if(rnd(i*48+l)>.53)fill(x+l%3*4,y+3+Math.floor(l/3)*6,2.3,2.2,l%2?hot:sun);
  }
  for(let i=0;i<4;i++){
   const x=[32,336,610,918][i],y=[53,42,20,5][i];
   line(ink,5,[x,y],[x,190]);g.save();g.translate(x,y);g.rotate(-.12);
   fill(-32,-9,64,26,ink);
   for(let j=0;j<12;j++)circle(ice,j%6*10-25,Math.floor(j/6)*11-2,3.8);
   g.restore();const glow=g.createRadialGradient(x,y,0,x,y,65);glow.addColorStop(0,'#fff6b480');glow.addColorStop(1,'#ffc28000');fill(x-70,y-70,140,140,glow);
  }
  poly('#21152d',[0,145],[1120,29],[1120,340],[0,340]);
  for(let n=0;n<7;n++){
   const y=149+n*8;line('#564576',2,[0,y],[1120,y-119]);
   for(let i=0;i<164;i++){
    const x=i*7,y1=y-.106*x-rnd(i+n)*3;
    fill(x,y1,5,6,[hot,'#44295a',ink,'#8065a4','#d76572',sky,'#7663a6',sun][Math.floor(rnd(i+n*830)*8)]);
    fill(x+1,y1-3,3,3,'#24112b');
   }
  }
 }
 backdrop();
 function bike(x,y,s,tilt,phase,lane){
  g.save();g.translate(x,y);g.rotate(tilt);g.scale(s,s);g.lineCap='round';g.lineJoin='round';
  const color=hues[lane],jersey=lane?'#111116':'#ee1018',shadow=lane?'#090911':'#a70917',L=(c,w,...a)=>line(c,w,...a);
  const rear=[-26,0],front=[26,0],seat=[-11,-25],bar=[14,-28],crank=[-4,-2],grip=[13,-37];
  for(const [a,b] of [rear,front]){
   circle(ink,a,b,16,5);circle('#fff0bf',a,b,13.6,1.8);
   for(let i=0;i<8;i++){const t=phase+i*pi/4;L('#f4ebedba',1,[a,b],[a+13*cos(t),b+13*sin(t)])}
   circle(ink,a,b,3);
  }
  for(const [w,c] of [[5,ink],[2.9,color]]){
   L(c,w,rear,seat,bar,crank,rear);L(c,w,seat,crank);L(c,w,front,bar,grip)
  }
  L(ink,5,[-17,-26],[-6,-26]);circle(ice,...crank,4,1.5);
  const hip=[-13,-33+sin(phase)*2],shoulder=[1,-47+cos(phase)*2],helmet=[9,shoulder[1]-11];
  for(const dir of [-1,1]){
   const foot=[-4+dir*7*cos(phase),-2+dir*7*sin(phase)],knee=[foot[0]+6,-19+dir*6*sin(phase)];
   L(ink,11,hip,knee,foot);L(dir===1?jersey:shadow,7,hip,knee,foot);
   if(dir===1)L(color,lane?3:1.5,[hip[0],hip[1]-2],[knee[0]+1,knee[1]-2]);
   L(color,5,[foot[0]-2,foot[1]],[foot[0]+6,foot[1]]);
  }
  L(ink,21,hip,shoulder);L(jersey,17,hip,shoulder);
  L(color,5,[hip[0]-3,hip[1]-4],[shoulder[0]-5,shoulder[1]-4]);
  if(lane)poly(color,[-16,-41],[-5,-46],[-3,-41],[-12,-37],[-12,-34]);
  L(ink,10,shoulder,[1,-34],grip);L(jersey,6,shoulder,[1,-34],grip);
  L(color,6,shoulder,[1,-42]);circle(color,...grip,3);
  circle(ink,...helmet,13);circle(jersey,...helmet,11);const [u,v]=helmet;
  if(lane)poly(color,[u-11,v-2],[u-2,v-7],[u+6,v-7],[u+9,v-4],[u-4,v-1],[u-7,v+5]);
  poly(ink,[u-1,v-4],[u+15,v-4],[u+11,v+4],[u,v+3]);
  L(ice,2,[u+4,v-2],[u+10,v-2]);L(color,4,[u-4,v-6],[u+15,v-7]);L(lane?'#ffee6b':'#ff7970',2,[u-6,v-7],[u-1,v-9]);
  L(color,3,[u+2,v+8],[u+11,v+6]);
  g.restore();
 }
 function profile(o,t){
  if(!o)return 0;
  const r=t*o.count,f=r%1,w=sin(f*pi)**2;
  const a=o.kind;
  const h=a==='launch'?f**2:a==='drop'?(1-f)**2:a==='pipe'?1-w:a==='berm'?.5*w:a==='wash'?.32*Math.min(1,f*9,(1-f)*9):a==='gravel'?.15*Math.abs(sin(r*21)):a==='gap'?0:a==='table'?Math.min(1,f*4,(1-f)*4):a==='triple'?.65*w:a==='echo'?w*.4:w;
  return o.height*h;
 }
 return (canvas,course,pos,bars)=>{
  g=canvas.getContext('2d');g.setTransform(canvas.width/1120,0,0,canvas.height/340,0,0);
  g.drawImage(stadium,0,0,1120,340);
  const length=Math.max(1,bars)*1100,scroll=pos*length;
  const p=(d,w=0,h=0)=>{const z=1/(1+d*.00037);return [357+(d+w*.56)*z,224+(-.177*d+w*.89-h)*z]};
  const z=d=>1/(1+d*.00037);
  const courseAt=(l,d)=>{
   const u=((d+scroll)%length+length)%length/length;
   for(const o of course.blocks)if(o.lane===l&&u>=o.at&&u<o.at+o.width)return o;
  };
  const height=(o,d)=>{
   const u=((d+scroll)%length+length)%length/length;
   return o?profile(o,(u-o.at)/o.width)*46:0;
  };
  poly('#57273c',p(-500,-110),p(1500,-110),[1120,340],[0,340]);
  // Sponsor boards and safety fence, spaced along the course.
  const signs=['STUDIO 79','SOULTRON','ARKADIA','GRAVITRON','UNDERTOW','BMX • 86'];
  for(let k=Math.ceil((scroll+1420)/137);k>=Math.floor((scroll-430)/137);k--){
   const d=k*137-scroll;
   line(ink,4,p(d,-105),p(d,-105,42));line(ice,1,p(d,-105,40),p(d+137,-105,40));
   const a=p(d,-104,26),b=p(d+136,-104,26),v=(k+60)%6;
   poly([hot,ink,'#6541a0','#17546d','#211736','#ed4623'][v],a,b,p(d+136,-104),p(d,-104));
   g.save();g.translate(...a);g.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));g.scale((b[0]-a[0])/137,z(d));print(signs[v],10,18,12);g.restore();
  }
  for(const lane of [0,1]){
   const offset=lane?48:-48,c=hues[lane],far=offset-44,near=offset+44;
   poly('#57233e',p(-470,far),p(1400,far),p(1400,near),p(-470,near));
   const delta=4;
   for(let d=1396;d>=-464;d-=delta){
    const o=courseAt(lane,d),gap=o?.kind==='gap',b=d+delta,h=height(o,d),k=height(courseAt(lane,b),b);
    const u=(d+scroll)/length,check=Math.floor((d+scroll)/9);
    if(gap)continue;
    const shade=Math.floor((d+scroll)/8)%2?3:0,tone=Math.round(32+shade+Math.max(-11,Math.min(14,(k-h)*2.7)));
    const a=p(d,far,h),v=p(d,near,h),j=p(b+1,near,k),e=p(b+1,far,k);
    poly('#5d2636',v,j,p(b+1,near,-6),p(d,near,-6));
    poly('hsl('+(o?22:21)+' '+(o?68:39)+'% '+(tone+(o?14:0))+'%)',a,e,j,v);
    for(let m=0;m<5;m++){
     const t=far+6+76*rnd(check*37+m*94);
     line(m%2?'#f7ad574e':'#260f2747',1.2,p(d,t,h),p(b,t,k));
    }
    for(const w of [near,far]){
     line(ink,4.6*z(d),p(d,w,h),p(b+1,w,k));
     line(c,2.8*z(d),p(d,w,h),p(b+1,w,k));
    }
    if(Math.abs((u-Math.round(u))*length)<8){
     for(let m=0;m<10;m++)poly((m+(u>Math.round(u)?1:0))%2?ink:ice,p(d,far+8.8*m,h),p(b+1,far+8.8*m,k),p(b+1,far+8.8*(m+1),k),p(d,far+8.8*(m+1),h));
    }else if((d+scroll+length)%68.75<4)line('#ffdb9575',1.6,p(d,near-16,h),p(d,near,h));
   }
   // Smooth the wheel path over narrow crests, with a parabolic flight across a gap.
   function path(d){
    let high=0;
    for(let i=-60;i<=60;i+=4){
     const o=courseAt(lane,d+i);
     high=Math.max(high,height(o,d+i)-i*i*.013);
    }
    const gap=courseAt(lane,d);
    if(gap?.kind==='gap'){
     const t=(((scroll+d+length)%length)/length-gap.at)/gap.width;
     high=Math.max(high,152*t*(1-t));
    }
    return high;
   }
   const h=height(courseAt(lane,0),0),ahead=path(24),back=path(-24);
   const [x,y]=p(0,offset,0),lift=Math.max(h,(ahead+back)*.5,path(0)-6);
   g.beginPath();g.ellipse(x,y-2-h,49,8,-.17,0,Math.PI*2);g.fillStyle='#200d27a8';g.fill();
   for(let i=0;i<3;i++)line(c,2,[x-94+i*13,y-13-lift-i*6],[x-46,y-22-lift-i*5]);
   bike(x,y-lift-19,1.07,-.17+Math.atan((back-ahead)/54),scroll/17+lane*1.7,lane);
  }
  for(let j=0;j<2;j++)line(j?hot:ink,j?3:8,p(-465,101,-9),p(1430,101,-9));
  for(let k=Math.ceil((scroll+1380)/64);k>=(scroll-451)/64;k--){
   const d=k*64-scroll;
   poly(k%2?'#c93e45':ice,p(d,108,-10),p(d+63,108,-10),p(d+63,108,-28),p(d,108,-28));
  }
  fill(0,0,1120,340,grad(0,340,'#13092155','#17092b00','#17092b00','#17092b44'));
  for(let i=0;i<340;i+=3)fill(0,i,1120,1,'#14072120');
 };
})();
