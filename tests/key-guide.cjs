'use strict';
// Run the keyboard guide with a small stand-in for the menu and check every octave.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function element(){
  return {children:[],append(child){this.children.push(child)},setAttribute(){},close(){}};
}
const elements={},$=id=>elements[id]??=element();
let saves=0,undos=0;
const noop=()=>{};
const guide=vm.runInNewContext(fs.readFileSync(require.resolve('../parts/key-guide.js'),'utf8')+'\nkeyGuide',{
  $,M:{HEIGHT:73},document:{createElement:element},window:{addEventListener:noop},
  remember:()=>undos++,persist:()=>saves++,render:noop,labelNotes:noop,lightNotes:noop
});
assert.equal(guide.value,null);
const banks=$('keyChoices').children;
for(const [mode,steps] of [['major',[0,2,4,5,7,9,11]],['minor',[0,2,3,5,7,8,10]]]){
  const bank=banks.find(b=>b.children[0].textContent===mode);
  for(let root=0;root<12;root++){
    bank.children[root+1].onclick();
    assert.equal(guide.value,mode+'-'+root);
    for(let r=0;r<73;r++){
      const interval=(72-r-root+12)%12;
      assert.equal(!!guide.degree(r),steps.includes(interval));
      if(guide.degree(r))assert.equal(guide.degree(r).root,interval===0);
    }
  }
}
guide.restore('minor-0');
assert.equal($('keyNotes').textContent,'C · D · E♭ · F · G · A♭ · B♭');
$('keyOff').onclick();
assert.equal(guide.value,null);
for(const id of [null,undefined,'minor-99',{}]){
  guide.restore(id);assert.equal(guide.value,null);assert.equal(guide.degree(0),undefined);
}
assert.equal(saves,25);assert.equal(undos,25);
console.log('All song keys, scale degrees, Off and legacy project defaults passed');
