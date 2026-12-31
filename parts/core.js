'use strict';
// CORE: the names every part shares. What is playing, which pattern is open, the studio synth's knobs, and the message line.
const $ = id => document.getElementById(id);
const M=window.GhostMachineModel, {ROWS,COLS,emptyGrid}=M, STORAGE='bggm-studio-79-notes-v1';
let noteDefaults=M.makeNote();
const noteNames = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const definitions = [
  ['attack','Attack',0.005,1,0.005,0.015,'envelope',v => `${Math.round(v*1000)} ms`,'How slowly a note fades in'],
  ['decay','Decay',0.03,2,0.01,0.32,'envelope',v => `${v.toFixed(2)} s`,'How fast the first burst settles'],
  ['sustain','Sustain',0,1,0.01,0.22,'envelope',v => `${Math.round(v*100)}%`,'Level while the note is held'],
  ['release','Release',0.03,3,0.01,0.38,'envelope',v => `${v.toFixed(2)} s`,'How long a note rings out'],
  ['cutoff','Brightness',0,1,0.001,0.73,'main',v => `${Math.round(cutoffHz(v)).toLocaleString()} Hz`,'Dark and muffled to bright and open'],
  ['resonance','Resonance',0.1,15,0.1,1.8,'tone',v => `${v.toFixed(1)} Q`,'Adds a whistle at the brightness point'],
  ['bass','Bass',-12,12,0.5,1,'tone',v => `${v>0?'+':''}${v} dB`,''],
  ['treble','Treble',-12,12,0.5,-1,'tone',v => `${v>0?'+':''}${v} dB`,''],
  ['delay','Echo',0,0.65,0.01,0.16,'main',v => `${Math.round(v*100)}%`,'Repeats that trail behind each note'],
  ['reverb','Space',0,0.8,0.01,0.18,'main',v => `${Math.round(v*100)}%`,'How big the room sounds'],
  ['swing','Swing',0,0.6,0.01,0,'tone',v => `${Math.round(v*100)}%`,'Makes the rhythm lean and shuffle'],
  ['blend','Blend',0,1,.01,0,'layer',v=>Math.round(v*100)+'% B','Crossfade from A to B. Turn up to hear B'],
  ['interval','Interval',-12,12,1,0,'layer',v=>(v>0?'+':'')+v+' st','Tune B above or below A in semitones'],
  ['fine','Detune',-50,50,1,7,'layer',v=>(v>0?'+':'')+v+' ct','Fine tuning for B in cents'],
  ['sub','Sub',0,1,.01,0,'layer',v=>Math.round(v*100)+'%','Add a sine wave one octave below A'],
  ['lfoRate','Rate',.1,12,.1,4.5,'motion',v=>v.toFixed(1)+' Hz','Speed of pitch, filter and level modulation'],
  ['vibrato','Vibrato',0,100,1,0,'motion',v=>v+' ct','Vary the pitch of both oscillators in cents'],
  ['sweep','Sweep',0,36,.5,0,'motion',v=>v+' st','Sweep the filter around Brightness in semitones'],
  ['tremolo','Tremolo',0,1,.01,0,'motion',v=>Math.round(v*100)+'%','Pulse the synth level with the LFO'],
  ['synthLevel','Synth mix',0,1,.01,1,'mix',v=>Math.round(v*100)+'%','Set the synth level independently of the drums'],
  ['volume','Volume',0,1,0.01,0.55,'volume',v => `${Math.round(v*100)}%`,''],
];

const percent=v=>Math.round(v*100)+'%';

const defaults = Object.fromEntries(definitions.map(d => [d[0],d[5]]));
Object.assign(defaults,{waveB:'sawtooth',lfoShape:'sine',filterMode:'lowpass'});
let pattern = emptyGrid(), settings = {...defaults}, bpm = 112, octave = 3;
// THE INSTRUMENTS. Each has its own sound and its own audio path (a "rig"). A pattern names the
// one it plays in pattern.synth. `inst` is the open pattern's instrument; `settings` is its sound.
let instruments=[{id:'synth-1',type:'studio',name:'Synth 1',finish:0,wave:'triangle',settings}],inst=instruments[0];
const rigs=new Map();let rackIn,rackFor=null;
// What an instrument must offer to be plugged in. Add a kind here and the drawer and song can use it:
//   build(inst, out) returns a rig {join, level, ...}    update(rig, now) follows the knobs
//   follow(voice) applies the knobs to a note already sounding
//   play(rig, midi, time, gate, velocity) sounds a note  dispose(rig) unplugs it
let patterns=[{id:'first',name:'Night Transmission',grid:pattern,hits:M.emptyHits(),loops:M.emptyLoops(),octave,page:0,bars:1,synth:'synth-1'}],selectedId='first',song=[{id:'first',at:0,bars:1,of:1}],mode='pattern',loop=true;
let sourceMode='pattern',screenMode='pattern',audioReady;   // what Play plays, and what the Sequencer shows
let songBar=0, displayedBar=-1, scheduleDone=false, startToken=0;
let undoProject = null, playing = false, starting = false, timer, step = 0, nextTime = 0, queue = [], displayedStep = -1;
let ctx, master, roomSound;
const voices = new Set(), cells = [], stepLabels = [];
const lab=new window.GhostLab({synths:()=>instruments.map(i=>({id:i.id,name:i.name,used:patterns.some(p=>p.synth===i.id),
  color:typeof finishOf==='function'?finishOf(i)[1]:'#79e2d4',picture:typeof machine==='function'?machine(i):''})),onPatch:()=>{},onChange:()=>{eqSync();persist();},onBeforeChange:()=>remember(),status:message=>status(message)});
const lamps=Array.from({length:16},()=>$('steps').appendChild(document.createElement('i')));
let view='home',meters=[],nextRefresh=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

// One project-wide sample bank, with a separate hit grid for every pattern.
let mixer=M.mixerDefaults(),kit=M.drumNames.map(()=>null),drumPanel=false,activeDrum=0,selectedHit=null;
let synthOpen=false;
let synthBus,drumBus,dryMix,drumInput,kitBusy=false,kitQueue=Promise.resolve(),kitRestore=Promise.resolve();
const drumVoices=new Set(),channels=[];

function cutoffHz(v) { return 60 * Math.pow(300,v); }
let noticeTimer;
function status(message){
  clearTimeout(noticeTimer);$('status').textContent=message;$('status').classList.add('show');
  noticeTimer=setTimeout(()=>$('status').classList.remove('show'),3400);
}
function currentPattern(){return patterns.find(p=>p.id===selectedId);}
