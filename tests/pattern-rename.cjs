// Exercise the pattern editor without loading samples or writing a real project.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const controls={},$=id=>controls[id]??={
  addEventListener(type,fn){this['on'+type]=fn;},
  replaceChildren(){this.options=[];},append(option){this.options.push(option);},
  focus(){},select(){}
};
const patterns=['A','B','C'].map(id=>({id,name:id}));
let saves=0,undos=0;
const env=vm.createContext({
  $,patterns,selectedId:'C',M:{MAX_PATTERNS:16},document:{createElement:()=>({})},
  currentPattern:()=>patterns.find(p=>p.id===env.selectedId),
  remember:()=>undos++,persist:()=>saves++,status(){}
});
vm.runInContext(fs.readFileSync(require.resolve('../parts/patterns.js'),'utf8'),env);
const field=$('patternName'),key=key=>field.onkeydown({key,preventDefault(){}});
function edit(id,value){
  env.selectedId=id;
  env.renderBank();
  $('rename').onclick();
  assert.equal(field.value,env.currentPattern().name);
  field.value=value;
}
edit('B','Bridge');
env.renderBank();
$('savePatternName').onclick();
edit('A',' Intro ');
key('Enter');
edit('C','Ending');
field.onblur({relatedTarget:null});
edit('A','Discard');
key('Escape');
edit('B','  ');
key('Enter');
// A replacement project or another screen can change the selection mid-edit.
edit('A','Stale');
env.selectedId='C';
env.renderBank();
key('Enter');
assert.deepEqual(patterns.map(p=>p.name),['Intro','Bridge','Ending']);
assert.deepEqual($('patternSelect').options.map(o=>o.textContent),patterns.map(p=>p.name));
assert.equal(saves,3);
assert.equal(undos,3);
console.log('Pattern renaming, cancellation and selection changes passed');
