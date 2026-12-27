'use strict';
// SOULTRON, THE CONTROLS AND SOUNDS. Knobs are listed in the order they sit on the dashboard.
const orbPct=v=>Math.round(v*100)+'%',orbSec=v=>v<1?Math.round(v*1000)+' ms':v.toFixed(1)+' s',orbSign=(v,u)=>(v>0?'+':'')+v+u,orbPick=(...n)=>v=>n[Math.round(v)];
const orbWaves=orbPick('Saw','Pulse','Triangle','Sine');
const ORB_RATES=['1 bar','1/2','1/4','1/4 trip','1/8','1/8 trip','1/16','1/32'];
const orbKnobs=[
  // row 1: the two engines
  ['wave1','Wave 1',0,3,1,0,orbWaves,'The raw sound of engine 1. Saw is bright and full, Pulse is hollow, Triangle is soft, Sine is pure'],
  ['octave','Octave',-2,2,1,0,v=>orbSign(v,' oct'),'Moves the whole synth up or down by octaves'],
  ['wave2','Wave 2',0,3,1,0,orbWaves,'The raw sound of engine 2'],
  ['tune','Tune 2',-24,24,1,0,v=>orbSign(v,' st'),'Engine 2 above or below engine 1, in semitones. 12 is an octave, 7 is a power chord'],
  ['fine','Detune 2',-1,1,.01,.35,v=>orbSign(Math.round(v*Math.abs(v)*50),' ct'),'A tiny mismatch between the engines makes the sound wide and alive'],
  ['width','Pulse width',.04,.96,.01,.5,orbPct,'Only for Pulse. 50% is hollow like a clarinet, the ends are thin and nasal'],
  ['tow','Hard sync',0,1,1,0,orbPick('Off','Hitched'),'Engine 1 drags engine 2 along (hard sync). Turn Tune 2 up for a tearing lead'],
  ['mix','Engine mix',0,1,.01,.5,v=>v<.01?'1 only':v>.99?'2 only':Math.round(100-v*100)+' / '+Math.round(v*100),'Balance between engine 1 and engine 2'],
  ['sub','Sub',0,1,.01,.2,orbPct,'A pure low note one octave down, for weight'],
  ['noise','Noise',0,1,.01,0,orbPct,'White noise, for breath, wind and snares'],
  // row 2: the washing machine (filter)
  ['filter','Filter',0,3,1,0,orbPick('Low, steep','Low, gentle','Band','High'),'Low lets the bottom through, High lets the top through, Band keeps only the middle'],
  ['tone','Brightness',0,1,.002,.55,v=>{const f=440*Math.pow(2,(v*110+16-69)/12);return f<1000?Math.round(f)+' Hz':(f/1000).toFixed(1)+' kHz';},'Dark and muffled to bright and open. The most important knob on any synth'],
  ['reso','Resonance',0,1,.01,.12,orbPct,'A peak at the Brightness point. A little sings, a lot squelches'],
  ['grit','Drive',0,1,.01,.12,orbPct,'Pushes the sound hard into the filter. Warm, then dirty'],
  ['kick','Filter depth',-1,1,.01,.3,v=>orbSign(Math.round(v*100),'%'),'How far each note throws the filter open. The Tone shape row decides how fast'],
  ['touch','Velocity',0,1,.01,.4,orbPct,'Harder notes also get brighter, not only louder'],
  ['follow','Follow keys',0,1,.01,.4,orbPct,'Higher notes open the filter more, so they don\'t go dull'],
  ['lowcut','Low cut',0,1,.01,0,v=>v<.01?'Off':Math.round(20*Math.pow(60,v))+' Hz','Removes the bottom, to make room for a bass or kick drum'],
  ['play','Play mode',0,2,1,0,orbPick('Chords','One note','Legato'),'Chords plays up to 8 notes. One note is for bass and leads. Legato only strikes again after a gap'],
  ['glide','Glide',0,1,.01,0,v=>v?orbPct(v):'Off','Slides from one note to the next'],
  // row 3: the two shapes
  ['fAttack','Tone attack',.001,3,.001,.002,orbSec,'How long the filter takes to open'],
  ['fDecay','Tone decay',.02,5,.01,.4,orbSec,'How long it takes to settle back'],
  ['fSustain','Tone sustain',0,1,.01,.3,orbPct,'How open it stays while the note is held'],
  ['fRelease','Tone release',.02,5,.01,.4,orbSec,'How long it takes to close after the note ends'],
  ['attack','Attack',.001,3,.001,.003,orbSec,'How slowly a note fades in'],
  ['decay','Decay',.02,5,.01,.5,orbSec,'How fast the first burst settles'],
  ['sustain','Sustain',0,1,.01,.7,orbPct,'Level while the note is held'],
  ['release','Release',.02,6,.01,.3,orbSec,'How long a note rings out'],
  ['crew','Unison',1,5,1,1,v=>v==1?'Solo':v+' copies','Extra copies of both engines on every note, for huge sounds'],
  ['spread','Spread',0,1,.01,.35,orbPct,'How far the copies drifts apart, in pitch and from left to right'],
  // row 4: movement and finish
  ['lfo','Motion',0,4,1,0,orbPick('Sine','Triangle','Square','Ramp','Random'),'The shape of the slow wave that moves things for you'],
  ['rate','Rate',0,1,.01,.6,null,'How fast it moves'],
  ['lock','Tempo sync',0,1,1,0,orbPick('Free','On the beat'),'Ties Rate to the song\'s tempo'],
  ['toPitch','Vibrato',0,1,.01,0,orbPct,'Vibrato, then siren'],
  ['toTone','Filter sweep',0,1,.01,0,orbPct,'The filter opens and closes'],
  ['toWidth','Pulse sweep',0,1,.01,0,orbPct,'Only for Pulse. A slow swirl, like two players'],
  ['fade','Fade in',0,1,.01,0,v=>v<.02?'Off':(v*3).toFixed(1)+' s','Motion waits, then arrives, the way a singer adds vibrato'],
  ['chorus','Chorus',0,1,.01,0,orbPct,'Wide, watery doubling, straight out of the early 80s'],
  ['delay','Echo',0,.65,.01,0,orbPct,'Repeats that trail behind each note'],
  ['reverb','Space',0,.8,.01,.08,orbPct,'How big the room sounds'],
  // the top right corner, and the dials on the TV
  ['spark','Spark',0,1,.01,.7,orbPct,'Amount of the selected character effect. Choose Flicker, Climb or Phone line first'],
  ['kind','Character',0,3,1,0,orbPick('Clean','Flicker','Climb','Phone line'),'Flicker is a dying neon tube, Climb is a spark tearing upward, Phone line is a voice far away'],
  ['age','Age',0,1,.01,.25,orbPct,'How worn the parts are. Every note is a little different, as on old hardware'],
  ['level','Level',0,1,.01,.8,orbPct,'How loud this synth is'],
  ['thrust','Thrust',0,1,.01,0,orbPct,'One lever that takes this sound somewhere. Each sound has its own flight plan'],
];
orbKnobs.find(k=>k[0]==='rate')[6]=(v,s)=>s&&s.lock?ORB_RATES[Math.round(v*7)]:(.08*Math.pow(250,v)).toFixed(1)+' Hz';
const orbDefaults=Object.fromEntries(orbKnobs.map(k=>[k[0],k[5]]));orbDefaults.plan=0;
// What the Thrust lever moves, at full push.
const orbPlans=[
  ['Open the hatch',{tone:.32,kick:.12,spread:.1}],
  ['Overheat',{grit:.65,reso:.22,tone:.1,sub:.15}],
  ['Lift off',{toPitch:.12,crew:2,spread:.3,tone:.2,reverb:.18}],
  ['Lose signal',{lowcut:.72,delay:.3,reverb:.3,age:.5}],
  ['Shake loose',{toTone:.45,reso:.2,toWidth:.6}],
  ['Tear the sky',{spark:.3,tune:9,grit:.4,tone:.22}],
  ['Dream',{attack:.5,release:2,chorus:.7,reverb:.4,tone:-.12}],
];
const orbRange=Object.fromEntries(orbKnobs.map(k=>[k[0],[k[2],k[3]]]));
// The knobs as heard: where they stand, plus whatever Thrust adds.
function orbHeard(s){const o={...s};if(s.thrust)for(const [k,d] of Object.entries(orbPlans[s.plan|0][1])){const [a,b]=orbRange[k];o[k]=Math.max(a,Math.min(b,s[k]+d*s.thrust));}return o;}
// [name, group, settings]. Only what differs from the plain settings is listed.
const orbSounds=[
  ['Launch Pad','Start here',{level:0.43,plan:0,wave2:1,width:.42,chorus:.35,attack:.004,release:.35,tone:.5,kick:.32,fDecay:.7}],
  ['Garage Piano','Start here',{level:.54,plan:6,wave1:2,wave2:3,tune:12,fine:.09,mix:.33,sub:0,age:.08,tone:.52,kick:.31,fDecay:.24,fSustain:.06,decay:1.7,sustain:.16,release:.38,touch:.68,chorus:.24,reverb:.15}],
  ['Backyard Strings','Start here',{level:.43,plan:2,wave2:1,width:.38,crew:2,spread:.33,fine:.44,sub:0,attack:.135,release:.84,sustain:.83,tone:.5,kick:.06,chorus:.46,reverb:.2,lowcut:.22,toWidth:.17,rate:.29}],
  ['Pilot Light','Start here',{level:.48,plan:0,wave1:1,width:.37,wave2:2,mix:.5,sub:.06,play:2,glide:.075,tone:.44,reso:.23,kick:.16,release:.22,rate:.73,toPitch:.075,fade:.14,delay:.13,reverb:.08}],
  ['Basement Floor','Bass',{level:0.55,plan:1,play:2,octave:-1,wave1:2,wave2:0,mix:.25,sub:.7,tone:.36,kick:.12,fDecay:.18,sustain:.8,release:.1,reverb:0,age:.12,touch:.3}],
  ['Garage Door','Bass',{level:0.54,plan:0,play:1,octave:-1,wave2:0,fine:.42,sub:.45,tone:.3,reso:.28,kick:.4,fDecay:.28,fSustain:.12,sustain:.75,release:.12,grit:.3,reverb:.02}],
  ['Rubber Raft','Bass',{level:0.48,plan:4,play:2,octave:-1,mix:0,sub:.12,glide:.16,tone:.27,reso:.72,grit:.42,kick:.5,fDecay:.22,fSustain:0,sustain:.8,release:.08,touch:.75,reverb:.03}],
  ['Hornet Engine','Bass',{level:0.48,plan:4,play:2,octave:-1,fine:.75,crew:3,spread:.55,sub:.4,tone:.4,reso:.15,grit:.4,kick:.08,sustain:1,release:.15,rate:.2,toTone:.12,reverb:.03}],
  ['Screen Door','Plucks and keys',{level:.65,plan:0,wave1:1,wave2:0,width:.36,mix:.4,sub:.1,tone:.34,reso:.22,kick:.55,fDecay:.2,fSustain:0,fRelease:.2,decay:.55,sustain:0,release:.4,touch:.6,delay:.18,reverb:.16}],
  ['Paper Route','Plucks and keys',{level:0.49,plan:6,wave1:3,wave2:2,tune:12,mix:.22,fine:.1,sub:0,tone:.6,kick:.2,fDecay:.5,fSustain:0,decay:1.6,sustain:.12,release:.5,touch:.7,rate:.52,toTone:.05,chorus:.45,reverb:.14,grit:.2}],
  ['Porch Organ','Plucks and keys',{level:0.36,plan:4,wave1:3,wave2:3,tune:19,fine:.05,mix:.36,sub:.5,tone:.8,kick:.05,fDecay:.05,decay:.1,sustain:1,release:.08,rate:.77,toPitch:.09,chorus:.6,grit:.32,touch:.1,reverb:.12}],
  ['Jar of Fireflies','Plucks and keys',{level:0.48,plan:2,wave1:3,wave2:3,tune:24,fine:.32,mix:.4,sub:0,tone:.85,kick:.1,decay:2.2,sustain:0,release:2.4,touch:.6,follow:.6,delay:.25,reverb:.38,chorus:.3}],
  ['Drive-In Stab','Plucks and keys',{level:0.57,plan:1,wave2:0,tune:7,fine:.2,crew:3,spread:.45,sub:.3,tone:.42,reso:.2,kick:.42,fDecay:.3,fSustain:.1,decay:.45,sustain:.25,release:.25,grit:.35,delay:.16,reverb:.22}],
  ['Lunchbox Clav','Plucks and keys',{level:.68,plan:1,wave1:1,wave2:1,width:.23,tune:12,mix:.22,sub:0,tone:.4,kick:.43,fDecay:.11,fSustain:0,decay:.41,sustain:.07,release:.06,grit:.24,touch:.74}],
  ['Glass Mallets','Plucks and keys',{level:.54,plan:6,wave1:3,wave2:3,tune:19,fine:.04,mix:.28,sub:0,tone:.78,kick:.08,decay:.76,sustain:.02,release:.54,age:.04,grit:0,reverb:.25,delay:.13}],
  ['Rink Organ','Plucks and keys',{level:.42,plan:4,wave1:2,wave2:1,mix:.21,width:.19,tune:12,sub:.36,tone:.53,kick:0,sustain:1,release:.09,chorus:.58,rate:.78,toPitch:.065,age:.08}],
  ['Buzz','Leads',{level:0.42,plan:5,play:1,kind:1,spark:.6,wave2:1,tune:-12,fine:.28,mix:.45,sub:.2,tone:.55,reso:.24,grit:.38,kick:.22,fDecay:.35,sustain:.85,release:.2,rate:.72,toPitch:.08,fade:.15,glide:.06,touch:.7,delay:.16,reverb:.2}],
  ['Bottle Rocket','Leads',{level:0.43,plan:5,play:1,tow:1,tune:14,mix:.85,wave2:0,sub:.2,tone:.68,kick:.18,fDecay:.5,sustain:.9,release:.2,grit:.35,rate:.7,toPitch:.09,fade:.25,glide:.08,delay:.22,reverb:.15}],
  ['Flashlight','Leads',{level:0.52,plan:0,play:2,wave1:2,wave2:3,mix:.35,sub:0,tone:.56,kick:.15,fDecay:.3,attack:.02,sustain:.9,release:.25,rate:.7,toPitch:.12,fade:.3,glide:.14,delay:.26,reverb:.24}],
  ['Whole Neighborhood','Leads',{level:0.4,plan:2,crew:5,spread:.62,fine:.4,sub:.3,tone:.72,kick:.12,sustain:.85,release:.35,lowcut:.12,chorus:.2,delay:.14,reverb:.24,touch:.3}],
  ['Radio Whistle','Leads',{level:.46,plan:2,wave1:3,wave2:2,tune:12,mix:.18,sub:0,play:2,glide:.12,tone:.64,kick:0,attack:.025,sustain:.89,release:.17,rate:.78,toPitch:.095,fade:.13,delay:.22,reverb:.18}],
  ['Arcade Solo','Leads',{level:.44,plan:4,wave1:1,wave2:0,width:.25,play:1,sub:.18,mix:.41,tone:.51,kick:.22,reso:.31,grit:.23,fDecay:.18,sustain:.85,release:.13,delay:.14}],
  ['Treehouse','Pads',{level:0.45,plan:0,wave1:1,wave2:0,width:.4,mix:.5,fine:.45,sub:.25,tone:.42,kick:.16,fAttack:1.1,fDecay:2.5,fSustain:.6,fRelease:1.8,attack:.55,sustain:.9,release:1.7,rate:.28,toWidth:.5,chorus:.65,reverb:.34,touch:.2}],
  ['Night Swim','Pads',{level:0.44,plan:6,wave1:2,wave2:3,tune:12,mix:.35,sub:.35,tone:.44,reso:.2,kick:.1,fAttack:1.8,attack:.9,sustain:1,release:2.6,rate:.2,toTone:.14,chorus:.7,delay:.2,reverb:.5,touch:.15,age:.5}],
  ['Christmas Lights','Pads',{level:0.46,plan:2,crew:3,spread:.42,fine:.38,sub:.12,tone:.55,kick:.06,attack:.24,sustain:.9,release:.9,rate:.68,toPitch:.05,fade:.2,chorus:.5,lowcut:.25,reverb:.32}],
  ['Dream Circuit','Pads',{level:0.5,plan:4,wave1:0,wave2:1,tune:7,width:.3,mix:.5,tone:.4,reso:.42,kick:.1,attack:.3,sustain:.85,release:1.4,lfo:4,lock:1,rate:.86,toTone:.3,toWidth:.3,chorus:.4,delay:.35,reverb:.35}],
  ['Soft Focus','Pads',{level:.5,plan:0,wave1:2,wave2:3,mix:.37,sub:.12,attack:.16,release:1.26,sustain:.84,crew:2,spread:.36,chorus:.33,tone:.42,kick:.09,lowcut:.13,reverb:.24}],
  ['School Orchestra','Brass and voices',{level:.52,plan:6,crew:3,spread:.28,attack:.06,sustain:.76,release:.46,tone:.35,kick:.31,fAttack:.13,fSustain:.37,touch:.51,chorus:.31,reverb:.16}],
  ['Homemade Brass','Brass and voices',{level:0.46,plan:1,fine:.3,sub:.1,tone:.36,reso:.1,kick:.42,fAttack:.07,fDecay:.5,fSustain:.55,fRelease:.2,attack:.03,sustain:.85,release:.2,touch:.75,rate:.67,toPitch:.05,fade:.3,crew:2,spread:.3,chorus:.2,reverb:.16}],
  ['Party Line','Brass and voices',{level:0.51,plan:3,kind:3,spark:.75,wave2:1,tune:-12,width:.22,mix:.4,sub:.1,tone:.72,attack:.02,sustain:.9,release:.2,rate:.69,toPitch:.08,delay:.2,reverb:.2,play:1,glide:.08}],
  ['Kids at the Window','Brass and voices',{level:0.44,plan:6,kind:3,spark:.6,crew:3,spread:.4,fine:.3,sub:.15,tone:.6,attack:.35,sustain:.95,release:1.2,rate:.66,toPitch:.05,chorus:.6,reverb:.45}],
  ['Bike Spokes','Movement',{level:.47,plan:0,lock:1,rate:.57,lfo:1,toTone:.27,reso:.35,tone:.39,kick:.12,sub:.1,sustain:.9,release:.22,delay:.2,chorus:.21}],
  ['Scanner','Movement',{level:.45,plan:4,wave1:1,wave2:1,width:.41,lock:1,rate:.29,lfo:0,toWidth:.6,fine:.3,sub:0,tone:.64,kick:.08,chorus:.35,delay:.12,release:.33}],
  ['Tilt Ride','Movement',{level:0.4,plan:1,play:1,octave:-1,fine:.5,sub:.5,tone:.3,reso:.45,grit:.45,lfo:1,lock:1,rate:.57,toTone:.62,sustain:1,release:.15,reverb:.08}],
  ['Power Lines','Movement',{level:0.42,plan:1,kind:2,spark:.85,wave2:0,mix:.6,sub:.35,tone:.7,grit:.35,sustain:.95,release:.12,delay:.18,reverb:.2,play:1}],
  ['Lift Off','Movement',{level:0.41,plan:2,noise:.6,crew:4,spread:.6,tone:.12,reso:.35,kick:.75,fAttack:3,fSustain:1,fRelease:1,attack:.8,sustain:1,release:1.4,delay:.25,reverb:.45,rate:.5,toPitch:.04}],
];
