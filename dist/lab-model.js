'use strict';
((root)=>{
  const modules={
    drive:{name:'Overdrive',tag:'SATURATION',color:'#ff925b',params:[['drive','Drive',1,20,.1,5,'×'],['tone','Tone',400,12000,100,4500,'Hz'],['mix','Mix',0,1,.01,.65,'%']]},
    crusher:{name:'Bitcrusher',tag:'DIGITAL DECAY',color:'#bd94ff',params:[['bits','Bit depth',2,16,1,7,'bit'],['rate','Sample rate',1000,48000,100,9000,'Hz'],['mix','Mix',0,1,.01,.65,'%']]},
    lofi:{name:'Lo-fi',tag:'WORN TRANSMISSION',color:'#ffd16e',params:[['band','Bandwidth',500,12000,100,2800,'Hz'],['wow','Wow',0,1,.01,.3,'%'],['wear','Wear',0,1,.01,.35,'%'],['mix','Mix',0,1,.01,.7,'%']]},
    tape:{name:'Tape delay',tag:'MAGNETIC ECHO',color:'#69e8ff',params:[['time','Time',40,1000,5,280,'ms'],['feedback','Feedback',0,.82,.01,.38,'%'],['tone','Tone',500,10000,100,3200,'Hz'],['mix','Mix',0,1,.01,.35,'%']]},
    glitch:{name:'Micro glitch',tag:'CAPTURE / SLICE / REPEAT',color:'#ff74c2',params:[['slice','Slice',20,250,1,80,'ms'],['repeats','Repeats',2,16,1,4,'×'],['chance','Chance',0,1,.01,.65,'%'],['reverse','Reverse',0,1,1,0,'bool'],['mix','Mix',0,1,.01,.7,'%']]}
  };
  const clone=x=>JSON.parse(JSON.stringify(x));
  function defaults(){return {bypass:false,connections:[{from:'source',to:'output'}],modules:Object.fromEntries(Object.entries(modules).map(([id,m])=>[id,Object.fromEntries(m.params.map(([key,,,,,value])=>[key,value]))]))};}
  function validateConnections(edges){
    if(!Array.isArray(edges)||edges.length>16)throw new Error('Invalid Lab cables.');
    const seen=new Set(),occupied=new Set(),adj={};
    for(const e of edges){
      if(!e||!(e.from==='source'||Object.hasOwn(modules,e.from))||!(e.to==='output'||Object.hasOwn(modules,e.to))||e.from===e.to)throw new Error('Connect an output to a different module’s input.');
      const key=e.from+':'+e.to;if(seen.has(key))throw new Error('That cable is already connected.');seen.add(key);
      if(e.to!=='output'&&occupied.has(e.to))throw new Error('Each effect input takes one cable.');occupied.add(e.to);
      (adj[e.from]??=[]).push(e.to);
    }
    const visiting=new Set(),visited=new Set();
    function visit(node){if(visiting.has(node))throw new Error('That cable would create a feedback loop. Use the Tape delay feedback control instead.');if(visited.has(node))return;visiting.add(node);for(const next of adj[node]||[])visit(next);visiting.delete(node);visited.add(node);}
    for(const node of Object.keys(adj))visit(node);
    return edges;
  }
  function connect(edges,from,to){
    const next=edges.filter(e=>!(e.from===from&&e.to===to)&&(to==='output'||e.to!==to));next.push({from,to});validateConnections(next);return next;
  }
  function normalize(raw){
    if(raw===undefined)return defaults();
    if(!raw||typeof raw.bypass!=='boolean')throw new Error('Invalid Lab settings.');
    validateConnections(raw.connections);
    for(const [id,m]of Object.entries(modules))for(const [key,,min,max,step]of m.params){const v=raw.modules?.[id]?.[key];if(!Number.isFinite(v)||v<min||v>max||(step===1&&!Number.isInteger(v)))throw new Error(`Invalid ${m.name} control.`);}
    return clone(raw);
  }
  function route(edges){const seen=new Set();function walk(n){if(n==='output')return true;if(seen.has(n))return false;seen.add(n);return edges.filter(e=>e.from===n).some(e=>walk(e.to));}return walk('source');}
  const api={modules,defaults,normalize,validateConnections,connect,route,clone};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GhostLabModel=api;
})(typeof window==='undefined'?globalThis:window);
