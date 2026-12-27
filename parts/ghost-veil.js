'use strict';
// GHOST VEIL: a holographic layer over the Studio 79 room.
// It only listens. Nothing here can change a sound, a pattern or a saved project.
(()=>{
  const $=id=>document.getElementById(id),tau=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const KEY='studio79-ghost-veil';
  let prefs={on:!reduced.matches,power:.8};
  try{prefs={...prefs,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{}
  prefs.on=typeof prefs.on==='boolean'?prefs.on:!reduced.matches;
  prefs.power=Number.isFinite(prefs.power)?clamp(prefs.power,.1,1):.8;
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}};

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
      if(m.k!=='moth')forms[m.k]={...m,P,N,I,A};
      await new Promise(r=>setTimeout(r));                     // stay out of the sequencer's way
    }
  }

  // Twin Current. Build a shallow carved relief with individually fitted tiles.
  // The two heads share one continuous spine. All motion is applied in the same
  // room-space mesh pass as the other apparitions, including the depth prepass.
  function makeSerpent(){
    const P=[],N=[],I=[],A=[],unit=1/6700;
    const MATRIX=0,STONE=1,GOLD=2,SHELL=3,CORAL=4,JADE=5,GLASS=6,EMBER=7;
    let side=1,joint=0,along=0,seed=79;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
    // One normal per cut. The narrow bevels catch light as the pendant turns.
    function face(points,material,tint=random()){
      const [a,b,c]=points,u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
      const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
      const s=127/(Math.hypot(nx,ny,nz)||1),base=P.length/4;
      for(const [x,y,z,d=along] of points){
        P.push(Math.round(side*x/unit),Math.round(y/unit),Math.round(z/unit),0);
        N.push(Math.round(side*nx*s),Math.round(ny*s),Math.round(nz*s),0);
        A.push(Math.round(d*255),material,Math.round(tint*255),joint);
      }
      for(let i=2;i<points.length;i++)I.push(base,base+i-1,base+i);
    }
    // Convex inlay or stone with a raised edge and a recessed back.
    function stone(poly,z,h,mat,bevel=.10){
      const count=poly.length,avg=i=>poly.reduce((s,p)=>s+p[i],0)/count;
      const x=avg(0),y=avg(1),tint=random();
      const ring=(f,b)=>poly.map(([a,c])=>[mix(a,x,f),mix(c,y,f),b]);
      const base=ring(0,z-h),rim=ring(0,z-Math.min(h*.45,.035)),top=ring(bevel,z);
      face(top,mat,tint);
      for(let i=0;i<count;i++){
        const k=(i+1)%count;
        face([top[i],rim[i],rim[k],top[k]],mat,tint);
        face([rim[i],base[i],base[k],rim[k]],mat===STONE?JADE:mat,tint);
      }
    }
    function disk(x,y,z,r,mat,n=16,turn=0){
      stone(Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n+turn),y+r*Math.sin(i*tau/n+turn)]),z,.065,mat,.14);
    }
    // Cubic curves from the crest to each upturned neck.
    const curves=[
      [[0,.68],[.89,.68],[.73,-1.04],[1.57,-1.04]],
      [[1.57,-1.04],[2.42,-1.04],[2.02,.79],[2.56,.82]]
    ];
    function section(t){
      const k=t<.5?0:1,[a,b,c,d]=curves[k],u=2*t-k,v=1-u;
      const pos=i=>v*v*v*a[i]+3*v*v*u*b[i]+3*v*u*u*c[i]+u*u*u*d[i];
      const dir=i=>v*v*(b[i]-a[i])+2*u*v*(c[i]-b[i])+u*u*(d[i]-c[i]);
      const x=pos(0),y=pos(1),turn=Math.atan2(dir(1),dir(0));
      const radius=.344+.056*Math.cos(t*tau)+.07*t*t;
      const behind=.36*ease(clamp((t-.70)/.20)); // tuck the neck behind the jaw hinge
      return (a,h=0)=>{
        const r=radius+h,f=r*Math.sin(a);
        return [x-Math.sin(turn)*f,y+Math.cos(turn)*f,.88*r*Math.cos(a)-.18*Math.sin(t*tau)-behind,t];
      };
    }
    function coils(){
      const rows=34,cols=14,arc=tau/cols;
      for(let i=0;i<rows;i++){
        const lo=section(i/rows),hi=section((i+1)/rows);
        const l=section((i+.038)/rows),r=section((i+.962)/rows);
        const binding=i===2||i===26||i===28;
        for(let j=-cols/2;j<cols/2;j++){
          const a=(j-.5)*arc,b=a+arc;
          face([lo(a),hi(a),hi(b),lo(b)],MATRIX);
          const h=binding?.032:.012+.011*random();
          const f=a+.047*arc,g=b-.047*arc;
          // A repeating stepped diamond across the turquoise band.
          const step=Math.abs(i%8-4)+Math.abs(j);
          const mat=binding?GOLD:i===27?CORAL:step===2?JADE:step===1?SHELL:
            step===0?GOLD:Math.abs(j)===3?JADE:STONE;
          face([l(f,h),r(f,h),r(g,h),l(g,h)],mat);
        }
      }
    }
    function head(){
      joint=1;along=1;
      // Brow, cheek, bridge and stepped snout. The sockets are open to the dark stone below.
      stone([[2.02,.44],[2.01,1.14],[2.37,1.51],[2.98,1.48],[3.29,.97],[3.2,.58],[2.74,.27],[2.17,.26]],.365,.69,JADE);
      stone([[2.49,.56],[2.97,1.02],[3.69,1.24],[3.98,1.12],[4.04,.8],[3.84,.67],[2.78,.43]],.39,.66,STONE);
      stone([[2.55,.53],[3.88,.83],[3.93,.66],[2.76,.33],[2.53,.35]],.415,.12,CORAL);
      stone([[2.69,.72],[3.19,1.12],[3.55,1.18],[3.55,.88],[2.76,.66]],.425,.09,JADE);
      stone([[2.11,1.27],[2.47,1.62],[2.94,1.6],[3.14,1.39],[2.39,1.25]],.41,.25,GOLD);
      stone([[1.83,1.62],[2.73,1.74],[2.95,1.6],[2.31,1.46],[1.89,1.48]],.395,.21,STONE);
      for(let i=0;i<3;i++){
        const x=1.71+.085*i,y=1.38-.246*i;
        stone([[x,y],[x+.52,y+.06],[x+.48,y-.13],[x+.21,y-.22]],.41,.20,i===1?GOLD:STONE);
      }
      // Tiny stepped cuts on the bridge and forehead.
      for(let i=0;i<4;i++){
        const x=3.02+.122*i,y=.754+.033*i;
        stone([[x,y],[x+.101,y+.026],[x+.101,y+.176],[x,y+.156]],.46,.046,i===1?GOLD:STONE);
        const a=1.98+.172*i,b=1.5+.02*i;
        stone([[a,b],[a+.151,b+.017],[a+.13,b+.126],[a-.039,b+.105]],.435,.049,i===2?SHELL:STONE);
      }
      // Inlaid eye, angular brow and cheek rosette.
      disk(2.67,1.02,.43,.411,MATRIX);
      disk(2.67,1.02,.49,.342,GOLD);
      disk(2.67,1.02,.54,.278,GLASS);
      disk(2.67,1.02,.597,.163,EMBER);
      stone([[2.704,.863],[2.763,1.02],[2.704,1.177],[2.641,1.02]],.652,.076,GLASS);
      disk(2.61,1.11,.663,.046,SHELL,8);
      stone([[2.28,1.29],[2.61,1.52],[3.11,1.37],[3.20,1.19],[2.61,1.35]],.575,.18,STONE);
      disk(2.31,.51,.46,.257,GOLD,10);
      disk(2.31,.51,.51,.188,STONE,10);
      disk(2.31,.51,.56,.105,JADE,6);
      disk(2.31,.51,.60,.056,SHELL,6);
      disk(3.72,1.075,.45,.215,CORAL,10);
      disk(3.72,1.075,.50,.142,GOLD,10);
      disk(3.72,1.075,.55,.088,GLASS,10);
      stone([[3.84,.89],[3.97,.94],[3.97,.80],[3.82,.77]],.453,.075,GOLD);
      // White shell fangs frame the open mouth.
      stone([[3.5,.62],[3.76,.68],[3.74,.33],[3.58,.10],[3.57,.35]],.43,.25,SHELL);
      for(let i=0;i<3;i++){
        const x=2.89+i*.19,y=.43+i*.047;
        stone([[x,y],[x+.165,y+.041],[x+.073,y-.18]],.38,.15,SHELL);
      }
      joint=2;
      stone([[2.12,.34],[2.68,.41],[3.56,-.05],[3.69,-.29],[3.38,-.40],[2.4,-.01]],.31,.60,STONE);
      stone([[2.51,.34],[2.71,.36],[3.58,-.009],[3.57,-.15],[2.62,.21]],.376,.14,CORAL);
      stone([[2.45,.13],[3.39,-.24],[3.34,-.34],[2.43,.018]],.37,.13,GOLD);
      stone([[3.22,.064],[3.44,.34],[3.46,.14],[3.4,-.013]],.39,.20,SHELL);
      stone([[2.94,.174],[3.06,.325],[3.09,.11]],.39,.15,SHELL);
      disk(3.54,-.195,.371,.137,JADE,8);
      disk(3.54,-.195,.425,.07,GOLD,8);
    }
    for(const sign of [-1,1]){side=sign;joint=0;coils();head();}
    // The little sun suspended below the arch belongs to the same casting.
    joint=3;along=0;
    stone([[-.08,.4],[.08,.4],[.08,-.29],[-.08,-.29]],.09,.14,GOLD);
    disk(0,.21,.17,.132,STONE,8);
    disk(0,-.57,.15,.56,GOLD,24);
    disk(0,-.57,.21,.50,JADE,24);
    for(let i=0;i<12;i++){
      const point=(r,d)=>[r*Math.cos((i+d)*tau/12),-.57+r*Math.sin((i+d)*tau/12)];
      stone([point(.24,-.34),point(.45,-.34),point(i%3===0?.61:.48,0),point(.45,.34),point(.24,.34)],.27,.1,i%3===0?SHELL:STONE);
    }
    disk(0,-.57,.32,.27,GOLD,12);disk(0,-.57,.38,.195,CORAL,12);
    disk(0,-.57,.43,.101,EMBER,8);
    return {f:1,n:P.length/4,t:I.length,c:[0,0,0],s:unit,
      P:new Int16Array(P),N:new Int8Array(N),I:new Uint16Array(I),A:new Uint8Array(A)};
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
    }else if(uKind==2){                                        // current from the sun to the two jaws
      float d=aux.x,side=sign(p.x),phase=uSpin*1.45;
      int part=int(floor(aux.w*255.+.5));
      if(part==2){
        vec2 hinge=vec2(2.39*side,.39);
        mat2 jaw=r2(-side*uOpen);
        p.xy=hinge+jaw*(p.xy-hinge);n.xy=jaw*n.xy;
      }
      if(part==3){
        mat2 swing=r2(.105*sin(uT*1.2)+.22*uGaze.x);
        p.xy=swing*(p.xy-vec2(0.,.33))+vec2(0.,.33);n.xy=swing*n.xy;
      }
      float wave=sin(5.5*d-phase);
      float curl=smoothstep(.48,1.,d);
      float angle=side*curl*(.075*wave+.092*uGust+.12*uGaze.y);
      vec2 pivot=vec2(2.16*side,-.14);
      p.xy=pivot+r2(angle)*(p.xy-pivot);n.xy=r2(angle)*n.xy;
      p.y+=(.112+.17*uGust)*wave+.20*curl*(side*uGaze.x+uGaze.y);
      p.z+=.21*cos(4.9*d-phase)*(.3+.7*d);
      vS=pow(.5+.5*cos(6.2831853*d-uSpin*2.2),9.);
      vS+=.23*uSpec[int(clamp(d*43.,0.,43.))];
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
  // Thin-film interference on the spectral surfaces.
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
      c+=pearl2*(1.-smoothstep(0.,.09,d-cut))*1.5*step(.02,cut);
      c*=mix(1.,.55,low);
      c+=film(vL.y*.9+uHue.x+.3)*smoothstep(.965,1.,vA.x)*.8;           // embroidered hem
    }else if(uKind==2){
      // Dark joints separate the turquoise tesserae. Shell and hammered metal
      // reflect the passing glint more sharply than the stone does.
      int material=int(floor(vA.y*255.+.5));
      float cut=vA.z,light=.46+.63*key+.34*rim+.27*fr;
      float mineral=vn(vL*18.)*.65+vn(vL*6.)*.35;
      vec3 turquoise=mix(vec3(.017,.32,.40),vec3(.22,.97,.78),cut);
      c=vec3(.008,.036,.056);
      if(material==1)c=turquoise*light*(.57+.45*mineral);
      else if(material==2)c=vec3(1.,.49,.095)*(.55+.35*cut)*light;
      else if(material==3)c=vec3(1.,.90,.64)*(.49+.43*key+.22*fr);
      else if(material==4)c=vec3(1.,.089,.048)*(.36+.42*key+.12*mineral);
      else if(material==5)c=vec3(.01,.22,.24)*(.55+.42*cut+.16*mineral);
      else if(material==6)c=vec3(.004,.008,.016);
      else if(material==7)c=vec3(1.,.49,.10)*(.84+.78*uGlow+vS*.40);
      if(material!=0&&material!=6){
        c+=mix(vec3(.32,.94,1.),vec3(1.,.72,.39),step(1.5,float(material)))*
          (.19*fr+.60*spec+vS*(.10+.30*cut));
      }
      if(material==1||material==5){
        float seam=vn(vL*7.+mineral*.48);
        c*=.78+.38*seam+.11*smoothstep(.68,.8,seam);
        c+=vec3(.02,.16,.20)*(.5+.5*cut);
      }
      c*=.94+.06*sin(uT+vL.y*2.);
    }else{
      vec3 body=pearl*(.045+.34*key*key+.62*fr)+pearl2*spec*.55;
      vec3 line=mix(pearl2,vec3(1.,.93,.82),.16)*(.26+.62*key+.3*fr+.8*spec);
      c=mix(body,line,smoothstep(.3,.8,wire));
      if(uKind==3)c*=.42+1.9*vS;
      if(uKind==6&&vA.w>.4&&vA.w<.6&&wire>.3)c*=1.7;
      if(uKind==7){vec3 q=film(uHue.x+vA.x*.55+nv*.22),q2=film(uHue.x+.25+vA.x*.55);c=q*(.03+.75*key*key+.9*fr)*(.35+.9*vA.z)+q2*(1.1*spec+.4*rim);}
      if(uKind==8){float sock=smoothstep(-.1,.5,n.z);c=mix(vec3(.75,.9,1.),pearl,.45)*(.06+.75*key*sock+.75*fr+.5*spec);}
      float d=vn(vP*7.+vec3(0,-uT*.7,uT*.3))*.6+vn(vP*23.)*.4,cut=uFade*1.12-.06;
      if(d<cut)discard;
      c+=pearl2*(1.-smoothstep(0.,.07,d-cut))*step(.0,cut)*1.2;
    }
    c+=film(uHue.x+.4)*(1.-smoothstep(0.,.07,uGrow-vA.x))*step(uGrow,.995)*1.6;                      // the growing tip
    c+=pearl2*(1.-smoothstep(0.,.06,abs(vA.x-uPulse)))*1.8;                                       // a spark running along it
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
    if(uLofi>0.){float r=fract(u.y*.8+uT*.11);q.x+=uLofi*(.006*sin(u.y*60.+uT*7.)*(1.-smoothstep(0.,.12,abs(r-.5)))+.0016*sin(u.y*210.+uT*30.));}
    if(uCrush>0.){vec2 g=vec2(uRes.x/uRes.y,1.)*mix(240.,54.,uCrush);q=mix(q,(floor(q*g)+.5)/g,step(.02,uCrush));}
    vec2 d=(q-vec2(.5,.45))*uChrom;
    vec3 s=vec3(texture(a,q+d).r,texture(a,q).g,texture(a,q-d).b);vec3 tr=max(texture(z,q).rgb-s*.8,0.);s+=tr*.34;
    vec3 g=vec3(texture(b,q+d*1.6).r,texture(b,q).g,texture(b,q-d*1.6).b);
    vec3 c=s*1.02+g*.26+texture(w,q).rgb*.26;
    c*=1.+(h(u*uRes+uT)-.5)*(.10+.4*uLofi);
    c=mix(c,vec3(dot(c,vec3(.4,.4,.2)))*vec3(1.15,.86,.58),uLofi*.55);
    if(uCrush>0.)c=mix(c,floor(c*7.+.5)/7.,uCrush*.7);
    float m=max(c.r,max(c.g,c.b))+1e-5;float t=1.-exp(-m*1.55*uPower);c=c/m*t;c=mix(c,vec3(t),smoothstep(.86,1.,t)*.25);c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.12);c=clamp(c,0.,1.);
    // Relief occludes the gear through its own silhouette. The surrounding
    // glow remains transparent, so the room shows between coils and petals.
    o=vec4(c,max(texture(a,q).a*.92,max(c.r,max(c.g,c.b))));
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
    progs.background=program(BACKGROUND,THREAD);
    progs.ornaments=program(ORNAMENTS,THREAD);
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
    const r={width:canvas.clientWidth,height:canvas.clientHeight},dpr=Math.min(devicePixelRatio||1,2),k=Math.min(1,1680/(Math.max(r.width,r.height)*dpr))*quality;
    const w=Math.max(2,Math.round(r.width*dpr*k)),h=Math.max(2,Math.round(r.height*dpr*k));
    if(targets&&canvas.width===w&&canvas.height===h)return;
    if(targets){for(const t of [targets.flat,targets.a,targets.b,...targets.mips]){gl.deleteTexture(t.t);gl.deleteFramebuffer(t.f);}gl.deleteFramebuffer(targets.ms);targets.rb.forEach(b=>gl.deleteRenderbuffer(b));}
    canvas.width=w;canvas.height=h;
    const options=gl.getInternalformatParameter(gl.RENDERBUFFER,half?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
    const depth=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES);
    const n=Array.from(options).find(i=>i<=4&&depth.includes(i))||0;
    const ms=gl.createFramebuffer(),rb=[gl.createRenderbuffer(),gl.createRenderbuffer()];gl.bindFramebuffer(gl.FRAMEBUFFER,ms);
    [[half?gl.RGBA16F:gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]].forEach(([fmt,at],i)=>{gl.bindRenderbuffer(gl.RENDERBUFFER,rb[i]);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,fmt,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,rb[i]);});
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Could not allocate a drawing surface.');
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
  const WIDE={w:1672,h:941},TALL={w:1122,h:1402};
  let S=portrait.matches?TALL:WIDE;portrait.addEventListener('change',()=>{S=portrait.matches?TALL:WIDE;});
  const at=(x,y,z=0)=>[(x-S.w/2)/100,(S.h/2-y)/100,z];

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

  const BACKGROUND=`#version 300 es
  precision highp float;
  precision highp int;
  uniform vec2 resolution;
  uniform mat4 camera;
  uniform vec4 windowPane; // center and half size in the room's coordinates
  uniform float phase,steps,amount,stereo;
  uniform vec4 sound; // long averages of bass, middle, treble and volume
  uniform int pattern;
  out vec3 tint;
  out float strength,edge;
  const float pi=3.14159265, tau=6.28318531;
  const vec3 ice=vec3(.35,.86,1.), blue=vec3(.29,.40,1.), peach=vec3(1.,.57,.28);
  const vec3 lilac=vec3(.77,.38,1.), jade=vec3(.22,1.,.78), rose=vec3(1.,.29,.55);
  mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

  // Draw ruled surfaces with an open center. Coordinates are in half-short-edge units.
  vec2 path(float u, float id, vec2 ext, out vec3 color, out float light){
    float time=phase;
    float slow=sin(.23*time), yaw=.14*stereo;
    float bass=sound.x, body=sound.y, high=sound.z;
    float f, x, y, r, a;
    vec2 p;
    if(pattern==0){                                      // Silk Waves
      float set=floor(id/26.);
      f=mod(id,26.)/25.;
      float dir=set<.5?1.:-1.;
      x=u*2.-1.;
      float bend=x*3.95+.58*sin(time*.31)+.52*set;
      float fold=cos(bend*.84+dir*time*.25+f*1.96);
      float wave=.24*sin(bend*1.17+dir*.57*time+f*1.8)+.18*fold;
      y=dir*(.12+(.8+.30*bass)*wave+.37*(f-.5)+.11*slow);
      y+=.18*sin(x*5.4+time*.12-.98*f)+yaw;
      p=vec2(x,y)*ext;
      if(ext.y>1.32)p=vec2(y,-x)*ext;
      float hue=.5+.5*sin(x*3.3+time*.18+set*2.+f*2.);
      color=set<.5?mix(blue,jade,hue):mix(lilac,peach,hue);
      light=(.32+.58*sin(pi*f))*(.65+.35*fold)*(.72+.28*sin(9.*x+f*1.5-time));
    }else if(pattern==1){                                // Tide Pools
      float side=id<24.?-1.:1.;
      f=mod(id,24.)/23.;
      a=tau*u;
      r=.32+1.82*f+.13*sin(3.*a+time*.38+f*2.1)+.21*bass;
      vec2 q=vec2(cos(a),sin(a));
      q.y*=.72+.22*cos(3.*f+time*.21);
      q=turn(.35*sin(.29*time+side)+side*.38+f*.33)*q;
      p=r*q+vec2(side*(1.05+.16*cos(.21*time)),.26*side*sin(.14*time)+yaw);
      if(ext.y>ext.x)p=p.yx;
      p*=ext;
      float pulse=.5+.5*cos(4.*a-.21*time+6.*f);
      color=mix(side<0.?blue:rose,side<0.?ice:peach,pulse);
      light=(.29+.65*pulse)*(.52+.48*sin(pi*f))*(.7+.3*cos(14.*f-time*.6));
    }else if(pattern==2){                                // Magnetic Bloom
      f=id/44.;a=tau*u;
      float petal=cos(a*7.+2.8*f+time*.24);
      r=.48+1.72*f+.08*sin(3.*a+.28*time)+(.09+.12*body)*petal;
      r+=.16*cos(2.*a+.26*time-f*3.6);
      vec2 q=turn(.06*time+f*.33)*vec2(cos(a),sin(a));
      p=q*r*mix(vec2(1.),ext,.71);
      color=mix(lilac,jade,.5+.5*sin(a*3.+f+time*.31));
      light=(.32+.6*pow(.5+.5*petal,2.))*(.75+.25*sin(25.*f-time*.6));
    }else if(pattern==3){                                // Night Drive
      // Parallel ribbons in perspective over an undulating wire landscape.
      f=id/44.;x=2.*u-1.;
      float z=1./(1.+3.6*f), hills=sin(x*5.8/z*.57+time*.34-4.*f);
      y=.11-1.36*z+.18*z*hills+.12*sin(x*5.1+f*5.-time*.33);
      y+=.50*abs(x)*abs(x)*(.75+.35*bass)+.12*cos(x*8.7+f*4.+.5*time);
      p=vec2(x,y)*ext;
      color=mix(mix(blue,ice,.38+.22*high),mix(rose,peach,f),smoothstep(.05,.94,f));
      light=(1.-.64*f)*(.66+.27*cos(14.*x+f*7.-time*.19)+.28*hills*hills);
    }else{                                               // Aurora
      f=id/55.;x=u*2.-1.;
      a=x*2.+time*.25;
      float ripple=.11*sin(5.2*a+f*1.4)+.06*sin(9.*x-time*.46+3.*f);
      y=.25+.35*sin(2.75*x+.38*time+f)+.23*cos(x*5.1-time*.28)+ripple;
      y+=(f-.4)*(.70+.35*body+.32*cos(7.*x+time*.41));
      p=vec2(x,y)*ext;
      if(ext.y>1.32)p=vec2(-y,x)*ext;
      color=mix(mix(jade,ice,.36),lilac,.5+.5*sin(x*4.2+.28*time+f*4.));
      light=(.4+.35*cos(f*3.25))*(.68+.32*cos(16.*x+.15*time));
    }
    return p;
  }
  void main(){
    vec2 ext=windowPane.zw/min(windowPane.z,windowPane.w);
    float u=float(gl_VertexID/2)/steps, id=float(gl_InstanceID);
    vec3 ignored; float dummy;
    vec2 p=path(u,id,ext,tint,strength);
    vec2 d=path(u+.4/steps,id,ext,ignored,dummy)-p;
    vec2 n=vec2(-d.y,d.x)/max(.00001,length(d));
    float pixel=2./min(resolution.x,resolution.y);
    float halfWidth=clamp(min(resolution.x,resolution.y)/590.,.90,2.2);
    edge=((gl_VertexID%2)==0?-1.:1.)*4.;
    // Set the sky back in the window, with a feathered edge behind the speakers.
    vec2 uv=p/ext;
    vec2 sky=windowPane.xy+uv*windowPane.zw;
    const float z=-2.8;
    vec4 clip=camera*vec4(sky*(1.-z/15.),z,1.);
    gl_Position=vec4(clip.xy/clip.w+n*edge*pixel*halfWidth*min(resolution.x,resolution.y)/resolution,0.,1.);
    strength*=1.-smoothstep(.69,1.,max(abs(uv.x),abs(uv.y)));
    // Air around the soloist, with small glints travelling along individual threads.
    float glint=pow(.5+.5*cos(u*27.-phase*.8+id*.12),14.);
    strength*=amount*(.48+sound.w*.19+.12*sound.y+(.28+.52*sound.z)*glint);
    strength*=mix(.025,1.,smoothstep(.31,.85,length(uv)));
    strength*=1.-.45*smoothstep(.67,1.,abs(p.y/ext.y));
  }
  `;
  const ORNAMENTS=`#version 300 es
  precision highp float;
  precision highp int;
  uniform vec2 resolution;
  uniform mat4 camera;
  uniform int pattern;
  uniform vec3 anchor;
  uniform float steps,phase,amount,radius,seed;
  uniform vec4 sound; // low, accent, high, tone
  out vec3 tint;
  out float strength,edge;
  const float pi=3.14159265, tau=6.28318531;
  mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  vec3 bead(float a, float r){return r*vec3(cos(a),sin(a),0.);}

  // A family is made of articulated 3D threads. Give each visitor its own local phase.
  vec3 point(float u,float n){
    float t=phase, a=tau*u;
    vec3 p;
    if(pattern==0){                                          // Orreries
      float q=n*.75;
      if(n<5.){
        float rad=.96-.107*n;
        p=bead(a,rad);
        p.yz=rot(.35+q+.24*sin(t*.39+q))*p.yz;
        p.xy=rot(q*.93+.21*t*sign(n-1.5))*p.xy;
      }else if(n<10.){
        p=bead(a,.124+.025*sin(5.*a+.62*t)+.028*sound.y);
        p.xz=rot(n*pi/5.)*p.xz;
      }else{
        float theta=t*(n<11.?.56:-.72)+2.*n;
        p=bead(a,.055)+bead(theta,.96-.107*(n-10.));
        float k=(n-10.)*.75;
        p.yz=rot(.35+k+.24*sin(t*.39+k))*p.yz;
        p.xy=rot(k*.93-.21*t)*p.xy;
      }
    }else if(pattern==1){                                     // Moon jellies
      if(n<10.){
        float lat=.5*pi*(n/9.);
        float r=(.47+.055*sin(t*1.2))*cos(lat);
        p=vec3(r*cos(a),.16+.53*sin(lat)+.042*cos(a*8.)*cos(lat),r*sin(a));
      }else{
        float b=tau*(n-10.)/11.;
        float reach=.86+.17*cos(8.*n);
        p=vec3(.41*cos(b),.16-reach*u,.41*sin(b));
        p.xz*=.58+.42*cos(u*3.+t*.34);
        p.xz+=u*vec2(.25*sin(u*5.-t*.81+b),.16*cos(u*8.-t*.66+b));
      }
    }else if(pattern==2){                                     // Prism lanterns
      float f=tau*mod(n,7.)/7.+t*.12;
      float r=.51+.055*sin(t*.51);
      if(n<7.){
        float k=abs(2.*u-1.);
        p=vec3(r*cos(f)*min(1.,1.5*(1.-k)),u*1.86-.93,r*sin(f)*min(1.,1.5*(1.-k)));
      }else if(n<11.){
        float k=mod(n,2.)*2.-1.;
        float w=n<9.?.30:.18;
        p=vec3(r*cos(a),k*w,r*sin(a));
      }else{
        p=bead(a,.17+.06*sound.x);
        p.xy*=vec2(.62,1.87);
        p.xz=rot(f)*p.xz;
      }
    }else if(pattern==3){                                     // Star flowers
      float b=tau*n/11.;
      if(n<11.){
        float r=.39+.27*cos(a)+.13*cos(a)*sin(.46*t);
        p=vec3(r,.14*sin(a),.26*cos(a)+.11*sin(t*.54+n));
        p.xy=rot(b)*p.xy;
      }else{
        float r=.16+.05*cos(5.*a+.21*t);
        p=vec3(r*cos(a),r*sin(a),.03*sin(a*3.));
        p.xz=rot(n*1.1)*p.xz;
      }
    }else{                                                    // Infinity knots
      float b=tau*n/7.;
      float r=.58+.21*cos(3.*a+.25*t)+.075*sin(b);
      p=vec3(r*cos(2.*a),r*sin(2.*a),.30*sin(3.*a+.25*t)+.075*cos(b));
    }
    if(pattern==1||pattern==2){
      p.xz=rot(.34*t+seed)*p.xz;
      p.yz=rot(.25*sin(.37*t)+.19)*p.yz;
      p.xy=rot(.28*cos(.41*t+seed))*p.xy;
    }else{
      p.yz=rot(.57*sin(.33*t+seed))*p.yz;
      p.xz=rot(.68*cos(.25*t)+.16*sound.w)*p.xz;
      p.xy=rot(.24*t+seed)*p.xy;
    }
    // Aim the path at its safe projected position, then apply a perspective camera.
    vec3 world=vec3(anchor.xy*(1.-anchor.z/15.),anchor.z)+p*radius;
    vec4 clip=camera*vec4(world,1.);
    return vec3(clip.xy/clip.w*resolution/min(resolution.x,resolution.y),p.z);
  }
  void main(){
    float u=float(gl_VertexID/2)/steps, n=float(gl_InstanceID);
    vec3 p=point(u,n),d=point(u+.35/steps,n)-p;
    vec2 perp=vec2(-d.y,d.x)/max(.000001,length(d.xy));
    float shortEdge=min(resolution.x,resolution.y);
    float px=clamp(shortEdge/560.,.91,2.2);
    float light=pow(.5+.5*sin(tau*u+phase*1.43+n*2.37),18.);
    float pearl=(pattern==0&&n>=10.)?1.:0.;
    edge=(gl_VertexID%2==0?-1.:1.)*3.;
    vec2 pos=p.xy+perp*edge*px*(.85+.38*light+pearl*.44)*2./shortEdge;
    gl_Position=vec4(pos*shortEdge/resolution,0.,1.);
    float shade=.5+.5*sin(phase*.24+.4*seed+.49*n+1.32*p.z);
    vec3 gold=vec3(1.,.55,.21), mint=vec3(.28,.92,.94);
    vec3 core=mix(vec3(.63,.31,1.),mint,shade);
    tint=mix(core,gold,.5+.5*cos(.24*phase+seed+float(pattern)));
    tint=mix(tint,vec3(1.,.9,.73),.32*light+.32*pearl+.12*sound.z);
    float depth=.72+.26*p.z;
    strength=amount*depth*(.78+.38*pearl+(.72+.65*sound.z)*light+.27*sound.y);
    if(pattern==1&&n>=10.)strength*=1.-smoothstep(.48,1.,u);
  }
  `;
  const THREAD=`#version 300 es
  precision highp float;
  in vec3 tint;
  in float strength,edge;
  out vec4 o;
  void main(){
    float v=edge*edge;
    float light=strength*(.83*exp(-v*3.8)+.17*exp(-v*.29));
    o=vec4(tint*light,min(1.,light));
  }
  `;


  // Read both channels of the studio master. Note events add pitch, gate and velocity.
  const roster=[
    ['serpent','Twin Current','Coils','Jaws','Inlay light','Head lift','Tilt'],
    ['lily','Ghost Lily','Bloom','Petal lift','Petal edges','Tint','Sway'],
    ['mourner','The Shroud','Billow','Ripple','Silk light','Lift','Turn'],
    ['life','Flower of Life','Radius','Outer rings','Spark','Tint','Tilt'],
    ['nautilus','Nautilus','Shell size','Spiral speed','Pearl','Lift','Lean'],
    ['dna','Double Helix','Low rungs','Twist','High rungs','Tint','Axis'],
    ['passion','Passionflower','Bloom','Petal lift','Pollen','Tint','Sway'],
    ['astrolabe','The Astrolabe','Radius','Gear speed','Brass','Lift','Tilt'],
    ['eye','The Watcher','Eyelids','Iris','Catchlight','Gaze height','Gaze'],
    ['filigree','Iron Filigree','Width','Vine tips','Gilding','Tint','Turn'],
    ['reacher','The Reaching Ones','Billow','Ripple','Silk light','Lift','Turn'],
    ['peony','Midnight Peony','Bloom','Petal lift','Petal edges','Tint','Sway'],
    ['metatron','Metatron’s Cube','Radius','Rotation','Spark','Tint','Tilt'],
    ['skull','Memento','Approach','Inner light','Rim light','Gaze height','Turn'],
    ['bulb','Fractal Heart','Expansion','Ripples','Facets','Tint','Turn']
  ];
  const D={bass:0,mid:0,high:0,level:0,pan:0,accent:0,height:0,body:0},spec=new Float32Array(44);

  let studio=null,events=[],secondsMode=false;
  let frameTime=.016,clock=0,swell=0,spin=0,cloth=.14,current=0,grain=0,tone=0,bright=0,attack=0,noteLife=0;
  let last=0,fft=[],mono=[],lastOnset=-1,lastValue=0,fxCache={},fxTime=-1;
  const cassette=()=>!!window.HauntedPair?.box?.playing;
  const playing=()=>!!(studio?.playing||cassette()||(typeof loopNode!=='undefined'&&loopNode));
  const timeOf=()=>studio?.ctx?.currentTime||0;
  const noteClock=()=>timeOf()-(studio?.ctx?.outputLatency||0);
  const smooth=(v,x,dt,sec)=>mix(v,x,1-Math.exp(-dt/sec));
  const follow=(key,x,dt,up,down)=>{D[key]=smooth(D[key],x,dt,D[key]<x?up:down);};
  const fill=(v,db)=>clamp((v-db)/(-26-db));
  function clearAudio(){
    events.length=0;spec.fill(0);for(const k in D)D[k]=0;
    tone=bright=attack=noteLife=0;lastOnset=-1;lastValue=0;skyMusic.fill(0);driftMusic.fill(0);
  }
  function cue(e){
    if(!prefs.on||!studio||document.hidden||failed||events.length>250)return;
    const m=studio.mixer;
    if(!cassette()&&(e.kind==='hit'?(m.drumMute||m.drumLevel===0||m.slots?.[e.r]?.level===0):m.synthMute))return;
    events.push(e);
  }
  function sample(dt){
    const source=studio?.meters,ctx=studio?.ctx;
    const on=source?.length===2&&ctx?.state==='running';
    if(events.length){
      const nt=noteClock();
      for(let i=0;i<events.length;){
        const e=events[i];if(e.time>nt){i++;continue;}events.splice(i,1);
        if(nt-e.time>.4)continue;
        const v=clamp(e.v/127);
        if(e.kind==='note'){
          // Let the highest note of a simultaneous chord lead the flight.
          const melodic=clamp((e.midi-38)/41);
          if(Math.abs(e.time-lastOnset)>=.02||melodic>=tone){
            tone=melodic;noteLife=Math.max(.22,e.gate);lastOnset=e.time;
          }
          attack=Math.max(attack,.58*v);
        }else{
          if(e.r===0||e.r===1||e.r>=8)attack=Math.max(attack,v);
          if(e.r>=2&&e.r<=7)bright=Math.max(bright,.8*v);
        }
      }
    }
    let bass=0,mid=0,high=0,level=0,pan=0,height=0;
    if(on){
      const size=source[0].a.frequencyBinCount,hz=ctx.sampleRate/(size*2);
      if(fft[0]?.length!==size)for(let c=0;c<2;c++){fft[c]=new Float32Array(size);mono[c]=new Float32Array(2*size);}
      let lr=[0,0];for(let c=0;c<2;c++){
        const an=source[c].a;an.getFloatFrequencyData(fft[c]);an.getFloatTimeDomainData(mono[c]);
        let sum=0;for(let i=0;i<mono[c].length;i+=2)sum+=mono[c][i]**2;
        lr[c]=Math.sqrt(sum/size);
      }
      const power=lr[0]+lr[1];pan=(lr[1]-lr[0])/(power+.001);
      level=clamp((20*Math.log10(.5*power+.000001)+58)/48);
      let sum=0,center=0;
      for(let i=0;i<spec.length;i++){
        const lo=Math.max(1,Math.round(42*(280**(i/44))/hz)),hi=Math.min(size,Math.max(lo+1,Math.round(42*(280**((i+1)/44))/hz)));
        let db=-120;
        for(let j=lo;j<hi;j++)db=Math.max(db,fft[0][j],fft[1][j]);
        let v=fill(db,-75-i*.20);v*=v;
        spec[i]=smooth(spec[i],v,dt,v>spec[i]?.048:.3);
        if(i<13)bass=Math.max(bass,v);else if(i<30)mid=Math.max(mid,v);else high=Math.max(high,v);
        sum+=v;center+=i*v;
      }
      height=sum>.008?clamp((center/sum-4)/24):0;
      const env=.55*bass+.28*mid+.17*high;
      attack=Math.max(attack,clamp((env-lastValue)*3.4));lastValue=smooth(lastValue,env,dt,.29);
    }else{
      for(let i=0;i<44;i++)spec[i]*=Math.exp(-dt*4);lastValue=0;
    }
    noteLife=Math.max(0,noteLife-dt);bright*=Math.exp(-dt*5);attack*=Math.exp(-dt*5.3);
    follow('bass',Math.sqrt(bass),dt,.18,.87);
    follow('mid',Math.sqrt(mid),dt,.17,.53);
    follow('high',Math.max(bright,Math.sqrt(high)),dt,.08,.44);
    follow('level',level,dt,.12,.58);
    follow('height',noteLife>0?mix(height,tone,.82):height,dt,.31,.79);
    follow('accent',attack,dt,.060,.27);
    follow('pan',pan,dt,.42,.56);
    follow('body',level,dt,1.5,2.8);
    // Integrate speed instead of multiplying a changing value by elapsed time.
    const rate=lead.prefs.speed;
    clock+=dt*rate*1.2;spin+=dt*rate*(.22+.23*D.mid+.7*D.accent);
    current+=dt*rate*(.83+.66*D.mid+.47*D.accent);
    grain+=dt*rate*(.13+.14*D.high);cloth+=dt*rate*(.10+.135*D.bass);
    swell+=dt*rate*(.71+.33*D.body);
    return level;
  }

  function readEffects(t){
    if(t>=fxTime&&t-fxTime<.2)return;fxTime=t;fxCache={};
    const lab=studio.lab?.state,L=studio.model;if(!lab||lab.bypass)return;
    for(const m of lab.modules){
      let live=false;try{live=L.live(lab.connections,m.id);}catch{}
      if(live)(fxCache[m.type]||=[]).push(m.params);
    }
  }
  const amount=(type,fn)=>Math.max(0,...(fxCache[type]||[]).map(fn));

  function colorFromStudio(){
    const st=studio?.settings||{};
    // Sweep and Vibrato bend every form in time with the synth's own LFO.
    lfo=[(st.vibrato||0)/60+(st.sweep||0)/16,(clock*(st.lfoRate||0)%1000)*tau,amount('drive',p=>p.mix*(p.drive/20)*1.1)];
    tremolo=1-(st.tremolo||0)*.45*(.5+.5*Math.sin(lfo[1]));
    hueShift=((st.cutoff??.73)-.73)*-.35;
    voxel=Math.max(amount('crusher',p=>p.mix*(17-p.bits)/15),amount('crunch',p=>Math.max(p.crush,p.corrupt*.7)))*.16;
    // Keep flutter, bend and quantization slight enough to reveal the shape.
    lfo[0]*=.42*lead.prefs.speed;lfo[2]*=.23*lead.prefs.speed;
    tremolo=mix(1,tremolo,.4);voxel*=.38;
  }


  // The three clocks share transport time. Hold freezes the choice, never the music.
  const layersKey='studio79-ghost-veil-layers';
  function makeLayer(id,names,counts,bars,seconds,amount,speed,fade){
    return {id,names,counts,bars,seconds,fade,
      prefs:{on:true,choice:0,pace:2,cycle:!reduced.matches,amount,speed:reduced.matches?0:speed},
      live:0,age:0,phase:0,opacity:1,transition:null};
  }
  const lead=makeLayer('apLead',roster.map(r=>r[1]),null,
    [4,8,16,32],[12,24,48,90],.7,.53,1.65);
  lead.prefs.pace=1;lead.prefs.depth=.88;
  let depth=lead.prefs.depth;
  const background=makeLayer('apSky',
    ['Silk Waves','Tide Pools','Magnetic Bloom','Night Drive','Aurora'],
    [52,48,45,45,56],[4,8,16,21,32,48,64],[12,24,48,55,90,120,180],.36,.32,2.9);
  background.prefs.pace=3;
  const ornaments=makeLayer('apOrn',
    ['Orreries','Moon Jellies','Prism Lanterns','Star Flowers','Infinity Knots'],
    [12,21,18,16,7],[4,8,13,16,24,32],[12,24,34,48,60,90],.58,.40,1.9);
  ornaments.prefs.count=2;
  const layers=[lead,background,ornaments];
  let arrangement=2,arrangementGain=1;
  let lastBeat=-1,lastTime=null,skyMusic=[0,0,0,0,0],driftMusic=[0,0,0,0,0];
  const layerPeriod=l=>(secondsMode?l.seconds:l.bars)[l.prefs.pace];
  function saveLayers(){
    try{localStorage.setItem(layersKey,JSON.stringify(layers.map(l=>l.prefs)));}catch{}
  }
  function restoreLayers(){
    try{
      const list=JSON.parse(localStorage.getItem(layersKey));
      layers.forEach((l,i)=>{
        const x=list?.[i],p=l.prefs;
        if(!x)return;
        for(const k of ['on','cycle'])if(typeof x[k]==='boolean')p[k]=x[k];
        if(Number.isInteger(x.choice)&&l.names[x.choice])p.choice=x.choice;
        if(Number.isInteger(x.pace)&&l.bars[x.pace])p.pace=x.pace;
        if(l===lead&&Number.isFinite(x.depth))p.depth=clamp(x.depth);
        if(l===ornaments&&Number.isInteger(x.count))p.count=clamp(x.count,1,4);
        for(const k of ['amount','speed'])if(Number.isFinite(x[k]))p[k]=clamp(x[k]);
        l.live=p.choice;l.opacity=p.on?1:0;
      });
    }catch{}
  }
  function resetLayer(l){
    l.age=0;
    if(l.transition?.auto)l.transition=null;
  }
  function restartLayers(){
    lastBeat=-1;lastTime=null;
    for(const l of layers){
      if(l.transition&&!l.transition.auto)l.live=l.transition.next;
      l.age=0;l.transition=null;l.opacity=l.prefs.on?1:0;
      syncLayer(l);
    }
    arrangement=ornaments.prefs.count;arrangementGain=1;
  }
  function choose(l,next,auto){
    if(next===l.live){l.transition=null;return;}
    if(!auto&&(!shown||!playing())){
      l.live=next;l.opacity=1;l.transition=null;syncLayer(l);return;
    }
    l.transition={next,auto,initial:l.opacity,elapsed:0,span:auto?l.fade:.32};
  }
  function tickLayer(l,dt,units,rate,downbeat){
    const p=l.prefs,duration=layerPeriod(l);
    if(l===background)l.phase+=dt*p.speed*(.63+.39*skyMusic[1]+.24*skyMusic[3]);
    if(l===ornaments)l.phase+=dt*p.speed*(.87+.44*driftMusic[1]+.23*driftMusic[2]);
    if(!p.on){l.opacity=Math.max(0,l.opacity-dt/.45);return;}
    if(p.cycle){
      l.age+=units;
      if(downbeat)l.age=Math.round(l.age);
      const remaining=(duration-l.age)/rate;
      if(!l.transition&&remaining<=Math.min(l.fade,.32*duration/rate))choose(l,(l.live+1)%l.names.length,true);
    }
    const tr=l.transition;
    if(!tr){l.opacity=Math.min(1,l.opacity+dt/(l.rise||.55));return;}
    // Let the previous silhouette disappear before the next one begins to open.
    tr.elapsed+=dt;
    const fraction=tr.auto?(duration-l.age)/Math.min(tr.span*rate,.32*duration):1-tr.elapsed/tr.span;
    l.opacity=tr.initial*ease(clamp(fraction));
    if(fraction<=0){
      l.live=tr.next;l.age=tr.auto?Math.max(0,l.age-duration):0;
      l.opacity=0;l.rise=tr.auto?Math.min(1.08*l.fade,.37*duration/rate):.65;
      l.transition=null;
      $(l.id+'Name').value=l.live;
      if(l===lead)describeFigure();
    }
  }
  function animateLayers(dt){
    depth=smooth(depth,lead.prefs.depth,dt,.18);
    const now=noteClock(),delta=lastTime===null?0:now-lastTime;
    lastTime=now;
    // A cassette or tape on its own has no sequencer bar clock.
    const rate=secondsMode?1:(studio.bpm||112)/(15*COLS);
    const step=studio.step,downbeat=!secondsMode&&step!==lastBeat&&step>=0&&step%COLS===0;
    lastBeat=step;
    const units=delta>0&&delta<2?delta*rate:0;
    // Broad, unhurried movements in the distance. Fine changes near the edges.
    const bed=[D.bass,D.mid,D.high,D.body,D.pan],air=[D.bass,D.accent,D.high,D.height,D.pan];
    for(let i=0;i<5;i++){
      skyMusic[i]=smooth(skyMusic[i],bed[i],dt,[1.55,1.25,1.8,2.3,2.1][i]);
      driftMusic[i]=smooth(driftMusic[i],air[i],dt,[.78,.14,.36,.94,.88][i]);
    }
    for(const l of layers)tickLayer(l,dt,units,rate,downbeat);
    if(arrangement!==ornaments.prefs.count){
      arrangementGain=Math.max(0,arrangementGain-dt/.23);
      if(!arrangementGain)arrangement=ornaments.prefs.count;
    }else arrangementGain=Math.min(1,arrangementGain+dt/.52);
  }

  // Keep two independent paths beside each speaker and a second pair above the
  // tape and rack. The innermost point of every path is outside the center third.
  function orbit(i,count,phase,music,speed){
    const seed=[.52,3.36,5.72,1.83][i],sign=i%2?1:-1;
    const t=phase*[.74,.93,.62,.81][i]+seed;
    const u=.68*Math.sin(.57*t+seed)+.32*Math.cos(t*.29)+.12*music[4]*speed;
    const v=.68*Math.cos(.51*t+seed*.65)+.32*Math.sin(t*.37)-.15*music[3]*speed;
    const far=i>=2;
    let x,y;
    if(portrait.matches){
      x=.5+sign*((far?.36:.305)+.044*u+depth*(far?.026:.098));
      y=skyY+(far?-.54:.56)*skyH+.23*skyH*v-(far?0:.09*depth);
    }else{
      x=.5+sign*((far?.386:.234)+(far?.046:.058)*u+depth*(far?.011:.089));
      y=(far?.225:.302)+(far?.055:.136)*v+(far?0:.12*depth);
    }
    const z=-.45+1.54*Math.sin(t*.37+seed*.6)+.53*Math.sin(t*.47)+.52*music[0]*speed;
    const r=(portrait.matches?.54:.59)*(far?.74:1)*(count>2?.86:1);
    const pos=at(x*S.w,y*S.h);
    return {x:pos[0],y:pos[1],z,r,t,seed};
  }
  function threadProgram(layer,shader,w,h,steps,V){
    gl.useProgram(shader.p);gl.bindVertexArray(progs.empty);
    const u=shader.u;
    gl.uniform2f(u.resolution,w,h);gl.uniform1i(u.pattern,layer.live);
    gl.uniform1f(u.steps,steps);gl.uniformMatrix4fv(u.camera,false,V);
    return u;
  }
  function drawVisitors(w,h,V){
    const l=ornaments,p=l.prefs;
    if(l.opacity*p.amount<=.001)return;
    const steps=l.live===4?144:76;
    const u=threadProgram(l,progs.ornaments,w,h,steps,V),a=driftMusic;
    const move=Math.min(1,p.speed*3);
    gl.uniform4f(u.sound,a[0]*move,a[1]*move,a[2],a[3]*move);
    gl.blendFunc(gl.ONE,gl.ONE);
    for(let i=0;i<arrangement;i++){
      const path=arrangement===1?l.live%2:i;
      const {x,y,z,r,t,seed}=orbit(path,arrangement,l.phase,a,move);
      gl.uniform3f(u.anchor,x,y,z);gl.uniform1f(u.phase,t);
      gl.uniform1f(u.seed,seed);gl.uniform1f(u.radius,r);
      const life=ease(arrangementGain)*ease(clamp((l.opacity-.09*i)/(1-.09*i)));
      gl.uniform1f(u.amount,p.amount*life*(.71+.033*z+.11*a[2])*(l.live===4?.65:1));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(steps+1),l.counts[l.live]);
    }
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  function drawBackdrop(w,h,V){
    // Compose directly behind the 3D pass. A central fade never darkens the sky.
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const l=background,p=l.prefs;
    if(l.opacity*p.amount<=.001)return;
    const steps=288,u=threadProgram(l,progs.background,w,h,steps,V),a=skyMusic;
    const move=Math.min(1,p.speed*3);
    gl.uniform4f(u.windowPane,0,(.5-skyY)*S.h/100,(portrait.matches?.48:.33)*S.w/100,skyH*S.h/100);
    gl.uniform1f(u.phase,l.phase);gl.uniform1f(u.amount,p.amount*l.opacity);
    gl.uniform4f(u.sound,a[0]*move,a[1]*move,a[2],a[3]);gl.uniform1f(u.stereo,a[4]*move);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(steps+1),l.counts[l.live]);
  }




  // The painting has different framing on phones. Keep the apparition in the
  // exposed part of the night sky, including when the top of the image is cropped.
  let skyY=.17,skyH=.19,scale=.54;
  function frameRoom(){
    if(portrait.matches){
      const crop=clamp(-canvas.parentElement.offsetTop/Math.max(1,canvas.clientHeight),0,.43);
      skyY=(crop+.59)*.5;skyH=(.59-crop)*.5;
      scale=Math.min(.86,skyH*S.h/310);
    }else{
      skyY=.179;skyH=.18;scale=.51;
    }
  }

  // The featured performer is the only mesh allowed in the center.
  const fold=x=>1-Math.abs((x%2)-1);
  function figure(V){
    const weight=lead.opacity*lead.prefs.amount;
    if(weight<.003)return;
    const k=roster[lead.live][0],speed=lead.prefs.speed,t=clock;
    const m=.24+.76*speed;
    const bass=m*D.bass,treble=D.high,beat=D.accent*m,lift=(D.height-.38*D.level)*m;
    const lean=.21*Math.sin(t*.31)+.46*D.pan*m,breathe=Math.sin(swell);
    // The far end is the original window. At the near end the model floats
    // in front of the TV and boombox, just clear of the sequencer controls.
    const tall=portrait.matches,serpent=k==='serpent';
    const front=tall?(serpent?1.035:1.29):(serpent?.918:.963);
    const spread=mix(scale,front,depth);
    const volume=(1+.045*D.body+.016*breathe)*spread;
    const anchorY=mix(skyY+.012,tall?(serpent?.643:.594):.38,depth);
    const distance=mix(-1.72,1.72,depth);
    let [cx,cy]=at(.504*S.w,anchorY*S.h);
    if(!tall){
      // Check both upper corners of the projected carving. A strong camera
      // tilt can otherwise lift just one head through the top of the window.
      const fit=1-distance/15,z=distance+.64*spread*fit,ceiling=.88;
      const extent=serpent?3.65:1.65,height=serpent?2.20:2.5;
      for(const sign of [-1,1]){
        const x=(cx+sign*extent*spread)*fit;
        const high=(ceiling*(V[3]*x+V[11]*z+V[15])-V[1]*x-V[9]*z-V[13])/(V[5]-ceiling*V[7]);
        cy=Math.min(cy,high/fit-height*spread);
      }
    }
    const ox=.16*Math.sin(t*.39)+.28*D.pan*m,oy=.09*Math.sin(t*.5)+.42*lift;
    const light=.83+.25*D.level+.22*treble;
    const paint=(pos,rot,size,opts)=>{
      const z=distance+pos[2]*spread,fit=1-distance/15;
      const center=[cx*(1-z/15)+pos[0]*spread*fit,cy*(1-z/15)+pos[1]*spread*fit,z];
      draw(k,center,rot,size*volume*fit,{near:2,back:.08,span:.5,bright:light,
        glow:.04+.32*treble+.12*beat,alpha:weight*1.32,fade:0,...opts});
    };
    const helix=k==='dna',hue=.06*Math.sin(t*.12)+.08*lift+.04*treble;
    if(serpent){
      const pan=D.pan*m;
      paint([ox*.43,oy*.62+.055*Math.sin(t*.68),.08+.17*breathe],
        [.059*Math.sin(t*.52),.16*Math.sin(t*.32)+.26*pan,.039*Math.sin(t*.42)+.069*pan],1,
        {kind:2,spin:current,gust:bass,gaze:[pan,lift],open:.027+.038*breathe+.218*beat,
         glow:.055+.34*treble+.15*beat,bright:1.07+.18*D.level,back:0,block:.98,wob:.18});
    }else if(k==='mourner'||k==='reacher'){
      paint([ox,oy-.55+.21*lift,0],[.045*Math.sin(t*.41),lean*1.9,.06*Math.sin(t*.35)],1.55,
        {kind:1,solid:true,frame:fold(cloth),twist:.53+.18*Math.sin(t*.21)+.41*bass,gust:.12+.7*beat+.17*D.mid,hue:(k==='mourner'?.54:.79)+hue,span:.35,bright:light*.94});
    }else if(['lily','passion','peony'].includes(k)){
      const petal=clamp(.51+.13*breathe+.37*bass+.15*D.mid+.12*beat);
      paint([ox,oy-(k==='lily'?.9:.5),0],[.84+.17*Math.sin(t*.33)+.14*beat,spin*.77+.33*lean,-lean*.5],2.03,
        {frame:ease(petal),hue:({lily:.91,passion:.58,peony:.012})[k]+hue+.16*lift,span:.47,back:k==='lily'?.28:.10,
         pulse:(grain*1.7)%1.45,bright:light*1.2,glow:.09+.45*treble});
    }else if(helix){
      paint([ox,oy,0],[.12*Math.sin(t*.3),.15*Math.sin(t*.57),.39+.46*lean],.351,
        {kind:3,spin:spin*2.5,hue:.56+hue+.21*lift,span:.67,back:.32,bright:light*1.22});
    }else if(k==='life'||k==='metatron'){
      paint([ox,oy,-.6],[.24*Math.sin(t*.43),lean*1.46,.11*Math.sin(t*.3)],1.60*(1+.15*bass),
        {kind:4,open:k==='metatron'?1:0,spin:spin*2.4,hue:(k==='life'?.1:.62)+hue+.13*lift,
         grow:k==='life'?clamp(.86+.21*beat+.14*D.mid+.05*breathe):1,pulse:(grain*2.7)%1.5,near:0,bright:light*.76});
    }else if(k==='astrolabe'){
      paint([ox,oy,-.2],[-.20+.12*Math.sin(t*.38),lean*1.52,.08*Math.sin(t*.28)],1.59*(1+.11*bass),
        {kind:5,spin:spin*1.4,hue:.09+.06*Math.sin(t*.16)+.05*treble,span:.45,near:0,bright:light*.70,pulse:(grain*2.2)%1.53});
    }else if(k==='nautilus'){
      const a=-spin*.57;
      paint([ox+.49*Math.cos(a),oy+.49*Math.sin(a),0],[.23+.21*Math.sin(t*.31),.58+lean,a],2.45*(1+.15*bass),
        {hue:.02+hue,solid:true,span:.47,bright:light*1.1});
    }else if(k==='eye'){
      const blink=ease(clamp((Math.cos(t*.55)-.97)/.03));
      paint([ox,oy,0],[.02,lean*.55,0],1.54,
        {kind:6,near:0,open:clamp(.65+.38*bass+.15*D.mid-.47*blink),gaze:[lean*.49,.16*Math.sin(t*.4)+.31*lift],spin:spin*3,
         hue:.46+hue,span:.55,glow:.42*treble+.40*beat,bright:light*.79});
    }else if(k==='filigree'){
      paint([ox,oy-.72,0],[.14*Math.sin(t*.3),lean*1.25,.17*Math.sin(t*.21)],1.54*(1+.11*bass),
        {hue:.08+hue+.18*lift,span:.46,near:0,grow:clamp(.79+.17*D.body+.09*breathe+.17*beat),pulse:(spin*.84)%1.35,bright:light*.9});
    }else if(k==='skull'){
      paint([ox,oy+.11,bass*.88],[.13+.24*lift+.07*breathe,lean*2.3,.09*Math.sin(t*.37)],2.06,
        {kind:8,hue:.51+hue,span:.34,solid:true,glow:.39*beat+.25*treble,block:.93});
    }else if(k==='bulb'){
      paint([ox,oy,0],[t*.17,spin*.63+lean,grain*.28],1.88*(1+.13*bass),
        {kind:7,gust:.22+.64*beat,hue:.88+hue+.11*lift,span:.77,solid:true,bright:light*.83});
    }
  }
  function render(){
    resize();
    frameRoom();readEffects(timeOf());colorFromStudio();
    // The room camera and all three layers share a vanishing point and parallax.
    const {w,h}=targets,aw=S.w/100,ah=S.h/100;
    const flat=M4.mul(M4.persp(2*Math.atan(ah/30),aw/ah,1,60),new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,-15,1]));
    const lean=!portrait.matches&&window.SolidStudio?.lean,V=lean?M4.mul(flat,lean):flat;
    gl.bindFramebuffer(gl.FRAMEBUFFER,targets.ms);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(progs.form.p);U=progs.form.u;
    gl.uniformMatrix4fv(U.uV,false,V);gl.uniform3f(U.uEye,0,0,15);gl.uniform1f(U.uT,clock);gl.uniform2f(U.uRes,w,h);
    gl.uniform4f(U.uArt,0,0,S.w/w,S.h/h);gl.uniform1fv(U.uSpec,spec);
    figure(V);
    drawVisitors(w,h,V);
    gl.useProgram(progs.mote.p);gl.bindVertexArray(progs.empty);
    const mu=progs.mote.u;gl.uniformMatrix4fv(mu.uV,false,V);gl.uniform1f(mu.uT,clock*.7);
    const dust=background.prefs.amount*background.opacity;
    gl.uniform1f(mu.uHi,dust*(.13+D.high*.38));gl.uniform1f(mu.uLo,dust*D.bass*.34);gl.uniform1f(mu.uBurst,dust*.08*D.accent);
    gl.uniform1f(mu.uPx,Math.max(1,h/800));gl.uniform2f(mu.uSpan,aw*1.15,ah*1.14);if(background.prefs.on&&background.prefs.amount>0)gl.drawArrays(gl.POINTS,0,280);
    gl.disable(gl.BLEND);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,targets.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,targets.flat.f);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    // Keep the peripheral afterglow running when the central figure changes.
    const k=shown?Math.exp(-frameTime/(.075+.18*D.body)):0;
    pass(progs.trail,targets.b,{a:targets.flat,b:targets.a},u=>{gl.uniform1f(u.uK,k);gl.uniform1f(u.uT,clock);gl.uniform2f(u.uD,1/w,1/h);});
    [targets.a,targets.b]=[targets.b,targets.a];
    let src=targets.flat;
    for(const m of targets.mips){const s=src;pass(progs.down,m,{a:s},u=>{gl.uniform2f(u.uD,1/s.w,1/s.h);gl.uniform1f(u.uK,s===targets.flat?.25:0);});src=m;}
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    for(let i=targets.mips.length-1;i>0;i--){const s=targets.mips[i];pass(progs.up,targets.mips[i-1],{a:s},u=>{gl.uniform2f(u.uD,1/s.w,1/s.h);gl.uniform1f(u.uK,.72);});}
    gl.disable(gl.BLEND);
    drawBackdrop(w,h,V);
    pass(progs.final,null,{a:targets.flat,z:targets.a,b:targets.mips[0],w:targets.mips[4]},u=>{
      gl.uniform1f(u.uT,clock);gl.uniform2f(u.uRes,w,h);gl.uniform1f(u.uChrom,.00098+.001*D.high);
      gl.uniform1f(u.uGlitch,0);gl.uniform1f(u.uLofi,0);gl.uniform1f(u.uCrush,0);gl.uniform1f(u.uPower,1.04);
    });
    gl.disable(gl.BLEND);
  }


  // The moon opens a small mixer in the room. No extra transport or view.
  function setMenu(menu,items,value){
    menu.replaceChildren(...items.map(([label,id])=>new Option(label,String(id))));
    menu.value=value;
  }
  function describeFigure(){
    const entry=roster[lead.live];
    $('veilMapName').textContent=entry[1];
    $('veilMap').replaceChildren(...entry.slice(2).map((name,i)=>{
      const row=document.createElement('div'),label=document.createElement('span'),bar=document.createElement('i');
      label.textContent=['Bass','Accents','Treble',secondsMode?'Tone':'Pitch','Stereo'][i];
      row.append(label,bar,name);return row;
    }));
  }
  function syncLayer(l){
    const id=l.id,p=l.prefs,b=$(id+'Key');
    b.setAttribute('aria-pressed',String(p.on));b.textContent=p.on?'On':'Off';
    $(id+'Name').value=l.transition&&!l.transition.auto?l.transition.next:l.live;
    const times=secondsMode?l.seconds:l.bars;
    setMenu($(id+'Rate'),[['Hold',-1],...times.map((t,i)=>[t+(secondsMode?' sec':' bars'),i])],p.cycle?p.pace:-1);
    $(id+'Speed').value=p.speed;$(id+'Light').value=p.amount;
    $(id+'Row').classList.toggle('bypassed',!p.on);
    for(const c of $(id+'Row').querySelectorAll('select,input,#apVoices button'))c.disabled=!p.on;
    if(l===lead)describeFigure();
    if(l===ornaments){
      for(const btn of $('apVoices').children)btn.setAttribute('aria-pressed',String(+btn.textContent===p.count));
    }
  }
  function listenLayers(){
    restoreLayers();
    depth=lead.prefs.depth;
    const position=$('apDepth');position.value=depth;
    position.oninput=()=>{lead.prefs.depth=+position.value;saveLayers();};
    for(const l of layers){
      const id=l.id,p=l.prefs;
      setMenu($(id+'Name'),l.names.map((name,i)=>[name,i]),p.choice);
      $(id+'Key').onclick=()=>{
        p.on=!p.on;
        if(l.transition&&!l.transition.auto)l.live=l.transition.next;
        l.transition=null;l.rise=.7;resetLayer(l);syncLayer(l);saveLayers();
      };
      $(id+'Name').onchange=e=>{
        p.choice=+e.target.value;resetLayer(l);choose(l,p.choice,false);saveLayers();
      };
      $(id+'Rate').onchange=e=>{
        const i=+e.target.value;p.cycle=i>=0;if(p.cycle)p.pace=i;
        resetLayer(l);p.choice=l.transition?.next??l.live;saveLayers();
      };
      $(id+'Speed').oninput=e=>{p.speed=+e.target.value;saveLayers();};
      $(id+'Light').oninput=e=>{p.amount=+e.target.value;saveLayers();};
    }
    for(const btn of $('apVoices').children)btn.onclick=()=>{
      ornaments.prefs.count=+btn.textContent;syncLayer(ornaments);saveLayers();
    };
    restartLayers();
  }
  const inRoom=()=>document.body.dataset.view==='home'&&!document.body.classList.contains('haunt-open');
  function mountUI(){
    const photo=$('wideGear').parentNode;
    canvas=document.createElement('canvas');canvas.id='ghostVeil';canvas.setAttribute('aria-hidden','true');photo.append(canvas);
    const key=document.createElement('button');key.type='button';key.id='veilKey';key.title='Apparitions (L)';key.setAttribute('aria-label','Apparitions');key.setAttribute('aria-keyshortcuts','L');
    key.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M15.5 3.6a8.9 8.9 0 1 0 5 12.3A7.6 7.6 0 0 1 15.5 3.6Z"/></svg>';key.setAttribute('aria-expanded','false');key.setAttribute('aria-controls','veilPlate');
    const plate=document.createElement('section');plate.id='veilPlate';plate.hidden=true;plate.setAttribute('aria-label','Apparitions');
    plate.innerHTML=`<div class="veilHeader">
        <strong>Apparitions</strong>
        <button type="button" id="veilOn" role="switch" aria-label="Apparitions on or off"></button>
        <button type="button" id="veilClose" aria-label="Close apparition controls">×</button>
      </div>
      <label id="veilLevel">Strength<input type="range" min=".1" max="1" step=".01" id="veilPower"></label>
      <section class="apLayer" id="apLeadRow" aria-label="Center layer">
        <div class="apLayerTitle"><b>Center</b><button id="apLeadKey" aria-pressed="true" aria-label="Center on or off">On</button></div>
        <div class="apLayerPair">
          <select id="apLeadName" aria-label="Central figure"></select>
          <select id="apLeadRate" aria-label="Central figure timing"></select>
        </div>
        <div class="apSliders">
          <label>Motion<input type="range" min="0" max="1" step=".01" id="apLeadSpeed" aria-label="Center motion"></label>
          <label>Glow<input type="range" min="0" max="1" step=".01" id="apLeadLight" aria-label="Center glow"></label>
        </div>
        <label id="apDepthRow">Window<input type="range" min="0" max="1" step=".01" id="apDepth" aria-label="Central figure depth from window to deck">Deck</label>
      </section>
      <section class="apLayer" id="apSkyRow" aria-label="Background layer">
        <div class="apLayerTitle"><b>Background</b><button id="apSkyKey" aria-pressed="true" aria-label="Background on or off">On</button></div>
        <div class="apLayerPair">
          <select id="apSkyName" aria-label="Background pattern"></select>
          <select id="apSkyRate" aria-label="Background timing"></select>
        </div>
        <div class="apSliders">
          <label>Drift<input type="range" min="0" max="1" step=".01" id="apSkySpeed" aria-label="Background drift"></label>
          <label>Light<input type="range" min="0" max="1" step=".01" id="apSkyLight" aria-label="Background light"></label>
        </div>
      </section>
      <section class="apLayer" id="apOrnRow" aria-label="Ornament layer">
        <div class="apLayerTitle"><b>Ornaments</b><button id="apOrnKey" aria-pressed="true" aria-label="Ornaments on or off">On</button></div>
        <div class="apLayerPair">
          <select id="apOrnName" aria-label="Ornamental figures"></select>
          <select id="apOrnRate" aria-label="Ornament timing"></select>
        </div>
        <div class="apSliders">
          <label>Drift<input type="range" min="0" max="1" step=".01" id="apOrnSpeed" aria-label="Ornament drift"></label>
          <label>Light<input type="range" min="0" max="1" step=".01" id="apOrnLight" aria-label="Ornament light"></label>
        </div>
        <div id="apCountRow"><span>Figures</span><div id="apVoices" role="group" aria-label="Number of ornamental figures">
          <button>1</button><button>2</button><button>3</button><button>4</button>
        </div></div>
      </section>
      <p id="apLayerHint">Play music and return to Studio. Hold keeps a design moving without switching to the next.</p>
      <details id="veilListen"><summary>What moves <b id="veilMapName"></b>?</summary>
        <div id="veilMap"></div>
      </details>`;
    document.body.append(plate);$('help').after(key);
    const lamp=()=>{
      $('veilOn').setAttribute('aria-checked',prefs.on);
      $('veilOn').textContent=prefs.on?'On':'Off';key.classList.toggle('lit',prefs.on);
      canvas.style.setProperty('--strength',prefs.power);
    };
    const position=()=>{
      if(plate.hidden)return;
      const anchor=key.getBoundingClientRect();
      plate.style.top=Math.max(6,anchor.bottom+5)+'px';
      plate.style.right=Math.max(8,innerWidth-anchor.right-25)+'px';
      plate.style.maxHeight=Math.max(100,innerHeight-anchor.bottom-16)+'px';
    };
    const toggle=on=>{
      plate.hidden=!on;key.setAttribute('aria-expanded',on);
      if(on){
        if($('roomPlate')&&!$('roomPlate').hidden)$('roomClose').click();
        position();$('veilOn').focus({preventScroll:true});
      }
    };
    key.onclick=()=>toggle(plate.hidden);
    $('veilClose').onclick=()=>{toggle(false);key.focus({preventScroll:true});};
    $('veilOn').onclick=()=>{prefs.on=!prefs.on;keep();lamp();};
    $('veilPower').value=prefs.power;
    $('veilPower').oninput=e=>{prefs.power=+e.target.value;keep();lamp();};
    addEventListener('resize',position);
    document.addEventListener('pointerdown',e=>{
      if(!plate.hidden&&!plate.contains(e.target)&&!key.contains(e.target))toggle(false);
    });
    document.addEventListener('keydown',e=>{
      if(!key.isConnected||!inRoom()||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.key==='Escape'&&!plate.hidden){$('veilClose').click();e.stopPropagation();e.preventDefault();}
      else if(!e.repeat&&e.key.toLowerCase()==='l'&&!e.target.closest?.('input,select,textarea,[contenteditable],dialog')&&!document.querySelector('dialog[open]')){
        key.click();e.stopPropagation();e.preventDefault();
      }
    },true);
    lamp();listenLayers();
  }


  /* ---------- playback in the wide room only ---------- */
  let shown=false,running=false,quietFor=0,slow=0,quick=0,meterTime=0;
  function showLight(on){
    if(shown===on)return;
    shown=on;canvas.classList.toggle('lit',on);
  }
  function stopLight(){
    showLight(false);
    if(!running)return;
    running=false;clearAudio();restartLayers();quietFor=0;
  }
  function tick(ms){
    if(failed)return;
    requestAnimationFrame(tick);
    if(!ready||!studio)return;
    const dt=Math.min(.12,(ms-last)/1000);if(dt<.012)return;last=ms;
    const room=inRoom();
    if(!room&&!$('veilPlate').hidden)$('veilClose').click();
    const seconds=!studio.playing&&playing();
    if(secondsMode!==seconds){secondsMode=seconds;restartLayers();}
    if(!prefs.on||document.hidden||!playing()){stopLight();return;}
    if(!running){running=true;quietFor=Infinity;lastTime=null;}
    // Keep listening behind the gear. Only the unobscured wide view draws pixels.
    const level=sample(dt);
    quietFor=level>.003?0:quietFor+dt;
    animateLayers(dt);
    if(!room||quietFor>2.4||!layers.some(l=>l.opacity*l.prefs.amount>.001)){showLight(false);return;}
    if(ms-meterTime>70&&$('veilListen').open&&!$('veilPlate').hidden){
      meterTime=ms;const values=[D.bass,D.accent,D.high,D.height,Math.abs(D.pan)];
      $('veilMap').querySelectorAll('i').forEach((bar,i)=>bar.style.setProperty('--signal',clamp(values[i])*100+'%'));
    }
    frameTime=mix(frameTime,dt,.16);
    try{render();showLight(true);}catch(e){unavailable(e);return;}
    // Leave headroom for audio and the solid room, then recover detail on quicker displays.
    slow=dt>.032?slow+1:Math.max(0,slow-.6);quick=dt<.020?quick+1:0;
    if(slow>34&&quality>.45){quality=Math.max(.45,quality*.81);slow=0;}
    if(quick>420&&quality<1){quality=Math.min(1,quality*1.12);quick=0;}
  }
  function unavailable(e){
    failed=true;canvas?.remove();$('veilKey')?.remove();$('veilPlate')?.remove();
    console.warn('Apparitions unavailable:',e);
  }
  async function wake(){
    try{
      mountUI();
      if(!window.DecompressionStream)throw new Error('This browser cannot display apparitions');
      await unpack();forms.serpent=makeSerpent();initGL();ready=true;
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;showLight(false);});
      canvas.addEventListener('webglcontextrestored',()=>{try{targets=null;initGL();ready=true;}catch(e){unavailable(e);}});
      document.addEventListener('visibilitychange',()=>{if(document.hidden)stopLight();});
      last=performance.now();requestAnimationFrame(tick);
    }catch(e){unavailable(e);}
  }
  window.GhostVeil={
    attach(s){studio=s;},
    note(midi,time,gate,v){cue({kind:'note',midi,time,gate,v});},
    hit(r,v,time){cue({kind:'hit',r,v,time});},
    hush(){events=events.filter(e=>e.time<=timeOf());lastTime=null;lastBeat=-1;},
    debug:{forms,spec,state:()=>({ready,failed,quality,idle:!shown,frameTime})}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wake);else wake();
})();
