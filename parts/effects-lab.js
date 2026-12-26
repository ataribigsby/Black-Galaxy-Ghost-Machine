'use strict';
// THE EFFECTS LAB: the board on screen, with its modules and cables.
(() => {
  const L=window.GhostLabModel,LabEngine=window.GhostLabEngine;
  const label=L.label;
  const color=id=>id==='source'?'#79e2d4':id==='drums'?'#ffa55b':L.types[id.split('-')[0]]?.color||'#f5f2ff';
  class GhostLab {
    constructor({onChange,onBeforeChange,onPatch,status}){
      this.onPatch=onPatch;this.onChange=onChange;this.onBeforeChange=onBeforeChange;this.status=status;this.state=L.defaults();this.pending=null;this.engine=null;
      this.board=document.getElementById('patchBoard');this.svg=document.getElementById('patchCables');this.list=document.getElementById('cableList');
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
      this.build();this.panel=new window.GhostScratchPanel(this);this.render();
      new ResizeObserver(()=>{this.draw();this.panel.thumbs();}).observe(this.board);
      new ResizeObserver(()=>this.panel.thumbs()).observe(document.getElementById('labModules'));
      document.getElementById('labBypass').addEventListener('change',e=>{this.onBeforeChange();this.state.bypass=e.target.checked;this.changed();});
      document.getElementById('labDirect').addEventListener('click',()=>this.preset('direct'));
      document.getElementById('labStarter').addEventListener('click',()=>this.preset('starter'));
      document.getElementById('labUnpatch').addEventListener('click',()=>{this.onBeforeChange();this.state.connections=[];this.changed();this.status('Everything is unplugged, so it’s silent. Connect Synth or Drums to the Speakers to hear them again.');});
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
    async attach(ctx,source,destination){this.engine=new LabEngine(ctx,source,destination);const message=await this.engine.init(this.state);document.getElementById('labEngine').textContent=message;return message;}
    build(){
      const makeJack=(id,kind)=>{const button=document.createElement('button');button.type='button';button.className='patch-jack';button.dataset.module=id;button.dataset.kind=kind;button.setAttribute('aria-label',`${label(id)} ${kind}`);button.title=kind==='output'?'Drag or click to begin a cable':'Click to connect, or unplug this input';button.innerHTML='<span class="jack-ring" aria-hidden="true"></span><span>'+(kind==='input'?'In':'Out')+'</span>';
        button.addEventListener('pointerdown',e=>{if(kind==='output'&&e.button===0){this.drag={id,x:e.clientX,y:e.clientY,moved:false};this.pending=id;this.draw();}});
        button.addEventListener('click',()=>{if(performance.now()<(this.ignoreClickUntil||0))return;if(kind==='output'){this.pending=id;this.render();this.status(`${label(id)} selected. Choose an input, or press Escape to cancel.`);}else if(this.pending)this.connect(this.pending,id);else this.unplug(id);});return button;};
      const io=document.getElementById('labIO');
      for(const id of ['source','drums','output']){
        const card=document.createElement('div');card.className='lab-terminal';card.style.setProperty('--module-color',color(id));
        const name=document.createElement('strong');name.textContent=label(id);
        card.append(name,makeJack(id,id==='output'?'input':'output'));io.append(card);
      }
      this.rack=document.getElementById('labModules');this.makeJack=makeJack;this.buildRack();
    }
    buildRack(){
      this.rack.replaceChildren();this.instruments=new Map();
      const bay=document.getElementById('labIO');bay.querySelectorAll('.station').forEach(el=>el.remove());
      const priority=m=>m.type==='flux'||m.type==='proton'?0:m.type==='colony'?.5:1;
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
        port.className='station';port.dataset.module=id;port.style.setProperty('--module-color',def.color);name.textContent=def.short?label(id).replace(def.name,def.short):label(id);port.append(name,jacks);bay.insertBefore(port,bay.lastElementChild);card.append(header);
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
        const controls=document.createElement('div');controls.className='lab-sliders';
        const pair=document.createElement('div'),caption=document.createElement('span');
        pair.className='plug-pair';pair.setAttribute('role','group');pair.setAttribute('aria-label','Plug in to '+label(id));
        caption.textContent='Plug in';pair.append(caption);
        for(const target of ['source','drums']){
          const plug=document.createElement('button');plug.type='button';plug.className='plug-in';plug.dataset.targetBus=target;
          plug.textContent=label(target);plug.setAttribute('aria-label','Plug '+label(target)+' into '+label(id));
          plug.addEventListener('click',()=>this.plugIn(id,target));pair.append(plug);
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
        if(def.screen){
          const body=document.createElement('div'),open=document.createElement('button'),cue=document.createElement('span');body.className='scratch-body';
          open.type='button';open.className='scratch-open';open.setAttribute('aria-label',`Open ${label(id)}`);cue.textContent='Open';open.append(document.createElement('canvas'),cue);
          card.addEventListener('click',e=>{if(!e.target.closest('.plug-pair,.module-remove,.control'))this.panel.open(id);});
          body.append(open,controls);card.append(body);
        }else card.append(controls);
        this.rack.append(card);
      }
      const tile=document.createElement('section');tile.className='lab-add';tile.setAttribute('aria-label','Add a module');
      const title=document.createElement('h3');title.textContent='Add a module';const choices=document.createElement('div');choices.className='add-choices';
      for(const [type,def]of Object.entries(L.types)){const b=document.createElement('button');b.type='button';b.textContent=`+ ${def.name}`;b.style.setProperty('--module-color',def.color);b.disabled=this.state.modules.length>=L.MAX_MODULES;b.addEventListener('click',()=>this.add(type));choices.append(b);}
      tile.append(title,choices);this.rack.append(tile);window.bindDials(this.rack);
    }
    // Keep the small card in step when a knob moves on the open panel.
    syncCard(id){const m=L.find(this.state,id);for(const [key,,,,,,unit]of L.types[m.type].params){const s=document.getElementById(`lab-${id}-${key}`);if(s){s.value=m.params[key];document.getElementById(`lab-${id}-${key}-value`).value=this.format(m.params[key],unit);}}window.syncDials(this.rack);}
    add(type){
      try{
        const next=L.addModule(this.state,type);this.onBeforeChange();this.state=next.state;this.pending=null;this.buildRack();this.changed();
        const card=this.rack.querySelector(`[data-module="${next.id}"]`);card.classList.add('just-added');card.scrollIntoView({block:'nearest'});card.querySelector('.plug-in').focus({preventScroll:true});
        this.status(`${label(next.id)} added. Press Synth or Drums, or run your own cables.`);
      }catch(e){this.status(e.message);}
    }
    plugIn(id,target){
      try{
        const next=L.switchInsert(this.state,id,target);
        this.onBeforeChange();this.state=next;this.pending=null;this.changed();this.onPatch();
        const on=L.reaches(next.connections,target,id);
        this.status(label(id)+(on?' plugged into ':' unplugged from ')+label(target)+'.');
      }catch(e){this.status(e.message);}
    }
    remove(id){
      let result;try{result=L.removeModule(this.state,id);}catch(e){this.status(e.message);return;}this.onBeforeChange();this.state=result;this.pending=null;this.buildRack();this.changed();
      this.rack.querySelector('.lab-add button').focus({preventScroll:true});this.status(`${label(id)} removed. Undo brings it back.`);
    }
    unplug(id){
      const index=this.state.connections.findLastIndex(e=>e.to===id);if(index<0){this.status(`Nothing is plugged into ${label(id)}. Pick an Out first.`);return;}
      this.onBeforeChange();const [edge]=this.state.connections.splice(index,1);this.changed();this.status(`${label(edge.from)} unplugged from ${label(id)}.`);
    }
    format(value,unit){return unit==='octave'?(Math.abs(value)<.01?'Natural':`${Math.round(Math.abs(value)*100)}% ${value<0?'low':'high'}`):unit==='dB'?`${value>0?'+':''}${value} dB`:unit==='%'?`${Math.round(value*100)}%`:unit==='bool'?(value?'ON':'OFF'):unit==='Hz'?(value>=1000?`${(value/1000).toFixed(value%100?2:1)} kHz`:`${value} Hz`):`${Number(value.toFixed(1))} ${unit}`;}
    connect(from,to){
      try{const next=L.connect(this.state,from,to);this.onBeforeChange();this.state=next;this.pending=null;this.changed();this.onPatch();this.status(`${label(from)} connected to ${label(to)}.`);}catch(e){this.status(e.message);this.pending=null;this.render();}
    }
    preset(kind){this.onBeforeChange();this.state.bypass=false;this.pending=null;
      const chain=['source'];
      if(kind==='starter')for(const type of ['drive','lofi','tape']){
        let found=this.state.modules.find(m=>m.type===type)?.id;
        if(!found){try{const next=L.addModule(this.state,type);this.state=next.state;found=next.id;}catch{continue;}}
        chain.push(found);
      }
      chain.push('output');this.state.connections=chain.slice(1).map((to,i)=>({from:chain[i],to}));this.state.connections.push({from:'drums',to:'output'});this.buildRack();
      this.changed();if(kind==='starter')this.onPatch();this.status(kind==='direct'?'Cables reset. Your music goes straight to the Speakers.':`Starter chain: ${chain.map(label).join(' → ')}.`);
    }
    changed(){if(this.engine)this.engine.apply(this.state);this.render();this.onChange();}
    render(){
      document.getElementById('labBypass').checked=this.state.bypass;
      const edges=this.state.connections;
      const paths=['source','drums'].filter(id=>L.route(edges,id));
      document.getElementById('labSignal').textContent=this.state.bypass?'Bypass':paths.length===2?'Both connected':paths.length?label(paths[0])+' connected':'No signal path';
      document.getElementById('labPath').textContent=this.state.bypass?'Both instruments go directly to the speakers.':
        !paths.length?'Connect Synth or Drums to the speakers.':
        paths.length===1?label(paths[0])+' reaches the speakers. The other output is unpatched.':
        'Synth and Drums reach the speakers. Each effect has Synth and Drums keys. Press a lit key to unplug that instrument.';
      document.getElementById('labHint').textContent=this.pending?`Now pick an In to connect ${label(this.pending)}.`:'Press Synth or Drums on an effect, or drag from Out to In. Tap an In to unplug it.';
      this.rack.querySelectorAll('.lab-module').forEach(card=>{
        const id=card.dataset.module;
        card.classList.toggle('idle',!edges.some(e=>e.from===id||e.to===id));
        card.classList.toggle('wired',!this.state.bypass&&['source','drums'].some(bus=>L.reaches(edges,bus,id)));
        card.querySelectorAll('.plug-in').forEach(plug=>{
          const target=plug.dataset.targetBus,on=L.reaches(edges,target,id);
          plug.setAttribute('aria-pressed',String(on));
          plug.title=(on?'Unplug ':'Plug ')+label(target)+(on?' from ':' into ')+label(id);
        });
      });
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
      window.syncDials(this.rack);this.board.querySelectorAll('.patch-jack').forEach(j=>{const on=this.state.connections.some(e=>e[j.dataset.kind==='input'?'to':'from']===j.dataset.module);j.classList.toggle('patched',on);j.classList.toggle('selected',this.pending===j.dataset.module&&j.dataset.kind==='output');j.setAttribute('aria-pressed',String(j.classList.contains('selected')));});
      this.list.replaceChildren();
      this.state.connections.forEach((edge,index)=>{const row=document.createElement('div');row.className='cable-row';row.style.setProperty('--cable-color',color(edge.from));const text=document.createElement('span');text.textContent=`${label(edge.from)} → ${label(edge.to)}`;const remove=document.createElement('button');remove.textContent='Unplug';remove.setAttribute('aria-label',`Unplug ${label(edge.from)} to ${label(edge.to)}`);remove.addEventListener('click',()=>{this.onBeforeChange();this.state.connections.splice(index,1);this.changed();});row.append(text,remove);this.list.append(row);});
      requestAnimationFrame(()=>{this.draw();this.panel?.thumbs();});this.panel?.sync();
    }
    draw(pointer){
      if(document.getElementById('labPanel').hidden)return;
      const rect=this.board.getBoundingClientRect(),w=this.board.clientWidth,h=this.board.clientHeight;if(!w||!h)return;
      this.svg.setAttribute('viewBox',`0 0 ${w} ${h}`);this.svg.style.height=h+'px';this.svg.replaceChildren();
      const point=(id,kind)=>{const jack=this.board.querySelector(`[data-module="${id}"][data-kind="${kind}"] .jack-ring`);if(!jack)return null;const r=jack.getBoundingClientRect();return {x:(r.left+r.width/2-rect.left)*w/rect.width,y:(r.top+r.height/2-rect.top)*h/rect.height};};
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
      for(const edge of this.state.connections)path(point(edge.from,'output'),point(edge.to,'input'),color(edge.from),false,!!this.traced&&edge.from!==this.traced&&edge.to!==this.traced);
      if(this.pending&&pointer)path(point(this.pending,'output'),{x:pointer.x-rect.left,y:pointer.y-rect.top},color(this.pending),true);
    }
    tick(){
      if(!this.engine||document.getElementById('labPanel').hidden)return;
      const now=performance.now();
      for(const [id,panel] of this.instruments){
        panel.paint(L.find(this.state,id).params,this.engine.units.get(id)?.display,now);
      }
      const peak=this.engine.level(),db=20*Math.log10(Math.max(peak,1e-5));
      document.getElementById('labMeterFill').style.width=`${Math.max(0,Math.min(100,(db+60)/60*100))}%`;
      document.getElementById('labMeterValue').textContent=db<=-60?'−∞ dB':`${Math.round(db)} dB`;
    }
  }
  window.GhostLab=GhostLab;
})();
