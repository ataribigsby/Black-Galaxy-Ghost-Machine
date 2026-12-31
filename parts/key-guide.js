'use strict';
// A project-wide keyboard guide. Pitches and pattern data stay chromatic.
const keyGuide=(()=>{
  const menu=$('keyPicker'),button=$('keyButton'),value=$('keyValue'),off=$('keyOff');
  const choices=new Map(),letters='CDEFGAB',natural=[0,2,4,5,7,9,11];
  let selected=null;
  const degree=r=>selected?.notes[(M.HEIGHT-1-r)%12];
  function restore(id){
    selected=choices.get(id)||null;
    value.hidden=!selected;
    value.textContent=selected?.name||'';
    button.title=selected?selected.scale.join(' · '):'Highlight notes in the song key';
    $('keyNotes').textContent=selected?button.title:'Highlight matching keys across all patterns.';
    off.setAttribute('aria-pressed',String(!selected));
    for(const choice of choices.values())choice.el.setAttribute('aria-pressed',String(choice===selected));
  }
  function choose(id){
    menu.close();
    if(id===(selected?.id??null))return;
    remember();restore(id);labelNotes();render(false);lightNotes();persist();
  }
  // Advance a letter per degree to get e.g. E-flat (not D-sharp) in C minor.
  function bank(mode,roots,steps){
    const group=document.createElement('div'),heading=document.createElement('h3');
    heading.textContent=mode;group.append(heading);$('keyChoices').append(group);
    roots.split(' ').forEach((root,pc)=>{
      const id=mode+'-'+pc,name=root+' '+mode,notes=[],el=document.createElement('button');
      const scale=steps.map((step,i)=>{
        const tone=(pc+step)%12,letter=(letters.indexOf(root[0])+i)%7;
        const accidental=(tone-natural[letter]+12)%12;
        const spelling=letters[letter]+(accidental===11?'♭':accidental===1?'♯':'');
        notes[tone]={name:spelling,root:i===0};
        return spelling;
      });
      el.type='button';el.textContent=root;el.setAttribute('aria-label',name);el.title=scale.join(' · ');
      el.onclick=()=>choose(id);group.append(el);
      choices.set(id,{id,name,notes,scale,el});
    });
  }
  bank('major','C D♭ D E♭ E F F♯ G A♭ A B♭ B',[0,2,4,5,7,9,11]);
  bank('minor','C C♯ D E♭ E F F♯ G G♯ A B♭ B',[0,2,3,5,7,8,10]);
  function position(){
    if(!menu.open)return;
    const r=button.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
    menu.style.left=Math.max(6,Math.min(r.left,innerWidth-w-6))+'px';
    const y=r.bottom+h+8<=innerHeight?r.bottom+6:r.top-h-6;
    menu.style.top=Math.max(6,Math.min(y,innerHeight-h-6))+'px';
  }
  button.onclick=()=>{
    menu.showModal();button.setAttribute('aria-expanded','true');position();
    (selected?.el||choices.get('major-0').el).focus({preventScroll:true});
  };
  menu.onclose=()=>button.setAttribute('aria-expanded','false');
  menu.onclick=e=>{
    const r=menu.getBoundingClientRect();
    if(e.target===menu&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))menu.close();
  };
  window.addEventListener('resize',position);
  $('keyClose').onclick=()=>menu.close();
  off.onclick=()=>choose(null);
  restore(null);
  return {restore,degree,get value(){return selected?.id??null},
    description(r){const d=degree(r);return d?', '+(d.root?'root of ':'in ')+selected.name:''}};
})();
