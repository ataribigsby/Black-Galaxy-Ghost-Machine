// Exercise the actual Crate handlers with in-memory directories and browser storage.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../parts/sample-crate.js'),'utf8');
const directory=(name,file)=>({name,queryPermission:async()=>'granted',async *entries(){yield [file,{kind:'file'}];}});
const loops=directory('Loops','Beat.wav'),samples=directory('Samples','Snare.wav');
const saved=new Map([['crate',loops]]);
const stars=new Map();
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function studio(pick){
  const nodes=new Map();
  const element=()=>({
    children:[],style:{setProperty(){}},classList:{toggle(){}},dataset:{},lastChild:{},value:'',scrollTop:0,
    replaceChildren(...items){this.children=items;},append(...items){this.children.push(...items);},
    setAttribute(){},removeAttribute(){},focus(){},addEventListener(){},click(){},showModal(){this.open=true;},
    getContext(){return {clearRect(){}};}
  });
  const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  const env=vm.createContext({
    $,window:{showDirectoryPicker:pick},document:{createElement:element,addEventListener(){}},performance,
    localStorage:{getItem:k=>stars.get(k),setItem:(k,v)=>stars.set(k,v)},
    Option:class{},ResizeObserver:class{observe(){}},setInterval(){},stopHearing(){},capture:false,
    loopKit:[null],kit:[null],reel:null,M:{drumNames:['Kick'],LOOP_ROWS:8},pageLetter:()=>'A',loopPlace:()=>'A1',displayDrum:()=> 'Kick',activeLoop:0,activeDrum:0,
    async tapeStore(value,key){if(value===undefined)return saved.get(key);saved.set(key,value);}
  });
  vm.runInContext(source,env);
  return { $,env,async browse(section){$(section+'Browse').onclick();await flush();return $('crateName').textContent;} };
}
(async()=>{
  await checkTogether(false);
  await checkTogether(true);
  let picker;
  const pick=async opts=>{picker=opts;return samples;};
  let {$,browse}=studio(pick);
  assert.equal(await browse('loop'),'Loops');
  $('crateFind').value='beat';$('crateFind').oninput();
  assert.equal(await browse('drum'),'');
  assert.equal($('crateFind').value,'');
  await $('crateChoose').onclick();
  assert.equal(picker.mode,'read');assert.equal(picker.id,'ghost-crate-drums');
  assert.equal(saved.get('crate'),loops);assert.equal(saved.get('crate-drums'),samples);
  assert.equal($('crateSheet').children[0].title,'Snare.wav');
  $('crateWhere').value='loop:0';$('crateWhere').onchange();
  assert.equal($('crateName').textContent,'Samples');
  assert.equal(await browse('tape'),'Loops');
  assert.equal($('crateFind').value,'beat');
  assert.equal($('crateSheet').children[0].title,'Beat.wav');
  assert.equal(await browse('drum'),'Samples');
  const reload=studio(pick);
  assert.equal(await reload.browse('drum'),'Samples');
  assert.equal(await reload.browse('loop'),'Loops');
  let finish;
  saved.set('crate',{...loops,async *entries(){await new Promise(r=>finish=r);yield ['Late.wav',{}];}});
  const slow=studio(pick);
  await slow.browse('loop');await slow.browse('drum');finish();await flush();
  assert.equal(slow.$('crateSheet').children[0].title,'Snare.wav');
  assert.equal(await slow.browse('loop'),'Loops');
  assert.equal(slow.$('crateSheet').children[0].title,'Late.wav');
  const fallback=studio();
  for(const [section,name] of [['loop','Loops'],['drum','Samples']]){
    await fallback.browse(section);fallback.$('crateChoose').onclick();
    fallback.$('crateFolder').files=[{name:'a.wav',webkitRelativePath:name+'/a.wav'}];
    fallback.$('crateFolder').onchange();
  }
  assert.equal(await fallback.browse('loop'),'Loops');
  assert.equal(await fallback.browse('drum'),'Samples');
  async function openFolder(){
    const crate=studio();await crate.browse('loop');const get=crate.$;
    get('crateChoose').onclick();
    get('crateFolder').files=['Drums/Breaks/Hit.wav','Drums/Snare.wav','Melodic/Hit.wav'].map(path=>({
      name:path.split('/').pop(),webkitRelativePath:'Loops/'+path
    }));
    get('crateFolder').onchange();return get;
  }
  const first=await openFolder();
  first('crateSheet').children.find(r=>r.title==='Drums/Breaks/Hit.wav').children[4].onclick({stopPropagation(){}});
  const read=await openFolder();
  read('crateStarred').onclick();
  const rows=()=>read('crateSheet').children.map(row=>row.title);
  assert.deepEqual(rows(),['Drums/Breaks/Hit.wav']);
  const folder=dir=>read('crateShelves').onclick({target:{closest:()=>read('crateShelves').children.find(b=>b.dataset.dir===dir)}});
  folder('Melodic');assert.deepEqual(rows(),[]);
  folder('Drums');assert.deepEqual(rows(),['Drums/Breaks/Hit.wav']);
  read('crateFind').value='snare';read('crateFind').oninput();assert.deepEqual(rows(),[]);
  read('crateStarred').onclick();assert.deepEqual(rows(),['Drums/Snare.wav']);
  console.log('Crate folder separation, legacy connection, search, routing, reload, delayed scan and fallback passed');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Run the real transport and crate against a clock that advances during fitting.
async function checkTogether(match){
  const {$,env,browse}=studio(),starts=[],hits=[],noop=()=>{};
  const buffer={duration:2,getChannelData:()=>new Float32Array(8)};
  const ctx={currentTime:1,createBufferSource:()=>({
    connect:n=>n,start(t,offset){starts.push({t,offset,node:this});},stop(){this.stopped=true;}
  }),createGain:()=>({connect:noop,gain:{setValueAtTime:noop,linearRampToValueAtTime:noop,
    cancelScheduledValues:noop,setTargetAtTime:noop}})};
  Object.assign(env,{ctx,master:{},playing:false,starting:false,startToken:0,step:7,loopBars:3,
    sourceMode:'song',switchMode:m=>env.sourceMode=m,song:[],patterns:[],bpm:120,settings:{swing:0},
    ensureAudio:noop,readAiff:()=>null,decodeSlot:async()=>({buffer}),readBeats:()=>({beats:4,b:2}),
    beatText:String,buildFit:async()=>{ctx.currentTime+=1;return buffer;},requestAnimationFrame:noop,
    hushPreview:noop,kitRestore:null,loopRestore:null,syncPattern:noop,syncConsole:noop,COLS:16,
    currentPattern:()=>({hits:[[1]]}),arpOf:()=>({on:false}),scheduleLoops:noop,notifyStart:noop,
    triggerHit:(r,v,t)=>hits.push(t),lab:{},loop:true,status:m=>assert.fail(m),
    forgetArps:noop,stopHits:noop,endRides:noop,syncRigs:noop,fitForPlay:noop,fitRest:noop,endLoops:noop,markHeard:noop,previewToken:0,clearInterval:noop,
    showStep:noop,restSong:noop,voices:[]});
  env.window.GhostCrunch={sync:noop};
  Object.assign(env.M,{fitSong:s=>s,span:()=>16,loopRuns:noop,HEIGHT:0,songLength:()=>0,advance:s=>({step:s+1,bar:0})});
  const transport=fs.readFileSync(require.resolve('../parts/transport.js'),'utf8');
  vm.runInContext(transport.slice(transport.indexOf('let passSteps'),transport.indexOf('function updateClock'))+
    transport.slice(transport.indexOf('async function start('),transport.indexOf("$('play').addEventListener")),env);
  $('play').click=env.stop;
  await browse('loop');$('crateChoose').onclick();
  $('crateFolder').files=[{name:'Beat.wav',arrayBuffer:async()=>new ArrayBuffer(1)}];
  $('crateFolder').onchange();$('crateMatch').checked=match;
  $('crateHear').onclick();await flush();assert.equal(starts.length,1,$('crateInfo').textContent);
  ctx.currentTime+=.6;
  if(!match)$('crateHear').onclick();
  await $('crateSong').onclick();
  assert.equal(starts.length,2);assert.ok(starts[0].node.stopped);
  assert.equal(env.sourceMode,'pattern');assert.equal(hits.length,1);
  assert.equal(starts[1].t,hits[0]);assert.equal(starts[1].offset,0);assert.equal(starts[1].node.loop,match);
  await $('crateSong').onclick();assert.ok(starts[1].node.stopped);assert.equal(env.playing,false);
}
