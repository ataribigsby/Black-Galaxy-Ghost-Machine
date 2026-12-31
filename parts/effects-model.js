'use strict';
// The Lab's rules: which modules are in the rack, how cables may connect, and how it all saves.
// THE CHANNELS. Sound enters the Lab from 'drums', 'loops' and one 'synth:<instrument id>' for each
// instrument. Every channel's cables end at 'master', where they are blended. From there one more run of
// cables goes from 'master' to 'output', the Speakers. So an effect is on one side of Master or the other.
((root)=>{
  const {types}=typeof module!=='undefined'&&module.exports?require('./modules.js'):root.GhostModules;
  const MAX_MODULES=16,MAX_CABLES=300;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const starting=type=>({...Object.fromEntries(types[type].params.map(([key,,,,,value])=>[key,value])),...Object.fromEntries(Object.entries(types[type].extra||{}).map(([key,e])=>[key,clone(e.start)]))});
  const find=(state,id)=>state.modules.find(m=>m.id===id);
  // Ids look like "drive", then "drive-2", "drive-3" for further copies.
  const validId=(id,type)=>typeof id==='string'&&(id===type||(id.startsWith(type+'-')&&/^([2-9]|[1-9]\d{1,2})$/.test(id.slice(type.length+1))));
  const channel=id=>typeof id==='string'&&(id==='drums'||id==='loops'||/^synth:[^]{1,100}$/.test(id));
  const isSource=id=>id==='master'||channel(id);
  const endOf=source=>source==='master'?'output':'master';
  let synthName=()=>'';                                      // the studio says what each instrument is called
  const nameSynths=fn=>{synthName=fn;};
  function label(id){
    if(id==='drums')return 'Drums';if(id==='loops')return 'Loops';if(id==='master')return 'Master';if(id==='output')return 'Speakers';
    if(id.startsWith('synth:'))return synthName(id.slice(6))||'Instrument';
    const [type,number]=id.split('-');return types[type].name+(number?` ${number}`:'');
  }
  const listed=names=>names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]||'';
  const straight=synths=>[...synths.map(id=>'synth:'+id),'drums','loops'].map(from=>({from,to:'master'})).concat({from:'master',to:'output'});
  // An effect made of two modules, one for each side, counts and comes and goes as one.
  const places=modules=>modules.filter(m=>!types[m.type].partOf).length;
  const partners=type=>Object.keys(types).filter(t=>types[t].partOf===type);
  function defaults(synths=['synth-1']){return {rackVersion:7,bypass:false,connections:straight(synths),modules:Object.keys(types).filter(type=>!types[type].legacy).map(type=>({id:type,type,params:starting(type)}))};}
  // Every channel or Master that has a cable.
  const sources=edges=>[...new Set(edges.map(e=>e.from).filter(isSource))];
  // Does this sound pass through that module? A channel's own path stops at Master.
  function reaches(edges,from,to){
    const visited=new Set();
    function visit(node){
      if(node===to)return true;
      if(visited.has(node)||node==='master'&&from!=='master')return false;
      visited.add(node);
      return edges.some(e=>e.from===node&&visit(e.to));
    }
    return visit(from);
  }
  // Is a cable that leaves this point part of that sound's own path?
  const carries=(edges,source,node)=>node===source||node!=='master'&&reaches(edges,source,node);
  function validateConnections(edges,modules){
    if(!Array.isArray(edges)||edges.length>MAX_CABLES)throw new Error('Too many Lab cables.');
    const ids=new Set(modules.map(m=>m.id)),seen=new Set(),next=new Map();
    for(const e of edges){
      if(!e||!(isSource(e.from)||ids.has(e.from))||!(e.to==='output'||e.to==='master'||ids.has(e.to))||e.from===e.to)throw new Error('Connect an output to a different module’s input.');
      const key=e.from+':'+e.to;if(seen.has(key))throw new Error('That cable is already connected.');seen.add(key);
      if(!next.has(e.from))next.set(e.from,[]);next.get(e.from).push(e.to);
    }
    const from=sources(edges),on=id=>from.filter(s=>reaches(edges,s,id));
    for(const {id} of modules){
      const all=on(id),def=types[modules.find(m=>m.id===id).type];
      if(def.only&&all.some(s=>s!==def.only))throw new Error(`${label(id)} only works on ${label(def.only)}.`);
      if(def.last&&edges.some(e=>e.from===id&&e.to!=='output'))throw new Error(`${label(id)} goes last, right before the Speakers.`);
      if(all.length>1&&all.includes('master'))throw new Error(`${label(id)} can’t be on Master and on ${listed(all.filter(s=>s!=='master').map(label))} at once. Add a second copy of it.`);
    }
    if(from.some(s=>s!=='master'&&reaches(edges,s,'output')))throw new Error('Everything goes through Master on its way to the Speakers.');
    const visiting=new Set(),visited=new Set();
    function visit(node){
      if(visiting.has(node))throw new Error(node==='master'?'Master’s effects come after the blend, so they can only run to the Speakers.':'That cable would create a feedback loop. Try Tape delay’s Feedback slider instead.');
      if(visited.has(node))return;visiting.add(node);for(const n of next.get(node)||[])visit(n);visiting.delete(node);visited.add(node);
    }
    if(next.has('master'))visit('master');
    for(const node of next.keys())visit(node);
    return edges;
  }
  // Any input can take several cables; they are mixed together.
  function connect(state,from,to){
    const connections=[...state.connections,{from,to}];validateConnections(connections,state.modules);return {...state,connections};
  }
  function addModule(state,type){
    if(!Object.hasOwn(types,type))throw new Error('Unknown module.');
    if(types[type].single&&state.modules.some(m=>m.type===type))throw new Error(`${types[type].name} is already in the Lab. It has a side for Drums and a side for Master.`);
    if(places(state.modules)>=MAX_MODULES)throw new Error(`The rack is full: ${MAX_MODULES} modules.`);
    let id=type,n=2;while(find(state,id))id=`${type}-${n++}`;
    return {id,state:{...state,modules:[...state.modules,{id,type,params:starting(type)},...partners(type).map(t=>({id:t,type:t,params:starting(t)}))]}};
  }
  // Removing a module joins the cables on either side, so a chain keeps playing.
  function removeModule(state,id){
    for(const t of partners(find(state,id).type))if(find(state,t))state=removeModule(state,t);
    const inbound=state.connections.filter(e=>e.to===id),outbound=state.connections.filter(e=>e.from===id);
    const connections=state.connections.filter(e=>e.to!==id&&e.from!==id);
    for(const a of inbound)for(const b of outbound)if(!connections.some(e=>e.from===a.from&&e.to===b.to))connections.push({from:a.from,to:b.to});
    if(connections.length>MAX_CABLES)throw new Error('Unplug some cables first. Removing this module would need too many.');
    return {...state,connections,modules:state.modules.filter(m=>m.id!==id)};
  }
  // One-click plug: put a loose module first in this channel's line.
  function insertModule(state,id,target){
    if(state.connections.some(e=>e.from===id||e.to===id))throw new Error('That module is already plugged in.');
    const def=types[find(state,id).type],end=endOf(target);
    if(def.last&&state.connections.some(e=>e.to===end)){              // after everything else, whatever the cables do before it
      const connections=[...state.connections.map(e=>e.to===end?{from:e.from,to:id}:e),{from:id,to:end}];
      validateConnections(connections,state.modules);return {...state,connections};
    }
    if(def.late){                                                    // after this channel's own effects, before any it shares
      const path=trace(state.connections,target)||[],shared=n=>sources(state.connections).some(s=>s!==target&&reaches(state.connections,s,n));
      let from=target;for(const n of path){if(shared(n))break;from=n;}
      if(from!==target){
        const next=state.connections.find(e=>e.from===from),connections=[...state.connections.filter(e=>e!==next),{from,to:id},{from:id,to:next.to}];
        validateConnections(connections,state.modules);return {...state,connections};
      }
    }
    const outs=state.connections.filter(e=>e.from===target);
    const connections=[...state.connections.filter(e=>e.from!==target),{from:target,to:id},
      ...(outs.length?outs.map(e=>({from:id,to:e.to})):[{from:id,to:endOf(target)}])];
    validateConnections(connections,state.modules);return {...state,connections};
  }
  // With a hand-wired split, edit the cables at the join instead of
  // rebuilding the paths. A shared module always feeds its existing outputs.
  function switchSplit(state,id,target,others){
    const edges=state.connections,end=endOf(target);
    const feeds=(a,b)=>reaches(edges,a,b),shared=node=>others.some(o=>feeds(o,node));
    const inputs=edges.filter(e=>e.to===id&&feeds(target,e.from));
    const outputs=edges.filter(e=>e.from===id);
    let connections=edges.slice();
    function add(from,to){
      if(!connections.some(e=>e.from===from&&e.to===to))connections.push({from,to});
    }
    if(inputs.length){
      const upstream=inputs.find(e=>shared(e.from));
      if(upstream)throw new Error('Unplug '+label(target)+' from '+label(upstream.from)+' first. Its output is shared.');
      connections=connections.filter(e=>!inputs.includes(e));
      for(const input of inputs)for(const out of outputs)add(input.from,out.to);
      if(!connections.some(e=>e.to===id))connections=connections.filter(e=>e.from!==id);
      if(!outputs.length&&!feeds(target,end))add(target,end);
    }else{
      if(!feeds(id,end))throw new Error('Connect '+label(id)+' to '+label(end)+' first.');
      // Keep the other channels and any private inserts exactly as wired.
      // Only divert feeds that would otherwise double this signal downstream.
      const joins=edges.filter(e=>feeds(target,e.from)&&!shared(e.from)&&
        !feeds(id,e.from)&&feeds(id,e.to));
      if(!joins.length){
        if(feeds(target,end))throw new Error('These branches already share an output. Use the jacks to choose a branch.');
        add(target,id);
      }else{
        connections=connections.filter(e=>!joins.includes(e));
        for(const e of joins)add(e.from,id);
      }
    }
    validateConnections(connections,state.modules);
    return {...state,connections};
  }
  // The effects a source runs through, in order. null: unplugged. false: its cables split.
  function trace(edges,start,used){
    const path=[],end=endOf(start);
    for(let n=start;n!==end;){
      const outs=edges.filter(e=>e.from===n);
      if(!outs.length&&n===start)return null;
      if(outs.length!==1||n!==start&&isSource(n))return false;
      used?.add(outs[0]);n=outs[0].to;
      if(n!==end)path.push(n);
    }
    return path;
  }
  // A key on an effect: plug this channel in, or take it out. Each effect has a single output, so channels
  // that share one also share everything after it. Each channel may have private effects first, and the
  // shared ones follow, the most widely shared last. Every other channel keeps exactly the effects it had.
  function switchInsert(state,id,target){
    const end=endOf(target),fed=sources(state.connections).filter(s=>reaches(state.connections,s,id));
    if(fed.length&&fed.includes('master')!==(target==='master'))throw new Error(`${label(id)} is on ${listed(fed.map(label))}. Add a second copy of it for ${label(target)}.`);
    let edges=state.connections;
    if(!fed.length&&!reaches(edges,id,end))edges=edges.filter(e=>e.from!==id&&e.to!==id);   // only loose ends
    if(!edges.some(e=>e.from===id||e.to===id))return insertModule({...state,connections:edges},id,target);
    const others=sources(edges).filter(s=>s!==target&&endOf(s)===end),through=s=>state.modules.map(m=>m.id).filter(m=>reaches(edges,s,m));
    // Everyone whose effects are tied up with these, directly or through someone else.
    const group=new Set([id,...through(target)]),crowd=[target];
    for(let grew=true;grew;){grew=false;for(const s of others)if(!crowd.includes(s)&&through(s).some(m=>group.has(m))){crowd.push(s);through(s).forEach(m=>group.add(m));grew=true;}}
    const used=new Set(),paths=new Map(crowd.map(s=>[s,trace(edges,s,used)]));
    if(!fed.length||[...paths.values()].includes(false)||edges.some(e=>!used.has(e)&&(group.has(e.to)||group.has(e.from))))
      return switchSplit({...state,connections:edges},id,target,others);
    const on=new Map([...group].map(m=>[m,new Set(crowd.filter(s=>paths.get(s)?.includes(m)))]));
    const active=on.get(id).has(target);on.get(id)[active?'delete':'add'](target);
    const inside=(a,b)=>[...on.get(a)].every(s=>on.get(b).has(s)),connections=edges.filter(e=>!used.has(e));
    for(const s of crowd){
      if(!paths.get(s)&&s!==target)continue;
      const mine=[...group].filter(m=>on.get(m).has(s));
      for(const a of mine)for(const b of mine)if(!inside(a,b)&&!inside(b,a)){
        const other=a===id?b:a,also=[...on.get(other)].filter(x=>x!==target).map(label);
        throw new Error(active?`${label(id)} runs into ${label(other)}, which ${label(target)} still uses. Take ${label(target)} off ${label(other)} first.`:
          `${label(target)} already shares ${label(other)} with ${listed(also)}. Add a second copy of ${label(id)} for it.`);
      }
      const place=(m,peers)=>paths.get([...peers].find(x=>x!==target)||target).indexOf(m);
      mine.sort((a,b)=>on.get(a).size-on.get(b).size||place(a,on.get(a))-place(b,on.get(a)));
      let from=s;for(const to of [...mine,end]){if(!connections.some(e=>e.from===from&&e.to===to))connections.push({from,to});from=to;}
    }
    validateConnections(connections,state.modules);
    return {...state,connections};
  }
  // Build one replacement route before touching the live graph. If any step
  // fails (e.g. a custom split), the original state and cables stay intact.
  function selectFeed(state,id,target){
    let next=state;
    for(const src of sources(state.connections)){
      if(src!==target&&reaches(next.connections,src,id))next=switchInsert(next,id,src);
    }
    return reaches(next.connections,target,id)?next:switchInsert(next,id,target);
  }
  // Take a channel's own cables away. Cables it shares stay, for the others.
  function clear(state,source){
    const others=sources(state.connections).filter(s=>s!==source),feeds=(s,n)=>carries(state.connections,s,n);
    return {...state,connections:state.connections.filter(e=>!feeds(source,e.from)||others.some(s=>feeds(s,e.from)))};
  }
  function runStraight(state,source){const next=clear(state,source);return {...next,connections:[...next.connections,{from:source,to:endOf(source)}]};}
  // Run cables from wherever this channel's signal stops until it reaches the Speakers.
  function finish(state,source){
    for(let tries=0;tries<4&&!route(state.connections,source);tries++){
      let end=source,past=source==='master';const been=new Set();
      for(let e;!been.has(end)&&(e=state.connections.find(c=>c.from===end));){been.add(end);end=e.to;past||=end==='master';}
      state=connect(state,end,past?'output':'master');
    }
    return state;
  }

  // Projects saved before v1.2 had exactly one of each effect, stored by name.
  function upgrade(raw){
    if(!raw||Array.isArray(raw.modules)||typeof raw.modules!=='object'||!raw.modules)return raw;
    return {...raw,modules:['drive','crusher','lofi','tape','glitch'].map(type=>({id:type,type,params:raw.modules[type]}))};
  }
  // Projects saved before each instrument had its own cables. There were two sources: 'source', where every
  // synth was already blended, and 'drums'. The loops borrowed one of them. Everyone gets their own copy of
  // the cables they used, into the same effects, so the project sounds as it did.
  function separate(edges,synths,loops){
    if(!Array.isArray(edges))return edges;
    const out=[];
    for(const e of edges){
      const to=e?.to==='output'?'master':e?.to;
      if(e?.from==='source')out.push(...synths.map(id=>({from:'synth:'+id,to})));else out.push({from:e?.from,to});
      if(e?.from===loops)out.push({from:'loops',to});
    }
    if(loops==='output')out.push({from:'loops',to:'master'});
    return [...out,{from:'master',to:'output'}];
  }
  // synths: the project's instrument ids. loops: whose effects the loops used in an older project.
  function normalize(raw,{synths,loops='drums'}={}){
    if(raw===undefined)return defaults(synths);
    if(!raw||typeof raw.bypass!=='boolean'||!Array.isArray(raw.modules)||raw.modules.length>MAX_MODULES+4)throw new Error('Invalid Lab settings.');
    const ids=new Set();
    const modules=raw.modules.map(m=>{
      if(!m||typeof m.type!=='string'||!Object.hasOwn(types,m.type)||!validId(m.id,m.type)||ids.has(m.id))throw new Error('Invalid Lab module.');
      ids.add(m.id);const params={};
      for(const [key,,min,max,step]of types[m.type].params){const v=m.params?.[key];if(!Number.isFinite(v)||v<min||v>max||(step===1&&!Number.isInteger(v)))throw new Error(`Invalid ${types[m.type].name} control.`);params[key]=v;}
      for(const [key,e]of Object.entries(types[m.type].extra||{}))params[key]=e.clean(m.params?.[key]);
      return {id:m.id,type:m.type,params};
    });
    let cables=raw.rackVersion>=4?raw.connections:separate(raw.connections,synths||['synth-1'],loops);
    if(synths&&Array.isArray(cables))cables=cables.filter(e=>typeof e?.from!=='string'||!e.from.startsWith('synth:')||synths.includes(e.from.slice(6)));
    validateConnections(cables,modules);
    if(raw.rackVersion===undefined){
      for(const type of ['flux','proton']){
        if(modules.length<MAX_MODULES&&!modules.some(m=>m.type===type))modules.push({id:type,type,params:starting(type)});
      }
    }
    if(places(modules)>MAX_MODULES)throw new Error('Invalid Lab settings.');
    if(!(raw.rackVersion>=3)&&places(modules)<MAX_MODULES&&!modules.some(m=>m.type==='colony'))modules.push({id:'colony',type:'colony',params:starting('colony')});
    if(!(raw.rackVersion>=5)&&places(modules)<MAX_MODULES&&!modules.some(m=>m.type==='daylight'))modules.push({id:'daylight',type:'daylight',params:starting('daylight')});
    // Rack 6 brought the new Bitcrusher. A first one that nothing is plugged into makes way for it; one with cables stays.
    if(!(raw.rackVersion>=6)){
      const wired=id=>cables.some(e=>e.from===id||e.to===id);
      for(let i=modules.length-1;i>=0;i--)if(modules[i].type==='crusher'&&!wired(modules[i].id))modules.splice(i,1);
      if(places(modules)<MAX_MODULES&&!modules.some(m=>m.type==='crunch'))modules.push({id:'crunch',type:'crunch',params:starting('crunch')});
    }
    if(!(raw.rackVersion>=7)&&types.helltrack&&places(modules)<MAX_MODULES&&!modules.some(m=>m.type==='helltrack'))modules.push({id:'helltrack',type:'helltrack',params:starting('helltrack')});
    for(const m of modules.slice())for(const t of partners(m.type))if(!modules.some(x=>x.type===t))modules.push({id:t,type:t,params:starting(t)});
    return {rackVersion:7,bypass:raw.bypass,connections:cables.map(({from,to})=>({from,to})),modules};
  }
  function route(edges,start){const seen=new Set();function walk(n){if(n==='output')return true;if(seen.has(n))return false;seen.add(n);return edges.filter(e=>e.from===n).some(e=>walk(e.to));}return walk(start);}
  // Is sound running through this module and on to the Speakers?
  const live=(edges,id)=>sources(edges).some(s=>reaches(edges,s,id))&&route(edges,id);
  const api={types,places,MAX_MODULES,MAX_CABLES,defaults,normalize,upgrade,validateConnections,connect,addModule,removeModule,insertModule,reaches,carries,switchInsert,selectFeed,
    channel,isSource,endOf,sources,trace,clear,runStraight,finish,live,nameSynths,listed,find,label,route,clone};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GhostLabModel=api;
})(typeof window==='undefined'?globalThis:window);
