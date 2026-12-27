'use strict';
// STRANGE DAYLIGHT, the mastering set: its knobs and recipes, then its entry in the rack, the desert window, and its panel.
// Its sound is in effect-daylight-dsp.js. The hardware is a Blender render, made in strange-daylight/.
// It has two sides. In the Lab they are two modules, 'daylight' on Master and 'daydrums' on Drums, that share one
// card and one panel. The `only`, `last`, `late` and `partOf` marks below are rules in effects-model.js.
const Daylight=(()=>{
  const clamp=v=>Math.max(0,Math.min(1,v)),pc=v=>Math.round(v*100)+'%',db=v=>{const d=Math.round((v-.5)*48)/2;return (d>0?'+':'')+d+' dB';};
  const ms=t=>t<10?t.toFixed(1)+' ms':t<1000?Math.round(t)+' ms':(t/1000).toFixed(1)+' s';
  // What each knob, from 0 to 1, stands for.
  const real={threshold:v=>-40+40*v,ratio:v=>20**v,attack:v=>.1*1000**v,release:v=>40*25**(Math.min(v,.96)/.96),knee:v=>v*18,makeup:v=>v*12,guard:v=>v<.03?5:40+v*210,loud:v=>v*14,
    mix:v=>v*.2,decay:v=>.4+v*2.1,pre:v=>v*60,lowcut:v=>100+v*400,hicut:v=>4000+v*10000,tail:v=>.5+v*v*7.5};
  // key: name, its words, x, y and size on the panel, its row, where it starts, what it does
  const KNOBS={
    lows:['Lows',db,860,325,42,'base',.5,'Bass, below about 120 Hz'],mids:['Mids',db,1051,325,42,'base',.5,'The middle, where voices and most melodies sit'],highs:['Highs',db,1242,325,42,'base',.5,'Sparkle and air, above about 7 kHz'],
    warmth:['Warmth',pc,1492,325,42,'base',.2,'Tape-style rounding that adds body'],width:['Width',v=>v<.03?'Mono':pc(v*2),1683,325,42,'base',.5,'How far the song spreads left and right. The bass stays in the middle'],loud:['Loudness',v=>'+'+real.loud(v).toFixed(1)+' dB',1874,325,42,'base',.3,'Raises the whole song toward a ceiling it can’t cross'],
    threshold:['Threshold',v=>Math.round(real.threshold(v))+' dB',1022,572,38,'base',.65,'The line. Anything louder gets turned down'],ratio:['Ratio',v=>real.ratio(v).toFixed(real.ratio(v)<10?1:0)+' : 1',1150,572,38,'base',.231,'How hard it is turned down'],attack:['Attack',v=>ms(real.attack(v)),1278,572,38,'base',.826,'How fast it reacts. Slower lets the snap of a drum through'],
    release:['Release',v=>v>.96?'Auto':ms(real.release(v)),1406,572,38,'base',1,'How fast it lets go. All the way up is Auto, which follows the music'],knee:['Knee',v=>Math.round(real.knee(v))+' dB',1534,572,38,'base',.333,'Low grabs suddenly, high eases in'],makeup:['Makeup',v=>'+'+real.makeup(v).toFixed(1)+' dB',1662,572,38,'base',.08,'Brings the volume back up afterward'],
    cmix:['Mix',pc,1790,572,38,'base',1,'Blends the squeezed sound with the original'],guard:['Bass guard',v=>v<.03?'Off':Math.round(real.guard(v)/5)*5+' Hz',1918,572,38,'base',.24,'Bass below this can’t make the whole song duck'],
    mix:['Mix',v=>Math.round(v*20)+'%',1000,819,42,'rev',.4,'How much reverb you hear, up to 20%'],decay:['Decay',v=>real.decay(v).toFixed(1)+' s',1176,819,42,'rev',.45,'How long it rings'],size:['Size',v=>['Booth','Room','Studio','Chamber','Hall'][Math.min(4,Math.floor(v*5))],1352,819,42,'rev',.5,'The kind of room'],
    pre:['Pre-delay',v=>Math.round(real.pre(v))+' ms',1528,819,42,'rev',.35,'A tiny gap before the reverb, which keeps the original clear'],lowcut:['Low cut',v=>Math.round(real.lowcut(v)/10)*10+' Hz',1704,819,42,'rev',.3,'Keeps bass out of the reverb'],hicut:['High cut',v=>(real.hicut(v)/1000).toFixed(1)+' kHz',1880,819,42,'rev',.5,'Softens the top of the reverb'],
    eclipse:['Amount',v=>v>.8?'Totality':pc(v),1000,1066,42,'ecl',.45,'How loud the ghosts are. The last stretch is Totality: the song dims and they take over'],catch_:['Catch',v=>v<.34?'Only peaks':v<.67?'Loud hits':'Most hits',1176,1066,42,'ecl',.5,'How loud a moment has to be to leave a ghost'],tail:['Tail',v=>real.tail(v).toFixed(1)+' s',1352,1066,42,'ecl',.45,'How long the ghosts last'],shade:['Darkness',pc,1528,1066,42,'ecl',.65,'How muffled the ghosts are'],
    amount:['Amount',pc,625,1120,36,'base',1,'How strongly the time of day changes the sound']};
  const SWITCHES={rev:['Reverb',0],ecl:['Eclipse',0],pitch:['Pitch',0]};
  // THE STRANGE HALF. Each stop is a full recipe; whatever it leaves out stays where the daytime knobs are.
  const X=[[19.5,'Blacklight Lounge',{lows:.6,mids:.44,highs:.58,warmth:.62,width:.72,threshold:.5,ratio:.37,attack:.86,release:.55,knee:.7,makeup:.3,rev:1,mix:.75,decay:.6,size:.5,pre:.6,ecl:1,eclipse:.45,catch_:.6,tail:.5,shade:.45,pitch:1}],
    [21,'Numbers Station',{lows:.12,mids:.84,highs:.14,warmth:.92,width:0,loud:.6,threshold:.25,ratio:.72,attack:.3,release:.3,knee:.1,makeup:.7,cmix:1,guard:0,rev:1,mix:.5,decay:.1,size:.05,pre:0,lowcut:1,hicut:0,ecl:0}],
    [22.5,'Hangar 18',{lows:.62,mids:.4,highs:.6,warmth:.55,width:.8,threshold:.2,ratio:.85,attack:.72,release:.12,knee:0,makeup:.85,cmix:.55,guard:.4,rev:1,mix:1,decay:1,size:1,pre:.8,ecl:1,eclipse:.3,catch_:.3,tail:.6,shade:.8,pitch:0}],
    [24,'First Contact',{lows:.74,mids:.36,highs:.72,warmth:1,width:.95,loud:.95,threshold:.15,ratio:1,attack:.1,release:.05,knee:0,makeup:1,cmix:1,guard:.1,rev:1,mix:.8,decay:.8,size:.9,ecl:1,eclipse:1,catch_:1,tail:.8,shade:.9,pitch:1}],
    [25.5,'Men in Black',{lows:.58,mids:.47,highs:.53,warmth:.35,width:.56,loud:.62,threshold:.52,ratio:.3,attack:.8,release:1,knee:.55,makeup:.25,cmix:.85,guard:.35,rev:1,mix:.25,decay:.2,size:.3,pre:.2,ecl:0}],
    [27,'Missing Time',{lows:.42,mids:.4,highs:.36,warmth:.5,width:1,threshold:.4,ratio:.5,attack:1,release:.96,knee:1,makeup:.4,rev:1,mix:1,decay:1,size:1,pre:1,hicut:.15,ecl:1,eclipse:.78,catch_:.85,tail:1,shade:.7,pitch:0}],
    [28.5,'Weather Balloon',{lows:.3,mids:.5,highs:.78,warmth:.15,width:.9,threshold:.6,ratio:.25,attack:.7,release:.7,knee:.8,makeup:.2,rev:1,mix:.7,decay:.5,size:.7,pre:.5,lowcut:.8,hicut:1,ecl:1,eclipse:.25,catch_:.7,tail:.3,shade:.1,pitch:0}]];
  const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);},wrap=h=>{h%=24;return h<6?h+24:h;};
  // 0 by day, 1 under the blacklight. It takes over just past 6 PM and lets go just before 6 AM.
  const strange=h=>{h=wrap(h);return h<=18||h>=30?0:Math.min(smooth(18,18.5,h),1-smooth(29.5,30,h));};
  function recipe(p){
    const h=wrap(p.hour),n=strange(h);if(!n)return null;
    let i=0;while(i<X.length-1&&h>X[i+1][0])i++;
    const j=Math.min(i+1,X.length-1),f=i===j||h<X[0][0]?0:smooth(.25,.75,(h-X[i][0])/(X[j][0]-X[i][0]));
    return {a:X[i],b:X[j],f,n,name:X[f<.5?i:j][1]};
  }
  // Where every knob stands right now. The player's own settings are never changed by the night: they wait
  // underneath, and `touch` holds the knobs moved by hand until the night is over.
  function eff(p){
    const r=recipe(p),out={...p};if(!r)return out;
    for(const k of [...Object.keys(KNOBS),...Object.keys(SWITCHES)]){
      if(k==='amount')continue;
      const d=p[k],a=r.a[2][k]??d,b=r.b[2][k]??d,w=r.n*p.amount;
      out[k]=p.touch[k]??(k in SWITCHES?(w<.5?d:r.f<.5?a:b):d+(a+(b-a)*r.f-d)*w);
    }
    return out;
  }
  function put(p,k,v){if(k!=='amount'&&strange(p.hour))p.touch={...p.touch,[k]:v};else p[k]=v;}
  function turn(p,hour){p.hour=(hour+48)%24;if(!strange(p.hour))p.touch={};}
  // THE DAY only colors the tone, the warmth and the width: [hour, lows, mids, highs in dB, warmth, width].
  const DAY=[[6,-1,0,2,0,.15],[12,0,.5,1.5,0,.05],[18,2,-.5,-2.5,.22,0]];
  function tint(p){
    const h=wrap(p.hour),n=(1-strange(h))*p.amount;
    if(h>18){const s=DAY[h<24?2:0];return s.slice(1).map(v=>v*n);}
    const i=h<12?0:1,f=(h-DAY[i][0])/6;return DAY[i].slice(1).map((v,q)=>(v+(DAY[i+1][q+1]-v)*f)*n);
  }
  const compare={on:false};                                    // Before / After. Never saved
  function sound(p,drums){
    const e=eff(p),t=tint(p),out={before:compare.on,limit:drums?0:1,lows:(e.lows-.5)*24+t[0],mids:(e.mids-.5)*24+t[1],highs:(e.highs-.5)*24+t[2],warmth:clamp(e.warmth+t[3]),width:Math.min(2,e.width*2+t[4]),auto:e.release>.96?1:0,
      cmix:e.cmix,size:e.size,eclipse:e.eclipse,catch_:e.catch_,shade:e.shade,rev:e.rev,ecl:e.ecl,pitch:e.pitch};
    for(const k in real)out[k]=real[k](e[k]);if(drums)out.loud=0;return out;
  }
  function clock(h){const m=Math.round(h*60)%1440,H=Math.floor(m/60);return (H%12||12)+':'+String(m%60).padStart(2,'0')+(H<12?' AM':' PM');}
  const mood=p=>recipe(p)?.name||(p.hour<9?'Airy and gentle':p.hour<15.5?'Bright and clear':'Warm and thick');
  return {clamp,real,KNOBS,SWITCHES,X,smooth,wrap,strange,recipe,eff,put,turn,sound,compare,clock,mood};
})();
(()=>{
  const {KNOBS,SWITCHES,clamp}=Daylight;
  // The drums start with a firmer grip and a smaller room.
  const DRUMS={threshold:.55,ratio:.463,attack:.667,release:.33,mix:.3,decay:.25,size:.3,catch_:.4,warmth:.25};
  const entry=(drums,more)=>({name:'Strange Daylight',short:'Daylight',tag:'Finishes the whole song, or just the drums',color:'#b9cf6a',maker:'Mastering set  /  SD–51',screen:'daylight',card:[],
    params:[['hour','AM/PM',0,24,.001,15,'']].concat(Object.entries(KNOBS).map(([k,[name,,,,,,start]])=>[k,name,0,1,.001,drums&&k in DRUMS?DRUMS[k]:start,'%']),Object.entries(SWITCHES).map(([k,[name,start]])=>[k,name,0,1,1,start,'bool'])),
    extra:{touch:{start:{},clean(v){const out={};if(v&&typeof v==='object')for(const k of [...Object.keys(KNOBS),...Object.keys(SWITCHES)])if(Object.hasOwn(v,k)&&Number.isFinite(v[k]))out[k]=k in SWITCHES?+(v[k]>=.5):clamp(v[k]);return out;}}},
    create(audio,params){const unit=audio.dsp('daylight',Daylight.sound(params,drums)),{update}=unit;unit.update=p=>update(Daylight.sound(p,drums));return unit;},...more});
  window.GhostModules.register({type:'daylight',...entry(false,{only:'master',last:true,single:true,sides:{drums:'daydrums',master:'daylight'}})});
  window.GhostModules.register({type:'daydrums',...entry(true,{name:'Strange Daylight (Drums)',only:'drums',late:true,partOf:'daylight'})});
})();

// THE WINDOW: an alien desert, drawn by the graphics card. The hour sets the sky, the big sun is the Master side,
// the small one the Drums, the shutters close as the compressor squeezes, and now and then somebody flies past.
const DaylightWindow=(()=>{
  const {wrap,strange,eff,real}=Daylight;
  // The sky's recipes. [hour, top, horizon, light, shade, glow]
  const O=[0,0,0],R=[[6,[.20,.25,.45],[.95,.55,.45],[.9,.5,.38],[.22,.18,.28],O],[7,[.25,.35,.54],[.98,.68,.52],[1.2,.75,.5],[.26,.23,.33],O],[12,[.14,.46,.58],[.80,.87,.76],[1.35,1.2,.92],[.30,.34,.38],O],[16.5,[.30,.33,.48],[1.0,.66,.34],[1.4,.82,.42],[.29,.23,.30],O],[18,[.20,.13,.32],[1.0,.38,.18],[1.1,.45,.2],[.22,.13,.25],O],
    [18.7,[.06,.0,.2],[.85,.04,.5],[.8,.1,.8],[.1,.02,.2],[.1,.6,.35]],[19.5,[.04,.0,.2],[.55,.02,.85],[.6,.08,1.1],[.07,.01,.2],[.12,1.,.55]],[21,[.0,.05,.07],[.04,.42,.24],[.15,.8,.42],[.01,.09,.08],[.85,1.,.08]],[22.5,[.10,.0,.10],[.9,.03,.22],[1.,.08,.4],[.14,.0,.12],[.08,.75,1.]],[24,[.0,.0,.09],[.06,.14,1.],[.2,.25,1.3],[.01,.02,.18],[1.,.08,.75]],[25.5,[.05,.0,.10],[.34,.0,.8],[.45,.1,1.],[.05,.0,.15],[.35,1.,.12]],[27,[.0,.10,.13],[.95,.25,.65],[1.2,.35,.75],[.14,.05,.2],[.06,1.,1.]],[28.5,[.04,.06,.25],[.12,.85,.75],[.35,1.,.85],[.04,.13,.2],[1.,.3,.85]],[29.4,[.14,.14,.38],[.7,.6,.6],[.8,.6,.6],[.16,.15,.26],[.4,.2,.3]],[30,[.20,.25,.45],[.95,.55,.45],[.9,.5,.38],[.22,.18,.28],O]];
  function sky(h){h=wrap(h);let i=0;while(i<R.length-2&&h>R[i+1][0])i++;const a=R[i],b=R[i+1],t=(h-a[0])/(b[0]-a[0]);return [1,2,3,4,5].map(n=>a[n].map((v,j)=>v+(b[n][j]-v)*t));}
  const F=`precision highp float;uniform vec2 res;uniform vec2 sunA,sunB;uniform vec3 top,hor,lit,shade,glow,ship;uniform float ea,eb,slat,beat,night,mist,wa,wb,tilt;uniform sampler2D ufo;
float H(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return N(p)*.55+N(p*2.1+7.)*.28+N(p*4.3+3.)*.17;}
float dunes(vec2 p){float w=N(p*.22)*3.4;float a=fract(p.y*.17+p.x*.09+w*.4);a=a<.72?smoothstep(0.,.72,a):1.-smoothstep(.72,1.,a);return a*.62*(.45+N(p*.13+4.))+N(p*.4)*.25;}
float land(vec2 p){float h=dunes(p);float m=N(p*vec2(.115,.09)+vec2(9.3,2.));float e=fb(p*.8)*.045;float mask=smoothstep(12.,19.,p.y)*(.35+.65*smoothstep(1.,7.,abs(p.x+1.)));h+=(smoothstep(.55,.575,m+e)*2.+smoothstep(.65,.67,m+e)*2.1)*mask;return h;}
vec3 star(vec2 q){vec2 g=q*34.,i=floor(g);float r=H(i);vec2 o=fract(g)-.5-(vec2(H(i+3.),H(i+8.))-.5)*.7;return mix(vec3(.9,.9,1.),glow*1.4,step(.93,r))*step(.8,r)*smoothstep(.1,.0,length(o))*(.4+.6*H(i+1.));}
void main(){vec2 uv=(gl_FragCoord.xy/res*2.-1.);vec3 ro=vec3(0.,2.05,0.),rd=normalize(vec3(uv.x*.62,uv.y*.62+.10,1.));
 float y=uv.y+.16;vec3 col=mix(hor,top,pow(clamp(y*.95,0.,1.),.62));col+=glow*night*.22*pow(N(vec2(uv.x*3.+N(uv*4.),uv.y*.6)),3.)*smoothstep(.0,.5,y);vec3 haze=col+vec3(1.,.8,.6)*lit*.12*exp(-length(uv-sunA)*3.);col+=star(uv)*night*smoothstep(.0,.5,y);
 vec2 q=uv-vec2(.42,.56);float pr=length(q);vec2 rq=mat2(.94,.34,-.34,.94)*q;float ring=length(rq*vec2(1.,4.2));vec3 pc=mix(col,mix(vec3(.72,.44,.62)*(.35+lit*.6),glow*.7+lit*.2,night),.32+.4*night);
 float body=smoothstep(.15,.143,pr)*(.45+.55*smoothstep(-.12,.13,dot(q,normalize(sunA-uv+.001))));col=mix(col,pc,body);float rr=smoothstep(.20,.21,ring)*smoothstep(.31,.30,ring)*(.6+.4*sin(ring*190.));if(rq.y<0.||pr>.147)col=mix(col,pc*1.35,rr*.6);
 for(int i=0;i<2;i++){vec2 s=i==0?sunA:sunB;float r=i==0?.15*(1.+beat*.05):.062*(1.+beat*.12),e=i==0?ea:eb,w=i==0?wa:wb;vec3 c=i==0?mix(vec3(1.,.93,.72),hor*1.25,.25):vec3(1.,.42,.22);vec3 cor=i==0?mix(lit,glow,.45)*1.3:vec3(.2,1.,.9);c=mix(c,cor,w);
  float d=length(uv-s),an=atan(uv.y-s.y,uv.x-s.x);float tot=smoothstep(.75,1.,e);col+=c*(exp(-d*(i==0?5.:13.))*.55*(1.-tot*.5));
  col+=w*cor*pow(clamp(r/d,0.,1.),2.2)*(.55+.7*N(vec2(an*4.+3.,beat*.6+2.)));vec3 face=mix(c*1.25,vec3(.012,.0,.03)+cor*.10*smoothstep(r*.55,r,d),w);col=mix(col,face,smoothstep(r,r-.012,d));
  vec2 mo=s+vec2(-.75,.62)*r*1.75*(1.-e);float md=length(uv-mo);if(e>.03){float hid=smoothstep(2.2*r,1.65*r,length(mo-s));float m=smoothstep(r*1.02,r*1.02-.01,md)*hid;col=mix(col,mix(vec3(.035,.02,.05),c*1.1,w*.85*(1.-tot)),m);col+=mix(vec3(1.,.8,.9),cor*1.5,w)*tot*(1.-m)*pow(clamp(r/d,0.,1.),2.6)*(.6+.55*N(vec2(an*5.,2.)));}}
 if(ship.z>0.){vec2 g=uv-ship.xy;float cs=cos(tilt),sn=sin(tilt);g=mat2(cs,sn,-sn,cs)*g;vec2 t=vec2(g.x/ship.z,g.y/ship.z*2.)*.5+.5;if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){vec4 u=texture2D(ufo,t);vec3 uc=u.a>0.?u.rgb/max(u.a,.01):vec3(0.);float lum=dot(uc,vec3(.33));uc=mix(uc*(shade*1.6+lit*.75)*1.1,uc*1.25,smoothstep(.55,.8,max(uc.g,uc.r)));col=mix(col,uc,u.a);}
  col+=(vec3(.45,1.,.8)*.35)*exp(-length(vec2(g.x,g.y+ship.z*.18)/ship.z)*5.)*(.4+.6*night);float by=-(g.y+ship.z*.16);if(by>0.)col+=vec3(.4,1.,.75)*night*.35*smoothstep(ship.z*.16+by*.28,0.,abs(g.x))*exp(-by*3.);}
 float k=.4,hit=0.;for(int i=0;i<140;i++){vec3 p=ro+rd*k;float h=p.y-land(p.xz);if(h<.004*k){hit=1.;break;}k+=max(h*.42,.006*k);if(k>48.)break;}
 float dim=1.-.62*smoothstep(.75,1.,ea);
 if(hit>.5){vec3 p=ro+rd*k;float e=.012+.003*k;float h0=land(p.xz);vec3 n=normalize(vec3(h0-land(p.xz+vec2(e,0)),e,h0-land(p.xz+vec2(0,e))));vec3 L=normalize(vec3(sunA.x*1.5,max(sunA.y+.2,.10)*1.1,.45));float df=max(dot(n,L),0.),sh=1.,s=.12;for(int i=0;i<22;i++){vec3 z=p+L*s;float h=z.y-land(z.xz);sh=min(sh,9.*h/s);s+=clamp(h*.7,.06,.6);}sh=clamp(sh,0.,1.);
  float rock=smoothstep(.8,.45,n.y);vec3 al=mix(vec3(.80,.50,.33),vec3(.52,.25,.21)*(.75+.4*sin(p.y*17.+N(p.xz)*3.)),rock);al=mix(al,vec3(.6),night*.8);al*=.95+.07*sin((p.z*2.2+p.x*.5+N(p.xz*.7)*1.1)*11.)*exp(-k*.22)*(1.-rock);
  vec3 L2=normalize(vec3(sunB.x*1.5,max(sunB.y+.2,.0),.45));vec3 g=al*(shade*1.25+lit*df*sh*1.25+vec3(.5,.16,.08)*(1.-wb)*max(dot(n,L2),0.)*smoothstep(-.2,.1,sunB.y));
  float vein=pow(1.-abs(sin(p.y*(rock>.4?5.:7.5)+N(p.xz*.8)*3.)),mix(9.,4.,rock));float seed=step(.97,H(floor(p.xz*7.)))*smoothstep(.22,.05,length(fract(p.xz*7.)-.5))*exp(-k*.10)*1.6;g+=glow*night*(vein*(1.25+.7*rock)*(.65+.5*beat)*exp(-k*.02)+seed*.9);
  col=mix(g*dim,haze*dim,1.-exp(-k*k*.0011-mist*k*.055*(.55+.6*N(p.xz*.35))));}
 col*=mix(1.,dim,.55);
 float b=fract(uv.y*3.5+.5),w=mix(.04,.62,slat),in_=smoothstep(w*.5+.015,w*.5-.01,abs(b-.5));float f=(b-.5)/w+.5;vec3 bl=mix(vec3(.05,.055,.03),vec3(.27,.29,.16),f)*(.45+hor*.55+lit*.3);bl+=vec3(.25)*smoothstep(.86,.97,f)*(.3+lit*.4);
 col*=1.-.28*smoothstep(w*.5+.14,w*.5,abs(b-.40));col=mix(col,bl,in_);float rod=min(abs(uv.x-.55),abs(uv.x+.55));col=mix(col,vec3(.10,.10,.07)*(.5+lit),smoothstep(.012,.008,rod)*.9);
 col=col/(1.+max(col-.75,0.)*.6);gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.87)),1.);}`;
  const SIZE=640;let canvas=null,gl=null,ship=false,tried=false;const at={};
  function begin(){
    if(tried)return gl;tried=true;canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;
    gl=canvas.getContext('webgl',{preserveDrawingBuffer:true});if(!gl)return null;
    const P=gl.createProgram();
    for(const [type,text]of [[gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'],[gl.FRAGMENT_SHADER,F]]){const o=gl.createShader(type);gl.shaderSource(o,text);gl.compileShader(o);gl.attachShader(P,o);}
    gl.bindAttribLocation(P,0,'a');gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS)){gl=null;return null;}
    gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    for(let i=0;i<gl.getProgramParameter(P,gl.ACTIVE_UNIFORMS);i++){const {name:n}=gl.getActiveUniform(P,i);at[n]=gl.getUniformLocation(P,n);}
    canvas.addEventListener('webglcontextlost',()=>{gl=null;});
    const im=new Image();im.onload=()=>{
      if(!gl)return;
      try{
        gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
        for(const [a,b]of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);ship=true;
      }catch{}                                                  // opened by double-click, the browser may refuse: no visitor then
    };im.src='media/daylight-ufo.webp';
    return gl;
  }
  const place=h=>{h=wrap(h);if(h>18)h-=12;const a=(h-6)/12*Math.PI;return [-Math.cos(a)*.66,-.20+Math.sin(a)*.80];};
  const moon=[0,0];let mist=0,shutter=0,beat=0,was=0;
  // THE VISITOR: drifts in, stops to look, then leaves far too fast.
  let visit=null,next=performance.now()+30000;
  const call=t=>{visit={t,dir:Math.random()<.5?-1:1,y:.12+Math.random()*.38,size:.15+Math.random()*.12,stop:-.2+Math.random()*.4};};
  function flight(t){
    if(!visit){if(t<next||fxReduced.matches)return [0,0,0,0];call(t);}
    const a=(t-visit.t)/1000,v=visit;if(a>6.2){visit=null;next=t+60000+Math.random()*70000;return [0,0,0,0];}
    const come=1-Math.pow(1-Math.min(1,a/2.6),3),go=Math.pow(Math.max(0,a-5)/1.2,3),x=-1.35+(v.stop+1.35)*come;
    return [v.dir*(x+go*3.2),v.y+Math.sin(a*2.3)*.025+go*.7,v.size*(1-go*.5),-v.dir*(.22*(1-come)+.35*Math.min(1,go*4))+Math.sin(a*1.7)*.05];
  }
  // hits: {gr, peak} from the sound. Returns the canvas, or null where the browser has no 3D graphics.
  function paint(m,d,hits,t,still=false){
    if(!begin())return null;
    const g=gl,a=eff(m),b=eff(d),off=Daylight.compare.on,q=still?1:1-Math.exp(-Math.min(.1,(t-was)/1000)*5),[top,hor,lit,shade,glow]=sky(m.hour),s=ship?flight(t):[0,0,0,0];was=t;
    moon[0]+=((a.ecl?.12+.88*a.eclipse:0)-moon[0])*q;moon[1]+=((b.ecl?.12+.88*b.eclipse:0)-moon[1])*q;mist+=((a.rev?a.mix*(.5+.5*a.decay):0)-mist)*q;
    beat=fxReduced.matches?0:Math.max(beat*.86,Math.min(1,(hits?.peak||0)*1.3)**2);shutter+=((s[2]?0:Math.min(.42,(hits?.gr||0)/22))-shutter)*.3;
    g.uniform2f(at.res,SIZE,SIZE);g.uniform2f(at.sunA,...place(m.hour));g.uniform2f(at.sunB,...place(d.hour));for(const [k,v]of [['top',top],['hor',hor],['lit',lit],['shade',shade],['glow',glow]])g.uniform3f(at[k],...v);
    g.uniform3f(at.ship,s[0],s[1],s[2]);g.uniform1f(at.tilt,s[3]);g.uniform1i(at.ufo,0);g.uniform1f(at.ea,off?0:moon[0]);g.uniform1f(at.eb,off?0:moon[1]);g.uniform1f(at.mist,off?0:mist);g.uniform1f(at.beat,beat);g.uniform1f(at.slat,shutter);
    g.uniform1f(at.night,strange(m.hour));g.uniform1f(at.wa,strange(m.hour)>0?1:0);g.uniform1f(at.wb,strange(d.hour)>0?1:0);g.drawArrays(g.TRIANGLES,0,3);return canvas;
  }
  return {paint,call:()=>call(performance.now()),get visiting(){return !!visit;}};
})();

// THE CARD in the rack: the window, both plug-in keys, and the way in.
function daylightCard(lab,card){
  const box=document.createElement('div'),glass=document.createElement('div'),view=document.createElement('canvas'),foot=document.createElement('div'),time=document.createElement('p'),open=document.createElement('button');
  box.className='fxPanel';glass.className='day-port';view.width=view.height=320;glass.append(view);box.append(glass);foot.className='day-foot';time.className='day-time';open.type='button';open.className='day-open';open.textContent='Open';open.setAttribute('aria-label','Open Strange Daylight');
  open.onclick=()=>lab.daylight.open();glass.onclick=()=>lab.daylight.open();foot.append(time,open);card.append(box,foot);
  let last=-1e9,seen='';
  return {box,always:true,paint(p,display,now=performance.now(),force=false){
    if(lab.daylight&&!lab.daylight.root.hidden||!lab.state.modules.some(m=>m.type==='daydrums'))return;
    const d=lab.state.modules.find(m=>m.type==='daydrums').params,key=JSON.stringify([p,d]),words=Daylight.clock(p.hour)+'  '+Daylight.mood(p);if(time.textContent!==words)time.textContent=words;
    const live=display?.data&&performance.now()-display.at<200&&!fxReduced.matches;
    if(!view.clientWidth||now-last<(live||key!==seen||DaylightWindow.visiting?80:600))return;last=now;
    const c=DaylightWindow.paint(p,d,live?display.data:null,performance.now(),key!==seen);seen=key;if(c)view.getContext('2d').drawImage(c,0,0,320,320);else glass.classList.add('blank');
  }};
}

// THE PANEL. Everything readable is real text over the picture.
class DaylightPanel {
  constructor(lab){
    this.lab=lab;this.side='master';this.needle=0;
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;},key=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};
    const at=(n,x,y,w,h)=>{n.style.setProperty('--x',x);n.style.setProperty('--y',y);if(w)n.style.setProperty('--w',w);if(h)n.style.setProperty('--h',h);return n;};
    this.root=el('section');this.root.id='daylightPanel';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','Strange Daylight');
    const f=this.face=el('div','day-face');this.root.append(f);document.body.append(this.root);
    f.append(el('div','day-art'),el('div','day-art uv'));
    this.lids={rev:[],ecl:[]};for(const [k,y]of [['rev',740],['ecl',950]])for(const uv of ['',' uv']){const lid=at(el('div','day-lid '+k+uv),760,y);this.lids[k].push(lid);f.append(lid);}
    this.view=el('canvas','day-view');this.view.width=this.view.height=640;this.view.title='Double-click to call the visitor';this.view.ondblclick=()=>DaylightWindow.call();f.append(this.view,el('div','day-rim'));
    this.clock=el('div','day-clock');this.time=el('b');this.mood=el('span');this.clock.append(this.time,this.mood);f.append(this.clock,at(el('div','day-ring'),375,1010));
    for(const [t,x,y]of [['Noon',375,842],['6 AM',178,1010],['6 PM',575,1010],['Midnight',375,1182]])f.append(at(el('div','day-word',t),x,y));
    this.dial=at(el('div','day-knob day-dial'),375,1010);this.dial.append(el('i'));this.dial.tabIndex=0;this.dial.setAttribute('role','slider');this.dial.setAttribute('aria-label','AM/PM');this.dial.setAttribute('aria-valuemin',0);this.dial.setAttribute('aria-valuemax',24);
    this.dial.title='The time of day. By day it colors the sound. After 6 PM the strange half takes over every control, and gives them back at 6 AM';f.append(this.dial,at(el('div','day-word day-name','AM/PM'),375,1010));
    const lamp=(text,x,w,color,fn)=>{const b=at(key('day-lamp',text,fn),x,80,w);b.style.setProperty('--c',color);f.append(b);return b;};
    this.sides={drums:lamp('Drums',1240,216,'#ff8a3d',()=>this.show('drums')),master:lamp('Master',1470,216,'#ffd36b',()=>this.show('master'))};
    this.compare=lamp('Before / After',1716,284,'#8ff0c0',()=>this.hear(!Daylight.compare.on));this.compare.title='Hear the song without Strange Daylight, at the same loudness, so louder can’t fool you';
    for(const [t,x,y]of [['Tone',790,201],['Finish',1426,201],['Compressor',985,447],['Reverb',790,696],['Eclipse',790,943]])f.append(at(el('h2','',t),x,y));
    f.insertAdjacentHTML('beforeend','<svg class="day-gauge" viewBox="-100 -100 200 200" aria-hidden="true"><g class="nums" font-weight="700" font-size="21" text-anchor="middle" fill="currentColor">'+[0,1,2,3,4].map(i=>{const a=(150+i*60)*Math.PI/180;return `<text x="${46*Math.cos(a)}" y="${46*Math.sin(a)+7}">${i*5}</text>`;}).join('')+'</g><text y="60" font-size="18" font-weight="700" text-anchor="middle" fill="#cfc7ad">dB</text><g class="needle"><path d="M-3 12 0-72 3 12Z" fill="#ffb347"/><circle r="9" fill="#1a1916" stroke="#666"/></g></svg>');
    this.hand=f.querySelector('.needle');
    this.rows={base:el('div','day-row'),rev:el('div','day-row'),ecl:el('div','day-row')};f.append(...Object.values(this.rows));
    this.knobs={};for(const [k,[name,,x,y,r,row,,help]]of Object.entries(Daylight.KNOBS)){
      const n=at(el('div','day-knob'),x,y);n.style.setProperty('--r',r);n.append(el('span','',name),el('i'),el('output'));n.tabIndex=0;n.title=help+'. Double-click to reset';n.setAttribute('role','slider');n.setAttribute('aria-label',(row==='rev'?'Reverb ':row==='ecl'?'Eclipse ':k==='amount'?'AM/PM ':k==='cmix'?'Compressor ':'')+name);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',1);
      this.rows[row].append(n);this.knobs[k]=n;this.grip(n,k);
    }
    this.pitch=el('div','day-pitch');this.pitch.setAttribute('role','radiogroup');this.pitch.setAttribute('aria-label','Eclipse pitch');for(const [i,t]of ['Normal pitch','Octave down'].entries()){const b=key('',t,()=>this.edit(p=>Daylight.put(p,'pitch',i)));b.setAttribute('role','radio');this.pitch.append(b);}this.rows.ecl.append(this.pitch);
    this.flips={};for(const [k,y,name]of [['rev',774,'Reverb'],['ecl',1021,'Eclipse']]){const b=at(key('day-switch','',()=>this.edit(p=>Daylight.put(p,k,Daylight.eff(p)[k]?0:1))),790,y);b.setAttribute('role','switch');b.setAttribute('aria-label',name);b.title='Switch '+name+' on or off';f.append(b);this.flips[k]=b;}
    this.shut=key('day-close','×',()=>this.close());this.shut.setAttribute('aria-label','Close Strange Daylight');this.unplugged=el('div','day-plug');this.unplugged.append(el('span'),this.plug=key('','Plug in',()=>{this.lab.plugIn(this.module().id,this.side);this.sync();}));f.append(this.unplugged);this.root.append(this.shut);
    this.turnDial();
    this.root.addEventListener('pointerdown',e=>{if(e.target===this.root)this.close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!this.root.hidden&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();this.close();}},true);
    window.addEventListener('resize',()=>{if(!this.root.hidden)this.fit();});
  }
  find(type){return this.lab.state.modules.find(m=>m.type===type);}
  module(){return this.find(this.side==='drums'?'daydrums':'daylight');}
  // Change this side's settings. With `keep`, the change belongs to a turn that Undo already knows about.
  edit(change,keep=false){const m=this.module();if(!m)return;if(!keep)this.lab.onBeforeChange();change(m.params);this.lab.engine?.update(m.id,m.params);this.lab.onChange();this.sync();}
  // Gentle under the mouse: a full turn takes 340 pixels, and five times that while Shift is held.
  grip(n,k){
    let h=null;const fixed=()=>k==='loud'&&this.side==='drums',set=v=>this.edit(p=>Daylight.put(p,k,Daylight.clamp(v)),true);
    n.onpointerdown=e=>{if(e.button||fixed())return;e.preventDefault();n.focus({preventScroll:true});n.setPointerCapture(e.pointerId);h={x:e.clientX,y:e.clientY,v:Daylight.eff(this.module().params)[k],moved:false};};
    n.onpointermove=e=>{if(!h)return;const d=e.clientX-h.x+h.y-e.clientY;h.x=e.clientX;h.y=e.clientY;if(!d)return;if(!h.moved){h.moved=true;this.lab.onBeforeChange();}h.v=Daylight.clamp(h.v+d/(e.shiftKey?1700:340));set(h.v);};
    n.onpointerup=n.onlostpointercapture=()=>{h=null;};
    n.ondblclick=()=>{if(fixed())return;this.edit(p=>{if(k!=='amount'&&Daylight.strange(p.hour)){const {[k]:gone,...rest}=p.touch;p.touch=rest;}else p[k]=window.GhostModules.types[this.module().type].params.find(q=>q[0]===k)[5];});};
    this.arrows(n,step=>{if(!fixed())this.edit(p=>Daylight.put(p,k,Daylight.clamp(Daylight.eff(p)[k]+step/96)));});
  }
  arrows(n,move){n.addEventListener('keydown',e=>{const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:8,PageDown:-8}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();move(d);});}
  // Go around the big knob. Half as fast as the mouse, and steady even near the middle.
  turnDial(){
    const n=this.dial;let h=null;
    n.onpointerdown=e=>{if(e.button)return;e.preventDefault();n.focus({preventScroll:true});n.setPointerCapture(e.pointerId);h={x:e.clientX,y:e.clientY,moved:false};};
    n.onpointermove=e=>{
      if(!h)return;const b=n.getBoundingClientRect(),R=b.width/2,rx=(e.clientX+h.x)/2-b.left-R,ry=(e.clientY+h.y)/2-b.top-R,far=Math.hypot(rx,ry)||1,along=(rx*(e.clientY-h.y)-ry*(e.clientX-h.x))/far;h.x=e.clientX;h.y=e.clientY;if(!along)return;
      if(!h.moved){h.moved=true;this.lab.onBeforeChange();}this.edit(p=>Daylight.turn(p,p.hour+along/(Math.max(R,far)*(e.shiftKey?10:2))*12/Math.PI),true);
    };
    n.onpointerup=n.onlostpointercapture=()=>{h=null;};this.arrows(n,step=>this.edit(p=>Daylight.turn(p,Math.round((p.hour+step*.25)*4)/4)));
  }
  show(side){this.side=side;this.sync();}
  hear(before){
    Daylight.compare.on=before;for(const t of ['daylight','daydrums']){const m=this.find(t);if(m)this.lab.engine?.update(m.id,m.params);}
    this.sync();if(!this.root.hidden)this.lab.status(before?'Before: the song without Strange Daylight, at the same loudness.':'After: Strange Daylight is back.');
  }
  open(){
    if(!this.module())return;const on=t=>window.GhostLabModel.live(this.lab.state.connections,t);this.side=on('daydrums')&&!on('daylight')||this.lab.channel==='drums'&&on('daydrums')?'drums':'master';
    this.root.hidden=false;document.body.classList.add('daylit');this.fit();this.sync();this.dial.focus({preventScroll:true});this.run();
  }
  close(){if(this.root.hidden)return;this.root.hidden=true;document.body.classList.remove('daylit');if(Daylight.compare.on)this.hear(false);this.lab.rack.querySelector('.day-open')?.focus({preventScroll:true});}
  // It covers everything but the transport, so Play stays in reach.
  fit(){
    const deck=document.querySelector('.deck')?.getBoundingClientRect(),low=deck&&deck.top>innerHeight*.4?innerHeight-Math.min(deck.top,innerHeight):0;this.root.style.bottom=low+'px';
    const u=Math.max(Math.min((this.root.clientWidth-20)/2100,(this.root.clientHeight-16)/1240),.47);this.face.style.setProperty('--u',u+'px');
    // The × sits on the corner of the panel, or in the corner of a window too small to show it all.
    const w=this.root.clientWidth,h=this.root.clientHeight;this.shut.style.left=Math.min(w-26,w/2+(2052-1050)*u)+'px';this.shut.style.top=Math.max(26,h/2+(50-620)*u)+'px';
  }
  sync(){
    if(this.root.hidden)return;const m=this.module();if(!m){this.close();return;}
    const p=m.params,e=Daylight.eff(p),drums=this.side==='drums';this.face.style.setProperty('--n',Daylight.strange(p.hour).toFixed(3));
    for(const [k,[,words]]of Object.entries(Daylight.KNOBS)){
      const n=this.knobs[k],off=k==='loud'&&drums,text=off?'Master only':words(e[k]);n.classList.toggle('off',off);n.classList.toggle('held',k in p.touch);n.style.setProperty('--a',(off?-135:-135+270*e[k])+'deg');
      n.lastChild.textContent=text;n.setAttribute('aria-valuetext',text);n.setAttribute('aria-valuenow',e[k].toFixed(2));n.setAttribute('aria-disabled',String(off));
    }
    const time=Daylight.clock(p.hour);this.dial.style.setProperty('--a',(p.hour*15+180)+'deg');this.dial.setAttribute('aria-valuenow',p.hour.toFixed(2));this.dial.setAttribute('aria-valuetext',time+', '+Daylight.mood(p));this.time.textContent=time;this.mood.textContent=Daylight.mood(p);
    for(const [k,b]of Object.entries(this.sides))b.setAttribute('aria-pressed',String(k===this.side));this.compare.setAttribute('aria-pressed',String(Daylight.compare.on));this.compare.textContent=Daylight.compare.on?'Before':'Before / After';
    for(const k of ['rev','ecl']){this.rows[k].classList.toggle('out',!e[k]);this.flips[k].setAttribute('aria-checked',String(!!e[k]));for(const lid of this.lids[k])lid.classList.toggle('on',!!e[k]);}
    [...this.pitch.children].forEach((b,i)=>b.setAttribute('aria-checked',String(i===e.pitch)));
    const on=window.GhostLabModel.live(this.lab.state.connections,m.id)&&!this.lab.state.bypass;this.unplugged.hidden=on;
    this.unplugged.firstChild.textContent=this.lab.state.bypass?'The Lab is on Bypass':(drums?'Drums aren’t':'Master isn’t')+' plugged in yet';this.plug.hidden=this.lab.state.bypass;
  }
  run(){
    if(this.root.hidden)return;requestAnimationFrame(()=>this.run());const now=performance.now();if(document.getElementById('labPanel').hidden){this.close();return;}if(now-(this.last||0)<30)return;this.last=now;
    const heard=t=>{const d=this.lab.engine?.units.get(t)?.display;return d?.data&&now-d.at<200?d.data:null;},m=this.find('daylight'),d=this.find('daydrums');if(!m||!d)return;
    const mine=heard(this.side==='drums'?'daydrums':'daylight'),gr=Daylight.compare.on?0:mine?.gr||0;this.needle+=(Math.min(20,gr)-this.needle)*(gr>this.needle?.5:.18);this.hand.setAttribute('transform',`rotate(${(-120+this.needle*12).toFixed(1)})`);
    const c=DaylightWindow.paint(m.params,d.params,heard('daylight')||heard('daydrums'),now);if(c)this.view.getContext('2d').drawImage(c,0,0);
  }
}
