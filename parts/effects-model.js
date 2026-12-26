'use strict';
// The Lab's rules: which modules are in the rack, how cables may connect, and how it all saves.
((root)=>{
  const {types}=typeof module!=='undefined'&&module.exports?require('./modules.js'):root.GhostModules;
  const MAX_MODULES=16,MAX_CABLES=50;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const starting=type=>({...Object.fromEntries(types[type].params.map(([key,,,,,value])=>[key,value])),...Object.fromEntries(Object.entries(types[type].extra||{}).map(([key,e])=>[key,clone(e.start)]))});
  const find=(state,id)=>state.modules.find(m=>m.id===id);
  // Ids look like "drive", then "drive-2", "drive-3" for further copies.
  const validId=(id,type)=>typeof id==='string'&&(id===type||(id.startsWith(type+'-')&&/^([2-9]|[1-9]\d{1,2})$/.test(id.slice(type.length+1))));
  function label(id){
    if(id==='source')return 'Synth';if(id==='drums')return 'Drums';if(id==='output')return 'Speakers';
    const [type,number]=id.split('-');return types[type].name+(number?` ${number}`:'');
  }
  function defaults(){return {rackVersion:3,bypass:false,connections:[{from:'source',to:'output'},{from:'drums',to:'output'}],modules:Object.keys(types).map(type=>({id:type,type,params:starting(type)}))};}
  function validateConnections(edges,modules){
    if(!Array.isArray(edges)||edges.length>MAX_CABLES)throw new Error('Too many Lab cables.');
    const ids=new Set(modules.map(m=>m.id)),seen=new Set(),next=new Map();
    for(const e of edges){
      if(!e||!(e.from==='source'||e.from==='drums'||ids.has(e.from))||!(e.to==='output'||ids.has(e.to))||e.from===e.to)throw new Error('Connect an output to a different module’s input.');
      const key=e.from+':'+e.to;if(seen.has(key))throw new Error('That cable is already connected.');seen.add(key);
      if(!next.has(e.from))next.set(e.from,[]);next.get(e.from).push(e.to);
    }
    const visiting=new Set(),visited=new Set();
    function visit(node){if(visiting.has(node))throw new Error('That cable would create a feedback loop. Try Tape delay’s Feedback slider instead.');if(visited.has(node))return;visiting.add(node);for(const n of next.get(node)||[])visit(n);visiting.delete(node);visited.add(node);}
    for(const node of next.keys())visit(node);
    return edges;
  }
  // Any input can take several cables; they are mixed together.
  function connect(state,from,to){
    const connections=[...state.connections,{from,to}];validateConnections(connections,state.modules);return {...state,connections};
  }
  function addModule(state,type){
    if(!Object.hasOwn(types,type))throw new Error('Unknown module.');
    if(state.modules.length>=MAX_MODULES)throw new Error(`The rack is full: ${MAX_MODULES} modules.`);
    let id=type,n=2;while(find(state,id))id=`${type}-${n++}`;
    return {id,state:{...state,modules:[...state.modules,{id,type,params:starting(type)}]}};
  }
  // Removing a module joins the cables on either side, so a chain keeps playing.
  function removeModule(state,id){
    const inbound=state.connections.filter(e=>e.to===id),outbound=state.connections.filter(e=>e.from===id);
    const connections=state.connections.filter(e=>e.to!==id&&e.from!==id);
    for(const a of inbound)for(const b of outbound)if(!connections.some(e=>e.from===a.from&&e.to===b.to))connections.push({from:a.from,to:b.to});
    if(connections.length>MAX_CABLES)throw new Error('Unplug some cables first. Removing this module would exceed 50 connections.');
    return {...state,connections,modules:state.modules.filter(m=>m.id!==id)};
  }
  // One-click plug: put a loose module last in line, just before the Speakers.
  function insertModule(state,id,target='both'){
    if(state.connections.some(e=>e.from===id||e.to===id))throw new Error('That module is already plugged in.');
    if(target!=='both'){
      const outs=state.connections.filter(e=>e.from===target);
      const connections=[...state.connections.filter(e=>e.from!==target),{from:target,to:id},
        ...(outs.length?outs.map(e=>({from:id,to:e.to})):[{from:id,to:'output'}])];
      validateConnections(connections,state.modules);return {...state,connections};
    }
    const feeds=state.connections.filter(e=>e.to==='output').map(e=>({from:e.from,to:id}));
    const connections=[...state.connections.filter(e=>e.to!=='output'),...(feeds.length?feeds:[{from:'source',to:id},{from:'drums',to:id}]),{from:id,to:'output'}];
    validateConnections(connections,state.modules);return {...state,connections};
  }
  function reaches(edges,from,to){
    const visited=new Set();
    function visit(node){
      if(node===to)return true;
      if(visited.has(node))return false;
      visited.add(node);
      return edges.some(e=>e.from===node&&visit(e.to));
    }
    return visit(from);
  }
  // With a hand-wired split, edit the cables at the join instead of
  // rebuilding the paths. A shared module always feeds its existing outputs.
  function switchSplit(state,id,target,other){
    const edges=state.connections;
    const feeds=(a,b)=>reaches(edges,a,b);
    const inputs=edges.filter(e=>e.to===id&&feeds(target,e.from));
    const outputs=edges.filter(e=>e.from===id);
    let connections=edges.slice();
    function add(from,to){
      if(!connections.some(e=>e.from===from&&e.to===to))connections.push({from,to});
    }
    if(inputs.length){
      const upstream=inputs.find(e=>feeds(other,e.from));
      if(upstream)throw new Error('Unplug '+label(target)+' from '+label(upstream.from)+' first. Its output is shared.');
      connections=connections.filter(e=>!inputs.includes(e));
      for(const input of inputs)for(const out of outputs)add(input.from,out.to);
      if(!connections.some(e=>e.to===id))connections=connections.filter(e=>e.from!==id);
      if(!outputs.length&&!feeds(target,'output'))add(target,'output');
    }else{
      if(!feeds(id,'output'))throw new Error('Connect '+label(id)+' to Speakers first.');
      // Keep the other instrument and any private inserts exactly as wired.
      // Only divert feeds that would otherwise double this signal downstream.
      const joins=edges.filter(e=>feeds(target,e.from)&&!feeds(other,e.from)&&
        !feeds(id,e.from)&&feeds(id,e.to));
      if(!joins.length){
        if(feeds(target,'output'))throw new Error('These branches already share an output. Use the jacks to choose a branch.');
        add(target,id);
      }else{
        connections=connections.filter(e=>!joins.includes(e));
        for(const e of joins)add(e.from,id);
      }
    }
    validateConnections(connections,state.modules);
    return {...state,connections};
  }
  // Each effect has a single physical output. The two instrument paths can
  // have private inserts, then share one chain from the point where they meet.
  function switchInsert(state,id,target){
    const other=target==='source'?'drums':'source',edges=state.connections;
    if(!edges.some(e=>e.from===id||e.to===id))return insertModule(state,id,target);
    const active=reaches(edges,target,id);
    const used=new Set();
    function trace(start){
      const path=[];
      for(let n=start;n!=='output';){
        const outs=edges.filter(e=>e.from===n);
        if(!outs.length&&n===start)return null;
        if(outs.length!==1)return false;
        used.add(outs[0]);n=outs[0].to;
        if(n!=='output')path.push(n);
      }
      return path;
    }
    let a=trace(target),b=trace(other);
    const involved=new Set([...(a||[]),...(b||[])]);
    if(a===false||b===false||!involved.has(id)||edges.some(e=>!used.has(e)&&(involved.has(e.to)||involved.has(e.from)))){
      return switchSplit(state,id,target,other);
    }
    // Move only the selected insert across the mix point, leaving all the
    // other effects in their original order. Never create a second dry path.
    const common=(a||[]).filter(n=>n!==id&&b?.includes(n));
    const separate=path=>path?.filter(n=>n!==id&&!common.includes(n));
    const stays=b?.includes(id);
    a=separate(a)||[];b=separate(b);
    if(!active)common.unshift(id);
    else if(stays)b.push(id);
    const connections=edges.filter(e=>!used.has(e));
    function wire(start,privatePath){
      if(!privatePath)return;
      let from=start;
      for(const to of [...privatePath,...common,'output']){
        if(!connections.some(e=>e.from===from&&e.to===to))connections.push({from,to});
        from=to;
      }
    }
    wire(target,a);wire(other,b);
    validateConnections(connections,state.modules);
    return {...state,connections};
  }

  // The modules in order when the cables form one simple chain, otherwise null.
  function chain(edges){
    const order=['source'];while(order.at(-1)!=='output'){const out=edges.filter(e=>e.from===order.at(-1));if(out.length!==1)return null;order.push(out[0].to);}
    return order.length-1===edges.length?order:null;
  }
  // Projects saved before v1.2 had exactly one of each effect, stored by name.
  function upgrade(raw){
    if(!raw||Array.isArray(raw.modules)||typeof raw.modules!=='object'||!raw.modules)return raw;
    return {...raw,modules:['drive','crusher','lofi','tape','glitch'].map(type=>({id:type,type,params:raw.modules[type]}))};
  }
  function normalize(raw){
    if(raw===undefined)return defaults();
    if(!raw||typeof raw.bypass!=='boolean'||!Array.isArray(raw.modules)||raw.modules.length>MAX_MODULES)throw new Error('Invalid Lab settings.');
    const ids=new Set();
    const modules=raw.modules.map(m=>{
      if(!m||typeof m.type!=='string'||!Object.hasOwn(types,m.type)||!validId(m.id,m.type)||ids.has(m.id))throw new Error('Invalid Lab module.');
      ids.add(m.id);const params={};
      for(const [key,,min,max,step]of types[m.type].params){const v=m.params?.[key];if(!Number.isFinite(v)||v<min||v>max||(step===1&&!Number.isInteger(v)))throw new Error(`Invalid ${types[m.type].name} control.`);params[key]=v;}
      for(const [key,e]of Object.entries(types[m.type].extra||{}))params[key]=e.clean(m.params?.[key]);
      return {id:m.id,type:m.type,params};
    });
    validateConnections(raw.connections,modules);
    if(raw.rackVersion===undefined){
      for(const type of ['flux','proton']){
        if(modules.length<MAX_MODULES&&!modules.some(m=>m.type===type))modules.push({id:type,type,params:starting(type)});
      }
    }
    if(!(raw.rackVersion>=3)&&modules.length<MAX_MODULES&&!modules.some(m=>m.type==='colony'))modules.push({id:'colony',type:'colony',params:starting('colony')});
    return {rackVersion:3,bypass:raw.bypass,connections:raw.connections.map(({from,to})=>({from,to})),modules};
  }
  function route(edges,start='source'){const seen=new Set();function walk(n){if(n==='output')return true;if(seen.has(n))return false;seen.add(n);return edges.filter(e=>e.from===n).some(e=>walk(e.to));}return walk(start);}
  const api={types,MAX_MODULES,MAX_CABLES,defaults,normalize,upgrade,validateConnections,connect,addModule,removeModule,insertModule,reaches,switchInsert,chain,find,label,route,clone};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GhostLabModel=api;
})(typeof window==='undefined'?globalThis:window);
