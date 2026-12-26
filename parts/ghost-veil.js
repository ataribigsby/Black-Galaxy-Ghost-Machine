'use strict';
// GHOST VEIL: a holographic layer over the Studio 79 room.
// It only listens. Nothing here can change a sound, a pattern or a saved project.
(()=>{
  const $=id=>document.getElementById(id),tau=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const KEY='studio79-ghost-veil';
  let prefs={on:!reduced.matches,power:.22};
  try{prefs={...prefs,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{}
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}};

  // THE CODEX. One entry per apparition: what it is, and what calls it.
  const CODEX=[
    ['mourner','The Shroud','Gathers while the synth plays. Louder music draws it nearer, and each kick is a gust through the cloth.'],
    ['skull','Memento','A skull lit from inside the Shroud. Every Kick wakes it.'],
    ['reacher','The Reaching Ones','Called by low notes, below C3, and by any note held for four steps or longer.'],
    ['passion','Passionflower','Blooms for C, D♯, F♯ and A. Each pitch has its own place, and higher octaves float higher.'],
    ['lily','Ghost Lily','Blooms for C♯, E, G and A♯. Its opening speed follows the synth’s Attack.'],
    ['peony','Midnight Peony','Blooms for D, F, G♯ and B. It closes at the speed of the synth’s Release.'],
    ['moth','Luna Moth','Snare sets a cluster loose. High notes, from C5 up, send one at a time. They circle the television.'],
    ['dna','The Double Helix','Its 44 rungs are a live spectrum. Low frequencies light the bottom, high frequencies the top.'],
    ['life','Flower of Life','Opens behind the Shroud for chords in harmony: thirds, fourths, fifths and sixths.'],
    ['metatron','Metatron’s Cube','Takes its place when a chord holds tension: seconds, tritones or sevenths.'],
    ['filigree','Iron Filigree','Grown by the hats. Closed hats add a little, open hats unfurl it.'],
    ['astrolabe','The Astrolabe','Your clock. One turn for each pass of the pattern. Ride and Bell make it ring.'],
    ['nautilus','Nautilus','Spirals out of the left speaker for the toms.'],
    ['eye','The Watcher','Opens in the console glass for Clap and Rim click.'],
    ['bulb','Fractal Heart','A Mandelbulb that erupts on Crash.']
  ];

  /* ---------- library ---------- */
  const forms={};
  async function unpack(){
    const text=window.GHOST_FORMS,bin=atob(text),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    const raw=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const hl=raw[0]|raw[1]<<8|raw[2]<<16|raw[3]<<24;
    const meta=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+hl)));let o=4+hl;
    const wide=(n)=>{const a=new Int16Array(n);for(let i=0;i<n;i++)a[i]=raw[o+i]|raw[o+n+i]<<8;o+=2*n;return a;};
    for(const m of meta){
      const d=wide(m.f*m.n*3),P=new Int16Array(m.f*m.n*4),N=new Int8Array(m.f*m.n*4);
      for(let f=0;f<m.f;f++)for(let c=0;c<3;c++){
        let acc=0;const base=(f*3+c)*m.n;
        for(let i=0;i<m.n;i++){acc=(acc+d[base+i])<<16>>16;P[(f*m.n+i)*4+c]=f?acc+P[((f-1)*m.n+i)*4+c]:acc;}
      }
      const di=wide(m.t),I=new Uint16Array(m.t);let q=0;for(let i=0;i<m.t;i++){q=(q+di[i])&65535;I[i]=q;}
      const A=new Uint8Array(m.n*4);for(let c=0;c<4;c++){let v=0;for(let i=0;i<m.n;i++){v=(v+raw[o++])&255;A[i*4+c]=v;}}
      const acc=new Float32Array(m.n*3);
      for(let f=0;f<m.f;f++){
        acc.fill(0);const b=f*m.n*4;
        for(let i=0;i<m.t;i+=3){
          const x=I[i],y=I[i+1],z=I[i+2],a=b+x*4,g=b+y*4,h=b+z*4;
          const ux=P[g]-P[a],uy=P[g+1]-P[a+1],uz=P[g+2]-P[a+2],vx=P[h]-P[a],vy=P[h+1]-P[a+1],vz=P[h+2]-P[a+2];
          const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
          for(const k of [x,y,z]){acc[k*3]+=nx;acc[k*3+1]+=ny;acc[k*3+2]+=nz;}
        }
        for(let i=0;i<m.n;i++){const l=127/(Math.hypot(acc[i*3],acc[i*3+1],acc[i*3+2])||1);for(let c=0;c<3;c++)N[b+i*4+c]=acc[i*3+c]*l;}
      }
      forms[m.k]={...m,P,N,I,A};
      await new Promise(r=>setTimeout(r));                     // stay out of the sequencer's way
    }
  }

  /* ---------- shaders ---------- */
  const NOISE=`
  float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const VS=`#version 300 es
  precision highp float;precision highp int;
  layout(location=0) in vec4 p0;layout(location=1) in vec4 p1;layout(location=2) in vec4 n0;layout(location=3) in vec4 n1;layout(location=4) in vec4 aux;
  uniform mat4 uM,uV;uniform vec4 uC;uniform float uMix,uT,uOpen,uGust,uTwist,uVoxel,uSpin,uSeed;uniform int uKind;uniform vec3 uWob;uniform vec2 uGaze;
  uniform float uSpec[44];
  out vec3 vP,vN,vL;out vec4 vA;out float vS;
  ${NOISE}
  mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  void main(){
    vec3 p=mix(p0.xyz,p1.xyz,uMix)*uC.w+uC.xyz,n=normalize(mix(n0.xyz,n1.xyz,uMix)+1e-4);
    vA=aux;vS=0.;vL=p;
    if(uKind==1){                                              // cloth: sweep the hem into a spiral
      float h=max(0.,1.42-p.y);float q=h*h/(h+.35);
      float gust=uGust*sin(p.y*7.-uT*9.)*q*.10;
      float a=uTwist*q*1.15+sin(uT*.5+uSeed)*.18*h;
      p.xz*=mix(1.12,.74,smoothstep(.9,1.8,h));
      p.xz=r2(a)*p.xz;n.xz=r2(a)*n.xz;
      float b=q*2.1-uT*.55+uSeed;
      p.xz+=vec2(cos(b),sin(b)*.8)*q*q*.24*abs(uTwist)+gust;
      p.y-=q*q*.42;vS=h;
    }else if(uKind==2&&aux.w>.2){                              // wings on a hinge
      float a=uOpen*(aux.w>.8?1.:.86)+ (aux.w>.8?0.:.12);float s=sign(p.x),x=abs(p.x);
      float bend=a+x*.22*sin(uT*3.+uSeed);
      p=vec3(s*x*cos(bend),p.y,p.z*cos(bend)+x*sin(bend));n.xz=r2(s*bend)*n.xz;
    }else if(uKind==3){                                        // rungs are the spectrum
      int k=int(clamp((aux.w>.01?(aux.w-.02)/.96:aux.x)*43.+.5,0.,43.));float e=uSpec[k];vS=e;
      if(aux.w>.01){p.xz*=.86+.2*e;p.y+=e*.04*sin(uT*20.+float(k));}else p.xz*=1.+.2*e;
      p.xz=r2(uSpin)*p.xz;n.xz=r2(uSpin)*n.xz;
      p.x+=sin(p.y*.55+uT*.6+uSeed)*.35;p.z+=cos(p.y*.4+uT*.45)*.35;
    }else if(uKind==4){                                        // counter-turning rings, tumbling solids
      float a=uSpin*(aux.w<.2?.25:aux.w<.4?-.6:aux.w<.6?.8:aux.w<.8?-.45:.35);
      p.xy=r2(a)*p.xy;n.xy=r2(a)*n.xy;
      if(uOpen>0.&&aux.w>.3&&aux.w<.95){p.xz=r2(a*1.3)*p.xz;p.yz=r2(a*.9)*p.yz;}
    }else if(uKind==5){                                        // clockwork, every wheel on its own arbor
      vec2 c=vec2(0);float r=0.;
      if(aux.w>.95){float a=uSpin*.35;p.xz=r2(a)*p.xz;n.xz=r2(a)*n.xz;p.yz=r2(a*.6)*p.yz;}
      else{if(aux.w>.8){c=vec2(-.18,-.4);r=2.25;}else if(aux.w>.66){c=vec2(-.4,.38);r=3.6;}else if(aux.w>.56)r=1.;else if(aux.w>.4){c=vec2(.42,.3);r=2.77;}else if(aux.w>.2)r=-.25;
      p.xy=r2(-uSpin*r)*(p.xy-c)+c;n.xy=r2(-uSpin*r)*n.xy;}
    }else if(uKind==6){                                        // lids and gaze
      if(aux.w>.7)p.y*=mix(.07,1.,uOpen);
      else if(aux.w>.4){p.xy+=uGaze*(.35+p.z);if(aux.x>.15&&length(p.xy-uGaze*.9)<.15)p.xy=mix(p.xy,uGaze*.9,.0);}
      else p.xy=r2(uSpin*.1)*p.xy*mix(.8,1.,uOpen);
    }else if(uKind==7){p*=1.+uGust*.12*sin(length(p)*9.-uT*8.);}
    p+=uWob.x*.06*vec3(sin(p.y*6.+uWob.y),cos(p.x*5.+uWob.y),sin(p.x*4.+uWob.y));
    p+=n*uWob.z*(vn(p*14.+uT*3.)-.45)*.22;
    vec4 w=uM*vec4(p,1.);
    if(uVoxel>0.)w.xyz=mix(w.xyz,floor(w.xyz/uVoxel+.5)*uVoxel,.92);
    vP=w.xyz;vN=mat3(uM)*n;gl_Position=uV*w;
  }`;
  const FS=`#version 300 es
  precision highp float;precision highp int;
  in vec3 vP,vN,vL;in vec4 vA;in float vS;out vec4 o;
  uniform vec3 uEye,uHue;uniform float uT,uGrow,uGlow,uAlpha,uFade,uPulse,uBright,uSolid;uniform int uKind;uniform vec2 uRes;uniform vec4 uArt;uniform int uMask;
  ${NOISE}
  // Thin-film interference: the pearl on a moth wing or a soap bubble.
  vec3 film(float x){x=fract(x)*6.;float i=floor(x),f=smoothstep(0.,1.,x-i);
    const vec3 k[7]=vec3[7](vec3(1.,.36,.55),vec3(1.,.70,.36),vec3(.80,1.,.74),vec3(.26,.95,.93),vec3(.33,.55,1.),vec3(.74,.40,1.),vec3(1.,.36,.55));
    int j=int(i);return mix(k[j],k[j+1],f);}
  float rr(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
  void main(){
    if(vA.x>uGrow)discard;
    vec3 n=normalize(vN),v=normalize(uEye-vP);float nv=abs(dot(n,v));if(dot(n,v)<0.)n=-n;
    float wire=vA.y,fr=pow(1.-nv,2.4);
    vec3 pearl=film(uHue.x+uHue.y*(vA.z-.5)+nv*.62+vP.y*.05+uT*.018);
    vec3 pearl2=film(uHue.x+.14+nv*1.35-vP.x*.06);
    float key=pow(clamp(dot(n,normalize(vec3(-.55,.6,.6))),0.,1.),1.5),rim=pow(clamp(dot(n,normalize(vec3(.8,.15,-.35))),0.,1.),1.4);
    float spec=pow(clamp(dot(reflect(-v,n),normalize(vec3(-.4,.7,.7))),0.,1.),26.);
    vec3 c;float a=1.;
    if(uKind==1){
      float weave=.86+.14*sin(vL.x*420.)*sin(vL.y*420.);
      float lit=.12+.95*key*key+.34*rim+.95*fr;
      c=mix(vec3(.62,.78,1.)*(.35+key),pearl,.55+.3*fr)*lit*weave+pearl2*fr*.5+vec3(1.,.95,.9)*spec*.35;
      float low=smoothstep(.75,2.3,vS);
      float d=vn(vec3(vL.x*9.,vP.y*3.2+uT*.9,vL.z*9.))*.65+vn(vP*11.+vec3(0,uT*1.4,0))*.35;
      float cut=low*1.08+uFade*1.15-.1;
      if(d<cut)discard;
      c+=pearl2*smoothstep(.09,0.,d-cut)*1.5*step(.02,cut);
      c*=mix(1.,.55,low);
      c+=film(vL.y*.9+uHue.x+.3)*smoothstep(.965,1.,vA.x)*.8;           // embroidered hem
    }else{
      vec3 body=pearl*(.045+.34*key*key+.62*fr)+pearl2*spec*.55;
      vec3 line=mix(pearl2,vec3(1.,.93,.82),.16)*(.26+.62*key+.3*fr+.8*spec);
      c=mix(body,line,smoothstep(.3,.8,wire));
      if(uKind==2&&wire<.3){float sc=vn(vec3(vL.xy*95.,1.));c*=(.35+1.5*vA.z*vA.z)*(.6+.8*sc);c+=film(uHue.x+vA.z*.9+vL.x*.25)*(.05+.20*vA.z)*(.6+.8*sc);}
      if(uKind==3)c*=.42+1.9*vS;
      if(uKind==6&&vA.w>.4&&vA.w<.6&&wire>.3)c*=1.7;
      if(uKind==7){vec3 q=film(uHue.x+vA.x*.55+nv*.22),q2=film(uHue.x+.25+vA.x*.55);c=q*(.03+.75*key*key+.9*fr)*(.35+.9*vA.z)+q2*(1.1*spec+.4*rim);}
      if(uKind==8){float sock=smoothstep(-.1,.5,n.z);c=mix(vec3(.75,.9,1.),pearl,.45)*(.06+.75*key*sock+.75*fr+.5*spec);}
      float d=vn(vP*7.+vec3(0,-uT*.7,uT*.3))*.6+vn(vP*23.)*.4,cut=uFade*1.12-.06;
      if(d<cut)discard;
      c+=pearl2*smoothstep(.07,0.,d-cut)*step(.0,cut)*1.2;
    }
    c+=film(uHue.x+.4)*smoothstep(.07,0.,uGrow-vA.x)*step(uGrow,.995)*1.6;                      // the growing tip
    c+=pearl2*smoothstep(.06,0.,abs(vA.x-uPulse))*1.8;                                       // a spark running along it
    float beam=.80+.20*sin(gl_FragCoord.y/uRes.y*uRes.x*0.+gl_FragCoord.y*2.0944);
    float slow=.93+.07*sin(vP.y*7.-uT*3.);
    c*=beam*slow*uBright*(1.+uGlow);
    vec2 art=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uArt.zw+uArt.xy;
    if(uMask==1){                                              // stands outside, past the window glass
      float win=smoothstep(5.,-5.,rr(art,vec2(838.,180.),vec2(436.,226.),46.));
      float spk=max(smoothstep(4.,-4.,rr(art,vec2(440.,320.),vec2(114.,190.),8.)),smoothstep(4.,-4.,rr(art,vec2(1262.,320.),vec2(114.,190.),8.)));
      c*=win*(1.-spk);
    }else if(uMask==2)c*=smoothstep(6.,-4.,rr(art,vec2(770.,583.),vec2(181.,72.),18.));
    o=vec4(c*uAlpha,uSolid*min(1.,uAlpha*1.15));
  }`;
  // Dust and embers. Every mote's path is worked out from its number and the time.
  const MV=`#version 300 es
  precision highp float;precision highp int;uniform mat4 uV;uniform float uT,uHi,uLo,uPx,uBurst;uniform vec2 uSpan;out vec3 c;
  float h(float n){return fract(sin(n*91.345)*47453.5453);}
  void main(){float i=float(gl_VertexID);float a=h(i),b=h(i+.31),d=h(i+.67),e=h(i+.83);
    float t=uT*(.03+.05*d)+b;float y=fract(t);
    vec3 p=vec3((a-.5)*uSpan.x+sin(t*6.+a*20.)*.6+uLo*sin(y*12.+a*9.)*.5,(y-.5)*uSpan.y,(d-.5)*6.);
    p.xz+=vec2(cos(y*9.+e*6.3),sin(y*9.+e*6.3))*.45;
    float tw=pow(.5+.5*sin(uT*(2.+7.*e)+i),6.);
    float l=sin(y*3.1416)*(.12+.88*tw)*(.05+1.6*uHi*step(.45,e)+uLo*.6*step(e,.45)+uBurst*e);
    c=mix(vec3(.45,.9,1.),mix(vec3(1.,.5,.8),vec3(1.,.8,.45),step(.75,d)),step(.5,d))*l;gl_Position=uV*vec4(p,1.);gl_PointSize=uPx*(1.4+3.6*e*e*(1.+uBurst));}`;
  const MF=`#version 300 es
  precision highp float;precision highp int;in vec3 c;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(c*(exp(-r*5.)+.22*exp(-abs(q.x)*14.-abs(q.y)*3.)),0.);}`;
  const QV=`#version 300 es
  out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0,1);}`;
  const TRAIL=`#version 300 es
  precision highp float;precision highp int;in vec2 u;out vec4 o;uniform sampler2D a,b;uniform float uK,uT;uniform vec2 uD;
  void main(){vec2 s=vec2(sin(u.y*23.+uT*1.3)+sin(u.y*9.-uT),cos(u.x*19.-uT*.9)-1.5)*.00055;
    vec2 q=(u-vec2(.5,.45))*.9985+vec2(.5,.45)+s;
    vec3 p=texture(b,q).rgb*.6+.1*(texture(b,q+uD*vec2(1.5,0)).rgb+texture(b,q-uD*vec2(1.5,0)).rgb+texture(b,q+uD*vec2(0,1.5)).rgb+texture(b,q-uD*vec2(0,1.5)).rgb);
    p=vec3(p.r*.985+p.g*.015,p.g,p.b*.99+p.r*.02);
    vec3 n=texture(a,u).rgb;o=vec4(max(min(n,6.),max(p*uK-.0012,0.)),1.);}`;
  const DOWN=`#version 300 es
  precision highp float;precision highp int;in vec2 u;out vec4 o;uniform sampler2D a;uniform vec2 uD;uniform float uK;
  void main(){vec3 c=texture(a,u).rgb*4.;for(int i=0;i<4;i++){vec2 q=vec2(i<2?-1:1,(i&1)==0?-1:1);c+=texture(a,u+q*uD).rgb*2.;c+=texture(a,u+vec2(q.x,0)*uD*(i==0||i==2?2.:0.)+vec2(0,q.y)*uD*(i==1||i==3?2.:0.)).rgb;}
    c/=16.;o=vec4(max(c-uK,0.),1.);}`;
  const UP=`#version 300 es
  precision highp float;precision highp int;in vec2 u;out vec4 o;uniform sampler2D a;uniform vec2 uD;uniform float uK;
  void main(){vec3 c=texture(a,u).rgb*2.;for(int i=0;i<4;i++){vec2 q=vec2(i<2?-1:1,(i&1)==0?-1:1);c+=texture(a,u+q*uD).rgb;c+=texture(a,u+(i<2?vec2(q.y,0):vec2(0,q.y))*uD*1.6).rgb*.5;}
    o=vec4(c/8.*uK,1.);}`;
  const FINAL=`#version 300 es
  precision highp float;precision highp int;in vec2 u;out vec4 o;uniform sampler2D a,b,w,z;uniform float uT,uChrom,uGlitch,uLofi,uCrush,uPower;uniform vec2 uRes;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 q=u;float seed=floor(uT*14.);
    if(uGlitch>0.){float y=floor(u.y*(14.+20.*h(vec2(seed,3.))));float r=h(vec2(y,seed));if(r<uGlitch*.45)q.x+=(h(vec2(y,seed+7.))-.5)*.16*uGlitch;}
    if(uLofi>0.){float r=fract(u.y*.8+uT*.11);q.x+=uLofi*(.006*sin(u.y*60.+uT*7.)*smoothstep(.12,.0,abs(r-.5))+.0016*sin(u.y*210.+uT*30.));}
    if(uCrush>0.){vec2 g=vec2(uRes.x/uRes.y,1.)*mix(240.,54.,uCrush);q=mix(q,(floor(q*g)+.5)/g,step(.02,uCrush));}
    vec2 d=(q-vec2(.5,.45))*uChrom;
    vec3 s=vec3(texture(a,q+d).r,texture(a,q).g,texture(a,q-d).b);vec3 tr=max(texture(z,q).rgb-s*.8,0.);s+=tr*.34;
    vec3 g=vec3(texture(b,q+d*1.6).r,texture(b,q).g,texture(b,q-d*1.6).b);
    vec3 c=s*1.02+g*.26+texture(w,q).rgb*.26;
    c*=1.+(h(u*uRes+uT)-.5)*(.10+.4*uLofi);
    c=mix(c,vec3(dot(c,vec3(.4,.4,.2)))*vec3(1.15,.86,.58),uLofi*.55);
    if(uCrush>0.)c=mix(c,floor(c*7.+.5)/7.,uCrush*.7);
    float m=max(c.r,max(c.g,c.b))+1e-5;float t=1.-exp(-m*1.55*uPower);c=c/m*t;c=mix(c,vec3(t),smoothstep(.86,1.,t)*.25);c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.12);c=clamp(c,0.,1.);
    o=vec4(c,max(c.r,max(c.g,c.b))*.9);
    o.a=max(o.a,max(c.r,max(c.g,c.b)));
  }`;

  /* ---------- drawing machinery ---------- */
  let gl,canvas,progs={},targets=null,ready=false,failed=false,quality=1,half=false;
  function program(v,f){
    const p=gl.createProgram();
    for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(x));gl.attachShader(p,x);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));
    const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const name=gl.getActiveUniform(p,i).name.replace('[0]','');u[name]=gl.getUniformLocation(p,name);}
    return {p,u};
  }
  function initGL(){
    gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,powerPreference:'high-performance'});
    if(!gl)throw new Error('This browser has no WebGL 2');
    half=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');
    progs={form:program(VS,FS),mote:program(MV,MF),trail:program(QV,TRAIL),down:program(QV,DOWN),up:program(QV,UP),final:program(QV,FINAL)};
    progs.empty=gl.createVertexArray();
    for(const f of Object.values(forms)){
      const buf=(t,d)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b;};
      f.vao=gl.createVertexArray();gl.bindVertexArray(f.vao);
      f.aux=buf(gl.ARRAY_BUFFER,f.A);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.UNSIGNED_BYTE,true,0,0);
      f.nb=buf(gl.ARRAY_BUFFER,f.N);f.pb=buf(gl.ARRAY_BUFFER,f.P);f.ib=buf(gl.ELEMENT_ARRAY_BUFFER,f.I);
      for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);f.fa=-1;
      frames(f,0,0);
    }
    gl.bindVertexArray(null);targets=null;
  }
  function frames(f,a,b){                                      // point the card at two frames of the cloth or bloom
    if(f.fa===a&&f.fb===b)return;f.fa=a;f.fb=b;
    gl.bindBuffer(gl.ARRAY_BUFFER,f.pb);gl.vertexAttribPointer(0,4,gl.SHORT,false,0,a*f.n*8);gl.vertexAttribPointer(1,4,gl.SHORT,false,0,b*f.n*8);
    gl.bindBuffer(gl.ARRAY_BUFFER,f.nb);gl.vertexAttribPointer(2,4,gl.BYTE,true,0,a*f.n*4);gl.vertexAttribPointer(3,4,gl.BYTE,true,0,b*f.n*4);
  }
  function target(w,h,depth){
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,half?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,half?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);return {t,f,w,h};
  }
  function resize(){
    const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),k=Math.min(1,1920/(r.width*dpr))*quality;
    const w=Math.max(2,Math.round(r.width*dpr*k)),h=Math.max(2,Math.round(r.height*dpr*k));
    if(targets&&canvas.width===w&&canvas.height===h)return;
    if(targets){for(const t of [targets.flat,targets.a,targets.b,...targets.mips]){gl.deleteTexture(t.t);gl.deleteFramebuffer(t.f);}gl.deleteFramebuffer(targets.ms);targets.rb.forEach(b=>gl.deleteRenderbuffer(b));}
    canvas.width=w;canvas.height=h;
    const n=half?Math.min(4,gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)[0]||0):Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    const ms=gl.createFramebuffer(),rb=[gl.createRenderbuffer(),gl.createRenderbuffer()];gl.bindFramebuffer(gl.FRAMEBUFFER,ms);
    [[half?gl.RGBA16F:gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]].forEach(([fmt,at],i)=>{gl.bindRenderbuffer(gl.RENDERBUFFER,rb[i]);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,fmt,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,rb[i]);});
    const mips=[];let mw=w,mh=h;for(let i=0;i<6;i++){mw=Math.max(2,mw>>1);mh=Math.max(2,mh>>1);mips.push(target(mw,mh));}
    targets={ms,rb,flat:target(w,h),a:target(w,h),b:target(w,h),mips,w,h};
  }
  function pass(prog,dst,tex,set){
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null);gl.viewport(0,0,dst?dst.w:canvas.width,dst?dst.h:canvas.height);
    gl.useProgram(prog.p);gl.bindVertexArray(progs.empty);
    Object.entries(tex).forEach(([k,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.t);gl.uniform1i(prog.u[k],i);});
    set(prog.u);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  const M4={
    persp(fov,asp,n,f){const t=1/Math.tan(fov/2),m=new Float32Array(16);m[0]=t/asp;m[5]=t;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m;},
    mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
    pose([x,y,z],[rx,ry,rz],s){                                // turn about y, then x, then z
      const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
      const R=[e*c-f*b*d,f*c+e*b*d,-a*d, -f*a,e*a,b, e*d+f*b*c,f*d-e*b*c,a*c].map(v=>v*s);
      return new Float32Array([R[0],R[1],R[2],0,R[3],R[4],R[5],0,R[6],R[7],R[8],0,x,y,z,1]);
    }
  };

  /* ---------- the stage: places in the artwork, in its own pixels ---------- */
  const portrait=matchMedia(document.querySelector('.photo source')?.media||'(max-aspect-ratio:1/2)');
  const WIDE={w:1672,h:941,shroud:[858,250],scale:2.15,halo:[862,208,2.0],lamp:[702,401],reels:[214,340],left:[460,306],right:[1234,313],desk:[250,1470,560],crt:[690,583,.58],dna:[[560,262],[1160,262]],dnaS:.34,fil:[838,452,2.35],bulb:[862,250,1.9]};
  const TALL={w:1122,h:1402,shroud:[561,560],scale:2.5,halo:[561,480,2.2],lamp:[418,997],reels:[190,880],left:[330,760],right:[800,760],desk:[150,980,1000],crt:[457,1134,.5],dna:[[300,640],[830,640]],dnaS:.42,fil:[561,960,2.1],bulb:[561,560,2.1]};
  let S=portrait.matches?TALL:WIDE;portrait.addEventListener('change',()=>{S=portrait.matches?TALL:WIDE;});
  const at=(x,y,z=0)=>[(x-S.w/2)/100,(S.h/2-y)/100,z];

  /* ---------- listening ---------- */
  let studio=null,clock=0,last=0,queue=[],recent=[];
  const now=()=>studio?.ctx?.currentTime??0;
  const push=e=>{if(prefs.on&&ready&&!document.hidden&&queue.length<900)queue.push(e);};
  const E={music:0,low:0,mid:0,high:0,kick:0,snare:0,hat:0,wind:0};
  const spec=new Float32Array(44);let bins=null,fxCache={},fxTime=-1;
  const slot=()=>({open:0,hold:0,glow:0,vel:0,hue:0,y:0,seed:Math.random()*9,sway:0});
  const flowers=Array.from({length:12},slot);
  const reach=[-1,1].map(side=>({side,on:0,until:0,x:0,tx:0,seed:side*2}));
  const moths=[],echoes=[];
  const being={skull:0,life:0,metatron:0,filigree:0,filSpark:9,astro:0,ring:0,nautilus:0,nSpin:0,eye:0,bulb:0,bulbAge:9,chordN:3,spin:0};
  function moth(from,v=1,hue=Math.random()){
    if(moths.length>=7)moths.shift();
    const a=Math.random()*tau;
    moths.push({age:0,life:5.5+Math.random()*4,from,hue,v,a,r:1.0+Math.random()*2.9,w:(.35+Math.random()*.5)*(Math.random()<.5?-1:1),s:.2+.13*Math.random()+.08*v,ph:Math.random()*9,home:Math.random()<.45,tilt:Math.random()-.5,p:null});
  }
  function sound(e){
    if(e.t==='note'){
      const pc=e.midi%12,oct=Math.floor(e.midi/12)-1,f=flowers[pc],v=e.v/100;
      f.hold=Math.max(f.hold,clock+Math.max(.22,e.gate));f.vel=Math.max(.45,v);f.glow=Math.max(f.glow,.75*v);f.y=mix(f.y,oct-3,f.open<.05?1:.5);f.hue=pc/12;
      if(oct<3||e.steps>=3.9){const r=reach[pc%2];r.until=clock+Math.max(1.6,e.gate+.8);r.tx=(pc-5.5)/5.5;}
      if(oct>=5)moth('desk',v,pc/12);
      recent=recent.filter(n=>e.time-n.time<.03);recent.push(e);
      const pcs=[...new Set(recent.map(n=>n.midi%12))];
      if(pcs.length>=3){
        let tense=false;for(const a of pcs)for(const b of pcs){const d=Math.abs(a-b);if([1,2,6,10,11].includes(d))tense=true;}
        being[tense?'metatron':'life']=1;being[tense?'life':'metatron']*=.35;being.chordN=pcs.length;
      }
      const s=studio.settings;
      if(!e.echo&&s.delay>.02){let g=s.delay*1.6,dt=60/studio.bpm*.75;for(let k=1;k<4&&g>.05;k++,g*=.42)echo(pc,oct,g,dt*k,k);}
      for(const t of fxCache.tape||[]){let g=t.mix;for(let k=1;k<5&&g>.06;k++,g*=t.feedback)echo(pc,oct,g,t.time/1000*k,k);}
    }else{
      const v=e.v/127,r=e.r;
      if(r===0){E.kick=Math.max(E.kick,v);E.wind=Math.min(1.6,E.wind+v*.9);being.skull=Math.max(being.skull,.35+.65*v);}
      else if(r===1){E.snare=v;for(let i=0;i<1+Math.round(v*1.4);i++)moth(i%2?'desk':'crt',v);}
      else if(r<=4){being.filigree=Math.min(1.25,being.filigree+[.10,.16,.34][r-2]*(.5+v));if(being.filSpark>.35)being.filSpark=-.05;E.hat=v;}
      else if(r===5){being.bulb=v;being.bulbAge=0;}
      else if(r<=7){being.ring=1.2*v;being.astro=1;}
      else if(r<=10){being.nautilus=Math.max(being.nautilus,.5+.5*v);being.nSpin+=1.2+(r-8)*.5;}
      else being.eye=Math.max(being.eye,.6+.6*v);
    }
  }
  function echo(pc,oct,g,delay,k){if(echoes.length<26)echoes.push({pc,oct,g:clamp(g),born:clock+delay,k,side:(k%2?1:-1)*(1+k*.35)});}
  function readEffects(t){
    if(t-fxTime<.2)return;fxTime=t;fxCache={};
    const lab=studio.lab?.state,L=studio.model;if(!lab||lab.bypass)return;
    for(const m of lab.modules){
      let live=false;try{live=(L.reaches(lab.connections,'source',m.id)||L.reaches(lab.connections,'drums',m.id))&&L.route(lab.connections,m.id);}catch{}
      if(live)(fxCache[m.type]||=[]).push(m.params);
    }
  }
  const amount=(type,fn)=>Math.max(0,...(fxCache[type]||[]).map(fn));
  function listen(dt){
    const m=studio?.meters;let level=0;
    if(studio?.ctx&&m?.length){
      const an=m[0].a;bins||=new Float32Array(an.frequencyBinCount);an.getFloatFrequencyData(bins);
      const hz=studio.ctx.sampleRate/an.fftSize;level=Math.max(m[0].pos,m[1].pos);
      let lo=0,mi=0,hi=0;
      for(let i=0;i<44;i++){                                    // 44 log-spaced bands, 45 Hz to 11 kHz
        const f=45*Math.pow(245,i/43),b=f/hz,k=Math.floor(b),x=b-k,db=(bins[k]??-120)*(1-x)+(bins[k+1]??-120)*x;
        const v=clamp((db+82+i*.42)/58),e=v*v;spec[i]+=(e-spec[i])*(e>spec[i]?1-Math.exp(-dt*34):1-Math.exp(-dt*7));
        if(i<14)lo=Math.max(lo,spec[i]);else if(i<29)mi=Math.max(mi,spec[i]);else hi=Math.max(hi,spec[i]);
      }
      E.low=lo;E.mid=mi;E.high=hi;readEffects(studio.ctx.currentTime);
    }else for(let i=0;i<44;i++)spec[i]*=Math.exp(-dt*5);
    const goal=level>.03?clamp(.35+level*.9):0;
    E.music+=(goal-E.music)*(1-Math.exp(-dt*(goal>E.music?1.5:.55)));
  }
  function step(dt){
    clock+=dt;const t=now()-(studio?.ctx?.outputLatency||0);
    for(let i=0;i<queue.length;){const e=queue[i];if(e.time<=t){queue.splice(i,1);if(t-e.time<.4)sound(e);}else i++;}
    listen(dt);
    const st=studio?.settings||{attack:.02,release:.4},fall=(k,r)=>Math.exp(-dt*r)*k;
    E.kick=fall(E.kick,6);E.snare=fall(E.snare,7);E.hat=fall(E.hat,9);E.wind=fall(E.wind,1.7);
    for(const f of flowers){
      const on=clock<f.hold,rise=2.6/(.16+st.attack*1.4),close=1.5/(.75+st.release);
      f.open+=((on?1:0)-f.open)*(1-Math.exp(-dt*(on?rise:close*.75)));f.glow=fall(f.glow,2.6);
    }
    for(const r of reach){r.on+=((clock<r.until?1:0)-r.on)*(1-Math.exp(-dt*(clock<r.until?1.9:.7)));r.x+=(r.tx-r.x)*(1-Math.exp(-dt*.9));}
    being.skull=fall(being.skull,2.4);being.life=fall(being.life,.5);being.metatron=fall(being.metatron,.5);
    being.filigree=Math.max(being.filigree*Math.exp(-dt*.16)-dt*.012,0);being.filSpark+=dt*1.5;
    being.ring=fall(being.ring,1.6);being.astro+=((studio?.playing?Math.min(1,E.music*1.4):0)-being.astro)*(1-Math.exp(-dt*.8));
    being.nautilus=fall(being.nautilus,.75);being.eye=fall(being.eye,.85);being.bulbAge+=dt;
    being.spin+=dt*(.16+.5*E.mid+1.1*E.kick);
    for(let i=moths.length;i--;){moths[i].age+=dt;if(moths[i].age>moths[i].life)moths.splice(i,1);}
    for(let i=echoes.length;i--;)if(clock-echoes[i].born>1.7)echoes.splice(i,1);
  }

  /* ---------- drawing the apparitions ---------- */
  let U,lfo=[0,0,0],voxel=0,tremolo=1,hueShift=0;
  const DEF={hue:.55,span:.5,glow:0,alpha:1,fade:0,grow:1,pulse:9,bright:1,kind:0,open:0,gust:0,twist:0,spin:0,seed:0,mask:0,solid:false,block:.86,near:0,back:0,frame:0,gaze:[0,0],wob:1};
  function draw(name,pos,rot,scale,o){
    o={...DEF,...o};const f=forms[name];if(!f||o.alpha<.012||scale<.002)return;
    const x=clamp(o.frame,0,1)*(f.f-1),a=Math.min(f.f-1,Math.floor(x)),b=Math.min(f.f-1,a+1);
    gl.bindVertexArray(f.vao);frames(f,a,b);
    gl.uniformMatrix4fv(U.uM,false,M4.pose(pos,rot,scale));gl.uniform4f(U.uC,...f.c,f.s);
    gl.uniform1f(U.uMix,x-a);gl.uniform1i(U.uKind,o.kind);gl.uniform1f(U.uOpen,o.open);gl.uniform1f(U.uGust,o.gust);gl.uniform1f(U.uTwist,o.twist);
    gl.uniform1f(U.uSpin,o.spin);gl.uniform1f(U.uSeed,o.seed);gl.uniform2f(U.uGaze,...o.gaze);gl.uniform1f(U.uVoxel,voxel);
    gl.uniform3f(U.uWob,lfo[0]*o.wob/Math.max(.4,Math.sqrt(scale)),lfo[1],lfo[2]);
    gl.uniform3f(U.uHue,o.hue+hueShift,o.span,0);gl.uniform1f(U.uGlow,o.glow);gl.uniform1f(U.uFade,o.fade);gl.uniform1f(U.uGrow,o.grow);gl.uniform1f(U.uPulse,o.pulse);gl.uniform1f(U.uBright,o.bright*tremolo);gl.uniform1i(U.uMask,portrait.matches?0:o.mask);const slip=o.mask&&window.SolidStudio?.slip(o.mask);if(slip)gl.uniform4f(U.uArt,slip[0],slip[1],S.w/targets.w,S.h/targets.h);
    const go=()=>gl.drawElements(gl.TRIANGLES,f.t,gl.UNSIGNED_SHORT,0),block=v=>gl.uniform1f(U.uSolid,v);block(0);
    if(o.solid){                                               // nearest surface in full, everything behind it faint
      gl.uniform1f(U.uAlpha,o.alpha*.10);go();block(o.block);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.depthFunc(gl.LESS);go();
      gl.colorMask(true,true,true,true);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);gl.uniform1f(U.uAlpha,o.alpha);go();gl.disable(gl.DEPTH_TEST);
    }else if(o.near){                                          // solid to itself and its neighbours
      if(o.back){gl.uniform1f(U.uAlpha,o.alpha*o.back);go();}block(o.block);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);if(o.near===2)gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.depthFunc(gl.LESS);go();
      gl.colorMask(true,true,true,true);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);gl.uniform1f(U.uAlpha,o.alpha);go();gl.disable(gl.DEPTH_TEST);
    }else{gl.uniform1f(U.uAlpha,o.alpha);go();}
  }
  const loop=(x)=>{x=((x%2)+2)%2;return x<1?x:2-x;};
  const FL=['passion','lily','peony'];
  function flowerPlace(pc,oct){
    const k=(pc*5)%12;                                         // spread neighbours apart, by fifths
    const u=(k+.5)/12,[x0,x1,y]=S.desk;const mid=Math.abs(u-.5)*2;
    return at(mix(x0,x1,u),y+(1-mid)*34+Math.sin(k*2.4)*30-oct*66,1.2+Math.cos(k*3.1)*.7);
  }
  function flower(pc,oct,open,glow,alpha,o={}){
    const kind=FL[pc%3],p=flowerPlace(pc,oct),s=kind==='lily'?.62:.6,t=clock;
    const side=p[0]/8;
    draw(kind,[p[0]+(o.dx||0),p[1]+(o.dy||0)+Math.sin(t*.8+pc)*.06-(1-open)*.35,p[2]+(o.dz||0)],[.72+.14*Math.sin(t*.5+pc),Math.sin(t*.35+pc*2)*.5-side*.5,-side*.45+.12*Math.sin(t*.7+pc)],s*(.45+.55*ease(open))*(1+.12*glow)*(o.s||1),
      {frame:ease(clamp(open*1.02)),hue:pc/12+.08,span:.42,glow:glow*1.5,alpha,fade:clamp(1-open*2.4),bright:1.1,near:1,back:kind==='lily'&&quality>.6?.3:0,...o.u});
  }
  function scene(preview){
    const t=clock,m=E.music,quiet=preview?.16:1;
    const st=studio?.settings||{},step=studio?.playing?Math.max(0,studio.step):0;
    // Sweep and Vibrato bend every form in time with the synth's own LFO.
    lfo=[(st.vibrato||0)/60+(st.sweep||0)/16,(clock*(st.lfoRate||0)%1000)*tau,amount('drive',p=>p.mix*(p.drive/20)*1.1)];
    tremolo=1-(st.tremolo||0)*.45*(.5+.5*Math.sin(lfo[1]));
    hueShift=((st.cutoff??.73)-.73)*-.35;
    voxel=amount('crusher',p=>p.mix*(17-p.bits)/15)*.16;
    // Far away: chords open sacred geometry around the moon.
    const halo=at(S.halo[0],S.halo[1],-3.2),hs=S.halo[2]*1.22;
    for(const k of ['life','metatron']){const e=being[k];if(e>.02)draw(k,halo,[.12*Math.sin(t*.3),.16*Math.sin(t*.23),0],hs*(.8+.2*ease(clamp(e*1.6))+.05*E.kick),{kind:4,open:k==='metatron'?1:0,spin:being.spin,grow:clamp(e*2.6),hue:k==='life'?.13:.62,span:.55,alpha:clamp(e*1.5)*.4*quiet,glow:e*.3,mask:1,pulse:(t*.4)%1.4});}
    if(being.bulbAge<4.2){const a=being.bulbAge,k=1-Math.exp(-a*3.4);draw('bulb',at(S.bulb[0],S.bulb[1],-1.6),[t*.5,t*.37,a*.2],S.bulb[2]*k*(1+.05*a),{kind:7,gust:Math.exp(-a*1.2),hue:.9+a*.12,span:.8,alpha:.85*being.bulb*quiet,fade:clamp((a-1.1)/3),glow:Math.exp(-a*2.5)*1.3,solid:true});}
    if(being.filigree>.01){const g=clamp(being.filigree);draw('filigree',at(S.fil[0],S.fil[1],-.9),[-.12,.05*Math.sin(t*.4),0],S.fil[2],{grow:g*1.01,hue:.09,span:.38,alpha:(.13+.2*E.hat)*quiet,glow:E.hat*.4,pulse:being.filSpark*g,bright:.8});}
    if(being.astro>.02)draw('astrolabe',at(S.right[0],S.right[1],.6),[-.16,-.34+.08*Math.sin(t*.4),0],1.02*(.7+.3*being.astro)*(1+.08*being.ring),{kind:5,spin:(studio?.playing?turn:turn)*tau,hue:.1,span:.42,alpha:being.astro*.55*quiet,glow:being.ring*1.5,grow:clamp(being.astro*1.5),pulse:being.ring>.05?1.2-being.ring:9});
    if(being.nautilus>.03)draw('nautilus',at(S.left[0],S.left[1],1+being.nautilus),[.25,.45+.2*Math.sin(t*.6),-t*.25-being.nSpin*.4],1.75*(.5+.5*being.nautilus),{hue:.02,span:.5,alpha:clamp(being.nautilus*1.4)*.8*quiet,glow:being.nautilus*.5,fade:clamp(.4-being.nautilus)*2.2,solid:true});
    S.dna.forEach(([x,y],i)=>{const a=clamp(m*1.35);if(a>.02)draw('dna',at(x,y,-.4),[0,0,(i?-1:1)*.1],S.dnaS*(.94+.06*a),{kind:3,spin:(i?-1:1)*(t*.55+being.spin*.8),hue:i?.86:.5,span:.62,alpha:a*.95*quiet,grow:clamp(a*1.7),seed:i*3,fade:clamp(.5-a)*1.2,bright:.9,near:2,back:.35});});
    // The Shroud itself.
    const pres=clamp(m*1.18);
    if(pres>.02){
      const p=at(S.shroud[0],S.shroud[1],-.2+pres*.8),sway=Math.sin(t*.42)*.22,s=S.scale*(.9+.12*pres+.02*E.kick);
      const rot=[.04*Math.sin(t*.6),sway*1.2+.25*Math.sin(t*.17),.05*Math.sin(t*.5)];
      const base=[p[0]+Math.sin(t*.31)*.18,p[1]-1.62*s+Math.sin(t*.55)*.07,p[2]];
      draw('mourner',base,rot,s,{kind:1,frame:loop(t*(.10+.05*E.low)),twist:.75+.35*Math.sin(t*.21)+E.wind*.35,gust:E.wind,hue:.56+.05*Math.sin(t*.2),span:.35,alpha:clamp(pres*1.25)*.86*quiet,fade:clamp(1-pres*1.7),glow:E.low*.3+E.kick*.35,solid:true});
      const sk=Math.max(being.skull,.24*pres);if(sk>.03){const y=1.7*s,c=Math.cos(rot[1]),d=Math.sin(rot[1]),z=.04*s;draw('skull',[base[0]+d*z-rot[2]*y,base[1]+y,base[2]+c*z],[rot[0]+.3,rot[1],rot[2]],s*.186,{kind:8,hue:.52,span:.3,alpha:clamp(sk*1.35)*quiet,glow:being.skull*.9,solid:true,block:.97});}
    }
    for(const r of reach)if(r.on>.02){
      const s=S.scale*.82,p=at(S.shroud[0]+r.side*(S===WIDE?400:270)+r.x*70,S.shroud[1]+(S===WIDE?95:140),1.6+r.on*.6);
      draw('reacher',[p[0],p[1]-1.62*s+Math.sin(t*.7+r.seed)*.1-(1-r.on)*.6,p[2]],[.1,-r.side*(.55+.15*Math.sin(t*.4)),r.side*.1],s,{kind:1,frame:loop(t*.13+r.seed),twist:r.side*(.9+.3*Math.sin(t*.3)),gust:E.wind*.7,hue:r.side<0?.84:.4,span:.4,alpha:r.on*.8*quiet,fade:clamp(1-r.on*1.25),glow:E.low*.35,seed:r.seed,solid:true});
    }
    gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.depthMask(false);
    flowers.forEach((f,pc)=>{if(f.open>.03)flower(pc,f.y,f.open,f.glow,clamp(f.open*1.6)*(.5+.5*f.vel)*.8*quiet);});
    for(const e of echoes){const a=clock-e.born;if(a<0)continue;const k=Math.sin(clamp(a/1.7)*Math.PI);flower(e.pc,e.oct-3,.55+.45*k,.3,e.g*k*.85*quiet,{dx:e.side*(.45+a*.3),dy:.35*e.k+a*.55,dz:-e.k*.7,s:.8-.09*e.k,u:{hue:e.pc/12+.08+.11*e.k}});}
    if(being.eye>.04){const o=ease(clamp(being.eye*1.8-.1));draw('eye',at(S.crt[0],S.crt[1],.1),[0,0,0],S.crt[2],{kind:6,open:o*(Math.sin(t*1.7)>.985?.1:1),spin:t,gaze:[.13*Math.sin(t*.9),.05*Math.sin(t*1.3)],hue:.46,span:.6,alpha:clamp(being.eye*2)*.85*quiet,glow:being.eye*.5,mask:2});}
    for(const q of moths)flyMoth(q,quiet);
    if(preview)summon(preview,t);
  }
  function flyMoth(q,quiet){
    const a=q.age/q.life,go=1-Math.exp(-q.age*1.5),A=q.a+q.age*q.w*2.2;
    const src=q.from==='crt'?at(S.crt[0],S.crt[1]-60,.6):at(S.shroud[0]+Math.sin(q.ph)*330,S.desk[2]-10,1.2);
    const spread=q.home?1:1.35;const c=q.home?at(S.lamp[0],S.lamp[1]-70,.8):at(S.shroud[0],S.shroud[1]+20,.6),r=q.home?q.r*.62:2.6+q.r*1.1;
    const p=[mix(src[0],c[0]+Math.cos(A)*r+Math.sin(q.age*2.3+q.ph)*.3,go),mix(src[1],c[1]+Math.sin(A*1.3+q.ph)*r*.55+Math.sin(q.age*5+q.ph)*.09,go),mix(src[2],c[2]+Math.sin(A)*1.6,go)];
    const vx=q.p?p[0]-q.p[0]:0;q.p=p;q.lean=mix(q.lean||0,clamp(vx*9,-1,1),.12);
    draw('mothlet',p,[-.35+.3*Math.sin(q.age+q.ph),.55*Math.sin(A)+q.tilt*.6,-q.lean*.75+q.tilt*.5],q.s*1.45,{kind:2,open:.18+.72*Math.sin(q.age*(9+3*q.v)+q.ph),hue:q.hue,span:.75,alpha:Math.sin(clamp(a)*Math.PI)**.45*.9*quiet,fade:clamp((a-.72)/.28),glow:.35*q.v*Math.exp(-q.age*2)+E.high*.4,bright:1.3,near:1,seed:q.ph});
  }
  let turn=0;
  function summon(k,t){                                         // one apparition alone, for the Codex
    const c=at(S.shroud[0],S.shroud[1]+45,1.5),a=ease(clamp((performance.now()-shownAt)/900)),o={alpha:a,glow:.15,fade:(1-a)*.9,span:.5};
    const s=S===WIDE?1:1.1;
    if(k==='mourner'||k==='reacher'){const z=2.25*s;draw(k,[c[0],c[1]-1.25*z,c[2]],[0,.6*Math.sin(t*.5),0],z,{...o,kind:1,frame:loop(t*.12),twist:.8,gust:.3+.3*Math.sin(t),hue:k==='mourner'?.56:.84,span:.38,solid:true});}
    else if(k==='skull')draw(k,c,[.12,.8*Math.sin(t*.5),0],1.55*s,{...o,kind:8,hue:.52,span:.3,solid:true});
    else if(FL.includes(k))draw(k,[c[0],c[1]-(k==='lily'?1:.3),c[2]],[.85+.2*Math.sin(t*.4),t*.3,0],1.7*s,{...o,frame:ease(.5-.5*Math.cos(Math.min(t-shownClock,99)*.9)),hue:{passion:.62,lily:.92,peony:.06}[k],span:.42,bright:1.15,near:2,back:k==='lily'?.3:.05});
    else if(k==='moth')draw(k,[c[0],c[1]+.45,c[2]],[-.25,.55*Math.sin(t*.5),.1*Math.sin(t)],1.35*s,{...o,kind:2,open:.3+.4*Math.sin(t*2.6),hue:.4,span:.8,bright:1.25,near:2,back:.2});
    else if(k==='dna')draw(k,c,[0,0,.42],.42*s,{...o,kind:3,spin:t*.6,hue:.55,span:.65,grow:a,bright:.95,near:2,back:.35});
    else if(k==='life'||k==='metatron')draw(k,c,[.3*Math.sin(t*.4),.45*Math.sin(t*.31),0],1.75*s,{...o,kind:4,open:k==='metatron'?1:0,spin:t*.4,hue:k==='life'?.13:.62,grow:a,pulse:(t*.35)%1.4});
    else if(k==='filigree')draw(k,[c[0],c[1]-.8,c[2]-1],[0,.3*Math.sin(t*.4),0],2*s,{...o,hue:.09,span:.4,grow:clamp((t-shownClock)*.45),pulse:(t*.4)%1.5});
    else if(k==='astrolabe')draw(k,c,[-.25,.5*Math.sin(t*.35),0],1.75*s,{...o,kind:5,spin:t*.5,hue:.1,span:.45,grow:a});
    else if(k==='nautilus')draw(k,[c[0]+.3,c[1],c[2]],[.3,.6*Math.sin(t*.5),-t*.15],2.6*s,{...o,hue:.02,solid:true});
    else if(k==='eye')draw(k,c,[0,.2*Math.sin(t*.5),0],1.25*s,{...o,kind:6,open:a*(Math.sin(t*1.3)>.97?.1:1),spin:t,gaze:[.15*Math.sin(t*.8),.06*Math.sin(t)],hue:.46,span:.6});
    else if(k==='bulb')draw(k,c,[t*.3,t*.22,0],1.75*s,{...o,kind:7,gust:.25,hue:.9+t*.02,span:.8,solid:true});
  }

  function render(){
    resize();const {w,h}=targets,r=canvas.getBoundingClientRect(),art=canvas.parentNode.getBoundingClientRect();
    // One world unit is 100 pixels of the original artwork, so forms stay pinned to the room.
    const aw=S.w/100,ah=S.h/100,D=15,flat=M4.mul(M4.persp(2*Math.atan(ah/2/D),aw/ah,1,60),new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,-D,1])),lean=window.SolidStudio?.lean,V=lean?M4.mul(flat,lean):flat;
    gl.bindFramebuffer(gl.FRAMEBUFFER,targets.ms);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(progs.form.p);U=progs.form.u;gl.uniformMatrix4fv(U.uV,false,V);gl.uniform3f(U.uEye,0,0,D);gl.uniform1f(U.uT,clock);gl.uniform2f(U.uRes,w,h);gl.uniform4f(U.uArt,0,0,S.w/w,S.h/h);gl.uniform1fv(U.uSpec,open?spec.map((v,i)=>Math.max(v,.35+.35*Math.sin(clock*2+i*.5))):spec);
    scene(open?CODEX[page][0]:null);
    gl.useProgram(progs.mote.p);gl.bindVertexArray(progs.empty);const mu=progs.mote.u;gl.uniformMatrix4fv(mu.uV,false,V);gl.uniform1f(mu.uT,clock);gl.uniform1f(mu.uHi,E.high*.9+E.hat*.4);gl.uniform1f(mu.uLo,E.low*.5*E.music);gl.uniform1f(mu.uBurst,E.snare*.6);gl.uniform1f(mu.uPx,h/720);gl.uniform2f(mu.uSpan,aw*1.05,ah*1.1);
    if(E.music>.01||open)gl.drawArrays(gl.POINTS,0,900);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,targets.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,targets.flat.f);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    // Space (reverb) sets how long light hangs in the air.
    const rev=studio?.settings?.reverb||0,k=Math.exp(-frameTime/(.07+rev*.8));
    pass(progs.trail,targets.b,{a:targets.flat,b:targets.a},u=>{gl.uniform1f(u.uK,k);gl.uniform1f(u.uT,clock);gl.uniform2f(u.uD,1/w,1/h);});
    [targets.a,targets.b]=[targets.b,targets.a];
    let src=targets.flat;for(const m of targets.mips){const s=src;pass(progs.down,m,{a:s},u=>{gl.uniform2f(u.uD,1/s.w,1/s.h);gl.uniform1f(u.uK,s===targets.flat?.25:0);});src=m;}
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    for(let i=targets.mips.length-1;i>0;i--){const s=targets.mips[i];pass(progs.up,targets.mips[i-1],{a:s},u=>{gl.uniform2f(u.uD,1/s.w,1/s.h);gl.uniform1f(u.uK,.72);});}
    gl.disable(gl.BLEND);
    const calm=reduced.matches?0:1;
    pass(progs.final,null,{a:targets.flat,z:targets.a,b:targets.mips[0],w:targets.mips[4]},u=>{
      gl.uniform1f(u.uT,clock);gl.uniform2f(u.uRes,w,h);gl.uniform1f(u.uChrom,.0018+.0045*E.kick*calm);
      const g=amount('glitch',p=>p.mix*p.chance);gl.uniform1f(u.uGlitch,calm*g*(Math.sin(clock*3.1)*Math.sin(clock*7.7)>.25?1:.12)*(E.music>.05?1:0));
      gl.uniform1f(u.uLofi,amount('lofi',p=>p.mix*(.35+.35*p.wear+.3*p.wow)));gl.uniform1f(u.uCrush,amount('crusher',p=>p.mix*(17-p.bits)/15)*.9);gl.uniform1f(u.uPower,.45+prefs.power*.95);});
  }

  /* ---------- running ---------- */
  let frameTime=.016,slow=0,quick=0,idle=true,open=false,page=0,shownAt=0,shownClock=0;
  const visible=()=>document.body.dataset.view==='home'&&!document.hidden;
  function tick(ms){
    requestAnimationFrame(tick);
    const dt=Math.min(.1,(ms-last)/1000);if(dt<.0105)return;last=ms;                       // at most ~90 frames a second
    if(!ready||failed||api.held)return;
    if(!prefs.on){if(!idle){idle=true;canvas.style.opacity=0;queue=[];}return;}
    const p=studio;if(p?.playing&&p.step>=0){const goal=p.step/p.passSteps;let d=goal-(turn%1);d-=Math.round(d);turn+=d*(1-Math.exp(-dt*9));}
    step(dt);
    if(!visible())return;
    const busy=open||E.music>.004||moths.length||echoes.length||flowers.some(f=>f.open>.015)||being.bulbAge<4.2||being.filigree>.01||being.eye>.04;
    if(!busy){quietFor+=dt;if(quietFor>2.5){if(!idle){idle=true;canvas.style.opacity=0;}return;}}else{quietFor=0;}
    if(idle){idle=false;canvas.style.opacity=1;}
    frameTime=mix(frameTime,dt,.1);
    try{render();}catch(e){failed=true;canvas.remove();console.warn('Ghost Veil stopped:',e);return;}
    // Protect the music: if this computer is struggling, draw fewer pixels.
    if(!api.fixed){if(dt>.028)slow++;else slow=Math.max(0,slow-.5);if(slow>40&&quality>.4){quality*=.82;slow=0;}}
  }
  let quietFor=0;

  /* ---------- the Codex plate ---------- */
  const ICON={left:'m14 5-7 7 7 7',right:'m10 5 7 7-7 7',close:'M6 6l12 12M18 6 6 18'};
  const svg=n=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[n]}"/></svg>`;
  function mountUI(){
    const scene=$('scene'),photo=$('wideGear').parentNode;
    canvas=document.createElement('canvas');canvas.id='ghostVeil';canvas.setAttribute('aria-hidden','true');photo.append(canvas);
    const key=document.createElement('button');key.type='button';key.id='veilKey';key.title='Holograms';key.setAttribute('aria-label','Holograms');
    key.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M15.5 3.6a8.9 8.9 0 1 0 5 12.3A7.6 7.6 0 0 1 15.5 3.6Z"/></svg>';key.setAttribute('aria-expanded','false');key.setAttribute('aria-controls','veilPlate');
    const plate=document.createElement('section');plate.id='veilPlate';plate.hidden=true;plate.setAttribute('aria-label','Holograms');
    plate.innerHTML=`<button type="button" id="veilPrev" aria-label="Previous apparition">${svg('left')}</button>
      <div class="veilText" aria-live="polite"><span id="veilCount"></span><strong id="veilName"></strong><p id="veilCall"></p></div>
      <button type="button" id="veilNext" aria-label="Next apparition">${svg('right')}</button>
      <div class="veilSet"><button type="button" id="veilOn" role="switch"></button><label for="veilPower">Strength</label><input id="veilPower" type="range" min="0.1" max="1" step="0.01"></div>
      <button type="button" id="veilClose" aria-label="Close">${svg('close')}</button>`;
    scene.append(plate);$('help').after(key);
    const show=()=>{const [k,n,c]=CODEX[page];$('veilCount').textContent=(page+1)+' of '+CODEX.length;$('veilName').textContent=n;$('veilCall').textContent=c;shownAt=performance.now();shownClock=clock;};
    const lamp=()=>{$('veilOn').setAttribute('aria-checked',prefs.on);$('veilOn').textContent=prefs.on?'On':'Off';key.classList.toggle('lit',prefs.on);};
    const toggle=v=>{open=v;plate.hidden=!v;key.setAttribute('aria-expanded',v);scene.classList.toggle('codex',v);if(v)show();};
    key.onclick=()=>{toggle(!open);if(open)$('veilNext').focus({preventScroll:true});};
    const turnPage=d=>{page=(page+d+CODEX.length)%CODEX.length;show();};
    $('veilPrev').onclick=()=>turnPage(-1);$('veilNext').onclick=()=>turnPage(1);
    $('veilClose').onclick=()=>{toggle(false);key.focus({preventScroll:true});};
    plate.addEventListener('keydown',e=>{if(e.target.type==='range')return;if(e.key==='ArrowLeft')turnPage(-1);else if(e.key==='ArrowRight')turnPage(1);else if(e.key==='Escape')$('veilClose').click();else return;e.stopPropagation();e.preventDefault();});
    $('veilOn').onclick=()=>{prefs.on=!prefs.on;keep();lamp();};
    $('veilPower').value=prefs.power;$('veilPower').oninput=e=>{prefs.power=+e.target.value;keep();};
    lamp();
  }
  async function wake(){
    try{
      mountUI();
      if(!window.DecompressionStream)throw new Error('This browser is too old for the holograms');
      await unpack();initGL();ready=true;
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;});
      canvas.addEventListener('webglcontextrestored',()=>{try{targets=null;initGL();ready=true;}catch{failed=true;}});
      last=performance.now();requestAnimationFrame(tick);
    }catch(e){failed=true;canvas?.remove();$('veilKey')?.remove();$('veilPlate')?.remove();console.warn('Ghost Veil could not start:',e);}
  }
  const api=window.GhostVeil={
    attach(s){studio=s;},
    note(midi,time,gate,v){if(!studio||studio.mixer.synthMute)return;push({t:'note',midi,time,gate,v,steps:gate/(60/studio.bpm/4)});},
    hit(r,v,time){if(!studio||studio.mixer.drumMute)return;push({t:'hit',r,v,time});},
    hush(){const t=now();queue=queue.filter(e=>e.time<=t);},
    debug:{E,being,flowers,moths,reach,spec,fx:()=>fxCache,forms,step,render:()=>render(),state:()=>({ready,failed,quality,idle,frameTime}),set(q){quality=q;api.fixed=true;},hold(){api.held=true;canvas.style.opacity=1;canvas.style.transition='none';},turn(v){turn=v;},dt(v){frameTime=v;},page(i){page=i;}}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wake);else wake();
})();
