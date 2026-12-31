'use strict';
// INSTRUMENT PICTURES: the little portrait of each kind of instrument. The menu of instruments, the
// nameplate, the song's rows, the Mixer and the Effects Lab all show these.
// Each is a flat drawing, 120 by 64, of the real panel's most recognizable things. It is given the
// instrument's finish: metal (the trim) and light (whatever glows). A new kind adds one entry here.
// Parts with a class (pic-spin, pic-float, pic-wave, pic-flame, pic-needle) move while a menu card is pointed at.
const PICTURES=(()=>{
  const dots=(list,r,fill)=>list.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>').join('');
  const row=(n,x,gap,y)=>Array.from({length:n},(_,k)=>[x+k*gap,y]);
  const shell=(fill,metal)=>'<rect x="3" y="4" width="114" height="57" rx="7" fill="'+fill+'" stroke="'+metal+'" stroke-width="3"/>';
  // A knob: a dark skirt, a colored cap and a pointer.
  const knobs=(list,r,cap,mark)=>list.map(([x,y],k)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#17110d"/><circle cx="'+x+'" cy="'+y+'" r="'+r*.72+'" fill="'+cap+'"/><path d="M'+x+' '+y+'v-'+r*.7+'" stroke="'+mark+'" stroke-width="1.3" transform="rotate('+(-70+k*53%150)+' '+x+' '+y+')"/>').join('');
  return {
    memory:(metal,light)=>shell('#23433f',metal)+
      '<rect x="10" y="10" width="100" height="27" rx="4" fill="#091917" stroke="#ac966c"/><path class="pic-wave" d="M13 24h7l3-6 4 13 5-18 6 17 4-12 5 9 7-4 7 2 4-8 7 15 6-18 5 16 4-10 4 5h15" stroke="#99f5cc" fill="none"/><path d="M36 11v25M60 11v25M84 11v25" stroke="#ff9a50" stroke-width="2"/>'+knobs(row(6,15,18,49),7,'#dfcd9e','#201810'),
    // Soultron: a homemade spaceship dashboard. Washing machine window, television, throttle.
    orbit:(metal,light)=>shell('#b3251a',metal)+
      '<circle cx="23" cy="21" r="13" fill="#d8d6ca"/><circle cx="23" cy="21" r="9" fill="#141a3c"/><circle class="pic-float" cx="26" cy="18" r="3" fill="#f3ead0"/>'+
      '<rect x="42" y="9" width="42" height="26" rx="5" fill="#ddd3b4"/><rect x="46" y="12" width="29" height="20" rx="4" fill="#05080c"/><path class="pic-wave" d="M49 24q4-9 8 0t8 0 7-3" fill="none" stroke="'+light+'" stroke-width="1.8"/>'+
      '<rect x="102" y="9" width="7" height="26" fill="#e0a81e"/><rect x="99" y="17" width="13" height="5" rx="2" fill="#8e1512"/><rect x="10" y="40" width="100" height="17" rx="2" fill="#7cbcb2"/>'+
      [0,1,2,3,4,5,6].map(k=>dots([[19+k*13.6,48.5]],4.6,['#14130f','#efe6d0','#d9a51c','#1f5aa0'][k%4])).join(''),

    // The Séance Cabinet: veiled singers behind an arched window, between red curtains, under a gold moth.
    seance:(metal,light)=>{
      const ghost=(x,y,s,o)=>'<g transform="translate('+x+' '+y+') scale('+s+')" opacity="'+o+'"><path d="M-11 30Q-10 14-8 6Q-7-7 0-7T8 6Q10 14 11 30Q8 27 5.500 30T0 30-5.500 30-11 30Z" fill="'+light+'"/><ellipse cy="3.500" rx="4.600" ry="6.400" fill="#f4fff9"/>'+
        '<path d="M-3 1.600h2M1 1.600h2" stroke="#12302a" stroke-width="1.300"/><ellipse cy="6.300" rx="1.500" ry="2.200" fill="#0b1f1a"/></g>';
      return shell('#6e3a1c',metal)+
        '<path d="M10 53V25Q10 11 24 11H66Q80 11 80 25V53Z" fill="#0a2b26" stroke="#d3a344" stroke-width="2.200"/>'+
        '<g class="pic-float">'+ghost(29,24,.72,.6)+ghost(61,24,.72,.6)+ghost(45,20,1,.95)+'</g>'+
        '<path d="M11.200 25Q11.200 12.200 24 12.200H27Q25 30 15.500 36Q20 44 19 52H11.200ZM78.800 25Q78.800 12.200 66 12.200H63Q65 30 74.500 36Q70 44 71 52H78.800Z" fill="#a3211d"/><path d="M12 36h4.500M73.500 36H78" stroke="#f0c25a" stroke-width="2"/>'+
        '<path d="M26 52v-6M64 52v-6" stroke="#f1e6c6" stroke-width="3"/><g class="pic-flame" fill="#ffd061"><path d="M26 45q-2.600-2 0-6 2.600 4 0 6Z"/><path d="M64 45q-2.600-2 0-6 2.600 4 0 6Z"/></g>'+
        '<path d="M45 11Q38 3 33 7.500 35 14 45 12.500 55 14 57 7.500 52 3 45 11Z" fill="#e0ab3f"/>'+dots([[38,8.700],[52,8.700]],1.500,'#5b2d12')+
        '<rect x="86" y="11" width="25" height="12" rx="2" fill="#0a1f1b"/><path class="pic-wave" d="M89 17.500q2.500-5 5 0t5 0 5 0 4-2" fill="none" stroke="'+light+'" stroke-width="1.500"/>'+
        knobs([[90.500,32],[98.500,32],[106.500,32],[94.500,45],[102.500,45]],3.700,'#efe6d0','#3a1d0d');
    },

    // The Fun Machine: a walnut home organ with a rainbow light window, colored tabs and a few keys.
    fun:(metal,light)=>shell('#5b2f16',metal)+
      '<rect x="7" y="8" width="106" height="24" rx="3" fill="#e8dbb8"/><path d="M7 17h27M86 23h27" stroke="#5a2a14" stroke-width="6"/><path d="M7 16.500h27M86 22.500h27" stroke="#d9681d" stroke-width="2"/><path d="M7 18.500h27M86 24.500h27" stroke="#e3a72a" stroke-width="2"/>'+
      '<rect x="36" y="6" width="48" height="27" rx="5" fill="#2a1409"/><rect x="39" y="9" width="42" height="21" rx="3" fill="#160a05"/>'+
      '<g class="pic-float" fill="none" stroke-width="2.600"><path d="M43 30a17 17 0 0 1 34 0" stroke="#ff4b2b"/><path d="M46 30a14 14 0 0 1 28 0" stroke="#ffa51f"/><path d="M49 30a11 11 0 0 1 22 0" stroke="#c9d63a"/><path d="M52 30a8 8 0 0 1 16 0" stroke="#2fb5a0"/></g><path d="M56 30a4 4 0 0 1 8 0" fill="'+light+'"/>'+
      knobs([[14,14],[26,14],[94,14],[106,14]],4.600,'#c9a04a','#2a130a')+knobs([[14,27],[26,27],[94,27],[106,27]],4.600,'#c9a04a','#2a130a')+
      ['#7d8b2f','#7d8b2f','#d9681d','#a8321b','#a8321b','#e3a72a','#e3a72a','#efe5cd','#efe5cd'].map((c,k)=>'<rect x="'+(10+k*11.300)+'" y="35" width="9" height="8" rx="1.500" fill="'+c+'"/>').join('')+
      '<rect x="8" y="45.500" width="104" height="14" fill="#0f0c0a"/>'+Array.from({length:13},(_,k)=>'<rect x="'+(8.500+k*8)+'" y="46" width="7.300" height="13" rx="1" fill="#f3ead4"/>').join('')+
      [0,1,3,4,5,7,8,10,11].map(k=>'<rect x="'+(13.700+k*8)+'" y="46" width="5" height="8" fill="#17130f"/>').join(''),

    // The Undertow: Station 6, with a striped mission insignia and a depth gauge.
    undertow:(metal,light)=>shell('#e9dfc2',metal)+
      '<path d="M5 18h25" stroke="#d94a2e" stroke-width="5"/><path d="M5 23h25" stroke="#f4aa3f" stroke-width="5"/>'+
      '<circle cx="17" cy="21" r="9" fill="#183452" stroke="#fff2cf"/><ellipse cx="17" cy="21" rx="11" ry="3" transform="rotate(-32 17 21)" stroke="#ffad41" fill="none"/>'+
      '<rect x="29" y="10" width="58" height="32" rx="6" fill="#26302b"/><rect x="32" y="13" width="52" height="26" rx="4" fill="#03170f"/>'+
      '<g fill="none" stroke="'+light+'" opacity=".28"><circle cx="58" cy="26" r="6"/><circle cx="58" cy="26" r="12"/><path d="M33 26H83M58 13.500V38.500"/></g>'+
      '<path class="pic-float" d="M40 25Q47 17 59 20 67 21.500 71 25L78 19.500Q76.500 25.500 78.500 31.500L71 27Q64 33 52 32.500 43 32 40 25Z" fill="'+light+'"/><circle cx="46.500" cy="24.500" r="1.300" fill="#03170f"/><path d="M41.500 28q4 1.500 7.500 0" fill="none" stroke="#03170f" stroke-width="1.200"/>'+
      '<circle cx="100" cy="19" r="9" fill="#2a2723"/><circle cx="100" cy="19" r="7" fill="#f0e9d2"/><path d="M95 17a5.500 5.500 0 0 1 10 0" fill="none" stroke="#5b564a"/><path class="pic-needle" d="M100 21L96 15.500" stroke="#c0301c" stroke-width="1.500"/>'+
      '<path d="M94 33h12M94 36.500h12M94 40h12" stroke="#2a3530" stroke-width="2"/>'+
      '<rect x="6" y="43" width="108" height="15" rx="3" fill="#22384b"/>'+
      dots([[12,36],[17,36],[22,36]],1.9,'#df4c2d')+'<path d="M17 45v11M33 45v11" stroke="#080e16" stroke-width="4"/><path d="M11 49h12M27 52h12" stroke="#ff793d" stroke-width="5"/>'+
      knobs(row(2,46,13,50),5,'#ffbe55','#fff1d0')+
      knobs(row(2,72,13,50),5,'#75bab9','#fff1d0')+'<path d="M97 47v7m8-7v7" stroke="#e9dcbd" stroke-width="3"/>',

    // Rumplestiltsong: under a harvest moon, the wheel spins three straw strings into one gold thread.
    rumple:(metal,light)=>{
      const spokes=[0,30,60,90,120,150].map(a=>'<path d="M53 15.500V41.500" transform="rotate('+a+' 53 28.500)"/>').join('');
      return shell('#7a431d',metal)+
        '<rect x="22" y="8.500" width="68" height="40" rx="5" fill="#120d1c"/><circle cx="60" cy="27" r="17" fill="#e08a35"/><path d="M23 41q8-4 16-1t18-1 32 1v3.500q0 4-4 4H27q-4 0-4-4Z" fill="#0b0810"/>'+
        '<path d="M56 8.500H27q-5 0-5 5v30q0 5 5 5H56" fill="none" stroke="#e6d196" stroke-width="2.600"/><path d="M56 8.500H85q5 0 5 5v30q0 5-5 5H56" fill="none" stroke="'+light+'" stroke-width="2.600"/>'+
        '<g fill="none" stroke="#ead9a0" stroke-width="1.700"><path d="M23.500 18Q40 18 53 28.500M23.500 28.500H53M23.500 39Q40 39 53 28.500"/></g>'+
        '<g class="pic-spin" fill="none" stroke="#3d1c0a" stroke-width="1.600">'+spokes+'<circle cx="53" cy="28.500" r="12.500" stroke-width="3"/></g><circle cx="53" cy="28.500" r="2.600" fill="#8c4a20"/>'+
        '<path class="pic-wave" d="M55 28.500q3.500-8 7 0t7 0 7 0 6 0h7" fill="none" stroke="'+light+'" stroke-width="2.600" stroke-linecap="round"/>'+
        '<path d="M70 47.500Q69 40 74 38.500L73 34.500Q74 27.500 81 27 87 27 87.500 32.500 84.500 30 81.500 33L82 38.500Q87 41 86 47.500Z" fill="#c22a1c"/><path d="M73 34.500Q78 32.500 81.800 33.500L82 38.500 76 39.500 69.500 38.500 73.500 36.500Z" fill="#dda06a"/>'+dots([[87.300,33]],1.500,'#ffd666')+
        '<path d="M95 12h16M95 33h16" stroke="#4a230d" stroke-width="4" stroke-linecap="round"/><rect x="97" y="14" width="12" height="17" rx="1.500" fill="'+light+'"/><path d="M97 18h12M97 22.500h12M97 27h12" stroke="#7d4b0c" stroke-width="1.100"/>'+
        knobs([[13,16],[13,29],[13,42]],4.600,'#c98a4a','#2c1507')+knobs([[103,43]],4.600,'#c98a4a','#2c1507')+
        '<path d="M12 55.500H108" stroke="#e6d196" stroke-width="2.400" stroke-dasharray="5 3"/><path d="M60 55.500H108" stroke="'+light+'" stroke-width="2.400" stroke-dasharray="5 3"/>';
    },

    // Walter Whitekeys, the original synth: brushed metal between walnut cheeks, with a row of keys.
    studio:(metal,light)=>'<rect x="3" y="4" width="114" height="57" rx="7" fill="#7a4526"/><path d="M7 11Q9 30 7 54M113 11Q111 30 113 54" stroke="#a9693f" stroke-width="1.500" fill="none"/>'+
      '<rect x="11" y="4" width="98" height="57" fill="'+metal+'"/><path d="M11 4H109V7H11Z" fill="#fff" opacity=".35"/><path d="M11 7H109V17Q60 27 11 19Z" fill="#fff" opacity=".12"/>'+
      '<rect x="16" y="11" width="36" height="18" rx="3" fill="#0b1c19"/><path class="pic-wave" d="M19 20.500q4-10 8 0t8 0 8 0 6-3" fill="none" stroke="'+light+'" stroke-width="2.200"/>'+
      knobs(row(4,62,13.600,20),5.600,'#e4dbc4','#1a120c')+
      '<rect x="11" y="34" width="98" height="27" fill="#0f0c0a"/>'+Array.from({length:11},(_,k)=>'<rect x="'+(12.500+k*8.700)+'" y="36" width="8" height="23" rx="1.200" fill="#f3ead4"/>').join('')+
      [0,1,3,4,5,7,8].map(k=>'<rect x="'+(18.300+k*8.700)+'" y="36" width="5.200" height="14" rx="1" fill="#17130f"/>').join('')
  };
})();
function machine(i){
  const [metal,light]=finishOf(i);
  return '<svg viewBox="0 0 120 64" aria-hidden="true" class="machine">'+(PICTURES[i.type]||PICTURES.studio)(metal,light)+'</svg>';
}
