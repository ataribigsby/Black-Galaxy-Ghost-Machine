'use strict';
// The Blender camera is at the origin, with distances in thousandths of a scene unit.
// Project the original render onto the solids. A reference depth pass identifies
// previously hidden surfaces, which use the object's own material instead.
function makeDrawerView(panel,drawer,pedal){
 const tape=drawer.querySelector('#drawerTape');
 const img=drawer.querySelector('img'),calm=matchMedia('(prefers-reduced-motion:reduce)');
 const canvas=document.createElement('canvas'),f=53/36,pivot=26.4;
 let draw,loading=false,failed=false,raf=0,last=0,x=0,y=0,tx=0,ty=0;
 function visible(){return panel.open&&!drawer.hidden&&!calm.matches}
 function renderMesh(buffer){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('WebGL 2 unavailable');
  const program=gl.createProgram();
  function shader(type,source){
   const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\n'+source);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 albedo;
    layout(location=2) in vec3 normal;
    uniform vec3 eye;
    out vec3 p,base,n;
    void main(){
      p=position*.001+vec3(0.,0.,26.);
      base=albedo;n=normal;
      vec3 q=p-vec3(0.,0.,26.4);
      float c=cos(eye.y),s=sin(eye.y);
      q.yz=mat2(c,s,-s,c)*q.yz;
      c=cos(eye.x);s=sin(eye.x);
      q.xz=mat2(c,s,-s,c)*q.xz;
      q.z+=26.4;
      gl_Position=vec4(q.xy*vec2(2.94444444,4.71111111)*eye.z,2.*q.z-45.,q.z);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec3 p,base,n;
    uniform sampler2D photo;
    uniform highp sampler2D depths;
    uniform bool reference;
    out vec4 color;
    void main(){
      if(reference){color=vec4(0.);return;}
      vec2 uv=.5+p.xy/p.z*vec2(1.47222222,2.35555556);
      float z=22.5/(1.5-texture(depths,uv).r);
      vec3 lit=base*(.40+.4*max(0.,dot(n,normalize(vec3(-.55,.65,-.7)))));
      // Continue the felt grain under the equipment as its silhouette moves.
      if(distance(base,vec3(56.,64.,68.)/255.)<.005){
        float grain=fract(52.982*fract(dot(floor(uv*vec2(1920.,1200.)),vec2(.06711,.00584))))-.5;
        lit=mix(vec3(.21,.16,.116),vec3(.089,.13,.17),uv.x)+grain*.055;
        lit*=mix(.84,.52,smoothstep(.2,1.5,p.z-z));
      }
      vec3 baked=texture(photo,vec2(uv.x,1.-uv.y)).rgb;
      color=vec4(mix(baked,lit,smoothstep(.045,.16,p.z-z)),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform=k=>gl.getUniformLocation(program,k),eye=uniform('eye');
  const length=new DataView(buffer).getUint32(0,true),indices=new Uint32Array(buffer,4+length);
  for(const [kind,data] of [[gl.ARRAY_BUFFER,new Uint8Array(buffer,4,length)],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
   gl.bindBuffer(kind,gl.createBuffer());gl.bufferData(kind,data,gl.STATIC_DRAW);
  }
  for(const [i,type,offset] of [[0,gl.SHORT,0],[1,gl.UNSIGNED_BYTE,6],[2,gl.BYTE,9]]){
   gl.vertexAttribPointer(i,3,type,i!==0,12,offset);gl.enableVertexAttribArray(i);
  }
  function texture(filter){
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
   for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,filter);
   return t;
  }
  const w=img.naturalWidth,h=img.naturalHeight,depth=texture(gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth pass unavailable');
  texture(gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.enable(gl.DEPTH_TEST);
  function pass(a,b,k,width,height){
   gl.viewport(0,0,width,height);gl.uniform3f(eye,a,b,k);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
  }
  gl.uniform1i(uniform('reference'),1);pass(0,0,1,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.uniform1i(uniform('depths'),1);gl.uniform1i(uniform('reference'),0);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Could not project the drawer');
  return (a,b,k)=>{
   const size=Math.min(w,Math.round(img.offsetWidth*devicePixelRatio));
   if(canvas.width!==size){canvas.width=size;canvas.height=Math.round(size*h/w)}
   pass(a,b,k,canvas.width,canvas.height);
  };
 }
 function paint(){
  const k=1+.32*Math.abs(x)+.46*Math.abs(y);
  draw(x,y,k);
  // Project the pedal's top plane into the button's local coordinate system.
  const w=img.offsetWidth,h=img.offsetHeight;
  function point(u,v,left,top){
   const a=(u-.5)/f,b=(.5-v)/(1.6*f),d=22.78/(.895-.447*b);
   const Y=b*d*Math.cos(y)-(d-pivot)*Math.sin(y),Z=b*d*Math.sin(y)+(d-pivot)*Math.cos(y);
   const X=a*d*Math.cos(x)-Z*Math.sin(x),depth=pivot+a*d*Math.sin(x)+Z*Math.cos(x);
   return [w*(.5+f*k*X/depth-left),h*(.5-1.6*f*k*Y/depth-top)];
  }
  function place(button,u,v,width,height){
   const [a,b]=point(u,v,u,v),[c,d]=point(u+width,v,u,v),[e,g]=point(u,v+height,u,v);
   button.style.transform='matrix('+[(c-a)/(width*w),(d-b)/(width*w),(e-a)/(height*h),(g-b)/(height*h),a,b].join(',')+')';
  }
  place(pedal,.295,.247,.4,.51);
  place(tape,.10,.25,.22,.26);
 }
 function frame(now){
  raf=0;if(!visible()||!draw)return;
  const ease=1-Math.exp(-9*Math.min(.05,(now-last)/1000));last=now;
  x+=(tx-x)*ease;y+=(ty-y)*ease;
  if(Math.abs(tx-x)+Math.abs(ty-y)>.00018)raf=requestAnimationFrame(frame);
  else{x=tx;y=ty}
  if(!x&&!y){canvas.hidden=true;pedal.style.transform=tape.style.transform='';return}
  paint();canvas.hidden=false;
 }
 function schedule(){if(!raf&&visible()&&draw)raf=requestAnimationFrame(frame)}
 function reset(){
  cancelAnimationFrame(raf);raf=last=x=y=tx=ty=0;
  canvas.hidden=true;pedal.style.transform=tape.style.transform='';
 }
 async function prepare(){
  if(draw||loading||failed)return;
  loading=true;
  try{
   const bytes=Uint8Array.from(atob(window.drawerMesh),ch=>ch.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   const [data]=await Promise.all([new Response(stream).arrayBuffer(),img.decode()]);
   draw=renderMesh(data);canvas.hidden=true;img.after(canvas);schedule();
  }catch(error){failed=true;console.warn('Using the still drawer',error)}
  finally{loading=false}
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();reset();draw=null});
 canvas.addEventListener('webglcontextrestored',()=>{if(visible())prepare()});
 window.addEventListener('pointermove',e=>{
  if(!visible()||e.pointerType==='touch')return;
  let range=20,sign=1;
  try{range=+localStorage.getItem('lid-range')||20;sign=localStorage.getItem('lid-sign')==='-1'?-1:1}catch{}
  const half=Math.max(4,Math.min(24,range))*Math.PI/360*sign;
  tx=(1-2*e.clientX/innerWidth)*half;ty=(2*e.clientY/innerHeight-1)*half*.78;
  prepare();schedule();
 },{passive:true});
 function centre(){tx=ty=0;schedule()}
 document.documentElement.addEventListener('pointerleave',centre);
 window.addEventListener('blur',centre);
 window.addEventListener('resize',schedule);
 panel.addEventListener('close',reset);calm.addEventListener('change',reset);
 return reset;
}
