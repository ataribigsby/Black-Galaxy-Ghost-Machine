'use strict';
// NOTE SIZE: the slider at the right of the glass. It stretches the note grid behind a fixed window, then
// slides the keys and step numbers along with it. The browser remembers the size; projects don't hold it.
const noteZoom=(()=>{
  const view=$('gridView'),keys=$('keysView'),steps=$('stepsView'),matrix=view.parentElement,slider=$('noteZoom');
  const rails=[[$('railAcross'),'scrollLeft','scrollWidth','clientWidth','clientX','width','left'],[$('railDown'),'scrollTop','scrollHeight','clientHeight','clientY','height','top']];
  const toggle=$('superView'),horizontal=$('zoomX'),vertical=$('zoomY');
  let size=1,height=1,sliding=0,expanded=false;
  // Rows grow half as fast as steps, so a chord still fits in the window.
  const tall=width=>1+(width-1)/2;
  function align(){
    const stepWidth=view.scrollWidth/gridCols;
    const stride=stepWidth<8?8:stepWidth<16?4:stepWidth<30?2:1;
    if(steps.dataset.stride!==String(stride))steps.dataset.stride=stride;
    keys.scrollTop=view.scrollTop;steps.scrollLeft=view.scrollLeft;
    for(const [rail,at,all,seen,,long,edge] of rails){
      rail.firstElementChild.style[long]=view[seen]/view[all]*100+'%';
      rail.firstElementChild.style[edge]=view[at]/view[all]*100+'%';
    }
  }
  function set(next,rows,changeView=false){
    next=Math.max(1,Math.min(4,next));
    // Hold on to the end of the selected note, or else the middle of what is in view.
    const wide=view.scrollWidth,high=view.scrollHeight,w=view.clientWidth,h=view.clientHeight;
    let x=(view.scrollLeft+w/2)/wide,y=(view.scrollTop+h/2)/high,atX=w/2,atY=h/2;
    const key=keyAtSelection();
    if(key&&w&&inWindow(chosen.r,chosen.c)){
      x=Math.min(1,(chosen.c+key.length-gridFirst())/gridCols);y=(chosen.r-rowStart()+.5)/gridRows;
      atX=Math.max(w*.2,Math.min(w*.7,x*wide-view.scrollLeft));atY=Math.max(h*.2,Math.min(h*.8,y*high-view.scrollTop));
    }
    if(changeView){
      expanded=!expanded;
      $('studio').classList.toggle('superView',expanded);
      toggle.setAttribute('aria-pressed',String(expanded));
      toggle.title=expanded?'Return to the compact editor (Esc)':'Expand the note editor';
      $('axisZoom').hidden=!expanded;
      atX=w?atX/w*view.clientWidth:0;
      atY=h?atY/h*view.clientHeight:0;
    }
    // Below 100%, add whole bars and octaves instead of shrinking the grid inside its frame.
    const bars=expanded?Math.max(1,4-horizontal.value):1;
    const octaves=expanded?Math.max(1,4-vertical.value):1;
    const cols=bars*COLS,lines=1+12*octaves;
    if(cols!==gridCols||lines!==gridRows){
      const shrinkX=cols<gridCols,shrinkY=lines<gridRows;
      gridCols=cols;gridRows=lines;
      if(key){
        if(shrinkX&&(chosen.c>=gridFirst()+cols||chosen.c+key.length<=gridFirst()))lookAt(Math.floor(chosen.c/COLS)*COLS);
        if(shrinkY&&(chosen.r<rowStart()||chosen.r>=rowStart()+lines))
          octave=currentPattern().octave=Math.min(M.HIGH,M.LOW+Math.floor((M.HEIGHT-1-chosen.r)/12));
      }
      buildNoteGrid();labelNotes();render(false);
      if(key&&chosen){
        x=Math.min(1,(chosen.c+key.length-gridFirst())/gridCols);
        y=(chosen.r-rowStart()+.5)/gridRows;
      }
    }
    const oldSize=size,oldHeight=height;
    size=next;height=rows??tall(size);
    if(expanded){
      for(const [input,value] of [[horizontal,size/bars],[vertical,height/octaves]]){
        input.nextElementSibling.value=Math.round(value*100)+'%';
        input.setAttribute('aria-valuetext',input.nextElementSibling.value);
      }
    }else slider.value=size;
    $('railAcross').hidden=size===1;
    $('railDown').hidden=height===1;
    matrix.classList.toggle('zoomed',size>1||height>1);
    matrix.style.setProperty('--wide',size);matrix.style.setProperty('--tall',height);
    slider.setAttribute('aria-valuetext',size===1?'Whole grid':Math.round(size*100)+' percent');
    $('zoomOut').disabled=size===1;$('zoomIn').disabled=size===4;
    if(changeView||size!==oldSize)view.scrollLeft=x*view.scrollWidth-atX;
    if(changeView||height!==oldHeight)view.scrollTop=y*view.scrollHeight-atY;
    align();
    if(!expanded)try{localStorage.setItem('grid-note-size',size);}catch{}
  }
  toggle.onclick=()=>{
    endPaint();finishFader();
    if(expanded)set(+slider.value,undefined,true);
    else setAxes(true);
  };
  // Stops 0–3 show four, three, two or one unit. Higher stops magnify by 25% each.
  const scale=input=>1+Math.max(0,input.value-3)/4;
  function setAxes(changeView=false){set(scale(horizontal),scale(vertical),changeView);}
  horizontal.oninput=vertical.oninput=()=>{endPaint();finishFader();setAxes();};
  $('fitNotes').onclick=()=>{horizontal.value=vertical.value=3;setAxes();};
  new ResizeObserver(align).observe(view);
  view.addEventListener('scroll',align);
  slider.addEventListener('input',()=>set(+slider.value));
  slider.addEventListener('dblclick',()=>set(1));
  $('zoomIn').onclick=()=>set(size+.5);
  $('zoomOut').onclick=()=>set(size-.5);
  for(const [rail,at,all,,point,long,edge] of rails){
    let from=null;
    const move=e=>{if(from)view[at]=from.scroll+(e[point]-from.at)/rail.getBoundingClientRect()[long]*view[all];};
    rail.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      e.preventDefault();rail.setPointerCapture(e.pointerId);
      const box=rail.getBoundingClientRect(),thumb=rail.firstElementChild.getBoundingClientRect(),p=e[point];
      // Pressing beside the thumb brings it to the pointer first.
      if(p<thumb[edge]||p>thumb[edge]+thumb[long])view[at]=(p-box[edge]-thumb[long]/2)/box[long]*view[all];
      from={at:p,scroll:view[at]};
    });
    rail.addEventListener('pointermove',move);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(event,()=>{from=null;});
  }
  const api={
    // Bring a step into view, for the arrow keys.
    show(cell){
      const box=cell.getBoundingClientRect(),glass=view.getBoundingClientRect();
      view.scrollLeft+=Math.min(0,box.left-glass.left)+Math.max(0,box.right-glass.right);
      view.scrollTop+=Math.min(0,box.top-glass.top)+Math.max(0,box.bottom-glass.bottom);
    },
    // While Follow is on, keep the step being heard in view.
    follow(step){
      if(size===1)return;
      const wide=view.scrollWidth/gridCols,x=step*wide;
      if(x<view.scrollLeft-1||x+wide>view.scrollLeft+view.clientWidth+1)view.scrollLeft=x;
    },
    // Dragging a note, its end or the lasso to the edge of the glass slides the grid along. Past the edge, once the
    // enlarged grid can slide no further, the view walks on into the next bar, faster the further out the pointer is.
    slide(g){
      if(sliding)return;
      let last=performance.now();
      const tick=now=>{
        sliding=0;
        if(gesture!==g)return;
        const glass=view.getBoundingClientRect(),near=30,left=view.scrollLeft,top=view.scrollTop;
        const ease=d=>Math.sign(d)*Math.min(14,1+Math.abs(d)/4);
        const push=Math.max(0,g.px-glass.right+near)-Math.max(0,glass.left+near-g.px);
        const down=g.axis==='length'?0:Math.max(0,g.py-glass.bottom+12)-Math.max(0,glass.top+12-g.py);
        if((size>1||height>1)&&g.moved){if(push)view.scrollLeft+=ease(push);if(down)view.scrollTop+=ease(down)/2;}
        let going=view.scrollLeft!==left||view.scrollTop!==top;
        const out=g.px>glass.right?1:g.px<glass.left?-1:0;
        if(out&&g.moved&&view.scrollLeft===left&&canWalk(g,out)){
          going=true;
          if(now-last>Math.max(45,170-(out>0?g.px-glass.right:glass.left-g.px)*1.5)){last=now;walkView(out);}
        }
        if(!going)return;
        dragNote(g);sliding=requestAnimationFrame(tick);
      };
      sliding=requestAnimationFrame(tick);
    }
  };
  let saved=1;try{saved=+localStorage.getItem('grid-note-size')||1;}catch{}
  set(saved);
  return api;
})();
