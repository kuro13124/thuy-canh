// Shared touch language for the room and the live placement view. Pointer capture
// keeps a continuous gesture even when a fingertip briefly leaves the canvas.
export function bindRoomGestures(host,{look,zoomBy,tap,dragPlacement,endPlacement,cancelPlacement,grabPlacement}){
  const points=new Map();
  let single=null,multiple=false,pair=null,pinching=false,moveCount=0;
  const moved=new Set();
  function pairState(){
    const [a,b]=points.values();
    if(!a||!b)return null;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(b.x-a.x,b.y-a.y)};
  }
  function resetPinch(){
    pair=points.size===2?pairState():null;pinching=false;moveCount=0;moved.clear();
  }
  function down(e){
    if(e.pointerType==='mouse'&&e.button!==0||points.has(e.pointerId))return;
    e.preventDefault();host.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(points.size===1){
      single={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dragged:false,
        grabbed:!!grabPlacement?.(e.clientX,e.clientY)};
      multiple=false;
      (host.matches('canvas')?host:host.querySelector('canvas'))?.focus({preventScroll:true});
    }else{
      if(single?.grabbed)cancelPlacement?.();
      multiple=true;single=null;resetPinch();
    }
  }
  function move(e){
    if(!points.has(e.pointerId))return;
    e.preventDefault();
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(multiple){
      if(!pair||!zoomBy)return;
      const next=pairState();
      if(pair.distance<18||next.distance<18){pair=next;return;}
      moveCount++;moved.add(e.pointerId);
      if(!pinching){
        // Parallel swipes can change the span until both pointer events arrive.
        // A finger held still is also valid once the other has moved repeatedly.
        if(moved.size<2&&moveCount<3)return;
        const shift=Math.hypot(next.x-pair.x,next.y-pair.y);
        if(Math.abs(next.distance-pair.distance)<Math.max(6,1.7*shift))return;
        pinching=true;
      }
      zoomBy(next.distance/pair.distance);
      pair=next;return;
    }
    if(!single)return;
    const drag=single.dragged||Math.hypot(e.clientX-single.x,e.clientY-single.y)>6;
    if(drag){
      if(single.grabbed)dragPlacement?.(e.clientX,e.clientY);
      else look?.(e.clientX-single.lastX,e.clientY-single.lastY);
    }
    single.dragged=drag;single.lastX=e.clientX;single.lastY=e.clientY;
  }
  function finish(e){
    if(!points.has(e.pointerId))return;
    const contact=!multiple&&single;
    points.delete(e.pointerId);
    single=null;resetPinch();
    if(!points.size)multiple=false;
    if(!contact)return;
    if(e.type!=='pointerup'){
      if(contact.grabbed)cancelPlacement?.();
    }else if(!contact.dragged&&Math.hypot(e.clientX-contact.x,e.clientY-contact.y)<=6){
      tap?.(e.clientX,e.clientY,contact.grabbed);
    }else if(contact.grabbed){
      endPlacement?.(e.clientX,e.clientY,e.clientX!==contact.lastX||e.clientY!==contact.lastY);
    }
  }
  function reset(){
    if(single?.grabbed)cancelPlacement?.();
    points.clear();single=null;multiple=false;resetPinch();
  }
  function wheel(e){
    if(!zoomBy||(!e.ctrlKey&&!host.closest?.('.immersive, .setup-workspace')&&!host.matches(':focus')))return;
    e.preventDefault();
    const unit=e.deltaMode===1?16:e.deltaMode===2?host.clientHeight:1;
    zoomBy(Math.exp(Math.max(-1,Math.min(1,-e.deltaY*unit*.0015))));
  }
  host.style.touchAction='none';
  host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);
  if(zoomBy)host.addEventListener('wheel',wheel,{passive:false});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,finish);
  window.addEventListener('blur',reset);
  return ()=>{
    reset();host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move);
    host.removeEventListener('wheel',wheel);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])host.removeEventListener(event,finish);
    window.removeEventListener('blur',reset);
  };
}

export function suppressWorldTapClick(){
  // A pointerup can open controls beneath the browser's ensuing click.
  const pending=new AbortController(),opts={capture:true,once:true,signal:pending.signal};
  window.addEventListener('click',event=>{
    event.preventDefault();event.stopImmediatePropagation();pending.abort();
  },opts);
  window.addEventListener('pointerdown',()=>pending.abort(),opts);
  setTimeout(()=>pending.abort(),450);
}

