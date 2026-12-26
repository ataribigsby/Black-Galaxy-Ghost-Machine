'use strict';
// COLONY COLLAPSE, an effect: its entry in the rack, its sound, then its screen.
window.GhostModules.register({type:'colony',name:'Colony Collapse',short:'Colony',tag:'A hive of fuzz',color:'#ffc23d',maker:'Apiary Works  /  CC–6',
  params:[
    ['colony','Colony',0,1,.01,.45,'%','Fuzz. More bees: the honeycomb zooms out and grows denser'],
    ['collapse','Collapse',0,1,.01,.3,'%','Swarm crush. A ragged bit crush that starts to drop out near the top'],
    ['drone','Drone',0,1,.01,.3,'%','Add the octave below. Cleanest on single notes'],
    ['sting','Sting',0,1,.01,.2,'%','Add the octave above'],
    ['wobble','Wobble',0,25,1,9,'cents','A swaying detune, never more than a quarter of a semitone'],
    ['mix','Mix',0,1,.01,.8,'%','Balance the clean signal and the hive']
  ],
  create:(audio,params)=>audio.dsp('colony',params)});

// COLONY COLLAPSE: the sound. Order: two octave voices, fuzz, swarm crush, wobbling detune.
class GhostColonyDSP {
  constructor(sampleRate){
    this.sr=sampleRate;this.params={};this.smooth={};
    this.size=Math.ceil(sampleRate*.03);this.ring=[new Float32Array(this.size),new Float32Array(this.size)];
    this.reset();
  }
  reset(){
    this.write=0;this.seed=88675123;this.lfo=[0,.37];this.drift=[0,.61];this.env=[0,0];this.peak=0;this.subPeak=0;this.upPeak=0;this.frames=0;this.awake=false;
    this.ch=[0,1].map(()=>({low:0,low2:0,armed:false,flip:1,sub:0,sub2:0,rect:0,held:0,phase:1,step:1,gap:0,gate:1,dc:0,tone:0,tone2:0}));
    for(const r of this.ring)r.fill(0);
  }
  set(params){this.params={...params};if(!Object.keys(this.smooth).length)this.smooth={...params};}
  // Repeatable randomness for the ragged clock of the crusher.
  random(){let n=this.seed;n^=n<<13;n^=n>>>17;n^=n<<5;this.seed=n|0;return (n>>>0)/4294967296;}
  meter(){
    if(this.frames<this.sr/32)return null;this.frames=0;
    const out=[this.peak,this.subPeak,this.upPeak,this.lfo[0]];this.peak=this.subPeak=this.upPeak=0;
    if(out[0]>.0004){this.awake=true;return out;}
    if(this.awake){this.awake=false;return [0,0,0,out[3]];}
    return null;
  }
  process(input,output){
    const count=output[0]?.length||0,p=this.params,s=this.smooth,sr=this.sr,size=this.size;
    const glide=1-Math.exp(-1/(.014*sr)),pole=hz=>1-Math.exp(-2*Math.PI*Math.min(hz,sr*.45)/sr);
    const track=pole(420),subTone=pole(520),dcBlock=pole(30),top=pole(6800),attack=pole(90),release=pole(8);
    for(let i=0;i<count;i++){
      for(const key in p)s[key]+=(p[key]-s[key])*glide;
      const gain=2+70*s.colony*s.colony,bias=.22,rest=Math.tanh(bias),crush=s.collapse;
      const rate=Math.min(sr,44000*Math.pow(2200/44000,crush)),steps=Math.pow(2,11-8.5*crush),blend=Math.min(1,crush*3);
      for(let c=0;c<output.length;c++){
        const x=input[c]?.[i]??input[0]?.[i]??0,v=this.ch[c];
        this.env[c]+=(Math.abs(x)>this.env[c]?attack:release)*(Math.abs(x)-this.env[c]);
        const env=this.env[c];
        // Octave down: flip polarity on every other cycle of the note.
        v.low+=track*(x-v.low);v.low2+=track*(v.low-v.low2);
        if(v.low2<-env*.12)v.armed=true;
        else if(v.armed&&v.low2>env*.12){v.armed=false;v.flip=-v.flip;}
        v.sub+=subTone*(v.low2*v.flip-v.sub);v.sub2+=subTone*(v.sub-v.sub2);
        // Octave up: fold the wave so it peaks twice as often.
        const folded=Math.abs(x);v.rect+=dcBlock*(folded-v.rect);
        const down=v.sub2*2.2*s.drone,up=(folded-v.rect)*2.6*s.sting;
        const pre=x*(1-.35*s.sting)+down+up;
        // A lopsided fuzz, gated gently so the tail does not hiss forever.
        const gate=env/(env+.0025);
        const fuzz=(Math.tanh(pre*gain+bias)-rest)*gate;
        // Swarm crush: a sample clock that wanders, and fewer loudness steps.
        v.phase+=rate/sr;
        if(v.phase>=v.step){
          v.phase%=1;v.step=1+(this.random()-.5)*1.3*crush;
          v.held=Math.round(fuzz*steps)/steps;
          if(crush>.6&&this.random()<(crush-.6)*.012)v.gap=Math.round(sr*(.012+.03*this.random()));
        }
        if(v.gap>0)v.gap--;
        v.gate+=.004*((v.gap>0?.08:1)-v.gate);
        const y=(fuzz+(v.held-fuzz)*blend)*v.gate;
        v.dc+=dcBlock*(y-v.dc);v.tone+=top*(y-v.dc-v.tone);
        // Wobbling detune: a second voice whose delay sways, never more than 25 cents.
        const ring=this.ring[c];ring[this.write]=v.tone;
        const speed=c?5.9:4.3,cents=Math.min(25,s.wobble),swing=(Math.pow(2,cents/1200)-1)/(2*Math.PI*speed)*sr;
        const sway=.8*Math.sin(2*Math.PI*this.lfo[c])+.2*Math.sin(2*Math.PI*this.drift[c]);
        let at=this.write-(.005*sr+swing*sway);if(at<0)at+=size;
        const n=at|0,frac=at-n,voice=ring[n%size]*(1-frac)+ring[(n+1)%size]*frac;
        const amount=.5*Math.min(1,cents/3);
        const wet=(v.tone*(1-amount)+voice*amount)*.4;
        output[c][i]=x+(wet-x)*s.mix;
        const loud=Math.abs(wet);if(loud>this.peak)this.peak=loud;
        if(Math.abs(down)>this.subPeak)this.subPeak=Math.abs(down);
        if(Math.abs(up)>this.upPeak)this.upPeak=Math.abs(up);
      }
      this.lfo[0]=(this.lfo[0]+4.3/sr)%1;this.lfo[1]=(this.lfo[1]+5.9/sr)%1;
      this.drift[0]=(this.drift[0]+.53/sr)%1;this.drift[1]=(this.drift[1]+.71/sr)%1;
      if(++this.write===size)this.write=0;
    }
    this.frames+=count;
  }
}
if(typeof module!=='undefined'&&module.exports)module.exports=GhostColonyDSP;else window.GhostColonyDSP=GhostColonyDSP;

// COLONY COLLAPSE screen: a honeycomb that zooms out as the Colony knob rises.
function combPanel(id,card){
  const box=document.createElement('div'),glass=document.createElement('div'),canvas=document.createElement('canvas');
  box.className='fxPanel';glass.className='fxWindow';canvas.className='comb';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Honeycomb. The cells shrink and multiply as Colony rises.');
  glass.append(canvas);box.append(glass);card.append(box);
  let shown=null,last=0,level=0,latest=null;
  // The same cell always gets the same number, so dead cells stay put.
  const chance=(a,b)=>{let n=Math.imul(a*374761393+b*668265263^0x5bf03635,1274126177);return ((n^n>>>16)>>>0)/4294967296;};
  function paint(p,display,now=performance.now(),force=false){
    latest=p;
    const fresh=display?.data&&now-display.at<160&&now>=display.at&&card.classList.contains('wired')&&!fxReduced.matches;
    const data=fresh?display.data:[0,0,0,0];
    const goal=Math.min(1,Math.sqrt(data[0]*2.6));
    const target=p.colony;
    if(shown===null||fxReduced.matches)shown=target;
    const moving=Math.abs(target-shown)>.002||Math.abs(goal-level)>.004||goal>0;
    if(!force&&(!moving||now-last<30))return;
    const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
    last=now;shown=Math.abs(target-shown)>.002&&!force?shown+(target-shown)*.3:force?shown+(target-shown)*.45:target;level+=(goal-level)*.4;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
    const g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
    g.fillStyle='#0d0702';g.fillRect(0,0,W,H);
    // Radius of one cell: large at zero, tiny at full. Zooms about the centre.
    const R=46*Math.pow(6.5/46,shown),dx=R*1.5,dy=R*Math.sqrt(3);
    const cols=Math.ceil(W/2/dx)+1,rows=Math.ceil(H/2/dy)+1,reach=Math.hypot(W,H)/2;
    const buzz=fresh?Math.sin(2*Math.PI*data[3])*p.wobble/25*2.2:0;
    const sting=Math.min(1,data[2]*2),drone=Math.min(1,data[1]*2.5);
    g.lineJoin='round';
    for(let q=-cols;q<=cols;q++)for(let r=-rows-1;r<=rows+1;r++){
      const col=q,odd=col&1,seed=chance(col+97,r+53);
      let x=W/2+col*dx+buzz*(odd?1:-1),y=H/2+r*dy+(odd?dy/2:0);
      if(x<-R||x>W+R||y<-R||y>H+R)continue;
      const far=Math.hypot(x-W/2,y-H/2)/reach;
      const dead=chance(col+11,r+29)<Math.max(0,p.collapse-.12)*.55;
      if(dead){x+=(seed-.5)*R*.45*p.collapse;y+=p.collapse*R*.3*seed;}
      const pulse=level*Math.max(0,1-Math.abs(far-level*.75)*2.4)+level*.35*seed;
      g.beginPath();
      for(let k=0;k<6;k++){const a=k*Math.PI/3,px=x+Math.cos(a)*R*.88,py=y+Math.sin(a)*R*.88;k?g.lineTo(px,py):g.moveTo(px,py);}
      g.closePath();
      if(dead){g.fillStyle='#050301';g.fill();g.strokeStyle='#5a3a16';g.lineWidth=Math.max(.7,R*.05);g.setLineDash([R*.45,R*.3]);g.stroke();g.setLineDash([]);continue;}
      const light=Math.min(70,13+seed*14+pulse*48+drone*far*16);
      g.fillStyle=`hsl(${36-drone*far*24} 92% ${light}%)`;g.fill();
      g.strokeStyle=sting>.03?`hsl(50 100% ${62+sting*30}%)`:'#d99a2b';g.lineWidth=Math.max(.8,R*(.09+.05*sting));g.stroke();
    }
    const shade=g.createRadialGradient(W/2,H/2,reach*.25,W/2,H/2,reach);
    shade.addColorStop(0,'#0000');shade.addColorStop(1,'#000c');g.fillStyle=shade;g.fillRect(0,0,W,H);
  }
  new ResizeObserver(()=>{if(latest)paint(latest,null,performance.now(),true);}).observe(canvas);
  return {id,box,paint};
}
