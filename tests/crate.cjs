// Exercise the actual Crate handlers with in-memory directories and browser storage.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../parts/sample-crate.js'),'utf8');
const directory=(name,file)=>({name,queryPermission:async()=>'granted',async *entries(){yield [file,{kind:'file'}];}});
const loops=directory('Loops','Beat.wav'),samples=directory('Samples','Snare.wav');
const saved=new Map([['crate',loops]]);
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
  vm.runInNewContext(source,{
    $,window:{showDirectoryPicker:pick},document:{createElement:element,addEventListener(){}},performance,
    Option:class{},ResizeObserver:class{observe(){}},setInterval(){},stopHearing(){},capture:false,
    loopKit:[null],kit:[null],reel:null,M:{drumNames:['Kick']},displayDrum:()=> 'Kick',activeLoop:0,activeDrum:0,
    async tapeStore(value,key){if(value===undefined)return saved.get(key);saved.set(key,value);}
  });
  return { $,async browse(section){$(section+'Browse').onclick();await flush();return $('crateName').textContent;} };
}
(async()=>{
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
  console.log('Crate folder separation, legacy connection, search, routing, reload, delayed scan and fallback passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
