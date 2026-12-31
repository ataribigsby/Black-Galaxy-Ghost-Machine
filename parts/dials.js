// DIALS AND KEYS: the drawn icons on buttons, and how every knob turns.
'use strict';
(() => {
  const shapes={
    left2:'M12 5 5 12l7 7M20 5l-7 7 7 7',right2:'M12 5l7 7-7 7M4 5l7 7-7 7',lasso:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8.5 12h7',
    left:'M15 5 8 12l7 7',right:'M9 5l7 7-7 7',
    eject:'M4 16h16v3H4z M4 13h16L12 4z',
    monitor:'M3 9h4l5-4v14l-5-4H3z M15 9q3 3 0 6 M18 6q6 6 0 12',
    screens:'M2 5h12v9H2zM8 14v4M5 18h6M17 9h5v8h-7',
    find:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5',
    wide:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5M7.5 10.5h6',
    open:'M3 18V5h7l2 3h9v3 M3 19l3-8h16l-3 8z',
    save:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
    undo:'M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-2',
    help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9.1 9a3 3 0 1 1 4.6 2.5Q12 12.5 12 14M12 17h.01',
    back:'M20 12H4m7-7-7 7 7 7',enter:'M5 19 19 5M6 5h13v13',
    check:'M4 12l5 5L20 6',edit:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',plus:'M5 12h14M12 5v14',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
    rewind:'M3 4h3v16H3zM20 4v16L7 12Z',stop:'M4 4h16v16H4Z',play:'M5 3v18l16-9Z',up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6'
  };
  document.querySelectorAll('[data-icon]').forEach(b=>{
    const name=b.dataset.icon,solid=['rewind','stop','play'].includes(name);
    b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor" stroke-width="'+(solid?.7:1.8)+'" fill="'+(solid?'currentColor':'none')+'"><path d="'+shapes[name]+'"/></svg>');
  });
  function sync(slider){
    const ratio=(+slider.value-slider.min)/(slider.max-slider.min);
    slider.parentElement.style.setProperty('--angle',(-135+270*ratio)+'deg');
    if(slider.dataset.throttle)slider.parentElement.style.setProperty('--travel',1-ratio);
    if(slider.dataset.knob==='switch')slider.parentElement.querySelector('.uwSwitch').setAttribute('aria-checked',String(!!ratio));
    const out=slider.parentElement.querySelector('output');
    if(out)slider.setAttribute('aria-valuetext',out.value);
  }
  window.syncDials=root=>root.querySelectorAll('.control input').forEach(sync);
  window.bindDials=root=>root.querySelectorAll('.control input').forEach(s=>{
    if(s.dataset.knob)return;
    s.dataset.knob='1';
    s.insertAdjacentHTML('afterend','<span class="dial" aria-hidden="true"><b><i></i></b></span>');
    const label=s.parentElement;label.insertBefore(label.lastChild,label.querySelector('output'));
    const reset=s.dataset.home??s.value;
    let hold;
    function update(v){s.value=v; s.dispatchEvent(new Event('input',{bubbles:true}));}
    s.onpointerdown=e=>{
      if(e.button!==0)return;e.preventDefault();s.focus({preventScroll:true});
      hold={x:e.clientX,y:e.clientY,v:Number(s.value),id:e.pointerId};s.setPointerCapture(e.pointerId)
    };
    s.onpointermove=e=>{
      if(hold?.id!==e.pointerId)return;
      const dx=e.clientX-hold.x,dy=hold.y-e.clientY;
      if(s.dataset.throttle){
        const travel=label.querySelector('.dial').offsetHeight-label.querySelector('.dial b').offsetHeight;
        update(hold.v+dy*(s.max-s.min)/(Math.max(1,travel)*(e.shiftKey?5:1)));
        return;
      }
      const delta=Math.abs(dx)>Math.abs(dy)?dx:dy;
      update(hold.v+delta*(s.max-s.min)/(e.shiftKey?680:135));
    };
    s.onpointerup=e=>{
      if(!hold)return;
      if(+s.step===1&&+s.max===1&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)<5)update(hold.v?0:1);
      hold=null;
    };
    s.onlostpointercapture=()=>hold=null;
    s.addEventListener('click',e=>{if(e.detail)e.preventDefault()});
    s.ondblclick=()=>update(reset);
    s.addEventListener('input',()=>sync(s));sync(s);
  });
})();
