'use strict';
// THE EFFECTS LAB: the board on screen, with its modules and cables.
(() => {
  const L=window.GhostLabModel,LabEngine=window.GhostLabEngine;
  const label=L.label;
  let synths=()=>[];                                          // the studio's instruments: {id, name, color, picture, used}
  L.nameSynths(id=>synths().find(i=>i.id===id)?.name);
  const color=id=>id==='drums'?'#ffa55b':id==='loops'?'#ff93ad':id==='master'?'#f3dfb4':id.startsWith('synth:')?synths().find(i=>'synth:'+i.id===id)?.color||'#79e2d4':L.types[id.split('-')[0]]?.color||'#f5f2ff';
  class GhostLab {
    // WHOSE PATCH BAY IS SHOWING. `channel` is 'synth', 'drums', 'loops' or 'master', and `synth` is the
    // instrument that 'synth' stands for. The board shows only that channel's cables.
    constructor({synths:list,onChange,onBeforeChange,onPatch,status}){
      synths=list;this.keys=['synth','drums','loops','master'];this.channel='synth';this.synth=synths()[0].id;this.up=false;
      this.onPatch=onPatch;this.onChange=onChange;this.onBeforeChange=onBeforeChange;this.status=status;this.state=L.defaults();this.pending=null;this.engine=null;
      this.board=document.getElementById('patchBoard');this.bay=document.getElementById('patchBay');this.svg=document.getElementById('patchCables');this.list=document.getElementById('cableList');
      const toggle=document.getElementById('labBayToggle');
      const compact=matchMedia('(max-width: 1130px), (max-height: 680px)');
      const showBay=open=>{
        toggle.setAttribute('aria-expanded',String(open));
        this.board.hidden=document.getElementById('labCableTools').hidden=document.getElementById('labHint').hidden=!open;
        if(!open&&this.pending){this.pending=null;this.drag=null;this.render();}
        if(open)requestAnimationFrame(()=>this.draw());
      };
      const fitBay=()=>showBay(!compact.matches);
      compact.addEventListener('change',fitBay);
      toggle.onclick=()=>{
        compact.removeEventListener('change',fitBay);
        showBay(this.board.hidden);
      };
      fitBay();
      this.buildChannels();this.build();this.panel=new window.GhostScratchPanel(this);this.daylight=new DaylightPanel(this);this.crunch=new window.GhostCrunch.Panel(this);this.render();
      new ResizeObserver(()=>{this.draw();this.panel.thumbs();}).observe(this.board);
      new ResizeObserver(()=>this.panel.thumbs()).observe(document.getElementById('labModules'));
      document.getElementById('labBypass').addEventListener('change',e=>{this.onBeforeChange();this.state.bypass=e.target.checked;this.changed();});
      document.getElementById('labDirect').addEventListener('click',()=>this.preset('direct'));
      document.getElementById('labStarter').addEventListener('click',()=>this.preset('starter'));
      document.getElementById('labUnpatch').addEventListener('click',()=>{const id=this.source();this.onBeforeChange();this.pending=null;const loose=this.visible().filter(e=>!L.sources(this.state.connections).some(s=>L.carries(this.state.connections,s,e.from)));this.state=L.clear(this.state,id);this.state.connections=this.state.connections.filter(e=>!loose.some(l=>l.from===e.from&&l.to===e.to));this.changed();this.status(id==='master'?'Master is unplugged, so everything is silent. Press Reset cables to hear it again.':`${label(id)} is unplugged, so it’s silent. Press Reset cables to hear it again.`);});

      document.getElementById('labCancel').addEventListener('click',()=>{this.pending=null;this.render();});
      this.board.addEventListener('keydown',e=>{if(e.key==='Escape'&&this.pending){e.preventDefault();this.pending=null;this.render();}});
      window.addEventListener('pointermove',e=>{if(this.drag){this.drag.moved ||= Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)>7;if(this.drag.moved)this.draw({x:e.clientX,y:e.clientY});}});
      window.addEventListener('pointerup',e=>{
        if(!this.drag)return;const drag=this.drag;this.drag=null;
        if(drag.moved){this.ignoreClickUntil=performance.now()+300;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.patch-jack[data-kind="input"]');if(target)this.connect(drag.id,target.dataset.module);else{this.pending=null;this.render();}}
      });
      window.addEventListener('pointercancel',()=>{if(this.drag){this.drag=null;this.pending=null;this.render();}});
    }
    getState(){return L.clone(this.state);}
    setState(raw){this.state=L.normalize(raw);this.pending=null;if(this.engine)this.engine.apply(this.state,{reset:true});this.buildRack();this.render();}
    async attach(ctx,source,destination){this.engine=new LabEngine(ctx,source,destination,()=>[...synths().map(i=>'synth:'+i.id),'drums','loops']);const message=await this.engine.init(this.state);document.getElementById('labEngine').textContent=message;return message;}
    // What a key stands for: 'synth' is the chosen instrument.
    source(key=this.channel){return key==='synth'?'synth:'+this.synth:key;}
    // The cables on show: this channel's own, plus any that no sound runs through yet.
    visible(){
      const edges=this.state.connections,id=this.source(),far=id==='master'?'master':'output',from=L.sources(edges);
      return edges.filter(e=>L.carries(edges,id,e.from)||!from.some(s=>L.carries(edges,s,e.from))&&!L.reaches(edges,e.from,far));
    }
    // Keep up with the open pattern's instrument.
    follow(id){this.synth=id;if(this.channel==='synth')this.pending=null;this.render();}
    addSynth(id){this.state=L.runStraight(this.state,'synth:'+id);this.changed();}
    removeSynth(id){this.state=L.clear(this.state,'synth:'+id);if(this.synth===id)this.synth=synths().find(i=>i.id!==id).id;this.changed();}
    // Show a channel: 'drums', 'loops', 'master' or 'synth:<id>'. The board slides one place, up then down in turn.
    show(id,change){
      const moved=id!==this.source();
      if(moved){this.slideFrom();this.pending=null;}
      if(id.startsWith('synth:')){this.channel='synth';this.synth=id.slice(6);}else this.channel=id;
      if(change)change();else this.render();
      if(moved)this.slideIn();
    }
    stopSlide(){for(const m of this.sliding||[])m.cancel();this.sliding=null;this.leaving?.remove();this.leaving=null;this.board.classList.remove('sliding');}
    slideFrom(){
      this.stopSlide();
      if(this.board.hidden||!this.board.offsetParent||!this.bay.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      // A picture of the old patch bay. It keeps the same ids for half a second so it wears the same styles.
      this.leaving=this.bay.cloneNode(true);this.leaving.inert=true;this.leaving.setAttribute('aria-hidden','true');
    }
    slideIn(){
      if(!this.leaving)return;
      const way=(this.up=!this.up)?-1:1,opt={duration:480,easing:'cubic-bezier(.45,.05,.2,1)'};
      this.board.append(this.leaving);this.board.classList.add('sliding');this.draw();
      this.sliding=[this.leaving.animate([{transform:'none'},{transform:`translateY(${way*100}%)`}],{...opt,fill:'forwards'}),
        this.bay.animate([{transform:`translateY(${-way*100}%)`},{transform:'none'}],opt)];
      this.sliding[1].onfinish=()=>this.stopSlide();
    }
    buildChannels(){
      this.row=document.getElementById('labChannels');this.menu=document.getElementById('labMenu');this.picker=document.getElementById('labInstrument');
      this.row.querySelectorAll('[data-channel]').forEach(b=>b.addEventListener('click',()=>b===this.picker?this.openMenu(this.menu.hidden):this.show(b.dataset.channel)));
      document.addEventListener('pointerdown',e=>{if(!this.menu.hidden&&!e.target.closest('#labMenu,#labInstrument'))this.openMenu(false);});
      this.row.addEventListener('keydown',e=>{
        if(this.menu.hidden)return;
        const items=[...this.menu.children],i=items.indexOf(document.activeElement),step={ArrowDown:1,ArrowUp:-1}[e.key];
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.openMenu(false);this.picker.focus();}
        else if(step){e.preventDefault();items[(i+step+items.length)%items.length].focus();}
      });
      this.row.addEventListener('focusout',e=>{if(e.relatedTarget&&!this.row.contains(e.relatedTarget))this.openMenu(false);});
    }
    openMenu(open){
      if(open)this.menu.replaceChildren(...synths().map(i=>{
        const b=document.createElement('button'),name=document.createElement('strong'),use=document.createElement('small'),face=document.createElement('span'),text=document.createElement('span');
        b.type='button';b.style.setProperty('--channel',i.color);b.setAttribute('aria-pressed',String(i.id===this.synth));
        const fx=this.state.modules.filter(m=>L.reaches(this.state.connections,'synth:'+i.id,m.id)).length;
        name.textContent=i.name;use.textContent=(fx?fx+(fx===1?' effect':' effects'):'No effects')+(i.used?'':' • not in use');face.innerHTML=i.picture;face.className='face-picture';text.append(name,use);b.append(face,text);
        b.onclick=()=>{this.openMenu(false);this.picker.focus({preventScroll:true});this.show('synth:'+i.id);};return b;
      }));
      this.menu.hidden=!open;this.picker.setAttribute('aria-expanded',String(open));
      if(open)this.menu.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    }
    // Dress one plug-in key: its name, its color, and whether that channel runs through the effect.
    dressKey(b,key,id){
      const from=this.source(key),on=L.reaches(this.state.connections,from,id),name=label(from);
      b.textContent=name;b.style.setProperty('--lamp',`color-mix(in srgb,${color(from)},#fff 14%)`);b.style.setProperty('--shade',`color-mix(in srgb,${color(from)},#000 22%)`);
      b.setAttribute('aria-pressed',String(on));b.title=(on?'Unplug ':'Plug ')+name+(on?' from ':' into ')+label(id);
      b.setAttribute('aria-label',(on?'Unplug ':'Plug ')+name+(on?' from ':' into ')+label(id));
    }
    build(){
      const makeJack=(id,kind)=>{const button=document.createElement('button');button.type='button';button.className='patch-jack';button.dataset.module=id;button.dataset.kind=kind;button.setAttribute('aria-label',`${label(id)} ${kind}`);button.title=kind==='output'?'Drag or click to begin a cable':'Click to connect, or unplug this input';button.innerHTML='<span class="jack-ring" aria-hidden="true"></span><span>'+(kind==='input'?'In':'Out')+'</span>';
        button.addEventListener('pointerdown',e=>{const id=button.dataset.module;if(kind==='output'&&e.button===0){this.drag={id,x:e.clientX,y:e.clientY,moved:false};this.pending=id;this.draw();}});
        button.addEventListener('click',()=>{const id=button.dataset.module;if(performance.now()<(this.ignoreClickUntil||0))return;if(kind==='output'){this.pending=id;this.render();this.status(`${label(id)} selected. Choose an input, or press Escape to cancel.`);}else if(this.pending)this.connect(this.pending,id);else this.unplug(id);});return button;};
      const io=document.getElementById('labIO');
      for(const id of [this.source(),'output']){
        const card=document.createElement('div');card.className='lab-terminal';card.style.setProperty('--module-color',color(id));
        const name=document.createElement('strong');name.textContent=label(id);
        card.append(name,makeJack(id,id==='output'?'input':'output'));io.append(card);
      }
      this.first=io.firstElementChild;this.last=io.lastElementChild;
      this.rack=document.getElementById('labModules');this.makeJack=makeJack;this.buildRack();
    }
    buildRack(){
      this.rack.replaceChildren();this.instruments=new Map();
      const bay=document.getElementById('labIO');bay.querySelectorAll('.station').forEach(el=>el.remove());
      const priority=m=>m.type==='helltrack'?-1:m.type==='flux'||m.type==='proton'?0:m.type==='colony'?.5:m.type==='daylight'?.4:m.type==='crunch'?.9:1;
      const ordered=this.state.modules.slice().sort((a,b)=>priority(a)-priority(b));
      for(const {id,type,params}of ordered){
        const def=L.types[type],card=document.createElement('section');card.className='lab-module';card.dataset.module=id;card.style.setProperty('--module-color',def.color);card.setAttribute('aria-label',label(id));
        const header=document.createElement('header'),title=document.createElement('h3'),tag=document.createElement('small'),remove=document.createElement('button');
        title.textContent=label(id);tag.textContent=def.tag;
        remove.type='button';remove.className='module-remove';remove.textContent='×';remove.title='Remove module';remove.setAttribute('aria-label',`Remove ${label(id)}`);remove.addEventListener('click',()=>this.remove(id));
        header.append(title,tag,remove);
        card.dataset.type=type;
        header.dataset.maker=def.maker||({drive:'Vulcan  •  OD–3',crusher:'Hexa  /  08',lofi:'Lark Audio',tape:'Meridian  •  T4',glitch:'Parallax  //  μ5',scratch:'Séance  ·  No. 9'})[type]||'Auxiliary';
        const jacks=document.createElement('div');jacks.className='module-jacks';jacks.append(this.makeJack(id,'input'),this.makeJack(id,'output'));const port=document.createElement('div'),name=document.createElement('strong');
        port.className='station';port.dataset.module=id;port.style.setProperty('--module-color',def.color);name.textContent=def.short?label(id).replace(def.name,def.short):label(id);port.append(name,jacks);bay.insertBefore(port,bay.lastElementChild);
        if(def.partOf){name.title=label(id);continue;}                 // the other side of an effect whose card is already there
        card.append(header);
        if(type==='flux'||type==='proton'){
          card.classList.add('fxSpecial');port.dataset.fx=type;
          name.title=label(id);
          if(id!==type)name.textContent=def.name.split(' ')[0]+' '+id.split('-')[1];
          this.instruments.set(id,frontPanel(id,card,type));
        }
        if(type==='colony'){
          card.classList.add('fxSpecial');port.dataset.fx=type;name.title=label(id);
          this.instruments.set(id,combPanel(id,card));
        }
        if(type==='daylight'){card.classList.add('fxSpecial');port.dataset.fx=type;this.instruments.set(id,daylightCard(this,card));}
        if(type==='crunch')this.instruments.set(id,window.GhostCrunch.card(this,id,card));
        const controls=document.createElement('div');controls.className='lab-sliders';
        const pair=document.createElement('div');
        pair.className='plug-pair';pair.setAttribute('role','group');pair.setAttribute('aria-label','Plug in to '+label(id));
        for(const target of def.sides?Object.keys(def.sides):this.keys){
          const plug=document.createElement('button');plug.type='button';plug.className='plug-in';plug.dataset.targetBus=target;
          plug.addEventListener('click',()=>this.plugIn(def.sides?.[target]||id,target));pair.append(plug);
        }
        card.append(pair);
        for(const type of ['pointerenter','focusin'])card.addEventListener(type,()=>{this.traced=id;this.draw();});
        for(const type of ['pointerleave','focusout'])card.addEventListener(type,()=>{this.traced=null;this.draw();});
        for(const [key,name,min,max,step,initial,unit,help]of def.params){
          if(def.card&&!def.card.includes(key))continue;
          const panel=this.instruments.get(id);
          if(unit==='switch'){
            const mode=document.createElement('button');
            mode.type='button';mode.id='lab-'+id+'-'+key;mode.className='fxMode';mode.textContent=name;mode.title=help;
            mode.setAttribute('aria-label',label(id)+' '+name);mode.setAttribute('aria-description',help);
            mode.onclick=()=>{
              const live=L.find(this.state,id).params;
              this.onBeforeChange();live[key]=live[key]?0:1;
              mode.setAttribute('aria-pressed',String(!!live[key]));
              this.engine?.update(id,live);panel.paint(live,null,0,true);this.onChange();
            };
            panel.box.append(mode);continue;
          }
          const wrap=document.createElement('label'),text=document.createElement('span'),output=document.createElement('output'),slider=document.createElement('input');
          if(help){wrap.title=help+'. Double-click to reset.';slider.setAttribute('aria-description',help);slider.dataset.home=initial;}
          wrap.className='control';text.textContent=name;output.id=`lab-${id}-${key}-value`;
          Object.assign(slider,{id:`lab-${id}-${key}`,type:'range',min,max,step,value:params[key]});slider.setAttribute('aria-label',`${label(id)} ${name}`);wrap.htmlFor=slider.id;output.htmlFor=slider.id;
          slider.addEventListener('pointerdown',()=>this.onBeforeChange());slider.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))this.onBeforeChange();});
          slider.addEventListener('input',()=>{const live=L.find(this.state,id).params;live[key]=Number(slider.value);output.value=this.format(live[key],unit);if(this.engine)this.engine.update(id,live);if(panel)panel.paint(live,null,0,true);this.onChange();});
          wrap.append(text,output,slider);controls.append(wrap);
        }
        if(type==='helltrack')this.instruments.set(id,window.HellTrack.card(this,id,card));else if(def.screen==='daylight'){}else if(def.screen==='crunch'){this.instruments.get(id).mount(controls);}else if(def.screen){
          const body=document.createElement('div'),open=document.createElement('button'),cue=document.createElement('span');body.className='scratch-body';
          open.type='button';open.className='scratch-open';open.setAttribute('aria-label',`Open ${label(id)}`);cue.textContent='Open';open.append(document.createElement('canvas'),cue);
          card.addEventListener('click',e=>{if(!e.target.closest('.plug-pair,.module-remove,.control'))this.panel.open(id);});
          body.append(open,controls);card.append(body);
        }else card.append(controls);
        this.rack.append(card);
      }
      for(const {id,type}of ordered)if(L.types[type].last||L.types[type].late){const port=bay.querySelector(`.patch-jack[data-module="${id}"]`).closest('.station');bay.insertBefore(port,bay.lastElementChild);}   // what goes last sits last
      const tile=document.createElement('section');tile.className='lab-add';tile.setAttribute('aria-label','Add a module');
      const title=document.createElement('h3');title.textContent='Add a module';const choices=document.createElement('div');choices.className='add-choices';
      for(const [type,def]of Object.entries(L.types)){if(def.partOf||def.legacy)continue;const b=document.createElement('button');b.type='button';b.textContent=`+ ${def.name}`;b.style.setProperty('--module-color',def.color);b.disabled=L.places(this.state.modules)>=L.MAX_MODULES||!!def.single&&this.state.modules.some(m=>m.type===type);b.addEventListener('click',()=>this.add(type));choices.append(b);}
      tile.append(title,choices);this.rack.append(tile);window.bindDials(this.rack);
    }
    // Keep the small card in step when a knob moves on the open panel.
    syncCard(id){const m=L.find(this.state,id);for(const [key,,,,,,unit]of L.types[m.type].params){const s=document.getElementById(`lab-${id}-${key}`);if(s){s.value=m.params[key];document.getElementById(`lab-${id}-${key}-value`).value=this.format(m.params[key],unit);}}window.syncDials(this.rack);}
    add(type){
      try{
        const next=L.addModule(this.state,type);this.onBeforeChange();this.state=next.state;this.pending=null;this.buildRack();this.changed();
        const card=this.rack.querySelector(`[data-module="${next.id}"]`);card.classList.add('just-added');card.scrollIntoView({block:'nearest'});card.querySelector('.plug-in').focus({preventScroll:true});
        this.status(`${label(next.id)} added. Press a key on it to plug something in, or run your own cables.`);
      }catch(e){this.status(e.message);}
    }
    // A key on an effect. The board slides to that channel, so the cable is always seen to move.
    plugIn(id,key){
      const target=this.source(key);let next;
      try{
        const move=L.find(this.state,id)?.type==='helltrack'&&!L.reaches(this.state.connections,target,id);
        next=move?L.selectFeed(this.state,id,target):L.switchInsert(this.state,id,target);
      }catch(e){this.status(e.message);return;}
      const before=this.state,name=label(target);
      this.show(target,()=>{this.onBeforeChange();this.state=next;this.pending=null;this.changed();this.onPatch();});
      const on=L.reaches(next.connections,target,id),order=(s,from)=>(L.trace(s.connections,from)||[]).join();
      const shuffled=L.sources(next.connections).filter(s=>s!==target&&order(before,s)!==order(next,s)).map(label);
      this.status((on?`${name} plugged into ${label(id)}.`:`${name} unplugged from ${label(id)}.`)+(shuffled.length?` ${L.listed(shuffled)} ${shuffled.length>1?'keep their':'keeps its'} effects, in a new order.`:''));
    }
    remove(id){
      let result;try{result=L.removeModule(this.state,id);}catch(e){this.status(e.message);return;}this.onBeforeChange();this.state=result;this.pending=null;this.buildRack();this.changed();
      this.rack.querySelector('.lab-add button').focus({preventScroll:true});this.status(`${label(id)} removed. Undo brings it back.`);
    }
    unplug(id){
      const shown=this.visible(),index=this.state.connections.findLastIndex(e=>e.to===id&&shown.includes(e));if(index<0){this.status(`Nothing is plugged into ${label(id)}. Pick an Out first.`);return;}
      this.onBeforeChange();const [edge]=this.state.connections.splice(index,1);this.changed();this.status(`${label(edge.from)} unplugged from ${label(id)}.`);
    }
    format(value,unit){return unit==='octave'?(Math.abs(value)<.01?'Natural':`${Math.round(Math.abs(value)*100)}% ${value<0?'low':'high'}`):unit==='dB'?`${value>0?'+':''}${value} dB`:unit==='%'?`${Math.round(value*100)}%`:unit==='bool'?(value?'ON':'OFF'):unit==='Hz'?(value>=1000?`${(value/1000).toFixed(value%100?2:1)} kHz`:`${value} Hz`):`${Number(value.toFixed(1))} ${unit}`;}
    connect(from,to){
      try{const next=L.connect(this.state,from,to);this.onBeforeChange();this.state=next;this.pending=null;this.changed();this.onPatch();this.status(`${label(from)} connected to ${label(to)}.`);}catch(e){this.status(e.message);this.pending=null;this.render();}
    }
    // Both of these change only the patch bay on show.
    preset(kind){
      const id=this.source(),name=label(id);let next=L.runStraight(this.state,id);const chain=[];
      try{
        if(kind==='starter')for(const type of ['tape','lofi','drive']){            // each one goes in at the front of the line
          let found=next.modules.find(m=>m.type===type&&!next.connections.some(e=>e.from===m.id||e.to===m.id))?.id;
          if(!found)({id:found,state:next}=L.addModule(next,type));
          next=L.insertModule(next,found,id);chain.unshift(found);
        }
      }catch(e){this.status(e.message);return;}
      this.onBeforeChange();this.pending=null;this.state={...next,bypass:false};this.buildRack();
      this.changed();if(kind==='starter')this.onPatch();this.status(kind==='direct'?`Cables reset. ${name} goes straight to ${label(L.endOf(id))}.`:`Starter chain: ${[id,...chain,L.endOf(id)].map(label).join(' → ')}.`);
    }
    changed(){if(this.engine)this.engine.apply(this.state);this.render();this.onChange();}
    render(){
      document.getElementById('labBypass').checked=this.state.bypass;
      const edges=this.state.connections,here=this.source(),end=L.endOf(here),shown=this.visible();
      const everyone=[...synths().map(i=>'synth:'+i.id),'drums','loops'],cut=everyone.filter(id=>!L.route(edges,id));
      document.getElementById('labSignal').textContent=this.state.bypass?'Bypass':!cut.length?'All connected':cut.length===everyone.length?'No signal path':cut.length>2?`${cut.length} unplugged`:`${L.listed(cut.map(label))} unplugged`;
      document.getElementById('labPath').textContent=this.state.bypass?'Everything goes directly to the speakers.':
        !cut.length?'Every sound reaches the speakers.':`${L.listed(cut.map(label))} ${cut.length>1?'don’t':'doesn’t'} reach the speakers.`;
      const run=L.trace(edges,here);
      document.getElementById('labHint').textContent=this.pending?`Now pick an In to connect ${label(this.pending)}.`:
        (run?[here,...run,end].map(label).join(' → ')+'. ':run===null?`${label(here)} is unplugged. `:'')+'Press a key on an effect to plug it in, or drag from Out to In. Tap an In to unplug it.';
      // The two ends of the patch bay on show, and the buttons that choose it.
      for(const [card,id]of [[this.first,here],[this.last,end]]){
        const jack=card.querySelector('.patch-jack');card.style.setProperty('--module-color',color(id));card.firstChild.textContent=card.firstChild.title=label(id);
        jack.dataset.module=id;jack.setAttribute('aria-label',`${label(id)} ${jack.dataset.kind}`);
      }
      this.row.querySelectorAll('[data-channel]').forEach(b=>{
        const id=this.source(b.dataset.channel);b.style.setProperty('--channel',color(id));b.setAttribute('aria-pressed',String(b.dataset.channel===this.channel));
        if(b===this.picker)b.querySelector('b').textContent=label(id);
      });
      this.rack.querySelectorAll('.lab-module').forEach(card=>{
        const id=card.dataset.module,sides=L.types[card.dataset.type].sides,all=sides?Object.values(sides):[id];
        card.classList.toggle('idle',!edges.some(e=>all.includes(e.from)||all.includes(e.to)));
        card.classList.toggle('wired',!this.state.bypass&&L.sources(edges).some(s=>all.some(id=>L.reaches(edges,s,id))));
        card.querySelectorAll('.plug-in').forEach(plug=>this.dressKey(plug,plug.dataset.targetBus,sides?.[plug.dataset.targetBus]||id));
        // The keys cannot show the instruments that are out of view, so the caption names them.
        const off=synths().filter(i=>i.id!==this.synth&&L.reaches(edges,'synth:'+i.id,id)),tag=card.querySelector('header small');
        tag.textContent=!off.length?L.types[card.dataset.type].tag:(card.querySelector('.plug-in[aria-pressed=true]')?'Also on ':'On ')+(off.length>2?off.length+' other instruments':L.listed(off.map(i=>i.name)));
        tag.classList.toggle('shared',!!off.length);tag.title=off.length?L.listed(off.map(i=>i.name)):'';
      });
      for(const port of this.bay.querySelectorAll('.station')){const only=L.types[L.find(this.state,port.dataset.module)?.type]?.only;port.hidden=!!only&&only!==here;}   // a one-sided effect shows only on its own patch bay
      document.getElementById('labCancel').hidden=!this.pending;
      this.board.dispatchEvent(new Event('rackchange'));this.board.classList.toggle('lab-bypassed',this.state.bypass);
      for(const {id,type,params}of this.state.modules)for(const [key,,,,,,unit]of L.types[type].params){
        const value=params[key];
        if(unit==='switch'){
          document.getElementById('lab-'+id+'-'+key).setAttribute('aria-pressed',String(!!value));
          this.instruments.get(id).paint(params,null,0,true);
          continue;
        }
        if(!document.getElementById(`lab-${id}-${key}`))continue;
        document.getElementById(`lab-${id}-${key}`).value=value;document.getElementById(`lab-${id}-${key}-value`).value=this.format(value,unit);}
      window.syncDials(this.rack);this.bay.querySelectorAll('.patch-jack').forEach(j=>{const on=shown.some(e=>e[j.dataset.kind==='input'?'to':'from']===j.dataset.module);j.classList.toggle('patched',on);j.classList.toggle('selected',this.pending===j.dataset.module&&j.dataset.kind==='output');j.setAttribute('aria-pressed',String(j.classList.contains('selected')));});
      this.list.replaceChildren();
      this.state.connections.forEach((edge,index)=>{const row=document.createElement('div');row.className='cable-row';row.style.setProperty('--cable-color',color(edge.from));const text=document.createElement('span');text.textContent=`${label(edge.from)} → ${label(edge.to)}`;const remove=document.createElement('button');remove.textContent='Unplug';remove.setAttribute('aria-label',`Unplug ${label(edge.from)} to ${label(edge.to)}`);remove.addEventListener('click',()=>{this.onBeforeChange();this.state.connections.splice(index,1);this.changed();});row.append(text,remove);this.list.append(row);});
      requestAnimationFrame(()=>{this.draw();this.panel?.thumbs();});this.panel?.sync();this.daylight?.sync();this.crunch?.sync();
    }
    draw(pointer){
      if(document.getElementById('labPanel').hidden)return;
      const rect=this.bay.getBoundingClientRect(),w=this.bay.clientWidth,h=this.bay.clientHeight;if(!w||!h)return;
      this.svg.setAttribute('viewBox',`0 0 ${w} ${h}`);this.svg.style.height=h+'px';this.svg.replaceChildren();
      const point=(id,kind)=>{const jack=this.bay.querySelector(`[data-module="${id}"][data-kind="${kind}"] .jack-ring`);if(!jack)return null;const r=jack.getBoundingClientRect();return {x:(r.left+r.width/2-rect.left)*w/rect.width,y:(r.top+r.height/2-rect.top)*h/rect.height};};
      const path=(a,b,stroke,preview=false,faded=false)=>{if(!a||!b)return;let d=`M ${a.x} ${a.y} C ${a.x} ${a.y+60}, ${b.x} ${b.y+60}, ${b.x} ${b.y}`;
        if(!preview && Math.abs(a.y-b.y)>16){
          const top=a.y<b.y?a:b,bot=top===a?b:a;
          const edge=top.x+bot.x<w?10:w-10,dir=edge===10?1:-1;
          const h1=top.y+33,h2=bot.y+36;
          d=`M ${top.x} ${top.y} Q ${top.x} ${h1} ${top.x-dir*20} ${h1}
            L ${edge+dir*13} ${h1} Q ${edge} ${h1} ${edge} ${h1+14}
            L ${edge} ${h2-14} Q ${edge} ${h2} ${edge+dir*13} ${h2}
            L ${bot.x-dir*20} ${h2} Q ${bot.x} ${h2} ${bot.x} ${bot.y}`;
        }
        for(const [width,color]of [[9,'#0b0906'],[7,stroke],[4,'#00000024'],[1.5,'#ffffff4c']]){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',width);p.setAttribute('stroke-linecap','round');if(width===1.5)p.setAttribute('transform','translate(0 -1.5)');if(faded)p.setAttribute('opacity','.16');if(preview)p.setAttribute('stroke-dasharray','5 5');this.svg.append(p);}};
      for(const edge of this.visible())path(point(edge.from,'output'),point(edge.to,'input'),color(edge.from),false,!!this.traced&&edge.from!==this.traced&&edge.to!==this.traced);
      if(this.pending&&pointer)path(point(this.pending,'output'),{x:pointer.x-rect.left,y:pointer.y-rect.top},color(this.pending),true);
    }
    tick(){
      if(document.getElementById('labPanel').hidden)return;
      const now=performance.now();
      for(const [id,panel] of this.instruments){
        if(this.engine||panel.always)panel.paint(L.find(this.state,id).params,this.engine?.units.get(id)?.display,now);   // `always`: alive before the first Play
      }
      if(!this.engine)return;
      const peak=this.engine.level(),db=20*Math.log10(Math.max(peak,1e-5));
      document.getElementById('labMeterFill').style.width=`${Math.max(0,Math.min(100,(db+60)/60*100))}%`;
      document.getElementById('labMeterValue').textContent=db<=-60?'−∞ dB':`${Math.round(db)} dB`;
    }
  }
  window.GhostLab=GhostLab;
})();
