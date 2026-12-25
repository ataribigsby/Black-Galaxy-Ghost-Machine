// THE SOLID ROOM. Draws the 1979 studio as solid objects built in Blender, seen from wherever you lean.
// Both pages use this one file: the test page in this folder, and the studio itself.
//   SolidRoom.open(canvas, 'art/')  loads everything and answers with a room: room.draw({...}) paints one frame.
//   SolidRoom.look({...})           works out where you are looking from: mouse, phone tilt or laptop lid.
(()=>{'use strict';
const W=1672,H=941,FOCAL=1.5,PIVOT=3.3,TAU=Math.PI*2;
// Drawn in this order. Everything after the sky checks what stands in front of what.
const SOLIDS=['room-wall','room-shelf-left','room-shelf-right','speaker-3d','room-desk','tape-deck-3d','sequencer-3d','tv-3d','boombox-3d','room-chair','rack-3d'],SKY=[-420,-420,2092,1201],FAR=60;

async function open(canvas,base){
const look={alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true},gl2=canvas.getContext('webgl2',look),gl=gl2||canvas.getContext('webgl',look);
if(!gl)throw new Error('This browser cannot draw in 3D');
const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x;};
const program=(v,f,...at)=>{const p=gl.createProgram(),n={};gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));at.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return{p,u:x=>n[x]??=gl.getUniformLocation(p,x)};};
const EYE=`uniform vec2 k;uniform float a,o,piv;
vec4 see(vec3 r){vec3 q=r-vec3(0,0,piv);float c=cos(a),s=sin(a);q=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);c=cos(o);s=sin(o);q=vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z)+vec3(0,0,piv);return vec4(q.xy*k,q.z*1.001-.2001,q.z);}
`;
// The sky is a flat picture, far away.
const Sky=program(EYE+`attribute vec3 p;varying vec3 v;void main(){v=p;gl_Position=see(p);}`,
`precision highp float;varying vec3 v;uniform sampler2D s;uniform vec2 m;uniform vec4 box;void main(){gl_FragColor=texture2D(s,(vec2(.5+v.x/v.z*m.x,.5-v.y/v.z*m.y)-box.xy)*box.zw);}`,'p');
// SOLID OBJECTS, with their colours baked on in Blender.
// A reel turns about its own middle ('hub', and its three directions in 'B'). Its shine is worked out here,
// after the turn, so the metal spins under the light instead of carrying the light around with it.
const Solid=program(`attribute vec3 p;attribute vec2 t;uniform vec2 k;uniform float a,o,piv,turn;uniform vec3 lo,sz,hub,push;uniform vec2 twin;uniform mat3 B,Bi;varying vec2 v;varying vec2 w;varying float lift;
void main(){v=t;w=vec2(0);lift=0.;vec3 r=lo+p*sz;
if(push.z>0.){vec3 e=Bi*(r-hub);lift=1.-smoothstep(push.y,push.z,length(e.xy));e.z+=push.x*lift;r=hub+B*e;} // a cone: free in the middle, held at its rim
if(turn>-1.){vec3 e=Bi*(r-hub);float c=cos(turn),s=sin(turn);e=vec3(c*e.x-s*e.y,s*e.x+c*e.y,e.z);w=e.xy;r=hub+B*e;}
if(twin.x>0.)r.x=twin.y*r.z-r.x; // the other speaker, reflected
vec3 q=r-vec3(0,0,piv);float c=cos(a),s=sin(a);q=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);c=cos(o);s=sin(o);q=vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z)+vec3(0,0,piv);gl_Position=vec4(q.xy*k,q.z*1.001-.2001,q.z);}`,
`precision highp float;varying vec2 v;varying vec2 w;varying float lift;uniform sampler2D s;uniform float shine,lamp,tip,beat,gain;
float ray(float x,float c,float n){return pow(max(0.,cos(x-c)),n);}
void main(){vec3 c=texture2D(s,v).rgb*(1.+beat*lift)*gain;
if(shine>0.){float x=atan(w.y,w.x),r=length(w),lum=dot(c,vec3(.33));
  vec3 l=vec3(.50,.40,.325)+vec3(.44,.41,.38)*(ray(x,2.15+tip,22.)+.55*ray(x,2.15+tip,5.))+vec3(.34,.29,.24)*ray(x,-1.05+tip,14.)+vec3(.58,.33,.11)*ray(x,lamp+tip*.6,16.);
  l*=1.+.035*sin(r*310.)+.03*sin(r*137.+1.);
  c*=mix(vec3(.5,.45,.42),l,smoothstep(.22,.5,lum));}
gl_FragColor=vec4(c,1);}`,'p','t');
// LIVE FACES: the sequencer's screen, the needles and the boombox window. Each is a small picture redrawn as the music plays.
const Face=program(EYE+`attribute vec3 p;attribute vec2 t;varying vec2 v;void main(){v=t;gl_Position=see(p);gl_Position.z-=.0012;}`,
`precision highp float;varying vec2 v;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,v);}`,'p','t');
// LAMP GLOW: a soft halo of light in front of each lamp. They breathe a little, each in its own time.
const Glow=program(EYE+`attribute vec4 p;attribute vec2 q;uniform float tall,time;varying float g,red;
void main(){gl_Position=see(p.xyz);gl_Position.z-=.02;gl_PointSize=p.w*k.y/gl_Position.w*tall*5.;red=q.y;g=q.x*(.88+.12*sin(time*(1.1+fract(p.y*7.3))+p.x*40.+p.y*23.));}`,
`precision mediump float;varying float g,red;void main(){float r=length(gl_PointCoord-.5)*2.,f=max(0.,1.-r);gl_FragColor=vec4((mix(vec3(1.,.42,.1),vec3(1.,.13,.05),red)*f*f*.62+mix(vec3(1.,.72,.35),vec3(1.,.5,.4),red)*pow(f,7.)*.9)*g,(1.-smoothstep(.2,.36,r))*.86*clamp(1.-g/.5,0.,1.));}`,'p','q'); // a lamp that is off is painted dark
gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
const get=(x,how)=>fetch(base+x).then(r=>{if(!r.ok)throw new Error(x+' '+r.status);return r[how]();}),picture=async n=>{const i=new Image();i.src=base+n+'.webp';await i.decode();return i;};
const buffer=(kind,data)=>{const b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,data,gl.STATIC_DRAW);return b;};
const fine=gl.getExtension('EXT_texture_filter_anisotropic');

async function solid(name){
  const [img,d,info]=await Promise.all([picture(name),get(name+'.bin','arrayBuffer'),get(name+'.json','json')]),t=gl.createTexture();
  // Phones have less picture memory, so they get smaller copies.
  const phone=matchMedia('(pointer:coarse)').matches,small=['room-wall','room-chair','tv-3d'].includes(name),size=phone?Math.min(img.width,small?1024:2048):gl2&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096?img.width:Math.min(img.width,2048),c=document.createElement('canvas');c.width=c.height=size;c.getContext('2d').drawImage(img,0,0,size,size);
  gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(fine)gl.texParameterf(gl.TEXTURE_2D,fine.TEXTURE_MAX_ANISOTROPY_EXT,8);
  const parts=info.parts.map(q=>{
    const part={...q,b:buffer(gl.ARRAY_BUFFER,new Uint8Array(d,q.at,q.corners*12)),e:buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(d,q.at+q.corners*12,q.n*2))};
    if(q.pivot){
      const [a,b2,c2]=[q.x,q.y,q.out],cr=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],r=[cr(b2,c2),cr(c2,a),cr(a,b2)],det=a[0]*r[0][0]+a[1]*r[0][1]+a[2]*r[0][2];
      part.B=[...a,...b2,...c2];part.Bi=[0,1,2].flatMap(i=>r.map(u=>u[i]/det));
    }
    return part;});
  const faces=Object.entries(info.spots||{}).filter(([n])=>n!=='tube').map(([n,q])=>face(name+'.'+n,q));
  return {name,t,parts,twin:info.mirror,glows:info.glows,gb:info.glows&&gl.createBuffer(),faces};
}
const faces={};
function face(name,q){                                        // q: corners, from bottom left, anticlockwise
  const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),w=gap(q[0],q[1]),h=gap(q[1],q[2]),c=document.createElement('canvas');
  c.width=name.endsWith('screen')?1024:512;c.height=Math.round(c.width*h/w);const g=c.getContext('2d'),t=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,t);for(const [n,x]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,n,x);
  const uv=[[0,1],[1,1],[1,0],[0,0]],f=faces[name]={g,w:c.width,h:c.height,t,fresh:false,on:false,b:buffer(gl.ARRAY_BUFFER,new Float32Array([0,1,2,0,2,3].flatMap(i=>[...q[i],...uv[i]])))};
  f.paint=how=>{how(g,f.w,f.h);f.fresh=f.on=true;};return f;
}
const [sky,...solids]=await Promise.all([picture('sky').then(img=>{
  const v=[],E=.35,d=FAR;for(const [i,j]of[[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]])v.push((i*2-1)*(1+2*E)*(W/H)/FOCAL*d,(1-2*(j*(1+2*E)-E))/FOCAL*d,d);
  const b=buffer(gl.ARRAY_BUFFER,new Float32Array(v)),t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  for(const [n,x]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,n,x);
  return {b,t,box:[SKY[0]/W,SKY[1]/H,W/(SKY[2]-SKY[0]),H/(SKY[3]-SKY[1])]};}),...SOLIDS.map(solid)]);

/* One frame. up: + looks from below. side: + looks from the left, in degrees. k: how much of the room fits, across and up.
   turn: the reels, in radians. low and high: how far the big and small cones stand out. lamp(of, i): each lamp from 0 to 1.
   tube: how bright the television is. pair: false hides the TV and boombox. */
function draw({up=0,side=0,k,w,h,turn=0,hubs=0,low=0,high=0,boom=0,lamp=()=>1,tube=1,pair=true,lift=1}){
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const A=up*Math.PI/180,O=side*Math.PI/180,start=q=>{gl.useProgram(q.p);gl.uniform2f(q.u('k'),...k);gl.uniform1f(q.u('a'),A);gl.uniform1f(q.u('o'),O);gl.uniform1f(q.u('piv'),PIVOT);return q.u;};
  gl.viewport(0,0,w,h);gl.clearColor(.03,.02,.015,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enableVertexAttribArray(0);gl.disableVertexAttribArray(1);
  let u=start(Sky);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindTexture(gl.TEXTURE_2D,sky.t);gl.uniform2f(u('m'),FOCAL*H/W/2,FOCAL/2);gl.uniform4f(u('box'),...sky.box);
  gl.bindBuffer(gl.ARRAY_BUFFER,sky.b);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,6);
  gl.enable(gl.DEPTH_TEST);gl.enableVertexAttribArray(1);
  for(const l of solids){
    const mine=l.name==='tv-3d'||l.name==='boombox-3d';if(mine&&!pair)continue;
    u=start(Solid);gl.uniform1f(u('tip'),O*2.2-A*1.4);gl.bindTexture(gl.TEXTURE_2D,l.t);gl.depthMask(true);gl.disable(gl.BLEND);
    for(const twin of l.twin?[0,1]:[0]){gl.uniform2f(u('twin'),twin,l.twin||0);l.parts.forEach((q,i)=>{
      const cone=!!q.push,turns=!!q.pivot&&!cone,hub=turns&&mine,big=q.name==='woofer'||mine;
      gl.uniform3f(u('lo'),...q.lo);gl.uniform3f(u('sz'),...q.size);gl.uniform1f(u('shine'),turns&&!hub?1:0);
      gl.uniform1f(u('turn'),hub?hubs%TAU:turns?turn*(i>1?1.3:1)%TAU:-9);                     // the right reel holds less tape, so it turns faster
      gl.uniform3f(u('push'),cone?(mine?boom*.09:big?low*.042:high*.012):0,...(q.push||[0,0]));gl.uniform1f(u('beat'),cone?(mine?boom*.35:big?low*.45:0):0);
      gl.uniform1f(u('gain'),q.name==='tv tube'?tube:mine?lift:1);
      if(q.pivot){gl.uniform3f(u('hub'),...q.pivot);gl.uniformMatrix3fv(u('B'),false,q.B);gl.uniformMatrix3fv(u('Bi'),false,q.Bi);gl.uniform1f(u('lamp'),i>1?Math.PI:0);}
      gl.bindBuffer(gl.ARRAY_BUFFER,q.b);gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,true,12,0);gl.vertexAttribPointer(1,2,gl.UNSIGNED_SHORT,true,12,6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,q.e);gl.drawElements(gl.TRIANGLES,q.n,gl.UNSIGNED_SHORT,0);});}
    gl.enable(gl.BLEND);gl.depthMask(false);
    for(const f of l.faces)if(f.on){
      start(Face);gl.bindTexture(gl.TEXTURE_2D,f.t);if(f.fresh){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,f.g.canvas);f.fresh=false;}
      gl.bindBuffer(gl.ARRAY_BUFFER,f.b);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);gl.drawArrays(gl.TRIANGLES,0,6);
    }
    if(l.glows){
      u=start(Glow);gl.uniform1f(u('tall'),h);gl.uniform1f(u('time'),performance.now()/1000%6283);
      gl.bindBuffer(gl.ARRAY_BUFFER,l.gb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(l.glows.flatMap((g,i)=>[...g.at,g.r,lamp(g.of,i),g.of==='record'?1:0])),gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,16);gl.drawArrays(gl.POINTS,0,l.glows.length);
    }
  }
}
return {draw,faces,gl,cover(w,h,zoom=1){const f=FOCAL*zoom*Math.max(1,w/h*H/W);return[f*h/w,f];},fit:[FOCAL*H/W,FOCAL]};
}

/* ---------- what the live faces show ---------- */
// A needle on a lit dial, 0 to 1.
function dial(g,w,h,value){
  g.setTransform(w/100,0,0,h/50,0,0);const l=g.createRadialGradient(50,40,2,50,40,60);l.addColorStop(0,'#ffde91');l.addColorStop(.6,'#ffc064');l.addColorStop(1,'#b8622a');
  g.fillStyle=l;g.fillRect(0,0,100,50);const r=g.createLinearGradient(0,0,0,50);r.addColorStop(0,'#3d1805b0');r.addColorStop(.17,'#702b000d');r.addColorStop(1,'#42230730');g.fillStyle=r;g.fillRect(0,0,100,50);
  g.fillStyle=`rgba(255,241,162,${.23*value})`;g.fillRect(0,0,100,50);
  g.save();g.translate(50,54);g.textAlign='center';
  for(let i=0;i<=28;i++){g.save();g.rotate((i-14)*.061);g.strokeStyle=g.fillStyle=i<20?'#603011':'#bc3316';g.lineWidth=i%4?.55:1.35;g.beginPath();g.moveTo(0,-36);g.lineTo(0,i%4?-39:-42);g.stroke();
    if(i%4===0){g.font='bold 4.4px Arial';g.fillText(['20','10','7','5','3','0','1','3'][i/4],0,-43.5);}g.restore();}
  g.beginPath();g.arc(0,0,36,-2.43,-1.2);g.strokeStyle='#663414';g.lineWidth=.85;g.stroke();g.beginPath();g.arc(0,0,36,-1.2,-.711);g.strokeStyle='#c6350c';g.lineWidth=2.4;g.stroke();
  g.fillStyle='#6a3215';g.font='bold 7px Arial';g.fillText('VU',0,-17);g.rotate(-.86+Math.max(0,Math.min(1,value))*1.72);
  g.beginPath();g.moveTo(-1.25,0);g.lineTo(-.5,-43);g.lineTo(.5,-43);g.lineTo(1.25,0);g.closePath();g.fillStyle='#411f0e';g.fill();g.restore();
  g.fillStyle='#39200e';g.beginPath();g.arc(50,56,9,0,TAU);g.fill();g.setTransform(1,0,0,1,0,0);
}
// The sequencer's screen. notes: [step, height 0-1, length, lit]. hits: [step, row 0-1, lit]. step: where the music is, or -1.
function score(g,w,h,{steps=16,notes=[],hits=[],step=-1}){
  g.shadowBlur=0;g.globalAlpha=1;const s=g.createRadialGradient(w*.47,h*.5,8,w*.5,h*.5,w*.6);s.addColorStop(0,'#0a2a24');s.addColorStop(.7,'#071613');s.addColorStop(1,'#060a08');g.fillStyle=s;g.fillRect(0,0,w,h);
  const x0=w*.035,cw=w*.93/steps,top=h*.09,low=h*(hits.length?.66:.8),band=h*.88;
  g.strokeStyle='#2b6d60';g.lineWidth=1.5;for(let i=0;i<=steps;i+=4){g.globalAlpha=i%16?.22:.5;g.beginPath();g.moveTo(x0+i*cw,top);g.lineTo(x0+i*cw,band);g.stroke();}
  g.globalAlpha=1;if(step>=0){const p=g.createLinearGradient(x0+(step-1.5)*cw,0,x0+(step+1)*cw,0);p.addColorStop(0,'#3affe000');p.addColorStop(1,'#3affe04d');g.fillStyle=p;g.fillRect(x0+(step-1.5)*cw,h*.05,2.5*cw,h*.87);}
  const bar=Math.max(7,Math.min(16,h*.045));
  for(const [c,y,len,lit]of notes){g.shadowColor='#1cfbde';g.shadowBlur=lit?26:5;g.fillStyle=lit?'#eafffb':'#4fe3d0';g.globalAlpha=lit?1:.8;g.beginPath();g.roundRect(x0+c*cw+1,low-(low-top)*y-bar/2-(lit?2:0),Math.max(4,len*cw-4),bar+(lit?4:0),bar/2);g.fill();}
  for(const [c,y,lit]of hits){g.shadowColor='#ff8a2a';g.shadowBlur=lit?24:4;g.fillStyle=lit?'#fff0d0':'#ffa04d';g.globalAlpha=lit?1:.75;const z=Math.min(cw*.36,h*.022)*(lit?1.5:1);g.beginPath();g.arc(x0+(c+.5)*cw,h*.7+(h*.17)*y,z,0,TAU);g.fill();}
  g.globalAlpha=1;g.shadowBlur=0;
}
// The boombox window: the sound itself. data: samples, or nothing for a resting wave.
function wave(g,w,h,data,level=0){
  g.clearRect(0,0,w,h);g.shadowColor='#16e6c4';g.shadowBlur=10;g.fillStyle='#6dffe6';const n=64,step=w/n;
  for(let i=0;i<n;i++){let v;
    if(data){let p=0;const a=Math.floor(i/n*data.length),b=Math.floor((i+1)/n*data.length);for(let j=a;j<b;j++)p=Math.max(p,Math.abs(data[j]));v=Math.tanh(p*6);}
    else v=.1+.55*Math.abs(Math.sin(i*.37)*Math.sin(i*1.31+.8))*Math.sin(Math.PI*(i+.5)/n);
    const t=Math.max(3,v*h*.86);g.globalAlpha=data?.92:.55;g.fillRect(i*step+step*.2,h/2-t/2,step*.6,t);}
  g.globalAlpha=1;g.shadowBlur=0;
}
// A cone jumps forward when a drum hits, swings back past its resting place, and settles, as a real one does. t: seconds since the hit.
const jump=(t,len,ring)=>t<0||t>1.5?0:Math.exp(-t/len)*Math.cos(t*ring)*(1-Math.exp(-t/.006));

/* ---------- where you are looking from ---------- */
const mul=(A,B)=>A.map((r,i)=>B[0].map((_,j)=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j])),flip=A=>A[0].map((_,j)=>A.map(r=>r[j]));
function facing(al,be,ga,turn){
  const r=Math.PI/180,[cz,sz,cx,sx,cy,sy,ct,st]=[al,be,ga,turn].flatMap(d=>[Math.cos(d*r),Math.sin(d*r)]);
  const Z=[[cz,-sz,0],[sz,cz,0],[0,0,1]],X=[[1,0,0],[0,cx,-sx],[0,sx,cx]],Y=[[cy,0,sy],[0,1,0],[-sy,0,cy]],T=[[ct,st,0],[-st,ct,0],[0,0,1]];
  return mul(mul(mul(Z,X),Y),T); // T: the picture turns when the phone is held sideways
}
// range: how many degrees the view can swing in all. changed(mode) is told when the way of looking changes: mouse, tilt or lid.
function look({range=()=>20,sign=()=>1,home=109,lid='',changed=()=>{},active=()=>true}={}){
  let mode='mouse',want=[0,0],now=[0,0],rest=null,slip=[0,0],angle=null;
  const half=()=>range()/2,set=m=>{if(mode!==m){mode=m;changed(m);}};
  addEventListener('pointermove',e=>{if(mode==='tilt'||!active())return;const h=half();want=[mode==='lid'?want[0]:(e.clientY/innerHeight*2-1)*h,(1-e.clientX/innerWidth*2)*h];},{passive:true});
  // PHONE TILT. The phone reports which way it faces; we compare that with how it was held at the start.
  function tilted(e){
    if(e.beta===null||e.gamma===null)return;set('tilt');
    const F=facing(e.alpha||0,e.beta,e.gamma,screen.orientation?.angle??window.orientation??0);if(!rest){rest=F;slip=[0,0];}
    const M=mul(flip(rest),F),d=180/Math.PI,raw=[Math.asin(Math.max(-1,Math.min(1,M[1][2])))*d,Math.atan2(M[0][2],M[2][2])*d],h=half();
    // Past the limit the resting point comes along, so tilting back always responds straight away.
    want=raw.map((x,i)=>{slip[i]=Math.min(Math.max(slip[i],x-h),x+h);return x-slip[i];});
  }
  for(const t of [screen.orientation,window])t?.addEventListener?.(t===window?'orientationchange':'change',()=>{rest=null;});
  const listen=()=>{removeEventListener('deviceorientation',tilted);addEventListener('deviceorientation',tilted);},phone=typeof DeviceOrientationEvent!=='undefined'&&matchMedia('(pointer:coarse)').matches,asks=phone&&!!DeviceOrientationEvent.requestPermission;
  if(phone)listen(); // some phones answer without being asked
  // THE LID. Only the copy on Fabian's Mac has a program (server.py) that can read it.
  if(lid&&location.hostname==='127.0.0.1'&&location.port==='5811'){
    const feed=new EventSource(lid);
    feed.onmessage=e=>{if(e.data==='')return feed.onerror();const n=Number(e.data);angle=angle===null?n:Math.min(Math.max(angle,n-.6),n+.6);api.lid=n;set('lid');changed('lid');}; // a little slack, so a 1° flicker at rest doesn't shake the room
    feed.onerror=()=>{angle=null;want[0]=0;if(mode==='lid')set('mouse');changed('nolid');};
  }
  const api={asks,phone,lid:null,get mode(){return mode;},get home(){return home;},
    async allow(){let ok='denied';try{ok=await DeviceOrientationEvent.requestPermission();}catch{}if(ok==='granted')listen();return ok==='granted';}, // iPhone and iPad ask first, and only after a tap
    centre(){if(mode==='lid')home=angle;else rest=null;},
    step(dt,still=false){const h=half();if(mode==='lid')want[0]=angle-home;const ease=1-Math.exp(-dt*(mode==='tilt'?14:9));let moved=0;
      now=now.map((x,i)=>{const to=still?0:Math.max(-h,Math.min(h,want[i]*sign())),n=x+(to-x)*ease;moved=Math.max(moved,Math.abs(n-x));return n;});api.moved=moved;return now;},moved:0};
  return api;
}
window.SolidRoom={open,look,dial,score,wave,jump};
})();
